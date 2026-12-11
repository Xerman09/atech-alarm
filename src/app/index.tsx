import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import { useAlarms } from '@/hooks/useAlarms';
import { alarmService } from '@/services/alarmService';
import { getAppVersionInfo } from '@/services/appInfo';
import type { Alarm } from '@/types/alarm';
import {
  CHALLENGE_META,
  formatCountdown,
  formatDaysSummary,
  formatTime12,
  getNextActiveAlarm,
} from '@/utils/alarmTime';

export default function HomeScreen() {
  const router = useRouter();
  const { alarms } = useAlarms();
  const [now, setNow] = useState(() => new Date());
  const appInfo = useMemo(() => getAppVersionInfo(), []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const nextAlarm = useMemo(() => getNextActiveAlarm(alarms, now), [alarms, now]);

  const handleTestRing = async (alarm: Alarm) => {
    await alarmService.triggerAlarmNow(alarm);
    router.push({ pathname: '/ringing', params: { alarmId: alarm.id } });
  };

  const renderAlarmCard = ({ item }: { item: Alarm }) => {
    const { timeText, period } = formatTime12(item.time);
    const challenge = CHALLENGE_META[item.challengeType];

    return (
      <Pressable
        style={[styles.card, !item.enabled && styles.cardDisabled]}
        onPress={() =>
          router.push({ pathname: '/edit-alarm', params: { id: item.id } })
        }
        onLongPress={() => handleTestRing(item)}
      >
        <View style={styles.cardTopRow}>
          <View style={styles.timeRow}>
            <Text style={[styles.timeText, !item.enabled && styles.mutedText]}>
              {timeText}
            </Text>
            <Text style={[styles.periodText, !item.enabled && styles.mutedText]}>
              {period}
            </Text>
          </View>

          <Switch
            value={item.enabled}
            onValueChange={(value) => {
              void alarmService.toggleAlarm(item.id, value);
            }}
            trackColor={{ false: COLORS.border, true: COLORS.accentSoft }}
            thumbColor={item.enabled ? COLORS.accent : COLORS.textMuted}
          />
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.labelText} numberOfLines={1}>
            {item.label || 'Alarm'} • {formatDaysSummary(item.days)}
          </Text>
        </View>

        <View style={styles.badgesRow}>
          <View style={styles.badge}>
            <Ionicons
              name={challenge.icon as keyof typeof Ionicons.glyphMap}
              size={14}
              color={COLORS.accent}
            />
            <Text style={styles.badgeText}>
              {challenge.shortLabel}
              {item.challengeType !== 'NONE' ? ` L${item.challengeDifficulty}` : ''}
            </Text>
          </View>

          {item.antiShutdownEnabled ? (
            <View style={[styles.badge, styles.shieldBadge]}>
              <Ionicons name="shield-checkmark" size={14} color={COLORS.success} />
              <Text style={[styles.badgeText, styles.shieldText]}>Anti-Shutdown</Text>
            </View>
          ) : null}

          {item.wakeUpCheckEnabled ? (
            <View style={styles.badge}>
              <Ionicons name="notifications-outline" size={14} color={COLORS.info} />
              <Text style={styles.badgeText}>Check {item.wakeUpCheckDelayMinutes}m</Text>
            </View>
          ) : null}
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>ATECH ALARM</Text>
          <Text style={styles.versionText}>v{appInfo.version}</Text>
        </View>
        <Pressable
          style={styles.shieldHeaderBtn}
          onPress={() => router.push('/onboarding')}
          accessibilityLabel="Permissions and protections setup"
        >
          <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.accent} />
          <Text style={styles.shieldHeaderText}>Guards</Text>
        </Pressable>
      </View>

      <View style={styles.countdownCard}>
        <View style={styles.countdownIcon}>
          <Ionicons
            name={nextAlarm ? 'alarm' : 'moon-outline'}
            size={28}
            color={nextAlarm ? COLORS.accent : COLORS.textMuted}
          />
        </View>
        <View style={styles.countdownBody}>
          <Text style={styles.countdownLabel}>
            {nextAlarm ? 'NEXT ALARM IN' : 'NO ACTIVE ALARMS'}
          </Text>
          <Text style={styles.countdownValue}>
            {nextAlarm ? formatCountdown(nextAlarm.triggerAt, now) : 'All off'}
          </Text>
          {nextAlarm ? (
            <Text style={styles.countdownSub} numberOfLines={1}>
              {nextAlarm.alarm.label} •{' '}
              {formatTime12(nextAlarm.alarm.time).timeText}{' '}
              {formatTime12(nextAlarm.alarm.time).period}
            </Text>
          ) : (
            <Text style={styles.countdownSub}>
              Tap + to schedule a challenge alarm
            </Text>
          )}
        </View>
      </View>

      <FlatList
        data={alarms}
        keyExtractor={(item) => item.id}
        renderItem={renderAlarmCard}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="alarm-outline" size={52} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>No alarms yet</Text>
            <Text style={styles.emptySubtitle}>
              Create an anti-shutdown alarm with a Math, Shake, Barcode, or Typing
              mission.
            </Text>
          </View>
        }
        ListFooterComponent={
          alarms.length > 0 ? (
            <Text style={styles.tipText}>
              Tip: Long-press any alarm card to preview its ringing screen.
            </Text>
          ) : undefined
        }
      />

      <Pressable
        style={styles.fab}
        onPress={() => router.push('/edit-alarm')}
        accessibilityLabel="Create new alarm"
      >
        <Ionicons name="add" size={32} color={COLORS.white} />
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  brand: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1.5,
    color: COLORS.textPrimary,
  },
  versionText: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  shieldHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  shieldHeaderText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  countdownCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.md,
    padding: SPACING.lg,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  countdownIcon: {
    width: 54,
    height: 54,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countdownBody: {
    flex: 1,
  },
  countdownLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: COLORS.textMuted,
  },
  countdownValue: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  countdownSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  listContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: 110,
    gap: SPACING.md,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  cardDisabled: {
    opacity: 0.55,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  timeText: {
    fontSize: 40,
    fontWeight: '800',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  periodText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.accent,
  },
  mutedText: {
    color: COLORS.textMuted,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  labelText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginTop: 4,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  shieldBadge: {
    backgroundColor: COLORS.successSoft,
  },
  shieldText: {
    color: COLORS.success,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.sm,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: SPACING.sm,
  },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  tipText: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: SPACING.sm,
  },
  fab: {
    position: 'absolute',
    right: SPACING.lg,
    bottom: SPACING.xl,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: COLORS.accent,
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
});
