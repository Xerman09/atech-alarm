import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { ChallengeDifficulty } from '@/types/alarm';

interface MathChallengeProps {
  difficulty: ChallengeDifficulty;
  onComplete: () => void;
}

interface MathProblem {
  expression: string;
  answer: number;
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateProblem(difficulty: ChallengeDifficulty): MathProblem {
  if (difficulty === 1) {
    const a = randomInt(5, 25);
    const b = randomInt(4, 20);
    const isAdd = Math.random() >= 0.4;
    if (isAdd) {
      return { expression: `${a} + ${b}`, answer: a + b };
    }
    const big = Math.max(a, b);
    const small = Math.min(a, b);
    return { expression: `${big} - ${small}`, answer: big - small };
  }

  if (difficulty === 2) {
    const a = randomInt(6, 15);
    const b = randomInt(3, 12);
    const c = randomInt(5, 25);
    return { expression: `${a} × ${b} + ${c}`, answer: a * b + c };
  }

  if (difficulty === 3) {
    const a = randomInt(12, 24);
    const b = randomInt(6, 14);
    const c = randomInt(15, 60);
    const isAdd = Math.random() >= 0.5;
    return isAdd
      ? { expression: `(${a} × ${b}) + ${c}`, answer: a * b + c }
      : { expression: `(${a} × ${b}) - ${c}`, answer: a * b - c };
  }

  // Level 4: HARDMODE
  const a = randomInt(13, 29);
  const b = randomInt(7, 16);
  const c = randomInt(6, 15);
  const d = randomInt(4, 12);
  const isAdd = Math.random() >= 0.5;
  return isAdd
    ? { expression: `(${a} × ${b}) + (${c} × ${d})`, answer: a * b + c * d }
    : { expression: `(${a} × ${b}) - (${c} × ${d})`, answer: a * b - c * d };
}

export function MathChallenge({ difficulty, onComplete }: MathChallengeProps) {
  const totalProblems =
    difficulty === 1 ? 2 : difficulty === 2 ? 3 : difficulty === 3 ? 5 : 7;
  const problems = useMemo(
    () => Array.from({ length: totalProblems }, () => generateProblem(difficulty)),
    [difficulty, totalProblems]
  );

  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [wrongAttempt, setWrongAttempt] = useState(false);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const current = problems[index];

  useEffect(() => {
    const timeout = setTimeout(() => {
      inputRef.current?.focus();
    }, 150);
    return () => clearTimeout(timeout);
  }, [index]);

  const handleSubmit = () => {
    const parsed = Number.parseInt(input.trim(), 10);
    if (Number.isNaN(parsed) || parsed !== current.answer) {
      setWrongAttempt(true);
      setInput('');
      // HARDMODE penalty: wrong answer steps you back 1 problem
      if (difficulty === 4 && index > 0) {
        setIndex((prev) => Math.max(0, prev - 1));
      }
      return;
    }

    setWrongAttempt(false);
    setInput('');
    if (index + 1 >= totalProblems) {
      onComplete();
    } else {
      setIndex((prev) => prev + 1);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.counter}>
        Problem {index + 1} of {totalProblems}
      </Text>

      <View style={styles.problemCard}>
        <Text style={styles.expression}>{current.expression} = ?</Text>
      </View>

      <TextInput
        ref={inputRef}
        style={[styles.input, wrongAttempt && styles.inputError]}
        value={input}
        onChangeText={(text) => {
          setWrongAttempt(false);
          setInput(text.replace(/[^0-9-]/g, ''));
        }}
        keyboardType="number-pad"
        returnKeyType="done"
        onSubmitEditing={handleSubmit}
        placeholder="Enter answer"
        placeholderTextColor={COLORS.textMuted}
        autoFocus
      />

      {wrongAttempt ? (
        <Text style={styles.errorText}>Incorrect answer. Try again!</Text>
      ) : null}

      <Pressable style={styles.submitBtn} onPress={handleSubmit}>
        <Text style={styles.submitBtnText}>Submit Answer</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: SPACING.md,
  },
  counter: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  problemCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
  },
  expression: {
    fontSize: 38,
    fontWeight: '900',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  input: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingVertical: 18,
    paddingHorizontal: SPACING.lg,
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  inputError: {
    borderColor: COLORS.danger,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  submitBtn: {
    backgroundColor: COLORS.accent,
    paddingVertical: 18,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  submitBtnText: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '900',
  },
});
