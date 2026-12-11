package expo.modules.alarmengine

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.net.Uri
import android.view.accessibility.AccessibilityEvent

/**
 * Software Power Menu Blocker:
 * Monitors TYPE_WINDOW_STATE_CHANGED strictly while an alarm is actively ringing
 * with Anti-Shutdown enabled. When the system power/restart dialog appears,
 * immediately dismisses it and returns to the ringing screen.
 */
class AlarmAccessibilityService : AccessibilityService() {
  companion object {
    private val SYSTEM_POWER_PACKAGES = setOf(
      "android",
      "com.android.systemui",
      "com.samsung.android.globalactions",
      "com.miui.powerkeeper",
      "com.coloros.powermenu"
    )

    private val POWER_CLASS_KEYWORDS = listOf(
      "globalactions",
      "powerdialog",
      "powermenu",
      "shutdown",
      "reboot",
      "actionsdialog"
    )
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event == null || event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
      return
    }

    if (!AlarmStateStore.isCurrentlyRinging(this) ||
      !AlarmStateStore.isActiveAntiShutdownEnabled(this)
    ) {
      return
    }

    val packageName = event.packageName?.toString()?.lowercase() ?: return
    val className = event.className?.toString()?.lowercase() ?: ""
    val eventText = event.text?.joinToString(" ")?.lowercase() ?: ""

    val isSystemPackage = SYSTEM_POWER_PACKAGES.contains(packageName)
    val looksLikePowerMenu = POWER_CLASS_KEYWORDS.any { keyword ->
      className.contains(keyword) || eventText.contains(keyword)
    } || eventText.contains("power off") || eventText.contains("restart")

    if (isSystemPackage && looksLikePowerMenu) {
      performGlobalAction(GLOBAL_ACTION_BACK)
      performGlobalAction(GLOBAL_ACTION_HOME)

      val alarmId = AlarmStateStore.getActiveAlarmId(this) ?: ""
      val launchIntent = Intent(
        Intent.ACTION_VIEW,
        Uri.parse("atechalarm://ringing?alarmId=${Uri.encode(alarmId)}")
      ).apply {
        setPackage(this@AlarmAccessibilityService.packageName)
        addFlags(
          Intent.FLAG_ACTIVITY_NEW_TASK or
            Intent.FLAG_ACTIVITY_CLEAR_TOP or
            Intent.FLAG_ACTIVITY_SINGLE_TOP
        )
      }
      try {
        startActivity(launchIntent)
      } catch (_: Exception) {
        // Already dismissed power menu with BACK/HOME
      }
    }
  }

  override fun onInterrupt() {
    // No persistent resources to release
  }
}
