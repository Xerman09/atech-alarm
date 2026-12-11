import Foundation

#if canImport(FamilyControls) && canImport(ManagedSettings)
import FamilyControls
import ManagedSettings
#endif

/**
 * iOS Uninstall Guard backed by Screen Time (FamilyControls + ManagedSettings).
 * Prevents removing the app while an alarm is armed when Family Controls
 * authorization has been granted.
 */
final class ScreenTimeGuard {
  static let shared = ScreenTimeGuard()

  private init() {}

  func setAppRemovalBlocked(_ blocked: Bool) async -> Bool {
    #if canImport(FamilyControls) && canImport(ManagedSettings)
    if #available(iOS 16.0, *) {
      do {
        if blocked && AuthorizationCenter.shared.authorizationStatus != .approved {
          try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
        }
        let store = ManagedSettingsStore()
        store.application.denyAppRemoval = blocked
        return true
      } catch {
        return false
      }
    }
    #endif
    return false
  }
}
