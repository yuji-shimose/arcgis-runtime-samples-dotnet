package jp.diamondfuji.watch.work

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import jp.diamondfuji.watch.R
import jp.diamondfuji.watch.calc.Body
import jp.diamondfuji.watch.data.Event
import jp.diamondfuji.watch.data.Fmt
import jp.diamondfuji.watch.data.Repo
import jp.diamondfuji.watch.ui.MainActivity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** 毎日の再計算 */
class RefreshWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result = withContext(Dispatchers.Default) {
        Repo.refresh(applicationContext); Result.success()
    }
}

/** 前日の夜と30分前の通知 */
class NotifyWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val ctx = applicationContext
        if (!Repo.notifyOn(ctx)) return Result.success()
        val body = Body.valueOf(inputData.getString("body") ?: return Result.success())
        val t = inputData.getLong("t", 0)
        val kind = inputData.getString("kind")
        if (kind == "fav") {
            // お気に入りの地点：外されていたら出さない
            val name = inputData.getString("spot") ?: return Result.success()
            if (Repo.favorites(ctx).none { it.name == name }) return Result.success()
            val rise = inputData.getBoolean("rise", true)
            val how = Fmt.how(Event(body, t, rise, 0.0))
            show(ctx, inputData.getInt("id", 100), "明日は${Fmt.name(body)}", "★${name}・${Fmt.hm(t)}ごろ（${how}）")
            return Result.success()
        }
        // 地点を変えた後の古い予約なら出さない
        val e = Repo.cached(ctx)?.events?.firstOrNull { it.body == body && it.t == t } ?: return Result.success()
        val spot = Repo.spot(ctx).name
        val title = if (kind == "eve") "明日は${Fmt.name(body)}" else "まもなく${Fmt.name(body)}"
        val text = "${spot}・${Fmt.hm(t)}ごろ（${Fmt.how(e)}）" + (Fmt.moon(e)?.let { "・$it" } ?: "")
        show(ctx, body.ordinal * 10 + if (kind == "eve") 1 else 2, title, text)
        return Result.success()
    }

    companion object {
        const val CHANNEL = "next"

        fun createChannel(ctx: Context) {
            val ch = NotificationChannel(CHANNEL, "見られる日のお知らせ", NotificationManager.IMPORTANCE_HIGH)
            ch.description = "前日の夜と30分前に知らせます（お気に入りの地点は前日の夜）"
            ctx.getSystemService(NotificationManager::class.java).createNotificationChannel(ch)
        }

        fun show(ctx: Context, id: Int, title: String, text: String) {
            if (ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
            createChannel(ctx)
            val open = PendingIntent.getActivity(
                ctx, 0, Intent(ctx, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            )
            val n = NotificationCompat.Builder(ctx, CHANNEL)
                .setSmallIcon(R.drawable.ic_fuji)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(NotificationCompat.BigTextStyle().bigText(text))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setContentIntent(open)
                .setAutoCancel(true)
                .build()
            NotificationManagerCompat.from(ctx).notify(id, n)
        }
    }
}
