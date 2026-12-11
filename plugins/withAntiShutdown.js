const { withAndroidManifest } = require('expo/config-plugins');

/**
 * Ensures required anti-shutdown, boot persistence, overlay, and battery
 * optimization permissions are present in the generated app AndroidManifest.xml.
 */
function withAntiShutdown(config) {
  return withAndroidManifest(config, (manifestConfig) => {
    const manifest = manifestConfig.modResults.manifest;
    if (!manifest['uses-permission']) {
      manifest['uses-permission'] = [];
    }

    const requiredPermissions = [
      'android.permission.RECEIVE_BOOT_COMPLETED',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
      'android.permission.SCHEDULE_EXACT_ALARM',
      'android.permission.USE_FULL_SCREEN_INTENT',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
      'android.permission.POST_NOTIFICATIONS',
    ];

    const existing = new Set(
      manifest['uses-permission'].map((item) => item.$?.['android:name'])
    );

    for (const permission of requiredPermissions) {
      if (!existing.has(permission)) {
        manifest['uses-permission'].push({
          $: { 'android:name': permission },
        });
      }
    }

    return manifestConfig;
  });
}

module.exports = withAntiShutdown;
