import { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import * as IntentLauncher from 'expo-intent-launcher';
import { Ionicons } from '@expo/vector-icons';
import { AlarmEngine, type ProtectionStatus } from '../../modules/alarm-engine';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import { getAppVersionInfo } from '@/services/appInfo';
import { alarmStorage } from '@/services/storage';

const INITIAL_STATUS: ProtectionStatus = {
  canScheduleExactAlarms: false,
  canDrawOverlays: false,
  isIgnoringBatteryOptimizations: false,
  canRequestPackageInstalls: false,
  isAccessibilityEnabled: false,
  isDeviceAdminActive: false,
};

export default function OnboardingScreen() {
  const router = useRouter();
  const [status, setStatus] = useState<ProtectionStatus>(INITIAL_STATUS);
  const [disclosureVisible, setDisclosureVisible] = useState(false);

  const packageUri = `package:${getAppVersionInfo().applicationId}`;

  const refreshStatus = useCallback(async () => {
    const next = await AlarmEngine.getProtectionStatus();
    setStatus(next);
  }, []);

  useEffect(() => {
    void refreshStatus();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshStatus();
      }
    });
    return () => sub.remove();
  }, [refreshStatus]);

  const openAndroidIntent = async (action: string, data?: string) => {
    if (Platform.OS !== 'android') return;
    try {
      await IntentLauncher.startActivityAsync(action, data ? { data } : undefined);
    } catch {
      // Fallback to general app settings if OEM restricts specific action
      await IntentLauncher.startActivityAsync(
        'android.settings.APPLICATION_DETAILS_SETTINGS',
        { data: packageUri }
      );
    }
  };

  const handleFinish = () => {
    alarmStorage.setOnboardingCompleted(true);
    router.replace('/');
  };

  const items = [
    {
      key: 'exact',
      title: 'Exact Alarms',
      description: 'Guarantees alarms fire on the exact second even in Doze mode.',
      icon: 'alarm-outline' as const,
      granted: status.canScheduleExactAlarms,
      onPress: () =>
        openAndroidIntent(
          'android.settings.REQUEST_SCHEDULE_EXACT_ALARM',
          packageUri
        ),
    },
    {
      key: 'overlay',
      title: 'Display Over Other Apps',
      description: 'Allows the full-screen alarm takeover to appear above other apps.',
      icon: 'layers-outline' as const,
      granted: status.canDrawOverlays,
      onPress: () =>
        openAndroidIntent(
          'android.settings.action.MANAGE_OVERLAY_PERMISSION',
          packageUri
        ),
    },
    {
      key: 'battery',
      title: 'Ignore Battery Optimizations',
      description: 'Prevents Android from killing the background alarm service overnight.',
      icon: 'battery-charging-outline' as const,
      granted: status.isIgnoringBatteryOptimizations,
      onPress: () =>
        openAndroidIntent(
          'android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
          packageUri
        ),
    },
    {
      key: 'install',
      title: 'Install Unknown Apps',
      description: 'Enables seamless in-app APK updates downloaded from GitHub Releases.',
      icon: 'cloud-download-outline' as const,
      granted: status.canRequestPackageInstalls,
      onPress: () =>
        openAndroidIntent(
          'android.settings.MANAGE_UNKNOWN_APP_SOURCES',
          packageUri
        ),
    },
    {
      key: 'accessibility',
      title: 'Power Menu Blocker (Accessibility)',
      description: 'Dismisses the system power-off menu while an alarm is actively ringing.',
      icon: 'shield-checkmark-outline' as const,
      granted: status.isAccessibilityEnabled,
      onPress: () => setDisclosureVisible(true),
    },
    {
      key: 'admin',
      title: 'Uninstall Guard (Device Admin)',
      description: 'Prevents uninstalling the app while anti-cheat protection is active.',
      icon: 'lock-closed-outline' as const,
      granted: status.isDeviceAdminActive,
      onPress: async () => {
        if (Platform.OS === 'ios') {
          await AlarmEngine.setIosAppRemovalBlocked(true);
        } else {
          await AlarmEngine.requestDeviceAdmin();
        }
        await refreshStatus();
      },
    },
  ];

  const grantedCount = items.filter((i) => i.granted).length;

  return (
    <>
      <Stack.Screen options={{ title: 'Permissions & Protections' }} />
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.hero}>
            <View style={styles.heroIcon}>
              <Ionicons name="shield-checkmark" size={34} color={COLORS.accent} />
            </View>
            <Text style={styles.heroTitle}>Arm Your Anti-Cheat Guards</Text>
            <Text style={styles.heroSubtitle}>
              Grant these OS permissions so Atech Alarm can ring reliably, block
              shutdown cheats, and install self-hosted GitHub updates.
            </Text>
            <Text style={styles.progressBadge}>
              {grantedCount} / {items.length} Protections Active
            </Text>
          </View>

          <View style={styles.list}>
            {items.map((item) => (
              <Pressable
                key={item.key}
                style={[styles.card, item.granted && styles.cardGranted]}
                onPress={() => {
                  void item.onPress();
                }}
              >
                <View style={styles.cardIcon}>
                  <Ionicons
                    name={item.icon}
                    size={22}
                    color={item.granted ? COLORS.success : COLORS.accent}
                  />
                </View>
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardDesc}>{item.description}</Text>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    item.granted ? styles.pillGranted : styles.pillAction,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      item.granted && styles.statusPillTextGranted,
                    ]}
                  >
                    {item.granted ? 'Active' : 'Enable'}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>

          <Pressable style={styles.doneBtn} onPress={handleFinish}>
            <Text style={styles.doneBtnText}>Continue to Alarms</Text>
          </Pressable>
        </ScrollView>

        {/* Prominent Accessibility Disclosure Modal */}
        <Modal
          visible={disclosureVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setDisclosureVisible(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Accessibility Service Disclosure</Text>
              <Text style={styles.modalBody}>
                Atech Alarm uses Android&apos;s AccessibilityService API strictly to
                detect when the system power-off or restart menu is opened{' '}
                <Text style={styles.bold}>while an alarm is actively ringing</Text>,
                and immediately dismisses that menu so you cannot bypass your
                wake-up mission.
              </Text>
              <Text style={styles.modalBody}>
                • Does NOT read passwords, messages, or screen content.{'\n'}
                • Does NOT collect or transmit any personal data.{'\n'}
                • Remains completely idle whenever no alarm is ringing.
              </Text>

              <View style={styles.modalActions}>
                <Pressable
                  style={styles.modalCancel}
                  onPress={() => setDisclosureVisible(false)}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={styles.modalAccept}
                  onPress={() => {
                    setDisclosureVisible(false);
                    void openAndroidIntent('android.settings.ACCESSIBILITY_SETTINGS');
                  }}
                >
                  <Text style={styles.modalAcceptText}>Open Settings</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: SPACING.lg,
    gap: SPACING.lg,
    paddingBottom: 40,
  },
  hero: {
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
  },
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  heroSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  progressBadge: {
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '800',
  },
  list: {
    gap: SPACING.sm,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  cardGranted: {
    borderColor: COLORS.success,
  },
  cardIcon: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    flex: 1,
  },
  cardTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  cardDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
  },
  pillAction: {
    backgroundColor: COLORS.accent,
  },
  pillGranted: {
    backgroundColor: COLORS.successSoft,
  },
  statusPillText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  statusPillTextGranted: {
    color: COLORS.success,
  },
  doneBtn: {
    backgroundColor: COLORS.accent,
    paddingVertical: 16,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  doneBtnText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '900',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.84)',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  modalBody: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 21,
  },
  bold: {
    color: COLORS.textPrimary,
    fontWeight: '800',
  },
  modalActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  modalCancel: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
  },
  modalCancelText: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  modalAccept: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
  },
  modalAcceptText: {
    color: COLORS.white,
    fontWeight: '800',
  },
});
