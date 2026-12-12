package expo.modules.alarmengine

import android.app.admin.DeviceAdminReceiver
import android.content.Context
import android.content.Intent

/**
 * Uninstall Guard:
 * While active as a Device Administrator, Android prevents uninstalling
 * Atech Alarm unless the user explicitly deactivates it first.
 */
class AlarmDeviceAdminReceiver : DeviceAdminReceiver() {
  override fun onDisableRequested(context: Context, intent: Intent): CharSequence {
    return if (AlarmStateStore.isCurrentlyRinging(context)) {
      "An alarm is currently ringing! Complete your wake-up mission before disabling Uninstall Guard."
    } else {
      "Disabling Device Admin will allow Brutal Alarm to be uninstalled."
    }
  }
}
