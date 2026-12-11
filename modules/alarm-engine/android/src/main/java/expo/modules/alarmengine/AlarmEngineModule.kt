package expo.modules.alarmengine

import android.content.Intent
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AlarmEngineModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AlarmEngine")

    AsyncFunction("scheduleAlarm") { payload: Map<String, Any?> ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      val id = payload["id"] as? String ?: return@AsyncFunction false
      val label = payload["label"] as? String ?: "Wake Up"
      val triggerAtMillis = (payload["triggerAtMillis"] as? Number)?.toLong()
        ?: return@AsyncFunction false
      val soundUri = payload["soundUri"] as? String ?: "default_alarm"
      val volume = (payload["volume"] as? Number)?.toFloat() ?: 1.0f
      val antiShutdownEnabled = payload["antiShutdownEnabled"] as? Boolean ?: true
      val wakeUpCheckEnabled = payload["wakeUpCheckEnabled"] as? Boolean ?: false
      val wakeUpCheckDelayMinutes =
        (payload["wakeUpCheckDelayMinutes"] as? Number)?.toInt() ?: 5

      val record = PersistedAlarmRecord(
        id = id,
        label = label,
        triggerAtMillis = triggerAtMillis,
        soundUri = soundUri,
        volume = volume,
        antiShutdownEnabled = antiShutdownEnabled,
        wakeUpCheckEnabled = wakeUpCheckEnabled,
        wakeUpCheckDelayMinutes = wakeUpCheckDelayMinutes
      )

      AlarmScheduler.scheduleExactAlarm(context, record)
      true
    }

    AsyncFunction("cancelAlarm") { alarmId: String ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      AlarmScheduler.cancelAlarm(context, alarmId)
      true
    }

    AsyncFunction("triggerAlarmNow") { payload: Map<String, Any?> ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      val id = payload["id"] as? String ?: "preview"
      val label = payload["label"] as? String ?: "Wake Up"
      val soundUri = payload["soundUri"] as? String ?: "default_alarm"
      val volume = (payload["volume"] as? Number)?.toFloat() ?: 1.0f
      val antiShutdown = payload["antiShutdownEnabled"] as? Boolean ?: true

      val serviceIntent = Intent(context, AlarmForegroundService::class.java).apply {
        action = AlarmForegroundService.ACTION_START
        putExtra(AlarmScheduler.EXTRA_ALARM_ID, id)
        putExtra(AlarmScheduler.EXTRA_ALARM_LABEL, label)
        putExtra(AlarmScheduler.EXTRA_SOUND_URI, soundUri)
        putExtra(AlarmScheduler.EXTRA_VOLUME, volume)
        putExtra(AlarmScheduler.EXTRA_ANTI_SHUTDOWN, antiShutdown)
      }
      ContextCompat.startForegroundService(context, serviceIntent)
      true
    }

    AsyncFunction("stopAlarm") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      val stopIntent = Intent(context, AlarmForegroundService::class.java).apply {
        action = AlarmForegroundService.ACTION_STOP
      }
      context.startService(stopIntent)
      AlarmStateStore.setRingingState(context, false, null, null, false)
      true
    }

    AsyncFunction("snoozeAlarm") { alarmId: String, snoozeMinutes: Int, label: String ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      val stopIntent = Intent(context, AlarmForegroundService::class.java).apply {
        action = AlarmForegroundService.ACTION_STOP
      }
      context.startService(stopIntent)
      AlarmStateStore.setRingingState(context, false, null, null, false)

      val triggerAt = System.currentTimeMillis() + snoozeMinutes.coerceIn(1, 30) * 60_000L
      AlarmScheduler.scheduleExactAlarm(
        context,
        PersistedAlarmRecord(
          id = alarmId,
          label = label,
          triggerAtMillis = triggerAt,
          soundUri = "default_alarm",
          volume = 1.0f,
          antiShutdownEnabled = true,
          wakeUpCheckEnabled = false,
          wakeUpCheckDelayMinutes = 5
        )
      )
      true
    }

    AsyncFunction("getNativeRingingState") {
      val context = appContext.reactContext
        ?: return@AsyncFunction mapOf(
          "isCurrentlyRinging" to false,
          "activeAlarmId" to null,
          "activeAlarmLabel" to null
        )

      mapOf(
        "isCurrentlyRinging" to AlarmStateStore.isCurrentlyRinging(context),
        "activeAlarmId" to AlarmStateStore.getActiveAlarmId(context),
        "activeAlarmLabel" to AlarmStateStore.getActiveAlarmLabel(context)
      )
    }

    AsyncFunction("scheduleWakeUpCheck") { alarmId: String, label: String, delayMinutes: Int ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      AlarmScheduler.scheduleWakeUpCheck(context, alarmId, label, delayMinutes)
      true
    }

    AsyncFunction("cancelWakeUpCheck") { alarmId: String ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      AlarmScheduler.cancelWakeUpCheck(context, alarmId)
      true
    }
  }
}
