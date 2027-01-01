package com.zinax.stock.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.zinax.stock.R
import com.zinax.stock.ui.theme.LocalLook
import com.zinax.stock.ui.theme.LocalStatus

/** One line of a [RowList]: an icon, a name, what it holds now, and an arrow, a count or a word at its end. */
class RowItem(
    val icon: Int?,
    val title: String,
    val subtitle: String = "",
    /** Orange count at the end, e.g. "2 waiting". */
    val badge: String? = null,
    /** A word instead of the arrow, for a line that does something at once, e.g. "Sync now". */
    val action: String? = null,
    /** The subtitle needs attention. */
    val warn: Boolean = false,
    /** Null for a line that only tells something. */
    val onClick: (() -> Unit)?,
)

/** A white card with a thin border that holds lines. */
@Composable
fun RowCard(content: @Composable ColumnScope.() -> Unit) {
    Surface(
        color = MaterialTheme.colorScheme.surface, shape = RoundedCornerShape(16.dp),
        border = BorderStroke(1.dp, LocalLook.current.cardBorder), modifier = Modifier.fillMaxWidth(),
    ) { Column(content = content) }
}

@Composable
fun RowList(rows: List<RowItem>) {
    val look = LocalLook.current
    val status = LocalStatus.current
    val scheme = MaterialTheme.colorScheme
    RowCard {
        rows.forEachIndexed { i, row ->
            if (i > 0) HorizontalDivider(color = scheme.outlineVariant)
            Row(
                (row.onClick?.let { Modifier.clickable(onClick = it) } ?: Modifier)
                    .fillMaxWidth().heightIn(min = 52.dp).padding(horizontal = 14.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                row.icon?.let { Icon(painterResource(it), contentDescription = null, tint = look.icon, modifier = Modifier.size(24.dp)) }
                Column(Modifier.weight(1f)) {
                    Text(row.title, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium, color = look.heading)
                    if (row.subtitle.isNotBlank()) {
                        Text(row.subtitle, style = MaterialTheme.typography.bodyMedium, color = if (row.warn) status.warn else look.body)
                    }
                }
                when {
                    row.badge != null -> Surface(color = status.open, shape = RoundedCornerShape(50)) {
                        Text(
                            row.badge, color = status.openText, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelMedium,
                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp),
                        )
                    }
                    row.action != null -> Text(row.action, color = scheme.primary, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodyMedium)
                    row.onClick != null -> Icon(
                        painterResource(R.drawable.lucide_chevron_right), contentDescription = null, tint = look.chevron, modifier = Modifier.size(20.dp),
                    )
                }
            }
        }
    }
}

/** Small coloured heading over a card. */
@Composable
fun RowHeading(title: String) {
    Text(
        title, color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodyMedium,
        modifier = Modifier.padding(start = 4.dp, top = 4.dp),
    )
}

/** How much of something is there, as a bar. */
@Composable
fun AmountBar(fraction: Float, color: androidx.compose.ui.graphics.Color = MaterialTheme.colorScheme.primary) {
    val shape = RoundedCornerShape(4.dp)
    Box(Modifier.fillMaxWidth().height(8.dp).clip(shape).background(MaterialTheme.colorScheme.outlineVariant)) {
        Box(Modifier.fillMaxWidth(fraction.coerceIn(0f, 1f)).fillMaxHeight().clip(shape).background(color))
    }
}
