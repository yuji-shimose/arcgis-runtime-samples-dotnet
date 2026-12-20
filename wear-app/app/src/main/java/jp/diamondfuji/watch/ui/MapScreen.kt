package jp.diamondfuji.watch.ui

import android.content.Context
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Box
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

/** 選んだ地点と富士山、その間の視線を描く地図。リューズ（または＋−）で拡大・縮小 */
@Composable
fun MapScreen(a: AppModel) {
    val ctx = LocalContext.current
    val spot = a.spot
    val rings = remember { Land.get(ctx) }
    var zoom by remember { mutableFloatStateOf(1f) }
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { focus.requestFocus() }

    val cLat = (spot.lat + FujiCalc.FUJI_LAT) / 2; val cLon = (spot.lon + FujiCalc.FUJI_LON) / 2
    val kx = cos(Math.toRadians(cLat)).toFloat()
    // 富士山と地点の両方が画面の真ん中 6 割に入る縮尺（度あたりの比率）
    val span = max(max(kotlin.math.abs(spot.lat - FujiCalc.FUJI_LAT), kotlin.math.abs(spot.lon - FujiCalc.FUJI_LON) * kx), 0.05).toFloat()

    Box(
        Modifier.fillMaxSize().background(SEA)
            .onRotaryScrollEvent { zoom = (zoom * 1.002f.pow(-it.verticalScrollPixels)).coerceIn(0.3f, 12f); true }
            .focusRequester(focus).focusable(),
    ) {
        Canvas(Modifier.fillMaxSize()) {
            val s = size.minDimension * 0.6f / (span * 2) * zoom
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
            val f = p(FujiCalc.FUJI_LON, FujiCalc.FUJI_LAT); val o = p(spot.lon, spot.lat)
            val blocked = a.result?.sightOk == false
            drawLine(if (blocked) WARN else SUN, o, f, strokeWidth = 4f)
            val m = Path().apply { moveTo(f.x, f.y - 14); lineTo(f.x - 13, f.y + 9); lineTo(f.x + 13, f.y + 9); close() }
            drawPath(m, Color.White)
            drawCircle(Color(0xFF1C7ED6), 8f, o); drawCircle(Color.White, 8f, o, style = Stroke(width = 3f))
        }
        Column(Modifier.align(Alignment.TopCenter).padding(top = 18.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(spot.name, fontSize = 13.sp, color = Color.White)
            a.result?.let { Text("方位 ${"%.1f".format(it.az)}°・${"%.0f".format(it.distKm)} km", fontSize = 11.sp, color = Color.LightGray, textAlign = TextAlign.Center) }
        }
        Row(Modifier.align(Alignment.BottomCenter).padding(bottom = 14.dp)) {
            Button(onClick = { zoom = (zoom / 1.5f).coerceAtLeast(0.3f) }, modifier = Modifier.size(ButtonDefaults.ExtraSmallButtonSize), colors = ButtonDefaults.secondaryButtonColors()) { Text("−") }
            Box(Modifier.size(12.dp))
            Button(onClick = { zoom = (zoom * 1.5f).coerceAtMost(12f) }, modifier = Modifier.size(ButtonDefaults.ExtraSmallButtonSize), colors = ButtonDefaults.secondaryButtonColors()) { Text("＋") }
        }
    }
}
