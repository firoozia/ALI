package com.zinax.stock

import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * A database query collected straight in a screen, like `dao.inStock().collectAsStateWithLifecycle(…)`, makes a new
 * query on every redraw: on the cut screen every typed digit read all ~2,000 packages again. Screens keep the query
 * in `remember { … }` so it runs once and then only when the data changes.
 */
class ScreenQueriesTest {
    private val unremembered = Regex("""(?:dao\(\)|\bdao)\.\w+\([^)]*\)\s*\.collectAsState""")

    @Test
    fun screensDoNotStartANewQueryOnEveryRedraw() {
        val dir = listOf("src/main/java/com/zinax/stock", "app/src/main/java/com/zinax/stock").map(::File).firstOrNull { it.isDirectory }
            ?: error("Source folder not found from ${File(".").absolutePath}")
        val files = dir.walkTopDown().filter { it.extension == "kt" }.toList()
        assertTrue("no Kotlin sources found in $dir", files.size > 20)
        val offenders = files.flatMap { f ->
            f.readLines().mapIndexedNotNull { i, line -> if (unremembered.containsMatchIn(line)) "${f.name}:${i + 1}: ${line.trim()}" else null }
        }
        assertTrue("Wrap these queries in remember { … }:\n" + offenders.joinToString("\n"), offenders.isEmpty())
    }
}
