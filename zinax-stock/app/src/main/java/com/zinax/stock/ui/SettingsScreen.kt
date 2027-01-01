package com.zinax.stock.ui

import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.zinax.stock.Biometric
import com.zinax.stock.Graph
import com.zinax.stock.R
import com.zinax.stock.Share
import com.zinax.stock.core.Category
import com.zinax.stock.core.Format
import com.zinax.stock.core.LabelId
import com.zinax.stock.core.Lengths
import com.zinax.stock.label.Tspl
import com.zinax.stock.printer.PairedPrinter
import com.zinax.stock.sync.ReportWorker
import com.zinax.stock.ui.theme.AppTheme
import com.zinax.stock.ui.theme.Emerald
import com.zinax.stock.ui.theme.LocalStatus
import com.zinax.stock.ui.theme.Zinax
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

/** The pages of Settings. A user sees only their own PIN page and those of this phone. */
enum class SettingsPage(val id: String, val title: String, val adminOnly: Boolean = false) {
    ME("me", "My PIN and lock"),
    PRINTER("printer", "Printer and labels"),
    LABEL("label", "Label size"),
    QR("qr", "QR size on rolls"),
    QUALITY("quality", "Print quality"),
    LOOK("look", "Appearance and language"),
    REMINDER("reminder", "Daily stock reminder"),
    PLACES("places", "Places", true),
    CUTTING("cutting", "Cutting and customers", true),
    SECURITY("security", "Users and security", true),
    SHEET("sheet", "Google Sheet and phones", true);

    companion object {
        fun of(id: String): SettingsPage? = entries.firstOrNull { it.id == id }
    }
}

/** The short list of settings, each with what it holds now, or one [page] of them. */
@Composable
fun SettingsScreen(
    page: String, onPage: (String) -> Unit, onBack: () -> Unit,
    onCustomers: () -> Unit, onUsers: () -> Unit, onCatalog: () -> Unit,
) {
    val snackbar = remember { SnackbarHostState() }
    val me by Graph.session.user.collectAsStateWithLifecycle()
    val admin = me?.isAdmin == true
    val open = SettingsPage.of(page)?.takeIf { admin || !it.adminOnly }
    val go: (SettingsPage) -> Unit = { onPage(it.id) }
    ScreenScaffold(open?.title ?: "Settings", onBack, snackbar) { padding ->
        FormBody(padding) {
            when (open) {
                null -> SettingsList(admin, snackbar, go, onCatalog)
                SettingsPage.ME -> MePage(snackbar)
                SettingsPage.PRINTER -> PrinterPage(snackbar, go)
                SettingsPage.LABEL -> LabelPage(snackbar)
                SettingsPage.QR -> { RollScaleSection(); PrinterButtons(snackbar) }
                SettingsPage.QUALITY -> QualityPage(snackbar)
                SettingsPage.LOOK -> LookPage()
                SettingsPage.REMINDER -> ReminderPage(snackbar)
                SettingsPage.PLACES -> PlacesPage()
                SettingsPage.CUTTING -> CuttingPage(onCustomers)
                SettingsPage.SECURITY -> SecurityPage(onUsers)
                SettingsPage.SHEET -> SheetPage(snackbar)
            }
        }
    }
}

/** Small grey explanation under a setting. */
@Composable
private fun Hint(text: String) {
    Text(text, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
}

private fun syncNow(scope: CoroutineScope, snackbar: SnackbarHostState) {
    scope.launch {
        val msg = try { Graph.sync.sync() } catch (e: Exception) { e.message ?: "Sync failed" }
        snackbar.showSnackbar(msg)
    }
}

@Composable
private fun SettingsList(admin: Boolean, snackbar: SnackbarHostState, go: (SettingsPage) -> Unit, onCatalog: () -> Unit) {
    val scope = rememberCoroutineScope()
    val prefs = Graph.prefs
    val tick by prefs.changes.collectAsStateWithLifecycle()
    val me by Graph.session.user.collectAsStateWithLifecycle()
    val products by remember { Graph.db.dao().products() }.collectAsStateWithLifecycle(emptyList())
    // Read again whenever a setting changes.
    val rows = remember(tick, products, admin, UiLang.lang) {
        val sync = prefs.lastSyncMessage
        val syncBad = sync.startsWith("Sync failed")
        val phone = listOfNotNull(
            RowItem(
                R.drawable.lucide_printer, SettingsPage.PRINTER.title,
                "${prefs.printerName ?: "No printer"} · ${prefs.labelWidthMm} × ${prefs.labelHeightMm} mm", warn = prefs.printerName == null,
            ) { go(SettingsPage.PRINTER) },
            RowItem(
                R.drawable.lucide_palette, SettingsPage.LOOK.title,
                AppTheme.of(prefs.appTheme).title.substringAfter(" · ") + " · " + (LANGUAGES.firstOrNull { it.first == UiLang.lang }?.second ?: "English"),
            ) { go(SettingsPage.LOOK) },
            RowItem(
                R.drawable.lucide_bell, SettingsPage.REMINDER.title,
                if (!prefs.reportEnabled) "Off"
                else "%02d:%02d".format(prefs.reportHour, prefs.reportMinute) + " · " + if (prefs.reportAsExcel) "Excel file" else "Text message",
            ) { go(SettingsPage.REMINDER) },
            RowItem(R.drawable.lucide_refresh_cw, "Sync", sync, action = "Sync now", warn = syncBad) { syncNow(scope, snackbar) }.takeIf { !admin },
        )
        val warehouse = listOf(
            RowItem(
                R.drawable.lucide_tags, "Products and groups",
                "${products.count { !it.hidden }} products · ${Category.entries.size} groups", onClick = onCatalog,
            ),
            RowItem(R.drawable.lucide_map_pin, SettingsPage.PLACES.title, prefs.locations.size.let { if (it == 1) "1 place" else "$it places" }) { go(SettingsPage.PLACES) },
            RowItem(
                R.drawable.lucide_scissors, SettingsPage.CUTTING.title,
                if (prefs.shortEndMetres <= 0f) "Never asks about a short end"
                else "Asks when less than ${Lengths.show(prefs.shortEndMetres.toDouble(), prefs.cutInCm)} ${if (prefs.cutInCm) "cm" else "m"} is left",
            ) { go(SettingsPage.CUTTING) },
        )
        val management = listOf(
            RowItem(
                R.drawable.lucide_users, SettingsPage.SECURITY.title,
                when {
                    prefs.lockMinutes > 0 -> "Locks after ${prefs.lockMinutes} min without use"
                    prefs.lockOnLeave -> "Locks when leaving the app"
                    else -> "Does not lock by itself"
                },
            ) { go(SettingsPage.SECURITY) },
            RowItem(R.drawable.lucide_sheet, SettingsPage.SHEET.title, sync, warn = syncBad) { go(SettingsPage.SHEET) },
        )
        Triple(phone, warehouse, management)
    }
    me?.let { u ->
        val role = if (u.isAdmin) "Admin" else if (u.canReceive) "User, can receive" else "User"
        RowList(listOf(RowItem(R.drawable.lucide_user_round, u.name, "$role · PIN, fingerprint, lock") { go(SettingsPage.ME) }))
    }
    RowHeading("This phone")
    RowList(rows.first)
    if (admin) {
        RowHeading("Warehouse")
        RowList(rows.second)
        RowHeading("Management")
        RowList(rows.third)
    }
}

@Composable
private fun MePage(snackbar: SnackbarHostState) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val prefs = Graph.prefs
    val me by Graph.session.user.collectAsStateWithLifecycle()
    var changingPin by remember { mutableStateOf(false) }
    me?.let { u ->
        Text("Signed in as ${u.name} · ${if (u.isAdmin) "Admin" else if (u.canReceive) "User, can receive" else "User"}")
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(onClick = { changingPin = true }) { Text("Change my PIN") }
            OutlinedButton(onClick = { Graph.session.lock() }) { Text("Lock / switch user") }
        }
        if (Biometric.available(context)) {
            var bio by remember { mutableStateOf(prefs.biometricUserId == u.id) }
            SwitchRow("Unlock with fingerprint or face as ${u.name}", bio) { on ->
                if (on) {
                    Biometric.ask(context, "Use fingerprint or face", "To unlock as ${u.name} on this phone", onOk = {
                        prefs.biometricUserId = u.id
                        bio = true
                    })
                } else {
                    prefs.biometricUserId = ""
                    bio = false
                }
            }
            Hint(
                "Anyone whose fingerprint or face is saved in this phone can then open the app as ${u.name}. " +
                    "Only one person per phone; others use their PIN.",
            )
        }
        if (changingPin) NewPinDialog(u, "Change my PIN", askCurrent = true, onDone = {
            changingPin = false
            scope.launch { snackbar.showSnackbar("PIN changed") }
        }) { changingPin = false }
    }
}

/** Test label and calibration, on every page where they are needed after a change. */
@Composable
private fun PrinterButtons(snackbar: SnackbarHostState) {
    val scope = rememberCoroutineScope()
    val tick by Graph.prefs.changes.collectAsStateWithLifecycle()
    val selectedAddress = remember(tick) { Graph.prefs.printerAddress }
    var calibrating by remember { mutableStateOf(false) }
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Button(onClick = {
            Graph.printQueue.print(listOf(sampleItem()), "test label")
        }, enabled = selectedAddress != null) { Text("Print test label") }
        OutlinedButton(onClick = {
            calibrating = true
            scope.launch {
                snackbar.showSnackbar(Graph.printQueue.calibrate())
                calibrating = false
            }
        }, enabled = selectedAddress != null && !calibrating) { Text(if (calibrating) "Calibrating…" else "Calibrate printer") }
    }
}

@Composable
private fun PrinterPage(snackbar: SnackbarHostState, go: (SettingsPage) -> Unit) {
    val prefs = Graph.prefs
    val printer = Graph.printer
    val tick by prefs.changes.collectAsStateWithLifecycle()
    val selectedAddress = remember(tick) { prefs.printerAddress }
    var paired by remember { mutableStateOf<List<PairedPrinter>>(emptyList()) }
    var btMessage by remember { mutableStateOf<String?>(null) }
    fun refreshPrinters() {
        paired = printer.paired()
        btMessage = when {
            !printer.hasPermission() -> "Allow Nearby devices so the app can see the printer."
            !printer.bluetoothOn() -> "Bluetooth is off."
            paired.isEmpty() -> "No paired devices. Pair the XP-420B in Android Bluetooth settings first (PIN is usually 0000 or 1234)."
            else -> null
        }
    }
    val btPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { refreshPrinters() }
    LaunchedEffect(Unit) {
        if (Build.VERSION.SDK_INT >= 31 && !printer.hasPermission()) btPermission.launch(Manifest.permission.BLUETOOTH_CONNECT)
        else refreshPrinters()
    }
    // The paired devices are listed until one is chosen, then only on Change.
    var choosing by remember { mutableStateOf(prefs.printerAddress == null) }

    RowHeading("Printer")
    RowList(
        listOf(
            RowItem(
                R.drawable.lucide_printer, remember(tick) { prefs.printerName } ?: "No printer", if (selectedAddress != null) "Chosen" else "Choose one below",
                action = if (choosing) "Close" else "Change", warn = selectedAddress == null,
            ) { choosing = !choosing; if (choosing) refreshPrinters() },
        ),
    )
    if (choosing) {
        btMessage?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        paired.forEach { p ->
            Row(
                Modifier.fillMaxWidth().clickable {
                    prefs.printerAddress = p.address
                    prefs.printerName = p.name
                    choosing = false
                },
                verticalAlignment = Alignment.CenterVertically,
            ) {
                RadioButton(selected = p.address == selectedAddress, onClick = {
                    prefs.printerAddress = p.address
                    prefs.printerName = p.name
                    choosing = false
                })
                Column {
                    Text(p.name)
                    Text(p.address, style = MonoStyle, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
        OutlinedButton(onClick = {
            if (Build.VERSION.SDK_INT >= 31 && !printer.hasPermission()) btPermission.launch(Manifest.permission.BLUETOOTH_CONNECT)
            else refreshPrinters()
        }) { Text("Refresh paired devices") }
    } else {
        btMessage?.let { Hint(it) }
    }
    PrinterButtons(snackbar)

    RowHeading("Label")
    val rows = remember(tick) {
        val gap = Format.qty(prefs.gapMm.toDouble())
        listOf(
            RowItem(R.drawable.lucide_ruler, SettingsPage.LABEL.title, "${prefs.labelWidthMm} × ${prefs.labelHeightMm} mm · gap $gap mm") { go(SettingsPage.LABEL) },
            RowItem(
                R.drawable.lucide_qr_code, SettingsPage.QR.title,
                if (prefs.rollScale >= 100 || prefs.rollScaleGroups.isEmpty()) "Full size"
                else "${prefs.rollScale}% · " + Category.everything.filter { it.name in prefs.rollScaleGroups }.joinToString(", ") { it.label },
            ) { go(SettingsPage.QR) },
            RowItem(R.drawable.lucide_settings, SettingsPage.QUALITY.title, "Darkness ${prefs.density} · Speed ${prefs.speed}") { go(SettingsPage.QUALITY) },
        )
    }
    RowList(rows)

    RowHeading("Print automatically after")
    var autoCut by remember { mutableStateOf(prefs.autoPrintCut) }
    var autoShip by remember { mutableStateOf(prefs.autoPrintShip) }
    var autoDamage by remember { mutableStateOf(prefs.autoPrintDamage) }
    var autoUndoRoll by remember { mutableStateOf(prefs.autoPrintUndoRoll) }
    var autoSplit by remember { mutableStateOf(prefs.autoPrintSplit) }
    RowCard {
        SwitchLine("Cut", "Customer label", autoCut) { autoCut = it; prefs.autoPrintCut = it }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        SwitchLine("Ship out", "Customer label", autoShip) { autoShip = it; prefs.autoPrintShip = it }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        SwitchLine("Damage report", "DAMAGED label", autoDamage) { autoDamage = it; prefs.autoPrintDamage = it }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        SwitchLine("Undo of a cut", "OPEN label for the new roll", autoUndoRoll) { autoUndoRoll = it; prefs.autoPrintUndoRoll = it }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        SwitchLine("Split at a joint", "Labels of both rolls", autoSplit) { autoSplit = it; prefs.autoPrintSplit = it }
    }
    Hint(
        "When a switch is off, a Print customer label button appears after each cut or ship out, and a Label button " +
            "sits beside every earlier ship out, cut or damage report of a roll in Ship out. " +
            "Cut and Ship out both need a customer name.",
    )
}

@Composable
private fun LabelPage(snackbar: SnackbarHostState) {
    val prefs = Graph.prefs
    var gap by remember { mutableStateOf(prefs.gapMm.toString()) }
    LabelSizeSection()
    OutlinedTextField(
        gap, { gap = it; it.toFloatOrNull()?.let { v -> prefs.gapMm = v } },
        label = { Text("Gap mm") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
    )
    PrinterButtons(snackbar)
    Hint(
        "Blank labels skipped between prints? Set the label size and gap to the real roll (measure with a ruler), " +
            "then Calibrate printer. Calibrate again after every new roll.",
    )
}

@Composable
private fun QualityPage(snackbar: SnackbarHostState) {
    val prefs = Graph.prefs
    var density by remember { mutableStateOf(prefs.density.toString()) }
    var speed by remember { mutableStateOf(prefs.speed) }
    var invert by remember { mutableStateOf(prefs.invert) }
    var direction by remember { mutableStateOf(prefs.direction) }
    OutlinedTextField(
        density, { density = it; it.toIntOrNull()?.takeIf { v -> v in 1..15 }?.let { v -> prefs.density = v } },
        label = { Text("Darkness 1–15") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
    )
    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
        Text("Speed", modifier = Modifier.padding(end = 4.dp))
        (Tspl.MIN_SPEED..Tspl.MAX_SPEED).forEach { v ->
            FilterChip(selected = speed == v, onClick = { speed = v; prefs.speed = v }, label = { Text("$v") })
        }
    }
    Hint(
        "If barcodes print faint or patchy: Darkness 10–12 and Speed 2–3, then Print test label. " +
            "Clean the print head with alcohol if a white line runs through every label.",
    )
    SwitchRow("Rotate label 180°", direction == 0) { direction = if (it) 0 else 1; prefs.direction = direction }
    SwitchRow("Invert (if labels print as negatives)", invert) { invert = it; prefs.invert = it }
    PrinterButtons(snackbar)
}

private val LANGUAGES = listOf("en" to "English", "fa" to "فارسی", "ar" to "العربية")

@Composable
private fun LookPage() {
    val prefs = Graph.prefs
    val tick by prefs.changes.collectAsStateWithLifecycle()
    val currentTheme = remember(tick) { AppTheme.of(prefs.appTheme) }
    AppTheme.entries.forEach { t ->
        ThemeOption(t, selected = t == currentTheme) { prefs.appTheme = t.id }
    }
    Hint(
        "Changes only colours and styling on this phone. Stock, users and settings stay the same.",
    )
    Text("Language", style = MaterialTheme.typography.labelLarge)
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        LANGUAGES.forEach { (code, name) ->
            androidx.compose.material3.FilterChip(
                selected = UiLang.lang == code, onClick = { prefs.language = code; prefs.languagePending = code != "en"; UiLang.lang = code }, label = { Text(name) },
            )
        }
    }
    Hint(
        "Persian and Arabic change only the words of menus and messages on this phone. Layout, numbers, codes and printed labels stay the same.",
    )
}

@Composable
private fun ReminderPage(snackbar: SnackbarHostState) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val prefs = Graph.prefs
    val notifPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {}
    var hour by remember { mutableStateOf("%02d".format(prefs.reportHour)) }
    var minute by remember { mutableStateOf("%02d".format(prefs.reportMinute)) }
    var reportOn by remember { mutableStateOf(prefs.reportEnabled) }
    var reportExcel by remember { mutableStateOf(prefs.reportAsExcel) }
    SwitchRow("Daily reminder to send the stock list", reportOn) { on ->
        reportOn = on
        prefs.reportEnabled = on
        if (on && Build.VERSION.SDK_INT >= 33) notifPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
        ReportWorker.schedule(context)
    }
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        OutlinedTextField(
            hour, { v -> hour = v.filter { it.isDigit() }.take(2) }, label = { Text("Hour") }, singleLine = true,
            modifier = Modifier.weight(1f), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        )
        OutlinedTextField(
            minute, { v -> minute = v.filter { it.isDigit() }.take(2) }, label = { Text("Minute") }, singleLine = true,
            modifier = Modifier.weight(1f), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        )
        OutlinedButton(onClick = {
            prefs.reportHour = hour.toIntOrNull() ?: 17
            prefs.reportMinute = minute.toIntOrNull() ?: 0
            ReportWorker.schedule(context)
            scope.launch { snackbar.showSnackbar("Reminder set for %02d:%02d".format(prefs.reportHour, prefs.reportMinute)) }
        }) { Text("Save time") }
    }
    SwitchRow("Send the reminder report as an Excel file", reportExcel) { reportExcel = it; prefs.reportAsExcel = it }
    Hint(
        "WhatsApp does not allow apps to post to a group by themselves. At this time the phone shows a notification; " +
            "tap it, pick WhatsApp (or WhatsApp Business) in the share list, then pick the group.",
    )
    Button(onClick = { scope.launch { Graph.shareStockReport(context) } }) {
        Text(if (reportExcel) "Send stock Excel now" else "Send stock list now")
    }
}

@Composable
private fun PlacesPage() {
    val prefs = Graph.prefs
    var locations by remember { mutableStateOf(prefs.locations) }
    var newLocation by remember { mutableStateOf("") }
    Hint(
        "Places where goods are kept, e.g. Warehouse 1, Warehouse 2 - Floor 1, Showroom. " +
            "They appear as buttons on Receive, Print by hand and Stock.",
    )
    locations.forEach { loc ->
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text(loc, modifier = Modifier.weight(1f))
            TextButton(onClick = {
                locations = locations - loc
                prefs.locations = locations
                if (prefs.currentLocation == loc) prefs.currentLocation = ""
            }) { Text("Remove") }
        }
    }
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        OutlinedTextField(
            newLocation, { newLocation = it }, label = { Text("New location") }, singleLine = true,
            modifier = Modifier.weight(1f),
        )
        OutlinedButton(onClick = {
            val name = newLocation.trim()
            if (name.isNotEmpty() && name !in locations) {
                locations = locations + name
                prefs.locations = locations
            }
            newLocation = ""
        }, enabled = newLocation.isNotBlank()) { Text("Add") }
    }
}

@Composable
private fun CuttingPage(onCustomers: () -> Unit) {
    val prefs = Graph.prefs
    var endCm by remember { mutableStateOf(prefs.cutInCm) }
    var shortEnd by remember { mutableStateOf(Lengths.show(prefs.shortEndMetres.toDouble(), endCm)) }
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        OutlinedTextField(
            shortEnd,
            { v ->
                shortEnd = v
                val m = if (v.trim() == "0") 0.0 else Lengths.parse(v, endCm)
                m?.let { prefs.shortEndMetres = it.toFloat() }
            },
            label = { Text("Short end below") }, singleLine = true, modifier = Modifier.weight(1f),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        )
        FilterChip(selected = !endCm, onClick = {
            if (endCm) { endCm = false; shortEnd = Lengths.show(prefs.shortEndMetres.toDouble(), false) }
        }, label = { Text("m") })
        FilterChip(selected = endCm, onClick = {
            if (!endCm) { endCm = true; shortEnd = Lengths.show(prefs.shortEndMetres.toDouble(), true) }
        }, label = { Text("cm") })
    }
    Hint(
        "When a cut would leave less than this on the roll, the app asks: give the whole roll, " +
            "write the end off as waste, or keep it. Set 0 to never ask.",
    )
    OutlinedButton(onClick = onCustomers, modifier = Modifier.fillMaxWidth()) { Text("Customers library") }
}

@Composable
private fun SecurityPage(onUsers: () -> Unit) {
    val prefs = Graph.prefs
    var lockMinutes by remember { mutableStateOf(prefs.lockMinutes.toString()) }
    var lockOnLeave by remember { mutableStateOf(prefs.lockOnLeave) }
    OutlinedButton(onClick = onUsers, modifier = Modifier.fillMaxWidth()) { Text("Users") }
    SwitchRow("Lock when leaving the app", lockOnLeave) { lockOnLeave = it; prefs.lockOnLeave = it }
    OutlinedTextField(
        lockMinutes,
        { v -> lockMinutes = v.filter { it.isDigit() }.take(3); lockMinutes.toIntOrNull()?.let { prefs.lockMinutes = it } },
        label = { Text("Lock after minutes without use (0 = never)") }, singleLine = true,
        modifier = Modifier.fillMaxWidth(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
    )
    Hint(
        "For this phone. With both off the app stays open until someone taps the lock on Home.",
    )
}

@Composable
private fun SheetPage(snackbar: SnackbarHostState) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val prefs = Graph.prefs
    val tick by prefs.changes.collectAsStateWithLifecycle()
    val syncMessage = remember(tick) { prefs.lastSyncMessage }
    var url by remember { mutableStateOf(prefs.webAppUrl) }
    var token by remember { mutableStateOf(prefs.token) }
    var sheet by remember { mutableStateOf(prefs.sheetUrl) }
    var device by remember { mutableStateOf(prefs.deviceCode) }
    LaunchedEffect(tick) { if (sheet.isBlank()) sheet = prefs.sheetUrl }
    OutlinedTextField(url, { url = it; prefs.webAppUrl = it }, label = { Text("Web app URL (…/exec)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
    OutlinedTextField(token, { token = it; prefs.token = it }, label = { Text("Token") }, singleLine = true, modifier = Modifier.fillMaxWidth())
    OutlinedTextField(sheet, { sheet = it; prefs.sheetUrl = it }, label = { Text("Sheet link (filled in after the first sync)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
    Text(syncMessage, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    val backup = remember(tick) { prefs.lastBackup }
    val backupOld = System.currentTimeMillis() - backup > 2 * 24 * 3600 * 1000L
    Text(
        if (backup == 0L) "No sheet backup yet. In Apps Script run setup once to start the nightly backup."
        else "Last sheet backup ${Format.dateTime(backup)}" + if (backupOld) " · more than 2 days ago" else "",
        style = MaterialTheme.typography.bodySmall,
        color = if (backup == 0L || backupOld) LocalStatus.current.warn else MaterialTheme.colorScheme.onSurfaceVariant,
    )
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Button(onClick = { syncNow(scope, snackbar) }) { Text("Sync now") }
        OutlinedButton(onClick = { Share.openUrl(context, prefs.sheetUrl) }, enabled = sheet.isNotBlank()) { Text("Open sheet") }
    }
    val phones = remember(tick) { com.zinax.stock.data.Devices.parse(prefs.devicesJson) }
    if (phones.isNotEmpty()) {
        Text("Phones", style = MaterialTheme.typography.labelLarge)
        val now = System.currentTimeMillis()
        phones.forEach { d ->
            val old = d.device != prefs.deviceCode && d.daysSince(now) >= com.zinax.stock.data.Devices.STALE_DAYS
            Text(
                "Phone ${d.device}" + (if (d.device == prefs.deviceCode) " (this phone)" else "") +
                    " · ${d.user.ifBlank { "—" }} · ${d.appVersion.ifBlank { "—" }} · last sync ${Format.dateTime(d.at)}",
                style = MaterialTheme.typography.bodySmall,
                color = if (old) LocalStatus.current.warn else MaterialTheme.colorScheme.onSurfaceVariant,
            )
            if (d.shared) Text(
                "Two phones use letter ${d.device} and can print the same label ID. On one of them choose a letter that is not in this list.",
                style = MaterialTheme.typography.bodySmall, color = LocalStatus.current.bad,
            )
        }
    }
    OutlinedTextField(
        device, { v -> device = LabelId.cleanDeviceCode(v); prefs.deviceCode = device },
        label = { Text("Device letter in label IDs (A, B, C… one per phone)") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
    )
}

/** One theme choice with three colour dots. */
@Composable
private fun ThemeOption(theme: AppTheme, selected: Boolean, onClick: () -> Unit) {
    val dots = when (theme) {
        AppTheme.TEAL -> listOf(Zinax.Teal, Zinax.Navy, Zinax.Background)
        AppTheme.EMERALD -> listOf(Emerald.Primary, Emerald.Heading, Emerald.Background)
    }
    val scheme = MaterialTheme.colorScheme
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = scheme.surface,
        border = BorderStroke(if (selected) 2.dp else 1.dp, if (selected) scheme.primary else scheme.outlineVariant),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Row(Modifier.padding(horizontal = 12.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            RadioButton(selected = selected, onClick = onClick)
            Text(theme.title, modifier = Modifier.weight(1f))
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                dots.forEach { c ->
                    Surface(color = c, shape = RoundedCornerShape(4.dp), border = BorderStroke(1.dp, scheme.outlineVariant), modifier = Modifier.size(16.dp)) {}
                }
            }
        }
    }
}

@Composable
private fun SwitchRow(text: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(text, modifier = Modifier.weight(1f))
        Switch(checked = checked, onCheckedChange = onChange)
    }
}

/** A switch on a line of a card, with what it does under its name. */
@Composable
private fun SwitchLine(title: String, detail: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable { onChange(!checked) }.padding(horizontal = 14.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium)
            Text(detail, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Switch(checked = checked, onCheckedChange = onChange)
    }
}
