package jp.diamondfuji.watch.data

import jp.diamondfuji.watch.calc.Body
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.temporal.ChronoUnit

/** 表示用の文字列。時刻はすべて日本時間 */
object Fmt {
    val JST: ZoneId = ZoneId.of("Asia/Tokyo")
    private val WD = arrayOf("月", "火", "水", "木", "金", "土", "日")
    private val WDE = arrayOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")

    /** 区切り（日本語は「・」、英語は「 · 」） */
    val SEP: String get() = L.t("・", " · ")

    private fun z(t: Long): ZonedDateTime = Instant.ofEpochMilli(t).atZone(JST)

    fun name(b: Body) = if (b == Body.SUN) L.t("ダイヤモンド富士", "Diamond Fuji") else L.t("パール富士", "Pearl Fuji")
    fun short(b: Body) = if (b == Body.SUN) L.t("ダイヤ富士", "Diamond Fuji") else L.t("パール富士", "Pearl Fuji")
    fun how(e: Event) = when (e.body) {
        Body.SUN -> if (e.rise) L.t("日の出", "sunrise") else L.t("日の入り", "sunset")
        Body.MOON -> if (e.rise) L.t("月の出", "moonrise") else L.t("月の入り", "moonset")
    }

    /** 12/28（日） */
    fun date(t: Long): String { val d = z(t); return if (L.en) "${WDE[d.dayOfWeek.value - 1]} ${d.monthValue}/${d.dayOfMonth}" else "${d.monthValue}/${d.dayOfMonth}（${WD[d.dayOfWeek.value - 1]}）" }
    /** 12/28 */
    fun md(t: Long): String { val d = z(t); return "${d.monthValue}/${d.dayOfMonth}" }
    /** 7:05 */
    fun hm(t: Long): String { val d = z(t); return "${d.hour}:${"%02d".format(d.minute)}" }

    /** 今日・明日・あとN日 */
    fun days(t: Long, now: Long = System.currentTimeMillis()): String {
        val n = ChronoUnit.DAYS.between(z(now).toLocalDate(), z(t).toLocalDate())
        return when (n) { 0L -> L.t("今日", "today"); 1L -> L.t("明日", "tomorrow"); else -> L.t("あと${n}日", "in $n days") }
    }

    fun moon(e: Event): String? =
        if (e.age == null || e.illum == null) null else L.t("月齢 ${"%.1f".format(e.age)}・輝面 ${Math.round(e.illum * 100)}%", "moon age ${"%.1f".format(e.age)} · ${Math.round(e.illum * 100)}% lit")

    /** 前日の19時（日本時間） */
    fun eveOf(t: Long): Long =
        LocalDate.from(z(t)).minusDays(1).atTime(19, 0).atZone(JST).toInstant().toEpochMilli()
}
