import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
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
  const pulseAnim = useRef(new Animated.Value(0.35)).current;

  const alarm = useMemo(() => {
    const targetId = alarmId || alarmStorage.getRingingState().activeAlarmId;
    return targetId ? alarmStorage.getAlarmById(targetId) : undefined;
  }, [alarmId]);

  const [snoozeCount, setSnoozeCount] = useState(alarm?.snoozeCount ?? 0);
  const [accountabilitySent, setAccountabilitySent] = useState(false);

  // Trigger backup friend SMS alert if alarm stays un-dismissed past grace delay
  useEffect(() => {
    const phone = alarm?.accountabilityPhone?.trim();
    if (!phone || accountabilitySent) return;
    const delayMs = (alarm?.accountabilityDelayMinutes ?? 3) * 60_000;
    const timer = setTimeout(() => {
      setAccountabilitySent(true);
      const body = encodeURIComponent(
        `BRUTAL ALARM ALERT: I still haven't woken up for "${alarm?.label ?? 'my alarm'}" after ${alarm?.accountabilityDelayMinutes ?? 3} minutes! Call me!`
      );
      const separator = Platform.OS === 'ios' ? '&' : '?';
      void Linking.openURL(`sms:${phone}${separator}body=${body}`);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [alarm, accountabilitySent]);

  // Block Android hardware back button while ringing
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => true
    );
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.3,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  const maxSnoozes = alarm?.maxSnoozes ?? 0;
  const remainingSnoozes = Math.max(0, maxSnoozes - snoozeCount);
  const canSnooze = remainingSnoozes > 0;

  const hours = now.getHours();
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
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

  const challengeMeta = alarm
    ? CHALLENGE_META[alarm.challengeType]
    : CHALLENGE_META.NONE;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Live Signal Strip */}
        <View style={styles.signalStrip}>
          <Animated.View
            style={[styles.signalDot, { opacity: pulseAnim }]}
          />
          <Text style={styles.signalText}>
            MAX VOLUME LOCKED
            {alarm?.antiShutdownEnabled ? '  ·  ANTI-SHUTDOWN ARMED' : ''}
            {alarm?.accountabilityPhone ? '  ·  SMS GUARD' : ''}
          </Text>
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
            <View style={styles.clockStage}>
              <Text style={styles.alarmLabel}>
                {(alarm?.label ?? 'WAKE UP').toUpperCase()}
              </Text>
              <Text style={styles.clockDigits}>
                {displayHour}:{minutes}
              </Text>
              <View style={styles.subClockRow}>
                <Text style={styles.secondsDigits}>:{seconds}</Text>
                <Text style={styles.periodTag}>{period}</Text>
              </View>
            </View>

            <View style={styles.controls}>
              <Pressable
                style={({ pressed }) => [
                  styles.snoozeBtn,
                  !canSnooze && styles.snoozeDisabled,
                  pressed && canSnooze && styles.btnPressed,
                ]}
                onPress={() => {
                  void handleSnooze();
                }}
                disabled={!canSnooze}
              >
                <Text
                  style={[
                    styles.snoozeText,
                    !canSnooze && styles.snoozeTextDisabled,
                  ]}
                >
                  {canSnooze
                    ? `SNOOZE ${alarm?.snoozeMinutes ?? 5}M  ·  ${remainingSnoozes} LEFT`
                    : 'SNOOZE EXHAUSTED'}
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.dismissBtn,
                  pressed && styles.btnPressed,
                ]}
                onPress={() => {
                  void handleDismissPress();
                }}
              >
                <Text style={styles.dismissText}>
                  {alarm && alarm.challengeType !== 'NONE'
                    ? `START ${challengeMeta.shortLabel.toUpperCase()} MISSION`
                    : 'DISMISS ALARM'}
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
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  flex: {
    flex: 1,
    justifyContent: 'space-between',
  },
  signalStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  signalDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.accent,
  },
  signalText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  challengeScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: SPACING.md,
  },
  clockStage: {
    alignItems: 'center',
    gap: 6,
  },
  alarmLabel: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 3,
    color: COLORS.accent,
    marginBottom: 8,
  },
  clockDigits: {
    fontSize: 96,
    fontWeight: '200',
    letterSpacing: -4,
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  subClockRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  secondsDigits: {
    fontSize: 24,
    fontWeight: '300',
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
  periodTag: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 2,
    color: COLORS.textSecondary,
  },
  controls: {
    gap: 12,
    paddingBottom: SPACING.md,
  },
  snoozeBtn: {
    paddingVertical: 18,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
  },
  snoozeDisabled: {
    opacity: 0.35,
  },
  snoozeText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  snoozeTextDisabled: {
    color: COLORS.textMuted,
  },
  dismissBtn: {
    paddingVertical: 24,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
  },
  dismissText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2.2,
  },
  btnPressed: {
    opacity: 0.85,
  },
});
