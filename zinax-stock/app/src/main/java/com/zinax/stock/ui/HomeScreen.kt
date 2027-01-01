package com.zinax.stock.ui

import android.app.Activity
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavController
import com.zinax.stock.CrashLog
import com.zinax.stock.Graph
import com.zinax.stock.R
import com.zinax.stock.Routes
import com.zinax.stock.Share
import com.zinax.stock.core.Format
import com.zinax.stock.ui.theme.LocalLook
import com.zinax.stock.ui.theme.LocalStatus
import com.zinax.stock.ui.theme.Zinax
import kotlinx.coroutines.launch

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun HomeScreen(nav: NavController) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val prefs = Graph.prefs
    val tick by prefs.changes.collectAsStateWithLifecycle()
    val stock by remember { Graph.db.dao().inStock() }.collectAsStateWithLifecycle(emptyList())
    val pending by remember { Graph.db.dao().pendingItemCount() }.collectAsStateWithLifecycle(0)
    val products by remember { Graph.db.dao().products() }.collectAsStateWithLifecycle(emptyList())
    val low = remember(products, stock) { com.zinax.stock.data.LowStock.lines(products, stock) }
    val status = LocalStatus.current
    val printer = remember(tick) { prefs.printerName }
    val me by Graph.session.user.collectAsStateWithLifecycle()
    val canReceive = me?.mayReceive == true
    val isAdmin = me?.isAdmin == true
    val waiting by remember { Graph.db.dao().pendingRequests() }.collectAsStateWithLifecycle(emptyList())
    val myWaiting = waiting.count { it.requestedBy == me?.name }
    val sheetUrl = remember(tick) { prefs.sheetUrl }
    val syncMessage = remember(tick) { prefs.lastSyncMessage }
    val syncFailed = syncMessage.startsWith("Sync failed")
    val lastSync = remember(tick) { prefs.lastServerSync }

    // A newer APK on GitHub, offered at the top of the page.
    val installed = remember {
        try {
            val info = context.packageManager.getPackageInfo(context.packageName, 0)
            androidx.core.content.pm.PackageInfoCompat.getLongVersionCode(info) to info.versionName.orEmpty()
        } catch (_: Exception) { 0L to "" }
    }
    var update by remember { mutableStateOf<com.zinax.stock.sync.UpdateCheck.Update?>(null) }
    LaunchedEffect(Unit) { update = com.zinax.stock.sync.UpdateCheck.latest()?.takeIf { installed.first > 0 && it.code > installed.first } }

    // The last unexpected close, offered once so it can be sent for fixing.
    var crash by remember { mutableStateOf(CrashLog.read(context)) }
    crash?.let { report ->
        androidx.compose.material3.AlertDialog(
            onDismissRequest = {},
            title = { Text("The app closed unexpectedly") },
            text = {
                Text(
                    "The last time, Zinax Stock closed by itself. Send this report (for example on WhatsApp) so the problem can be fixed. " +
                        "It contains only the error, the phone model and the app version.",
                )
            },
            confirmButton = {
                androidx.compose.material3.TextButton(onClick = {
                    CrashLog.clear(context)
                    crash = null
                    Share.text(context, report)
                }) { Text("Send report") }
            },
            dismissButton = {
                androidx.compose.material3.TextButton(onClick = { CrashLog.clear(context); crash = null }) { Text("Close") }
            },
        )
    }

    val look = LocalLook.current
    val emerald = look.header != null
    val syncNow: () -> Unit = {
        scope.launch {
            val msg = try { Graph.sync.sync() } catch (e: Exception) { e.message ?: "Sync failed" }
            snackbar.showSnackbar(msg)
        }
    }
    // White status-bar icons over the green header; back to normal on other screens.
    val view = LocalView.current
    val darkSystem = isSystemInDarkTheme()
    DisposableEffect(emerald, darkSystem) {
        val window = (view.context as? Activity)?.window
        val controller = window?.let { WindowCompat.getInsetsController(it, view) }
        controller?.isAppearanceLightStatusBars = !emerald && !darkSystem
        onDispose { controller?.isAppearanceLightStatusBars = !darkSystem }
    }

    var sending by remember { mutableStateOf(false) }

    ScreenScaffold(
        title = "Zinax Stock",
        onBack = null,
        snackbar = snackbar,
        showTopBar = !emerald,
        titleContent = {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Icon(painterResource(R.drawable.lucide_boxes), contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(30.dp))
                Text("Zinax Stock", fontSize = 25.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onBackground, maxLines = 1)
            }
        },
        actions = {
            val tint = MaterialTheme.colorScheme.onBackground
            HeaderButton(R.drawable.lucide_refresh_cw, "Sync now", tint, null, syncNow)
            HeaderButton(R.drawable.lucide_lock_keyhole, "Lock", tint, null) { Graph.session.lock() }
            HeaderButton(R.drawable.lucide_settings, "Settings", tint, null) { nav.navigate(Routes.settings()) }
        },
    ) { padding ->
        Column(Modifier.fillMaxSize().padding(padding)) {
            val now: @Composable (Color) -> Unit = { color ->
                FlowRow(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    me?.let { StatusLine(R.drawable.lucide_user_round, it.name, color) }
                    StatusLine(R.drawable.lucide_printer, printer ?: "No printer", color)
                    StatusLine(
                        if (syncFailed) R.drawable.lucide_circle_alert else R.drawable.lucide_circle_check,
                        when {
                            syncFailed -> "Sync failed"
                            lastSync == 0L -> "Not synced yet"
                            Format.date(lastSync) == Format.date(System.currentTimeMillis()) -> "Synced ${Format.dateTime(lastSync).substringAfter(' ')}"
                            else -> "Synced ${Format.dateTime(lastSync)}"
                        },
                        color,
                    )
                }
            }
            if (look.header != null) {
                GradientHeader(look.header, { now(Color.White) }, syncNow, onLock = { Graph.session.lock() }, onSettings = { nav.navigate(Routes.settings()) })
            }
            Column(
                Modifier.weight(1f).fadeTop(MaterialTheme.colorScheme.background, if (emerald) 12.dp else 0.dp).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(top = if (emerald) 12.dp else 2.dp, bottom = 12.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                if (!emerald) now(MaterialTheme.colorScheme.onSurfaceVariant)
                update?.let { u ->
                    Surface(
                        color = status.okSoft, shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).clickable { Share.openUrl(context, u.url) },
                    ) {
                        Text(
                            "New version ${u.name.ifBlank { "available" }} · tap to download (now ${installed.second})",
                            color = status.ok, fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                        )
                    }
                }

                // Only what needs someone; on a normal day this row is not there.
                val stale = remember(tick, isAdmin) {
                    if (!isAdmin) emptyList()
                    else com.zinax.stock.data.Devices.stale(com.zinax.stock.data.Devices.parse(prefs.devicesJson), prefs.deviceCode, System.currentTimeMillis())
                }
                val shared = remember(tick, isAdmin) {
                    com.zinax.stock.data.Devices.sharedLetters(com.zinax.stock.data.Devices.parse(prefs.devicesJson), prefs.deviceCode, isAdmin)
                }
                if (syncFailed || shared.isNotEmpty() || printer == null || pending > 0 || low.isNotEmpty() || stale.isNotEmpty()) {
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (syncFailed) Alert(R.drawable.lucide_circle_alert, "Sync failed") { scope.launch { snackbar.showSnackbar(syncMessage) } }
                        shared.forEach { letter ->
                            Alert(R.drawable.lucide_smartphone, "Two phones use letter $letter") {
                                if (isAdmin) nav.navigate(Routes.settings(SettingsPage.SHEET.id))
                                else scope.launch { snackbar.showSnackbar("Two phones can print the same label ID. Ask an admin to change the letter of one of them.") }
                            }
                        }
                        if (printer == null) Alert(R.drawable.lucide_printer, "No printer") { nav.navigate(Routes.settings(SettingsPage.PRINTER.id)) }
                        if (pending > 0) Alert(R.drawable.lucide_refresh_cw, "$pending to sync", syncNow)
                        if (low.isNotEmpty()) Alert(R.drawable.lucide_triangle_alert, "${low.size} low stock") { nav.navigate(Routes.LOW) }
                        stale.forEach { d ->
                            Alert(
                                R.drawable.lucide_smartphone,
                                "Phone ${d.device}${if (d.user.isNotBlank()) " (${d.user})" else ""} not synced ${d.daysSince(System.currentTimeMillis())} days",
                            ) { nav.navigate(Routes.settings(SettingsPage.SHEET.id)) }
                        }
                    }
                }

                ScanCard { nav.navigate(Routes.history()) }
                TileRow {
                    Tile(R.drawable.lucide_truck, "Ship out", "For a customer", it) { nav.navigate(Routes.shipOut()) }
                    Tile(R.drawable.lucide_scissors, "Cut", "Metres from a roll", it) { nav.navigate(Routes.cut()) }
                }
                TileRow {
                    Tile(R.drawable.lucide_boxes, "Stock", "${stock.size} packages", it) { nav.navigate(Routes.STOCK) }
                    if (canReceive) Tile(R.drawable.lucide_package_plus, "Receive", "Shipments, labels", it) { nav.navigate(Routes.RECEIVE_HOME) }
                    else Tile(R.drawable.lucide_move, "Move", "Scan rolls to a place", it) { nav.navigate(Routes.MOVE_SCAN) }
                }

                val waitingCount = if (isAdmin) waiting.size else myWaiting
                RowList(
                    listOfNotNull(
                        RowItem(R.drawable.lucide_move, "Move by scan") { nav.navigate(Routes.MOVE_SCAN) }.takeIf { canReceive },
                        RowItem(R.drawable.lucide_clipboard_check, "Stock count") { nav.navigate(Routes.COUNT) },
                        RowItem(R.drawable.lucide_file_chart_column, "Reports") { nav.navigate(Routes.OUT_REPORT) },
                        RowItem(
                            R.drawable.lucide_clipboard_list, if (isAdmin) "Requests" else "My requests",
                            badge = if (waitingCount > 0) "$waitingCount waiting" else null,
                        ) { nav.navigate(Routes.requests()) },
                    ),
                )
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    PillButton(R.drawable.lucide_share_2, "Send stock list", Modifier.weight(1f)) { sending = true }
                    PillButton(R.drawable.lucide_sheet, "Google Sheet", Modifier.weight(1f)) {
                        if (sheetUrl.isNotBlank()) Share.openUrl(context, sheetUrl)
                        else scope.launch { snackbar.showSnackbar("The Google Sheet is not set up yet. An admin does it in Settings.") }
                    }
                }
            }
        }
    }

    if (sending) androidx.compose.material3.AlertDialog(
        onDismissRequest = { sending = false },
        title = { Text("Send stock list") },
        text = {
            val send: (Boolean) -> Unit = { excel -> sending = false; scope.launch { Graph.shareStockReport(context, excel = excel) } }
            RowList(
                listOf(
                    RowItem(R.drawable.lucide_file_spreadsheet, "Excel file", "The whole stock") { send(true) },
                    RowItem(R.drawable.lucide_message_square, "Text message", "Stock, and today's ship-outs and cuts") { send(false) },
                ),
            )
        },
        confirmButton = { TextButton(onClick = { sending = false }) { Text("Cancel") } },
    )
}

/** Lets a scrolled page fade out under the header instead of being cut off straight, green card against green header. */
private fun Modifier.fadeTop(page: Color, height: Dp): Modifier = drawWithContent {
    drawContent()
    if (height > 0.dp) drawRect(Brush.verticalGradient(listOf(page, page.copy(alpha = 0f)), endY = height.toPx()), size = Size(size.width, height.toPx()))
}

/** Theme 2 header: green gradient up to the top edge, curved bottom, faint circles, white title and round buttons. */
@Composable
private fun GradientHeader(brush: Brush, now: @Composable () -> Unit, onSync: () -> Unit, onLock: () -> Unit, onSettings: () -> Unit) {
    val shape = RoundedCornerShape(bottomStart = 28.dp, bottomEnd = 28.dp)
    Box(Modifier.fillMaxWidth().clip(shape).background(brush)) {
        // Decorative translucent circles, drawn rather than laid out so they take no room in the header.
        Box(
            Modifier.matchParentSize().drawBehind {
                drawCircle(Color.White.copy(alpha = 0.10f), 90.dp.toPx(), Offset(size.width - 42.dp.toPx(), 26.dp.toPx()))
                drawCircle(Color.White.copy(alpha = 0.07f), 60.dp.toPx(), Offset(size.width / 2 + 30.dp.toPx(), size.height + 10.dp.toPx()))
            },
        )
        Column(
            Modifier.statusBarsPadding().padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(painterResource(R.drawable.lucide_boxes), contentDescription = null, tint = Color.White, modifier = Modifier.size(32.dp))
                Text("Zinax Stock", fontSize = 25.sp, fontWeight = FontWeight.Bold, color = Color.White, maxLines = 1, modifier = Modifier.weight(1f))
                val circle = Color.White.copy(alpha = 0.18f)
                HeaderButton(R.drawable.lucide_refresh_cw, "Sync now", Color.White, circle, onSync)
                HeaderButton(R.drawable.lucide_lock_keyhole, "Lock", Color.White, circle, onLock)
                HeaderButton(R.drawable.lucide_settings, "Settings", Color.White, circle, onSettings)
            }
            now()
        }
    }
}

/** A top-bar icon button; on Theme 2 it sits in a translucent circle. */
@Composable
private fun HeaderButton(icon: Int, label: String, tint: Color, circle: Color?, onClick: () -> Unit) {
    if (circle == null) {
        IconButton(onClick = onClick) { Icon(painterResource(icon), contentDescription = label, tint = tint, modifier = Modifier.size(24.dp)) }
    } else {
        Surface(onClick = onClick, shape = CircleShape, color = circle, modifier = Modifier.size(42.dp)) {
            Box(contentAlignment = Alignment.Center) {
                Icon(painterResource(icon), contentDescription = label, tint = tint, modifier = Modifier.size(22.dp))
            }
        }
    }
}

/** Who is signed in, the printer, the last sync: small, under the title. */
@Composable
private fun StatusLine(icon: Int, text: String, color: Color) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Icon(painterResource(icon), contentDescription = null, tint = color, modifier = Modifier.size(17.dp))
        Text(text, color = color, fontSize = 14.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

/** Something that needs attention, in amber; a tap goes to it. */
@Composable
private fun Alert(icon: Int, text: String, onClick: () -> Unit) {
    val status = LocalStatus.current
    Surface(onClick = onClick, color = status.warnSoft, shape = RoundedCornerShape(50)) {
        Row(
            Modifier.heightIn(min = 36.dp).padding(start = 10.dp, end = 14.dp, top = 6.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Icon(painterResource(icon), contentDescription = null, tint = status.warn, modifier = Modifier.size(18.dp))
            Text(text, color = status.warn, fontSize = 14.sp, fontWeight = FontWeight.Bold)
        }
    }
}

/** The big button of the page: scan any label to see it and act on it. */
@Composable
private fun ScanCard(onClick: () -> Unit) {
    val look = LocalLook.current
    val shape = RoundedCornerShape(look.cardRadius)
    Surface(onClick = onClick, shape = shape, color = Color.Transparent, modifier = Modifier.fillMaxWidth()) {
        Row(
            Modifier.background(look.primaryCard).padding(horizontal = 18.dp, vertical = 16.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Icon(painterResource(R.drawable.lucide_scan_line), contentDescription = null, tint = Color.White, modifier = Modifier.size(40.dp))
            Column(Modifier.weight(1f)) {
                Text("Scan a label", color = Color.White, fontSize = 21.sp, fontWeight = FontWeight.Bold)
                Text("Its history, and ship, cut or move it", color = Color.White, fontSize = 15.sp, lineHeight = 20.sp)
            }
        }
    }
}

/** Two tiles of the same height. */
@Composable
private fun TileRow(content: @Composable RowScope.(Modifier) -> Unit) {
    Row(Modifier.height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        content(Modifier.weight(1f).fillMaxHeight())
    }
}

/** A pill button with an icon. */
@Composable
private fun PillButton(icon: Int, text: String, modifier: Modifier, onClick: () -> Unit) {
    val look = LocalLook.current
    val scheme = MaterialTheme.colorScheme
    Surface(
        onClick = onClick, modifier = modifier.heightIn(min = 50.dp), shape = RoundedCornerShape(50),
        color = scheme.surface, border = BorderStroke(1.dp, scheme.outline),
    ) {
        Row(
            Modifier.padding(horizontal = 10.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
        ) {
            Icon(painterResource(icon), contentDescription = null, tint = look.buttonIcon, modifier = Modifier.size(21.dp))
            Text(text, color = look.buttonText, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

/** A main job of the day: icon, bold name, one line about it. */
@Composable
private fun Tile(icon: Int, title: String, subtitle: String, modifier: Modifier, onClick: () -> Unit) {
    val look = LocalLook.current
    val shape = RoundedCornerShape(look.cardRadius)
    Surface(
        onClick = onClick, shape = shape, color = MaterialTheme.colorScheme.surface, border = BorderStroke(1.dp, look.cardBorder),
        modifier = modifier.shadow(look.cardElevation, shape, ambientColor = look.shadow, spotColor = look.shadow),
    ) {
        Column(Modifier.padding(horizontal = 14.dp, vertical = 13.dp)) {
            if (look.iconBox != null) {
                Box(Modifier.size(44.dp).background(look.iconBox, RoundedCornerShape(13.dp)), contentAlignment = Alignment.Center) {
                    Icon(painterResource(icon), contentDescription = null, tint = look.icon, modifier = Modifier.size(26.dp))
                }
            } else {
                Icon(painterResource(icon), contentDescription = null, tint = look.icon, modifier = Modifier.size(32.dp))
            }
            Text(title, color = look.heading, fontSize = 20.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 8.dp))
            Text(subtitle, color = look.body, fontSize = 14.sp, lineHeight = 18.sp)
        }
    }
}
