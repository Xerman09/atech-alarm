import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { ChallengeDifficulty } from '@/types/alarm';

interface StepCounterChallengeProps {
  difficulty: ChallengeDifficulty;
  onComplete: () => void;
}

const TARGET_STEPS: Record<ChallengeDifficulty, number> = {
  1: 15,
  2: 25,
  3: 35,
  4: 50, // HARDMODE
};

const STEP_MIN_G = 1.24;
const STEP_MAX_G = 2.4; // Rejects furious hand-shaking cheats
const STEP_COOLDOWN_MS = 380;

export function StepCounterChallenge({
  difficulty,
  onComplete,
}: StepCounterChallengeProps) {
  const targetSteps = TARGET_STEPS[difficulty];
  const [steps, setSteps] = useState(0);
  const [shakeWarning, setShakeWarning] = useState(false);
  const lastStepAtRef = useRef(0);
  const completedRef = useRef(false);

  useEffect(() => {
    Accelerometer.setUpdateInterval(50);
    const subscription = Accelerometer.addListener(({ x, y, z }) => {
      const mag = Math.sqrt(x * x + y * y + z * z);
      const now = Date.now();

      if (mag > STEP_MAX_G) {
        setShakeWarning(true);
        return;
      }

      if (
        mag >= STEP_MIN_G &&
        now - lastStepAtRef.current >= STEP_COOLDOWN_MS
      ) {
        lastStepAtRef.current = now;
        setShakeWarning(false);
        setSteps((prev) => {
          const next = prev + 1;
          if (next >= targetSteps && !completedRef.current) {
            completedRef.current = true;
            setTimeout(onComplete, 120);
          }
          return Math.min(targetSteps, next);
        });
      }
    });

    return () => subscription.remove();
  }, [targetSteps, onComplete]);

  const percent = Math.round(Math.min(1, steps / targetSteps) * 100);

  return (
    <View style={styles.container}>
      <View style={styles.circle}>
        <Ionicons name="footsteps-outline" size={44} color={COLORS.accent} />
        <Text style={styles.bigCount}>{steps}</Text>
        <Text style={styles.ofTarget}>OF {targetSteps} STEPS</Text>
      </View>

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${percent}%` }]} />
      </View>

      <Text style={shakeWarning ? styles.warningText : styles.hintText}>
        {shakeWarning
          ? 'STOP SHAKING — ACTUALLY WALK OUT OF BED!'
          : 'Stand up and walk steadily until the counter hits 100%'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    gap: SPACING.lg,
  },
  circle: {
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
  bigCount: {
    fontSize: 54,
    fontWeight: '200',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  ofTarget: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.6,
    color: COLORS.textMuted,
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
  hintText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  warningText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
    color: COLORS.danger,
    textAlign: 'center',
  },
});
