package jp.diamondfuji.watch.ui

import jp.diamondfuji.watch.data.L
import android.content.Context
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.wear.compose.material.CompactChip
import jp.diamondfuji.watch.data.Repo
import jp.diamondfuji.watch.data.Spot
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlin.math.abs
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.material.Button
import androidx.wear.compose.material.ButtonDefaults
import androidx.wear.compose.material.Text
import jp.diamondfuji.watch.calc.FujiCalc
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.pow

/** 県境・海岸線（lon, lat の組を並べた配列の一覧） */
private object Land {
    @Volatile private var rings: List<FloatArray>? = null

    fun get(ctx: Context): List<FloatArray> = rings ?: synchronized(this) {
        rings ?: runCatching {
            val o = JSONObject(ctx.assets.open("land.geojson").bufferedReader().use { it.readText() })
            val out = ArrayList<FloatArray>()
            fun ring(a: JSONArray) {
                out.add(FloatArray(a.length() * 2) { i -> a.getJSONArray(i / 2).getDouble(i % 2).toFloat() })
            }
            val fs = o.getJSONArray("features")
            for (i in 0 until fs.length()) {
                val g = fs.getJSONObject(i).getJSONObject("geometry"); val c = g.getJSONArray("coordinates")
                when (g.getString("type")) {
                    "Polygon" -> for (k in 0 until c.length()) ring(c.getJSONArray(k))
                    "MultiPolygon" -> for (p in 0 until c.length()) { val pp = c.getJSONArray(p); for (k in 0 until pp.length()) ring(pp.getJSONArray(k)) }
                }
            }
            out as List<FloatArray>
        }.getOrDefault(emptyList()).also { rings = it }
    }
}

private val SEA = Color(0xFF0B1E33)
private val LAND = Color(0xFF2B3A2F)
private val BORDER = Color(0xFF5C6F60)

/** 地図の背景（海・陸・県境）と富士山、地点、その間の線を描く。kx は経度の縮み（cos 緯度）、s は 1 度あたりの画素数 */
@Composable
private fun MapCanvas(cLat: Double, cLon: Double, s: Float, spot: Spot?, blocked: Boolean) {
    val ctx = LocalContext.current
    val rings = remember { Land.get(ctx) }
    val kx = cos(Math.toRadians(cLat)).toFloat()
    Canvas(Modifier.fillMaxSize().background(SEA)) {
        fun p(lon: Double, lat: Double) = Offset(
            center.x + ((lon - cLon) * kx).toFloat() * s, center.y - (lat - cLat).toFloat() * s,
        )
        for (r in rings) {
            val path = Path()
            for (i in 0 until r.size / 2) {
                val o = p(r[i * 2].toDouble(), r[i * 2 + 1].toDouble())
                if (i == 0) path.moveTo(o.x, o.y) else path.lineTo(o.x, o.y)
            }
            path.close()
            drawPath(path, LAND)
            drawPath(path, BORDER, style = Stroke(width = 1f))
        }
        val f = p(FujiCalc.FUJI_LON, FujiCalc.FUJI_LAT)
        if (spot != null) {
            val o = p(spot.lon, spot.lat)
            drawLine(if (blocked) WARN else SUN, o, f, strokeWidth = 4f)
            drawCircle(Color(0xFF1C7ED6), 8f, o); drawCircle(Color.White, 8f, o, style = Stroke(width = 3f))
        }
        val m = Path().apply { moveTo(f.x, f.y - 14); lineTo(f.x - 13, f.y + 9); lineTo(f.x + 13, f.y + 9); close() }
        drawPath(m, Color.White)
    }
}

@Composable
private fun ZoomButtons(modifier: Modifier, onOut: () -> Unit, onIn: () -> Unit) {
    Row(modifier) {
        Button(onClick = onOut, modifier = Modifier.size(ButtonDefaults.ExtraSmallButtonSize), colors = ButtonDefaults.secondaryButtonColors()) { Text("−") }
        Box(Modifier.size(12.dp))
        Button(onClick = onIn, modifier = Modifier.size(ButtonDefaults.ExtraSmallButtonSize), colors = ButtonDefaults.secondaryButtonColors()) { Text("＋") }
    }
}

/** 選んだ地点と富士山、その間の視線を描く地図。リューズ（または＋−）で拡大・縮小 */
@Composable
fun MapScreen(a: AppModel) {
    val spot = a.spot
    var zoom by remember { mutableFloatStateOf(1f) }
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { runCatching { focus.requestFocus() } }

    val cLat = (spot.lat + FujiCalc.FUJI_LAT) / 2; val cLon = (spot.lon + FujiCalc.FUJI_LON) / 2
    val kx = cos(Math.toRadians(cLat))
    // 富士山と地点の両方が画面の真ん中 6 割に入る縮尺
    val span = max(max(abs(spot.lat - FujiCalc.FUJI_LAT), abs(spot.lon - FujiCalc.FUJI_LON) * kx), 0.05).toFloat()

    BoxWithConstraints(
        Modifier.fillMaxSize()
            .onRotaryScrollEvent { zoom = (zoom * 1.002f.pow(-it.verticalScrollPixels)).coerceIn(0.3f, 12f); true }
            .focusRequester(focus).focusable(),
    ) {
        val px = with(LocalDensity.current) { minOf(maxWidth, maxHeight).toPx() }
        MapCanvas(cLat, cLon, px * 0.6f / (span * 2) * zoom, spot, a.result?.sightOk == false)
        Column(Modifier.align(Alignment.TopCenter).padding(top = 18.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(L.spot(spot.name), fontSize = 13.sp, color = Color.White)
            a.result?.let { Text(L.t("方位 ${"%.1f".format(it.az)}°・${"%.0f".format(it.distKm)} km", "Bearing ${"%.1f".format(it.az)}° · ${"%.0f".format(it.distKm)} km"), fontSize = 11.sp, color = Color.LightGray, textAlign = TextAlign.Center) }
        }
        ZoomButtons(Modifier.align(Alignment.BottomCenter).padding(bottom = 14.dp),
            { zoom = (zoom / 1.5f).coerceAtLeast(0.3f) }, { zoom = (zoom * 1.5f).coerceAtMost(12f) })
    }
}

/**
 * 地図を指で動かして、真ん中の十字の地点を選ぶ。リューズで拡大・縮小。
 * 標高データがあれば、その地点の標高と、山頂が見通せるかを出す。
 */
@Composable
fun PickScreen(a: AppModel, onPicked: () -> Unit) {
    val ctx = LocalContext.current
    var lat by remember { mutableDoubleStateOf(a.spot.lat) }
    var lon by remember { mutableDoubleStateOf(a.spot.lon) }
    var s by remember { mutableFloatStateOf(600f) } // 1 度あたりの画素数（約 190 m / 画素。富士山が見える広さ）
    var demReady by remember { mutableStateOf(FujiCalc.dem.isNotEmpty()) }
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) {
        runCatching { focus.requestFocus() }
        if (!demReady) { withContext(Dispatchers.Default) { runCatching { Repo.loadDem(ctx) } }; demReady = FujiCalc.dem.isNotEmpty() }
    }
    val info = remember(lat, lon, demReady) {
        val h = FujiCalc.groundEye(lat, lon) ?: return@remember null
        val v = FujiCalc.sight(lat, lon, h)
        Triple(h, v?.ok, FujiCalc.toSummit(lat, lon, h).dist / 1000)
    }
    val kx = cos(Math.toRadians(lat)).toFloat()

    Box(
        Modifier.fillMaxSize()
            .onRotaryScrollEvent { s = (s * 1.002f.pow(-it.verticalScrollPixels)).coerceIn(60f, 60000f); true }
            .focusRequester(focus).focusable()
            .pointerInput(Unit) {
                detectDragGestures { change, d ->
                    change.consume()
                    lat = (lat + d.y / s).coerceIn(20.0, 46.0)
                    lon = (lon - d.x / (s * cos(Math.toRadians(lat)).toFloat())).coerceIn(122.0, 154.0)
                }
            },
    ) {
        MapCanvas(lat, lon, s, null, false)
        // 十字
        Canvas(Modifier.fillMaxSize()) {
            val c = center
            drawLine(Color.Black, c.copy(x = c.x - 16), c.copy(x = c.x + 16), strokeWidth = 5f)
            drawLine(Color.Black, c.copy(y = c.y - 16), c.copy(y = c.y + 16), strokeWidth = 5f)
            drawLine(Color.White, c.copy(x = c.x - 14), c.copy(x = c.x + 14), strokeWidth = 2.5f)
            drawLine(Color.White, c.copy(y = c.y - 14), c.copy(y = c.y + 14), strokeWidth = 2.5f)
        }
        Column(
            Modifier.align(Alignment.TopCenter).padding(top = 16.dp).background(Color(0xAA000000), RoundedCornerShape(8.dp)).padding(horizontal = 6.dp, vertical = 2.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text("%.4f, %.4f".format(lat, lon), fontSize = 11.sp, color = Color.White)
            if (info != null) {
                val (h, ok, km) = info
                Text(L.t("標高 ${Math.round(h)} m・${"%.0f".format(km)} km", "Elev. ${Math.round(h)} m · ${"%.0f".format(km)} km"), fontSize = 10.sp, color = Color.LightGray)
                if (ok != null) Text(if (ok) L.t("山頂が見えます", "Summit visible") else L.t("山頂が隠れます", "Summit hidden"), fontSize = 10.sp, color = if (ok) SUN else WARN)
            } else if (demReady) Text(L.t("標高データの範囲外", "Outside elevation data"), fontSize = 10.sp, color = Color.LightGray)
        }
        // 丸い画面の端で切れないよう、−・＋は左右の真ん中に置く
        Button(onClick = { s = (s / 1.5f).coerceAtLeast(60f) }, modifier = Modifier.align(Alignment.CenterStart).padding(start = 6.dp).size(ButtonDefaults.ExtraSmallButtonSize), colors = ButtonDefaults.secondaryButtonColors()) { Text("−") }
        Button(onClick = { s = (s * 1.5f).coerceAtMost(60000f) }, modifier = Modifier.align(Alignment.CenterEnd).padding(end = 6.dp).size(ButtonDefaults.ExtraSmallButtonSize), colors = ButtonDefaults.secondaryButtonColors()) { Text("＋") }
        CompactChip(onClick = { a.addFavoriteAt(lat, lon); onPicked() }, label = { Text(L.t("ここを登録", "Save here")) }, modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 12.dp))
    }
}
