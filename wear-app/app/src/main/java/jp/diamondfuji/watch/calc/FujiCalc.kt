package jp.diamondfuji.watch.calc

import java.time.LocalDate
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.asin
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sign
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.math.tan

// ダイヤモンド富士（太陽）・パール富士（月）の計算。
// web-apps/diamond-fuji-map/diamond.js を Kotlin に移したもの。式と定数は同じ。
//  太陽：天文年鑑の簡易式、月：P. Schlyter の式と主な摂動項（観測地点から見た位置）
//  地球：WGS84 楕円体、大気の屈折（天体：Saemundsson、地上：係数 0.13）

enum class Body { SUN, MOON }

data class Summit(val az: Double, val el: Double, val dist: Double)
data class Pos(val az: Double, val alt: Double)
data class Phase(val age: Double, val illum: Double)

/** 天体が山頂の方位に来た瞬間。t は UNIX ミリ秒、diff は天体の中心と山頂の高度差（度） */
data class Hit(
    val body: Body, val t: Double, val diff: Double, val el: Double, val az: Double, val dist: Double,
    val rise: Boolean, val phase: Phase? = null, val sunAlt: Double? = null,
) {
    val time: Long get() = t.toLong()
}

/** 見通し判定の結果。ok：見える、margin：最も視線に近い地形と視線の高さの差（m）、km：その地点の富士山からの距離 */
data class Sight(val ok: Boolean, val margin: Double, val ang: Double, val km: Double, val z: Double)

/** 標高格子（赤＝上位8ビット、緑＝下位8ビット） */
class DemGrid(val lon0: Double, val lat1: Double, val step: Double, val w: Int, val h: Int, val data: ShortArray)

object FujiCalc {
    private const val D = PI / 180
    private const val R = 6371000.0
    private const val A = 6378137.0
    private const val F = 1 / 298.257223563
    private const val E2 = F * (2 - F)
    private const val K = 0.13
    const val FUJI_LAT = 35.36056
    const val FUJI_LON = 138.72750
    const val FUJI_H = 3776.0
    const val HOUR = 3_600_000.0
    const val DAY = 86_400_000.0
    const val EYE = 1.6

    private fun w180(x: Double) = ((x + 540) % 360 + 360) % 360 - 180
    private fun rev(x: Double) = ((x % 360) + 360) % 360

    private fun ecef(lat: Double, lon: Double, h: Double): DoubleArray {
        val p = lat * D; val l = lon * D; val n = A / sqrt(1 - E2 * sin(p) * sin(p))
        return doubleArrayOf((n + h) * cos(p) * cos(l), (n + h) * cos(p) * sin(l), (n * (1 - E2) + h) * sin(p))
    }

    private class Enu(val az: Double, val el: Double, val dist: Double)

    private fun enu(lat: Double, lon: Double, v: DoubleArray): Enu {
        val p = lat * D; val l = lon * D
        val sp = sin(p); val cp = cos(p); val sl = sin(l); val cl = cos(l)
        val e = -sl * v[0] + cl * v[1]
        val n = -sp * cl * v[0] - sp * sl * v[1] + cp * v[2]
        val u = cp * cl * v[0] + cp * sl * v[1] + sp * v[2]
        val hz = hypot(e, n)
        return Enu(rev(atan2(e, n) / D), atan2(u, hz) / D, hypot(hz, u))
    }

    private val S = ecef(FUJI_LAT, FUJI_LON, FUJI_H)

    /** 観測地点から見た山頂の方位・見かけの仰角（度）・距離（m） */
    fun toSummit(lat: Double, lon: Double, h: Double): Summit {
        val p = ecef(lat, lon, h)
        val r = enu(lat, lon, doubleArrayOf(S[0] - p[0], S[1] - p[1], S[2] - p[2]))
        return Summit(r.az, r.el + (K * r.dist / (2 * R)) / D, r.dist)
    }

    private fun jdn(t: Double) = t / DAY + 2440587.5 - 2451545.0
    private fun gmst(n: Double) = rev(280.46061837 + 360.98564736629 * n)
    private fun refr(alt: Double): Double {
        val h = max(alt, -1.5)
        return 1.02 / tan((h + 10.3 / (h + 5.11)) * D) / 60
    }

    private class SunEq(val lon: Double, val ra: Double, val dec: Double)

    private fun sunEq(n: Double): SunEq {
        val l = 280.460 + 0.9856474 * n; val g = (357.528 + 0.9856003 * n) * D
        val lamD = l + 1.915 * sin(g) + 0.020 * sin(2 * g); val lam = lamD * D
        val eps = (23.439 - 0.0000004 * n) * D
        return SunEq(rev(lamD), atan2(cos(eps) * sin(lam), cos(lam)), asin(sin(eps) * sin(lam)))
    }

    fun sun(t: Double, lat: Double, lon: Double): Pos {
        val n = jdn(t); val s = sunEq(n); val hh = (gmst(n) + lon) * D - s.ra; val p = lat * D
        val alt = asin(sin(p) * sin(s.dec) + cos(p) * cos(s.dec) * cos(hh)) / D
        val az = atan2(-cos(s.dec) * sin(hh), sin(s.dec) * cos(p) - cos(s.dec) * sin(p) * cos(hh)) / D
        return Pos(rev(az), alt + refr(alt))
    }

    private class MoonEcl(val lon: Double, val lat: Double, val r: Double)

    private fun moonEcl(n: Double): MoonEcl {
        val d = n + 1.5
        val nn = 125.1228 - 0.0529538083 * d; val i = 5.1454 * D; val w = 318.0634 + 0.1643573223 * d
        val a = 60.2666; val e = 0.054900; val m = rev(115.3654 + 13.0649929509 * d)
        var ee = m * D + e * sin(m * D) * (1 + e * cos(m * D))
        repeat(5) { ee -= (ee - e * sin(ee) - m * D) / (1 - e * cos(ee)) }
        val xv = a * (cos(ee) - e); val yv = a * sqrt(1 - e * e) * sin(ee)
        val v = atan2(yv, xv); val r0 = hypot(xv, yv); val vw = v + w * D; val nr = nn * D
        val xh = r0 * (cos(nr) * cos(vw) - sin(nr) * sin(vw) * cos(i))
        val yh = r0 * (sin(nr) * cos(vw) + cos(nr) * sin(vw) * cos(i))
        val zh = r0 * sin(vw) * sin(i)
        var lon = atan2(yh, xh) / D; var lat = atan2(zh, hypot(xh, yh)) / D; var r = r0
        val ms = (356.0470 + 0.9856002585 * d) * D; val ls = ms + (282.9404 + 4.70935e-5 * d) * D
        val mm = m * D; val lm = (nn + w + m) * D; val dm = lm - ls; val fm = lm - nr
        lon += -1.274 * sin(mm - 2 * dm) + 0.658 * sin(2 * dm) - 0.186 * sin(ms) - 0.059 * sin(2 * mm - 2 * dm) -
            0.057 * sin(mm - 2 * dm + ms) + 0.053 * sin(mm + 2 * dm) + 0.046 * sin(2 * dm - ms) + 0.041 * sin(mm - ms) -
            0.035 * sin(dm) - 0.031 * sin(mm + ms) - 0.015 * sin(2 * fm - 2 * dm) + 0.011 * sin(mm - 4 * dm)
        lat += -0.173 * sin(fm - 2 * dm) - 0.055 * sin(mm - fm - 2 * dm) - 0.046 * sin(mm + fm - 2 * dm) +
            0.033 * sin(fm + 2 * dm) + 0.017 * sin(2 * mm + fm)
        r += -0.58 * cos(mm - 2 * dm) - 0.46 * cos(2 * dm)
        return MoonEcl(rev(lon), lat, r)
    }

    private fun moonEcef(n: Double): DoubleArray {
        val m = moonEcl(n); val eps = (23.4393 - 3.563e-7 * (n + 1.5)) * D
        val l = m.lon * D; val b = m.lat * D; val rr = m.r * A
        val x = rr * cos(b) * cos(l); val y0 = rr * cos(b) * sin(l); val z0 = rr * sin(b)
        val y = y0 * cos(eps) - z0 * sin(eps); val z = y0 * sin(eps) + z0 * cos(eps)
        val th = gmst(n) * D
        return doubleArrayOf(x * cos(th) + y * sin(th), -x * sin(th) + y * cos(th), z)
    }

    fun moon(t: Double, lat: Double, lon: Double, h: Double = 0.0): Pos {
        val m = moonEcef(jdn(t)); val p = ecef(lat, lon, h)
        val r = enu(lat, lon, doubleArrayOf(m[0] - p[0], m[1] - p[1], m[2] - p[2]))
        return Pos(r.az, r.el + refr(r.el))
    }

    fun moonPhase(t: Double): Phase {
        val n = jdn(t); val m = moonEcl(n); val s = sunEq(n); val el = rev(m.lon - s.lon)
        val cosE = cos(m.lat * D) * cos(el * D)
        return Phase(el / 360 * 29.530589, (1 - cosE) / 2)
    }

    private fun pos(body: Body, t: Double, lat: Double, lon: Double, h: Double) =
        if (body == Body.SUN) sun(t, lat, lon) else moon(t, lat, lon, h)

    /** 日本時間の y年m月d日 0時の UNIX ミリ秒 */
    fun jst0(y: Int, m: Int, d: Int): Double =
        LocalDate.of(y, m, d).toEpochDay() * DAY - 9 * HOUR

    private class Ev(val t: Double, val rise: Boolean, val a: Double, val b: Double)

    private val evCache = ConcurrentHashMap<String, List<Ev>>()

    // 富士山頂から見て、その日（日本時間）に天体が昇る・沈む時刻（高度2°を横切る時刻）
    private fun events(day0: Double, body: Body): List<Ev> {
        val key = "$body$day0"
        evCache[key]?.let { return it }
        val f = { t: Double -> pos(body, t, FUJI_LAT, FUJI_LON, 0.0).alt - 2 }
        val out = ArrayList<Ev>(2); val st = 10 * 60000.0
        var a = day0; var fa = f(a); var b = day0 + st
        while (b <= day0 + DAY) {
            val fb = f(b)
            if (fa * fb < 0) {
                var x = a; var y = b; var fx = fa
                repeat(14) {
                    val m = (x + y) / 2; val fm = f(m)
                    if (fx * fm <= 0) y = m else { x = m; fx = fm }
                }
                val t = (x + y) / 2; val rise = fb > fa
                out.add(Ev(t, rise, t - (if (rise) 1.5 else 3.5) * HOUR, t + (if (rise) 3.5 else 1.5) * HOUR))
            }
            a = b; fa = fb; b += st
        }
        if (evCache.size > 3000) evCache.clear()
        evCache[key] = out
        return out
    }

    private fun checkIn(ev: Ev, lat: Double, lon: Double, h: Double, body: Body, s: Summit): Hit? {
        val f = { t: Double -> w180(pos(body, t, lat, lon, h).az - s.az) }
        var a = ev.a; var b = ev.b
        if (f(a) > 0 || f(b) < 0) return null
        repeat(26) {
            val m = (a + b) / 2
            if (f(m) < 0) a = m else b = m
        }
        val t = (a + b) / 2; val alt = pos(body, t, lat, lon, h).alt
        return Hit(body, t, alt - s.el, s.el, s.az, s.dist, ev.rise)
    }

    /** 地点の1年間の候補（グループごとに、中心が山頂に最も近い日） */
    fun yearFor(lat: Double, lon: Double, h: Double, year: Int, body: Body, maxMoon: Double = 1.0): List<Hit> {
        val s = toSummit(lat, lon, h); val rise = s.az < 180; val all = ArrayList<Hit>()
        var d = LocalDate.of(year, 1, 1)
        while (d.year == year) {
            for (ev in events(jst0(d.year, d.monthValue, d.dayOfMonth), body)) {
                if (ev.rise != rise) continue
                checkIn(ev, lat, lon, h, body, s)?.let { all.add(it) }
            }
            d = d.plusDays(1)
        }
        val keep = sortedSetOf<Int>(); val tol = if (body == Body.SUN) 0.27 else maxMoon
        all.forEachIndexed { i, r ->
            if (abs(r.diff) <= tol) keep.add(i)
            val n = all.getOrNull(i + 1)
            if (body == Body.SUN && n != null && n.t - r.t < 1.5 * DAY && sign(n.diff) != sign(r.diff) && abs(n.diff - r.diff) < 3)
                keep.add(if (abs(r.diff) < abs(n.diff)) i else i + 1)
        }
        val groups = ArrayList<MutableList<Hit>>(); var last = Double.NEGATIVE_INFINITY
        for (i in keep) {
            val r = all[i]
            if (groups.isNotEmpty() && r.t - last <= 1.5 * DAY) groups.last().add(r) else groups.add(mutableListOf(r))
            last = r.t
        }
        return groups.map { g ->
            val best = g.reduce { a, b -> if (abs(a.diff) <= abs(b.diff)) a else b }
            if (body == Body.MOON) best.copy(phase = moonPhase(best.t), sunAlt = sun(best.t, lat, lon).alt) else best
        }
    }

    /**
     * from（UNIX ミリ秒）以降、約1年間に見られる日。月は新月に近い回と昼間の回を除く。
     */
    fun upcoming(lat: Double, lon: Double, h: Double, from: Long, body: Body): List<Hit> {
        val y0 = LocalDate.ofEpochDay(Math.floorDiv(from + 9 * 3_600_000L, 86_400_000L)).year
        return listOf(y0, y0 + 1).flatMap { yearFor(lat, lon, h, it, body) }
            .filter { it.t >= from && it.t < from + 366 * DAY }
            .filter { body == Body.SUN || (it.phase!!.illum >= 0.05 && it.sunAlt!! < 0) }
    }

    // ---- 標高データと見通し判定 ----
    @Volatile var dem: List<DemGrid> = emptyList()

    fun demAt(lat: Double, lon: Double): Double? {
        for (g in dem) {
            val x = (lon - g.lon0) / g.step; val y = (g.lat1 - lat) / g.step
            if (x < 0 || y < 0 || x > g.w - 1 || y > g.h - 1) continue
            val x0 = floor(x).toInt(); val y0 = floor(y).toInt()
            val x1 = min(x0 + 1, g.w - 1); val y1 = min(y0 + 1, g.h - 1)
            val fx = x - x0; val fy = y - y0
            fun v(i: Int) = (g.data[i].toInt() and 0xFFFF).toDouble()
            return v(y0 * g.w + x0) * (1 - fx) * (1 - fy) + v(y0 * g.w + x1) * fx * (1 - fy) +
                v(y1 * g.w + x0) * (1 - fx) * fy + v(y1 * g.w + x1) * fx * fy
        }
        return null
    }

    /** 地表の標高＋目の高さ（標高データの範囲外なら null） */
    fun groundEye(lat: Double, lon: Double): Double? = demAt(lat, lon)?.let { it + EYE }

    /** 観測地点から山頂までの見通し。標高データがなければ null */
    fun sight(lat: Double, lon: Double, h: Double): Sight? {
        if (dem.isEmpty()) return null
        val d = toSummit(lat, lon, h).dist; val re = R / (1 - K); val step = max(100.0, d / 900)
        var best: Sight? = null
        var x = 500.0
        while (x < d - 10000) {
            val f = x / d; val la = lat + (FUJI_LAT - lat) * f; val lo = lon + (FUJI_LON - lon) * f
            val z = demAt(la, lo)
            if (z != null) {
                val m = h + (FUJI_H - h) * f - (z + x * (d - x) / (2 * re))
                val ang = atan2(m, x) / D
                if (best == null || ang < best.ang) best = Sight(m > 0, m, ang, (d - x) / 1000, z)
            }
            x += step
        }
        return best ?: Sight(true, Double.POSITIVE_INFINITY, Double.POSITIVE_INFINITY, 0.0, 0.0)
    }
}
