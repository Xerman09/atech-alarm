import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { ChallengeDifficulty } from '@/types/alarm';

interface ReactionTapChallengeProps {
  difficulty: ChallengeDifficulty;
  onComplete: () => void;
}

const CONFIG: Record<
  ChallengeDifficulty,
  { goal: number; windowMs: number; size: number }
> = {
  1: { goal: 10, windowMs: 1800, size: 62 },
  2: { goal: 15, windowMs: 1450, size: 56 },
  3: { goal: 20, windowMs: 1150, size: 50 },
  4: { goal: 30, windowMs: 900, size: 46 }, // HARDMODE
};

function randomPos(arenaW: number, arenaH: number, size: number) {
  const maxX = Math.max(0, arenaW - size - 16);
  const maxY = Math.max(0, arenaH - size - 16);
  return {
    x: 8 + Math.floor(Math.random() * (maxX + 1)),
    y: 8 + Math.floor(Math.random() * (maxY + 1)),
  };
}

export function ReactionTapChallenge({
  difficulty,
  onComplete,
}: ReactionTapChallengeProps) {
  const cfg = CONFIG[difficulty];
  const [arena, setArena] = useState({ width: 300, height: 280 });
  const [hits, setHits] = useState(0);
  const [pos, setPos] = useState({ x: 110, y: 110 });
  const [missed, setMissed] = useState(false);

  const relocate = useCallback(() => {
    setPos(randomPos(arena.width, arena.height, cfg.size));
  }, [arena.width, arena.height, cfg.size]);

  useEffect(() => {
    const timer = setInterval(() => {
      setMissed(true);
      if (difficulty >= 3) {
        setHits((prev) => Math.max(0, prev - 1));
      }
      relocate();
    }, cfg.windowMs);
    return () => clearInterval(timer);
  }, [cfg.windowMs, difficulty, relocate, hits]);

  const handleHit = () => {
    setMissed(false);
    const next = hits + 1;
    if (next >= cfg.goal) {
      onComplete();
    } else {
      setHits(next);
      relocate();
    }
  };

  const pct = Math.round((hits / cfg.goal) * 100);

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <Text style={styles.counter}>
          HITS {hits} / {cfg.goal}
        </Text>
        <Text style={missed ? styles.missedTag : styles.speedTag}>
          {missed ? 'TOO SLOW!' : `${(cfg.windowMs / 1000).toFixed(2)}s WINDOW`}
        </Text>
      </View>

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }]} />
      </View>

      <View
        style={styles.arena}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          setArena({ width, height });
          setPos(randomPos(width, height, cfg.size));
        }}
      >
        <Pressable
          style={[
            styles.target,
            {
              width: cfg.size,
              height: cfg.size,
              borderRadius: cfg.size / 2,
              left: pos.x,
              top: pos.y,
            },
          ]}
          onPress={handleHit}
        >
          <View style={styles.targetCore} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  counter: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.6,
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  speedTag: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: COLORS.textMuted,
  },
  missedTag: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.2,
    color: COLORS.danger,
  },
  track: {
    width: '100%',
    height: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: COLORS.accent,
  },
  arena: {
    width: '100%',
    height: 300,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    position: 'relative',
    overflow: 'hidden',
  },
  target: {
    position: 'absolute',
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  targetCore: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: COLORS.white,
  },
});
