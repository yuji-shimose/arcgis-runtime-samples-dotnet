package jp.diamondfuji.watch.complication

import jp.diamondfuji.watch.data.L
import android.app.PendingIntent
import android.content.Intent
import android.graphics.drawable.Icon
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.LongTextComplicationData
import androidx.wear.watchface.complications.data.MonochromaticImage
import androidx.wear.watchface.complications.data.PlainComplicationText
import androidx.wear.watchface.complications.data.ShortTextComplicationData
import androidx.wear.watchface.complications.datasource.ComplicationRequest
import androidx.wear.watchface.complications.datasource.SuspendingComplicationDataSourceService
import jp.diamondfuji.watch.R
import jp.diamondfuji.watch.calc.Body
import jp.diamondfuji.watch.data.Event
import jp.diamondfuji.watch.data.Fmt
import jp.diamondfuji.watch.data.Repo
import jp.diamondfuji.watch.ui.MainActivity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** 文字盤の小さな表示：次に見られる日（ダイヤモンド富士とパール富士の早い方） */
class NextComplicationService : SuspendingComplicationDataSourceService() {

    override suspend fun onComplicationRequest(request: ComplicationRequest): ComplicationData? {
        val r = Repo.cached(this) ?: withContext(Dispatchers.Default) { runCatching { Repo.refresh(this@NextComplicationService) }.getOrNull() }
        val e = r?.next() ?: return null
        return build(request.complicationType, e, r.spot.name)
    }

    override fun getPreviewData(type: ComplicationType): ComplicationData? {
        val t = System.currentTimeMillis() + 8 * 86_400_000L
        return build(type, Event(Body.SUN, t, true, 0.0), "田貫湖")
    }

    private fun build(type: ComplicationType, e: Event, spot: String): ComplicationData? {
        val icon = MonochromaticImage.Builder(
            Icon.createWithResource(this, if (e.body == Body.SUN) R.drawable.ic_fuji else R.drawable.ic_moon),
        ).build()
        val desc = PlainComplicationText.Builder(L.t("次の${Fmt.name(e.body)}は${Fmt.date(e.t)} ${Fmt.hm(e.t)}", "Next ${Fmt.name(e.body)}: ${Fmt.date(e.t)} ${Fmt.hm(e.t)}")).build()
        val tap = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        return when (type) {
            ComplicationType.SHORT_TEXT -> ShortTextComplicationData.Builder(PlainComplicationText.Builder(Fmt.md(e.t)).build(), desc)
                .setTitle(PlainComplicationText.Builder(Fmt.hm(e.t)).build())
                .setMonochromaticImage(icon).setTapAction(tap).build()
            ComplicationType.LONG_TEXT -> LongTextComplicationData.Builder(
                PlainComplicationText.Builder("${Fmt.short(e.body)} ${Fmt.date(e.t)} ${Fmt.hm(e.t)}").build(), desc,
            ).setTitle(PlainComplicationText.Builder("${L.spot(spot)}${Fmt.SEP}${Fmt.days(e.t)}").build())
                .setMonochromaticImage(icon).setTapAction(tap).build()
            else -> null
        }
    }
}
