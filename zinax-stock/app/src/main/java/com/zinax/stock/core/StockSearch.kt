package com.zinax.stock.core

/** What the search box of the Stock screen looks at on one package. */
data class StockText(val code: String, val size: String, val id: String, val group: String, val note: String)

/**
 * Search on the Stock screen: part of the code, label ID, group name or colour, or parts of the size however it is
 * written (0.8*22, 0.8 x 22). When nothing matches the whole text, its words are looked for one by one in the code,
 * size and colour, so "saw 300" finds the 300 blade.
 */
object StockSearch {
    private fun words(s: String): List<String> =
        Format.size(s).lowercase().split(Regex("[\\s×]+")).filter { it.isNotEmpty() }

    /** "50" is in 0.8*50MM and 50cm, but "140" is not in 0.30*1400: a number must be there whole. */
    private fun sizeHas(size: List<String>, word: String): Boolean = size.any { s ->
        s.startsWith(word) && !(word.last().isDigit() && s.length > word.length && (s[word.length].isDigit() || s[word.length] == '.'))
    }

    fun <T> filter(list: List<T>, query: String, text: (T) -> StockText): List<T> {
        val q = query.trim()
        if (q.isEmpty()) return list
        val asked = words(q)
        val whole = list.filter { i ->
            val t = text(i)
            t.code.contains(q, true) || t.id.contains(q, true) || t.group.contains(q, true) || t.note.contains(q, true) ||
                (asked.isNotEmpty() && words(t.size).let { size -> asked.all { sizeHas(size, it) } })
        }
        if (whole.isNotEmpty() || asked.size < 2) return whole
        return list.filter { i ->
            val t = text(i)
            val size = words(t.size)
            asked.all { t.code.contains(it, true) || t.note.contains(it, true) || sizeHas(size, it) }
        }
    }
}
