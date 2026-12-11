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
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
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

class AlarmForegroundService : Service() {
  companion object {
    const val CHANNEL_ID = "atech_alarm_ringing_channel"
    const val NOTIFICATION_ID = 4401
    const val ACTION_START = "expo.modules.alarmengine.START_ALARM"
    const val ACTION_STOP = "expo.modules.alarmengine.STOP_ALARM"
    private const val VOLUME_CHANGED_ACTION = "android.media.VOLUME_CHANGED_ACTION"
  }

  private var mediaPlayer: MediaPlayer? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private var vibrator: Vibrator? = null
  private var volumeLockReceiverRegistered = false
  private var antiShutdownEnabled = true
  private val volumeWatchdogHandler = Handler(Looper.getMainLooper())
  private val volumeWatchdogRunnable = object : Runnable {
    override fun run() {
      if (AlarmStateStore.isCurrentlyRinging(this@AlarmForegroundService)) {
        forceMaxAlarmVolume()
        volumeWatchdogHandler.postDelayed(this, 500L)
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

    val alarmId = intent?.getStringExtra(AlarmScheduler.EXTRA_ALARM_ID)
      ?: AlarmStateStore.getActiveAlarmId(this)
      ?: "unknown"
    val label = intent?.getStringExtra(AlarmScheduler.EXTRA_ALARM_LABEL)
      ?: AlarmStateStore.getActiveAlarmLabel(this)
      ?: "Wake Up"
    antiShutdownEnabled = intent?.getBooleanExtra(AlarmScheduler.EXTRA_ANTI_SHUTDOWN, true)
      ?: AlarmStateStore.isActiveAntiShutdownEnabled(this)

    AlarmStateStore.setRingingState(this, true, alarmId, label, antiShutdownEnabled)

    createNotificationChannel()
    val notification = buildFullScreenNotification(alarmId, label)
    startForeground(NOTIFICATION_ID, notification)

    acquireWakeLock()
    registerVolumeLock()
    startAlarmAudio()
    startVibration()
    launchRingingActivity(alarmId)

    return START_STICKY
  }

  override fun onDestroy() {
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

  private fun startAlarmAudio() {
    stopMediaPlayer()
    // Always force maximum alarm volume even if the user lowered or muted it
    forceMaxAlarmVolume()

    val alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)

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
        start()
      }
    } catch (_: Exception) {
      // Fallback: keep service alive with vibration even if default ringtone URI is unavailable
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
