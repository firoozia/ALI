package com.zinax.stock.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavController
import com.zinax.stock.Graph
import com.zinax.stock.R
import com.zinax.stock.Routes
import com.zinax.stock.core.Format

/** Everything about goods coming in: go on with the latest shipment, or receive in another way. */
@Composable
fun ReceiveHomeScreen(nav: NavController, onBack: () -> Unit) {
    val dao = Graph.db.dao()
    val shipments by remember { dao.shipments() }.collectAsStateWithLifecycle(null)
    val expected by remember { dao.allExpected() }.collectAsStateWithLifecycle(emptyList())
    val stock by remember { dao.inStock() }.collectAsStateWithLifecycle(emptyList())
    val latest = shipments?.firstOrNull()

    ScreenScaffold("Receive", onBack) { padding ->
        FormBody(padding) {
            if (latest != null) {
                val units = remember(expected, latest.id) { expected.filter { it.shipmentId == latest.id } }
                val done = units.count { it.itemId != null }
                RowHeading("Latest shipment")
                Panel {
                    Text(latest.name, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                    AmountBar(if (units.isEmpty()) 0f else done / units.size.toFloat())
                    Text(
                        "${Format.date(latest.createdAt)} · $done of ${units.size} labelled",
                        style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(onClick = { nav.navigate(Routes.receive(latest.id)) }, modifier = Modifier.weight(1f)) {
                            Text(if (units.isNotEmpty() && done == units.size) "Open shipment" else "Continue")
                        }
                        OutlinedButton(onClick = { nav.navigate(Routes.check(latest.id)) }, modifier = Modifier.weight(1f)) { Text("Check") }
                    }
                }
            } else if (shipments != null) {
                Text("No shipments yet. Import the packing list that came with the container.", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            RowHeading("Other ways to receive")
            RowList(
                listOf(
                    RowItem(R.drawable.lucide_scan_line, "Receive by scan", "Cartons the supplier already labelled") { nav.navigate(Routes.RECEIVE_SCAN) },
                    RowItem(R.drawable.lucide_download, "Import a packing list", "Excel or CSV file") { nav.navigate(Routes.IMPORT) },
                    RowItem(R.drawable.lucide_printer, "Print by hand", "One item without a list") { nav.navigate(Routes.manual()) },
                ),
            )
            RowHeading("Earlier")
            RowList(
                listOf(
                    RowItem(
                        R.drawable.lucide_truck, "All shipments",
                        stock.maxOfOrNull { it.receivedAt }?.let { "Last receive ${Format.date(it)}" }.orEmpty(),
                    ) { nav.navigate(Routes.SHIPMENTS) },
                ),
            )
        }
    }
}
