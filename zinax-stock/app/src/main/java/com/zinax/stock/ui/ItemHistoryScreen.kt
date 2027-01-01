package com.zinax.stock.ui

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.TextButton
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import com.zinax.stock.R
import com.zinax.stock.core.Category
import com.zinax.stock.ui.theme.LocalLook
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions
import com.zinax.stock.Graph
import com.zinax.stock.core.Format
import com.zinax.stock.core.LabelId
import com.zinax.stock.data.Item
import com.zinax.stock.data.ItemStatus
import com.zinax.stock.data.Movement
import com.zinax.stock.data.MovementType
import com.zinax.stock.data.Shipment
import com.zinax.stock.ui.theme.LocalStatus
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.launch

private fun typeName(type: String) = when (type) {
    MovementType.IN -> "Received"
    MovementType.OUT -> "Shipped out"
    MovementType.CUT -> "Cut"
    MovementType.WASTE -> "Waste"
    MovementType.DAMAGE -> "Damage"
    MovementType.RETURN -> "Returned by customer"
    MovementType.MOVE -> "Moved"
    MovementType.RESERVE -> "Reservation"
    MovementType.SPLIT -> "Piece split off (joint)"
    MovementType.SPLIT_IN -> "Split from another roll"
    "ADJUST" -> "Amount changed in the sheet"
    MovementType.EDIT -> "Edited"
    MovementType.VOID -> "Deleted"
    MovementType.UNDO -> "Undo"
    else -> type
}

private fun typeIcon(type: String) = when (type) {
    MovementType.IN, MovementType.RETURN -> R.drawable.lucide_package_plus
    MovementType.OUT -> R.drawable.lucide_truck
    MovementType.CUT, MovementType.WASTE, MovementType.SPLIT, MovementType.SPLIT_IN -> R.drawable.lucide_scissors
    MovementType.MOVE -> R.drawable.lucide_move
    MovementType.DAMAGE, MovementType.VOID -> R.drawable.lucide_triangle_alert
    MovementType.RESERVE -> R.drawable.lucide_user_round
    MovementType.UNDO -> R.drawable.lucide_refresh_cw
    else -> R.drawable.lucide_clipboard_list
}

private fun who(m: Movement) = m.user.ifBlank { "phone ${m.device}" }

/**
 * Scan one label to see what it is, where it is, and everything that happened to it, with who did it; and ship, cut,
 * move or reprint it from there.
 */
@Composable
fun ItemHistoryScreen(initialId: String, onShip: (String) -> Unit, onCut: (String) -> Unit, onBack: () -> Unit) {
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val status = LocalStatus.current
    val dao = Graph.db.dao()
    // Kept while Ship out or Cut is open on top, so Back returns to the same label and not to the camera.
    var id by rememberSaveable { mutableStateOf(LabelId.normalize(initialId)) }
    var asked by rememberSaveable { mutableStateOf(initialId.isNotBlank()) }
    var moving by remember { mutableStateOf<Item?>(null) }
    // Counts lookups, so the same label scanned twice is looked up twice.
    var tries by remember { mutableStateOf(0) }
    var typed by remember { mutableStateOf("") }
    var item by remember { mutableStateOf<Item?>(null) }
    var shipment by remember { mutableStateOf<Shipment?>(null) }
    var looked by remember { mutableStateOf(false) }
    val history by remember(id) { if (id.isEmpty()) flowOf(emptyList()) else dao.movementsOf(id) }
        .collectAsStateWithLifecycle(emptyList())

    // Reload the package whenever its history changes, so a move or cut made elsewhere shows at once.
    LaunchedEffect(id, history.size, tries) {
        if (id.isEmpty()) return@LaunchedEffect
        item = dao.item(id)
        shipment = item?.shipmentId?.let { dao.shipment(it) }
        looked = true
    }

    fun find(raw: String) {
        if (raw.isBlank()) return
        id = LabelId.normalize(raw)
        looked = false
        typed = ""
        tries++
    }

    val scanner = rememberLauncherForActivityResult(ScanContract()) { result ->
        result.contents?.let { find(it) }
    }
    val scan: () -> Unit = {
        Graph.session.leaving()
        try {
            scanner.launch(
                ScanOptions().setDesiredBarcodeFormats(ScanOptions.QR_CODE, ScanOptions.CODE_128)
                    .setPrompt("Scan a label to see its history").setBeepEnabled(true).setOrientationLocked(false)
            )
        } catch (e: Exception) {
            scope.launch { snackbar.showSnackbar("Could not open the camera: ${e.message ?: e.javaClass.simpleName}") }
        }
    }
    // Opened from the home screen with no label: go straight to the camera.
    LaunchedEffect(Unit) { if (!asked) { asked = true; scan() } }

    val shown = item?.takeIf { it.id == id }
    ScreenScaffold(shown?.id ?: "Scan a label", onBack, snackbar, actions = {
        if (shown != null) TextButton(onClick = scan) { Text("Scan next") }
    }) { padding ->
        FormBody(padding) {
            // Still being looked up: nothing yet.
            if (shown == null && id.isNotEmpty() && !looked) return@FormBody
            if (shown == null) {
                Button(onClick = scan, modifier = Modifier.fillMaxWidth()) { Text("Scan a label") }
                TypeLabel(typed, { v -> typed = v }) { v -> find(v) }
                if (id.isNotEmpty() && looked) Notice("$id is not in this phone. Sync and scan again.", status.bad, status.badSoft)
                return@FormBody
            }
            val it = shown
            val inStock = it.status == ItemStatus.IN_STOCK

            Panel {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(it.code, style = CodeStyle, modifier = Modifier.weight(1f))
                    when {
                        inStock -> OpenBadge(it.isOpen)
                        it.status == ItemStatus.SHIPPED -> Pill("Shipped", status.warn, status.warnSoft)
                        else -> Pill("Deleted", status.bad, status.badSoft)
                    }
                }
                val sizeIsModel = Category.sizeIsModel(it.category)
                if (sizeIsModel && it.size.isNotBlank()) Text(Format.size(it.size), style = ModelStyle)
                Text(
                    listOf(it.categoryEnum.label, if (sizeIsModel) "" else Format.size(it.size), it.location.ifBlank { NO_LOCATION }).filter { s -> s.isNotBlank() }.joinToString(" · "),
                    style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                AmountBar(
                    if (it.qty > 0) (it.remaining / it.qty).toFloat() else 0f,
                    if (it.isOpen) status.open else MaterialTheme.colorScheme.primary,
                )
                Text(
                    "${Format.qtyUnit(it.remaining, it.unit)} of ${Format.qtyUnit(it.qty, it.unit)}",
                    style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold,
                )
                if (it.reservedFor.isNotBlank()) {
                    Text("Reserved for ${it.reservedFor}", color = status.warn, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                }
            }

            if (inStock) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Button(onClick = { onShip(it.id) }, modifier = Modifier.weight(1f)) { ActionLabel(R.drawable.lucide_truck, "Ship out") }
                    Button(onClick = { onCut(it.id) }, modifier = Modifier.weight(1f)) { ActionLabel(R.drawable.lucide_scissors, "Cut") }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedButton(onClick = { moving = it }, modifier = Modifier.weight(1f)) { ActionLabel(R.drawable.lucide_move, "Move") }
                    OutlinedButton(onClick = { Graph.printQueue.print(listOf(it), it.id) }, modifier = Modifier.weight(1f)) {
                        ActionLabel(R.drawable.lucide_printer, "Reprint")
                    }
                }
            }

            val received = history.firstOrNull { m -> m.type == MovementType.IN || m.type == MovementType.RETURN || m.type == MovementType.SPLIT_IN }
            val undone = history.filter { m -> m.type == MovementType.UNDO }.associateBy { m -> m.reference }
            RowHeading("History")
            if (history.isEmpty()) {
                Text("No history on this phone yet. Sync to get it.", style = MaterialTheme.typography.bodySmall)
            } else {
                Panel {
                    history.asReversed().forEachIndexed { i, m ->
                        if (i > 0) HorizontalDivider()
                        val cancel = undone[m.id]
                        Row(horizontalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.padding(vertical = 4.dp)) {
                        Icon(
                            painterResource(typeIcon(m.type)), contentDescription = null, tint = LocalLook.current.icon,
                            modifier = Modifier.padding(top = 2.dp).size(22.dp),
                        )
                        Column(Modifier.weight(1f)) {
                            Text(
                                typeName(m.type) + (if (m.type in setOf(MovementType.OUT, MovementType.CUT, MovementType.WASTE, MovementType.DAMAGE, MovementType.IN, MovementType.RETURN, "ADJUST", MovementType.SPLIT, MovementType.SPLIT_IN))
                                    " · ${Format.qtyUnit(m.qty, m.unit)}" else ""),
                                fontWeight = FontWeight.SemiBold,
                                color = if (cancel != null) status.warn else MaterialTheme.colorScheme.onSurface,
                            )
                            val detail = when (m.type) {
                                MovementType.UNDO -> ""
                                else -> listOf(m.customer, m.invoice).filter { s -> s.isNotBlank() }.joinToString(" · ").ifBlank { m.reference }
                            }
                            if (detail.isNotBlank()) Text(detail, style = MaterialTheme.typography.bodySmall)
                            Text(
                                "${Format.dateTime(m.at)} · ${who(m)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            if (cancel != null) {
                                Text("Undone by ${who(cancel)} · ${Format.dateTime(cancel.at)}", style = MaterialTheme.typography.bodySmall, color = status.warn)
                            }
                        }
                        }
                    }
                }
            }

            RowHeading("Details")
            Panel {
                KeyValue("Place", it.location.ifBlank { NO_LOCATION })
                shipment?.let { s -> KeyValue("Shipment", s.name) }
                it.pallet?.takeIf { p -> p.isNotBlank() }?.let { p -> KeyValue("Pallet", p) }
                KeyValue("Received", Format.dateTime(it.receivedAt))
                KeyValue("Received by", received?.let { m -> who(m) } ?: "phone ${it.device}")
            }
            TypeLabel(typed, { v -> typed = v }) { v -> find(v) }
        }
    }

    moving?.let { target ->
        MoveDialog(
            title = "Move ${target.id}",
            initial = target.location,
            onSave = { loc ->
                moving = null
                scope.launch {
                    Graph.repo.setLocations(listOf(target.id), loc)
                    snackbar.showSnackbar("${target.id} moved to ${loc.ifBlank { NO_LOCATION }}")
                }
            },
            onDismiss = { moving = null },
        )
    }
}

@Composable
private fun ActionLabel(icon: Int, text: String) {
    Icon(painterResource(icon), contentDescription = null, modifier = Modifier.size(20.dp))
    Spacer(Modifier.width(8.dp))
    Text(text, maxLines = 1)
}

/** For a label that does not scan, and for hardware scanners, which type the code and press Enter. */
@Composable
private fun TypeLabel(typed: String, onTyped: (String) -> Unit, onDone: (String) -> Unit) {
    OutlinedTextField(
        value = typed,
        onValueChange = { v -> if (v.endsWith("\n")) onDone(v) else onTyped(v) },
        label = { Text("Or type the label ID") },
        singleLine = true,
        modifier = Modifier.fillMaxWidth(),
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters, imeAction = ImeAction.Done),
        keyboardActions = KeyboardActions(onDone = { onDone(typed) }),
    )
}
