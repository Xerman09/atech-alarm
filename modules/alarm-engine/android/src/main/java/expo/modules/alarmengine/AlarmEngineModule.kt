package expo.modules.alarmengine

import android.app.AlarmManager
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin
import kotlin.random.Random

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
      val flashlightEnabled = payload["flashlightEnabled"] as? Boolean ?: true

      val serviceIntent = Intent(context, AlarmForegroundService::class.java).apply {
        action = AlarmForegroundService.ACTION_START
        putExtra(AlarmScheduler.EXTRA_ALARM_ID, id)
        putExtra(AlarmScheduler.EXTRA_ALARM_LABEL, label)
        putExtra(AlarmScheduler.EXTRA_SOUND_URI, soundUri)
        putExtra(AlarmScheduler.EXTRA_VOLUME, volume)
        putExtra(AlarmScheduler.EXTRA_ANTI_SHUTDOWN, antiShutdown)
        putExtra("flashlightEnabled", flashlightEnabled)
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
          "Enable Uninstall Guard so Brutal Alarm cannot be deleted while an alarm is armed."
        )
      }
      activity.startActivity(intent)
      true
    }

    AsyncFunction("setIosAppRemovalBlocked") { _: Boolean ->
      false
    }

    AsyncFunction("playJumpscareSound") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      Thread {
        playSynthesizedJumpscare(context)
      }.start()
      true
    }

    AsyncFunction("previewTone") { soundUri: String ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      Thread {
        playTonePreview(context, soundUri)
      }.start()
      true
    }
  }

  private fun playTonePreview(context: Context, toneId: String) {
    try {
      val isCustomFile = toneId.startsWith("file://") || toneId.startsWith("content://")
      if (isCustomFile || toneId == "default_alarm") {
        val uri = if (isCustomFile) {
          Uri.parse(toneId)
        } else {
          RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
        }
        val mp = MediaPlayer().apply {
          setAudioAttributes(
            AudioAttributes.Builder()
              .setUsage(AudioAttributes.USAGE_ALARM)
              .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
              .build()
          )
          setDataSource(context, uri)
          prepare()
          start()
        }
        Thread.sleep(2000L)
        mp.stop()
        mp.release()
        return
      }

      val sampleRate = 44100
      val durationSec = 1.8
      val numSamples = (sampleRate * durationSec).toInt()
      val pcm = ShortArray(numSamples)
      for (i in 0 until numSamples) {
        val t = i.toDouble() / sampleRate
        val sample = when (toneId) {
          "extreme_loud" -> {
            val sweep = 1800.0 + 1250.0 * sin(2.0 * PI * 3.125 * t)
            val h1 = if (sin(2.0 * PI * sweep * t) >= 0.0) 1.0 else -1.0
            val h2 = if (sin(2.0 * PI * (sweep * 1.414) * t) >= 0.0) 1.0 else -1.0
            ((h1 * 0.65 + h2 * 0.55) * 0.85).coerceIn(-1.0, 1.0)
          }
          "emergency_siren" -> {
            val freq = 950.0 + 750.0 * sin(2.0 * PI * 1.25 * t)
            (sin(2.0 * PI * freq * t) * 0.9).coerceIn(-1.0, 1.0)
          }
          "radar_pulse" -> {
            val gate = if ((t % 0.4) < 0.22) 1.0 else 0.0
            ((sin(2.0 * PI * 2400.0 * t) + 0.6 * sin(2.0 * PI * 3100.0 * t)) * gate * 0.8)
              .coerceIn(-1.0, 1.0)
          }
          else -> {
            val gate = if ((t % 0.16) < 0.09) 1.0 else 0.15
            ((sin(2.0 * PI * 1950.0 * t) + sin(2.0 * PI * 2760.0 * t)) * gate * 0.8)
              .coerceIn(-1.0, 1.0)
          }
        }
        pcm[i] = (sample * Short.MAX_VALUE).toInt().toShort()
      }

      val track = AudioTrack.Builder()
        .setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        )
        .setAudioFormat(
          AudioFormat.Builder()
            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
            .setSampleRate(sampleRate)
            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
            .build()
        )
        .setTransferMode(AudioTrack.MODE_STATIC)
        .setBufferSizeInBytes(pcm.size * 2)
        .build()

      track.write(pcm, 0, pcm.size)
      track.play()
      Thread.sleep((durationSec * 1000).toLong() + 100L)
      track.stop()
      track.release()
    } catch (_: Exception) {
      // Ignore preview audio failures
    }
  }

  private fun playSynthesizedJumpscare(context: Context) {
    try {
      val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      val maxVol = audioManager.getStreamMaxVolume(AudioManager.STREAM_ALARM)
      audioManager.setStreamVolume(AudioManager.STREAM_ALARM, maxVol, 0)

      val sampleRate = 44100
      val durationSec = 1.05
      val numSamples = (sampleRate * durationSec).toInt()
      val pcm = ShortArray(numSamples)
      val rng = Random(System.nanoTime())

      for (i in 0 until numSamples) {
        val t = i.toDouble() / sampleRate
        val env = if (t < 0.015) t / 0.015 else exp(-2.4 * (t - 0.015))

        // Low sub-bass impact slam (85Hz -> 32Hz)
        val bassFreq = 85.0 * exp(-3.5 * t) + 32.0
        val bass = sin(2.0 * PI * bassFreq * t) * exp(-4.5 * t) * 0.9

        // Dissonant horror tritone shriek with harsh FM vibrato
        val mod = sin(2.0 * PI * 42.0 * t) * 140.0
        val shriek1 = sin(2.0 * PI * (1120.0 + mod) * t)
        val shriek2 = sin(2.0 * PI * (1585.0 - mod * 0.7) * t)
        val shriek3 = sin(2.0 * PI * (2340.0 + mod * 1.2) * t) * 0.5

        // Metallic static burst
        val noise = (rng.nextDouble() * 2.0 - 1.0) * 0.65

        // Hard-clip distortion for cinematic horror stinger punch
        val raw = (bass + (shriek1 + shriek2 + shriek3) * 0.45 + noise) * env * 2.1
        val clipped = raw.coerceIn(-1.0, 1.0)
        pcm[i] = (clipped * Short.MAX_VALUE).toInt().toShort()
      }

      val bufferSize = pcm.size * 2
      val track = AudioTrack.Builder()
        .setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        )
        .setAudioFormat(
          AudioFormat.Builder()
            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
            .setSampleRate(sampleRate)
            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
            .build()
        )
        .setTransferMode(AudioTrack.MODE_STATIC)
        .setBufferSizeInBytes(bufferSize)
        .build()

      track.write(pcm, 0, pcm.size)
      track.setVolume(1.0f)
      track.play()
      Thread.sleep((durationSec * 1000).toLong() + 120L)
      track.stop()
      track.release()
    } catch (_: Exception) {
      // Ignore if audio track cannot be acquired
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
