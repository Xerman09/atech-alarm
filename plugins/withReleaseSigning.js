const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Configures Android release signing in android/app/build.gradle using
 * environment variables injected by GitHub Actions (or local gradle properties),
 * falling back to debug signing when release keystore env vars are not set.
 */
function withReleaseSigning(config) {
  return withAppBuildGradle(config, (gradleConfig) => {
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

    // Add release signingConfig inside signingConfigs { ... }
    if (contents.includes('signingConfigs {')) {
      contents = contents.replace(
        /signingConfigs\s*\{\s*\n(\s*debug\s*\{[\s\S]*?\n\s*\})/,
        `signingConfigs {\n$1\n${releaseSigningBlock}`
      );
    }

    // Point release buildType to signingConfigs.release when keystore is present
    contents = contents.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
      `$1signingConfig (System.getenv("MYAPP_UPLOAD_STORE_FILE") || project.hasProperty("MYAPP_UPLOAD_STORE_FILE")) ? signingConfigs.release : signingConfigs.debug`
    );

    gradleConfig.modResults.contents = contents;
    return gradleConfig;
  });
}

module.exports = withReleaseSigning;
