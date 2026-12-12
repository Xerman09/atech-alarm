import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { ChallengeDifficulty } from '@/types/alarm';

interface ShakeChallengeProps {
  difficulty: ChallengeDifficulty;
  onComplete: () => void;
}

const TARGET_SHAKES: Record<ChallengeDifficulty, number> = {
  1: 30,
  2: 45,
  3: 60,
  4: 100, // HARDMODE
};

const SHAKE_THRESHOLDS: Record<ChallengeDifficulty, number> = {
  1: 1.9,
  2: 1.9,
  3: 2.0,
  4: 2.25, // HARDMODE requires harder shakes
};
const SHAKE_COOLDOWN_MS = 150;

export function ShakeChallenge({ difficulty, onComplete }: ShakeChallengeProps) {
  const targetShakes = TARGET_SHAKES[difficulty];
  const shakeThreshold = SHAKE_THRESHOLDS[difficulty];
  const [shakes, setShakes] = useState(0);
  const [magnitude, setMagnitude] = useState(1.0);
  const lastShakeAtRef = useRef(0);
  const completedRef = useRef(false);

  useEffect(() => {
    Accelerometer.setUpdateInterval(60);
    const subscription = Accelerometer.addListener(({ x, y, z }) => {
      const mag = Math.sqrt(x * x + y * y + z * z);
      setMagnitude(mag);

      const now = Date.now();
      if (mag >= shakeThreshold && now - lastShakeAtRef.current >= SHAKE_COOLDOWN_MS) {
        lastShakeAtRef.current = now;
        setShakes((prev) => {
          const next = prev + 1;
          if (next >= targetShakes && !completedRef.current) {
            completedRef.current = true;
            setTimeout(onComplete, 120);
          }
          return Math.min(targetShakes, next);
        });
      }
    });

    return () => subscription.remove();
  }, [targetShakes, shakeThreshold, onComplete]);

  const progress = Math.min(1, shakes / targetShakes);
  const percent = Math.round(progress * 100);

  return (
    <View style={styles.container}>
      <View style={styles.iconRing}>
        <Ionicons name="phone-portrait-outline" size={56} color={COLORS.accent} />
      </View>

      <Text style={styles.percentText}>{percent}%</Text>
      <Text style={styles.subText}>
        {shakes} / {targetShakes} vigorous shakes
      </Text>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${percent}%` }]} />
      </View>

      <Text style={styles.sensorReadout}>
        Accelerometer G-Force: {magnitude.toFixed(2)}g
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
  iconRing: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 2,
    borderColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentText: {
    fontSize: 56,
    fontWeight: '900',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  subText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  progressTrack: {
    width: '100%',
    height: 18,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.full,
  },
  sensorReadout: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
});
