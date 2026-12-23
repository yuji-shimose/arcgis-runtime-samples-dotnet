package jp.diamondfuji.watch.ui

import jp.diamondfuji.watch.data.L
import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.material.ListHeader
import androidx.wear.compose.material.Text
import jp.diamondfuji.watch.calc.Body
import jp.diamondfuji.watch.data.Fmt
import jp.diamondfuji.watch.data.Plan
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin

private val DIR16E = arrayOf("N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW")
private val DIR16 = arrayOf("北", "北北東", "北東", "東北東", "東", "東南東", "南東", "南南東", "南", "南南西", "南西", "西南西", "西", "西北西", "北西", "北北西")

/** 時計の向き（12時の方向が北から何度か）。センサーがなければ null */
@Composable
fun rememberHeading(): Float? {
    if (LocalInspectionMode.current || LocalPlainList.current) return null
    val ctx = LocalContext.current
    var heading by remember { mutableStateOf<Float?>(null) }
    DisposableEffect(Unit) {
        val sm = ctx.getSystemService(Context.SENSOR_SERVICE) as SensorManager
        val sensor = sm.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR) ?: sm.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR)
        val rm = FloatArray(9); val o = FloatArray(3)
        val l = object : SensorEventListener {
            override fun onSensorChanged(e: SensorEvent) {
                SensorManager.getRotationMatrixFromVector(rm, e.values); SensorManager.getOrientation(rm, o)
                val h = ((Math.toDegrees(o[0].toDouble()) + 360) % 360).toFloat()
                // 急に揺れないよう、少しずつ近づける
                heading = heading?.let { p -> val d = ((h - p + 540) % 360) - 180; (p + d * 0.25f + 360) % 360 } ?: h
            }
            override fun onAccuracyChanged(s: Sensor?, a: Int) {}
        }
        if (sensor != null) sm.registerListener(l, sensor, SensorManager.SENSOR_DELAY_UI)
        onDispose { sm.unregisterListener(l) }
    }
    return heading
}

/** 方角ガイドと、次に見られる日の時間割 */
@Composable
internal fun GuideScreen(a: AppModel, heading: Float? = rememberHeading()) {
    val r = a.result
    val spot = a.spot
    Page {
        item { Text(L.t("富士山頂の方角", "Direction to the summit"), fontSize = 12.sp, color = Color.LightGray) }
        if (r == null) { item { Text(L.t("計算しています…", "Calculating…")) }; return@Page }
        val az = r.az
        item {
            val dn = if (L.en) "${DIR16E[((az / 22.5).roundToInt()) % 16]} (${az.roundToInt()}°)" else "${DIR16[((az / 22.5).roundToInt()) % 16]}（${az.roundToInt()}°）"
            if (heading == null) Text(dn, fontSize = 16.sp, fontWeight = FontWeight.Bold)
            else {
                val d = ((az - heading + 540) % 360) - 180
                Text(if (abs(d) < 5) L.t("正面が富士山頂", "Summit straight ahead") else if (L.en) "Turn ${if (d > 0) "right" else "left"} ${abs(d).roundToInt()}°" else "${if (d > 0) "右" else "左"}へ ${abs(d).roundToInt()}°",
                    fontSize = 18.sp, fontWeight = FontWeight.Bold, color = if (abs(d) < 5) Color(0xFF69DB7C) else Color.White)
            }
        }
        item { Compass(az, heading, if (r.next()?.body == Body.MOON) MOON else SUN) }
        item { Text(L.t("${L.spot(spot.name)}から ${"%.0f".format(r.distKm)} km", "${"%.0f".format(r.distKm)} km from ${L.spot(spot.name)}"), fontSize = 11.sp, color = Color.LightGray, textAlign = TextAlign.Center) }
        val e = r.next()
        if (e != null) {
            item { ListHeader { Text(L.t("${Fmt.date(e.t)}の時間割", "Timeline, ${Fmt.date(e.t)}"), fontSize = 13.sp) } }
            for (p in Plan.of(e, spot.lat, spot.lon)) item {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    val c = if (p.main) (if (e.body == Body.SUN) SUN else MOON) else Color.White
                    Text(Fmt.hm(p.start) + (p.end?.let { "〜" + Fmt.hm(it) } ?: ""), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = c, modifier = Modifier.width(86.dp))
                    Text(p.label, fontSize = 12.sp, color = c)
                }
            }
        }
        item { Text(L.t("方位は時計のセンサーの目安です", "Heading is from the watch sensor (approx.)"), fontSize = 10.sp, color = Color.Gray, textAlign = TextAlign.Center) }
    }
}

@Composable
private fun Compass(az: Double, heading: Float?, color: Color) {
    val rot = -(heading ?: 0f)
    Canvas(Modifier.size(96.dp)) {
        val r = size.minDimension / 2; val c = Offset(size.width / 2, size.height / 2)
        drawCircle(Color(0xFF495057), r - 2, c, style = Stroke(3f))
        fun p(deg: Double, rr: Float) = Offset(c.x + sin(Math.toRadians(deg + rot)).toFloat() * rr, c.y - cos(Math.toRadians(deg + rot)).toFloat() * rr)
        for (k in 0 until 360 step 30) drawLine(if (k == 0) Color(0xFFFF6B6B) else Color.Gray, p(k.toDouble(), r - 12), p(k.toDouble(), r - 3), if (k % 90 == 0) 4f else 2f)
        drawLine(color, c, p(az, r * 0.72f), 8f)
        drawCircle(color, 10f, p(az, r * 0.72f))
        // 12時の方向（時計の向き）
        drawLine(Color.White, Offset(c.x, 0f), Offset(c.x, 14f), 6f)
        drawCircle(Color.White, 5f, c)
    }
}
