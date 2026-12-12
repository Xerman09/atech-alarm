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

function pickTemplate(count: number, exclude: number): number {
  if (count <= 1) return 0;
  let choice = randomInt(0, count - 1);
  while (choice === exclude) {
    choice = randomInt(0, count - 1);
  }
  return choice;
}

function generateProblem(
  difficulty: ChallengeDifficulty,
  template: number
): MathProblem {
  if (difficulty === 1) {
    switch (template) {
      case 0: {
        const a = randomInt(8, 35);
        const b = randomInt(6, 28);
        return { expression: `${a} + ${b}`, answer: a + b };
      }
      case 1: {
        const a = randomInt(18, 55);
        const b = randomInt(5, a - 2);
        return { expression: `${a} − ${b}`, answer: a - b };
      }
      case 2: {
        const a = randomInt(3, 9);
        const b = randomInt(2, 9);
        return { expression: `${a} × ${b}`, answer: a * b };
      }
      default: {
        const b = randomInt(2, 9);
        const q = randomInt(2, 10);
        return { expression: `${b * q} ÷ ${b}`, answer: q };
      }
    }
  }

  if (difficulty === 2) {
    switch (template) {
      case 0: {
        const a = randomInt(15, 48);
        const b = randomInt(12, 39);
        const c = randomInt(5, 25);
        return { expression: `${a} + ${b} − ${c}`, answer: a + b - c };
      }
      case 1: {
        const a = randomInt(12, 24);
        const b = randomInt(4, 9);
        return { expression: `${a} × ${b}`, answer: a * b };
      }
      case 2: {
        const b = randomInt(3, 9);
        const q = randomInt(4, 14);
        const c = randomInt(8, 30);
        return { expression: `(${b * q} ÷ ${b}) + ${c}`, answer: q + c };
      }
      case 3: {
        const a = randomInt(18, 45);
        const b = randomInt(14, 38);
        const c = randomInt(10, 29);
        return { expression: `${a} + ${b} + ${c}`, answer: a + b + c };
      }
      default: {
        const a = randomInt(6, 13);
        const b = randomInt(4, 9);
        const c = randomInt(5, Math.min(30, a * b - 2));
        return { expression: `${a} × ${b} − ${c}`, answer: a * b - c };
      }
    }
  }

  if (difficulty === 3) {
    switch (template) {
      case 0: {
        const a = randomInt(5, 14);
        const b = randomInt(4, 12);
        const c = randomInt(3, 8);
        return { expression: `(${a} + ${b}) × ${c}`, answer: (a + b) * c };
      }
      case 1: {
        const b = randomInt(3, 9);
        const q = randomInt(5, 14);
        const c = randomInt(3, 8);
        return { expression: `(${b * q} ÷ ${b}) × ${c}`, answer: q * c };
      }
      case 2: {
        const a = randomInt(5, 13);
        const b = randomInt(12, 48);
        const isAdd = Math.random() >= 0.5;
        return isAdd
          ? { expression: `${a}² + ${b}`, answer: a * a + b }
          : { expression: `${a}² − ${b}`, answer: a * a - b };
      }
      case 3: {
        const a = randomInt(15, 32);
        const b = randomInt(4, 12);
        const c = randomInt(3, 8);
        return { expression: `(${a} − ${b}) × ${c}`, answer: (a - b) * c };
      }
      default: {
        const a = randomInt(11, 22);
        const b = randomInt(5, 12);
        const c = randomInt(15, 55);
        return { expression: `(${a} × ${b}) − ${c}`, answer: a * b - c };
      }
    }
  }

  // Level 4: HARDMODE — varied multi-step formats
  switch (template) {
    case 0: {
      const a = randomInt(12, 24);
      const b = randomInt(6, 14);
      const c = randomInt(5, 13);
      const d = randomInt(4, 11);
      return {
        expression: `(${a} × ${b}) − (${c} × ${d})`,
        answer: a * b - c * d,
      };
    }
    case 1: {
      const a = randomInt(8, 17);
      const b = randomInt(6, 15);
      const c = randomInt(12, 21);
      const d = randomInt(4, 10);
      return {
        expression: `(${a} + ${b}) × (${c} − ${d})`,
        answer: (a + b) * (c - d),
      };
    }
    case 2: {
      const b = randomInt(4, 12);
      const q = randomInt(6, 18);
      const c = randomInt(7, 15);
      const d = randomInt(4, 11);
      return {
        expression: `(${b * q} ÷ ${b}) + (${c} × ${d})`,
        answer: q + c * d,
      };
    }
    case 3: {
      const a = randomInt(7, 15);
      const b = randomInt(6, 14);
      const c = randomInt(4, 11);
      return {
        expression: `${a}² + (${b} × ${c})`,
        answer: a * a + b * c,
      };
    }
    default: {
      const a = randomInt(9, 16);
      const b = randomInt(5, 12);
      const c = randomInt(4, 9);
      return {
        expression: `${a}² − (${b} × ${c})`,
        answer: a * a - b * c,
      };
    }
  }
}

function generateProblemSet(
  difficulty: ChallengeDifficulty,
  total: number
): MathProblem[] {
  const templateCounts: Record<ChallengeDifficulty, number> = {
    1: 4,
    2: 5,
    3: 5,
    4: 5,
  };
  const count = templateCounts[difficulty];
  const result: MathProblem[] = [];
  let prevTemplate = -1;

  for (let i = 0; i < total; i++) {
    const t = pickTemplate(count, prevTemplate);
    prevTemplate = t;
    result.push(generateProblem(difficulty, t));
  }
  return result;
}

export function MathChallenge({ difficulty, onComplete }: MathChallengeProps) {
  const totalProblems =
    difficulty === 1 ? 2 : difficulty === 2 ? 3 : difficulty === 3 ? 5 : 7;
  const problems = useMemo(
    () => generateProblemSet(difficulty, totalProblems),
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
        keyboardType="numbers-and-punctuation"
        returnKeyType="done"
        onSubmitEditing={handleSubmit}
        placeholder="Enter answer"
        placeholderTextColor={COLORS.textMuted}
        autoFocus
      />

      {wrongAttempt ? (
        <Text style={styles.errorText}>
          {difficulty === 4
            ? 'Wrong! Stepped back 1 problem.'
            : 'Incorrect answer. Try again!'}
        </Text>
      ) : null}

      <Pressable style={styles.submitBtn} onPress={handleSubmit}>
        <Text style={styles.submitBtnText}>SUBMIT ANSWER</Text>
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
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 1.8,
  },
  problemCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
  },
  expression: {
    fontSize: 34,
    fontWeight: '300',
    letterSpacing: -0.5,
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  input: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingVertical: 18,
    paddingHorizontal: SPACING.lg,
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  inputError: {
    borderColor: COLORS.danger,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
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
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
});
