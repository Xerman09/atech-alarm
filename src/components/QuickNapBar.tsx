import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import { alarmService } from '@/services/alarmService';
import { DEFAULT_ALARM_VALUES, type Alarm } from '@/types/alarm';
import { formatTime12, formatTime24 } from '@/utils/alarmTime';

const NAP_PRESETS = [15, 20, 30, 45] as const;

export function QuickNapBar() {
  const scheduleNap = async (minutes: number) => {
    const target = new Date(Date.now() + minutes * 60_000);
    const timeStr = formatTime24(target.getHours(), target.getMinutes());
    const formatted = formatTime12(timeStr);

    const napAlarm: Alarm = {
      id: 'quick_nap',
      ...DEFAULT_ALARM_VALUES,
      label: `${minutes}m Power Nap`,
      time: timeStr,
      days: [],
      enabled: true,
      maxSnoozes: 0,
      challengeType: 'RANDOM',
      challengeDifficulty: 2,
    };

    await alarmService.saveAndScheduleAlarm(napAlarm);
    Alert.alert(
      'Power Nap Armed',
      `${minutes}-minute nap alarm set for ${formatted.timeText} ${formatted.period} (Random mission, no snooze).`
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.kicker}>QUICK NAP</Text>
      <View style={styles.row}>
        {NAP_PRESETS.map((mins) => (
          <Pressable
            key={mins}
            style={({ pressed }) => [
              styles.chip,
              pressed && styles.chipPressed,
            ]}
            onPress={() => {
              void scheduleNap(mins);
            }}
          >
            <Text style={styles.chipText}>+{mins}M</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 10,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.6,
    color: COLORS.textMuted,
  },
  row: {
    flexDirection: 'row',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.xs,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipPressed: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
});
