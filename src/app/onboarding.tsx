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
  const [helpVisible, setHelpVisible] = useState(false);

  const packageUri = `package:${getAppVersionInfo().applicationId}`;

  const refreshStatus = useCallback(async () => {
    const next = await AlarmEngine.getProtectionStatus();
    setStatus(next);
  }, []);

  useEffect(() => {
    void refreshStatus();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshStatus();
    });
    return () => sub.remove();
  }, [refreshStatus]);

  const openAndroidIntent = async (action: string, data?: string) => {
    if (Platform.OS !== 'android') return;
    try {
      await IntentLauncher.startActivityAsync(
        action,
        data ? { data } : undefined
      );
    } catch {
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
      index: '01',
      key: 'exact',
      title: 'Exact Alarms',
      description: 'Fires on the exact second even in Android Doze mode.',
      granted: status.canScheduleExactAlarms,
      onPress: () =>
        openAndroidIntent(
          'android.settings.REQUEST_SCHEDULE_EXACT_ALARM',
          packageUri
        ),
    },
    {
      index: '02',
      key: 'overlay',
      title: 'Display Over Other Apps',
      description: 'Allows full-screen alarm takeover above other apps.',
      granted: status.canDrawOverlays,
      onPress: () =>
        openAndroidIntent(
          'android.settings.action.MANAGE_OVERLAY_PERMISSION',
          packageUri
        ),
    },
    {
      index: '03',
      key: 'battery',
      title: 'Unrestricted Battery',
      description: 'Stops the OS from killing the alarm engine overnight.',
      granted: status.isIgnoringBatteryOptimizations,
      onPress: () =>
        openAndroidIntent(
          'android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
          packageUri
        ),
    },
    {
      index: '04',
      key: 'install',
      title: 'Install Unknown Apps',
      description: 'Required for in-app APK updates from GitHub Releases.',
      granted: status.canRequestPackageInstalls,
      onPress: () =>
        openAndroidIntent(
          'android.settings.MANAGE_UNKNOWN_APP_SOURCES',
          packageUri
        ),
    },
    {
      index: '05',
      key: 'accessibility',
      title: 'Power Menu Blocker',
      description: 'Dismisses shutdown dialog while an alarm is ringing.',
      granted: status.isAccessibilityEnabled,
      onPress: () => setDisclosureVisible(true),
    },
    {
      index: '06',
      key: 'admin',
      title: 'Uninstall Guard',
      description: 'Blocks removing the app while protection is active.',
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
  const pct = Math.round((grantedCount / items.length) * 100);

  return (
    <>
      <Stack.Screen
        options={{
          title: 'SYSTEM GUARDS',
          headerTitleStyle: {
            fontSize: 13,
            fontWeight: '800',
            color: COLORS.textPrimary,
          },
        }}
      />
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.summaryBlock}>
            <View style={styles.summaryTop}>
              <Text style={styles.summaryKicker}>PROTECTION READINESS</Text>
              <Text style={styles.summaryFraction}>
                {grantedCount} / {items.length}
              </Text>
            </View>
            <View style={styles.meterTrack}>
              <View style={[styles.meterFill, { width: `${pct}%` }]} />
            </View>
            <Text style={styles.summaryNote}>
              Enable these OS permissions so alarms cannot be silenced,
              throttled, or bypassed.
            </Text>
          </View>

          <View style={styles.listSurface}>
            {items.map((item, idx) => (
              <View key={item.key}>
                <Pressable
                  style={({ pressed }) => [
                    styles.row,
                    pressed && styles.rowPressed,
                  ]}
                  onPress={() => {
                    void item.onPress();
                  }}
                >
                  <Text style={styles.rowIndex}>{item.index}</Text>
                  <View style={styles.rowBody}>
                    <Text style={styles.rowTitle}>{item.title}</Text>
                    <Text style={styles.rowDesc}>{item.description}</Text>
                  </View>
                  <View
                    style={[
                      styles.statusTag,
                      item.granted
                        ? styles.statusTagActive
                        : styles.statusTagAction,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusTagText,
                        item.granted && styles.statusTagTextActive,
                      ]}
                    >
                      {item.granted ? 'ACTIVE' : 'ENABLE'}
                    </Text>
                  </View>
                </Pressable>
                {idx < items.length - 1 ? (
                  <View style={styles.rowDivider} />
                ) : null}
              </View>
            ))}
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.helpCard,
              pressed && styles.rowPressed,
            ]}
            onPress={() => setHelpVisible(true)}
          >
            <View style={styles.rowBody}>
              <Text style={styles.helpKicker}>ANDROID 13+ SIDELOAD HELP</Text>
              <Text style={styles.rowTitle}>
                Blocked or &ldquo;Restricted setting&rdquo;?
              </Text>
              <Text style={styles.rowDesc}>
                Step-by-step fix for Play Protect &amp; Restricted Accessibility
                settings.
              </Text>
            </View>
            <Text style={styles.helpAction}>GUIDE →</Text>
          </Pressable>

          <Pressable style={styles.doneBtn} onPress={handleFinish}>
            <Text style={styles.doneBtnText}>DONE</Text>
          </Pressable>
        </ScrollView>

        <Modal
          visible={helpVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setHelpVisible(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalKicker}>SIDELOAD &amp; RESTRICTED SETTINGS</Text>
              <Text style={styles.modalTitle}>Unlock Power Menu Blocker</Text>
              <Text style={styles.modalBody}>
                Android 13+ locks Accessibility for APKs installed outside the
                Play Store. To unlock it:
              </Text>
              <Text style={styles.modalList}>
                1. Tap &ldquo;Open App Info&rdquo; below.{'\n'}
                2. Tap the ⋮ menu (top-right corner).{'\n'}
                3. Tap &ldquo;Allow restricted settings&rdquo; and confirm your PIN.{'\n'}
                4. Return here and enable Power Menu Blocker.
              </Text>
              <Text style={styles.modalBody}>
                If Play Protect blocks future in-app updates, tap &ldquo;More
                details → Install anyway&rdquo;.
              </Text>

              <View style={styles.modalActions}>
                <Pressable
                  style={styles.modalCancel}
                  onPress={() => setHelpVisible(false)}
                >
                  <Text style={styles.modalCancelText}>CLOSE</Text>
                </Pressable>
                <Pressable
                  style={styles.modalAccept}
                  onPress={() => {
                    setHelpVisible(false);
                    void openAndroidIntent(
                      'android.settings.APPLICATION_DETAILS_SETTINGS',
                      packageUri
                    );
                  }}
                >
                  <Text style={styles.modalAcceptText}>OPEN APP INFO</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        <Modal
          visible={disclosureVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setDisclosureVisible(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalKicker}>ACCESSIBILITY DISCLOSURE</Text>
              <Text style={styles.modalTitle}>Power Menu Blocker</Text>
              <Text style={styles.modalBody}>
                Brutal Alarm uses Android&apos;s AccessibilityService strictly to
                detect when the system power-off or restart dialog opens while
                an alarm is actively ringing, and immediately dismisses it.
              </Text>
              <Text style={styles.modalList}>
                — Never reads passwords, messages, or screen content.{'\n'}
                — Never collects or transmits personal data.{'\n'}
                — Remains idle whenever no alarm is ringing.
              </Text>

              <View style={styles.modalActions}>
                <Pressable
                  style={styles.modalCancel}
                  onPress={() => setDisclosureVisible(false)}
                >
                  <Text style={styles.modalCancelText}>CANCEL</Text>
                </Pressable>
                <Pressable
                  style={styles.modalAccept}
                  onPress={() => {
                    setDisclosureVisible(false);
                    void openAndroidIntent(
                      'android.settings.ACCESSIBILITY_SETTINGS'
                    );
                  }}
                >
                  <Text style={styles.modalAcceptText}>OPEN SETTINGS</Text>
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
    gap: 24,
    paddingBottom: 44,
  },
  summaryBlock: {
    gap: 10,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  summaryKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.8,
    color: COLORS.textMuted,
  },
  summaryFraction: {
    fontSize: 22,
    fontWeight: '300',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  meterTrack: {
    height: 4,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
  },
  meterFill: {
    height: '100%',
    backgroundColor: COLORS.accent,
  },
  summaryNote: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  listSurface: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  rowPressed: {
    backgroundColor: COLORS.surfaceElevated,
  },
  rowDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginLeft: 48,
  },
  rowIndex: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
    width: 20,
  },
  rowBody: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  rowDesc: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
    lineHeight: 17,
  },
  statusTag: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.xs,
  },
  statusTagAction: {
    backgroundColor: COLORS.accent,
  },
  statusTagActive: {
    backgroundColor: COLORS.successSoft,
  },
  statusTagText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
    color: COLORS.white,
  },
  statusTagTextActive: {
    color: COLORS.success,
  },
  doneBtn: {
    backgroundColor: COLORS.textPrimary,
    paddingVertical: 16,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  helpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 16,
  },
  helpKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.6,
    color: COLORS.accent,
    marginBottom: 3,
  },
  helpAction: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.4,
    color: COLORS.textPrimary,
  },
  doneBtnText: {
    color: COLORS.black,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.86)',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.lg,
    gap: 12,
  },
  modalKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.8,
    color: COLORS.accent,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  modalBody: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 21,
  },
  modalList: {
    fontSize: 13,
    color: COLORS.textMuted,
    lineHeight: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  modalCancel: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
  },
  modalCancelText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  modalAccept: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
  },
  modalAcceptText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
});
