# Brutal Alarm — Anti-Shutdown Challenge Alarm App

A React Native (**Expo CNG / Development Build**) alarm clock designed to prevent oversleeping by gating dismissal behind wake-up missions and Android/iOS anti-cheat protections, with automated signed APK builds and in-app updates via GitHub Releases.

## Core Features

- **Wake-Up Missions:** Math Equations, Shake Mission (accelerometer vector magnitude), Barcode/QR Scan (with 100-character emergency typing fallback), and Typing Challenge (copy/paste disabled).
- **Native Alarm Engine (`modules/alarm-engine/`):**
  - Android: `AlarmManager.setAlarmClock()`, `ForegroundService` (`mediaPlayback`), `AudioManager.STREAM_ALARM` playback over Silent/DND, lock-screen `FullScreenIntent`, hardware Volume Lock, and 5–10 minute Wake-Up Check fallback.
  - iOS: Background `AVAudioSession` playback, Critical/Time-Sensitive alerts, and `FamilyControls` / `ManagedSettings` app-removal guard.
- **Anti-Shutdown & Reboot Persistence:**
  - `AlarmAccessibilityService` dismisses the Android power menu while an alarm is actively ringing.
  - `AlarmDeviceAdminReceiver` blocks uninstalling while protection is active.
  - `BootReceiver` (`BOOT_COMPLETED` + `LOCKED_BOOT_COMPLETED`) reschedules alarms and resumes ringing immediately after a forced hardware reboot.
- **Self-Hosted In-App Updates:** Checks GitHub Releases on launch (skipped while an alarm is ringing), compares semver tags, downloads the signed `.apk` with progress tracking, and launches Android's package installer.

## Local Development Build

Because this app includes custom Kotlin/Swift native modules and Accessibility/Device Admin services, use a **Development Build** (not Expo Go):

```bash
npm install
npx expo prebuild --platform android --clean
npx expo run:android
```

## Automated Signed APK Releases (GitHub Actions)

Add the following Repository Secrets in GitHub (`Settings → Secrets and variables → Actions`):

| Secret | Description |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded release `.keystore` file (`base64 -w 0 release.keystore`) |
| `KEY_ALIAS` | Key alias inside the keystore |
| `STORE_PASSWORD` | Keystore password |
| `KEY_PASSWORD` | Key password |

To publish a new release and trigger the in-app update popup for existing users:

1. Bump `expo.version` and `expo.android.versionCode` in `app.json`.
2. Commit and push a version tag:
   ```bash
   git tag v1.1.0
   git push origin v1.1.0
   ```
   Include `[FORCE]` in the GitHub Release notes to hide the **Later** button in the in-app update modal.
