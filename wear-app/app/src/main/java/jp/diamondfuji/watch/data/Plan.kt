package jp.diamondfuji.watch.data

import jp.diamondfuji.watch.calc.FujiCalc

/** 当日の時間割の1行。end があれば「start〜end」の時間帯 */
data class PlanRow(val start: Long, val end: Long?, val label: String, val main: Boolean = false)

/** 当日の時間割：太陽の高さから、空が明るくなる・ブルーアワー・日の出（日の入り）・マジックアワーを出す（Web 版と同じ考え方） */
object Plan {
    /** 太陽の高さが alt 度を通る時刻（up=true なら昇るとき）。t の前後5時間で探す */
    fun sunCross(t: Long, lat: Double, lon: Double, alt: Double, up: Boolean): Long? {
        fun f(x: Double) = FujiCalc.sun(x, lat, lon).alt - alt
        val step = 120_000.0
        var a = t - 5 * 3_600_000.0
        while (a < t + 5 * 3_600_000.0) {
            val fa = f(a); val fb = f(a + step)
            if (if (up) fa < 0 && fb >= 0 else fa > 0 && fb <= 0) {
                var lo = a; var hi = a + step
                repeat(12) { val m = (lo + hi) / 2; if (if (up) f(m) < 0 else f(m) > 0) lo = m else hi = m }
                return hi.toLong()
            }
            a += step
        }
        return null
    }

    fun of(e: Event, lat: Double, lon: Double): List<PlanRow> {
        val am = java.time.Instant.ofEpochMilli(e.t).atZone(Fmt.JST).hour < 12
        fun c(a: Double) = sunCross(e.t, lat, lon, a, am)
        fun span(a: Long?, b: Long?, label: String) = if (a != null && b != null) PlanRow(minOf(a, b), maxOf(a, b), label) else null
        val rows = mutableListOf(
            PlanRow(e.t - 45 * 60_000, null, L.t("着く目安（45分前）", "Arrive by (45 min before)")),
            PlanRow(e.t, null, L.t("${Fmt.how(e)}の${Fmt.short(e.body)}", "${Fmt.short(e.body)} at ${Fmt.how(e)}"), main = true),
        )
        if (am) rows += listOfNotNull(
            c(-12.0)?.let { PlanRow(it, null, L.t("空が明るくなり始める", "Sky starts to brighten")) },
            span(c(-6.0), c(-4.0), L.t("ブルーアワー", "Blue hour")),
            c(-0.27)?.let { PlanRow(it, null, L.t("日の出（地平線）", "Sunrise (horizon)")) },
            span(c(-4.0), c(6.0), L.t("マジックアワー", "Golden hour")),
        ) else rows += listOfNotNull(
            span(c(6.0), c(-4.0), L.t("マジックアワー", "Golden hour")),
            c(-0.27)?.let { PlanRow(it, null, L.t("日の入り（地平線）", "Sunset (horizon)")) },
            span(c(-4.0), c(-6.0), L.t("ブルーアワー", "Blue hour")),
            c(-12.0)?.let { PlanRow(it, null, L.t("暗くなる", "Dark")) },
        )
        return rows.sortedBy { it.start }
    }
}
