package com.zinax.stock.data

/** A product with a minimum set whose stock is at or under it. */
data class LowLine(val product: Product, val have: Double, val packages: Int) {
    val empty get() = have <= 1e-6
    /** How much brings it back to the minimum. */
    val short get() = (product.minQty - have).coerceAtLeast(0.0)
}

/** Compares stock with the minimum set on each product in the catalog. */
object LowStock {
    fun key(category: String, code: String, size: String, unit: String) =
        listOf(category, code.trim(), size.trim(), unit.trim()).joinToString("|").lowercase()

    /**
     * Which low products to tell about now, and which to remember as told. A product is told once; it is
     * forgotten when it is no longer low. While the phone cannot tell (notifications off, no admin signed in)
     * nothing new counts as told, so the admin hears about it once the phone can.
     */
    fun toNotify(lowIds: Set<String>, told: Set<String>, canTell: Boolean): Pair<Set<String>, Set<String>> =
        if (canTell) (lowIds - told) to lowIds else emptySet<String>() to (told intersect lowIds)

    /** Products at or under their minimum, empty ones first, then the furthest under. */
    fun lines(products: List<Product>, inStock: List<Item>): List<LowLine> {
        val stock = inStock.filter { it.status == ItemStatus.IN_STOCK }.groupBy { key(it.category, it.code, it.size, it.unit) }
        return products.filter { !it.hidden && it.minQty > 0 }
            .map { p ->
                val items = stock[key(p.groupId, p.code, p.size, p.unit)].orEmpty()
                LowLine(p, items.sumOf { it.remaining }, items.size)
            }
            .filter { it.have <= it.product.minQty + 1e-6 }
            .sortedWith(compareBy<LowLine>({ !it.empty }, { it.have / it.product.minQty }, { it.product.code }))
    }
}
