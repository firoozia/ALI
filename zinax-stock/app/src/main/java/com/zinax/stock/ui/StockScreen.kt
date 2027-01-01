package com.zinax.stock.ui

import com.zinax.stock.ui.theme.LocalStatus
import androidx.compose.material3.AlertDialog
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.res.painterResource
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions
import com.zinax.stock.R
import com.zinax.stock.core.LabelId
import com.zinax.stock.core.StockSearch
import com.zinax.stock.core.StockText
import com.zinax.stock.data.ItemStatus
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.zinax.stock.Graph
import com.zinax.stock.core.Category
import com.zinax.stock.core.Format
import com.zinax.stock.core.Report
import com.zinax.stock.data.Item
import com.zinax.stock.data.ItemEdit
import com.zinax.stock.printer.LabelSpec
import kotlinx.coroutines.launch

/** The Stock card a package is on: one per group and code, and per size where the size is the model (tools, slides). */
private fun cardKey(i: Item): String =
    "${i.category}|${i.code}|${i.unit}" + if (Category.sizeIsModel(i.category)) "|${i.size.trim()}" else ""

/** What the move dialog is moving: one package, or every package in a code group on screen. */
private data class MoveTarget(val title: String, val ids: List<String>, val current: String)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun StockScreen(onBack: () -> Unit, onCut: (String) -> Unit, onMoveScan: () -> Unit, onCount: () -> Unit, onHistory: (String) -> Unit) {
    val scope = rememberCoroutineScope()
    val loaded by remember { Graph.db.dao().inStock() }.collectAsStateWithLifecycle(null)
    val items = loaded.orEmpty()
    val products by remember { Graph.db.dao().products() }.collectAsStateWithLifecycle(emptyList())
    val low = remember(products, items) {
        com.zinax.stock.data.LowStock.lines(products, items).associateBy {
            com.zinax.stock.data.LowStock.key(it.product.groupId, it.product.code, it.product.size, it.product.unit)
        }
    }
    // Kept while Cut or History is open on top, so coming back shows the same search, card and position.
    var query by rememberSaveable { mutableStateOf("") }
    var place by rememberSaveable { mutableStateOf<String?>(null) }
    var catId by rememberSaveable { mutableStateOf<String?>(null) }
    var openOnly by rememberSaveable { mutableStateOf(false) }
    var open by rememberSaveable { mutableStateOf<String?>(null) }
    // The roll whose actions are shown, inside the open card.
    var roll by rememberSaveable { mutableStateOf<String?>(null) }
    val listState = rememberLazyListState()
    var moving by remember { mutableStateOf<MoveTarget?>(null) }
    var deleting by remember { mutableStateOf<MoveTarget?>(null) }
    var editing by remember { mutableStateOf<List<Item>?>(null) }
    var editPlan by remember { mutableStateOf<Pair<List<Item>, ItemEdit>?>(null) }
    var reprint by remember { mutableStateOf<List<Item>?>(null) }
    var damaging by remember { mutableStateOf<Item?>(null) }
    var reserving by remember { mutableStateOf<Item?>(null) }
    var jointing by remember { mutableStateOf<Item?>(null) }
    val waiting = rememberWaiting()
    val snackbar = remember { androidx.compose.material3.SnackbarHostState() }

    val places = remember(items) {
        val used = items.map { it.location.ifBlank { NO_LOCATION } }.distinct()
        (Graph.prefs.locations.filter { it in used } + used.filter { it !in Graph.prefs.locations }.sortedBy { it == NO_LOCATION })
    }
    val catalog by remember { Graph.db.dao().products() }.collectAsStateWithLifecycle(emptyList())
    // Colour or description from the catalog, shown under the code and searchable.
    val notes = remember(catalog) {
        catalog.filter { !it.hidden && it.note.isNotBlank() }.associate { "${it.groupId}|${it.code}|${it.size}|${it.unit}" to it.note }
    }
    val openCount = remember(items) { items.count { it.isOpen } }
    // Groups that have stock, in catalog order, with how many packages each holds.
    val cats = remember(items) {
        val counts = items.groupingBy { it.categoryEnum }.eachCount()
        Category.entries.filter { it in counts }.map { it to counts.getValue(it) }
    }
    val shown = remember(items, query, place, catId, openOnly, notes) {
        StockSearch.filter(
            items.filter { !openOnly || it.isOpen }
                .filter { catId == null || it.category == catId }
                .filter { place == null || it.location.ifBlank { NO_LOCATION } == place },
            query,
        ) { StockText(it.code, it.size, it.id, it.categoryEnum.label, notes["${it.category}|${it.code}|${it.size}|${it.unit}"].orEmpty()) }
    }
    // One card per group and code: all sizes of a code are added up together, except in groups where the size is
    // the model (tools, slides): there each size has its own card.
    val groups = remember(shown) {
        shown.groupBy { cardKey(it) }
            .entries
            .sortedWith(compareBy<Map.Entry<String, List<Item>>>({ it.value.first().categoryEnum.ordinal }, { Report.codeSortKey(it.value.first().code) }, { it.value.first().code }))
    }

    // A scanned label: its card is opened with the roll's actions showing, whatever was filtered before.
    val scanner = rememberLauncherForActivityResult(ScanContract()) { result ->
        result.contents?.let { raw ->
            val id = LabelId.normalize(raw)
            scope.launch {
                val found = Graph.db.dao().item(id)
                when {
                    found == null -> snackbar.showSnackbar("No label $id in this phone. Sync and try again.")
                    found.status != ItemStatus.IN_STOCK -> snackbar.showSnackbar("$id is not in stock")
                    else -> {
                        place = null; catId = null; openOnly = false
                        query = id; open = cardKey(found); roll = id
                        listState.scrollToItem(0)
                    }
                }
            }
        }
    }
    val scan: () -> Unit = {
        Graph.session.leaving()
        try {
            scanner.launch(
                ScanOptions().setDesiredBarcodeFormats(ScanOptions.QR_CODE, ScanOptions.CODE_128)
                    .setPrompt("Point at the label QR").setBeepEnabled(true).setOrientationLocked(false)
            )
        } catch (e: Exception) {
            scope.launch { snackbar.showSnackbar("Could not open the camera: ${e.message ?: e.javaClass.simpleName}") }
        }
    }

    ScreenScaffold("Stock", onBack, snackbar, actions = {
        TextButton(onClick = onCount) { Text("Count") }
        TextButton(onClick = onMoveScan) { Text("Move by scan") }
    }) { padding ->
        // Nothing until the stock is read, or the list would lose its place on coming back.
        if (loaded != null) LazyColumn(
            Modifier.fillMaxSize().padding(padding),
            state = listState,
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            item {
                OutlinedTextField(
                    query, { query = it }, label = { Text("Search code, size, label ID or colour") }, singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    trailingIcon = {
                        Row {
                            if (query.isNotEmpty()) IconButton(onClick = { query = "" }) {
                                Icon(Icons.Filled.Clear, contentDescription = UiLang.tr("Clear"))
                            }
                            IconButton(onClick = scan) {
                                Icon(painterResource(R.drawable.lucide_scan_line), contentDescription = UiLang.tr("Scan label"), tint = MaterialTheme.colorScheme.primary)
                            }
                        }
                    },
                )
            }
            if (cats.size > 1 || catId != null) item {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    item { FilterChip(selected = catId == null, onClick = { catId = null }, label = { Text("All groups") }) }
                    items(cats) { (c, n) ->
                        FilterChip(selected = catId == c.name, onClick = { catId = if (catId == c.name) null else c.name }, label = { Text("${c.label} ($n)") })
                    }
                }
            }
            if (places.size > 1 || place != null || openCount > 0) item {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    if (openCount > 0 || openOnly) item {
                        FilterChip(selected = openOnly, onClick = { openOnly = !openOnly }, label = { Text("Open rolls ($openCount)") })
                    }
                    item { FilterChip(selected = place == null, onClick = { place = null }, label = { Text("All places") }) }
                    items(places) { p ->
                        FilterChip(selected = place == p, onClick = { place = if (place == p) null else p }, label = { Text(p) })
                    }
                }
            }
            if (shown.isEmpty()) item {
                val filtered = query.isNotBlank() || catId != null || place != null || openOnly
                Panel {
                    Text(if (items.isEmpty()) "Nothing in stock on this phone. Sync to get it." else "Nothing found", fontWeight = FontWeight.SemiBold)
                    if (items.isNotEmpty() && filtered) {
                        Text("Check the spelling, or look in all groups and places.", style = MaterialTheme.typography.bodyMedium)
                        OutlinedButton(onClick = { query = ""; catId = null; place = null; openOnly = false }) { Text("Show all stock") }
                    }
                }
            } else item {
                Text(
                    "${shown.size} ${Report.plural("package", shown.size)} · " +
                        shown.partition { Category.sizeIsModel(it.category) }.let { (tools, rest) ->
                            Report.codesAndModels(rest.map { it.code }.distinct().size, tools.map { cardKey(it) }.distinct().size)
                        } + (place?.let { " in $it" } ?: " in stock") +
                        (if (openOnly) " · open rolls only" else "") +
                        " · " + shown.groupBy { it.unit }.entries.joinToString(", ") { (u, l) -> Format.qtyUnit(l.sumOf { it.remaining }, u) },
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            items(groups, key = { it.key }) { (key, list) ->
                val first = list.first()
                // Sizes are shown on each roll when the code has more than one.
                val sizeIsModel = Category.sizeIsModel(first.category)
                val sizeText = Format.size(Report.sizesOf(list.map { it.size }))
                val manySizes = list.map { it.size }.distinct().size > 1
                val total = list.sumOf { it.remaining }
                val opened = list.count { it.isOpen }
                val byPlace = list.groupBy { it.location.ifBlank { NO_LOCATION } }
                    .entries.sortedByDescending { it.value.size }
                    .map { (p, l) ->
                        val sum = l.sumOf { it.remaining }
                        Triple(p, l.size.takeIf { !Report.countIsTotal(first.categoryEnum.pack, it, sum, first.unit) }, Format.qtyUnit(sum, first.unit))
                    }
                Panel(selected = open == key) {
                    Column(Modifier.clickable { open = if (open == key) null else key }) {
                        CodeRow(
                            code = first.code,
                            title = if (opened > 0) "${list.size - opened} full · $opened open · ${Format.qtyUnit(total, first.unit)}"
                                else Report.packsAndTotal(first.categoryEnum.pack, list.size, total, first.unit),
                            highlight = if (opened > 0) "$opened open" else null,
                            model = if (sizeIsModel) sizeText else "",
                            subtitle = (listOf(first.categoryEnum.label, if (sizeIsModel) "" else sizeText) +
                                list.mapNotNull { notes["${it.category}|${it.code}|${it.size}|${it.unit}"] }.distinct())
                                .filter { it.isNotBlank() }.joinToString(" · "),
                        )
                        // The open card shows the places as headers over its rolls instead.
                        if (open != key) {
                            Spacer(Modifier.height(6.dp))
                            LocationBadges(byPlace)
                        }
                        // Minimums are per size: name the sizes that are low.
                        list.map { it.size }.distinct().mapNotNull { sz -> low[com.zinax.stock.data.LowStock.key(first.category, first.code, sz, first.unit)] }
                            .takeIf { it.isNotEmpty() }?.let { lows ->
                                Text(
                                    "Low stock · " + lows.joinToString(", ") { l ->
                                        (Format.size(l.product.size).takeIf { s -> s.isNotBlank() }?.let { s -> "$s " } ?: "") +
                                            "min ${Format.qtyUnit(l.product.minQty, l.product.unit)}"
                                    },
                                    color = LocalStatus.current.warn, fontWeight = FontWeight.SemiBold,
                                    style = MaterialTheme.typography.bodySmall,
                                )
                            }
                    }
                    if (open == key) {
                        Row {
                            TextButton(onClick = {
                                moving = MoveTarget("Move all ${list.size} of ${first.code}", list.map { it.id }, place.takeIf { it != NO_LOCATION }.orEmpty())
                            }) { Text("Move all ${list.size}") }
                            TextButton(onClick = { editing = list }) { Text("Edit") }
                            TextButton(onClick = {
                                deleting = MoveTarget("Delete all ${list.size} of ${first.code}?", list.map { it.id }, "")
                            }) { Text("Delete all ${list.size}", color = LocalStatus.current.bad) }
                        }
                        // Rolls under a header per place (most rolls first), so the place is not repeated on each.
                        // In a place: open rolls first, the least left on top because they are used up first; then
                        // full ones by date.
                        val status = LocalStatus.current
                        list.groupBy { it.location.ifBlank { NO_LOCATION } }.entries
                            .sortedByDescending { it.value.size }
                            .forEach { (where, rolls) ->
                            PlaceHeader(where, Report.packsAndTotal(first.categoryEnum.pack, rolls.size, rolls.sumOf { it.remaining }, first.unit))
                            rolls.sortedWith(compareByDescending<Item> { it.isOpen }.thenBy { if (it.isOpen) it.remaining else 0.0 }.thenBy { it.receivedAt })
                                .forEach { item ->
                                val chosen = roll == item.id
                                RollLine(item, manySizes, chosen) { roll = if (chosen) null else item.id }
                                if (item.reservedFor.isNotBlank()) {
                                    Text(
                                        "Reserved for ${item.reservedFor}", color = status.warn, fontWeight = FontWeight.SemiBold,
                                        style = MaterialTheme.typography.bodyMedium, modifier = Modifier.padding(start = 4.dp),
                                    )
                                }
                                if (item.id in waiting) {
                                    Text(
                                        "Waiting for admin", style = MaterialTheme.typography.labelMedium, color = status.warn,
                                        modifier = Modifier.padding(start = 4.dp),
                                    )
                                }
                                if (chosen) androidx.compose.material3.Surface(
                                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f),
                                    shape = androidx.compose.foundation.shape.RoundedCornerShape(8.dp),
                                    modifier = Modifier.fillMaxWidth().padding(bottom = 4.dp),
                                ) {
                                Column {
                                // The line above shows only the end of the label ID.
                                Text(
                                    item.id, style = MonoStyle, fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(start = 14.dp, top = 10.dp),
                                )
                                FlowRow(horizontalArrangement = Arrangement.spacedBy(0.dp), modifier = Modifier.padding(4.dp)) {
                                    RowAction("Move") { moving = MoveTarget("Move ${item.id}", listOf(item.id), item.location) }
                                    RowAction("Reprint") { Graph.printQueue.print(listOf(item), item.id) }
                                    if (item.isOpen) {
                                        RowAction("Remainder") { Graph.printQueue.printLabels(listOf(LabelSpec.Remainder(item)), "remainder ${item.id}") }
                                    }
                                    RowAction("✂ Cut") { onCut(item.id) }
                                    RowAction("History") { onHistory(item.id) }
                                    if (item.reservedFor.isBlank()) RowAction("Reserve") { reserving = item }
                                    else RowAction("Release") { scope.launch { Graph.repo.reserve(listOf(item.id), "") } }
                                    RowAction("Damage", enabled = item.id !in waiting) { damaging = item }
                                    RowAction("Edit", enabled = item.id !in waiting) { editing = listOf(item) }
                                    if (item.id !in waiting) {
                                        RowAction("Delete", color = status.bad) { deleting = MoveTarget("Delete ${item.id}?", listOf(item.id), "") }
                                    }
                                }
                                }
                                }
                                HorizontalDivider()
                            }
                            }
                    }
                }
            }
        }
    }

    reserving?.let { target ->
        var who by remember(target.id) { mutableStateOf("") }
        androidx.compose.material3.AlertDialog(
            onDismissRequest = { reserving = null },
            title = { Text("Reserve ${target.id}") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("${target.code} · ${Format.qtyUnit(target.remaining, target.unit)}. Others see it is set aside and are warned before shipping or cutting it.")
                    CustomerField(who, { who = it })
                }
            },
            confirmButton = {
                TextButton(enabled = who.isNotBlank(), onClick = {
                    val id = target.id
                    reserving = null
                    scope.launch { Graph.repo.reserve(listOf(id), who) }
                }) { Text("Reserve") }
            },
            dismissButton = { TextButton(onClick = { reserving = null }) { Text("Cancel") } },
        )
    }

    damaging?.let { target ->
        DamageDialog(target, onDismiss = { damaging = null }, onDone = { msg -> scope.launch { snackbar.showSnackbar(msg) } })
    }

    moving?.let { target ->
        MoveDialog(
            title = target.title,
            initial = target.current,
            onSave = { loc ->
                moving = null
                scope.launch { Graph.repo.setLocations(target.ids, loc) }
            },
            onDismiss = { moving = null },
        )
    }

    editing?.let { list ->
        EditItemsDialog(
            list, onSave = { e -> editing = null; editPlan = list to e }, onDismiss = { editing = null },
            // A joint is split on one roll at a time.
            onJoint = list.singleOrNull()?.takeIf { it.remaining > 0 }?.let { one -> { editing = null; jointing = one } },
        )
    }

    jointing?.let { target ->
        JointDialog(target, onDismiss = { jointing = null }, onDone = { msg -> jointing = null; scope.launch { snackbar.showSnackbar(msg) } })
    }

    editPlan?.let { (list, e) ->
        val first = list.first()
        ApprovalDialog(
            title = if (list.size == 1) "Save changes to ${first.id}?" else "Save changes to ${list.size} labels?",
            body = (e.against(first)?.describe(first) ?: "") + ".",
            confirmLabel = "Save",
            onConfirm = {
                editPlan = null
                scope.launch {
                    try {
                        val updated = Graph.repo.editItems(list.map { it.id }, e)
                        scope.launch { snackbar.showSnackbar("Saved ${updated.size} label(s)") }
                        if (e.changesLabel && updated.isNotEmpty()) reprint = updated
                    } catch (ex: Exception) {
                        snackbar.showSnackbar(ex.message ?: "Could not save")
                    }
                }
            },
            request = { reason -> Graph.repo.requestEdit(list.map { it.id }, e, reason) },
            onDone = { msg -> editPlan = null; scope.launch { snackbar.showSnackbar(msg) } },
            onDismiss = { editPlan = null },
        )
    }

    reprint?.let { list ->
        AlertDialog(
            onDismissRequest = { reprint = null },
            title = { Text("Print new labels?") },
            text = { Text("The code, size or unit on ${list.size} printed label(s) is now different. Print new labels and stick them over the old ones.") },
            confirmButton = {
                TextButton(onClick = {
                    reprint = null
                    Graph.printQueue.printLabels(
                        list.map { if (it.isOpen) LabelSpec.Remainder(it) else LabelSpec.Roll(it) },
                        "corrected ${list.first().code}",
                    )
                }) { Text("Print ${list.size}") }
            },
            dismissButton = { TextButton(onClick = { reprint = null }) { Text("Later") } },
        )
    }

    deleting?.let { target ->
        ApprovalDialog(
            title = target.title,
            body = "Use this only for labels entered by mistake. They leave stock and the Stock tab of the sheet " +
                "and stay in the Items tab marked VOID. Throw the printed label away. " +
                "If it came from a packing list, it goes back to \"to print\" in Receive.",
            confirmLabel = "Delete",
            onConfirm = {
                deleting = null
                scope.launch { Graph.repo.voidItems(target.ids) }
            },
            request = { reason -> Graph.repo.requestDelete(target.ids, reason) },
            onDone = { msg -> deleting = null; scope.launch { snackbar.showSnackbar(msg) } },
            onDismiss = { deleting = null },
        )
    }
}

/** A compact text button for the actions under a roll, so the row stays short. */
@Composable
private fun RowAction(text: String, color: androidx.compose.ui.graphics.Color = androidx.compose.ui.graphics.Color.Unspecified, enabled: Boolean = true, onClick: () -> Unit) {
    TextButton(
        onClick = onClick, enabled = enabled,
        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 0.dp),
        modifier = Modifier.heightIn(min = 34.dp),
    ) { Text(text, color = color, style = MaterialTheme.typography.labelLarge) }
}

/** Place over the rolls of an open Stock card: name on the left, how many and how much on the right. */
@Composable
private fun PlaceHeader(name: String, summary: String) {
    val status = LocalStatus.current
    val none = name == NO_LOCATION
    androidx.compose.material3.Surface(
        color = if (none) MaterialTheme.colorScheme.surfaceVariant else status.place,
        shape = androidx.compose.foundation.shape.RoundedCornerShape(7.dp),
        modifier = Modifier.fillMaxWidth().padding(top = 10.dp, bottom = 2.dp),
    ) {
        Row(Modifier.padding(horizontal = 10.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
            val fg = if (none) MaterialTheme.colorScheme.onSurfaceVariant else status.placeText
            Text(name, color = fg, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleSmall, modifier = Modifier.weight(1f))
            Text(summary, color = fg, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.labelLarge)
        }
    }
}

/**
 * One roll in two short lines: what is left, large, with a bar showing how much of the roll that is (orange when
 * open); under the bar its size and date, and the end of the label ID. Tapping it shows its actions.
 */
@Composable
private fun RollLine(item: Item, manySizes: Boolean, chosen: Boolean, onClick: () -> Unit) {
    val status = LocalStatus.current
    val share = if (item.qty > 0) (item.remaining / item.qty).toFloat().coerceIn(0f, 1f) else 1f
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 4.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text(
            Format.qtyUnit(item.remaining, item.unit), style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.ExtraBold, modifier = Modifier.widthIn(min = 76.dp),
        )
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Box(
                Modifier.fillMaxWidth().height(7.dp)
                    .clip(androidx.compose.foundation.shape.RoundedCornerShape(4.dp))
                    .background(MaterialTheme.colorScheme.outlineVariant),
            ) {
                Box(
                    Modifier.fillMaxWidth(share).height(7.dp)
                        .background(if (item.isOpen) status.open else MaterialTheme.colorScheme.primary),
                )
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    listOfNotNull(
                        if (item.remaining < item.qty) "of ${Format.qty(item.qty)}" else "full",
                        Format.size(item.size).takeIf { manySizes && it.isNotBlank() },
                        item.pallet?.let { "Pallet $it" },
                        Format.date(item.receivedAt),
                    ).joinToString(" · "),
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.weight(1f),
                )
                Text(
                    item.id.substringAfterLast('-'), style = MonoStyle.copy(fontSize = MaterialTheme.typography.bodySmall.fontSize),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
        if (item.isOpen) OpenBadge(true)
        Text(if (chosen) "▲" else "⋮", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
    }
}
