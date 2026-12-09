package com.zinax.stock.sync

import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.withContext

object SyncRun {
    /**
     * Runs a sync to the end even when its worker is replaced. Every change on the phone asks for a sync in
     * 5 seconds and replaces the waiting one; replacing a sync already talking to the sheet used to cancel it,
     * so while someone kept scanning nothing reached the sheet and Home showed "Sync failed". The new sync
     * waits for this one and then sends what changed meanwhile.
     */
    suspend fun <T> toTheEnd(block: suspend () -> T): T = withContext(NonCancellable) { block() }
}
