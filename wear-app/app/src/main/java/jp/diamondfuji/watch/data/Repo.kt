package jp.diamondfuji.watch.data

import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.wear.tiles.TileService
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester
import androidx.work.Data
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import jp.diamondfuji.watch.calc.Body
import jp.diamondfuji.watch.calc.DemGrid
import jp.diamondfuji.watch.calc.FujiCalc
import jp.diamondfuji.watch.calc.Hit
import jp.diamondfuji.watch.complication.NextComplicationService
import jp.diamondfuji.watch.tile.NextTileService
import jp.diamondfuji.watch.work.NotifyWorker
import jp.diamondfuji.watch.work.RefreshWorker
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/** 時計に保存する、次に見られる日の一覧（1件） */
data class Event(
    val body: Body, val t: Long, val rise: Boolean, val diff: Double,
    val age: Double? = null, val illum: Double? = null,
)

/** 計算結果のまとめ。タイルや文字盤はこれを読むだけにして、重い計算をしない */
data class Result(
    val spot: Spot, val computedAt: Long, val events: List<Event>,
    val az: Double, val distKm: Double, val sightOk: Boolean?, val sightMarginM: Double?,
) {
    fun next(now: Long = System.currentTimeMillis(), body: Body? = null) =
        events.firstOrNull { it.t >= now - 5 * 60_000 && (body == null || it.body == body) }
}

object Repo {
    private const val PREFS = "fuji"
    const val CURRENT_LOCATION = "現在地"

    fun spot(ctx: Context): Spot {
        val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val name = p.getString("spot_name", null) ?: return SPOT_GROUPS[0].spots[0]
        fun d(k: String) = java.lang.Double.longBitsToDouble(p.getLong(k, 0))
        return Spot(name, d("spot_lat_b"), d("spot_lon_b"), d("spot_h_b"))
    }

    fun setSpot(ctx: Context, s: Spot) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString("spot_name", s.name)
            .putLong("spot_lat_b", java.lang.Double.doubleToRawLongBits(s.lat))
            .putLong("spot_lon_b", java.lang.Double.doubleToRawLongBits(s.lon))
            .putLong("spot_h_b", java.lang.Double.doubleToRawLongBits(s.h))
            .remove("result").apply()
    }

    // ---- お気に入り ----
    fun favorites(ctx: Context): List<Spot> {
        val json = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("favs", null) ?: return emptyList()
        return runCatching {
            val a = JSONArray(json)
            (0 until a.length()).map { i -> a.getJSONObject(i).let { Spot(it.getString("name"), it.getDouble("lat"), it.getDouble("lon"), it.getDouble("h")) } }
        }.getOrDefault(emptyList())
    }

    private fun saveFavorites(ctx: Context, list: List<Spot>) {
        val a = JSONArray()
        list.forEach { s -> a.put(JSONObject().put("name", s.name).put("lat", s.lat).put("lon", s.lon).put("h", s.h)) }
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("favs", a.toString()).apply()
    }

    fun addFavorite(ctx: Context, s: Spot): List<Spot> = (favorites(ctx) + s).also { saveFavorites(ctx, it) }
    fun removeFavorite(ctx: Context, s: Spot): List<Spot> = favorites(ctx).filterNot { it == s }.also { saveFavorites(ctx, it) }

    /** 「35.3443, 138.5613」や「35.3443 138.5613 700」（緯度 経度 標高）を読む。日本の範囲外なら null */
    fun parseCoords(text: String): Triple<Double, Double, Double?>? {
        val n = Regex("-?\\d+(?:\\.\\d+)?").findAll(text.replace('，', ',').replace('．', '.')).map { it.value.toDouble() }.toList()
        if (n.size !in 2..3) return null
        var (a, b) = n[0] to n[1]
        if (a > 90) { val t = a; a = b; b = t }
        if (a < 20 || a > 46 || b < 122 || b > 154) return null
        return Triple(a, b, n.getOrNull(2))
    }

    fun notifyOn(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("notify", true)
    fun setNotifyOn(ctx: Context, on: Boolean) =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("notify", on).apply()

    /** 保存してある計算結果（地点が違えば null） */
    fun cached(ctx: Context): Result? {
        val json = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("result", null) ?: return null
        return runCatching { fromJson(JSONObject(json)) }.getOrNull()?.takeIf { it.spot == spot(ctx) }
    }

    @Synchronized
    fun loadDem(ctx: Context) {
        if (FujiCalc.dem.isNotEmpty()) return
        val meta = JSONArray(ctx.assets.open("dem.json").bufferedReader().use { it.readText() })
        FujiCalc.dem = (0 until meta.length()).map { i ->
            val g = meta.getJSONObject(i)
            val w = g.getInt("w"); val h = g.getInt("h")
            val opts = BitmapFactory.Options().apply { inPremultiplied = false; inPreferredConfig = Bitmap.Config.ARGB_8888 }
            val bmp = ctx.assets.open(g.getString("name") + ".png").use { BitmapFactory.decodeStream(it, null, opts) }!!
            val px = IntArray(w * h); bmp.getPixels(px, 0, w, 0, 0, w, h); bmp.recycle()
            val data = ShortArray(w * h) { ((px[it] shr 16 and 255) * 256 + (px[it] shr 8 and 255)).toShort() }
            DemGrid(g.getDouble("lon0"), g.getDouble("lat1"), g.getDouble("step"), w, h, data)
        }
    }

    /** 計算して保存し、通知・タイル・文字盤を更新する。数秒かかるので、メインスレッドでは呼ばない */
    fun refresh(ctx: Context): Result {
        val s = spot(ctx)
        runCatching { loadDem(ctx) }
        val now = System.currentTimeMillis()
        val from = now - 5 * 60_000
        val hits = Body.entries.flatMap { FujiCalc.upcoming(s.lat, s.lon, s.h, from, it) }.sortedBy { it.t }
        val sm = FujiCalc.toSummit(s.lat, s.lon, s.h)
        val sight = FujiCalc.sight(s.lat, s.lon, s.h)
        val r = Result(s, now, hits.map(::toEvent), sm.az, sm.dist / 1000, sight?.ok, sight?.margin)
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("result", toJson(r).toString()).apply()
        scheduleNotifications(ctx, r)
        runCatching { scheduleFavoriteNotifications(ctx, now) }
        updateSurfaces(ctx)
        return r
    }

    fun updateSurfaces(ctx: Context) {
        runCatching { TileService.getUpdater(ctx).requestUpdate(NextTileService::class.java) }
        runCatching {
            ComplicationDataSourceUpdateRequester.create(ctx, ComponentName(ctx, NextComplicationService::class.java)).requestUpdateAll()
        }
    }

    /** 毎日1回計算し直す（日付が進んだときや、端末の再起動後も続く） */
    fun scheduleDaily(ctx: Context) {
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork(
            "refresh", ExistingPeriodicWorkPolicy.KEEP,
            PeriodicWorkRequestBuilder<RefreshWorker>(12, TimeUnit.HOURS).build(),
        )
    }

    /** 前日の19時と、30分前に知らせる（次の1回分。過ぎたら毎日の再計算で次を入れ直す） */
    fun scheduleNotifications(ctx: Context, r: Result) {
        val wm = WorkManager.getInstance(ctx)
        val now = System.currentTimeMillis()
        val targets = Body.entries.mapNotNull { r.next(now, it) }.filter { it.t > now }
        for (b in Body.entries) for (kind in listOf("eve", "soon")) wm.cancelUniqueWork("notify-$b-$kind")
        if (!notifyOn(ctx)) return
        for (e in targets) {
            val eve = Fmt.eveOf(e.t)
            val soon = e.t - 30 * 60_000
            for ((kind, at) in listOf("eve" to eve, "soon" to soon)) {
                if (at <= now) continue
                val req = OneTimeWorkRequestBuilder<NotifyWorker>()
                    .setInitialDelay(at - now, TimeUnit.MILLISECONDS)
                    .setInputData(Data.Builder().putString("kind", kind).putString("body", e.body.name).putLong("t", e.t).build())
                    .build()
                wm.enqueueUniqueWork("notify-${e.body}-$kind", ExistingWorkPolicy.REPLACE, req)
            }
        }
    }

    /**
     * お気に入りの地点も、見られる日の前日19時に知らせる。
     * 毎日の再計算（12時間ごと）で入れ直すので、3日以内の分だけ予約する
     */
    fun scheduleFavoriteNotifications(ctx: Context, now: Long = System.currentTimeMillis()) {
        val wm = WorkManager.getInstance(ctx)
        wm.cancelAllWorkByTag("fav")
        if (!notifyOn(ctx)) return
        val cur = spot(ctx)
        favorites(ctx).filter { it != cur }.forEachIndexed { i, s ->
            for (b in Body.entries) {
                val h = FujiCalc.upcoming(s.lat, s.lon, s.h, now, b).firstOrNull() ?: continue
                val at = Fmt.eveOf(h.time)
                if (at <= now || at - now > 3 * 86_400_000L) continue
                val req = OneTimeWorkRequestBuilder<NotifyWorker>()
                    .setInitialDelay(at - now, TimeUnit.MILLISECONDS)
                    .addTag("fav")
                    .setInputData(
                        Data.Builder().putString("kind", "fav").putString("body", b.name).putLong("t", h.time)
                            .putString("spot", s.name).putBoolean("rise", h.rise).putInt("id", 100 + i * 2 + b.ordinal).build(),
                    )
                    .build()
                wm.enqueueUniqueWork("notify-fav-$i-$b", ExistingWorkPolicy.REPLACE, req)
            }
        }
    }

    private fun toEvent(h: Hit) = Event(h.body, h.time, h.rise, h.diff, h.phase?.age, h.phase?.illum)

    private fun toJson(r: Result) = JSONObject().apply {
        put("name", r.spot.name); put("lat", r.spot.lat); put("lon", r.spot.lon); put("h", r.spot.h)
        put("at", r.computedAt); put("az", r.az); put("km", r.distKm)
        r.sightOk?.let { put("ok", it) }; r.sightMarginM?.takeIf { it.isFinite() }?.let { put("margin", it) }
        put("ev", JSONArray().apply {
            r.events.forEach { e ->
                put(JSONObject().apply {
                    put("b", e.body.name); put("t", e.t); put("r", e.rise); put("d", e.diff)
                    e.age?.let { put("age", it) }; e.illum?.let { put("il", it) }
                })
            }
        })
    }

    private fun fromJson(o: JSONObject): Result {
        val ev = o.getJSONArray("ev")
        return Result(
            Spot(o.getString("name"), o.getDouble("lat"), o.getDouble("lon"), o.getDouble("h")),
            o.getLong("at"),
            (0 until ev.length()).map { i ->
                val e = ev.getJSONObject(i)
                Event(Body.valueOf(e.getString("b")), e.getLong("t"), e.getBoolean("r"), e.getDouble("d"),
                    e.optDouble("age").takeIf { e.has("age") }, e.optDouble("il").takeIf { e.has("il") })
            },
            o.getDouble("az"), o.getDouble("km"),
            if (o.has("ok")) o.getBoolean("ok") else null,
            if (o.has("margin")) o.getDouble("margin") else null,
        )
    }
}
