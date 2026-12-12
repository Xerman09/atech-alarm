package expo.modules.alarmengine

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.net.Uri
import android.view.accessibility.AccessibilityEvent

/**
 * Software Power Menu Blocker + App-Switch / Recent-Apps Lock:
 * Monitors TYPE_WINDOW_STATE_CHANGED strictly while an alarm is actively ringing
 * with Anti-Shutdown enabled.
 * 1. Dismisses the system power-off/restart dialog immediately.
 * 2. Snaps the user back to Brutal Alarm if they press Home, Recents, or open
 *    Android Settings (e.g. to force-stop the app), while allowing IME keyboards
 *    and emergency dialers.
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

    private val BLOCKED_ESCAPE_PACKAGES = setOf(
      "com.android.settings",
      "com.transsion.hilauncher",
      "com.transsion.xlauncher",
      "com.sec.android.app.launcher",
      "com.google.android.apps.nexuslauncher",
      "com.miui.home",
      "com.android.launcher3",
      "com.oppo.launcher",
      "com.oneplus.launcher"
    )

    private val ALLOWED_SYSTEM_KEYWORDS = listOf(
      "inputmethod",
      "keyboard",
      "gboard",
      "swiftkey",
      "dialer",
      "telecom",
      "incallui",
      "camera"
    )
  }

  private var lastSnapBackAt = 0L

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event == null || event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
      return
    }

    if (!AlarmStateStore.isCurrentlyRinging(this) ||
      !AlarmStateStore.isActiveAntiShutdownEnabled(this)
    ) {
      return
    }

    val pkg = event.packageName?.toString()?.lowercase() ?: return
    val ownPkg = this.packageName.lowercase()
    if (pkg == ownPkg) return

    val className = event.className?.toString()?.lowercase() ?: ""
    val eventText = event.text?.joinToString(" ")?.lowercase() ?: ""

    // 1. Power / Restart menu interception
    val isSystemPackage = SYSTEM_POWER_PACKAGES.contains(pkg)
    val looksLikePowerMenu = POWER_CLASS_KEYWORDS.any { keyword ->
      className.contains(keyword) || eventText.contains(keyword)
    } || eventText.contains("power off") || eventText.contains("restart")

    if (isSystemPackage && looksLikePowerMenu) {
      performGlobalAction(GLOBAL_ACTION_BACK)
      performGlobalAction(GLOBAL_ACTION_HOME)
      relaunchRingingScreen()
      return
    }

    // Never block keyboards, phone calls, or camera permissions
    if (ALLOWED_SYSTEM_KEYWORDS.any { pkg.contains(it) }) {
      return
    }

    // 2. App-Switch / Recents / Settings escape interception
    val isRecents = className.contains("recents") || className.contains("overview")
    val isBlockedEscape =
      BLOCKED_ESCAPE_PACKAGES.contains(pkg) ||
        pkg.contains("launcher") ||
        pkg.contains("settings") ||
        isRecents

    if (isBlockedEscape) {
      val now = System.currentTimeMillis()
      if (now - lastSnapBackAt >= 350L) {
        lastSnapBackAt = now
        if (isRecents) {
          performGlobalAction(GLOBAL_ACTION_BACK)
        }
        relaunchRingingScreen()
      }
    }
  }

  private fun relaunchRingingScreen() {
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
      // Ignore if OEM temporarily throttles background activity launch
    }
  }

  override fun onInterrupt() {
    // No persistent resources to release
  }
}
