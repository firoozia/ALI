package com.zinax.stock

import com.zinax.stock.core.ScanGate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ScanGateTest {
    @Test fun a_label_held_in_view_counts_once() {
        val g = ScanGate()
        assertTrue(g.accept("A", 0))
        // Ten seconds in front of the camera, read every 100 ms.
        assertEquals(0, (100L..10_000L step 100).count { g.accept("A", it) })
    }

    @Test fun the_same_label_counts_again_after_it_was_away() {
        val g = ScanGate()
        assertTrue(g.accept("A", 0))
        assertFalse(g.accept("A", 1500))
        assertFalse(g.accept("A", 3000))
        assertTrue(g.accept("A", 5000))
    }

    @Test fun labels_one_after_another() {
        val g = ScanGate()
        assertTrue(g.accept("A", 0))
        // Too soon after A: not taken, and not forgotten either, so it counts a moment later.
        assertFalse(g.accept("B", 200))
        assertTrue(g.accept("B", 700))
        assertTrue(g.accept("C", 1400))
    }

    @Test fun two_labels_in_view_do_not_take_turns() {
        val g = ScanGate()
        val taken = (0L..8_000L step 100).filter { t -> g.accept(if (t / 100 % 2 == 0L) "A" else "B", t) }
        assertEquals(2, taken.size)
    }
}
