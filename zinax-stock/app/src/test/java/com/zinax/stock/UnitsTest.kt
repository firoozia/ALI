package com.zinax.stock

import com.zinax.stock.core.Report
import com.zinax.stock.core.Units
import org.junit.Assert.assertEquals
import org.junit.Test

class UnitsTest {
    @Test
    fun oneSpellingPerUnit() {
        assertEquals("m", Units.normalize("M"))
        assertEquals("m", Units.normalize(" mtr "))
        assertEquals("m", Units.normalize("Meters"))
        assertEquals("kg", Units.normalize("KGS"))
        assertEquals("pcs", Units.normalize("Pc."))
        assertEquals("pcs", Units.normalize("PCS"))
        assertEquals("box", Units.normalize("Box"))
    }

    @Test
    fun aCountThatIsTheTotalIsSaidOnce() {
        assertEquals("28 pcs", Report.packsAndTotal("piece", 28, 28.0, "pcs"))
        assertEquals("70 box", Report.packsAndTotal("box", 70, 70.0, "box"))
        // A piece that holds more, a carton of one, and rolls keep both.
        assertEquals("2 pieces · 20 pcs", Report.packsAndTotal("piece", 2, 20.0, "pcs"))
        assertEquals("1 carton · 1 pcs", Report.packsAndTotal("carton", 1, 1.0, "pcs"))
        assertEquals("3 rolls · 360 m", Report.packsAndTotal("roll", 3, 360.0, "m"))
    }

    @Test
    fun toolsAreCountedByModel() {
        assertEquals("12 models", Report.codesAndModels(0, 12))
        assertEquals("1 code", Report.codesAndModels(1, 0))
        assertEquals("95 codes · 1 model", Report.codesAndModels(95, 1))
    }
}
