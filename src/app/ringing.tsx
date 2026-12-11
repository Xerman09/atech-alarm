import { useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ChallengeContainer } from '@/components/challenges/ChallengeContainer';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import { alarmService } from '@/services/alarmService';
import { alarmStorage } from '@/services/storage';
import { CHALLENGE_META } from '@/utils/alarmTime';

export default function RingingScreen() {
  const router = useRouter();
  const { alarmId } = useLocalSearchParams<{ alarmId?: string }>();
  const [now, setNow] = useState(() => new Date());
  const [challengeStarted, setChallengeStarted] = useState(false);

  const alarm = useMemo(() => {
    const targetId = alarmId || alarmStorage.getRingingState().activeAlarmId;
    return targetId ? alarmStorage.getAlarmById(targetId) : undefined;
  }, [alarmId]);

  const [snoozeCount, setSnoozeCount] = useState(alarm?.snoozeCount ?? 0);

  // Block Android hardware back button while ringing
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const maxSnoozes = alarm?.maxSnoozes ?? 0;
  const remainingSnoozes = Math.max(0, maxSnoozes - snoozeCount);
  const canSnooze = remainingSnoozes > 0;

  const hours = now.getHours();
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? 'PM' : 'AM';

  const handleSnooze = async () => {
    if (!canSnooze || !alarm) return;
    setSnoozeCount((prev) => prev + 1);
    await alarmService.snoozeActiveAlarm(alarm);
    router.replace('/');
  };

  const handleChallengeComplete = async () => {
    await alarmService.stopActiveAlarm(alarm);
    router.replace('/');
  };

  const handleDismissPress = async () => {
    if (alarm && alarm.challengeType !== 'NONE') {
      setChallengeStarted(true);
      return;
    }
    await handleChallengeComplete();
  };

  const challengeMeta = alarm ? CHALLENGE_META[alarm.challengeType] : CHALLENGE_META.NONE;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.topBadges}>
          {alarm?.antiShutdownEnabled ? (
            <View style={styles.guardBadge}>
              <Ionicons name="shield-checkmark" size={16} color={COLORS.success} />
              <Text style={styles.guardText}>ANTI-SHUTDOWN & VOLUME LOCK ACTIVE</Text>
            </View>
          ) : null}
        </View>

        {challengeStarted && alarm ? (
          <ScrollView
            contentContainerStyle={styles.challengeScroll}
            keyboardShouldPersistTaps="handled"
          >
            <ChallengeContainer
              alarm={alarm}
              onComplete={() => {
                void handleChallengeComplete();
              }}
            />
          </ScrollView>
        ) : (
          <>
            <View style={styles.clockSection}>
              <Text style={styles.ringingTag}>ALARM RINGING</Text>
              <View style={styles.clockRow}>
                <Text style={styles.clockDigits}>
                  {displayHour}:{minutes}
                </Text>
                <Text style={styles.clockPeriod}>{period}</Text>
              </View>
              <Text style={styles.alarmLabel}>{alarm?.label ?? 'Wake Up'}</Text>
            </View>

            <View style={styles.actionsSection}>
              <Pressable
                style={[styles.snoozeBtn, !canSnooze && styles.snoozeBtnDisabled]}
                onPress={() => {
                  void handleSnooze();
                }}
                disabled={!canSnooze}
              >
                <Ionicons
                  name="bed-outline"
                  size={22}
                  color={canSnooze ? COLORS.textPrimary : COLORS.textMuted}
                />
                <Text
                  style={[
                    styles.snoozeBtnText,
                    !canSnooze && styles.snoozeBtnTextDisabled,
                  ]}
                >
                  {canSnooze
                    ? `Snooze ${alarm?.snoozeMinutes ?? 5}m (${remainingSnoozes} left)`
                    : 'No Snoozes Remaining'}
                </Text>
              </Pressable>

              <Pressable
                style={styles.dismissBtn}
                onPress={() => {
                  void handleDismissPress();
                }}
              >
                <Ionicons
                  name={challengeMeta.icon as keyof typeof Ionicons.glyphMap}
                  size={26}
                  color={COLORS.white}
                />
                <Text style={styles.dismissBtnText}>
                  {alarm && alarm.challengeType !== 'NONE'
                    ? `Start ${challengeMeta.shortLabel} Mission`
                    : 'Dismiss Alarm'}
                </Text>
              </Pressable>
            </View>
          </>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: SPACING.lg,
  },
  flex: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topBadges: {
    alignItems: 'center',
    minHeight: 36,
  },
  guardBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: COLORS.success,
  },
  guardText: {
    color: COLORS.success,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  challengeScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: SPACING.md,
  },
  clockSection: {
    alignItems: 'center',
    gap: SPACING.sm,
  },
  ringingTag: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 3,
  },
  clockRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  clockDigits: {
    fontSize: 82,
    fontWeight: '900',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  clockPeriod: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.accent,
  },
  alarmLabel: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  actionsSection: {
    gap: SPACING.md,
    paddingBottom: SPACING.md,
  },
  snoozeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 18,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  snoozeBtnDisabled: {
    opacity: 0.45,
  },
  snoozeBtnText: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
  },
  snoozeBtnTextDisabled: {
    color: COLORS.textMuted,
  },
  dismissBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 22,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.accent,
  },
  dismissBtnText: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: '900',
  },
});
