import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import { statsStorage } from '@/services/statsStorage';

export default function StatsScreen() {
  const stats = useMemo(() => statsStorage.getStats(), []);

  const avgSeconds =
    stats.totalDismissed > 0
      ? Math.round(stats.totalDismissSeconds / stats.totalDismissed)
      : 0;

  return (
    <>
      <Stack.Screen
        options={{
          title: 'MORNING STATS',
          headerTitleStyle: {
            fontSize: 13,
            fontWeight: '800',
            color: COLORS.textPrimary,
          },
        }}
      />

      <SafeAreaView style={styles.container} edges={['bottom']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero Streak */}
          <View style={styles.streakBlock}>
            <Text style={styles.kicker}>ACTIVE WAKE-UP STREAK</Text>
            <Text style={styles.streakValue}>
              {stats.currentStreak}
              <Text style={styles.streakUnit}> DAYS</Text>
            </Text>
            <Text style={styles.bestText}>
              BEST RECORD: {stats.bestStreak} DAYS
            </Text>
          </View>

          {/* 4-Metric Telemetry Grid */}
          <View style={styles.grid}>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>CONQUERED</Text>
              <Text style={styles.metricValue}>{stats.totalDismissed}</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={[styles.metricLabel, { color: COLORS.danger }]}>
                HARDMODE WINS
              </Text>
              <Text style={styles.metricValue}>{stats.hardmodeWins}</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>AVG DISMISS</Text>
              <Text style={styles.metricValue}>{avgSeconds}s</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>TOTAL SNOOZES</Text>
              <Text style={styles.metricValue}>{stats.totalSnoozes}</Text>
            </View>
          </View>

          {/* History Log */}
          <View style={styles.section}>
            <Text style={styles.kicker}>RECENT MORNINGS</Text>
            {stats.history.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>
                  Dismiss your first alarm to start tracking wake-up telemetry.
                </Text>
              </View>
            ) : (
              <View style={styles.listSurface}>
                {stats.history.map((item, idx) => (
                  <View key={`${item.timestamp}_${idx}`}>
                    <View style={styles.logRow}>
                      <View style={styles.logLeft}>
                        <Text style={styles.logTitle}>{item.label}</Text>
                        <Text style={styles.logSub}>
                          {new Date(item.timestamp).toLocaleDateString()} ·{' '}
                          {item.challengeType}
                          {item.difficulty === 4
                            ? ' HARDMODE'
                            : ` L${item.difficulty}`}
                        </Text>
                      </View>
                      <Text style={styles.logTime}>{item.dismissSeconds}s</Text>
                    </View>
                    {idx < stats.history.length - 1 ? (
                      <View style={styles.divider} />
                    ) : null}
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: SPACING.lg,
    gap: 24,
    paddingBottom: 44,
  },
  streakBlock: {
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.8,
    color: COLORS.textMuted,
  },
  streakValue: {
    fontSize: 64,
    fontWeight: '200',
    letterSpacing: -2,
    color: COLORS.accent,
    fontVariant: ['tabular-nums'],
    marginTop: 4,
  },
  streakUnit: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 2,
    color: COLORS.textSecondary,
  },
  bestText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricCard: {
    width: '48%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 8,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    color: COLORS.textMuted,
  },
  metricValue: {
    fontSize: 32,
    fontWeight: '300',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  section: {
    gap: 10,
  },
  emptyBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  listSurface: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  logLeft: {
    flex: 1,
    gap: 2,
  },
  logTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  logSub: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    letterSpacing: 0.6,
  },
  logTime: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.accent,
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginLeft: 16,
  },
});
