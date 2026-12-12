package expo.modules.alarmengine

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.media.audiofx.LoudnessEnhancer
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.core.app.NotificationCompat
import kotlin.math.PI
import kotlin.math.sin

class AlarmForegroundService : Service() {
  companion object {
    const val CHANNEL_ID = "atech_alarm_ringing_channel"
    const val NOTIFICATION_ID = 4401
    const val ACTION_START = "expo.modules.alarmengine.START_ALARM"
    const val ACTION_STOP = "expo.modules.alarmengine.STOP_ALARM"
    private const val VOLUME_CHANGED_ACTION = "android.media.VOLUME_CHANGED_ACTION"

    @Volatile
    private var activeInstance: AlarmForegroundService? = null

    fun stopImmediately(context: Context) {
      AlarmStateStore.setRingingState(context, false, null, null, false)
      activeInstance?.let { service ->
        service.stopAlarmPlayback()
        try {
          service.stopForeground(STOP_FOREGROUND_REMOVE)
        } catch (_: Exception) {
        }
        service.stopSelf()
      }
      try {
        context.stopService(Intent(context, AlarmForegroundService::class.java))
      } catch (_: Exception) {
      }
      try {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.cancel(NOTIFICATION_ID)
      } catch (_: Exception) {
      }
    }
  }

  private var mediaPlayer: MediaPlayer? = null
  private var audioTrack: AudioTrack? = null
  private var loudnessEnhancer: LoudnessEnhancer? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private var vibrator: Vibrator? = null
  private var volumeLockReceiverRegistered = false
  private var antiShutdownEnabled = true
  private var flashlightEnabled = true
  private var torchOn = false
  private var rearTorchCameraId: String? = null
  private var activeSoundUri = "extreme_loud"
  private val volumeWatchdogHandler = Handler(Looper.getMainLooper())
  private val volumeWatchdogRunnable = object : Runnable {
    override fun run() {
      if (AlarmStateStore.isCurrentlyRinging(this@AlarmForegroundService)) {
        forceMaxAlarmVolume()
        volumeWatchdogHandler.postDelayed(this, 500L)
      }
    }
  }
  private val escalationRunnable = Runnable {
    if (AlarmStateStore.isCurrentlyRinging(this@AlarmForegroundService) &&
      activeSoundUri != "extreme_loud"
    ) {
      activeSoundUri = "extreme_loud"
      startAlarmAudio()
    }
  }
  private val strobeRunnable = object : Runnable {
    override fun run() {
      if (flashlightEnabled && AlarmStateStore.isCurrentlyRinging(this@AlarmForegroundService)) {
        toggleTorch(!torchOn)
        volumeWatchdogHandler.postDelayed(this, 220L)
      }
    }
  }

  private val volumeLockReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      if (AlarmStateStore.isCurrentlyRinging(context)) {
        forceMaxAlarmVolume()
      }
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      stopAlarmPlayback()
      stopForeground(STOP_FOREGROUND_REMOVE)
      stopSelf()
      return START_NOT_STICKY
    }

    // If OS redelivered a null intent after the alarm was already stopped, do NOT restart ringing
    if (intent == null && !AlarmStateStore.isCurrentlyRinging(this)) {
      stopAlarmPlayback()
      stopSelf()
      return START_NOT_STICKY
    }

    activeInstance = this

    val alarmId = intent?.getStringExtra(AlarmScheduler.EXTRA_ALARM_ID)
      ?: AlarmStateStore.getActiveAlarmId(this)
      ?: "unknown"
    val label = intent?.getStringExtra(AlarmScheduler.EXTRA_ALARM_LABEL)
      ?: AlarmStateStore.getActiveAlarmLabel(this)
      ?: "Wake Up"
    antiShutdownEnabled = intent?.getBooleanExtra(AlarmScheduler.EXTRA_ANTI_SHUTDOWN, true)
      ?: AlarmStateStore.isActiveAntiShutdownEnabled(this)
    activeSoundUri = intent?.getStringExtra(AlarmScheduler.EXTRA_SOUND_URI) ?: "extreme_loud"
    flashlightEnabled = intent?.getBooleanExtra("flashlightEnabled", true) ?: true

    AlarmStateStore.setRingingState(this, true, alarmId, label, antiShutdownEnabled)

    createNotificationChannel()
    val notification = buildFullScreenNotification(alarmId, label)
    startForeground(NOTIFICATION_ID, notification)

    acquireWakeLock()
    registerVolumeLock()
    startAlarmAudio()
    scheduleAudioEscalation()
    startFlashlightStrobe()
    startVibration()
    launchRingingActivity(alarmId)

    return START_STICKY
  }

  override fun onDestroy() {
    if (activeInstance === this) {
      activeInstance = null
    }
    stopAlarmPlayback()
    super.onDestroy()
  }

  private fun createNotificationChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      val channel = NotificationChannel(
        CHANNEL_ID,
        "Active Alarms",
        NotificationManager.IMPORTANCE_HIGH
      ).apply {
        description = "High-priority full-screen alarm alerts"
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        setBypassDnd(true)
        setSound(null, null) // Audio is handled directly on STREAM_ALARM
      }
      manager.createNotificationChannel(channel)
    }
  }

  private fun buildFullScreenNotification(alarmId: String, label: String): Notification {
    val fullScreenIntent = Intent(
      Intent.ACTION_VIEW,
      Uri.parse("atechalarm://ringing?alarmId=${Uri.encode(alarmId)}")
    ).apply {
      setPackage(packageName)
      addFlags(
        Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_ACTIVITY_CLEAR_TOP or
          Intent.FLAG_ACTIVITY_SINGLE_TOP
      )
    }

    val fullScreenPendingIntent = PendingIntent.getActivity(
      this,
      NOTIFICATION_ID,
      fullScreenIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(label)
      .setContentText("Complete your wake-up mission to stop this alarm")
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setAutoCancel(false)
      .setFullScreenIntent(fullScreenPendingIntent, true)
      .setContentIntent(fullScreenPendingIntent)
      .build()
  }

  private fun launchRingingActivity(alarmId: String) {
    try {
      val launchIntent = Intent(
        Intent.ACTION_VIEW,
        Uri.parse("atechalarm://ringing?alarmId=${Uri.encode(alarmId)}")
      ).apply {
        setPackage(packageName)
        addFlags(
          Intent.FLAG_ACTIVITY_NEW_TASK or
            Intent.FLAG_ACTIVITY_CLEAR_TOP or
            Intent.FLAG_ACTIVITY_SINGLE_TOP
        )
      }
      startActivity(launchIntent)
    } catch (_: Exception) {
      // FullScreenIntent notification will surface the activity if direct startActivity is restricted
    }
  }

  private fun forceMaxAlarmVolume() {
    val audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
      audioManager.isStreamMute(AudioManager.STREAM_ALARM)
    ) {
      audioManager.adjustStreamVolume(
        AudioManager.STREAM_ALARM,
        AudioManager.ADJUST_UNMUTE,
        0
      )
    }
    val maxVolume = audioManager.getStreamMaxVolume(AudioManager.STREAM_ALARM)
    if (audioManager.getStreamVolume(AudioManager.STREAM_ALARM) < maxVolume) {
      audioManager.setStreamVolume(AudioManager.STREAM_ALARM, maxVolume, 0)
    }
  }

  private fun registerVolumeLock() {
    if (!volumeLockReceiverRegistered) {
      val filter = IntentFilter(VOLUME_CHANGED_ACTION)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        registerReceiver(volumeLockReceiver, filter, Context.RECEIVER_EXPORTED)
      } else {
        registerReceiver(volumeLockReceiver, filter)
      }
      volumeLockReceiverRegistered = true
    }
    volumeWatchdogHandler.removeCallbacks(volumeWatchdogRunnable)
    volumeWatchdogHandler.post(volumeWatchdogRunnable)
  }

  private fun scheduleAudioEscalation() {
    volumeWatchdogHandler.removeCallbacks(escalationRunnable)
    // Escalate to MAX OVERDRIVE after 60 seconds if alarm is still un-dismissed
    volumeWatchdogHandler.postDelayed(escalationRunnable, 60_000L)
  }

  private fun startFlashlightStrobe() {
    if (!flashlightEnabled || Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return
    try {
      val cm = getSystemService(Context.CAMERA_SERVICE) as CameraManager
      rearTorchCameraId = cm.cameraIdList.firstOrNull { id ->
        val chars = cm.getCameraCharacteristics(id)
        val hasFlash = chars.get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
        val isBack = chars.get(CameraCharacteristics.LENS_FACING) == CameraCharacteristics.LENS_FACING_BACK
        hasFlash && isBack
      }
      if (rearTorchCameraId != null) {
        volumeWatchdogHandler.removeCallbacks(strobeRunnable)
        volumeWatchdogHandler.post(strobeRunnable)
      }
    } catch (_: Exception) {
      // Device has no flash or camera busy
    }
  }

  private fun toggleTorch(enable: Boolean) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return
    val id = rearTorchCameraId ?: return
    try {
      val cm = getSystemService(Context.CAMERA_SERVICE) as CameraManager
      cm.setTorchMode(id, enable)
      torchOn = enable
    } catch (_: Exception) {
      // Camera may be actively used by Barcode/Photo mission
    }
  }

  private fun startAlarmAudio() {
    stopMediaPlayer()
    // Always force maximum alarm volume even if the user lowered or muted it
    forceMaxAlarmVolume()

    val isCustomFile = activeSoundUri.startsWith("file://") ||
      activeSoundUri.startsWith("content://")

    if (!isCustomFile && activeSoundUri != "default_alarm") {
      if (startSynthesizedLoudAlarm(activeSoundUri)) {
        return
      }
    }

    val alarmUri = if (isCustomFile) {
      Uri.parse(activeSoundUri)
    } else {
      RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
        ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
    }

    try {
      mediaPlayer = MediaPlayer().apply {
        setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        )
        setDataSource(this@AlarmForegroundService, alarmUri)
        setVolume(1.0f, 1.0f)
        isLooping = true
        prepare()
        attachLoudnessBoost(audioSessionId, if (isCustomFile) 1800 else 1200)
        start()
      }
    } catch (_: Exception) {
      // Fallback to MAX OVERDRIVE synth if custom audio file fails to load
      startSynthesizedLoudAlarm("extreme_loud")
    }
  }

  private fun attachLoudnessBoost(audioSessionId: Int, gainMb: Int) {
    try {
      loudnessEnhancer?.release()
      loudnessEnhancer = LoudnessEnhancer(audioSessionId).apply {
        setTargetGain(gainMb)
        enabled = true
      }
    } catch (_: Exception) {
      // Some devices disallow LoudnessEnhancer on certain sessions; ignore safely
    }
  }

  private fun startSynthesizedLoudAlarm(toneId: String): Boolean {
    return try {
      val sampleRate = 44100
      val durationSec = 1.6
      val numSamples = (sampleRate * durationSec).toInt()
      val pcm = ShortArray(numSamples)

      for (i in 0 until numSamples) {
        val t = i.toDouble() / sampleRate
        val sample = when (toneId) {
          "extreme_loud" -> {
            // Piercing dual-tone nuclear airhorn + rapid klaxon sweep (maximum RMS loudness)
            val sweep = 1800.0 + 1250.0 * sin(2.0 * PI * 3.125 * t)
            val horn1 = if (sin(2.0 * PI * sweep * t) >= 0.0) 1.0 else -1.0
            val horn2 = if (sin(2.0 * PI * (sweep * 1.414) * t) >= 0.0) 1.0 else -1.0
            val pulse = if (((t * 6.25).toInt() % 2) == 0) 1.0 else 0.72
            ((horn1 * 0.65 + horn2 * 0.55) * pulse).coerceIn(-1.0, 1.0)
          }
          "emergency_siren" -> {
            val freq = 950.0 + 750.0 * sin(2.0 * PI * 1.25 * t)
            (sin(2.0 * PI * freq * t) * 1.8).coerceIn(-1.0, 1.0)
          }
          "radar_pulse" -> {
            val gate = if ((t % 0.4) < 0.22) 1.0 else 0.0
            val s = sin(2.0 * PI * 2400.0 * t) + 0.6 * sin(2.0 * PI * 3100.0 * t)
            (s * gate * 1.5).coerceIn(-1.0, 1.0)
          }
          else -> {
            // brutal_bell
            val gate = if ((t % 0.16) < 0.09) 1.0 else 0.15
            val s = sin(2.0 * PI * 1950.0 * t) + sin(2.0 * PI * 2760.0 * t)
            (s * gate * 1.4).coerceIn(-1.0, 1.0)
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
      track.setLoopPoints(0, numSamples, -1)
      track.setVolume(1.0f)
      attachLoudnessBoost(track.audioSessionId, if (toneId == "extreme_loud") 1800 else 1400)
      track.play()
      audioTrack = track
      true
    } catch (_: Exception) {
      false
    }
  }

  private fun startVibration() {
    vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val vm = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
      vm.defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    }

    val pattern = longArrayOf(0, 600, 400, 600, 400)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      vibrator?.vibrate(VibrationEffect.createWaveform(pattern, 0))
    } else {
      @Suppress("DEPRECATION")
      vibrator?.vibrate(pattern, 0)
    }
  }

  private fun acquireWakeLock() {
    if (wakeLock?.isHeld == true) return
    val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
    @Suppress("DEPRECATION")
    wakeLock = pm.newWakeLock(
      PowerManager.FULL_WAKE_LOCK or
        PowerManager.ACQUIRE_CAUSES_WAKEUP or
        PowerManager.ON_AFTER_RELEASE,
      "AtechAlarm:RingingWakeLock"
    ).apply {
      acquire(30 * 60 * 1000L) // 30 min safety timeout
    }
  }

  private fun stopMediaPlayer() {
    try {
      loudnessEnhancer?.release()
    } catch (_: Exception) {
    } finally {
      loudnessEnhancer = null
    }
    try {
      audioTrack?.stop()
      audioTrack?.release()
    } catch (_: Exception) {
    } finally {
      audioTrack = null
    }
    try {
      mediaPlayer?.stop()
      mediaPlayer?.release()
    } catch (_: Exception) {
    } finally {
      mediaPlayer = null
    }
  }

  private fun stopAlarmPlayback() {
    AlarmStateStore.setRingingState(this, false, null, null, false)
    volumeWatchdogHandler.removeCallbacks(volumeWatchdogRunnable)
    volumeWatchdogHandler.removeCallbacks(escalationRunnable)
    volumeWatchdogHandler.removeCallbacks(strobeRunnable)
    toggleTorch(false)
    stopMediaPlayer()
    vibrator?.cancel()
    if (volumeLockReceiverRegistered) {
      try {
        unregisterReceiver(volumeLockReceiver)
      } catch (_: Exception) {
      }
      volumeLockReceiverRegistered = false
    }
    if (wakeLock?.isHeld == true) {
      wakeLock?.release()
    }
    wakeLock = null
  }
}
