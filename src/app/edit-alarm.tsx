import { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import { alarmService } from '@/services/alarmService';
import { alarmStorage } from '@/services/storage';
import {
  DEFAULT_ALARM_VALUES,
  type Alarm,
  type ChallengeDifficulty,
  type ChallengeType,
} from '@/types/alarm';
import {
  CHALLENGE_META,
  DAY_LABELS,
  RINGTONE_OPTIONS,
  formatTime24,
  parseTime,
} from '@/utils/alarmTime';

const CHALLENGE_TYPES: ChallengeType[] = ['MATH', 'SHAKE', 'BARCODE', 'TYPING', 'NONE'];
const DIFFICULTIES: { level: ChallengeDifficulty; label: string }[] = [
  { level: 1, label: 'Easy' },
  { level: 2, label: 'Medium' },
  { level: 3, label: 'Brutal' },
];

export default function EditAlarmScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();

  const existingAlarm = useMemo(
    () => (id ? alarmStorage.getAlarmById(id) : undefined),
    [id]
  );

  const initial = existingAlarm ?? {
    id: `alarm_${Date.now()}`,
    ...DEFAULT_ALARM_VALUES,
  };

  const initialTime = parseTime(initial.time);
  const [hours, setHours] = useState(initialTime.hours);
  const [minutes, setMinutes] = useState(initialTime.minutes);
  const [label, setLabel] = useState(initial.label);
  const [days, setDays] = useState<number[]>(initial.days);
  const [soundUri, setSoundUri] = useState(initial.soundUri);
  const [challengeType, setChallengeType] = useState<ChallengeType>(
    initial.challengeType
  );
  const [challengeDifficulty, setChallengeDifficulty] =
    useState<ChallengeDifficulty>(initial.challengeDifficulty);
  const [barcodeTarget, setBarcodeTarget] = useState(initial.barcodeTarget ?? '');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [maxSnoozes, setMaxSnoozes] = useState(initial.maxSnoozes);
  const [antiShutdownEnabled, setAntiShutdownEnabled] = useState(
    initial.antiShutdownEnabled
  );
  const [wakeUpCheckEnabled, setWakeUpCheckEnabled] = useState(
    initial.wakeUpCheckEnabled
  );
  const [wakeUpCheckDelayMinutes, setWakeUpCheckDelayMinutes] = useState(
    initial.wakeUpCheckDelayMinutes
  );
  const [jumpscareEnabled, setJumpscareEnabled] = useState(
    initial.jumpscareEnabled ?? true
  );

  const adjustHours = (delta: number) => {
    setHours((prev) => (prev + delta + 24) % 24);
  };

  const adjustMinutes = (delta: number) => {
    setMinutes((prev) => (prev + delta + 60) % 60);
  };

  const toggleDay = (dayIndex: number) => {
    setDays((prev) =>
      prev.includes(dayIndex)
        ? prev.filter((d) => d !== dayIndex)
        : [...prev, dayIndex].sort((a, b) => a - b)
    );
  };

  const handleSave = async () => {
    if (challengeType === 'BARCODE' && !barcodeTarget.trim()) {
      Alert.alert(
        'Barcode Target Required',
        'Enter or scan a target barcode value (e.g. your toothpaste or coffee maker) before saving.'
      );
      return;
    }

    const alarm: Alarm = {
      ...initial,
      time: formatTime24(hours, minutes),
      label: label.trim() || 'Wake Up',
      days,
      enabled: true,
      soundUri,
      snoozeCount: 0,
      maxSnoozes,
      challengeType,
      challengeDifficulty,
      barcodeTarget:
        challengeType === 'BARCODE' ? barcodeTarget.trim() : undefined,
      antiShutdownEnabled,
      wakeUpCheckEnabled,
      wakeUpCheckDelayMinutes,
      jumpscareEnabled,
      isCurrentlyRinging: false,
    };

    await alarmService.saveAndScheduleAlarm(alarm);
    router.back();
  };

  const handleDelete = () => {
    if (!existingAlarm) return;
    Alert.alert('Delete Alarm', 'Are you sure you want to remove this alarm?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void alarmService.deleteAlarm(existingAlarm.id);
          router.back();
        },
      },
    ]);
  };

  const displayHour12 = hours % 12 === 0 ? 12 : hours % 12;
  const period = hours >= 12 ? 'PM' : 'AM';

  return (
    <>
      <Stack.Screen
        options={{
          title: existingAlarm ? 'Edit Alarm' : 'New Alarm',
          headerRight: () => (
            <Pressable onPress={handleSave} style={styles.headerSaveBtn}>
              <Text style={styles.headerSaveText}>Save</Text>
            </Pressable>
          ),
        }}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* High-Contrast Touch Time Picker */}
        <View style={styles.timePickerCard}>
          <View style={styles.timeColumn}>
            <Pressable style={styles.stepBtn} onPress={() => adjustHours(1)}>
              <Ionicons name="chevron-up" size={28} color={COLORS.textPrimary} />
            </Pressable>
            <Text style={styles.pickerDigit}>
              {String(displayHour12).padStart(2, '0')}
            </Text>
            <Pressable style={styles.stepBtn} onPress={() => adjustHours(-1)}>
              <Ionicons name="chevron-down" size={28} color={COLORS.textPrimary} />
            </Pressable>
          </View>

          <Text style={styles.pickerColon}>:</Text>

          <View style={styles.timeColumn}>
            <Pressable style={styles.stepBtn} onPress={() => adjustMinutes(1)}>
              <Ionicons name="chevron-up" size={28} color={COLORS.textPrimary} />
            </Pressable>
            <Text style={styles.pickerDigit}>
              {String(minutes).padStart(2, '0')}
            </Text>
            <Pressable style={styles.stepBtn} onPress={() => adjustMinutes(-1)}>
              <Ionicons name="chevron-down" size={28} color={COLORS.textPrimary} />
            </Pressable>
          </View>

          <Pressable
            style={styles.periodToggle}
            onPress={() => adjustHours(12)}
          >
            <Text style={styles.periodToggleText}>{period}</Text>
          </Pressable>
        </View>

        {/* Repeat Days */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Repeat Days</Text>
          <View style={styles.daysRow}>
            {DAY_LABELS.map((dayLabel, index) => {
              const active = days.includes(index);
              return (
                <Pressable
                  key={dayLabel}
                  style={[styles.dayChip, active && styles.dayChipActive]}
                  onPress={() => toggleDay(index)}
                >
                  <Text
                    style={[
                      styles.dayChipText,
                      active && styles.dayChipTextActive,
                    ]}
                  >
                    {dayLabel.slice(0, 2)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Label */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Alarm Label</Text>
          <TextInput
            style={styles.input}
            value={label}
            onChangeText={setLabel}
            placeholder="e.g. Morning Gym, Work"
            placeholderTextColor={COLORS.textMuted}
            maxLength={40}
          />
        </View>

        {/* Ringtone */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Alarm Sound</Text>
          <View style={styles.chipsWrap}>
            {RINGTONE_OPTIONS.map((option) => {
              const selected = soundUri === option.id;
              return (
                <Pressable
                  key={option.id}
                  style={[styles.optionPill, selected && styles.optionPillActive]}
                  onPress={() => setSoundUri(option.id)}
                >
                  <Ionicons
                    name="volume-high-outline"
                    size={15}
                    color={selected ? COLORS.white : COLORS.textSecondary}
                  />
                  <Text
                    style={[
                      styles.optionPillText,
                      selected && styles.optionPillTextActive,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Wake-Up Challenge */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Wake-Up Mission</Text>
          <View style={styles.challengeList}>
            {CHALLENGE_TYPES.map((type) => {
              const meta = CHALLENGE_META[type];
              const selected = challengeType === type;
              return (
                <Pressable
                  key={type}
                  style={[
                    styles.challengeCard,
                    selected && styles.challengeCardActive,
                  ]}
                  onPress={() => setChallengeType(type)}
                >
                  <Ionicons
                    name={meta.icon as keyof typeof Ionicons.glyphMap}
                    size={22}
                    color={selected ? COLORS.accent : COLORS.textSecondary}
                  />
                  <View style={styles.challengeBody}>
                    <Text style={styles.challengeTitle}>{meta.label}</Text>
                    <Text style={styles.challengeDesc}>{meta.description}</Text>
                  </View>
                  {selected ? (
                    <Ionicons
                      name="checkmark-circle"
                      size={22}
                      color={COLORS.accent}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          {challengeType !== 'NONE' ? (
            <View style={styles.subCard}>
              <Text style={styles.subLabel}>Mission Difficulty</Text>
              <View style={styles.segmentRow}>
                {DIFFICULTIES.map((diff) => {
                  const active = challengeDifficulty === diff.level;
                  return (
                    <Pressable
                      key={diff.level}
                      style={[
                        styles.segmentBtn,
                        active && styles.segmentBtnActive,
                      ]}
                      onPress={() => setChallengeDifficulty(diff.level)}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          active && styles.segmentTextActive,
                        ]}
                      >
                        {diff.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {challengeType === 'BARCODE' ? (
            <View style={styles.subCard}>
              <Text style={styles.subLabel}>Registered Barcode / QR Value</Text>
              <TextInput
                style={styles.input}
                value={barcodeTarget}
                onChangeText={setBarcodeTarget}
                placeholder="Enter barcode digits or QR text"
                placeholderTextColor={COLORS.textMuted}
              />
              <Pressable
                style={styles.scanBtn}
                onPress={async () => {
                  if (!cameraPermission?.granted) {
                    const res = await requestCameraPermission();
                    if (!res.granted) return;
                  }
                  setScannerOpen(true);
                }}
              >
                <Ionicons name="scan-outline" size={18} color={COLORS.accent} />
                <Text style={styles.scanBtnText}>Scan Barcode with Camera</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {/* Snooze Limit */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Max Snoozes</Text>
          <View style={styles.segmentRow}>
            {[0, 1, 2, 3].map((count) => {
              const active = maxSnoozes === count;
              return (
                <Pressable
                  key={count}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  onPress={() => setMaxSnoozes(count)}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      active && styles.segmentTextActive,
                    ]}
                  >
                    {count === 0 ? 'None' : `${count}x`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Anti-Cheat Protections */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Anti-Cheat Protections</Text>

          <View style={styles.toggleRow}>
            <View style={styles.toggleText}>
              <Text style={styles.toggleTitle}>Anti-Shutdown Protection</Text>
              <Text style={styles.toggleDesc}>
                Blocks power menu, locks alarm volume to max, and resumes after
                forced reboot.
              </Text>
            </View>
            <Switch
              value={antiShutdownEnabled}
              onValueChange={setAntiShutdownEnabled}
              trackColor={{ false: COLORS.border, true: COLORS.successSoft }}
              thumbColor={antiShutdownEnabled ? COLORS.success : COLORS.textMuted}
            />
          </View>

          <View style={styles.toggleRow}>
            <View style={styles.toggleText}>
              <Text style={styles.toggleTitle}>Surprise Jumpscare</Text>
              <Text style={styles.toggleDesc}>
                Occasionally (~35% chance) flashes a full-screen jumpscare
                mid-mission to jolt you awake.
              </Text>
            </View>
            <Switch
              value={jumpscareEnabled}
              onValueChange={setJumpscareEnabled}
              trackColor={{ false: COLORS.border, true: COLORS.dangerSoft }}
              thumbColor={jumpscareEnabled ? COLORS.danger : COLORS.textMuted}
            />
          </View>

          <View style={styles.toggleRow}>
            <View style={styles.toggleText}>
              <Text style={styles.toggleTitle}>Wake-Up Check</Text>
              <Text style={styles.toggleDesc}>
                Sends a confirmation check {wakeUpCheckDelayMinutes} min after
                dismissal; restarts alarm if ignored for 60s.
              </Text>
            </View>
            <Switch
              value={wakeUpCheckEnabled}
              onValueChange={setWakeUpCheckEnabled}
              trackColor={{ false: COLORS.border, true: COLORS.accentSoft }}
              thumbColor={wakeUpCheckEnabled ? COLORS.accent : COLORS.textMuted}
            />
          </View>

          {wakeUpCheckEnabled ? (
            <View style={styles.segmentRow}>
              {[5, 7, 10].map((mins) => {
                const active = wakeUpCheckDelayMinutes === mins;
                return (
                  <Pressable
                    key={mins}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                    onPress={() => setWakeUpCheckDelayMinutes(mins)}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        active && styles.segmentTextActive,
                      ]}
                    >
                      {mins} min
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>

        <Pressable style={styles.saveFullBtn} onPress={handleSave}>
          <Text style={styles.saveFullBtnText}>Save Alarm</Text>
        </Pressable>

        {existingAlarm ? (
          <Pressable style={styles.deleteBtn} onPress={handleDelete}>
            <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
            <Text style={styles.deleteBtnText}>Delete Alarm</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <Modal
        visible={scannerOpen}
        animationType="slide"
        onRequestClose={() => setScannerOpen(false)}
      >
        <View style={styles.scannerModal}>
          <CameraView
            style={styles.scannerCamera}
            facing="back"
            barcodeScannerSettings={{
              barcodeTypes: [
                'qr',
                'ean13',
                'ean8',
                'upc_a',
                'upc_e',
                'code128',
                'code39',
              ],
            }}
            onBarcodeScanned={(result) => {
              if (result.data) {
                setBarcodeTarget(result.data.trim());
                setScannerOpen(false);
              }
            }}
          />
          <Pressable
            style={styles.scannerCloseBtn}
            onPress={() => setScannerOpen(false)}
          >
            <Text style={styles.scannerCloseText}>Cancel Scan</Text>
          </Pressable>
        </View>
      </Modal>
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
    gap: SPACING.lg,
    paddingBottom: 48,
  },
  headerSaveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.accent,
  },
  headerSaveText: {
    color: COLORS.white,
    fontWeight: '800',
    fontSize: 14,
  },
  timePickerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: SPACING.lg,
  },
  timeColumn: {
    alignItems: 'center',
    gap: SPACING.xs,
  },
  stepBtn: {
    width: 64,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerDigit: {
    fontSize: 54,
    fontWeight: '900',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  pickerColon: {
    fontSize: 48,
    fontWeight: '900',
    color: COLORS.accent,
    marginBottom: 4,
  },
  periodToggle: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accent,
  },
  periodToggleText: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.accent,
  },
  section: {
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
    color: COLORS.textMuted,
  },
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  dayChip: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  dayChipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  dayChipText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textSecondary,
  },
  dayChipTextActive: {
    color: COLORS.white,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 14,
    color: COLORS.textPrimary,
    fontSize: 16,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  optionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  optionPillActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  optionPillText: {
    color: COLORS.textSecondary,
    fontWeight: '700',
    fontSize: 13,
  },
  optionPillTextActive: {
    color: COLORS.white,
  },
  challengeList: {
    gap: SPACING.sm,
  },
  challengeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  challengeCardActive: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.surfaceElevated,
  },
  challengeBody: {
    flex: 1,
  },
  challengeTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  challengeDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  subCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  subLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  segmentBtnActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  segmentText: {
    color: COLORS.textSecondary,
    fontWeight: '800',
    fontSize: 14,
  },
  segmentTextActive: {
    color: COLORS.white,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  toggleText: {
    flex: 1,
  },
  toggleTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  toggleDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 3,
    lineHeight: 17,
  },
  saveFullBtn: {
    backgroundColor: COLORS.accent,
    paddingVertical: 16,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  saveFullBtnText: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: '900',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.dangerSoft,
  },
  deleteBtnText: {
    color: COLORS.danger,
    fontSize: 15,
    fontWeight: '800',
  },
  scanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accent,
  },
  scanBtnText: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '800',
  },
  scannerModal: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scannerCamera: {
    flex: 1,
  },
  scannerCloseBtn: {
    padding: SPACING.lg,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
  },
  scannerCloseText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
});
