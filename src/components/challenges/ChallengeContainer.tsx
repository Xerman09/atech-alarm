import { useEffect, useMemo, useState } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import { BarcodeChallenge } from '@/components/challenges/BarcodeChallenge';
import { JumpscareOverlay } from '@/components/challenges/JumpscareOverlay';
import { MathChallenge } from '@/components/challenges/MathChallenge';
import { MemoryGridChallenge } from '@/components/challenges/MemoryGridChallenge';
import { PhotoMatchChallenge } from '@/components/challenges/PhotoMatchChallenge';
import { ReactionTapChallenge } from '@/components/challenges/ReactionTapChallenge';
import { ShakeChallenge } from '@/components/challenges/ShakeChallenge';
import { SquatChallenge } from '@/components/challenges/SquatChallenge';
import { StepCounterChallenge } from '@/components/challenges/StepCounterChallenge';
import { TypingChallenge } from '@/components/challenges/TypingChallenge';
import type { Alarm, ChallengeType } from '@/types/alarm';
import { CHALLENGE_META } from '@/utils/alarmTime';

interface ChallengeContainerProps {
  alarm: Alarm;
  onComplete: () => void;
}

const JUMPSCARE_PROBABILITY = 0.35; // Only triggers ~35% of the time so it stays unpredictable
const HARDMODE_JUMPSCARE_PROBABILITY = 0.55; // Higher chance in HARDMODE, still unpredictable

export function ChallengeContainer({
  alarm,
  onComplete,
}: ChallengeContainerProps) {
  const [jumpscareVisible, setJumpscareVisible] = useState(false);
  const isHardmode = alarm.challengeDifficulty === 4;

  // When alarm is set to RANDOM, roll a concrete mission once when the challenge starts
  const resolvedChallengeType = useMemo<ChallengeType>(() => {
    if (alarm.challengeType !== 'RANDOM') return alarm.challengeType;
    const pool: ChallengeType[] = [
      'MATH',
      'MEMORY',
      'STEPS',
      'REACTION',
      'SQUATS',
      'SHAKE',
      'TYPING',
    ];
    if (alarm.barcodeTarget?.trim()) {
      pool.push('BARCODE');
    }
    if (alarm.photoTargetUri?.trim()) {
      pool.push('PHOTO');
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }, [alarm.id, alarm.challengeType, alarm.barcodeTarget]);

  // Strictly block Android hardware back button while a wake-up challenge is active
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => true
    );
    return () => subscription.remove();
  }, []);

  // Randomly trigger a single surprise jumpscare mid-challenge
  useEffect(() => {
    if (alarm.jumpscareEnabled === false || alarm.challengeType === 'NONE') {
      return;
    }

    const chance = isHardmode
      ? HARDMODE_JUMPSCARE_PROBABILITY
      : JUMPSCARE_PROBABILITY;
    const shouldScare = Math.random() < chance;
    if (!shouldScare) return;

    const delayMs = 4000 + Math.floor(Math.random() * 9000); // 4s - 13s into the mission
    const timer = setTimeout(() => {
      setJumpscareVisible(true);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [alarm.id, alarm.jumpscareEnabled, alarm.challengeType, isHardmode]);

  const meta = CHALLENGE_META[resolvedChallengeType];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={[styles.badge, isHardmode && styles.badgeHardmode]}>
          <Ionicons
            name={meta.icon as keyof typeof Ionicons.glyphMap}
            size={18}
            color={isHardmode ? COLORS.danger : COLORS.accent}
          />
          <Text
            style={[styles.badgeText, isHardmode && styles.badgeTextHardmode]}
          >
            {alarm.challengeType === 'RANDOM' ? 'RANDOM · ' : ''}
            {meta.label}
            {isHardmode ? ' · HARDMODE' : ` · L${alarm.challengeDifficulty}`}
          </Text>
        </View>
        <Text style={styles.subtitle}>
          {isHardmode
            ? 'HARDMODE active — no snoozes, higher stakes'
            : 'Alarm stays active until this mission is complete'}
        </Text>
      </View>

      <View style={styles.body}>
        {resolvedChallengeType === 'MATH' ? (
          <MathChallenge
            difficulty={alarm.challengeDifficulty}
            onComplete={onComplete}
          />
        ) : resolvedChallengeType === 'MEMORY' ? (
          <MemoryGridChallenge
            difficulty={alarm.challengeDifficulty}
            onComplete={onComplete}
          />
        ) : resolvedChallengeType === 'STEPS' ? (
          <StepCounterChallenge
            difficulty={alarm.challengeDifficulty}
            onComplete={onComplete}
          />
        ) : resolvedChallengeType === 'REACTION' ? (
          <ReactionTapChallenge
            difficulty={alarm.challengeDifficulty}
            onComplete={onComplete}
          />
        ) : resolvedChallengeType === 'SQUATS' ? (
          <SquatChallenge
            difficulty={alarm.challengeDifficulty}
            onComplete={onComplete}
          />
        ) : resolvedChallengeType === 'SHAKE' ? (
          <ShakeChallenge
            difficulty={alarm.challengeDifficulty}
            onComplete={onComplete}
          />
        ) : resolvedChallengeType === 'PHOTO' ? (
          <PhotoMatchChallenge
            photoTargetUri={alarm.photoTargetUri}
            onComplete={onComplete}
          />
        ) : resolvedChallengeType === 'BARCODE' ? (
          <BarcodeChallenge
            barcodeTarget={alarm.barcodeTarget}
            onComplete={onComplete}
          />
        ) : resolvedChallengeType === 'TYPING' ? (
          <TypingChallenge
            difficulty={alarm.challengeDifficulty}
            onComplete={onComplete}
          />
        ) : null}
      </View>

      <JumpscareOverlay
        visible={jumpscareVisible}
        onFinish={() => setJumpscareVisible(false)}
      />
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
  badgeHardmode: {
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  badgeTextHardmode: {
    color: COLORS.danger,
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  body: {
    width: '100%',
  },
});
