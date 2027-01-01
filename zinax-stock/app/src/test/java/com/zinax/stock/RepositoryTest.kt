package com.zinax.stock

import android.content.Context
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import com.zinax.stock.core.Category
import com.zinax.stock.data.AppDatabase
import com.zinax.stock.data.Item
import com.zinax.stock.data.ItemStatus
import com.zinax.stock.data.MovementType
import com.zinax.stock.data.Prefs
import com.zinax.stock.data.Repository
import com.zinax.stock.data.RequestStatus
import com.zinax.stock.sync.SheetsSync
import kotlinx.coroutines.runBlocking
import org.json.JSONArray
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/** Cuts, returns, undo, approvals and sync on a real database. */
@RunWith(RobolectricTestRunner::class)
class RepositoryTest {
    private lateinit var db: AppDatabase
    private lateinit var prefs: Prefs
    private lateinit var repo: Repository

    @Before fun open() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        db = Room.inMemoryDatabaseBuilder(context, AppDatabase::class.java).build()
        prefs = Prefs(context)
        prefs.userName = "Ali"
        repo = Repository(db, prefs) {}
    }

    @After fun close() = db.close()

    private suspend fun roll(length: Double = 120.0): Item =
        repo.createManual(Category.builtIns.first(), "101", "0.30*1400", length, "m", 1, null, null, "A").first()

    private suspend fun left(id: String) = db.dao().item(id)!!.remaining
    private suspend fun total() = db.dao().itemsByIds(db.dao().idsWithPrefix("ZX")).filter { it.status == ItemStatus.IN_STOCK }.sumOf { it.remaining }
    private suspend fun lastOf(itemId: String, type: String) = db.dao().dirtyMovements().last { it.itemId == itemId && it.type == type }

    private suspend fun refused(block: suspend () -> Unit): String {
        try { block() } catch (e: Exception) { return e.message.orEmpty() }
        fail("This should have been refused")
        return ""
    }

    @Test fun a_cut_comes_off_the_roll_and_undo_makes_a_new_roll() = runBlocking {
        val r = roll()
        repo.cut(r.id, 20.0, "Bahar", "F-1")
        assertEquals(100.0, left(r.id), 1e-6)
        val made = repo.undoShipOut(lastOf(r.id, MovementType.CUT).id)!!
        assertEquals(100.0, left(r.id), 1e-6)
        assertEquals(20.0, made.remaining, 1e-6)
        assertEquals(120.0, total(), 1e-6)
    }

    @Test fun undo_is_refused_for_what_the_customer_returned() = runBlocking {
        val r = roll()
        repo.shipOut(r.id, 120.0, "Bahar")
        val out = lastOf(r.id, MovementType.OUT).id
        repo.returnFromCustomer(out, 30.0, "Bahar", "", "", "A")
        assertEquals(30.0, total(), 1e-6)
        assertTrue(refused { repo.undoShipOut(out) }.contains("already returned"))
        assertTrue(refused { repo.requestUndo(out, "") }.contains("already returned"))
        assertEquals(30.0, total(), 1e-6)
        // The rest still comes back with Return, and no more than that.
        repo.returnFromCustomer(out, 90.0, "Bahar", "", "", "A")
        assertEquals(120.0, total(), 1e-6)
        refused { repo.returnFromCustomer(out, 1.0, "Bahar", "", "", "A") }
        Unit
    }

    @Test fun returning_one_cut_leaves_the_other_undoable() = runBlocking {
        val r = roll()
        repo.cut(r.id, 20.0, "Bahar", "1")
        repo.cut(r.id, 20.0, "Bahar", "2")
        val cuts = db.dao().dirtyMovements().filter { it.type == MovementType.CUT }
        repo.returnFromCustomer(cuts[0].id, 20.0, "Bahar", "", "", "A")
        repo.undoShipOut(cuts[1].id)
        assertEquals(120.0, total(), 1e-6)
    }

    @Test fun an_approval_that_cannot_be_done_changes_nothing() = runBlocking {
        val r = roll()
        repo.shipOut(r.id, 120.0, "Bahar")
        val out = lastOf(r.id, MovementType.OUT).id
        val request = repo.requestUndo(out, "mistake")
        repo.returnFromCustomer(out, 30.0, "Bahar", "", "", "A")
        refused { repo.approveRequest(request.id, "Admin") }
        assertEquals(RequestStatus.PENDING, db.dao().request(request.id)!!.status)
        assertEquals(30.0, total(), 1e-6)
    }

    @Test fun an_approved_request_is_done_once() = runBlocking {
        val r = roll()
        repo.shipOut(r.id, 120.0, "Bahar")
        val request = repo.requestUndo(lastOf(r.id, MovementType.OUT).id, "")
        assertNull(repo.approveRequest(request.id, "Admin"))
        assertEquals(120.0, left(r.id), 1e-6)
        assertEquals(RequestStatus.APPROVED, db.dao().request(request.id)!!.status)
        refused { repo.approveRequest(request.id, "Other") }
        assertEquals(120.0, total(), 1e-6)
    }

    @Test fun splitting_keeps_the_total() = runBlocking {
        val r = roll()
        val (old, piece) = repo.splitRoll(r.id, 35.0, "Joint")
        assertEquals(85.0, old.remaining, 1e-6)
        assertEquals(35.0, piece.remaining, 1e-6)
        assertEquals(120.0, total(), 1e-6)
    }

    /** Answers each call with the next of [answers] and keeps what was sent. */
    private class Sheet(vararg answers: (JSONObject) -> JSONObject) {
        val sent = ArrayList<JSONObject>()
        private val left = ArrayDeque(answers.toList())
        fun answer(body: String): String = JSONObject(body).let { sent += it; left.removeFirst()(it).toString() }
    }

    private fun connect(sheet: Sheet): SheetsSync {
        prefs.webAppUrl = "https://example.invalid/exec"
        prefs.token = "tok"
        return SheetsSync(db, prefs, { _, body -> sheet.answer(body) })
    }

    @Test fun the_phone_takes_the_amount_the_sheet_worked_out() = runBlocking {
        val r = roll()
        repo.cut(r.id, 20.0, "Bahar", "")
        // Another phone cut 30 m meanwhile: the sheet answers 70, not this phone's 100.
        val sheet = Sheet({ body ->
            val item = JSONObject(body.getJSONArray("items").getJSONObject(0).toString()).put("remaining", 70.0)
            JSONObject().put("ok", true).put("now", 1).put("items", JSONArray().put(item))
        })
        connect(sheet).sync()
        val body = sheet.sent.single()
        assertEquals(1, body.getJSONArray("items").length())
        assertEquals(2, body.getJSONArray("movements").length())
        assertEquals(70.0, left(r.id), 1e-6)
        assertFalse(db.dao().item(r.id)!!.dirty)
        assertTrue(db.dao().dirtyMovements().isEmpty())
    }

    @Test fun a_request_is_answered_by_one_admin_only() = runBlocking {
        val fine: (JSONObject) -> JSONObject = { JSONObject().put("ok", true).put("now", 1) }
        val sheet = Sheet(
            fine, { JSONObject().put("ok", true).put("granted", false).put("status", "APPROVED").put("decidedBy", "Sara") },
            fine, { JSONObject().put("ok", true).put("granted", true) },
            fine, { JSONObject().put("ok", false).put("error", "Unknown action") },
        )
        val sync = connect(sheet)
        assertEquals("Already approved by Sara", refused { sync.beforeDecision("r1") })
        sync.beforeDecision("r1")
        // The script before this version: still works.
        sync.beforeDecision("r1")
        assertEquals("claim", sheet.sent[1].getString("action"))
    }
}
