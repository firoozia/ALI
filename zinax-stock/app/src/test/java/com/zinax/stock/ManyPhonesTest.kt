package com.zinax.stock

import android.content.Context
import android.content.ContextWrapper
import android.content.SharedPreferences
import android.provider.Settings
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import com.zinax.stock.core.Category
import com.zinax.stock.data.AppDatabase
import com.zinax.stock.data.ItemStatus
import com.zinax.stock.data.MovementType
import com.zinax.stock.data.Prefs
import com.zinax.stock.data.Repository
import com.zinax.stock.data.RequestStatus
import com.zinax.stock.sync.SheetsSync
import kotlinx.coroutines.runBlocking
import org.json.JSONArray
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import java.io.BufferedReader
import java.io.File
import java.io.IOException
import java.io.Writer
import kotlin.random.Random

/** Several phones, each with its own database, syncing with the real Code.gs (run by node on a stand-in for the sheet). */
@RunWith(RobolectricTestRunner::class)
class ManyPhonesTest {
    private enum class Line { FINE, ANSWER_LOST, SCRIPT_STOPPED, OFFLINE }

    private lateinit var script: Process
    private lateinit var toScript: Writer
    private lateinit var fromScript: BufferedReader
    private val phones = ArrayList<Phone>()

    @Before fun start() {
        script = ProcessBuilder("node", File("../apps-script/serve.js").canonicalPath).redirectError(ProcessBuilder.Redirect.INHERIT).start()
        toScript = script.outputStream.writer()
        fromScript = script.inputStream.bufferedReader()
    }

    @After fun stop() {
        phones.forEach { it.db.close() }
        script.destroy()
    }

    private fun ask(line: String): String {
        toScript.write(line + "\n")
        toScript.flush()
        return fromScript.readLine() ?: throw IOException("The script ended")
    }

    private fun tab(name: String): List<JSONArray> = JSONArray(ask("CELLS $name")).let { rows -> (1 until rows.length()).map { rows.getJSONArray(it) } }
    private fun sheetLeft(id: String) = tab("Items").single { it.getString(0) == id }.getDouble(5)

    private inner class Phone(letter: String) {
        var line = Line.FINE
        private val context = object : ContextWrapper(ApplicationProvider.getApplicationContext<Context>()) {
            override fun getSharedPreferences(name: String, mode: Int): SharedPreferences = super.getSharedPreferences("$name-$letter", mode)
        }
        val db = Room.inMemoryDatabaseBuilder(context, AppDatabase::class.java).build()
        val prefs = Prefs(context).apply {
            deviceCode = letter
            userName = "User $letter"
            webAppUrl = "https://example.invalid/exec"
            token = "tok"
            appVersion = "2.22.1"
            Settings.Secure.putString(context.contentResolver, Settings.Secure.ANDROID_ID, "phone-$letter")
            check(phoneId.isNotEmpty())
        }
        val repo = Repository(db, prefs) {}
        val sync = SheetsSync(db, prefs, { _, body ->
            when (line) {
                Line.FINE -> ask(body)
                Line.ANSWER_LOST -> { ask(body); throw IOException("The answer got lost") }
                Line.SCRIPT_STOPPED -> ask("STOP $body")
                Line.OFFLINE -> throw IOException("No internet")
            }
        })

        init { phones += this }

        suspend fun left(id: String) = db.dao().item(id)!!.remaining
        suspend fun stock() = db.dao().itemsByIds(db.dao().idsWithPrefix("ZX")).filter { it.status == ItemStatus.IN_STOCK }.associate { it.id to (it.remaining to it.location) }
        suspend fun last(itemId: String, type: String) = db.dao().dirtyMovements().last { it.itemId == itemId && it.type == type }
        suspend fun roll(length: Double = 120.0) = repo.createManual(Category.builtIns.first(), "101", "0.30*1400", length, "m", 1, null, null, "A").first().id
    }

    private suspend fun fails(block: suspend () -> Unit): String {
        try { block() } catch (e: Exception) { return e.message.orEmpty() }
        fail("This should have failed")
        return ""
    }

    @Test fun cuts_made_offline_on_two_phones_both_count_and_are_sent_safely() = runBlocking {
        val a = Phone("A"); val b = Phone("B")
        val id = a.roll()
        a.sync.sync(); b.sync.sync()
        a.repo.cut(id, 30.0, "Ali", "")
        b.repo.cut(id, 40.0, "Bahar", "")
        a.sync.sync(); b.sync.sync(); a.sync.sync()
        assertEquals(listOf(50.0, 50.0, 50.0), listOf(a.left(id), b.left(id), sheetLeft(id)))

        b.repo.cut(id, 10.0, "Bahar", "")
        b.line = Line.ANSWER_LOST
        fails { b.sync.sync() }
        b.repo.cut(id, 5.0, "Bahar", "")
        b.line = Line.SCRIPT_STOPPED
        fails { b.sync.sync() }
        a.sync.sync()
        b.line = Line.FINE
        b.sync.sync(); a.sync.sync()
        assertEquals(listOf(35.0, 35.0, 35.0), listOf(a.left(id), b.left(id), sheetLeft(id)))
    }

    @Test fun undo_return_delete_and_reservation_reach_the_other_phone() = runBlocking {
        val a = Phone("A"); val b = Phone("B")
        val cut = a.roll(); val out = a.roll(); val back = a.roll(); val gone = a.roll(); val kept = a.roll()
        a.sync.sync(); b.sync.sync()

        b.repo.cut(cut, 20.0, "Bahar", "")
        val made = b.repo.undoShipOut(b.last(cut, MovementType.CUT).id)!!
        b.repo.shipOut(out, 120.0, "Bahar")
        b.repo.undoShipOut(b.last(out, MovementType.OUT).id)
        b.repo.shipOut(back, 120.0, "Bahar")
        b.repo.returnFromCustomer(b.last(back, MovementType.OUT).id, 120.0, "Bahar", "", "", "Returns")
        b.repo.voidItems(listOf(gone))
        b.repo.reserve(listOf(kept), "Bahar")
        b.sync.sync()
        // Phone A still has its old copies and moves them before it syncs.
        a.repo.setLocations(listOf(cut, kept), "Shelf 9")
        a.sync.sync(); b.sync.sync()

        val expected = mapOf(
            cut to (100.0 to "Shelf 9"), made.id to (20.0 to "A"), out to (120.0 to "A"), back to (120.0 to "Returns"), kept to (120.0 to "Shelf 9"),
        )
        assertEquals(expected, a.stock())
        assertEquals(expected, b.stock())
        assertEquals("Bahar", a.db.dao().item(kept)!!.reservedFor)
        assertEquals(ItemStatus.VOID, a.db.dao().item(gone)!!.status)
    }

    @Test fun two_admins_cannot_both_answer_a_request() = runBlocking {
        val a = Phone("A"); val b = Phone("B"); val user = Phone("C")
        val id = user.roll()
        val request = user.repo.requestDamage(id, 20.0, "Torn", "", "")
        user.sync.sync(); a.sync.sync(); b.sync.sync()

        a.sync.beforeDecision(request.id)
        assertEquals("Another admin is answering this request now", fails { b.sync.beforeDecision(request.id) })
        // Phone A could not do it and gives it back.
        a.sync.releaseDecision(request.id)
        b.sync.beforeDecision(request.id)
        b.repo.approveRequest(request.id, "Sara")
        b.sync.sync()
        assertEquals("Already approved by Sara", fails { a.sync.beforeDecision(request.id) })
        assertEquals(RequestStatus.APPROVED, a.db.dao().request(request.id)!!.status)
        a.line = Line.OFFLINE
        assertTrue(fails { a.sync.beforeDecision(request.id) }.contains("needs internet"))
        assertEquals(100.0, a.left(id), 1e-6)
        assertEquals(100.0, sheetLeft(id), 1e-6)
    }

    @Test fun random_work_on_three_phones_ends_the_same_everywhere() = runBlocking {
        val random = Random(7)
        val all = listOf(Phone("A"), Phone("B"), Phone("C"))
        val rolls = List(3) { all[0].roll(5000.0) }
        all.forEach { it.sync.sync() }
        var total = 15000.0
        val taken = all.associateWith { ArrayList<Pair<String, Double>>() }
        repeat(150) { n ->
            val phone = all[random.nextInt(3)]
            val id = rolls[random.nextInt(3)]
            val q = 1.0 + random.nextInt(9)
            when (random.nextInt(8)) {
                0, 1 -> { phone.repo.cut(id, q, "Customer $n", ""); total -= q; taken[phone]!! += phone.last(id, MovementType.CUT).id to q }
                2 -> { phone.repo.reportDamage(id, q, "Torn", ""); total -= q; taken[phone]!! += phone.last(id, MovementType.DAMAGE).id to q }
                3 -> phone.repo.setLocation(id, "Place $n")
                4 -> phone.repo.splitRoll(id, q, "Joint")
                5 -> taken[phone]!!.removeLastOrNull()?.let { (move, amount) -> phone.repo.undoShipOut(move); total += amount }
                else -> {
                    phone.line = Line.entries[random.nextInt(4)]
                    try { phone.sync.sync() } catch (_: IOException) {}
                    phone.line = Line.FINE
                }
            }
        }
        repeat(2) { all.forEach { it.sync.sync() } }
        val stock = all[0].stock()
        assertEquals(total, stock.values.sumOf { it.first }, 1e-6)
        assertEquals(stock, all[1].stock())
        assertEquals(stock, all[2].stock())
        assertEquals(stock, tab("Items").associate { it.getString(0) to (it.getDouble(5) to it.getString(13)) })
        val ids = tab("Movements").map { it.getString(0) }
        assertEquals(ids.size, ids.toSet().size)
    }
}
