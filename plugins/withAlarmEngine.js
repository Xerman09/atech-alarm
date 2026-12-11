const {
  withInfoPlist,
  withMainActivity,
} = require('expo/config-plugins');

/**
 * Configures native lock-screen wake behavior on Android MainActivity
 * (setShowWhenLocked + setTurnScreenOn) and iOS background audio mode.
 */
function withAlarmEngine(config) {
  config = withInfoPlist(config, (plistConfig) => {
    const modes = new Set(plistConfig.modResults.UIBackgroundModes || []);
    modes.add('audio');
    plistConfig.modResults.UIBackgroundModes = Array.from(modes);
    return plistConfig;
  });

  config = withMainActivity(config, (activityConfig) => {
    let contents = activityConfig.modResults.contents;

    if (!contents.includes('setShowWhenLocked(true)')) {
      if (!contents.includes('import android.view.WindowManager')) {
        contents = contents.replace(
          'import android.os.Bundle',
          'import android.os.Bundle\nimport android.view.WindowManager'
        );
      }

      const lockScreenSnippet = `    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(
        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
          WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
      )
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)`;

      contents = contents.replace(
        /super\.onCreate\(null\)/,
        `super.onCreate(null)\n${lockScreenSnippet}`
      );
    }

    activityConfig.modResults.contents = contents;
    return activityConfig;
  });

  return config;
}

module.exports = withAlarmEngine;
