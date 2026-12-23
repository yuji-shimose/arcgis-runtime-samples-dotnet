package jp.diamondfuji.watch.ui

import jp.diamondfuji.watch.data.L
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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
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
import jp.diamondfuji.watch.data.Spot

val SUN = Color(0xFFF08C00)
val MOON = Color(0xFF74C0FC)
val WARN = Color(0xFFFF8787)
val FAV = Color(0xFFFFD43B)

@Composable
fun FujiApp(a: AppModel) {
    MaterialTheme {
        val nav = rememberSwipeDismissableNavController()
        SwipeDismissableNavHost(navController = nav, startDestination = "home") {
            composable("home") { Home(a) { nav.navigate(it) } }
            composable("list") { EventList(a) }
            composable("spots") { Spots(a, go = { nav.navigate(it) }) { nav.popBackStack() } }
            composable("favadd") { FavAdd(a, go = { nav.navigate(it) }) { nav.popBackStack("home", false) } }
            composable("pick") { PickScreen(a) { nav.popBackStack("home", false) } }
            composable("favedit") { FavEdit(a) }
            composable("map") { MapScreen(a) }
            composable("guide") { GuideScreen(a) }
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
internal fun Page(build: PageScope.() -> Unit) {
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
                label = { Text(L.spot(spot.name), maxLines = 1) },
                secondaryLabel = { Text(r?.let { L.t("富士山まで ${"%.0f".format(it.distKm)} km", "${"%.0f".format(it.distKm)} km to Mt. Fuji") } ?: L.t("場所を変える", "Change place"), maxLines = 1) },
                colors = ChipDefaults.secondaryChipColors(),
                modifier = Modifier.fillMaxWidth(),
            )
        }
        if (r == null || a.busy) item { Busy(a.message ?: L.t("計算しています…", "Calculating…")) }
        else {
            if (r.sightOk == false) item {
                Text(L.t("手前の地形で山頂が隠れます。日時は計算上の参考です。", "Terrain hides the summit. Times are for reference only."), color = WARN, fontSize = 12.sp,
                    textAlign = TextAlign.Center, modifier = Modifier.padding(horizontal = 8.dp))
            }
            for (b in Body.entries) item {
                val e = r.next(body = b)
                NextCard(b, e) { go("list") }
            }
        }
        a.message?.takeIf { !a.busy }?.let { m -> item { Text(m, color = WARN, fontSize = 12.sp, textAlign = TextAlign.Center) } }
        item { Chip(onClick = { go("list") }, label = { Text(L.t("1年間の予定", "Next 12 months")) }, modifier = Modifier.fillMaxWidth(), colors = ChipDefaults.secondaryChipColors()) }
        item { Chip(onClick = { go("guide") }, label = { Text(L.t("方角と時間割", "Direction & timeline")) }, secondaryLabel = { Text(L.t("時計を向けて富士山頂を探す", "Point the watch to find the summit"), fontSize = 11.sp) }, modifier = Modifier.fillMaxWidth(), colors = ChipDefaults.secondaryChipColors()) }
        item { Chip(onClick = { go("map") }, label = { Text(L.t("地図", "Map")) }, modifier = Modifier.fillMaxWidth(), colors = ChipDefaults.secondaryChipColors()) }
        item {
            ToggleChip(
                checked = a.notifyOn, onCheckedChange = { a.setNotify(it) },
                label = { Text(L.t("通知", "Notifications")) }, secondaryLabel = { Text(L.t("前日19時と30分前・★も前日", "7 pm the day before & 30 min before; ★ the day before"), fontSize = 11.sp) },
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
        Text(L.t("次の${Fmt.name(b)}", "Next ${Fmt.name(b)}"), color = c, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        if (e == null) {
            Text(L.t("1年以内にありません", "None within a year"), fontSize = 14.sp)
        } else {
            Row(verticalAlignment = Alignment.Bottom) {
                Text(Fmt.date(e.t), fontSize = 18.sp, fontWeight = FontWeight.Bold)
                Text(" ${Fmt.hm(e.t)}", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = c)
            }
            Text("${Fmt.days(e.t)}${Fmt.SEP}${Fmt.how(e)}", fontSize = 12.sp)
            Fmt.moon(e)?.let { Text(it, fontSize = 11.sp, color = Color.LightGray) }
        }
    }
}

@Composable
internal fun EventList(a: AppModel) {
    val r = a.result
    Page {
        item { ListHeader { Text(L.t("1年間の予定", "Next 12 months")) } }
        if (r == null) { item { Busy(L.t("計算しています…", "Calculating…")) }; return@Page }
        val now = System.currentTimeMillis()
        val list = r.events.filter { it.t >= now - 5 * 60_000 }
        if (list.isEmpty()) item { Text(L.t("見られる日がありません", "No dates"), textAlign = TextAlign.Center) }
        items(list.size) { i ->
            val e = list[i]; val c = if (e.body == Body.SUN) SUN else MOON
            Card(onClick = {}, enabled = false, modifier = Modifier.fillMaxWidth()) {
                Text("${Fmt.short(e.body)}${Fmt.SEP}${Fmt.how(e)}", color = c, fontSize = 11.sp)
                Text("${Fmt.date(e.t)} ${Fmt.hm(e.t)}", fontSize = 15.sp, fontWeight = FontWeight.Bold)
                Text(Fmt.days(e.t, now) + (Fmt.moon(e)?.let { "${Fmt.SEP}$it" } ?: ""), fontSize = 11.sp, color = Color.LightGray)
            }
        }
    }
}

@Composable
internal fun Spots(a: AppModel, go: (String) -> Unit = {}, back: () -> Unit) {
    Page {
        item { ListHeader { Text(L.t("場所を選ぶ", "Choose a place")) } }
        item { ListHeader { Text(L.t("★ お気に入り", "★ Favorites"), fontSize = 12.sp, color = FAV) } }
        for (f in a.favorites) item {
            Chip(
                onClick = { a.choose(f); back() },
                label = { Text(f.name, maxLines = 2) },
                secondaryLabel = { Text(L.t("標高 ${"%,d".format(f.h.toInt())} m", "Elev. ${"%,d".format(f.h.toInt())} m")) },
                colors = ChipDefaults.secondaryChipColors(),
                modifier = Modifier.fillMaxWidth(),
            )
        }
        item {
            Chip(
                onClick = { go("favadd") }, label = { Text(L.t("＋ お気に入りを追加", "＋ Add favorite")) },
                colors = ChipDefaults.chipColors(backgroundColor = FAV, contentColor = Color.Black),
                modifier = Modifier.fillMaxWidth(),
            )
        }
        if (a.favorites.isNotEmpty()) item {
            Chip(onClick = { go("favedit") }, label = { Text(L.t("お気に入りを削除", "Remove favorites")) }, colors = ChipDefaults.secondaryChipColors(), modifier = Modifier.fillMaxWidth())
        }
        item { ListHeader { Text(L.t("撮影地", "Popular spots"), fontSize = 12.sp) } }
        item {
            Chip(
                onClick = { a.requestCurrentLocation(); back() },
                label = { Text(L.t("現在地", "Your location")) }, secondaryLabel = { Text(L.t("GPS で調べる", "Use GPS")) },
                modifier = Modifier.fillMaxWidth(),
            )
        }
        for (g in SPOT_GROUPS) {
            item { ListHeader { Text(L.group(g.name), fontSize = 12.sp, textAlign = TextAlign.Center) } }
            for (s in g.spots) item {
                Chip(
                    onClick = { a.choose(s); back() },
                    label = { Text(L.spot(s.name), maxLines = 2) },
                    secondaryLabel = { Text(L.t("標高 ${"%,d".format(s.h.toInt())} m", "Elev. ${"%,d".format(s.h.toInt())} m")) },
                    colors = ChipDefaults.secondaryChipColors(),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }
    }
}

/** お気に入りの追加：現在地・地図・緯度経度 */
@Composable
internal fun FavAdd(a: AppModel, go: (String) -> Unit, done: () -> Unit) {
    Page {
        item { ListHeader { Text(L.t("お気に入りを追加", "Add favorite")) } }
        item {
            Chip(onClick = { a.addFavoriteHere(); done() }, label = { Text(L.t("現在地", "Your location")) },
                secondaryLabel = { Text(L.t("GPS で調べて登録", "Save from GPS")) }, modifier = Modifier.fillMaxWidth())
        }
        item {
            Chip(onClick = { go("pick") }, label = { Text(L.t("地図で選ぶ", "Pick on the map")) },
                secondaryLabel = { Text(L.t("十字の位置を登録", "Save the crosshair point")) }, colors = ChipDefaults.secondaryChipColors(), modifier = Modifier.fillMaxWidth())
        }
        item {
            Chip(onClick = { a.addFavoriteByCoords(); done() }, label = { Text(L.t("緯度・経度を入力", "Enter lat, lon")) },
                secondaryLabel = { Text(L.t("例：35.3443, 138.5613", "e.g. 35.3443, 138.5613")) }, colors = ChipDefaults.secondaryChipColors(), modifier = Modifier.fillMaxWidth())
        }
        item { Text(L.t("登録するときに名前を入力します", "You'll name it when saving"), fontSize = 11.sp, color = Color.LightGray, textAlign = TextAlign.Center) }
    }
}

/** お気に入りの削除（押すと確認、もう一度押すと削除） */
@Composable
internal fun FavEdit(a: AppModel) {
    var armed by remember { mutableStateOf<Spot?>(null) }
    Page {
        item { ListHeader { Text(L.t("お気に入りを削除", "Remove favorites")) } }
        if (a.favorites.isEmpty()) item { Text(L.t("お気に入りはありません", "No favorites"), textAlign = TextAlign.Center) }
        for (f in a.favorites) item {
            val on = armed == f
            Chip(
                onClick = { if (on) { a.removeFavorite(f); armed = null } else armed = f },
                label = { Text(f.name, maxLines = 1) },
                secondaryLabel = { Text(if (on) L.t("もう一度押すと削除", "Tap again to remove") else L.t("押して選ぶ", "Tap to select"), color = if (on) WARN else Color.LightGray) },
                colors = if (on) ChipDefaults.chipColors(backgroundColor = Color(0xFF5C1F1F)) else ChipDefaults.secondaryChipColors(),
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}
