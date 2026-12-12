import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { ChallengeDifficulty } from '@/types/alarm';

interface SquatChallengeProps {
  difficulty: ChallengeDifficulty;
  onComplete: () => void;
}

const TARGET_SQUATS: Record<ChallengeDifficulty, number> = {
  1: 8,
  2: 12,
  3: 16,
  4: 25, // HARDMODE
};

export function SquatChallenge({
  difficulty,
  onComplete,
}: SquatChallengeProps) {
  const target = TARGET_SQUATS[difficulty];
  const [reps, setReps] = useState(0);
  const [phaseLabel, setPhaseLabel] = useState<'STAND' | 'SQUAT DOWN'>('STAND');

  const dippedRef = useRef(false);
  const lastRepAtRef = useRef(0);
  const completedRef = useRef(false);

  useEffect(() => {
    Accelerometer.setUpdateInterval(50);
    const subscription = Accelerometer.addListener(({ x, y, z }) => {
      const mag = Math.sqrt(x * x + y * y + z * z);
      const now = Date.now();

      // Descending phase creates brief < 0.78g vertical drop
      if (!dippedRef.current && mag < 0.78) {
        dippedRef.current = true;
        setPhaseLabel('SQUAT DOWN');
        return;
      }

      // Standing back up creates > 1.26g upward acceleration
      if (
        dippedRef.current &&
        mag > 1.26 &&
        now - lastRepAtRef.current >= 700
      ) {
        dippedRef.current = false;
        lastRepAtRef.current = now;
        setPhaseLabel('STAND');

        setReps((prev) => {
          const next = prev + 1;
          if (next >= target && !completedRef.current) {
            completedRef.current = true;
            setTimeout(onComplete, 140);
          }
          return Math.min(target, next);
        });
      }
    });

    return () => subscription.remove();
  }, [target, onComplete]);

  const pct = Math.round((reps / target) * 100);

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.meter,
          phaseLabel === 'SQUAT DOWN' && styles.meterDown,
        ]}
      >
        <Ionicons
          name="fitness-outline"
          size={42}
          color={phaseLabel === 'SQUAT DOWN' ? COLORS.success : COLORS.accent}
        />
        <Text style={styles.count}>{reps}</Text>
        <Text style={styles.sub}>OF {target} SQUATS</Text>
      </View>

      <Text style={styles.phaseTag}>
        {phaseLabel === 'SQUAT DOWN' ? 'NOW STAND UP!' : 'SQUAT DOWN & STAND UP'}
      </Text>

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }]} />
      </View>

      <Text style={styles.hint}>
        Hold your phone in front of your chest and do full vertical squats
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    gap: SPACING.md,
  },
  meter: {
    width: 196,
    height: 196,
    borderRadius: 98,
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  meterDown: {
    borderColor: COLORS.success,
  },
  count: {
    fontSize: 54,
    fontWeight: '200',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  sub: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.6,
    color: COLORS.textMuted,
  },
  phaseTag: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 2,
    color: COLORS.accent,
  },
  track: {
    width: '100%',
    height: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: COLORS.accent,
  },
  hint: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
});
