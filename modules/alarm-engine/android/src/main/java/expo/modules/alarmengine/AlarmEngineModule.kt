package expo.modules.alarmengine

import android.app.AlarmManager
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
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

    AsyncFunction("getProtectionStatus") {
      val context = appContext.reactContext ?: return@AsyncFunction mapOf(
        "canScheduleExactAlarms" to false,
        "canDrawOverlays" to false,
        "isIgnoringBatteryOptimizations" to false,
        "canRequestPackageInstalls" to false,
        "isAccessibilityEnabled" to false,
        "isDeviceAdminActive" to false
      )

      val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val canScheduleExactAlarms =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          alarmManager.canScheduleExactAlarms()
        } else {
          true
        }

      val canDrawOverlays =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
          Settings.canDrawOverlays(context)
        } else {
          true
        }

      val powerManager = context.getSystemService(Context.POWER_SERVICE) as PowerManager
      val isIgnoringBatteryOptimizations =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
          powerManager.isIgnoringBatteryOptimizations(context.packageName)
        } else {
          true
        }

      val canRequestPackageInstalls =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          context.packageManager.canRequestPackageInstalls()
        } else {
          true
        }

      val isAccessibilityEnabled = checkAccessibilityServiceEnabled(context)

      val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
      val adminComponent = ComponentName(context, AlarmDeviceAdminReceiver::class.java)
      val isDeviceAdminActive = dpm.isAdminActive(adminComponent)

      mapOf(
        "canScheduleExactAlarms" to canScheduleExactAlarms,
        "canDrawOverlays" to canDrawOverlays,
        "isIgnoringBatteryOptimizations" to isIgnoringBatteryOptimizations,
        "canRequestPackageInstalls" to canRequestPackageInstalls,
        "isAccessibilityEnabled" to isAccessibilityEnabled,
        "isDeviceAdminActive" to isDeviceAdminActive
      )
    }

    AsyncFunction("requestDeviceAdmin") {
      val activity = appContext.currentActivity ?: return@AsyncFunction false
      val adminComponent = ComponentName(activity, AlarmDeviceAdminReceiver::class.java)
      val intent = Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
        putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, adminComponent)
        putExtra(
          DevicePolicyManager.EXTRA_ADD_EXPLANATION,
          "Enable Uninstall Guard so Atech Alarm cannot be deleted while an alarm is armed."
        )
      }
      activity.startActivity(intent)
      true
    }

    AsyncFunction("setIosAppRemovalBlocked") { _: Boolean ->
      false
    }
  }

  private fun checkAccessibilityServiceEnabled(context: Context): Boolean {
    val expected = ComponentName(context, AlarmAccessibilityService::class.java).flattenToString()
    val enabledServices = Settings.Secure.getString(
      context.contentResolver,
      Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
    ) ?: return false
    return enabledServices.split(':').any { it.equals(expected, ignoreCase = true) }
  }
}
