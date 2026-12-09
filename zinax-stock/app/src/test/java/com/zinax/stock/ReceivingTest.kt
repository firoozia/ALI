package com.zinax.stock

import com.zinax.stock.data.ExpectedUnit
import com.zinax.stock.data.Item
import com.zinax.stock.data.ItemStatus
import com.zinax.stock.data.Receiving
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ReceivingTest {
    private val label = "ZX-261017-KO0001"

    private fun unit(itemId: String?) =
        ExpectedUnit("e1", "s1", "1", 1, "PVC", "101", "0.30*1400", 120.0, "m", null, null, itemId, 1, labelId = label)

    private fun item(status: String) =
        Item(label, "PVC", "101", "0.30*1400", "m", 120.0, if (status == ItemStatus.IN_STOCK) 120.0 else 0.0, status, "s1", "1", null, null, 1, "", "A", 1)

    @Test
    fun aNewCartonIsReceived() {
        assertFalse(Receiving.alreadyReceived(unit(null), null))
    }

    @Test
    fun aCartonInStockOrShippedIsAlreadyReceived() {
        assertTrue(Receiving.alreadyReceived(unit(label), item(ItemStatus.IN_STOCK)))
        assertTrue(Receiving.alreadyReceived(unit(label), item(ItemStatus.SHIPPED)))
        // Received on another phone: the item reached this phone, the list line not yet.
        assertTrue(Receiving.alreadyReceived(unit(null), item(ItemStatus.IN_STOCK)))
    }

    @Test
    fun aCartonDeletedByMistakeCanBeReceivedAgain() {
        // Delete puts the line back to "to receive" but keeps the VOID label row; scanning used to say "already received" forever.
        assertFalse(Receiving.alreadyReceived(unit(null), item(ItemStatus.VOID)))
    }
}
