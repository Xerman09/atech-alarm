import { useEffect } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import { BarcodeChallenge } from '@/components/challenges/BarcodeChallenge';
import { MathChallenge } from '@/components/challenges/MathChallenge';
import { ShakeChallenge } from '@/components/challenges/ShakeChallenge';
import { TypingChallenge } from '@/components/challenges/TypingChallenge';
import type { Alarm } from '@/types/alarm';
import { CHALLENGE_META } from '@/utils/alarmTime';

interface ChallengeContainerProps {
  alarm: Alarm;
  onComplete: () => void;
}

export function ChallengeContainer({
  alarm,
  onComplete,
}: ChallengeContainerProps) {
  // Strictly block Android hardware back button while a wake-up challenge is active
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => true
    );
    return () => subscription.remove();
  }, []);

  const meta = CHALLENGE_META[alarm.challengeType];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.badge}>
          <Ionicons
            name={meta.icon as keyof typeof Ionicons.glyphMap}
            size={18}
            color={COLORS.accent}
          />
          <Text style={styles.badgeText}>{meta.label}</Text>
        </View>
        <Text style={styles.subtitle}>
          Alarm stays active until this mission is complete
        </Text>
      </View>

      <View style={styles.body}>
        {alarm.challengeType === 'MATH' ? (
          <MathChallenge
            difficulty={alarm.challengeDifficulty}
            onComplete={onComplete}
          />
        ) : alarm.challengeType === 'SHAKE' ? (
          <ShakeChallenge
            difficulty={alarm.challengeDifficulty}
            onComplete={onComplete}
          />
        ) : alarm.challengeType === 'BARCODE' ? (
          <BarcodeChallenge
            barcodeTarget={alarm.barcodeTarget}
            onComplete={onComplete}
          />
        ) : alarm.challengeType === 'TYPING' ? (
          <TypingChallenge
            difficulty={alarm.challengeDifficulty}
            onComplete={onComplete}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    gap: SPACING.lg,
  },
  header: {
    alignItems: 'center',
    gap: SPACING.xs,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.accentSoft,
  },
  badgeText: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  body: {
    width: '100%',
  },
});
