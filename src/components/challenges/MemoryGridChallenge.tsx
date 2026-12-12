import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { ChallengeDifficulty } from '@/types/alarm';

interface MemoryGridChallengeProps {
  difficulty: ChallengeDifficulty;
  onComplete: () => void;
}

const CONFIG: Record<
  ChallengeDifficulty,
  { gridSize: number; sequenceLength: number; rounds: number; flashMs: number }
> = {
  1: { gridSize: 3, sequenceLength: 3, rounds: 1, flashMs: 600 },
  2: { gridSize: 3, sequenceLength: 4, rounds: 1, flashMs: 520 },
  3: { gridSize: 3, sequenceLength: 5, rounds: 2, flashMs: 450 },
  4: { gridSize: 4, sequenceLength: 6, rounds: 2, flashMs: 380 }, // HARDMODE
};

function generateSequence(cellCount: number, length: number): number[] {
  const seq: number[] = [];
  for (let i = 0; i < length; i++) {
    let next = Math.floor(Math.random() * cellCount);
    while (seq.length > 0 && next === seq[seq.length - 1]) {
      next = Math.floor(Math.random() * cellCount);
    }
    seq.push(next);
  }
  return seq;
}

export function MemoryGridChallenge({
  difficulty,
  onComplete,
}: MemoryGridChallengeProps) {
  const cfg = CONFIG[difficulty];
  const cellCount = cfg.gridSize * cfg.gridSize;

  const [round, setRound] = useState(1);
  const [sequence, setSequence] = useState<number[]>(() =>
    generateSequence(cellCount, cfg.sequenceLength)
  );
  const [phase, setPhase] = useState<'showing' | 'input' | 'error'>('showing');
  const [activeTile, setActiveTile] = useState<number | null>(null);
  const [inputIndex, setInputIndex] = useState(0);

  const playSequence = useCallback(
    (seq: number[]) => {
      setPhase('showing');
      setInputIndex(0);
      setActiveTile(null);

      const timers: ReturnType<typeof setTimeout>[] = [];
      seq.forEach((cell, idx) => {
        const startAt = 400 + idx * (cfg.flashMs + 180);
        timers.push(setTimeout(() => setActiveTile(cell), startAt));
        timers.push(
          setTimeout(() => setActiveTile(null), startAt + cfg.flashMs)
        );
      });

      const endAt = 400 + seq.length * (cfg.flashMs + 180) + 120;
      timers.push(setTimeout(() => setPhase('input'), endAt));

      return () => timers.forEach(clearTimeout);
    },
    [cfg.flashMs]
  );

  useEffect(() => {
    return playSequence(sequence);
  }, [sequence, playSequence]);

  const handleTilePress = (cellIdx: number) => {
    if (phase !== 'input') return;

    setActiveTile(cellIdx);
    setTimeout(() => setActiveTile(null), 160);

    if (cellIdx !== sequence[inputIndex]) {
      setPhase('error');
      setTimeout(() => {
        setSequence(generateSequence(cellCount, cfg.sequenceLength));
      }, 650);
      return;
    }

    const nextIdx = inputIndex + 1;
    if (nextIdx >= sequence.length) {
      if (round >= cfg.rounds) {
        onComplete();
      } else {
        setRound((r) => r + 1);
        setSequence(generateSequence(cellCount, cfg.sequenceLength));
      }
    } else {
      setInputIndex(nextIdx);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.status}>
        {phase === 'showing'
          ? `WATCH SEQUENCE  ·  ROUND ${round}/${cfg.rounds}`
          : phase === 'error'
            ? 'WRONG TILE — WATCH AGAIN'
            : `REPEAT ${inputIndex}/${sequence.length}  ·  ROUND ${round}/${cfg.rounds}`}
      </Text>

      <View
        style={[
          styles.grid,
          { maxWidth: cfg.gridSize === 4 ? 320 : 276 },
        ]}
      >
        {Array.from({ length: cellCount }).map((_, idx) => {
          const isLit = activeTile === idx;
          return (
            <Pressable
              key={idx}
              style={[
                styles.tile,
                {
                  width: cfg.gridSize === 4 ? '22.5%' : '30.5%',
                },
                isLit && styles.tileLit,
                phase === 'error' && styles.tileError,
              ]}
              onPress={() => handleTilePress(idx)}
              disabled={phase !== 'input'}
            />
          );
        })}
      </View>

      <Pressable
        style={[styles.replayBtn, phase !== 'input' && styles.replayDisabled]}
        onPress={() => playSequence(sequence)}
        disabled={phase !== 'input'}
      >
        <Text style={styles.replayText}>REPLAY SEQUENCE</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    gap: SPACING.lg,
  },
  status: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.8,
    color: COLORS.textSecondary,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  grid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  tile: {
    aspectRatio: 1,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  tileLit: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  tileError: {
    borderColor: COLORS.danger,
  },
  replayBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  replayDisabled: {
    opacity: 0.4,
  },
  replayText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
});
