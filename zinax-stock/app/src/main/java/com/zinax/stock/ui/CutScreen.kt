package com.zinax.stock.ui

import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions
import com.zinax.stock.Graph
import com.zinax.stock.core.CodeSuggest
import com.zinax.stock.core.CutCandidate
import com.zinax.stock.core.CutPlan
import com.zinax.stock.core.Format
import com.zinax.stock.core.LabelId
import com.zinax.stock.core.Lengths
import com.zinax.stock.data.Item
import com.zinax.stock.data.ItemStatus
import com.zinax.stock.data.Repository
import com.zinax.stock.printer.LabelSpec
import com.zinax.stock.ui.theme.LocalStatus
import kotlinx.coroutines.launch

/** True when part of the package has already been cut or shipped. */
val Item.isOpen: Boolean get() = status == ItemStatus.IN_STOCK && remaining < qty - 1e-6

/** Orange OPEN badge for a cut roll, blue FULL for an untouched one. */
@Composable
fun OpenBadge(open: Boolean) {
    val status = LocalStatus.current
    val (bg, fg) = if (open) status.open to status.openText else MaterialTheme.colorScheme.primaryContainer to MaterialTheme.colorScheme.primary
    Surface(color = bg, shape = RoundedCornerShape(5.dp)) {
        Text(
            if (open) "OPEN" else "FULL",
            color = fg,
            fontWeight = FontWeight.Bold,
            style = MaterialTheme.typography.labelMedium,
            modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp),
        )
    }
}

/**
 * Cut metres from a roll for a customer: pick the roll (open rolls first), enter customer,
 * invoice and length, cut, and print the customer label. [startItem] opens a roll directly.
 */
@Composable
fun CutScreen(startItem: String?, onBack: () -> Unit) {
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val dao = Graph.db.dao()
    var itemId by remember { mutableStateOf(startItem) }
    var code by remember { mutableStateOf("") }
    // Customer label waiting for a tap when automatic printing is off.
    var pending by remember { mutableStateOf<LabelSpec.CustomerCut?>(null) }
    val stock by remember { dao.inStock() }.collectAsStateWithLifecycle(emptyList())

    val scanner = rememberLauncherForActivityResult(ScanContract()) { result ->
        result.contents?.let { raw ->
            val id = LabelId.normalize(raw)
            scope.launch {
                val found = dao.item(id)
                when {
                    found == null -> snackbar.showSnackbar("No label $id in this phone. Sync and try again.")
                    found.status != ItemStatus.IN_STOCK -> snackbar.showSnackbar("$id is not in stock")
                    else -> { itemId = found.id; code = found.code }
                }
            }
        }
    }
    val scan: () -> Unit = {
        Graph.session.leaving()
        try {
            scanner.launch(
                ScanOptions().setDesiredBarcodeFormats(ScanOptions.QR_CODE, ScanOptions.CODE_128)
                    .setPrompt("Point at the roll label").setBeepEnabled(true).setOrientationLocked(false)
            )
        } catch (e: Exception) {
            scope.launch { snackbar.showSnackbar("Could not open the camera: ${e.message ?: e.javaClass.simpleName}") }
        }
    }

    val item = stock.firstOrNull { it.id == itemId }
    // The phone's Back does what the arrow does: from the cut form to the list of rolls.
    BackHandler(enabled = itemId != null && startItem == null) { itemId = null }
    ScreenScaffold(
        title = if (item != null) "Cut ${item.code}" else "Cut",
        onBack = { if (itemId != null && startItem == null) itemId = null else onBack() },
        snackbar = snackbar,
        actions = { TextButton(onClick = scan) { Text("Scan roll") } },
    ) { padding ->
        FormBody(padding) {
            pending?.let { spec -> PendingLabel(spec) { pending = null } }
            if (itemId == null || item == null) {
                if (itemId != null && item == null) {
                    Notice("This roll is no longer in stock. Pick another.", LocalStatus.current.warn, LocalStatus.current.warnSoft)
                }
                PickRoll(stock, code, { code = it }) { picked -> itemId = picked.id; code = picked.code }
            } else {
                CutForm(item, scope, snackbar, onChangeRoll = { itemId = null }, onManual = { pending = it })
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun PickRoll(stock: List<Item>, code: String, onCode: (String) -> Unit, onPick: (Item) -> Unit) {
    val codes = remember(stock) { stock.map { it.code }.distinct() }
    val suggestions = remember(codes, code) { if (code in codes) emptyList() else CodeSuggest.filter(codes, code, { it }) }
    OutlinedTextField(
        code, onCode, label = { Text("Colour code") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
    )
    if (suggestions.isNotEmpty()) {
        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            suggestions.forEach { c -> FilterChip(selected = false, onClick = { onCode(c) }, label = { Text(c) }) }
        }
    }
    val ofCode = remember(stock, code) { stock.filter { it.code.equals(code.trim(), ignoreCase = true) } }
    // A code in several sizes: the size is chosen first, so a roll of the wrong size is not suggested.
    val sizes = remember(ofCode) { ofCode.map { Format.size(it.size) }.distinct().sorted() }
    var pickedSize by remember(code) { mutableStateOf<String?>(null) }
    val size = pickedSize?.takeIf { it in sizes }
    val rolls = remember(ofCode, size) { ofCode.filter { size == null || Format.size(it.size) == size } }
    if (sizes.size > 1) {
        Text("Size", style = MaterialTheme.typography.labelLarge)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            FilterChip(selected = size == null, onClick = { pickedSize = null }, label = { Text("All sizes") })
            sizes.forEach { s -> FilterChip(selected = s == size, onClick = { pickedSize = s }, label = { Text(s.ifBlank { "No size" }) }) }
        }
    }
    if (code.isNotBlank() && rolls.isEmpty() && suggestions.isEmpty()) {
        Text("No rolls of $code in stock.", color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    if (rolls.isNotEmpty()) {
        val byId = rolls.associateBy { it.id }
        val candidates = remember(rolls) { rolls.map { CutCandidate(it.id, it.remaining, it.qty, it.receivedAt, it.reservedFor.isNotBlank()) } }
        val ordered = remember(candidates) { CutPlan.order(candidates) }
        val best = if (sizes.size > 1 && size == null) null else CutPlan.suggested(candidates)?.id
        Text(
            if (ordered.any { it.open }) "Open rolls first, smallest first" else "Full rolls, oldest first",
            style = MaterialTheme.typography.labelLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        ordered.mapNotNull { byId[it.id] }.forEach { r ->
            val isBest = r.id == best
            Card(
                modifier = Modifier.fillMaxWidth().clickable { onPick(r) },
                shape = RoundedCornerShape(10.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(if (isBest) 2.dp else 1.dp, if (isBest) LocalStatus.current.open else MaterialTheme.colorScheme.outlineVariant),
            ) {
                Row(Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OpenBadge(r.isOpen)
                    Column(Modifier.weight(1f)) {
                        if (isBest) Text("Suggested", fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodySmall)
                        if (r.size.isNotBlank()) Text(Format.size(r.size), fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                        Text(r.id, style = MonoStyle.copy(fontSize = MaterialTheme.typography.bodySmall.fontSize))
                        LocationBadge(r.location)
                        if (r.reservedFor.isNotBlank()) {
                            Text(
                                "Reserved for ${r.reservedFor}", color = LocalStatus.current.warn, fontWeight = FontWeight.SemiBold,
                                style = MaterialTheme.typography.bodyMedium,
                            )
                        }
                    }
                    Text(
                        Format.qtyUnit(r.remaining, r.unit),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
        }
    }
}

@Composable
private fun CutForm(
    item: Item,
    /** The screen's scope: this form goes away when a cut uses up the roll, and the label must still print. */
    scope: kotlinx.coroutines.CoroutineScope,
    snackbar: SnackbarHostState, onChangeRoll: () -> Unit, onManual: (LabelSpec.CustomerCut) -> Unit,
) {
    val status = LocalStatus.current
    val prefs = Graph.prefs
    var customer by remember { mutableStateOf("") }
    var invoice by remember { mutableStateOf("") }
    var lengthText by remember { mutableStateOf("") }
    val metresRoll = item.unit.equals("m", ignoreCase = true)
    var cm by remember { mutableStateOf(prefs.cutInCm && metresRoll) }
    var askEnd by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var damaging by remember { mutableStateOf(false) }
    var jointing by remember { mutableStateOf(false) }

    val length = Lengths.parse(lengthText, cm && metresRoll)
    val fits = length != null && length <= item.remaining + 1e-6
    val left = if (length != null) CutPlan.left(item.remaining, length) else null

    fun doCut(end: Repository.EndChoice) {
        if (busy) return
        val len = length ?: return
        busy = true
        scope.launch {
            try {
                val r = Graph.repo.cut(item.id, len, customer, invoice, end)
                val label = LabelSpec.CustomerCut(
                    customer = r.customer, code = item.code, size = item.size, length = r.length, unit = item.unit,
                    invoice = r.invoice, at = r.at, ref = "${item.id.substringAfterLast('-')}-C${r.cutNo}",
                )
                if (prefs.autoPrintCut) Graph.printQueue.printLabels(listOf(label), "cut for ${r.customer.ifBlank { item.code }}")
                else onManual(label)
                lengthText = ""
                val tail = when {
                    r.wasted > 0 -> ", ${Format.qtyUnit(r.wasted, item.unit)} written off"
                    r.roll.status == ItemStatus.IN_STOCK -> ", ${Format.qtyUnit(r.roll.remaining, item.unit)} left"
                    else -> ", roll used up"
                }
                // On its own, so the button is not blocked while the message is on screen.
                scope.launch { snackbar.showSnackbar("Cut ${Format.qtyUnit(r.length, item.unit)} of ${item.code}$tail") }
            } catch (e: Exception) {
                scope.launch { snackbar.showSnackbar(e.message ?: "Could not cut") }
            } finally {
                busy = false
            }
        }
    }

    Panel {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OpenBadge(item.isOpen)
            Column(Modifier.weight(1f)) {
                Text(
                    listOf(item.code, Format.size(item.size)).filter { it.isNotBlank() }.joinToString(" · "),
                    fontWeight = FontWeight.SemiBold,
                )
                Text(item.id, style = MonoStyle.copy(fontSize = MaterialTheme.typography.bodySmall.fontSize))
            }
            Text(Format.qtyUnit(item.remaining, item.unit), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            LocationBadge(item.location)
            TextButton(onClick = onChangeRoll) { Text("Change roll") }
            TextButton(onClick = { jointing = true }) { Text("Joint") }
        }
    }
    if (jointing) {
        JointDialog(item, onDismiss = { jointing = false }, onDone = { msg -> jointing = false; scope.launch { snackbar.showSnackbar(msg) } })
    }

    CustomerField(customer, { customer = it })
    if (item.reservedFor.isNotBlank() && com.zinax.stock.core.CustomerNames.key(item.reservedFor) != com.zinax.stock.core.CustomerNames.key(customer)) {
        Notice("Reserved for ${item.reservedFor}. Cut it for someone else only if they agree.", status.warn, status.warnSoft, "Reserved")
    }
    OutlinedTextField(
        invoice, { invoice = it }, label = { Text("Invoice no. (optional)") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
    )
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        OutlinedTextField(
            lengthText, { lengthText = it }, label = { Text("Length" + if (metresRoll) "" else " (${item.unit})") }, singleLine = true,
            modifier = Modifier.weight(1f), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        )
        if (metresRoll) {
            FilterChip(selected = !cm, onClick = {
                if (cm) { length?.let { lengthText = Lengths.show(it, false) }; cm = false; prefs.cutInCm = false }
            }, label = { Text("m") })
            FilterChip(selected = cm, onClick = {
                if (!cm) { length?.let { lengthText = Lengths.show(it, true) }; cm = true; prefs.cutInCm = true }
            }, label = { Text("cm") })
        }
    }
    when {
        length == null -> {}
        !fits -> Notice("Only ${Format.qtyUnit(item.remaining, item.unit)} on this roll. Pick a bigger roll or cut less.", status.bad, status.badSoft)
        else -> Panel(container = MaterialTheme.colorScheme.primaryContainer, border = MaterialTheme.colorScheme.primaryContainer) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("Left on this roll after the cut", modifier = Modifier.weight(1f))
                Text(Format.qtyUnit(left ?: 0.0, item.unit), fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
            }
        }
    }
    Button(
        onClick = {
            val len = length ?: return@Button
            if (CutPlan.leavesShortEnd(item.remaining, len, prefs.shortEndMetres.toDouble())) askEnd = true
            else doCut(Repository.EndChoice.KEEP)
        },
        enabled = fits && customer.isNotBlank() && !busy,
        modifier = Modifier.fillMaxWidth(),
    ) { Text(if (prefs.autoPrintCut) "✂ Cut & print customer label" else "✂ Cut") }
    if (customer.isBlank() && length != null) {
        Text("Enter the customer to cut.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    OutlinedButton(
        onClick = { Graph.printQueue.printLabels(listOf(LabelSpec.Remainder(item)), "remainder ${item.id}") },
        enabled = item.isOpen,
        modifier = Modifier.fillMaxWidth(),
    ) { Text("Print remainder label (${Format.qtyUnit(item.remaining, item.unit)})") }

    OutlinedButton(onClick = { damaging = true }, modifier = Modifier.fillMaxWidth()) { Text("Report damage on this roll") }
    if (damaging) {
        DamageDialog(item, onDismiss = { damaging = false }, onDone = { msg -> scope.launch { snackbar.showSnackbar(msg) } })
    }

    if (askEnd && length != null) {
        val end = CutPlan.left(item.remaining, length)
        AlertDialog(
            onDismissRequest = { askEnd = false },
            title = { Text("Only ${Format.qtyUnit(end, item.unit)} would be left") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("That is below the short-end limit (${Format.qty(prefs.shortEndMetres.toDouble())} m in Settings). What should happen to the end?")
                    EndOption("Give the whole roll to this customer", "${Format.qtyUnit(item.remaining, item.unit)} on the label") {
                        askEnd = false; doCut(Repository.EndChoice.GIVE_ALL)
                    }
                    EndOption("Cut as asked, write off the end as waste", "Logged under Waste with your name") {
                        askEnd = false; doCut(Repository.EndChoice.WASTE)
                    }
                    EndOption("Cut as asked, keep the end in stock", "Stays as an open roll") {
                        askEnd = false; doCut(Repository.EndChoice.KEEP)
                    }
                }
            },
            confirmButton = {},
            dismissButton = { TextButton(onClick = { askEnd = false }) { Text("Back") } },
        )
    }
}

/** Shown when automatic printing is off: the customer label of the last cut or ship out, one tap to print. */
@Composable
internal fun PendingLabel(spec: LabelSpec.CustomerCut, onDone: () -> Unit) {
    Panel {
        Text("Customer label not printed yet", style = MaterialTheme.typography.labelLarge)
        Text(
            listOf(spec.customer, spec.code, Format.qtyUnit(spec.length, spec.unit)).filter { it.isNotBlank() }.joinToString(" · "),
            fontWeight = FontWeight.SemiBold,
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            Button(onClick = {
                Graph.printQueue.printLabels(listOf(spec), "label for ${spec.customer}")
                onDone()
            }) { Text("Print customer label") }
            TextButton(onClick = onDone) { Text("Skip") }
        }
    }
}

@Composable
private fun EndOption(title: String, detail: String, onClick: () -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
        shape = RoundedCornerShape(10.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(Modifier.padding(10.dp)) {
            Text(title, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
            Text(detail, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}
