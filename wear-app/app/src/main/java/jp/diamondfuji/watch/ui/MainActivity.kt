package jp.diamondfuji.watch.ui

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.lifecycleScope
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
}

class MainActivity : ComponentActivity(), AppModel {
    override var result by mutableStateOf<Result?>(null)
    override var busy by mutableStateOf(false)
    override var message by mutableStateOf<String?>(null)
    override var notifyOn by mutableStateOf(true)
    override val spot: Spot get() = result?.spot ?: Repo.spot(this)

    private val notifyPerm = registerForActivityResult(ActivityResultContracts.RequestPermission()) { }
    private val locPerm = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { g ->
        if (g.values.any { it }) useCurrentLocation() else message = "位置情報が許可されていません"
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        NotifyWorker.createChannel(this)
        notifyOn = Repo.notifyOn(this)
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
            r.onSuccess { result = it }.onFailure { message = "計算できませんでした" }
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
        if (on && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            notifyPerm.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    override fun requestCurrentLocation() {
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
        if (providers.isEmpty()) { message = "位置情報がオフになっています"; return }
        busy = true
        message = "現在地を調べています…"
        lm.getCurrentLocation(providers.first(), null, Executors.newSingleThreadExecutor()) { loc: Location? ->
            val l = loc ?: providers.firstNotNullOfOrNull { runCatching { lm.getLastKnownLocation(it) }.getOrNull() }
            runOnUiThread {
                busy = false
                if (l == null) { message = "現在地が分かりませんでした"; return@runOnUiThread }
                lifecycleScope.launch {
                    val h = withContext(Dispatchers.Default) {
                        runCatching { Repo.loadDem(this@MainActivity) }
                        FujiCalc.groundEye(l.latitude, l.longitude) ?: if (l.hasAltitude()) l.altitude else 0.0
                    }
                    choose(Spot(Repo.CURRENT_LOCATION, l.latitude, l.longitude, h))
                }
            }
        }
    }
}
