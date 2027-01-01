package com.zinax.stock.core

/**
 * Decides which readings of an open camera count. The camera reads the same label many times a second, so a code is
 * taken once and then left alone until it has been out of view for [holdMs]. Between two labels there is a short
 * pause, [gapMs], so the person sees and hears each one.
 */
class ScanGate(private val holdMs: Long = 2000, private val gapMs: Long = 600) {
    private val seen = HashMap<String, Long>()
    private var lastTaken: Long? = null

    fun accept(code: String, now: Long): Boolean {
        seen.values.removeAll { now - it >= holdMs }
        // Still in view: keep it blocked.
        if (code in seen) { seen[code] = now; return false }
        lastTaken?.let { if (now - it < gapMs) return false }
        seen[code] = now
        lastTaken = now
        return true
    }
}
