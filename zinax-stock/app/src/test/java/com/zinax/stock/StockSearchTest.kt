package com.zinax.stock

import com.zinax.stock.core.CutCandidate
import com.zinax.stock.core.CutPlan
import com.zinax.stock.core.StockSearch
import com.zinax.stock.core.StockText
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class StockSearchTest {
    private val stock = listOf(
        StockText("107", "0.30*1400", "ZX-261010-A0135", "PVC film", "White"),
        StockText("140", "0.18*1400", "ZX-261010-A0200", "PVC film", ""),
        StockText("E 1801", "0.8*22", "ZX-261011-A0001", "Edge banding", ""),
        StockText("EB 1802", "0.8*50MM", "ZX-261011-A0002", "Edge banding", ""),
        StockText("SAW BLADE", "300×3.2 48BC WOOD", "ZX-261012-A0009", "Tools", ""),
        StockText("SAW BLADE", "250×3.2 80BT MDF", "ZX-261012-A0010", "Tools", ""),
    )

    private fun find(q: String) = StockSearch.filter(stock, q) { it }.map { it.id.takeLast(5) }

    @Test fun code_id_group_and_colour_as_before() {
        assertEquals(listOf("A0135"), find("107"))
        assertEquals(listOf("A0009"), find("zx-261012-a0009"))
        assertEquals(listOf("A0001", "A0002"), find("edge"))
        assertEquals(listOf("A0135"), find("white"))
        assertEquals(6, find("  ").size)
    }

    @Test fun a_size_however_it_is_written() {
        assertEquals(listOf("A0001"), find("0.8x22"))
        assertEquals(listOf("A0001"), find("0.8 × 22"))
        assertEquals(listOf("A0009"), find("300"))
        assertEquals(listOf("A0002"), find("50"))
    }

    @Test fun a_code_is_not_drowned_by_sizes_that_only_start_like_it() {
        assertEquals(listOf("A0200"), find("140"))
    }

    @Test fun words_of_code_and_size_together() {
        assertEquals(listOf("A0009"), find("saw 300"))
        assertEquals(listOf("A0010"), find("mdf saw"))
        assertEquals(emptyList<String>(), find("saw 999"))
    }

    @Test fun reserved_rolls_are_last_and_never_suggested() {
        val rolls = listOf(
            CutCandidate("open-reserved", 5.0, 120.0, 1, reserved = true),
            CutCandidate("full", 120.0, 120.0, 2),
            CutCandidate("open", 40.0, 120.0, 3),
        )
        assertEquals(listOf("open", "full", "open-reserved"), CutPlan.order(rolls).map { it.id })
        assertEquals("open", CutPlan.suggested(rolls)!!.id)
        assertNull(CutPlan.suggested(rolls.take(1)))
    }
}
