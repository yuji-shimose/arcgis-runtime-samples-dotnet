package jp.diamondfuji.watch.ui

import jp.diamondfuji.watch.data.L
import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.os.Build
import android.app.RemoteInput
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.lifecycleScope
import androidx.wear.input.RemoteInputIntentHelper
import jp.diamondfuji.watch.calc.FujiCalc
import jp.diamondfuji.watch.data.Repo
import jp.diamondfuji.watch.data.Result
import jp.diamondfuji.watch.data.Spot
import jp.diamondfuji.watch.work.NotifyWorker
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.concurrent.Executors

/** 画面が使う状態と操作（画面のテストでは別の実装を渡す） */
interface AppModel {
    val result: Result?
    val busy: Boolean
    val message: String?
    val notifyOn: Boolean
    val spot: Spot
    fun choose(s: Spot)
    fun setNotify(on: Boolean)
    fun requestCurrentLocation()

    /** お気に入りの地点 */
    val favorites: List<Spot>
    /** 現在地をお気に入りに登録（名前を聞く） */
    fun addFavoriteHere()
    /** 地図で選んだ地点をお気に入りに登録（名前を聞く） */
    fun addFavoriteAt(lat: Double, lon: Double)
    /** 緯度・経度を入力してお気に入りに登録 */
    fun addFavoriteByCoords()
    fun removeFavorite(s: Spot)
}

class MainActivity : ComponentActivity(), AppModel {
    override var result by mutableStateOf<Result?>(null)
    override var busy by mutableStateOf(false)
    override var message by mutableStateOf<String?>(null)
    override var notifyOn by mutableStateOf(true)
    override val spot: Spot get() = result?.spot ?: Repo.spot(this)
    override var favorites by mutableStateOf<List<Spot>>(emptyList())

    // 位置情報の許可を聞いた後に続ける処理
    private var afterLocation: ((Double, Double, Double?) -> Unit)? = null

    // 文字の入力（キーボード・音声）
    private var onText: ((String?) -> Unit)? = null
    private val textInput = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val text = r.data?.let { RemoteInput.getResultsFromIntent(it)?.getCharSequence(TEXT_KEY)?.toString() }
        onText?.invoke(text); onText = null
    }

    private val notifyPerm = registerForActivityResult(ActivityResultContracts.RequestPermission()) { }
    private val locPerm = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { g ->
        if (g.values.any { it }) useCurrentLocation() else { afterLocation = null; message = L.t("位置情報が許可されていません", "Location permission denied") }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        NotifyWorker.createChannel(this)
        notifyOn = Repo.notifyOn(this)
        favorites = Repo.favorites(this)
        result = Repo.cached(this)
        Repo.scheduleDaily(this)
        if (result == null || System.currentTimeMillis() - result!!.computedAt > 6 * 3_600_000L) recompute()
        if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            notifyPerm.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
        setContent { FujiApp(this) }
    }

    fun recompute() {
        if (busy) return
        busy = true
        lifecycleScope.launch {
            val r = withContext(Dispatchers.Default) { runCatching { Repo.refresh(this@MainActivity) } }
            r.onSuccess { result = it }.onFailure { message = L.t("計算できませんでした", "Calculation failed") }
            busy = false
        }
    }

    override fun choose(s: Spot) {
        Repo.setSpot(this, s)
        result = null
        message = null
        recompute()
    }

    override fun setNotify(on: Boolean) {
        notifyOn = on
        Repo.setNotifyOn(this, on)
        result?.let { r -> lifecycleScope.launch(Dispatchers.Default) { Repo.scheduleNotifications(this@MainActivity, r) } }
        lifecycleScope.launch(Dispatchers.Default) { runCatching { Repo.scheduleFavoriteNotifications(this@MainActivity) } }
        if (on && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            notifyPerm.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    override fun requestCurrentLocation() = withLocation { lat, lon, alt ->
        lifecycleScope.launch { choose(Spot(Repo.CURRENT_LOCATION, lat, lon, heightAt(lat, lon, null, alt))) }
    }

    override fun addFavoriteHere() = withLocation { lat, lon, alt -> saveFavorite(lat, lon, null, alt) }

    override fun addFavoriteAt(lat: Double, lon: Double) = saveFavorite(lat, lon, null)

    override fun addFavoriteByCoords() = askText(L.t("緯度, 経度（例：35.3443, 138.5613）", "Lat, lon (e.g. 35.3443, 138.5613)")) { t ->
        if (t == null) return@askText
        val c = Repo.parseCoords(t)
        if (c == null) message = L.t("日本の範囲の緯度・経度を入れてください（例：35.3443, 138.5613）", "Enter a lat, lon in Japan (e.g. 35.3443, 138.5613)")
        else saveFavorite(c.first, c.second, c.third)
    }

    override fun removeFavorite(s: Spot) { favorites = Repo.removeFavorite(this, s) }

    /** 標高：入力された値 → 標高データ＋目の高さ → GPS の高度 → 0 */
    private suspend fun heightAt(lat: Double, lon: Double, given: Double?, gps: Double? = null): Double = withContext(Dispatchers.Default) {
        runCatching { Repo.loadDem(this@MainActivity) }
        given ?: FujiCalc.groundEye(lat, lon) ?: gps ?: 0.0
    }

    private fun saveFavorite(lat: Double, lon: Double, h: Double?, gps: Double? = null) = askText(L.t("お気に入りの名前", "Favorite name")) { name ->
        if (name == null) { message = L.t("登録をやめました", "Cancelled"); return@askText }
        lifecycleScope.launch {
            val s = Spot(name.trim().ifEmpty { L.t("地点 ${favorites.size + 1}", "Place ${favorites.size + 1}") }, lat, lon, heightAt(lat, lon, h, gps))
            favorites = Repo.addFavorite(this@MainActivity, s)
            lifecycleScope.launch(Dispatchers.Default) { runCatching { Repo.scheduleFavoriteNotifications(this@MainActivity) } }
            choose(s)
        }
    }

    private fun askText(label: String, then: (String?) -> Unit) {
        val intent = RemoteInputIntentHelper.createActionRemoteInputIntent()
        RemoteInputIntentHelper.putRemoteInputsExtra(intent, listOf(RemoteInput.Builder(TEXT_KEY).setLabel(label).build()))
        onText = then
        runCatching { textInput.launch(intent) }.onFailure { onText = null; message = L.t("文字を入力できませんでした", "Text input unavailable") }
    }

    private fun withLocation(then: (Double, Double, Double?) -> Unit) {
        afterLocation = then
        val granted = listOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
            .any { checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }
        if (granted) useCurrentLocation()
        else locPerm.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
    }

    @SuppressLint("MissingPermission")
    private fun useCurrentLocation() {
        val lm = getSystemService(LocationManager::class.java)
        val providers = buildList {
            if (Build.VERSION.SDK_INT >= 31) add(LocationManager.FUSED_PROVIDER)
            add(LocationManager.GPS_PROVIDER); add(LocationManager.NETWORK_PROVIDER)
        }.filter { runCatching { lm.isProviderEnabled(it) }.getOrDefault(false) }
        if (providers.isEmpty()) { afterLocation = null; message = L.t("位置情報がオフになっています", "Location is off"); return }
        busy = true
        message = L.t("現在地を調べています…", "Finding your location…")
        lm.getCurrentLocation(providers.first(), null, Executors.newSingleThreadExecutor()) { loc: Location? ->
            val l = loc ?: providers.firstNotNullOfOrNull { runCatching { lm.getLastKnownLocation(it) }.getOrNull() }
            runOnUiThread {
                busy = false
                val then = afterLocation; afterLocation = null
                if (l == null) { message = L.t("現在地が分かりませんでした", "Could not find your location"); return@runOnUiThread }
                message = null
                // GPS の高度は、標高データの範囲外のときだけ使う
                then?.invoke(l.latitude, l.longitude, if (l.hasAltitude()) l.altitude else null)
            }
        }
    }

    companion object { private const val TEXT_KEY = "text" }
}
