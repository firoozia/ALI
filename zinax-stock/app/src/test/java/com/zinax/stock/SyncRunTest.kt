package com.zinax.stock

import com.zinax.stock.sync.SyncRun
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertTrue
import org.junit.Test

class SyncRunTest {
    @Test
    fun aSyncInProgressFinishesWhenItsWorkerIsReplaced() = runBlocking {
        val talking = CompletableDeferred<Unit>()
        var cleaned = false
        // The worker of a sync already sent to the sheet; a new change replaces (cancels) it.
        val worker = launch {
            SyncRun.toTheEnd {
                talking.complete(Unit)
                delay(100) // waiting for the sheet's answer
                cleaned = true // rows marked as sent, the sheet's changes merged
            }
        }
        talking.await()
        worker.cancel()
        worker.join()
        assertTrue("the sync was cut off half way", cleaned)
    }
}
