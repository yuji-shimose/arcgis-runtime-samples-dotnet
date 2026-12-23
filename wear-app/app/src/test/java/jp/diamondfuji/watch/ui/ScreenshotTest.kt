package jp.diamondfuji.watch.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.ComposeView
import androidx.wear.compose.material.MaterialTheme
import app.cash.paparazzi.DeviceConfig
import app.cash.paparazzi.Paparazzi
import jp.diamondfuji.watch.calc.Body
import jp.diamondfuji.watch.calc.FujiCalc
import jp.diamondfuji.watch.calc.FujiCalcTest
import jp.diamondfuji.watch.data.Event
import jp.diamondfuji.watch.data.L
import jp.diamondfuji.watch.data.Result
import jp.diamondfuji.watch.data.SPOT_GROUPS
import jp.diamondfuji.watch.data.Spot
import org.junit.Rule
import org.junit.Test

/** 丸い画面で各画面を描いて画像にする（./gradlew recordPaparazziDebug） */
class ScreenshotTest {
    @get:Rule
    val paparazzi = Paparazzi(deviceConfig = DeviceConfig.WEAR_OS_SMALL_ROUND, theme = "android:Theme.DeviceDefault")

    private class Fake(override val result: Result?, override val busy: Boolean = false) : AppModel {
        override val message: String? = null
        override val notifyOn = true
        override val spot: Spot = result?.spot ?: SPOT_GROUPS[0].spots[0]
        override fun choose(s: Spot) {}
        override fun setNotify(on: Boolean) {}
        override fun requestCurrentLocation() {}
        override val favorites = listOf(Spot("自宅の屋上", 35.5, 138.9, 811.9), Spot("会社", 35.68, 139.76, 40.0))
        override fun addFavoriteHere() {}
        override fun addFavoriteAt(lat: Double, lon: Double) {}
        override fun addFavoriteByCoords() {}
        override fun removeFavorite(s: Spot) {}
    }

    private fun result(s: Spot): Result {
        FujiCalcTest.loadDem()
        val from = FujiCalc.jst0(2026, 12, 20).toLong()
        val hits = Body.entries.flatMap { FujiCalc.upcoming(s.lat, s.lon, s.h, from, it) }.sortedBy { it.t }
        val sm = FujiCalc.toSummit(s.lat, s.lon, s.h); val si = FujiCalc.sight(s.lat, s.lon, s.h)
        return Result(s, from, hits.map { Event(it.body, it.time, it.rise, it.diff, it.phase?.age, it.phase?.illum) }, sm.az, sm.dist / 1000, si?.ok, si?.margin)
    }

    // スクロールする画面は最初の1コマでは中身を描かないので、少し時間を進めたコマを撮る
    private fun shot(name: String, en: Boolean = false, c: @Composable () -> Unit) {
        L.force = en // 英語の画面は en = true
        paparazzi.snapshot(ComposeView(paparazzi.context).apply { setContent { CompositionLocalProvider(LocalPlainList provides true) { MaterialTheme { c() } } } }, name, 1000L)
    }

    @Test fun home() { val m = Fake(result(SPOT_GROUPS[0].spots[0])); shot("home") { Home(m) {} } }
    @Test fun homeBlocked() { val m = Fake(result(Spot("現在地", 35.9, 138.2, 1290.6))); shot("home_blocked") { Home(m) {} } }
    @Test fun list() { val m = Fake(result(SPOT_GROUPS.first { it.name.startsWith("東京の展望台") }.spots[0])); shot("list") { EventList(m) } }
    @Test fun spots() { shot("spots") { Spots(Fake(null)) {} } }
    @Test fun favAdd() { shot("fav_add") { FavAdd(Fake(null), {}) {} } }
    @Test fun favEdit() { shot("fav_edit") { FavEdit(Fake(null)) } }
    @Test fun pick() { FujiCalcTest.loadDem(); shot("pick") { PickScreen(Fake(result(SPOT_GROUPS[0].spots[0]))) {} } }
    @Test fun map() { val m = Fake(result(SPOT_GROUPS[0].spots[0])); shot("map") { MapScreen(m) } }
    @Test fun guide() { val m = Fake(result(SPOT_GROUPS[0].spots[0])); shot("guide") { GuideScreen(m, heading = 200f) } }
    // 英語表示
    @Test fun homeEn() { val m = Fake(result(SPOT_GROUPS[0].spots[0])); shot("home_en", en = true) { Home(m) {} } }
    @Test fun listEn() { val m = Fake(result(SPOT_GROUPS.first { it.name.startsWith("東京の展望台") }.spots[0])); shot("list_en", en = true) { EventList(m) } }
    @Test fun spotsEn() { shot("spots_en", en = true) { Spots(Fake(null)) {} } }
    @Test fun guideEn() { val m = Fake(result(SPOT_GROUPS[0].spots[0])); shot("guide_en", en = true) { GuideScreen(m, heading = 200f) } }
    @Test fun mapFar() { val m = Fake(result(SPOT_GROUPS.last().spots[0])); shot("map_far") { MapScreen(m) } }
}
