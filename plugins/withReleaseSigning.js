const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

/**
 * 1. Configures Android release signing in android/app/build.gradle using
 *    environment variables injected by GitHub Actions (or local gradle properties),
 *    falling back to debug signing when release keystore env vars are not set.
 * 2. Enables R8 minification, resource shrinking, PNG crunching, compressed JNI
 *    packaging, and phone-only ABIs to keep the release APK compact.
 */
function withReleaseSigning(config) {
  config = withGradleProperties(config, (gradleProps) => {
    const overrides = {
      'android.enableMinifyInReleaseBuilds': 'true',
      'android.enableShrinkResourcesInReleaseBuilds': 'true',
      'android.enablePngCrunchInReleaseBuilds': 'true',
      'expo.useLegacyPackaging': 'true',
      'expo.gif.enabled': 'false',
      'expo.webp.enabled': 'false',
      'expo.webp.animated': 'false',
      reactNativeArchitectures: 'arm64-v8a',
    };

    for (const [key, value] of Object.entries(overrides)) {
      const existing = gradleProps.modResults.find(
        (item) => item.type === 'property' && item.key === key
      );
      if (existing) {
        existing.value = value;
      } else {
        gradleProps.modResults.push({
          type: 'property',
          key,
          value,
        });
      }
    }

    return gradleProps;
  });

  config = withAppBuildGradle(config, (gradleConfig) => {
    let contents = gradleConfig.modResults.contents;

    if (contents.includes('MYAPP_UPLOAD_STORE_FILE')) {
      return gradleConfig;
    }

    const releaseSigningBlock = `        release {
            if (System.getenv("MYAPP_UPLOAD_STORE_FILE")) {
                storeFile file(System.getenv("MYAPP_UPLOAD_STORE_FILE"))
                storePassword System.getenv("MYAPP_UPLOAD_STORE_PASSWORD")
                keyAlias System.getenv("MYAPP_UPLOAD_KEY_ALIAS")
                keyPassword System.getenv("MYAPP_UPLOAD_KEY_PASSWORD")
            } else if (project.hasProperty("MYAPP_UPLOAD_STORE_FILE")) {
                storeFile file(MYAPP_UPLOAD_STORE_FILE)
                storePassword MYAPP_UPLOAD_STORE_PASSWORD
                keyAlias MYAPP_UPLOAD_KEY_ALIAS
                keyPassword MYAPP_UPLOAD_KEY_PASSWORD
            }
        }`;

    if (contents.includes('signingConfigs {')) {
      contents = contents.replace(
        /signingConfigs\s*\{\s*\n(\s*debug\s*\{[\s\S]*?\n\s*\})/,
        `signingConfigs {\n$1\n${releaseSigningBlock}`
      );
    }

    const releaseSigningAssignment = `if (System.getenv("MYAPP_UPLOAD_STORE_FILE") || project.hasProperty("MYAPP_UPLOAD_STORE_FILE")) {
                signingConfig signingConfigs.release
            } else {
                signingConfig signingConfigs.debug
            }`;

    contents = contents.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
      `$1${releaseSigningAssignment}`
    );

    gradleConfig.modResults.contents = contents;
    return gradleConfig;
  });

  return config;
}

module.exports = withReleaseSigning;
