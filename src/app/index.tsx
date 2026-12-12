import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AppState,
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
import { AlarmEngine } from '../../modules/alarm-engine';
import { QuickNapBar } from '@/components/QuickNapBar';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import { useAlarms } from '@/hooks/useAlarms';
import { alarmService } from '@/services/alarmService';
import { getAppVersionInfo } from '@/services/appInfo';
import type { Alarm } from '@/types/alarm';
import {
  CHALLENGE_META,
  DAY_LABELS,
  formatCountdown,
  formatDaysSummary,
  formatTime12,
  getNextActiveAlarm,
} from '@/utils/alarmTime';

export default function HomeScreen() {
  const router = useRouter();
  const { alarms } = useAlarms();
  const [now, setNow] = useState(() => new Date());
  const [guardsActive, setGuardsActive] = useState<number | null>(null);
  const appInfo = useMemo(() => getAppVersionInfo(), []);

  const refreshGuards = useCallback(async () => {
    const status = await AlarmEngine.getProtectionStatus();
    const count = Object.values(status).filter(Boolean).length;
    setGuardsActive(count);
  }, []);

  useEffect(() => {
    void refreshGuards();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshGuards();
    });
    return () => sub.remove();
  }, [refreshGuards]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const nextAlarm = useMemo(() => getNextActiveAlarm(alarms, now), [alarms, now]);
  const enabledCount = useMemo(
    () => alarms.filter((a) => a.enabled).length,
    [alarms]
  );

  const handleTestRing = async (alarm: Alarm) => {
    await alarmService.triggerAlarmNow(alarm);
    router.push({ pathname: '/ringing', params: { alarmId: alarm.id } });
  };

  const renderAlarmRow = ({ item }: { item: Alarm }) => {
    const { timeText, period } = formatTime12(item.time);
    const challenge = CHALLENGE_META[item.challengeType];

    const specParts: string[] = [formatDaysSummary(item.days).toUpperCase()];
    if (item.challengeType !== 'NONE') {
      const levelTag =
        item.challengeDifficulty === 4
          ? 'HARDMODE'
          : `L${item.challengeDifficulty}`;
      specParts.push(`${challenge.shortLabel.toUpperCase()} ${levelTag}`);
    }
    if (item.antiShutdownEnabled) {
      specParts.push('GUARD');
    }
    if (item.wakeUpCheckEnabled) {
      specParts.push(`CHK ${item.wakeUpCheckDelayMinutes}M`);
    }

    return (
      <Pressable
        style={({ pressed }) => [
          styles.alarmRow,
          !item.enabled && styles.alarmRowDisabled,
          pressed && styles.alarmRowPressed,
        ]}
        onPress={() =>
          router.push({ pathname: '/edit-alarm', params: { id: item.id } })
        }
        onLongPress={() => {
          void handleTestRing(item);
        }}
      >
        <View
          style={[
            styles.activeRail,
            item.enabled ? styles.activeRailOn : styles.activeRailOff,
          ]}
        />

        <View style={styles.alarmContent}>
          <View style={styles.alarmTopLine}>
            <View style={styles.timeCluster}>
              <Text
                style={[styles.timeDigits, !item.enabled && styles.digitsMuted]}
              >
                {timeText}
              </Text>
              <Text
                style={[
                  styles.periodLabel,
                  !item.enabled && styles.digitsMuted,
                ]}
              >
                {period}
              </Text>
            </View>

            <Switch
              value={item.enabled}
              onValueChange={(value) => {
                void alarmService.toggleAlarm(item.id, value);
              }}
              trackColor={{ false: COLORS.border, true: COLORS.accent }}
              thumbColor={COLORS.white}
            />
          </View>

          <View style={styles.alarmBottomLine}>
            <Text
              style={[styles.alarmLabel, !item.enabled && styles.textDim]}
              numberOfLines={1}
            >
              {item.label || 'Alarm'}
            </Text>
            <Text style={styles.specText} numberOfLines={1}>
              {specParts.join('  ·  ')}
            </Text>
          </View>
        </View>
      </Pressable>
    );
  };

  const nextTriggerDay = nextAlarm
    ? DAY_LABELS[nextAlarm.triggerAt.getDay()].toUpperCase()
    : null;
  const nextTriggerFormatted = nextAlarm
    ? formatTime12(nextAlarm.alarm.time)
    : null;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Minimal Instrument Header */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <View
            style={[
              styles.statusLed,
              enabledCount > 0 ? styles.ledArmed : styles.ledIdle,
            ]}
          />
          <Text style={styles.brand}>BRUTAL ALARM</Text>
          <Text style={styles.versionCode}>v{appInfo.version}</Text>
        </View>

        <View style={styles.topActions}>
          <Pressable
            style={({ pressed }) => [
              styles.guardsBtn,
              pressed && styles.guardsBtnPressed,
            ]}
            onPress={() => router.push('/stats' as never)}
            accessibilityLabel="Morning wake-up stats"
          >
            <Text style={styles.guardsBtnText}>STATS</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.guardsBtn,
              pressed && styles.guardsBtnPressed,
            ]}
            onPress={() => router.push('/onboarding')}
            accessibilityLabel="Permissions and protections setup"
          >
            <View
              style={[
                styles.guardDot,
                guardsActive !== null && guardsActive >= 4
                  ? styles.guardDotOk
                  : styles.guardDotWarn,
              ]}
            />
            <Text style={styles.guardsBtnText}>
              GUARDS{guardsActive !== null ? ` ${guardsActive}/6` : ''}
            </Text>
            <Ionicons
              name="chevron-forward"
              size={13}
              color={COLORS.textMuted}
            />
          </Pressable>
        </View>
      </View>

      {/* Typographic Hero Readout */}
      <View style={styles.heroSection}>
        <Text style={styles.heroKicker}>
          {nextAlarm ? 'NEXT ALARM IN' : 'SYSTEM STANDBY'}
        </Text>
        <Text style={styles.heroCountdown}>
          {nextAlarm ? formatCountdown(nextAlarm.triggerAt, now) : 'OFF'}
        </Text>

        <View style={styles.heroMetaRow}>
          {nextAlarm && nextTriggerFormatted ? (
            <>
              <Text style={styles.heroMetaPrimary}>
                {nextTriggerDay} {nextTriggerFormatted.timeText}{' '}
                {nextTriggerFormatted.period}
              </Text>
              <Text style={styles.heroMetaDot}>·</Text>
              <Text style={styles.heroMetaSecondary} numberOfLines={1}>
                {nextAlarm.alarm.label}
              </Text>
            </>
          ) : (
            <Text style={styles.heroMetaSecondary}>
              No armed alarms scheduled
            </Text>
          )}
        </View>
      </View>

      <View style={styles.divider} />

      {/* One-Tap Power Nap Strip */}
      <QuickNapBar />

      {/* Alarms List */}
      <FlatList
        data={alarms}
        keyExtractor={(item) => item.id}
        renderItem={renderAlarmRow}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          alarms.length > 0 ? (
            <View style={styles.listHeaderRow}>
              <Text style={styles.listHeaderLabel}>
                ALARMS ({enabledCount}/{alarms.length})
              </Text>
              <Text style={styles.listHeaderHint}>HOLD TO TEST</Text>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyDigits}>00:00</Text>
            <Text style={styles.emptyTitle}>No alarms configured</Text>
            <Text style={styles.emptySubtitle}>
              Tap + to arm a challenge alarm with max-volume lock and
              anti-shutdown protection.
            </Text>
          </View>
        }
      />

      {/* Tactile Hardware FAB */}
      <Pressable
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        onPress={() => router.push('/edit-alarm')}
        accessibilityLabel="Create new alarm"
      >
        <Ionicons name="add" size={30} color={COLORS.white} />
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusLed: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  ledArmed: {
    backgroundColor: COLORS.accent,
  },
  ledIdle: {
    backgroundColor: COLORS.textMuted,
  },
  brand: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 3,
    color: COLORS.textPrimary,
  },
  versionCode: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  guardsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  guardsBtnPressed: {
    backgroundColor: COLORS.surfacePressed,
  },
  guardDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  guardDotOk: {
    backgroundColor: COLORS.success,
  },
  guardDotWarn: {
    backgroundColor: COLORS.warning,
  },
  guardsBtnText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  heroSection: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.lg,
  },
  heroKicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  heroCountdown: {
    fontSize: 58,
    fontWeight: '300',
    letterSpacing: -2,
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  heroMetaPrimary: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.accent,
    letterSpacing: 0.6,
    fontVariant: ['tabular-nums'],
  },
  heroMetaDot: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  heroMetaSecondary: {
    fontSize: 13,
    color: COLORS.textSecondary,
    flex: 1,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  listContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: 116,
    gap: 10,
  },
  listHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  listHeaderLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.8,
    color: COLORS.textMuted,
  },
  listHeaderHint: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: COLORS.textMuted,
  },
  alarmRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  alarmRowDisabled: {
    opacity: 0.52,
  },
  alarmRowPressed: {
    backgroundColor: COLORS.surfaceElevated,
  },
  activeRail: {
    width: 3,
  },
  activeRailOn: {
    backgroundColor: COLORS.accent,
  },
  activeRailOff: {
    backgroundColor: COLORS.border,
  },
  alarmContent: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 8,
  },
  alarmTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeCluster: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  timeDigits: {
    fontSize: 44,
    fontWeight: '300',
    letterSpacing: -1.5,
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  periodLabel: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
    color: COLORS.accent,
  },
  digitsMuted: {
    color: COLORS.textMuted,
  },
  alarmBottomLine: {
    gap: 3,
  },
  alarmLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  textDim: {
    color: COLORS.textSecondary,
  },
  specText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: COLORS.textMuted,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 72,
    paddingHorizontal: SPACING.lg,
    gap: 8,
  },
  emptyDigits: {
    fontSize: 56,
    fontWeight: '200',
    letterSpacing: -2,
    color: COLORS.borderStrong,
    fontVariant: ['tabular-nums'],
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  fab: {
    position: 'absolute',
    right: SPACING.lg,
    bottom: SPACING.xl,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  fabPressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.9,
  },
});
