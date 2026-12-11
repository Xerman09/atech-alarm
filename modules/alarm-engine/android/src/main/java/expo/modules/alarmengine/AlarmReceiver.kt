package expo.modules.alarmengine

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

class AlarmReceiver : BroadcastReceiver() {
  companion object {
    const val ACTION_TRIGGER_ALARM = "expo.modules.alarmengine.TRIGGER_ALARM"
  }

  override fun onReceive(context: Context, intent: Intent) {
    val alarmId = intent.getStringExtra(AlarmScheduler.EXTRA_ALARM_ID) ?: "alarm"
    val label = intent.getStringExtra(AlarmScheduler.EXTRA_ALARM_LABEL) ?: "Wake Up"
    val soundUri = intent.getStringExtra(AlarmScheduler.EXTRA_SOUND_URI) ?: "default_alarm"
    val volume = intent.getFloatExtra(AlarmScheduler.EXTRA_VOLUME, 1.0f)
    val antiShutdown = intent.getBooleanExtra(AlarmScheduler.EXTRA_ANTI_SHUTDOWN, true)

    AlarmStateStore.setRingingState(context, true, alarmId, label, antiShutdown)

    val serviceIntent = Intent(context, AlarmForegroundService::class.java).apply {
      action = AlarmForegroundService.ACTION_START
      putExtra(AlarmScheduler.EXTRA_ALARM_ID, alarmId)
      putExtra(AlarmScheduler.EXTRA_ALARM_LABEL, label)
      putExtra(AlarmScheduler.EXTRA_SOUND_URI, soundUri)
      putExtra(AlarmScheduler.EXTRA_VOLUME, volume)
      putExtra(AlarmScheduler.EXTRA_ANTI_SHUTDOWN, antiShutdown)
    }

    ContextCompat.startForegroundService(context, serviceIntent)
  }
}
