import { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { ChallengeDifficulty } from '@/types/alarm';

interface TypingChallengeProps {
  difficulty: ChallengeDifficulty;
  customPhrase?: string;
  onComplete: () => void;
}

const PHRASES_BY_DIFFICULTY: Record<ChallengeDifficulty, string[]> = {
  1: [
    'Discipline is choosing what you want most over what you want now.',
    'Every morning brings a fresh opportunity to build momentum.',
    'Wake up with determination and go to bed with satisfaction.',
  ],
  2: [
    'Success is the sum of small efforts, repeated day in and day out without excuses.',
    'Your future self is watching right now through the habits you choose this morning.',
    'The secret of your future is hidden in your daily routine, so get out of bed now.',
  ],
  3: [
    'We are what we repeatedly do; excellence, therefore, is not an act, but a relentless daily habit that begins the moment the alarm rings.',
    'He who conquers himself is the mightiest warrior—stand up, drink water, and refuse to surrender your morning to five more minutes of sleep.',
  ],
  4: [
    'HARDMODE 01: Discipline is never negotiated at 6:00 AM. Stand up right now, splash cold water on your face, and prove that your willpower is stronger than your comfort zone—no snoozes, no excuses, no turning back.',
    'HARDMODE 02: Every champion wakes up before the rest of the world makes excuses. Type every single character with 100% precision, silence the alarm through pure focus, and take complete command of your day right now.',
  ],
};

export function TypingChallenge({
  difficulty,
  customPhrase,
  onComplete,
}: TypingChallengeProps) {
  const targetPhrase = useMemo(() => {
    if (customPhrase) return customPhrase;
    const pool = PHRASES_BY_DIFFICULTY[difficulty];
    return pool[Math.floor(Math.random() * pool.length)];
  }, [difficulty, customPhrase]);

  const [typed, setTyped] = useState('');
  const [pasteWarning, setPasteWarning] = useState(false);

  const handleChangeText = (next: string) => {
    // Block bulk paste (> 3 chars inserted in a single event)
    if (next.length - typed.length > 3) {
      setPasteWarning(true);
      return;
    }

    setPasteWarning(false);
    setTyped(next);

    if (next === targetPhrase) {
      onComplete();
    }
  };

  let matchingLength = 0;
  while (
    matchingLength < typed.length &&
    matchingLength < targetPhrase.length &&
    typed[matchingLength] === targetPhrase[matchingLength]
  ) {
    matchingLength++;
  }
  const hasMistake = typed.length > matchingLength;

  return (
    <View style={styles.container}>
      <Text style={styles.instruction}>
        Type the exact text below character-for-character (copy/paste disabled):
      </Text>

      <View style={styles.quoteBox}>
        <Text style={styles.quoteText}>
          <Text style={styles.matchedText}>
            {targetPhrase.slice(0, matchingLength)}
          </Text>
          <Text style={hasMistake ? styles.mismatchText : styles.remainingText}>
            {targetPhrase.slice(matchingLength)}
          </Text>
        </Text>
      </View>

      <TextInput
        style={[styles.input, hasMistake && styles.inputError]}
        value={typed}
        onChangeText={handleChangeText}
        multiline
        autoCorrect={false}
        autoCapitalize="none"
        spellCheck={false}
        contextMenuHidden={true}
        selectTextOnFocus={false}
        placeholder="Start typing here..."
        placeholderTextColor={COLORS.textMuted}
        autoFocus
      />

      <View style={styles.footerRow}>
        <Text style={styles.progressText}>
          {matchingLength} / {targetPhrase.length} chars matched
        </Text>
        {pasteWarning ? (
          <Text style={styles.errorText}>Paste is disabled!</Text>
        ) : hasMistake ? (
          <Text style={styles.errorText}>Check your spelling</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: SPACING.md,
  },
  instruction: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  quoteBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
  },
  quoteText: {
    fontSize: 18,
    lineHeight: 28,
    fontWeight: '700',
  },
  matchedText: {
    color: COLORS.success,
  },
  remainingText: {
    color: COLORS.textPrimary,
  },
  mismatchText: {
    color: COLORS.danger,
  },
  input: {
    minHeight: 110,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    color: COLORS.textPrimary,
    fontSize: 16,
    textAlignVertical: 'top',
  },
  inputError: {
    borderColor: COLORS.danger,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '700',
  },
});
