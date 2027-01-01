package com.zinax.stock.guide

import android.Manifest
import android.app.Application
import android.content.ComponentName
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.os.Looper
import android.view.TextureView
import android.view.View
import android.view.ViewGroup
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.Composable
import androidx.compose.ui.node.RootForTest
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.text.AnnotatedString
import androidx.navigation.compose.rememberNavController
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import com.google.zxing.BarcodeFormat
import com.google.zxing.Result
import com.journeyapps.barcodescanner.BarcodeCallback
import com.journeyapps.barcodescanner.BarcodeResult
import com.journeyapps.barcodescanner.BarcodeView
import com.zinax.stock.Graph
import com.zinax.stock.Session
import com.zinax.stock.core.Category
import com.zinax.stock.data.AppDatabase
import com.zinax.stock.data.AppUser
import com.zinax.stock.data.GroupRow
import com.zinax.stock.data.Item
import com.zinax.stock.data.ItemEdit
import com.zinax.stock.data.MovementType
import com.zinax.stock.data.Prefs
import com.zinax.stock.data.Repository
import com.zinax.stock.data.Roles
import com.zinax.stock.importer.ParsedUnit
import com.zinax.stock.label.LabelRenderer
import com.zinax.stock.label.Tspl
import com.zinax.stock.printer.BluetoothPrinter
import com.zinax.stock.printer.LabelSpec
import com.zinax.stock.printer.PrintQueue
import com.zinax.stock.printer.PrintState
import com.zinax.stock.sync.SheetsSync
import com.zinax.stock.ui.*
import com.zinax.stock.ui.theme.AppTheme
import com.zinax.stock.ui.theme.ZinaxTheme
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.runBlocking
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowChoreographer
import org.robolectric.shadows.ShadowDialog
import java.io.File
import java.time.Duration
import java.util.Calendar
import java.util.TimeZone
import java.util.concurrent.TimeUnit

/**
 * Pictures for the guide: every screen with made-up data, and next to each picture a JSON file with the place of
 * every text and button, so the numbers in the guide sit on the real buttons.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class GuidePicturesTest {
    private val out = File("build/guide").apply { mkdirs() }
    private val errors = ArrayList<String>()
    private val app by lazy { ApplicationProvider.getApplicationContext<Application>() }
    private lateinit var sara: AppUser
    private lateinit var omar: AppUser

    // Rolls the scenes need.
    private lateinit var open101: Item
    private lateinit var full101: Item
    private lateinit var reserved: Item
    private lateinit var showroom: List<Item>
    private lateinit var shipment: String

    @Test fun pictures() {
        // Mid-afternoon wherever this runs, so "today" holds the whole working day.
        val utcHour = Calendar.getInstance(TimeZone.getTimeZone("UTC")).get(Calendar.HOUR_OF_DAY)
        TimeZone.setDefault(TimeZone.getTimeZone("GMT%+03d:00".format(16 - utcHour)))
        shadowOf(app).grantPermissions(Manifest.permission.CAMERA, Manifest.permission.BLUETOOTH_CONNECT)
        shadowOf(app.packageManager).addActivityIfNotPresent(ComponentName(app, ComponentActivity::class.java))
        // Frames follow the test's clock; otherwise a blinking cursor draws for ever.
        ShadowChoreographer.setPaused(true)
        ShadowChoreographer.setFrameDelay(Duration.ofMillis(15))
        watch()
        doing("setUp"); setUp()
        doing("seed"); runBlocking { seed() }
        doing("labels"); labels()
        scenes()
        File(out, "errors.txt").writeText(errors.joinToString("\n"))
        assertEquals("", errors.joinToString("\n"))
    }

    @Volatile private var now = "start" to 0L
    private val began = System.nanoTime()

    private fun doing(what: String) {
        now = what to System.nanoTime()
        File(out, "progress.txt").appendText("%6.1f s  %s\n".format((System.nanoTime() - began) / 1e9, what))
    }

    /** A page that never comes to rest stops the run with the place it hangs, instead of after hours. */
    private fun watch() {
        val main = Thread.currentThread()
        kotlin.concurrent.thread(isDaemon = true) {
            while (true) {
                Thread.sleep(1000)
                val (what, since) = now
                if (since > 0 && System.nanoTime() - since > 60_000_000_000L) {
                    File(out, "errors.txt").writeText("HANGS in $what\n" + errors.joinToString("\n") + "\n" + main.stackTrace.take(60).joinToString("\n"))
                    Runtime.getRuntime().halt(3)
                }
            }
        }
    }

    // ---- Scenes -------------------------------------------------------------------------------------------------

    private fun scenes() {
        // Signing in
        Graph.session.lock()
        scene("lock", 620) { LockScreen() }
        scene("lock-forgot", 620, { tap("Forgot PIN?") }) { LockScreen() }
        Graph.session.login(sara)

        // Home
        scene("home", 850) { HomeScreen(rememberNavController()) }
        scene("home-send", 850, { tap("Send stock list") }) { HomeScreen(rememberNavController()) }
        val phones = Graph.prefs.devicesJson
        Graph.prefs.devicesJson = JSONArray(phones).also { it.getJSONObject(1).put("at", System.currentTimeMillis() - 3 * 24 * 3600_000L) }.toString()
        Graph.prefs.updateName = "2.23.0"
        Graph.prefs.updateCode = 999
        Graph.prefs.updateUrl = "https://github.com/"
        scene("home-alerts", 960) { HomeScreen(rememberNavController()) }
        Graph.prefs.updateCode = 0
        Graph.prefs.devicesJson = phones
        Graph.session.login(omar)
        scene("home-user", 850) { HomeScreen(rememberNavController()) }
        Graph.session.login(sara)
        UiLang.lang = "fa"
        scene("home-fa", 890) { HomeScreen(rememberNavController()) }
        UiLang.lang = "ar"
        scene("home-ar", 890) { HomeScreen(rememberNavController()) }
        UiLang.lang = "en"
        Graph.prefs.appTheme = AppTheme.TEAL.id
        scene("home-teal", 850) { HomeScreen(rememberNavController()) }
        Graph.prefs.appTheme = AppTheme.EMERALD.id
        scene("scan", 1180) { ItemHistoryScreen(open101.id, {}, {}, {}) }

        // Receiving
        scene("receive-home", 760) { ReceiveHomeScreen(rememberNavController()) {} }
        scene("shipments", 620) { ShipmentsScreen(rememberNavController()) {} }
        scene("import", 620) { ImportScreen({}, {}) }
        scene("receive", 1000) { ReceiveScreen(shipment, rememberNavController()) {} }
        scene("receive-fewer", 760, { tap("This pallet has fewer?") }) { ReceiveScreen(shipment, rememberNavController()) {} }
        scene("check", 900) { CheckScreen(shipment, rememberNavController()) {} }
        scene("manual-suggest", 760, { type("Item code", "10") }) { ManualScreen(null, null) {} }
        scene("manual", 980, {
            type("Item code", "104"); type("Size or model", "0.30*1400"); type("Qty per", "120"); type("Labels (", "2")
        }) { ManualScreen(null, null) {} }
        scene("manual-open", 1080, {
            type("Item code", "104"); type("Size or model", "0.30*1400"); tap("Already cut"); type("Left now", "46"); type("Original length", "120")
        }) { ManualScreen(null, null) {} }
        Graph.prefs.moveTarget = "Warehouse 2"
        scene("receive-scan", 760) { ReceiveScanScreen {} }

        // Scanning with the camera open
        scene("camera", 760, { tap("Scan rolls to move"); scan(full101.id) }) { MoveScanScreen {} }
        runBlocking { Graph.repo.setLocation(full101.id, "Warehouse 1") }
        forgetMoves()
        Graph.prefs.moveTarget = "Showroom"
        scene("move-scan", 760, { type("Or type the label ID", full101.id + "\n") }) { MoveScanScreen {} }
        runBlocking { Graph.repo.setLocation(full101.id, "Warehouse 1") }
        forgetMoves()

        // Shipping and cutting
        scene("ship", 900, { type("Customer", "Gulf Interiors"); type("Invoice no.", "INV-2051") }) { ShipOutScreen(full101.id, {}, {}, {}) }
        scene("ship-open", 1250) { ShipOutScreen(open101.id, {}, {}, {}) }
        scene("ship-undo", 1250, { tap("Undo") }) { ShipOutScreen(open101.id, {}, {}, {}) }
        scene("ship-reserved", 900) { ShipOutScreen(reserved.id, {}, {}, {}) }
        scene("return-pick", 760, { type("Customer", "Gulf Interiors") }) { ReturnScreen {} }
        scene("return", 760, { type("Customer", "Gulf Interiors"); tap("101") }) { ReturnScreen {} }
        scene("cut-pick", 760, { type("Colour code", "101") }) { CutScreen(null) {} }
        scene("cut", 980, { type("Customer", "Bahar Design"); type("Invoice no.", "INV-2052"); type("Length", "18.5") }) { CutScreen(open101.id) {} }
        scene("cut-end", 980, { type("Customer", "Bahar Design"); type("Length", "63"); tap("Cut & print") }) { CutScreen(open101.id) {} }
        scene("damage", 860, { type("Damaged length", "2.5"); tap("Torn") }) { DamageDialog(open101, {}, {}) }
        scene("joint", 760, { type("Length up to", "6") }) { JointDialog(full101, {}, {}) }

        // Stock
        scene("stock", 860) { Stock() }
        scene("stock-open", 1180, { type("Search code", "101"); tap("full"); tap(open101.id.substringAfterLast('-')) }) { Stock() }
        scene("stock-rolls", 860, { tap("Open rolls (") }) { Stock() }
        scene("stock-tools", 860, { swipeRow("All groups", 700f); tap("Tools (") }) { Stock() }
        scene("stock-move", 1180, { type("Search code", "101"); tap("full"); tap(open101.id.substringAfterLast('-')); tap("Move", exact = true) }) { Stock() }
        scene("stock-reserve", 1180, { type("Search code", "104"); tap("4 rolls"); tap(reservedMate()); tap("Reserve", exact = true); type("Customer", "Oak & Co") }) { Stock() }
        scene("stock-edit", 1180, { type("Search code", "101"); tap("full"); tap(open101.id.substringAfterLast('-')); tap("Edit", exact = true, last = true) }) { Stock() }

        // Count
        Graph.prefs.countLocation = "Showroom"
        Graph.prefs.countScanned = showroom.take(showroom.size - 2).map { it.id } + full101.id
        Graph.prefs.countStarted = System.currentTimeMillis()
        scene("count", 1060) { StockCountScreen {} }
        Graph.prefs.countScanned = emptyList()

        // Reports
        scene("reports", 1000) { ReportsScreen({}) }
        scene("reports-cuts", 1100, { tap("Cuts", exact = true) }) { ReportsScreen({}) }

        // Requests
        scene("requests", 900) { RequestsScreen({}) }
        Graph.session.login(omar)
        val undoTarget = UndoTarget("x", open101.id, "101", 12.0, "m", "Gulf Interiors", MovementType.CUT)
        scene("ask-admin", 700) { UndoDialog(undoTarget, {}, {}) }
        scene("admin-here", 700, { tap("Admin is here") }) { UndoDialog(undoTarget, {}, {}) }
        Graph.session.login(sara)

        scene("low", 860) { LowStockScreen({}, {}) }

        // Settings
        for ((page, h) in listOf(
            "" to 900, "me" to 620, "printer" to 1080, "label" to 980, "qr" to 980, "quality" to 760, "look" to 760,
            "reminder" to 760, "places" to 700, "cutting" to 620, "security" to 620, "sheet" to 900,
        )) scene("settings" + if (page.isEmpty()) "" else "-$page", h) { Settings(page) }
        scene("customers", 760) { CustomersScreen {} }
        scene("users", 700) { UsersScreen {} }
        scene("user-add", 760, { tap("Add user"); type("Name", "Ravi") }) { UsersScreen {} }
        scene("products", 860) { CatalogScreen {} }
        scene("product-edit", 860, { tap("White gloss") }) { CatalogScreen {} }
        scene("groups", 860, { tap("Groups (") }) { CatalogScreen {} }

        // Printing
        val three = runBlocking { Graph.db.dao().itemsByIds(showroom.take(3).map { it.id }) }.map { LabelSpec.Roll(it) }
        printState(PrintState.Running("pallet 2 · 104", 2, 6))
        scene("print-running", 620) { PrintDialog() }
        printState(PrintState.Done("pallet 2 · 104", three))
        scene("print-done", 620) { PrintDialog() }
        scene("print-from", 620, { tap("Reprint from") }) { PrintDialog() }
        printState(PrintState.Idle)
    }

    @Composable private fun Stock() = StockScreen({}, {}, {}, {}, {})

    @Composable private fun Settings(page: String) = SettingsScreen(page = page, onPage = {}, onBack = {}, onCustomers = {}, onUsers = {}, onCatalog = {})

    private fun reservedMate() = runBlocking {
        Graph.db.dao().itemsByIds(allIds()).first { it.code == "104" && it.reservedFor.isBlank() && it.status == "IN_STOCK" }.id.substringAfterLast('-')
    }

    private fun allIds(): List<String> = ids("SELECT id FROM items")

    // ---- Made-up data -------------------------------------------------------------------------------------------

    private fun setUp() {
        Graph.app = app
        Graph.prefs = Prefs(app).apply {
            appTheme = AppTheme.EMERALD.id
            printerName = "XP-420B"
            printerAddress = "00:11:22:33:44:55"
            lastServerSync = System.currentTimeMillis()
            updateCheckedAt = System.currentTimeMillis()
            lastSyncMessage = "Synced 15:58"
            lastBackup = System.currentTimeMillis() - 14 * 3600_000L
            locations = listOf("Warehouse 1", "Warehouse 2", "Showroom")
            currentLocation = "Warehouse 1"
            appVersion = "2.22.3"
            reportEnabled = true
            webAppUrl = "https://script.google.com/…/exec"
            token = "your token"
            sheetUrl = "https://docs.google.com/…"
            shortEndMetres = 3f
            catalogSeeded = false
            lockMinutes = 10
            devicesJson = JSONArray().apply {
                put(JSONObject().put("device", "A").put("user", "Sara").put("appVersion", "2.22.3").put("at", System.currentTimeMillis() - 60_000))
                put(JSONObject().put("device", "B").put("user", "Omar").put("appVersion", "2.22.3").put("at", System.currentTimeMillis() - 11 * 60_000))
            }.toString()
        }
        Graph.db = Room.inMemoryDatabaseBuilder(app, AppDatabase::class.java).allowMainThreadQueries().build()
        Graph.repo = Repository(Graph.db, Graph.prefs) {}
        Graph.sync = SheetsSync(Graph.db, Graph.prefs)
        Graph.session = Session(Graph.prefs, Graph.db.dao())
        Graph.printer = BluetoothPrinter(app)
        Graph.printQueue = PrintQueue(Graph.printer, Graph.prefs, Graph.scope)
    }

    private suspend fun seed() {
        val repo = Graph.repo
        val dao = Graph.db.dao()
        repo.seedCatalog()
        dao.putGroups(listOf(GroupRow("G_TOOLS", "Tools", "pcs", "piece", 7, false, 1L)))
        Category.update(dao.allGroups().map { Category.Row(it.id, it.name, it.unit, it.pack, it.sort, it.hidden) })
        sara = repo.addUser("Sara", Roles.ADMIN, true, "1234")
        omar = repo.addUser("Omar", Roles.USER, false, "4321")
        repo.addUser("Lina", Roles.USER, true, "2468")
        val day = 24 * 60
        val pvc = Category.PVC
        val tools = Category.fromName("G_TOOLS")
        suspend fun make(ago: Int, c: Category, code: String, size: String, qty: Double, unit: String, n: Int, place: String) =
            at(ago, "Sara") { repo.createManual(c, code, size, qty, unit, n, null, null, place) }

        val r101 = make(9 * day, pvc, "101", "0.30*1400", 120.0, "m", 6, "Warehouse 1")
        val r104 = make(8 * day, pvc, "104", "0.30*1400", 120.0, "m", 4, "Warehouse 2")
        val r107 = make(8 * day - 30, pvc, "107", "0.35*1400", 100.0, "m", 3, "Warehouse 1")
        val eb = make(7 * day, Category.EDGE_BANDING, "E1802", "1*22", 100.0, "m", 5, "Warehouse 2")
        make(7 * day - 20, Category.VACUUM_GLUE, "VG-1", "", 20.0, "kg", 4, "Warehouse 1")
        val saw = make(6 * day, tools, "SAW BLADE", "300*3.2 96T MDF", 1.0, "pcs", 5, "Showroom") +
            make(6 * day - 5, tools, "SAW BLADE", "120*3.0/4.0*20*24DT", 1.0, "pcs", 3, "Showroom")
        make(6 * day - 10, tools, "ROUTER BIT", "1/2 6*20H*3T", 1.0, "pcs", 6, "Showroom")
        showroom = saw
        repo.seedCatalog()
        val notes = mapOf("101" to "White gloss", "104" to "Light oak", "107" to "Anthracite matt", "E1802" to "White")
        val mins = mapOf("101" to 200.0, "107" to 350.0, "VG-1" to 100.0)
        dao.putProducts(dao.allProducts().map { it.copy(note = notes[it.code].orEmpty(), minQty = mins[it.code] ?: 0.0) })
        listOf("Gulf Interiors", "Bahar Design", "Oak & Co", "Palm Kitchens").forEach { repo.addCustomer(it) }

        at(3 * day, "Omar") { repo.setLocation(r101[0].id, "Showroom") }
        at(2 * day, "Omar") { repo.cut(r101[0].id, 25.0, "Gulf Interiors", "INV-2040") }
        at(1 * day, "Omar") { repo.cut(r101[0].id, 18.0, "Oak & Co", "INV-2044") }
        at(1 * day - 30, "Omar") { repo.shipOut(r101[1].id, 120.0, "Gulf Interiors", "INV-2045") }
        at(300, "Omar") { repo.cut(r101[0].id, 12.0, "Gulf Interiors", "INV-2048") }
        at(280, "Omar") { repo.cut(r107[0].id, 30.0, "Bahar Design", "INV-2049") }
        at(250, "Omar") { repo.shipOut(eb[0].id, 100.0, "Palm Kitchens", "INV-2050") }
        at(240, "Omar") { repo.shipOut(r101[2].id, 120.0, "Oak & Co", "INV-2050") }
        at(220, "Omar") { repo.shipOut(saw[7].id, 1.0, "Oak & Co", "INV-2050") }
        at(200, "Omar") { repo.reportDamage(r107[0].id, 1.5, "Torn", "") }
        at(190, "Omar") { repo.setLocation(r104[1].id, "Showroom") }
        at(180, "Sara") { repo.reserve(listOf(r104[0].id), "Palm Kitchens") }
        at(150, "Omar") { repo.cut(r107[1].id, 10.0, "Bahar Design", "") }
        at(140, "Sara") { repo.undoShipOut(last(r107[1].id, MovementType.CUT)) }

        // A packing list, half labelled, and one whose cartons the supplier labelled.
        fun rolls(pallet: String, code: String, n: Int, from: Int) =
            (1..n).map { ParsedUnit(pallet, from + it, pvc, code, "0.30*1400", if (it == n) 118.0 else 120.0, "m", 62.0, 64.0) }
        shipment = repo.importShipment("CN-270102", "list.xlsx", rolls("1", "101", 4, 0) + rolls("1", "108", 3, 10) + rolls("2", "104", 6, 20) + rolls("2", "109", 4, 30) + rolls("2", "112", 2, 40) + rolls("3", "115", 8, 50))
        val units = dao.expectedByIds(ids("SELECT id FROM expected WHERE shipmentId = '$shipment' ORDER BY lineNo"))
        at(90, "Sara") { repo.labelExpected(units.filter { it.pallet == "1" }.map { it.id }, "Warehouse 1") }
        at(80, "Sara") { repo.labelExpected(units.filter { it.pallet == "2" && it.code == "109" }.map { it.id }, "Warehouse 1") }
        repo.importShipment("Hinges August", "labels.csv", (1..8).map { ParsedUnit("1", it, Category.HINGE, "H-110", "Soft close", 200.0, "pcs", null, null, "ZX-260801-H%04d".format(it)) })
        sql("UPDATE shipments SET createdAt = createdAt - ${6 * day * 60_000L} WHERE name = 'Hinges August'")
        for (i in 1..3) at(6 * day, "Sara") { repo.receiveByLabel("ZX-260801-H%04d".format(i), "Warehouse 2") }

        // Requests of a user
        Graph.prefs.userName = "Omar"
        repo.requestUndo(last(eb[0].id, MovementType.OUT), "Customer cancelled")
        repo.requestDelete(listOf(r101[5].id), "Label printed twice")
        val done = repo.requestEdit(listOf(saw[6].id), ItemEdit(saw[6].category, saw[6].code, "120*3.0/4.0*20*24T", "pcs"), "Wrong size")
        repo.approveRequest(done.id, "Sara")
        Graph.prefs.userName = "Sara"

        // Everything is sent: no "to sync" on the pages.
        for (t in listOf("items", "movements", "shipments", "expected", "customers", "users", "requests", "product_groups", "products", "counts")) sql("UPDATE $t SET dirty = 0")
        open101 = dao.item(r101[0].id)!!
        full101 = dao.item(r101[3].id)!!
        reserved = dao.item(r104[0].id)!!
        showroom = dao.itemsByIds(ids("SELECT id FROM items WHERE location = 'Showroom' AND status = 'IN_STOCK'"))
    }

    /** Does [what] as [user] and dates what it wrote [minutes] back. */
    private suspend fun <T> at(minutes: Int, user: String, what: suspend () -> T): T {
        val moves = ids("SELECT id FROM movements").toSet()
        val items = allIds().toSet()
        Graph.prefs.userName = user
        val r = what()
        val t = System.currentTimeMillis() - minutes * 60_000L
        ids("SELECT id FROM movements").filter { it !in moves }.forEach { sql("UPDATE movements SET at = $t WHERE id = '$it'") }
        allIds().filter { it !in items }.forEach { sql("UPDATE items SET receivedAt = $t WHERE id = '$it'") }
        return r
    }

    private fun last(item: String, type: String) = ids("SELECT id FROM movements WHERE itemId = '$item' AND type = '$type' ORDER BY at DESC").first()

    /** The moves made for a picture are not in the history of the next ones. */
    private fun forgetMoves() {
        ids("SELECT id FROM movements WHERE itemId = '${full101.id}' AND type = 'MOVE' ORDER BY at DESC").forEach { sql("DELETE FROM movements WHERE id = '$it'") }
        sql("UPDATE items SET dirty = 0")
    }

    private fun sql(s: String) = Graph.db.openHelper.writableDatabase.execSQL(s)

    private fun ids(q: String): List<String> = Graph.db.openHelper.writableDatabase.query(q).use { c -> buildList { while (c.moveToNext()) add(c.getString(0)) } }

    @Suppress("UNCHECKED_CAST")
    private fun printState(s: PrintState) {
        val f = PrintQueue::class.java.getDeclaredField("_state").apply { isAccessible = true }
        (f.get(Graph.printQueue) as MutableStateFlow<PrintState>).value = s
    }

    private fun labels() {
        fun save(name: String, spec: LabelSpec, setup: Tspl.Setup = Graph.prefs.tspl) =
            File(out, "label-$name.png").outputStream().use { LabelRenderer.bitmap(spec, setup).compress(Bitmap.CompressFormat.PNG, 100, it) }
        val now = System.currentTimeMillis()
        save("roll", LabelSpec.Roll(full101))
        save("open", LabelSpec.Remainder(open101))
        save("customer", LabelSpec.CustomerCut("Bahar Design", "101", "0.30*1400", 18.5, "m", "INV-2052", now, open101.id.substringAfterLast('-') + "-C4"))
        save("damaged", damageLabel("101", "0.30*1400", 2.5, "m", "Torn", "", now, open101.id))
        save("small-qr", LabelSpec.Roll(full101), Graph.prefs.tspl.copy(rollScale = 70, rollScaleGroups = setOf("PVC")))
        save("tool", LabelSpec.Roll(showroom.first { it.category == "G_TOOLS" }))
    }

    // ---- Drawing ------------------------------------------------------------------------------------------------

    private fun scene(name: String, height: Int, steps: Steps.() -> Unit = {}, page: @Composable () -> Unit) {
        doing(name)
        try {
            RuntimeEnvironment.setQualifiers("w384dp-h${height}dp-xhdpi")
            val controller = Robolectric.buildActivity(ComponentActivity::class.java).setup()
            controller.get().setContent { ZinaxTheme { androidx.compose.material3.Surface(androidx.compose.ui.Modifier, color = androidx.compose.material3.MaterialTheme.colorScheme.background) { page() } } }
            settle()
            val main = controller.get().window.decorView
            val s = Steps(main)
            try {
                s.steps()
            } catch (e: Throwable) {
                errors.add("$name: ${e.message ?: e}")
            }
            settle(12)
            hideCamera(main)
            draw(name, main)
            dialogs().forEach { it.dismiss() }
            controller.pause().stop().destroy()
        } catch (e: Throwable) {
            errors.add("$name: $e at ${e.stackTrace.take(4)}")
        }
    }

    /** The empty camera picture cannot be drawn here. */
    private fun hideCamera(v: View) {
        if (v is TextureView) v.visibility = View.GONE
        if (v is ViewGroup) (0 until v.childCount).forEach { hideCamera(v.getChildAt(it)) }
    }

    private fun dialogs() = ShadowDialog.getShownDialogs().filter { it.isShowing }.distinct()

    private fun draw(name: String, main: View) {
        val picture = Bitmap.createBitmap(main.width, main.height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(picture)
        main.draw(canvas)
        val nodes = JSONArray()
        write(main, 0, 0, 0, nodes)
        dialogs().forEachIndexed { i, d ->
            val v = d.window!!.decorView
            val x = (main.width - v.width) / 2
            val y = (main.height - v.height) / 2
            canvas.drawColor(Color.argb(110, 0, 0, 0))
            canvas.save()
            canvas.translate(x.toFloat(), y.toFloat())
            v.draw(canvas)
            canvas.restore()
            write(v, x, y, i + 1, nodes)
        }
        File(out, "$name.png").outputStream().use { picture.compress(Bitmap.CompressFormat.PNG, 100, it) }
        File(out, "$name.json").writeText(JSONObject().put("w", main.width).put("h", main.height).put("nodes", nodes).toString())
    }

    private fun write(window: View, dx: Int, dy: Int, layer: Int, to: JSONArray) = roots(window).forEach { root ->
        for (merged in listOf(false, true)) {
            val top = if (merged) root.semanticsOwner.rootSemanticsNode else root.semanticsOwner.unmergedRootSemanticsNode
            all(top).forEach { n ->
                val b = n.boundsInWindow
                val t = texts(n)
                if (t.isNotBlank() && b.width > 0 && b.height > 0) to.put(
                    JSONObject().put("t", t).put("x", b.left + dx).put("y", b.top + dy).put("w", b.width).put("h", b.height)
                        .put("layer", layer).put("merged", merged).put("click", n.config.getOrNull(SemanticsActions.OnClick) != null),
                )
            }
        }
    }

    private fun roots(v: View): List<RootForTest> =
        (if (v is RootForTest) listOf(v as RootForTest) else emptyList()) + if (v is ViewGroup) (0 until v.childCount).flatMap { roots(v.getChildAt(it)) } else emptyList()

    private fun all(n: SemanticsNode): List<SemanticsNode> = listOf(n) + n.children.flatMap { all(it) }

    private fun texts(n: SemanticsNode): String = listOfNotNull(
        n.config.getOrNull(SemanticsProperties.ContentDescription)?.joinToString(" "),
        n.config.getOrNull(SemanticsProperties.Text)?.joinToString(" | ") { it.text },
        n.config.getOrNull(SemanticsProperties.EditableText)?.text,
    ).filter { it.isNotBlank() }.joinToString(" | ")

    /** The lists come from the database on other threads. */
    private fun settle(times: Int = 12) = repeat(times) {
        Thread.sleep(20)
        shadowOf(Looper.getMainLooper()).idleFor(50, TimeUnit.MILLISECONDS)
    }

    /** What a person does on a page, by the text on the button or field. */
    private inner class Steps(private val main: View) {
        private fun nodes(): List<SemanticsNode> =
            (dialogs().reversed().map { it.window!!.decorView } + main).flatMap { roots(it) }.flatMap { all(it.semanticsOwner.rootSemanticsNode) }

        fun tap(text: String, exact: Boolean = false, last: Boolean = false) {
            fun hits() = nodes().filter { n ->
                n.config.getOrNull(SemanticsActions.OnClick) != null && texts(n).let { if (exact) it == text else text in it }
            }
            var hits = hits()
            repeat(10) {
                // Drawing lays out a list that got its rows after the page opened.
                if (hits.isEmpty()) { main.draw(Canvas(Bitmap.createBitmap(main.width, main.height, Bitmap.Config.ARGB_8888))); settle(); hits = hits() }
            }
            val n = (if (last) hits.lastOrNull() else hits.firstOrNull())
                ?: error("no button \"$text\" among: " + nodes().filter { it.config.getOrNull(SemanticsActions.OnClick) != null }.joinToString(" / ") { texts(it).take(50) })
            n.config.getOrNull(SemanticsActions.OnClick)!!.action!!.invoke()
            settle(10)
        }

        fun type(label: String, value: String) {
            val n = nodes().firstOrNull { it.config.getOrNull(SemanticsActions.SetText) != null && label in texts(it) }
                ?: error("no field \"$label\" among: " + nodes().filter { it.config.getOrNull(SemanticsActions.SetText) != null }.joinToString(" / ") { texts(it).take(50) })
            n.config.getOrNull(SemanticsActions.SetText)!!.action!!.invoke(AnnotatedString(value))
            settle(10)
        }

        /** Moves a row of buttons that runs off the page to the left. */
        fun swipeRow(holding: String, by: Float) {
            val n = nodes().lastOrNull { n -> n.config.getOrNull(SemanticsProperties.HorizontalScrollAxisRange) != null && all(n).any { holding in texts(it) } }
                ?: error("no row with \"$holding\"")
            n.config.getOrNull(SemanticsActions.ScrollBy)!!.action!!.invoke(by, 0f)
            settle(10)
        }

        /** As if the open camera had read [code]. */
        fun scan(code: String) {
            fun find(v: View): BarcodeView? = v as? BarcodeView ?: (v as? ViewGroup)?.let { g -> (0 until g.childCount).firstNotNullOfOrNull { find(g.getChildAt(it)) } }
            val view = find(main) ?: error("no camera view")
            val f = BarcodeView::class.java.getDeclaredField("callback").apply { isAccessible = true }
            (f.get(view) as BarcodeCallback).barcodeResult(BarcodeResult(Result(code, ByteArray(0), emptyArray(), BarcodeFormat.QR_CODE), null))
            settle(4)
        }
    }
}
