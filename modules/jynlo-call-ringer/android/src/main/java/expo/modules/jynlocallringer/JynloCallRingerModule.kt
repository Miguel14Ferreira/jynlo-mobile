package expo.modules.jynlocallringer

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Rings like a phone call: a high-priority notification that keeps ringing and
 * vibrating, opens the app over the lock screen (full-screen intent) and offers
 * Recusar / Atender. The app itself answers or declines once it is open.
 */
class JynloCallRingerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("JynloCallRinger")

    Function("show") { caller: String, title: String, body: String, answerLabel: String, declineLabel: String ->
      val context = appContext.reactContext ?: return@Function false
      show(context, caller, title, body, answerLabel, declineLabel)
    }

    Function("cancel") {
      val context = appContext.reactContext ?: return@Function null
      NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID)
      null
    }

    /** The call was answered and ended, or declined: stop showing the app over the lock screen. */
    Function("release") {
      CallRingerLifecycle.showOverLockScreen = false
      appContext.currentActivity?.let { CallRingerLifecycle.apply(it, false) }
      null
    }

    Function("canUseFullScreen") {
      val context = appContext.reactContext ?: return@Function false
      if (Build.VERSION.SDK_INT < 34) return@Function true
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      manager.canUseFullScreenIntent()
    }

    /** Android 14+: opens the switch that lets calls ring over the lock screen. Falls back to the app's settings. */
    Function("openFullScreenSettings") {
      val context = appContext.reactContext ?: return@Function false
      val pkg = Uri.parse("package:" + context.packageName)
      val intent = if (Build.VERSION.SDK_INT >= 34)
        Intent(android.provider.Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, pkg)
      else Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg)
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try { context.startActivity(intent); true } catch (e: Exception) {
        try {
          context.startActivity(Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); true
        } catch (e2: Exception) { false }
      }
    }
  }

  companion object {
    const val CHANNEL_ID = "jynlo-calls-ringing"
    const val NOTIFICATION_ID = 4242
    const val EXTRA_INCOMING = "jynloIncomingCall"

    fun show(context: Context, caller: String, title: String, body: String,
             answerLabel: String, declineLabel: String): Boolean {
      if (!caller.matches(Regex("[A-Za-z0-9._@-]{1,128}"))) return false
      ensureChannel(context)
      val safeCaller = Uri.encode(caller)
      val open = pending(context, 1, "jynlo:///?incomingCall=$safeCaller")
      val answer = pending(context, 2, "jynlo:///messages/call?peer=$safeCaller&answer=voice")
      val decline = pending(context, 3, "jynlo:///?incomingCall=$safeCaller&decline=1")
      val notification = NotificationCompat.Builder(context, CHANNEL_ID)
        .setSmallIcon(context.applicationInfo.icon)
        .setContentTitle(title)
        .setContentText(body)
        .setCategory(NotificationCompat.CATEGORY_CALL)
        .setPriority(NotificationCompat.PRIORITY_MAX)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setOngoing(true)
        .setAutoCancel(true)
        .setTimeoutAfter(45_000)
        .setContentIntent(open)
        .setFullScreenIntent(open, true)
        .addAction(0, declineLabel, decline)
        .addAction(0, answerLabel, answer)
        .build()
      // Keep ringing and vibrating until it is answered, declined or times out.
      notification.flags = notification.flags or android.app.Notification.FLAG_INSISTENT
      return try {
        NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, notification)
        true
      } catch (e: SecurityException) {
        false
      }
    }

    private fun pending(context: Context, code: Int, url: String): PendingIntent {
      val intent = context.packageManager.getLaunchIntentForPackage(context.packageName)
        ?: Intent(Intent.ACTION_VIEW)
      intent.action = Intent.ACTION_VIEW
      intent.data = Uri.parse(url)
      intent.putExtra(EXTRA_INCOMING, true)
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      return PendingIntent.getActivity(context, code, intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun ensureChannel(context: Context) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      if (manager.getNotificationChannel(CHANNEL_ID) != null) return
      val channel = NotificationChannel(CHANNEL_ID, "Chamadas a entrar", NotificationManager.IMPORTANCE_HIGH)
      channel.description = "Toca como uma chamada quando alguém te liga na Jynlo."
      channel.enableVibration(true)
      channel.vibrationPattern = longArrayOf(0, 800, 800)
      channel.lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
      channel.setSound(
        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE),
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build()
      )
      manager.createNotificationChannel(channel)
    }
  }
}
