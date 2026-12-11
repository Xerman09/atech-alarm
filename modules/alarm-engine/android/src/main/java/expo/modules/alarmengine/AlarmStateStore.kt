package expo.modules.alarmengine

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

data class PersistedAlarmRecord(
  val id: String,
  val label: String,
  val triggerAtMillis: Long,
  val soundUri: String,
  val volume: Float,
  val antiShutdownEnabled: Boolean,
  val wakeUpCheckEnabled: Boolean,
  val wakeUpCheckDelayMinutes: Int
)

/**
 * Synchronous SharedPreferences store shared across AlarmEngineModule,
 * AlarmForegroundService, BootReceiver, and AlarmAccessibilityService.
 * Uses commit() on critical flags so state survives sudden hardware reboots.
 */
object AlarmStateStore {
  private const val PREFS_NAME = "atech_alarm_native_state"
  private const val KEY_IS_RINGING = "isCurrentlyRinging"
  private const val KEY_ACTIVE_ALARM_ID = "activeAlarmId"
  private const val KEY_ACTIVE_ALARM_LABEL = "activeAlarmLabel"
  private const val KEY_ACTIVE_ANTI_SHUTDOWN = "activeAntiShutdownEnabled"
  private const val KEY_SCHEDULED_ALARMS = "scheduledAlarmsJson"

  private fun prefs(context: Context): SharedPreferences {
    val storageContext =
      if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.N) {
        context.createDeviceProtectedStorageContext()
      } else {
        context
      }
    return storageContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
  }

  fun isCurrentlyRinging(context: Context): Boolean {
    return prefs(context).getBoolean(KEY_IS_RINGING, false)
  }

  fun getActiveAlarmId(context: Context): String? {
    return prefs(context).getString(KEY_ACTIVE_ALARM_ID, null)
  }

  fun getActiveAlarmLabel(context: Context): String? {
    return prefs(context).getString(KEY_ACTIVE_ALARM_LABEL, null)
  }

  fun isActiveAntiShutdownEnabled(context: Context): Boolean {
    return prefs(context).getBoolean(KEY_ACTIVE_ANTI_SHUTDOWN, true)
  }

  fun setRingingState(
    context: Context,
    isRinging: Boolean,
    alarmId: String? = null,
    label: String? = null,
    antiShutdownEnabled: Boolean = true
  ) {
    prefs(context).edit().apply {
      putBoolean(KEY_IS_RINGING, isRinging)
      if (isRinging) {
        putString(KEY_ACTIVE_ALARM_ID, alarmId)
        putString(KEY_ACTIVE_ALARM_LABEL, label ?: "Wake Up")
        putBoolean(KEY_ACTIVE_ANTI_SHUTDOWN, antiShutdownEnabled)
      } else {
        remove(KEY_ACTIVE_ALARM_ID)
        remove(KEY_ACTIVE_ALARM_LABEL)
      }
      commit()
    }
  }

  fun saveScheduledAlarm(context: Context, record: PersistedAlarmRecord) {
    val list = getScheduledAlarms(context).filterNot { it.id == record.id }.toMutableList()
    list.add(record)
    persistList(context, list)
  }

  fun removeScheduledAlarm(context: Context, alarmId: String) {
    val list = getScheduledAlarms(context).filterNot { it.id == alarmId }
    persistList(context, list)
  }

  fun getScheduledAlarms(context: Context): List<PersistedAlarmRecord> {
    val raw = prefs(context).getString(KEY_SCHEDULED_ALARMS, null) ?: return emptyList()
    return try {
      val array = JSONArray(raw)
      (0 until array.length()).mapNotNull { idx ->
        val obj = array.optJSONObject(idx) ?: return@mapNotNull null
        PersistedAlarmRecord(
          id = obj.optString("id"),
          label = obj.optString("label", "Wake Up"),
          triggerAtMillis = obj.optLong("triggerAtMillis", 0L),
          soundUri = obj.optString("soundUri", "default_alarm"),
          volume = obj.optDouble("volume", 1.0).toFloat(),
          antiShutdownEnabled = obj.optBoolean("antiShutdownEnabled", true),
          wakeUpCheckEnabled = obj.optBoolean("wakeUpCheckEnabled", false),
          wakeUpCheckDelayMinutes = obj.optInt("wakeUpCheckDelayMinutes", 5)
        )
      }
    } catch (_: Exception) {
      emptyList()
    }
  }

  private fun persistList(context: Context, list: List<PersistedAlarmRecord>) {
    val array = JSONArray()
    list.forEach { item ->
      val obj = JSONObject().apply {
        put("id", item.id)
        put("label", item.label)
        put("triggerAtMillis", item.triggerAtMillis)
        put("soundUri", item.soundUri)
        put("volume", item.volume.toDouble())
        put("antiShutdownEnabled", item.antiShutdownEnabled)
        put("wakeUpCheckEnabled", item.wakeUpCheckEnabled)
        put("wakeUpCheckDelayMinutes", item.wakeUpCheckDelayMinutes)
      }
      array.put(obj)
    }
    prefs(context).edit().putString(KEY_SCHEDULED_ALARMS, array.toString()).commit()
  }
}
