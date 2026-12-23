package jp.diamondfuji.watch.tile

import jp.diamondfuji.watch.data.L
import android.content.Context
import androidx.concurrent.futures.SuspendToFutureAdapter
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.ColorBuilders.argb
import androidx.wear.protolayout.DeviceParametersBuilders.DeviceParameters
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.ModifiersBuilders
import androidx.wear.protolayout.ResourceBuilders
import androidx.wear.protolayout.TimelineBuilders
import androidx.wear.protolayout.material.Text
import androidx.wear.protolayout.material.Typography
import androidx.wear.protolayout.material.layouts.PrimaryLayout
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.TileService
import com.google.common.util.concurrent.ListenableFuture
import jp.diamondfuji.watch.calc.Body
import jp.diamondfuji.watch.data.Fmt
import jp.diamondfuji.watch.data.Repo
import jp.diamondfuji.watch.data.Result
import jp.diamondfuji.watch.ui.MainActivity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** タイル：次のダイヤモンド富士とパール富士 */
class NextTileService : TileService() {
    override fun onTileRequest(req: RequestBuilders.TileRequest): ListenableFuture<TileBuilders.Tile> =
        SuspendToFutureAdapter.launchFuture(Dispatchers.Main) {
            val r = Repo.cached(this@NextTileService) ?: withContext(Dispatchers.Default) { Repo.refresh(this@NextTileService) }
            TileBuilders.Tile.Builder()
                .setResourcesVersion(RES)
                .setFreshnessIntervalMillis(60 * 60_000L)
                .setTileTimeline(TimelineBuilders.Timeline.fromLayoutElement(layout(this@NextTileService, req.deviceConfiguration, r)))
                .build()
        }

    override fun onTileResourcesRequest(req: RequestBuilders.ResourcesRequest): ListenableFuture<ResourceBuilders.Resources> =
        SuspendToFutureAdapter.launchFuture { ResourceBuilders.Resources.Builder().setVersion(RES).build() }

    companion object {
        private const val RES = "1"
        private const val SUN = 0xFFF08C00.toInt()
        private const val MOON = 0xFF74C0FC.toInt()
        private const val GRAY = 0xFFBDBDBD.toInt()
        private const val WHITE = 0xFFFFFFFF.toInt()

        private fun text(ctx: Context, s: String, typo: Int, color: Int) =
            Text.Builder(ctx, s).setTypography(typo).setColor(argb(color)).setMaxLines(1).build()

        fun layout(ctx: Context, dp: DeviceParameters, r: Result): LayoutElementBuilders.LayoutElement {
            val col = LayoutElementBuilders.Column.Builder()
            for (b in Body.entries) {
                val e = r.next(body = b)
                val c = if (b == Body.SUN) SUN else MOON
                col.addContent(text(ctx, Fmt.short(b), Typography.TYPOGRAPHY_CAPTION2, c))
                if (e == null) col.addContent(text(ctx, L.t("1年以内になし", "None within a year"), Typography.TYPOGRAPHY_CAPTION1, WHITE))
                else {
                    col.addContent(text(ctx, "${Fmt.date(e.t)} ${Fmt.hm(e.t)}", Typography.TYPOGRAPHY_TITLE3, WHITE))
                    col.addContent(text(ctx, "${Fmt.days(e.t)}${Fmt.SEP}${Fmt.how(e)}", Typography.TYPOGRAPHY_CAPTION2, GRAY))
                }
                if (b == Body.SUN) col.addContent(LayoutElementBuilders.Spacer.Builder().setHeight(androidx.wear.protolayout.DimensionBuilders.dp(4f)).build())
            }
            val open = ModifiersBuilders.Clickable.Builder().setId("open").setOnClick(
                ActionBuilders.LaunchAction.Builder().setAndroidActivity(
                    ActionBuilders.AndroidActivity.Builder().setPackageName(ctx.packageName).setClassName(MainActivity::class.java.name).build(),
                ).build(),
            ).build()
            val content = LayoutElementBuilders.Box.Builder()
                .setModifiers(ModifiersBuilders.Modifiers.Builder().setClickable(open).build())
                .addContent(col.build()).build()
            return PrimaryLayout.Builder(dp)
                .setResponsiveContentInsetEnabled(true)
                .setPrimaryLabelTextContent(text(ctx, L.spot(r.spot.name), Typography.TYPOGRAPHY_CAPTION1, GRAY))
                .setContent(content)
                .build()
        }
    }
}
