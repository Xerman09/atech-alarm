import AVFoundation
import AudioToolbox
import ExpoModulesCore
import UserNotifications

public class AlarmEngineModule: Module {
  private var alarmTimer: Timer?
  private let defaults = UserDefaults.standard
  private let ringingKey = "atech_isCurrentlyRinging"
  private let activeAlarmIdKey = "atech_activeAlarmId"
  private let activeAlarmLabelKey = "atech_activeAlarmLabel"

  public func definition() -> ModuleDefinition {
    Name("AlarmEngine")

    AsyncFunction("scheduleAlarm") { (payload: [String: Any]) -> Bool in
      guard let id = payload["id"] as? String,
            let triggerAtMillis = payload["triggerAtMillis"] as? Double else {
        return false
      }
      let label = (payload["label"] as? String) ?? "Wake Up"
      let triggerDate = Date(timeIntervalSince1970: triggerAtMillis / 1000.0)
      let interval = max(1.0, triggerDate.timeIntervalSinceNow)

      let content = UNMutableNotificationContent()
      content.title = label
      content.body = "Open Brutal Alarm and complete your mission to stop ringing."
      content.sound = UNNotificationSound.defaultCriticalSound(withAudioVolume: 1.0)
      if #available(iOS 15.0, *) {
        content.interruptionLevel = .timeSensitive
      }
      content.userInfo = ["alarmId": id]

      let trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
      let request = UNNotificationRequest(identifier: "alarm_\(id)", content: content, trigger: trigger)
      UNUserNotificationCenter.current().add(request)
      return true
    }

    AsyncFunction("cancelAlarm") { (alarmId: String) -> Bool in
      UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["alarm_\(alarmId)"])
      return true
    }

    AsyncFunction("triggerAlarmNow") { (payload: [String: Any]) -> Bool in
      let id = (payload["id"] as? String) ?? "alarm"
      let label = (payload["label"] as? String) ?? "Wake Up"
      self.defaults.set(true, forKey: self.ringingKey)
      self.defaults.set(id, forKey: self.activeAlarmIdKey)
      self.defaults.set(label, forKey: self.activeAlarmLabelKey)
      self.startBackgroundAlarmAudio()
      return true
    }

    AsyncFunction("stopAlarm") { () -> Bool in
      self.stopBackgroundAlarmAudio()
      self.defaults.set(false, forKey: self.ringingKey)
      self.defaults.removeObject(forKey: self.activeAlarmIdKey)
      self.defaults.removeObject(forKey: self.activeAlarmLabelKey)
      return true
    }

    AsyncFunction("snoozeAlarm") { (alarmId: String, snoozeMinutes: Int, label: String) -> Bool in
      self.stopBackgroundAlarmAudio()
      self.defaults.set(false, forKey: self.ringingKey)

      let content = UNMutableNotificationContent()
      content.title = "\(label) (Snoozed)"
      content.body = "Time to wake up!"
      content.sound = UNNotificationSound.defaultCriticalSound(withAudioVolume: 1.0)
      if #available(iOS 15.0, *) {
        content.interruptionLevel = .timeSensitive
      }
      let trigger = UNTimeIntervalNotificationTrigger(
        timeInterval: TimeInterval(max(1, snoozeMinutes) * 60),
        repeats: false
      )
      let request = UNNotificationRequest(identifier: "alarm_\(alarmId)", content: content, trigger: trigger)
      UNUserNotificationCenter.current().add(request)
      return true
    }

    AsyncFunction("getNativeRingingState") { () -> [String: Any?] in
      return [
        "isCurrentlyRinging": self.defaults.bool(forKey: self.ringingKey),
        "activeAlarmId": self.defaults.string(forKey: self.activeAlarmIdKey),
        "activeAlarmLabel": self.defaults.string(forKey: self.activeAlarmLabelKey)
      ]
    }

    AsyncFunction("scheduleWakeUpCheck") { (alarmId: String, label: String, delayMinutes: Int) -> Bool in
      let content = UNMutableNotificationContent()
      content.title = "Are you awake?"
      content.body = "Tap to confirm you are awake for \"\(label)\"."
      content.sound = UNNotificationSound.defaultCriticalSound(withAudioVolume: 1.0)
      if #available(iOS 15.0, *) {
        content.interruptionLevel = .timeSensitive
      }
      let trigger = UNTimeIntervalNotificationTrigger(
        timeInterval: TimeInterval(max(1, delayMinutes) * 60),
        repeats: false
      )
      let request = UNNotificationRequest(identifier: "wakeup_\(alarmId)", content: content, trigger: trigger)
      UNUserNotificationCenter.current().add(request)
      return true
    }

    AsyncFunction("cancelWakeUpCheck") { (alarmId: String) -> Bool in
      UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["wakeup_\(alarmId)"])
      return true
    }

    AsyncFunction("getProtectionStatus") { () -> [String: Bool] in
      return [
        "canScheduleExactAlarms": true,
        "canDrawOverlays": true,
        "isIgnoringBatteryOptimizations": true,
        "canRequestPackageInstalls": true,
        "isAccessibilityEnabled": false,
        "isDeviceAdminActive": false
      ]
    }

    AsyncFunction("requestDeviceAdmin") { () -> Bool in
      return false
    }

    AsyncFunction("setIosAppRemovalBlocked") { (blocked: Bool) async -> Bool in
      return await ScreenTimeGuard.shared.setAppRemovalBlocked(blocked)
    }

    AsyncFunction("playJumpscareSound") { () -> Bool in
      DispatchQueue.main.async {
        AudioServicesPlaySystemSound(1304)
        AudioServicesPlaySystemSound(kSystemSoundID_Vibrate)
      }
      return true
    }

    AsyncFunction("previewTone") { (_: String) -> Bool in
      DispatchQueue.main.async {
        AudioServicesPlaySystemSound(1005)
      }
      return true
    }
  }

  private func startBackgroundAlarmAudio() {
    DispatchQueue.main.async {
      do {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playback, mode: .default, options: [.duckOthers])
        try session.setActive(true)
      } catch {
        // Ignore audio session error on simulator
      }

      self.alarmTimer?.invalidate()
      self.alarmTimer = Timer.scheduledTimer(withTimeInterval: 1.5, repeats: true) { _ in
        AudioServicesPlaySystemSound(1005)
        AudioServicesPlaySystemSound(kSystemSoundID_Vibrate)
      }
    }
  }

  private func stopBackgroundAlarmAudio() {
    DispatchQueue.main.async {
      self.alarmTimer?.invalidate()
      self.alarmTimer = nil
      try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
  }
}
