package com.zinax.stock.ui

import androidx.compose.ui.Alignment
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions
import com.zinax.stock.Graph
import com.zinax.stock.core.Category
import com.zinax.stock.core.CustomerNames
import com.zinax.stock.core.Format
import com.zinax.stock.core.LabelId
import com.zinax.stock.data.Item
import com.zinax.stock.data.ItemStatus
import com.zinax.stock.data.MovementType
import com.zinax.stock.printer.LabelSpec
import com.zinax.stock.ui.theme.LocalStatus
import kotlinx.coroutines.launch

@Composable
fun ShipOutScreen(startItem: String?, onBack: () -> Unit, onReport: () -> Unit, onReturn: () -> Unit) {
    val scope = rememberCoroutineScope()
    val status = LocalStatus.current
    val snackbar = remember { SnackbarHostState() }
    val dao = Graph.db.dao()
    val startedAt = remember { System.currentTimeMillis() }
    val shippedNow by remember(startedAt) { dao.takenSince(startedAt) }.collectAsStateWithLifecycle(emptyList())
    val undone by remember { dao.undoneIds() }.collectAsStateWithLifecycle(emptyList())
    var undoing by remember { mutableStateOf<UndoTarget?>(null) }
    val waiting = rememberWaiting()

    var input by remember { mutableStateOf("") }
    var item by remember { mutableStateOf<Item?>(null) }
    var older by remember { mutableStateOf<Item?>(null) }
    var notFound by remember { mutableStateOf<String?>(null) }
    var qty by remember { mutableStateOf("") }
    var customer by remember { mutableStateOf("") }
    var invoice by remember { mutableStateOf("") }
    var moving by remember { mutableStateOf(false) }
    // A ship out is being saved: a second tap must not ship the same quantity again.
    var busy by remember { mutableStateOf(false) }
    // Customer label waiting for a tap when automatic printing is off.
    var pending by remember { mutableStateOf<LabelSpec.CustomerCut?>(null) }

    fun lookup(raw: String) {
        val id = LabelId.normalize(raw)
        if (id.isEmpty()) return
        scope.launch {
            val found = dao.item(id)
            item = found
            notFound = if (found == null) id else null
            older = found?.takeIf { it.status == ItemStatus.IN_STOCK }?.let { Graph.repo.olderThan(it) }
            qty = found?.let { Format.qty(it.remaining) }.orEmpty()
            input = ""
        }
    }

    // A label scanned on Home is filled in once; after that the form is free for the next one.
    var started by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf(false) }
    androidx.compose.runtime.LaunchedEffect(Unit) {
        if (!started && startItem != null) lookup(startItem)
        started = true
    }

    val scanner = androidx.activity.compose.rememberLauncherForActivityResult(ScanContract()) { result ->
        result.contents?.let { lookup(it) }
    }

    ScreenScaffold("Ship out", onBack, snackbar, actions = {
        TextButton(onClick = onReturn) { Text("Return") }
        TextButton(onClick = onReport) { Text("Report") }
    }) { padding ->
        FormBody(padding) {
            pending?.let { spec -> PendingLabel(spec) { pending = null } }
            Button(
                onClick = {
                    Graph.session.leaving()
                    try {
                        scanner.launch(
                            ScanOptions()
                                .setDesiredBarcodeFormats(ScanOptions.QR_CODE, ScanOptions.CODE_128)
                                .setPrompt("Point at the label QR")
                                .setBeepEnabled(true)
                                .setOrientationLocked(false)
                        )
                    } catch (e: Exception) {
                        scope.launch { snackbar.showSnackbar("Could not open the camera: ${e.message ?: e.javaClass.simpleName}") }
                    }
                },
                modifier = Modifier.fillMaxWidth(),
            ) { Text("Scan label") }

            OutlinedTextField(
                value = input,
                onValueChange = { v ->
                    // Hardware scanners type the code and press Enter.
                    if (v.endsWith("\n")) lookup(v) else input = v
                },
                label = { Text("Or type the label ID, e.g. ZX-251009-A0007") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters, imeAction = ImeAction.Search),
                keyboardActions = KeyboardActions(onSearch = { lookup(input) }),
            )

            notFound?.let { Notice("No label $it in this phone. Sync and try again, or check the ID.", status.bad, status.badSoft, "Not found") }

            item?.let { it ->
                val inStock = it.status == ItemStatus.IN_STOCK
                Panel {
                    CodeRow(
                        code = it.code,
                        title = it.id,
                        model = if (Category.sizeIsModel(it.category)) Format.size(it.size) else "",
                        subtitle = listOfNotNull(
                            it.size.takeIf { s -> s.isNotBlank() && !Category.sizeIsModel(it.category) }?.let { s -> Format.size(s) },
                            it.pallet?.let { p -> "Pallet $p" },
                            Format.date(it.receivedAt),
                        ).joinToString(" · "),
                        trailing = {
                            when {
                                inStock -> Pill("In stock", status.ok, status.okSoft)
                                it.status == ItemStatus.VOID -> Pill("Deleted", status.bad, status.badSoft)
                                else -> Pill("Shipped", status.bad, status.badSoft)
                            }
                        },
                    )
                    KeyValue("Left on this ${it.categoryEnum.pack}", Format.qtyUnit(it.remaining, it.unit))
                    LocationBadge(it.location)
                }
                if (!inStock) Notice(
                    if (it.status == ItemStatus.VOID) "This label was deleted as a mistake. Do not use it." else "This label was already shipped out.",
                    status.bad, status.badSoft,
                )
                if (it.status != ItemStatus.VOID) PastShipOuts(it.id, undone, waiting) { m ->
                    undoing = UndoTarget.of(m)
                }

                if (inStock && it.reservedFor.isNotBlank()) {
                    Notice("Reserved for ${it.reservedFor}. Ship it to someone else only if they agree.", status.warn, status.warnSoft, "Reserved")
                }
                older?.let { o ->
                    Notice(
                        "${o.id} (${o.code}) came in on ${Format.date(o.receivedAt)}" +
                            (o.pallet?.let { p -> ", pallet $p" } ?: "") + (o.location.takeIf { l -> l.isNotBlank() }?.let { l -> ", at $l" } ?: "") +
                            ". Ship that one first if you can.",
                        status.warn, status.warnSoft, "Older ${o.categoryEnum.pack} available",
                    )
                }

                if (inStock) {
                    OutlinedTextField(
                        qty, { qty = it }, label = { Text("${it.unit} to ship") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    )
                    CustomerField(customer, { v -> customer = v })
                    OutlinedTextField(
                        invoice, { v -> invoice = v }, label = { Text("Invoice no. (optional)") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
                        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
                    )
                    val amount = Format.number(qty)
                    if (customer.isBlank() && amount != null) {
                        Text(
                            "Enter the customer to ship out.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Button(
                        onClick = {
                            if (busy) return@Button
                            busy = true
                            scope.launch {
                                // The message waits on screen for seconds, so it is shown last and on its own: the label
                                // and the cleared form must not wait for it.
                                val message = try {
                                    val updated = Graph.repo.shipOut(it.id, amount!!, customer, invoice)
                                    val who = CustomerNames.clean(customer)
                                    val label = LabelSpec.CustomerCut(
                                        customer = who, code = it.code, size = it.size, length = amount, unit = it.unit,
                                        invoice = invoice.trim(), at = System.currentTimeMillis(), ref = "${it.id.substringAfterLast('-')}-S",
                                    )
                                    if (Graph.prefs.autoPrintShip) Graph.printQueue.printLabels(listOf(label), "ship to $who")
                                    else pending = label
                                    item = null
                                    older = null
                                    customer = ""
                                    invoice = ""
                                    "Shipped ${Format.qtyUnit(amount, it.unit)} of ${it.code}" +
                                        if (updated.status == ItemStatus.IN_STOCK) ", ${Format.qtyUnit(updated.remaining, it.unit)} left" else ""
                                } catch (e: kotlinx.coroutines.CancellationException) {
                                    throw e
                                } catch (e: Exception) {
                                    e.message ?: "Could not ship out"
                                } finally {
                                    busy = false
                                }
                                snackbar.showSnackbar(message)
                            }
                        },
                        enabled = !busy && amount != null && amount > 0 && amount <= it.remaining + 1e-6 && customer.isNotBlank(),
                        modifier = Modifier.fillMaxWidth(),
                    ) { Text("Confirm ship out") }
                    OutlinedButton(onClick = { moving = true }, modifier = Modifier.fillMaxWidth()) { Text("Move to another place") }
                    OutlinedButton(onClick = { item = null; older = null }, modifier = Modifier.fillMaxWidth()) { Text("Cancel") }
                }
            }

            val session = shippedNow.filter { it.id !in undone }
            if (session.isNotEmpty()) {
                Text("Shipped and cut this session", style = MaterialTheme.typography.labelLarge)
                session.forEach { m ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text("${m.itemId} · ${m.code}", style = MonoStyle)
                            Text(
                                kindOf(m) + " " + Format.qtyUnit(m.qty, m.unit) + (if (m.reference.isNotBlank()) " · ${m.reference}" else ""),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        if (canLabel(m)) LabelButton(m)
                        UndoButton(m.id, waiting) { undoing = UndoTarget.of(m) }
                    }
                }
            }
        }
    }

    val current = item
    if (moving && current != null) {
        MoveDialog(
            title = "Move ${current.id}",
            initial = current.location,
            onSave = { loc ->
                moving = false
                scope.launch {
                    Graph.repo.setLocation(current.id, loc)
                    item = dao.item(current.id)
                    snackbar.showSnackbar("${current.id} moved to ${loc.ifBlank { NO_LOCATION }}")
                }
            },
            onDismiss = { moving = false },
        )
    }

    undoing?.let { target ->
        UndoDialog(
            target = target,
            onConfirm = {
                undoing = null
                scope.launch {
                    try {
                        val roll = Graph.repo.undoShipOut(target.movementId)
                        Graph.printUndoRoll(roll)
                        item = dao.item(target.itemId)
                        snackbar.showSnackbar(
                            if (roll != null) "Undone ${target.noun}: new open roll ${roll.id} with ${Format.qtyUnit(roll.remaining, roll.unit)} of ${target.code}"
                            else "Undone ${target.noun}: ${Format.qtyUnit(target.qty, target.unit)} of ${target.code} is back in stock",
                        )
                    } catch (e: Exception) {
                        snackbar.showSnackbar(e.message ?: "Could not undo")
                    }
                }
            },
            onDismiss = { undoing = null },
            onDone = { msg -> scope.launch { snackbar.showSnackbar(msg); item = dao.item(target.itemId) } },
        )
    }
}

/** "Shipped", "Cut" or "Written off". */
private fun kindOf(m: com.zinax.stock.data.Movement): String = when (m.type) {
    com.zinax.stock.data.MovementType.CUT -> "Cut"
    com.zinax.stock.data.MovementType.WASTE -> "Written off"
    com.zinax.stock.data.MovementType.DAMAGE -> "Damaged"
    else -> "Shipped"
}

/** Earlier ship-outs, cuts and write-offs of one label that are still in effect, each with Undo. */
@Composable
private fun PastShipOuts(itemId: String, undone: List<String>, waiting: Set<String>, onUndo: (com.zinax.stock.data.Movement) -> Unit) {
    val outs by remember(itemId) { Graph.db.dao().takenFrom(itemId) }.collectAsStateWithLifecycle(emptyList())
    val live = outs.filter { it.id !in undone }
    if (live.isEmpty()) return
    Panel {
        Text("Taken from this label", style = MaterialTheme.typography.labelLarge)
        live.forEach { m ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    "${Format.dateTime(m.at)} · ${kindOf(m)} ${Format.qtyUnit(m.qty, m.unit)}" +
                        (if (m.reference.isNotBlank()) " · ${m.reference}" else "") + (if (m.user.isNotBlank()) " · ${m.user}" else ""),
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.weight(1f),
                )
                if (canLabel(m)) LabelButton(m)
                UndoButton(m.id, waiting) { onUndo(m) }
            }
        }
    }
}

private fun canLabel(m: com.zinax.stock.data.Movement) =
    m.type == MovementType.OUT || m.type == MovementType.CUT || m.type == MovementType.DAMAGE

/** Customer label for an earlier ship out or cut. Older entries kept the name only in the reference text. */
private fun labelOf(m: com.zinax.stock.data.Movement): LabelSpec.CustomerCut {
    val parts = m.reference.split(" · ").map { it.trim() }.filter { it.isNotEmpty() }
    if (m.type == MovementType.DAMAGE) {
        return damageLabel(m.code, m.size, m.qty, m.unit, parts.firstOrNull().orEmpty(), parts.getOrNull(1).orEmpty(), m.at, m.itemId)
    }
    return LabelSpec.CustomerCut(
        customer = m.customer.ifBlank { parts.firstOrNull().orEmpty() },
        code = m.code, size = m.size, length = m.qty, unit = m.unit,
        invoice = m.invoice.ifBlank { if (m.customer.isBlank()) parts.getOrNull(1).orEmpty() else "" },
        at = m.at,
        ref = m.itemId.substringAfterLast('-') + if (m.type == MovementType.CUT) "-C" else "-S",
    )
}

@Composable
private fun LabelButton(m: com.zinax.stock.data.Movement) {
    TextButton(onClick = { Graph.printQueue.printLabels(listOf(labelOf(m)), "label for ${labelOf(m).customer.ifBlank { m.code }}") }) { Text("Label") }
}
