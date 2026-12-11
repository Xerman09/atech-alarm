package expo.modules.alarmengine

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build

object AlarmScheduler {
  const val EXTRA_ALARM_ID = "alarmId"
  const val EXTRA_ALARM_LABEL = "alarmLabel"
  const val EXTRA_SOUND_URI = "soundUri"
  const val EXTRA_VOLUME = "volume"
  const val EXTRA_ANTI_SHUTDOWN = "antiShutdownEnabled"

  private fun requestCodeFor(key: String): Int = key.hashCode() and 0x7FFFFFFF

  fun scheduleExactAlarm(context: Context, record: PersistedAlarmRecord) {
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

    val triggerIntent = Intent(context, AlarmReceiver::class.java).apply {
      action = AlarmReceiver.ACTION_TRIGGER_ALARM
      putExtra(EXTRA_ALARM_ID, record.id)
      putExtra(EXTRA_ALARM_LABEL, record.label)
      putExtra(EXTRA_SOUND_URI, record.soundUri)
      putExtra(EXTRA_VOLUME, record.volume)
      putExtra(EXTRA_ANTI_SHUTDOWN, record.antiShutdownEnabled)
    }

    val pendingIntent = PendingIntent.getBroadcast(
      context,
      requestCodeFor(record.id),
      triggerIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val launchIntent = Intent(
      Intent.ACTION_VIEW,
      Uri.parse("atechalarm://ringing?alarmId=${Uri.encode(record.id)}")
    ).apply {
      setPackage(context.packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }

    val showIntent = PendingIntent.getActivity(
      context,
      requestCodeFor("show_${record.id}"),
      launchIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val alarmClockInfo = AlarmManager.AlarmClockInfo(record.triggerAtMillis, showIntent)
    alarmManager.setAlarmClock(alarmClockInfo, pendingIntent)

    AlarmStateStore.saveScheduledAlarm(context, record)
  }

  fun cancelAlarm(context: Context, alarmId: String) {
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val intent = Intent(context, AlarmReceiver::class.java).apply {
      action = AlarmReceiver.ACTION_TRIGGER_ALARM
    }
    val pendingIntent = PendingIntent.getBroadcast(
      context,
      requestCodeFor(alarmId),
      intent,
      PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
    )
    if (pendingIntent != null) {
      alarmManager.cancel(pendingIntent)
      pendingIntent.cancel()
    }
    AlarmStateStore.removeScheduledAlarm(context, alarmId)
  }

  fun scheduleWakeUpCheck(
    context: Context,
    alarmId: String,
    label: String,
    delayMinutes: Int
  ) {
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val triggerAt = System.currentTimeMillis() + delayMinutes.coerceIn(1, 30) * 60_000L

    val intent = Intent(context, WakeUpCheckReceiver::class.java).apply {
      action = WakeUpCheckReceiver.ACTION_SHOW_CHECK
      putExtra(EXTRA_ALARM_ID, alarmId)
      putExtra(EXTRA_ALARM_LABEL, label)
    }
    val pendingIntent = PendingIntent.getBroadcast(
      context,
      requestCodeFor("wakeup_show_$alarmId"),
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent)
    } else {
      alarmManager.setExact(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent)
    }
  }

  fun cancelWakeUpCheck(context: Context, alarmId: String) {
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    for (prefix in listOf("wakeup_show_", "wakeup_expire_")) {
      val intent = Intent(context, WakeUpCheckReceiver::class.java)
      val pending = PendingIntent.getBroadcast(
        context,
        requestCodeFor("$prefix$alarmId"),
        intent,
        PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
      )
      if (pending != null) {
        alarmManager.cancel(pending)
        pending.cancel()
      }
    }
  }
}
