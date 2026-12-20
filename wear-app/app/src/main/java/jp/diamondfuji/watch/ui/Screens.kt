package jp.diamondfuji.watch.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.runtime.Composable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.material.Card
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.CircularProgressIndicator
import androidx.wear.compose.material.ListHeader
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.PositionIndicator
import androidx.wear.compose.material.Scaffold
import androidx.wear.compose.material.Switch
import androidx.wear.compose.material.Text
import androidx.wear.compose.material.TimeText
import androidx.wear.compose.material.ToggleChip
import androidx.wear.compose.navigation.SwipeDismissableNavHost
import androidx.wear.compose.navigation.composable
import androidx.wear.compose.navigation.rememberSwipeDismissableNavController
import jp.diamondfuji.watch.calc.Body
import jp.diamondfuji.watch.data.Event
import jp.diamondfuji.watch.data.Fmt
import jp.diamondfuji.watch.data.SPOT_GROUPS

val SUN = Color(0xFFF08C00)
val MOON = Color(0xFF74C0FC)
val WARN = Color(0xFFFF8787)

@Composable
fun FujiApp(a: AppModel) {
    MaterialTheme {
        val nav = rememberSwipeDismissableNavController()
        SwipeDismissableNavHost(navController = nav, startDestination = "home") {
            composable("home") { Home(a) { nav.navigate(it) } }
            composable("list") { EventList(a) }
            composable("spots") { Spots(a) { nav.popBackStack() } }
            composable("map") { MapScreen(a) }
        }
    }
}

/** 画面に縦に並べる部品の一覧 */
class PageScope {
    val items = ArrayList<@Composable () -> Unit>()
    fun item(c: @Composable () -> Unit) { items.add(c) }
    fun items(n: Int, c: @Composable (Int) -> Unit) { repeat(n) { i -> items.add { c(i) } } }
}

/** true なら、スクロールする一覧をふつうの縦並びで描く（プレビューと画面の画像テスト用） */
val LocalPlainList = staticCompositionLocalOf { false }

@Composable
private fun Page(build: PageScope.() -> Unit) {
    val p = PageScope().apply(build)
    if (LocalInspectionMode.current || LocalPlainList.current) {
        // プレビューや画面の画像テストでは、ふつうの縦並びで描く（ScalingLazyColumn は最初のコマで中身を描かないため）
        Column(
            Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(start = 10.dp, end = 10.dp, top = 30.dp),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp),
        ) { p.items.forEach { it() } }
        return
    }
    val state = rememberScalingLazyListState()
    Scaffold(timeText = { TimeText() }, positionIndicator = { PositionIndicator(state) }) {
        ScalingLazyColumn(
            modifier = Modifier.fillMaxWidth(), state = state,
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) { p.items.forEach { c -> item { c() } } }
    }
}

@Composable
internal fun Home(a: AppModel, go: (String) -> Unit) {
    val r = a.result
    val spot = a.spot
    Page {
        item {
            Chip(
                onClick = { go("spots") },
                label = { Text(spot.name, maxLines = 1) },
                secondaryLabel = { Text(r?.let { "富士山まで ${"%.0f".format(it.distKm)} km" } ?: "場所を変える", maxLines = 1) },
                colors = ChipDefaults.secondaryChipColors(),
                modifier = Modifier.fillMaxWidth(),
            )
        }
        if (r == null || a.busy) item { Busy(a.message ?: "計算しています…") }
        else {
            if (r.sightOk == false) item {
                Text("手前の地形で山頂が隠れます。日時は計算上の参考です。", color = WARN, fontSize = 12.sp,
                    textAlign = TextAlign.Center, modifier = Modifier.padding(horizontal = 8.dp))
            }
            for (b in Body.entries) item {
                val e = r.next(body = b)
                NextCard(b, e) { go("list") }
            }
        }
        a.message?.takeIf { !a.busy }?.let { m -> item { Text(m, color = WARN, fontSize = 12.sp, textAlign = TextAlign.Center) } }
        item { Chip(onClick = { go("list") }, label = { Text("1年間の予定") }, modifier = Modifier.fillMaxWidth(), colors = ChipDefaults.secondaryChipColors()) }
        item { Chip(onClick = { go("map") }, label = { Text("地図") }, modifier = Modifier.fillMaxWidth(), colors = ChipDefaults.secondaryChipColors()) }
        item {
            ToggleChip(
                checked = a.notifyOn, onCheckedChange = { a.setNotify(it) },
                label = { Text("通知") }, secondaryLabel = { Text("前日19時と30分前", fontSize = 11.sp) },
                toggleControl = { Switch(checked = a.notifyOn) },
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@Composable
private fun Busy(text: String) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(8.dp)) {
        CircularProgressIndicator(modifier = Modifier.size(28.dp))
        Text(text, fontSize = 12.sp, textAlign = TextAlign.Center)
    }
}

@Composable
private fun NextCard(b: Body, e: Event?, onClick: () -> Unit) {
    val c = if (b == Body.SUN) SUN else MOON
    Card(onClick = onClick, modifier = Modifier.fillMaxWidth()) {
        Text("次の${Fmt.name(b)}", color = c, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        if (e == null) {
            Text("1年以内にありません", fontSize = 14.sp)
        } else {
            Row(verticalAlignment = Alignment.Bottom) {
                Text(Fmt.date(e.t), fontSize = 18.sp, fontWeight = FontWeight.Bold)
                Text(" ${Fmt.hm(e.t)}", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = c)
            }
            Text("${Fmt.days(e.t)}・${Fmt.how(e)}", fontSize = 12.sp)
            Fmt.moon(e)?.let { Text(it, fontSize = 11.sp, color = Color.LightGray) }
        }
    }
}

@Composable
internal fun EventList(a: AppModel) {
    val r = a.result
    Page {
        item { ListHeader { Text("1年間の予定") } }
        if (r == null) { item { Busy("計算しています…") }; return@Page }
        val now = System.currentTimeMillis()
        val list = r.events.filter { it.t >= now - 5 * 60_000 }
        if (list.isEmpty()) item { Text("見られる日がありません", textAlign = TextAlign.Center) }
        items(list.size) { i ->
            val e = list[i]; val c = if (e.body == Body.SUN) SUN else MOON
            Card(onClick = {}, enabled = false, modifier = Modifier.fillMaxWidth()) {
                Text("${Fmt.short(e.body)}・${Fmt.how(e)}", color = c, fontSize = 11.sp)
                Text("${Fmt.date(e.t)} ${Fmt.hm(e.t)}", fontSize = 15.sp, fontWeight = FontWeight.Bold)
                Text(Fmt.days(e.t, now) + (Fmt.moon(e)?.let { "・$it" } ?: ""), fontSize = 11.sp, color = Color.LightGray)
            }
        }
    }
}

@Composable
internal fun Spots(a: AppModel, back: () -> Unit) {
    Page {
        item { ListHeader { Text("場所を選ぶ") } }
        item {
            Chip(
                onClick = { a.requestCurrentLocation(); back() },
                label = { Text("現在地") }, secondaryLabel = { Text("GPS で調べる") },
                modifier = Modifier.fillMaxWidth(),
            )
        }
        for (g in SPOT_GROUPS) {
            item { ListHeader { Text(g.name, fontSize = 12.sp, textAlign = TextAlign.Center) } }
            for (s in g.spots) item {
                Chip(
                    onClick = { a.choose(s); back() },
                    label = { Text(s.name, maxLines = 2) },
                    secondaryLabel = { Text("標高 ${"%,d".format(s.h.toInt())} m") },
                    colors = ChipDefaults.secondaryChipColors(),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }
    }
}
