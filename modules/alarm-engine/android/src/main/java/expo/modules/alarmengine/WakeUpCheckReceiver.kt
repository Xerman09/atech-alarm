package expo.modules.alarmengine

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

class WakeUpCheckReceiver : BroadcastReceiver() {
  companion object {
    const val ACTION_SHOW_CHECK = "expo.modules.alarmengine.WAKEUP_CHECK_SHOW"
    const val ACTION_CONFIRM_AWAKE = "expo.modules.alarmengine.WAKEUP_CHECK_CONFIRM"
    const val ACTION_EXPIRE_CHECK = "expo.modules.alarmengine.WAKEUP_CHECK_EXPIRE"
    private const val CHANNEL_ID = "atech_wakeup_check_channel"
    private const val NOTIFICATION_ID = 4402
  }

  override fun onReceive(context: Context, intent: Intent) {
    val alarmId = intent.getStringExtra(AlarmScheduler.EXTRA_ALARM_ID) ?: "alarm"
    val label = intent.getStringExtra(AlarmScheduler.EXTRA_ALARM_LABEL) ?: "Wake Up"

    when (intent.action) {
      ACTION_SHOW_CHECK -> {
        showConfirmationNotification(context, alarmId, label)
        schedule60SecondFallback(context, alarmId, label)
      }
      ACTION_CONFIRM_AWAKE -> {
        AlarmScheduler.cancelWakeUpCheck(context, alarmId)
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.cancel(NOTIFICATION_ID)
      }
      ACTION_EXPIRE_CHECK -> {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.cancel(NOTIFICATION_ID)
        val serviceIntent = Intent(context, AlarmForegroundService::class.java).apply {
          action = AlarmForegroundService.ACTION_START
          putExtra(AlarmScheduler.EXTRA_ALARM_ID, alarmId)
          putExtra(AlarmScheduler.EXTRA_ALARM_LABEL, "$label (Wake-Up Check Failed)")
          putExtra(AlarmScheduler.EXTRA_ANTI_SHUTDOWN, true)
        }
        ContextCompat.startForegroundService(context, serviceIntent)
      }
    }
  }

  private fun showConfirmationNotification(context: Context, alarmId: String, label: String) {
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        "Wake-Up Checks",
        NotificationManager.IMPORTANCE_HIGH
      )
      manager.createNotificationChannel(channel)
    }

    val confirmIntent = Intent(context, WakeUpCheckReceiver::class.java).apply {
      action = ACTION_CONFIRM_AWAKE
      putExtra(AlarmScheduler.EXTRA_ALARM_ID, alarmId)
      putExtra(AlarmScheduler.EXTRA_ALARM_LABEL, label)
    }
    val confirmPending = PendingIntent.getBroadcast(
      context,
      ("wakeup_confirm_$alarmId").hashCode() and 0x7FFFFFFF,
      confirmIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val notification = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle("Are you awake?")
      .setContentText("Tap within 60 seconds or \"$label\" will restart!")
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setOngoing(true)
      .addAction(0, "I'm Awake!", confirmPending)
      .setContentIntent(confirmPending)
      .build()

    manager.notify(NOTIFICATION_ID, notification)
  }

  private fun schedule60SecondFallback(context: Context, alarmId: String, label: String) {
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val expireIntent = Intent(context, WakeUpCheckReceiver::class.java).apply {
      action = ACTION_EXPIRE_CHECK
      putExtra(AlarmScheduler.EXTRA_ALARM_ID, alarmId)
      putExtra(AlarmScheduler.EXTRA_ALARM_LABEL, label)
    }
    val pending = PendingIntent.getBroadcast(
      context,
      ("wakeup_expire_$alarmId").hashCode() and 0x7FFFFFFF,
      expireIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val expireAt = System.currentTimeMillis() + 60_000L
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, expireAt, pending)
    } else {
      alarmManager.setExact(AlarmManager.RTC_WAKEUP, expireAt, pending)
    }
  }
}
