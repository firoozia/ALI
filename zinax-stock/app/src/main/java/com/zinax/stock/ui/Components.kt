package com.zinax.stock.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.ScaffoldDefaults
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.union
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

val CodeStyle @Composable get() = MaterialTheme.typography.headlineLarge.copy(fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif)
/** The size of a product whose size is its model, under its code. */
val ModelStyle @Composable get() = MaterialTheme.typography.titleLarge.copy(fontSize = 20.sp, lineHeight = 25.sp, fontWeight = FontWeight.Bold)
val MonoStyle @Composable get() = MaterialTheme.typography.bodyMedium.copy(fontFamily = FontFamily.Monospace)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ScreenScaffold(
    title: String,
    onBack: (() -> Unit)?,
    snackbar: SnackbarHostState? = null,
    actions: @Composable () -> Unit = {},
    titleContent: (@Composable () -> Unit)? = null,
    /** False when the screen draws its own header up to the top edge (Theme 2 Home). */
    showTopBar: Boolean = true,
    content: @Composable (PaddingValues) -> Unit,
) {
    Scaffold(
        // With the keyboard open the page ends above it, so its last fields and buttons can be reached. Home has
        // no fields and fits itself to the screen, so it leaves the keyboard out.
        contentWindowInsets = when {
            !showTopBar -> WindowInsets.navigationBars
            onBack == null -> ScaffoldDefaults.contentWindowInsets
            else -> ScaffoldDefaults.contentWindowInsets.union(WindowInsets.ime)
        },
        topBar = {
            if (showTopBar) TopAppBar(
                title = { if (titleContent != null) titleContent() else Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                navigationIcon = {
                    if (onBack != null) IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
                actions = { actions() },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = MaterialTheme.colorScheme.background),
            )
        },
        snackbarHost = {
            if (snackbar != null) SnackbarHost(snackbar) { data ->
                androidx.compose.material3.Snackbar(modifier = Modifier.padding(12.dp)) { Text(data.visuals.message) }
            }
        },
        containerColor = MaterialTheme.colorScheme.background,
        content = content,
    )
}

/** Scrollable column body for form-like screens. */
@Composable
fun FormBody(padding: PaddingValues, content: @Composable ColumnScope.() -> Unit) {
    Column(
        Modifier.fillMaxSize().padding(padding).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        content = content,
    )
}

@Composable
fun Panel(
    modifier: Modifier = Modifier,
    container: Color = MaterialTheme.colorScheme.surface,
    border: Color = MaterialTheme.colorScheme.outlineVariant,
    /** The open card on a list: a thick border in the main colour with a soft glow of the same colour around it. */
    selected: Boolean = false,
    content: @Composable ColumnScope.() -> Unit,
) {
    val shape = RoundedCornerShape(10.dp)
    val accent = MaterialTheme.colorScheme.primary
    Card(
        modifier = modifier.fillMaxWidth().then(
            if (selected) Modifier.padding(vertical = 2.dp)
                .shadow(14.dp, shape, ambientColor = accent, spotColor = accent) else Modifier,
        ),
        shape = shape,
        colors = CardDefaults.cardColors(
            containerColor = if (selected) androidx.compose.ui.graphics.lerp(container, accent, 0.06f) else container,
        ),
        border = if (selected) BorderStroke(2.5.dp, accent) else BorderStroke(1.dp, border),
    ) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp), content = content)
    }
}

@Composable
fun Notice(text: String, color: Color, soft: Color, title: String? = null) {
    Panel(container = soft, border = color) {
        if (title != null) Text(title, color = color, fontWeight = FontWeight.SemiBold)
        Text(text, color = color, style = MaterialTheme.typography.bodySmall)
    }
}

@Composable
fun KeyValue(key: String, value: String) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(key, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
        Text(value, style = MonoStyle.copy(fontSize = 13.sp))
    }
}

@Composable
fun Pill(text: String, color: Color, soft: Color) {
    Surface(color = soft, shape = RoundedCornerShape(50)) {
        Text(text, color = color, style = MaterialTheme.typography.labelSmall, modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp))
    }
}

/** Codes up to this many characters fit the code column of [CodeRow]; longer ones go on a line of their own. */
private const val CODE_COLUMN_CHARS = 4

/** Big code on the left, details in the middle, an action on the right. */
@Composable
fun CodeRow(
    code: String,
    title: String,
    subtitle: String,
    trailing: @Composable () -> Unit = {},
    codeColor: Color = MaterialTheme.colorScheme.onSurface,
    /** Part of [title] drawn in the orange "open" colours, e.g. "2 open". */
    highlight: String? = null,
    /** Size that tells this product from others of the same code (saw blades, router bits): large, under the code. */
    model: String = "",
) {
    // A long code (EB 1802, SLIDE DRAWERS, EDGE BANDING GLUE) gets a line of its own over the rest, whole, instead of
    // being cut off in the narrow code column.
    val long = code.length > CODE_COLUMN_CHARS
    Column {
    if (long) Text(code, style = CodeStyle, color = codeColor, modifier = Modifier.fillMaxWidth().padding(bottom = 2.dp))
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        if (!long) Text(code, style = CodeStyle, color = codeColor, modifier = Modifier.width(88.dp), maxLines = 1, overflow = TextOverflow.Ellipsis)
        Column(Modifier.weight(1f)) {
            if (model.isNotBlank()) Text(model, style = ModelStyle, color = codeColor, modifier = Modifier.padding(bottom = 2.dp))
            val at = if (highlight.isNullOrEmpty()) -1 else title.indexOf(highlight)
            if (at < 0) {
                Text(title, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
            } else {
                val status = com.zinax.stock.ui.theme.LocalStatus.current
                Text(
                    androidx.compose.ui.text.buildAnnotatedString {
                        fun ui(s: String) = UiLang.tr(s)
                        // " · " between the parts is kept as it is; each part is translated on its own.
                        fun part(s: String) = (if (s.startsWith(" · ")) " · " else "") + ui(s.removePrefix(" · ").removeSuffix(" · ")) +
                            (if (s.endsWith(" · ") && s != " · ") " · " else "")
                        append(part(title.substring(0, at)))
                        pushStyle(androidx.compose.ui.text.SpanStyle(color = status.openText, background = status.open, fontWeight = FontWeight.Bold))
                        append(" ${ui(highlight!!)} ")
                        pop()
                        append(part(title.substring(at + highlight.length)))
                    },
                    fontWeight = FontWeight.SemiBold,
                    style = MaterialTheme.typography.bodyMedium,
                )
            }
            if (subtitle.isNotBlank()) Text(subtitle, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall)
        }
        trailing()
    }
    }
}
