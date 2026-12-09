package com.zinax.stock.data

/** Rules for receiving a carton the supplier labelled. */
object Receiving {
    /**
     * True when scanning the carton must say "already received". A carton received and then deleted by
     * mistake is back on the list to receive, and its label (the supplier's, it cannot change) takes it in again.
     */
    fun alreadyReceived(unit: ExpectedUnit, existing: Item?): Boolean =
        unit.itemId != null || (existing != null && existing.status != ItemStatus.VOID)
}
