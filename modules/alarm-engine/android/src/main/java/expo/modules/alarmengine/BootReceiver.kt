package expo.modules.alarmengine

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

/**
 * Reboot Persistence:
 * Listens for BOOT_COMPLETED and LOCKED_BOOT_COMPLETED.
 * 1. Reschedules all future enabled alarms stored in Device-Protected SharedPreferences.
 * 2. If isCurrentlyRinging == true before a forced hardware reboot, immediately
 *    restarts AlarmForegroundService and the ringing screen.
 */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action ?: return
    if (action != Intent.ACTION_BOOT_COMPLETED &&
      action != Intent.ACTION_LOCKED_BOOT_COMPLETED &&
      action != "android.intent.action.QUICKBOOT_POWERON"
    ) {
      return
    }

    val now = System.currentTimeMillis()
    val scheduled = AlarmStateStore.getScheduledAlarms(context)
    for (record in scheduled) {
      if (record.triggerAtMillis > now) {
        AlarmScheduler.scheduleExactAlarm(context, record)
      }
    }

    if (AlarmStateStore.isCurrentlyRinging(context)) {
      val alarmId = AlarmStateStore.getActiveAlarmId(context) ?: "reboot_resume"
      val label = AlarmStateStore.getActiveAlarmLabel(context) ?: "Alarm Resumed After Reboot"
      val antiShutdown = AlarmStateStore.isActiveAntiShutdownEnabled(context)

      val serviceIntent = Intent(context, AlarmForegroundService::class.java).apply {
        this.action = AlarmForegroundService.ACTION_START
        putExtra(AlarmScheduler.EXTRA_ALARM_ID, alarmId)
        putExtra(AlarmScheduler.EXTRA_ALARM_LABEL, label)
        putExtra(AlarmScheduler.EXTRA_ANTI_SHUTDOWN, antiShutdown)
      }
      ContextCompat.startForegroundService(context, serviceIntent)
    }
  }
}
