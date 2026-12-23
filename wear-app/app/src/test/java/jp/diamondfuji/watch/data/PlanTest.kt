package jp.diamondfuji.watch.data

import jp.diamondfuji.watch.calc.Body
import jp.diamondfuji.watch.calc.FujiCalc
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class PlanTest {
    // 宝剣山荘 2026/12/23 日の出のダイヤモンド富士（Web 版：06:58、地平線の日の出 06:55・ブルーアワー 06:23〜06:34）
    private val lat = 35.7836; private val lon = 137.8122

    @Before fun ja() { L.force = false }

    @Test fun englishLabels() {
        L.force = true
        val e = Event(Body.SUN, FujiCalc.jst0(2026, 12, 23).toLong() + (6 * 60 + 58) * 60_000L, true, 0.0)
        val rows = Plan.of(e, lat, lon)
        assertTrue(rows.any { it.label == "Blue hour" })
        assertTrue(rows.any { it.main && it.label == "Diamond Fuji at sunrise" })
        L.force = false
    }

    @Test fun sunriseTimes() {
        val t = FujiCalc.jst0(2026, 12, 23).toLong() + (6 * 60 + 58) * 60_000L
        val rise = Plan.sunCross(t, lat, lon, -0.27, true)
        assertNotNull(rise)
        val m = (rise!! - FujiCalc.jst0(2026, 12, 23).toLong()) / 60_000.0
        assertEquals(6 * 60 + 55.0, m, 3.0)
    }

    @Test fun rowsSorted() {
        val t = FujiCalc.jst0(2026, 12, 23).toLong() + (6 * 60 + 58) * 60_000L
        val rows = Plan.of(Event(Body.SUN, t, true, 0.0), lat, lon)
        assertTrue(rows.size >= 5)
        assertEquals(rows.sortedBy { it.start }, rows)
        assertTrue(rows.any { it.main && it.start == t })
        assertTrue(rows.any { it.label == "ブルーアワー" && it.end != null })
    }
}
