package com.zinax.stock.ui

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import com.zinax.stock.Graph
import com.zinax.stock.core.Format
import com.zinax.stock.core.LabelId
import com.zinax.stock.data.ItemStatus
import com.zinax.stock.ui.theme.LocalStatus
import kotlinx.coroutines.launch

/** One scan in this session: moved, already there, or a problem. */
private data class MoveLine(
    val id: String,
    val text: String,
    val ok: Boolean,
    /** Where it was before, so it can be moved back; null when nothing was moved. */
    val from: String?,
    val to: String,
    val back: Boolean = false,
)

/**
 * Moves many rolls to one place: choose the place once, then scan label after label.
 * Each scan moves the roll at once and is logged as a move with the user's name.
 */
@Composable
fun MoveScanScreen(onBack: () -> Unit) {
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val status = LocalStatus.current
    val prefs = Graph.prefs
    var target by remember { mutableStateOf(prefs.moveTarget) }
    var scanning by remember { mutableStateOf(false) }
    var typed by remember { mutableStateOf("") }
    val lines = remember { mutableStateListOf<MoveLine>() }

    suspend fun handle(raw: String): ScanFeedback {
        val id = LabelId.normalize(raw)
        val to = target.trim()
        val item = Graph.db.dao().item(id)
        if (item == null && !LabelId.isValid(id)) return notOurLabel(raw)
        val line = when {
            item == null -> MoveLine(id, "Not in this phone. Sync and scan again.", false, null, to)
            item.status != ItemStatus.IN_STOCK -> MoveLine(id, "${item.code} is not in stock", false, null, to)
            item.location.trim() == to -> {
                val text = "${item.code} · ${Format.qtyUnit(item.remaining, item.unit)} · already in $to"
                // Moved a moment ago and scanned again: its line stays, so it can still be moved back.
                if (lines.any { it.id == id && it.from != null && !it.back }) return ScanFeedback(ScanKind.REPEAT, id, text)
                MoveLine(id, text, true, null, to)
            }
            else -> {
                Graph.repo.setLocation(item.id, to)
                MoveLine(
                    id, "${item.code} · ${Format.qtyUnit(item.remaining, item.unit)} · from ${item.location.ifBlank { NO_LOCATION }}",
                    true, item.location, to,
                )
            }
        }
        lines.removeAll { it.id == id }
        lines.add(0, line)
        return ScanFeedback(if (!line.ok) ScanKind.BAD else if (line.from == null) ScanKind.REPEAT else ScanKind.GOOD, id, line.text)
    }

    /** The same for a typed label; a code that gets no line on the page is told in a message. */
    fun typedIn(v: String) {
        typed = ""
        if (v.isBlank()) return
        scope.launch {
            val r = handle(v)
            if (!r.listed) snackbar.showSnackbar("${r.title} · ${r.text}")
        }
    }

    val moved = lines.count { it.from != null && !it.back }
    if (scanning) {
        ContinuousScan("Moving to ${target.trim()}", "$moved moved", { handle(it) }) { scanning = false }
        return
    }
    ScreenScaffold("Move by scan", onBack, snackbar) { padding ->
        FormBody(padding) {
            LocationPicker(target, { target = it; prefs.moveTarget = it }, label = "Move to")
            Text(
                "The camera stays open: point it at one label after another, then tap Done.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Button(onClick = { scanning = true }, enabled = target.isNotBlank(), modifier = Modifier.fillMaxWidth()) {
                Text(if (target.isBlank()) "Choose where to move first" else "Scan rolls to move to ${target.trim()}")
            }
            OutlinedTextField(
                value = typed,
                onValueChange = { v ->
                    // Hardware scanners type the code and press Enter.
                    if (v.endsWith("\n") && target.isNotBlank()) typedIn(v) else typed = v
                },
                label = { Text("Or type the label ID") },
                singleLine = true,
                enabled = target.isNotBlank(),
                modifier = Modifier.fillMaxWidth(),
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters, imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions(onDone = { typedIn(typed) }),
            )

            if (lines.isNotEmpty()) {
                Text(
                    "$moved moved to ${target.trim()} · ${lines.size} scanned",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                )
                Panel {
                    lines.forEachIndexed { i, l ->
                        if (i > 0) HorizontalDivider()
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(l.id, style = MonoStyle)
                                Text(
                                    if (l.back) "Moved back to ${l.from.orEmpty().ifBlank { NO_LOCATION }}" else l.text,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = if (l.ok) MaterialTheme.colorScheme.onSurfaceVariant else status.bad,
                                )
                            }
                            val from = l.from
                            if (from != null && !l.back) {
                                TextButton(onClick = {
                                    scope.launch {
                                        Graph.repo.setLocation(l.id, from)
                                        val idx = lines.indexOfFirst { it.id == l.id }
                                        if (idx >= 0) lines[idx] = l.copy(back = true)
                                    }
                                }) { Text("Move back") }
                            }
                        }
                    }
                }
            }
        }
    }
}
