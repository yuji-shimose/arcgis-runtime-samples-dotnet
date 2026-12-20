package jp.diamondfuji.watch.calc

import org.json.JSONArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.BeforeClass
import org.junit.Test
import java.io.File
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.util.zip.InflaterInputStream
import kotlin.math.abs

/**
 * Web 版（diamond.js）と同じ結果になるかを確かめる。
 * 期待値の js_reference.csv は、diamond.js で計算した値（Y：見られる日、S：見通し判定）。
 */
class FujiCalcTest {
    companion object {
        private val DATA = File("../../web-apps/diamond-fuji-map/data")

        @BeforeClass @JvmStatic
        fun loadDem() {
            if (FujiCalc.dem.isNotEmpty()) return
            val meta = JSONArray(File(DATA, "dem.json").readText())
            FujiCalc.dem = (0 until meta.length()).map { i ->
                val g = meta.getJSONObject(i)
                val w = g.getInt("w"); val h = g.getInt("h")
                val px = readRgbPng(File(DATA, g.getString("name") + ".png"), w, h)
                val data = ShortArray(w * h) { (px[it * 3] * 256 + px[it * 3 + 1]).toShort() }
                DemGrid(g.getDouble("lon0"), g.getDouble("lat1"), g.getDouble("step"), w, h, data)
            }
        }

        /** 8ビット RGB の PNG を読む（テスト用の最小限のデコーダ） */
        private fun readRgbPng(f: File, w: Int, h: Int): IntArray {
            val inp = DataInputStream(f.inputStream().buffered()); inp.skipBytes(8)
            val idat = ByteArrayOutputStream()
            while (true) {
                val len = inp.readInt(); val type = String(ByteArray(4).also { inp.readFully(it) })
                val body = ByteArray(len).also { inp.readFully(it) }; inp.readInt()
                if (type == "IHDR") check(body[8].toInt() == 8 && body[9].toInt() == 2) { "8ビット RGB のみ" }
                if (type == "IDAT") idat.write(body)
                if (type == "IEND") break
            }
            val raw = InflaterInputStream(idat.toByteArray().inputStream()).readBytes()
            val stride = w * 3; val out = IntArray(w * h * 3); var prev = IntArray(stride)
            for (y in 0 until h) {
                val ft = raw[y * (stride + 1)].toInt(); val cur = IntArray(stride)
                for (x in 0 until stride) {
                    val v = raw[y * (stride + 1) + 1 + x].toInt() and 255
                    val a = if (x >= 3) cur[x - 3] else 0; val b = prev[x]; val c = if (x >= 3) prev[x - 3] else 0
                    cur[x] = (v + when (ft) {
                        0 -> 0; 1 -> a; 2 -> b; 3 -> (a + b) / 2
                        else -> { val p = a + b - c; val pa = abs(p - a); val pb = abs(p - b); val pc = abs(p - c); if (pa <= pb && pa <= pc) a else if (pb <= pc) b else c }
                    }) and 255
                }
                cur.copyInto(out, y * stride); prev = cur
            }
            return out
        }

        private val rows = FujiCalcTest::class.java.getResource("/js_reference.csv")!!.readText().trim().lines().map { it.split(",") }
    }

    @Test
    fun yearForMatchesWeb() {
        val ys = rows.filter { it[0] == "Y" }
        assertTrue(ys.size > 20)
        val byCase = ys.groupBy { it.subList(1, 6) }
        for ((k, list) in byCase) {
            val got = FujiCalc.yearFor(k[0].toDouble(), k[1].toDouble(), k[2].toDouble(), k[4].toInt(),
                if (k[3] == "sun") Body.SUN else Body.MOON)
            assertEquals("件数 $k", list.size, got.size)
            list.zip(got).forEach { (exp, g) ->
                assertTrue("時刻 $k ${exp[6]} vs ${g.time}", abs(exp[6].toLong() - g.time) < 2000)
                assertEquals("ずれ $k", exp[7].toDouble(), g.diff, 1e-4)
            }
        }
    }

    @Test
    fun sightMatchesWeb() {
        for (r in rows.filter { it[0] == "S" }) {
            val lat = r[1].toDouble(); val lon = r[2].toDouble()
            val h = FujiCalc.groundEye(lat, lon)!!
            assertEquals("標高 $lat,$lon", r[3].toDouble(), h, 1e-3)
            val s = FujiCalc.sight(lat, lon, h)!!
            assertEquals("見通し $lat,$lon", r[4].toBoolean(), s.ok)
            assertEquals("余裕 $lat,$lon", r[5].toDouble(), s.margin, 1e-2)
        }
    }

    @Test
    fun upcomingSkipsInvisibleMoon() {
        val from = FujiCalc.jst0(2026, 12, 20).toLong()
        val moon = FujiCalc.upcoming(35.34431, 138.56131, 665.0, from, Body.MOON)
        assertTrue(moon.all { it.phase!!.illum >= 0.05 && it.sunAlt!! < 0 && it.t >= from })
        val sun = FujiCalc.upcoming(35.34431, 138.56131, 665.0, from, Body.SUN)
        assertTrue(sun.isNotEmpty() && sun.all { it.t >= from })
    }
}
