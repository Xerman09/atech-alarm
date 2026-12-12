import { type ComponentRef, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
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
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AlarmEngine } from '../../modules/alarm-engine';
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

const CHALLENGE_TYPES: ChallengeType[] = [
  'RANDOM',
  'MATH',
  'MEMORY',
  'STEPS',
  'PHOTO',
  'REACTION',
  'SQUATS',
  'SHAKE',
  'BARCODE',
  'TYPING',
  'NONE',
];

const DIFFICULTIES: {
  level: ChallengeDifficulty;
  short: string;
  name: string;
  summary: string;
}[] = [
  { level: 1, short: 'L1', name: 'Easy', summary: 'Light warm-up mission' },
  { level: 2, short: 'L2', name: 'Medium', summary: 'Standard wake-up load' },
  { level: 3, short: 'L3', name: 'Hard', summary: 'Heavy cognitive / physical load' },
  {
    level: 4,
    short: 'L4',
    name: 'HARDMODE',
    summary: 'Zero snoozes · brutal target · 55% jumpscare chance',
  },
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
  const [photoTargetUri, setPhotoTargetUri] = useState(
    initial.photoTargetUri ?? ''
  );
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const photoCameraRef = useRef<ComponentRef<typeof CameraView>>(null);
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
  const [flashlightEnabled, setFlashlightEnabled] = useState(
    initial.flashlightEnabled ?? true
  );
  const [accountabilityPhone, setAccountabilityPhone] = useState(
    initial.accountabilityPhone ?? ''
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
      maxSnoozes: challengeDifficulty === 4 ? 0 : maxSnoozes,
      challengeType,
      challengeDifficulty,
      barcodeTarget:
        challengeType === 'BARCODE' ? barcodeTarget.trim() : undefined,
      photoTargetUri:
        challengeType === 'PHOTO' && photoTargetUri
          ? photoTargetUri
          : undefined,
      antiShutdownEnabled,
      wakeUpCheckEnabled,
      wakeUpCheckDelayMinutes,
      jumpscareEnabled,
      flashlightEnabled,
      accountabilityPhone: accountabilityPhone.trim() || undefined,
      accountabilityDelayMinutes: 3,
      isCurrentlyRinging: false,
    };

    await alarmService.saveAndScheduleAlarm(alarm);
    router.back();
  };

  const handleDelete = () => {
    if (!existingAlarm) return;
    Alert.alert('Delete Alarm', 'Remove this alarm permanently?', [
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

  const isCustomSound =
    soundUri.startsWith('file://') || soundUri.startsWith('content://');

  const handlePickCustomAudio = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]?.uri) return;
      const asset = result.assets[0];
      const ext = asset.name?.split('.').pop() || 'mp3';
      const dest = `${FileSystem.documentDirectory}custom_tone_${initial.id}.${ext}`;
      await FileSystem.copyAsync({ from: asset.uri, to: dest });
      setSoundUri(dest);
    } catch {
      Alert.alert('Audio Error', 'Could not import the selected audio file.');
    }
  };

  const displayHour12 = hours % 12 === 0 ? 12 : hours % 12;
  const isPM = hours >= 12;

  return (
    <>
      <Stack.Screen
        options={{
          title: existingAlarm ? 'EDIT ALARM' : 'NEW ALARM',
          headerTitleStyle: {
            fontSize: 13,
            fontWeight: '800',
            color: COLORS.textPrimary,
          },
          headerRight: () => (
            <Pressable
              onPress={() => {
                void handleSave();
              }}
              style={styles.headerSaveBtn}
            >
              <Text style={styles.headerSaveText}>SAVE</Text>
            </Pressable>
          ),
        }}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Precision Time Setter Stage */}
        <View style={styles.dialStage}>
          <View style={styles.dialColumn}>
            <Pressable
              style={({ pressed }) => [
                styles.rockerBtn,
                pressed && styles.rockerPressed,
              ]}
              onPress={() => adjustHours(1)}
            >
              <Ionicons name="add" size={22} color={COLORS.textSecondary} />
            </Pressable>
            <Text style={styles.dialDigits}>
              {String(displayHour12).padStart(2, '0')}
            </Text>
            <Pressable
              style={({ pressed }) => [
                styles.rockerBtn,
                pressed && styles.rockerPressed,
              ]}
              onPress={() => adjustHours(-1)}
            >
              <Ionicons name="remove" size={22} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <Text style={styles.dialColon}>:</Text>

          <View style={styles.dialColumn}>
            <Pressable
              style={({ pressed }) => [
                styles.rockerBtn,
                pressed && styles.rockerPressed,
              ]}
              onPress={() => adjustMinutes(1)}
              onLongPress={() => adjustMinutes(10)}
            >
              <Ionicons name="add" size={22} color={COLORS.textSecondary} />
            </Pressable>
            <Text style={styles.dialDigits}>
              {String(minutes).padStart(2, '0')}
            </Text>
            <Pressable
              style={({ pressed }) => [
                styles.rockerBtn,
                pressed && styles.rockerPressed,
              ]}
              onPress={() => adjustMinutes(-1)}
              onLongPress={() => adjustMinutes(-10)}
            >
              <Ionicons name="remove" size={22} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.periodStack}>
            <Pressable
              style={[styles.periodBtn, !isPM && styles.periodBtnActive]}
              onPress={() => {
                if (isPM) adjustHours(-12);
              }}
            >
              <Text
                style={[styles.periodText, !isPM && styles.periodTextActive]}
              >
                AM
              </Text>
            </Pressable>
            <Pressable
              style={[styles.periodBtn, isPM && styles.periodBtnActive]}
              onPress={() => {
                if (!isPM) adjustHours(12);
              }}
            >
              <Text
                style={[styles.periodText, isPM && styles.periodTextActive]}
              >
                PM
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Repeat Days Matrix */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionKicker}>SCHEDULE</Text>
            <View style={styles.presetRow}>
              <Pressable onPress={() => setDays([1, 2, 3, 4, 5])}>
                <Text style={styles.presetLink}>Weekdays</Text>
              </Pressable>
              <Text style={styles.presetSep}>·</Text>
              <Pressable onPress={() => setDays([0, 1, 2, 3, 4, 5, 6])}>
                <Text style={styles.presetLink}>Daily</Text>
              </Pressable>
              <Text style={styles.presetSep}>·</Text>
              <Pressable onPress={() => setDays([])}>
                <Text style={styles.presetLink}>Once</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.daysRow}>
            {DAY_LABELS.map((dayLabel, index) => {
              const active = days.includes(index);
              return (
                <Pressable
                  key={dayLabel}
                  style={[styles.dayCell, active && styles.dayCellActive]}
                  onPress={() => toggleDay(index)}
                >
                  <Text
                    style={[
                      styles.dayCellText,
                      active && styles.dayCellTextActive,
                    ]}
                  >
                    {dayLabel.slice(0, 1)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Wake-Up Mission Grid */}
        <View style={styles.section}>
          <Text style={styles.sectionKicker}>WAKE-UP MISSION</Text>
          <View style={styles.missionGrid}>
            {CHALLENGE_TYPES.map((type) => {
              const meta = CHALLENGE_META[type];
              const selected = challengeType === type;
              return (
                <Pressable
                  key={type}
                  style={[
                    styles.missionTile,
                    selected && styles.missionTileActive,
                  ]}
                  onPress={() => setChallengeType(type)}
                >
                  <Ionicons
                    name={meta.icon as keyof typeof Ionicons.glyphMap}
                    size={18}
                    color={selected ? COLORS.accent : COLORS.textMuted}
                  />
                  <Text
                    style={[
                      styles.missionTileLabel,
                      selected && styles.missionTileLabelActive,
                    ]}
                  >
                    {meta.shortLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {challengeType !== 'NONE' ? (
            <View style={styles.levelBlock}>
              <View style={styles.levelHeader}>
                <Text style={styles.levelKicker}>LEVEL</Text>
                <Text
                  style={[
                    styles.levelSummary,
                    challengeDifficulty === 4 && styles.levelSummaryHardmode,
                  ]}
                >
                  {
                    DIFFICULTIES.find((d) => d.level === challengeDifficulty)
                      ?.summary
                  }
                </Text>
              </View>
              <View style={styles.difficultyBar}>
                {DIFFICULTIES.map((diff) => {
                  const active = challengeDifficulty === diff.level;
                  const isHardmode = diff.level === 4;
                  return (
                    <Pressable
                      key={diff.level}
                      style={[
                        styles.diffSegment,
                        active &&
                          (isHardmode
                            ? styles.diffSegmentHardmode
                            : styles.diffSegmentActive),
                      ]}
                      onPress={() => {
                        setChallengeDifficulty(diff.level);
                        if (isHardmode) {
                          setMaxSnoozes(0);
                        }
                      }}
                    >
                      <Text
                        style={[
                          styles.diffCode,
                          active && styles.diffTextActive,
                          isHardmode && !active && styles.diffHardmodeIdle,
                        ]}
                      >
                        {diff.short}
                      </Text>
                      <Text
                        style={[
                          styles.diffText,
                          active && styles.diffTextActive,
                          isHardmode && !active && styles.diffHardmodeIdle,
                        ]}
                        numberOfLines={1}
                      >
                        {diff.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {challengeType === 'PHOTO' ? (
            <View style={styles.barcodePanel}>
              {photoTargetUri ? (
                <Image
                  source={{ uri: photoTargetUri }}
                  style={{ width: 48, height: 48, borderRadius: 8 }}
                />
              ) : null}
              <Pressable
                style={[styles.scanBtn, { flex: 1, justifyContent: 'center', paddingVertical: 14 }]}
                onPress={async () => {
                  if (!cameraPermission?.granted) {
                    const res = await requestCameraPermission();
                    if (!res.granted) return;
                  }
                  setPhotoModalOpen(true);
                }}
              >
                <Ionicons name="camera-outline" size={16} color={COLORS.accent} />
                <Text style={styles.scanBtnText}>
                  {photoTargetUri ? 'RETAKE TARGET PHOTO' : 'CAPTURE TARGET PHOTO'}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {challengeType === 'BARCODE' ? (
            <View style={styles.barcodePanel}>
              <TextInput
                style={styles.barcodeInput}
                value={barcodeTarget}
                onChangeText={setBarcodeTarget}
                placeholder="Target barcode or QR value"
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
                <Ionicons name="scan-outline" size={16} color={COLORS.accent} />
                <Text style={styles.scanBtnText}>SCAN</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {/* Unified Hardware Settings Group */}
        <View style={styles.section}>
          <Text style={styles.sectionKicker}>PARAMETERS</Text>
          <View style={styles.groupSurface}>
            <View style={styles.groupRow}>
              <Text style={styles.rowLabel}>Label</Text>
              <TextInput
                style={styles.inlineInput}
                value={label}
                onChangeText={setLabel}
                placeholder="Wake Up"
                placeholderTextColor={COLORS.textMuted}
                maxLength={40}
                textAlign="right"
              />
            </View>

            <View style={styles.rowDivider} />

            <View style={styles.groupRowStacked}>
              <View style={styles.toneHeaderRow}>
                <Text style={styles.rowLabel}>Alarm Tone</Text>
                <Pressable
                  style={styles.previewToneBtn}
                  onPress={() => {
                    void AlarmEngine.previewTone(soundUri);
                  }}
                >
                  <Ionicons name="volume-high-outline" size={14} color={COLORS.accent} />
                  <Text style={styles.previewToneText}>PREVIEW 2S</Text>
                </Pressable>
              </View>
              <View style={styles.toneChips}>
                {RINGTONE_OPTIONS.map((option) => {
                  const selected = soundUri === option.id;
                  return (
                    <Pressable
                      key={option.id}
                      style={[
                        styles.toneChip,
                        selected && styles.toneChipActive,
                      ]}
                      onPress={() => setSoundUri(option.id)}
                    >
                      <Text
                        style={[
                          styles.toneChipText,
                          selected && styles.toneChipTextActive,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  style={[
                    styles.toneChip,
                    isCustomSound && styles.toneChipActive,
                  ]}
                  onPress={() => {
                    void handlePickCustomAudio();
                  }}
                >
                  <Text
                    style={[
                      styles.toneChipText,
                      isCustomSound && styles.toneChipTextActive,
                    ]}
                  >
                    {isCustomSound ? 'Custom Audio ✓' : '+ Custom MP3'}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.rowDivider} />

            <View style={styles.groupRow}>
              <Text style={styles.rowLabel}>Max Snoozes</Text>
              <View style={styles.snoozeRow}>
                {[0, 1, 2, 3].map((count) => {
                  const active = maxSnoozes === count;
                  return (
                    <Pressable
                      key={count}
                      style={[
                        styles.snoozePill,
                        active && styles.snoozePillActive,
                      ]}
                      onPress={() => setMaxSnoozes(count)}
                    >
                      <Text
                        style={[
                          styles.snoozePillText,
                          active && styles.snoozePillTextActive,
                        ]}
                      >
                        {count}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        </View>

        {/* Anti-Cheat Protection Group */}
        <View style={styles.section}>
          <Text style={styles.sectionKicker}>ANTI-CHEAT</Text>
          <View style={styles.groupSurface}>
            <View style={styles.groupRow}>
              <View style={styles.rowCopy}>
                <Text style={styles.rowLabel}>Anti-Shutdown Guard</Text>
                <Text style={styles.rowSub}>
                  Blocks power menu & resumes after reboot
                </Text>
              </View>
              <Switch
                value={antiShutdownEnabled}
                onValueChange={setAntiShutdownEnabled}
                trackColor={{ false: COLORS.border, true: COLORS.accent }}
                thumbColor={COLORS.white}
              />
            </View>

            <View style={styles.rowDivider} />

            <View style={styles.groupRow}>
              <View style={styles.rowCopy}>
                <Text style={styles.rowLabel}>Surprise Jumpscare</Text>
                <Text style={styles.rowSub}>
                  Unpredictable (~35% chance) mid-mission scare
                </Text>
              </View>
              <Switch
                value={jumpscareEnabled}
                onValueChange={setJumpscareEnabled}
                trackColor={{ false: COLORS.border, true: COLORS.danger }}
                thumbColor={COLORS.white}
              />
            </View>

            <View style={styles.rowDivider} />

            <View style={styles.groupRow}>
              <View style={styles.rowCopy}>
                <Text style={styles.rowLabel}>Flashlight Strobe</Text>
                <Text style={styles.rowSub}>
                  Flashes rear camera LED torch rapidly while ringing
                </Text>
              </View>
              <Switch
                value={flashlightEnabled}
                onValueChange={setFlashlightEnabled}
                trackColor={{ false: COLORS.border, true: COLORS.accent }}
                thumbColor={COLORS.white}
              />
            </View>

            <View style={styles.rowDivider} />

            <View style={styles.groupRow}>
              <View style={styles.rowCopy}>
                <Text style={styles.rowLabel}>Wake-Up Check</Text>
                <Text style={styles.rowSub}>
                  Confirm awake after {wakeUpCheckDelayMinutes}m or alarm
                  restarts
                </Text>
              </View>
              <Switch
                value={wakeUpCheckEnabled}
                onValueChange={setWakeUpCheckEnabled}
                trackColor={{ false: COLORS.border, true: COLORS.accent }}
                thumbColor={COLORS.white}
              />
            </View>

            {wakeUpCheckEnabled ? (
              <>
                <View style={styles.rowDivider} />
                <View style={styles.groupRow}>
                  <Text style={styles.rowSub}>Check Delay</Text>
                  <View style={styles.snoozeRow}>
                    {[5, 7, 10].map((mins) => {
                      const active = wakeUpCheckDelayMinutes === mins;
                      return (
                        <Pressable
                          key={mins}
                          style={[
                            styles.snoozePill,
                            active && styles.snoozePillActive,
                          ]}
                          onPress={() => setWakeUpCheckDelayMinutes(mins)}
                        >
                          <Text
                            style={[
                              styles.snoozePillText,
                              active && styles.snoozePillTextActive,
                            ]}
                          >
                            {mins}m
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </>
            ) : null}

            <View style={styles.rowDivider} />

            <View style={styles.groupRow}>
              <View style={styles.rowCopy}>
                <Text style={styles.rowLabel}>Backup Friend SMS</Text>
                <Text style={styles.rowSub}>
                  Alerts this number if un-dismissed after 3 min
                </Text>
              </View>
              <TextInput
                style={styles.inlineInput}
                value={accountabilityPhone}
                onChangeText={setAccountabilityPhone}
                placeholder="Optional phone"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="phone-pad"
                textAlign="right"
              />
            </View>
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.saveBtn,
            pressed && styles.saveBtnPressed,
          ]}
          onPress={() => {
            void handleSave();
          }}
        >
          <Text style={styles.saveBtnText}>ARM ALARM</Text>
        </Pressable>

        {existingAlarm ? (
          <Pressable style={styles.deleteLink} onPress={handleDelete}>
            <Text style={styles.deleteLinkText}>DELETE ALARM</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <Modal
        visible={photoModalOpen}
        animationType="slide"
        onRequestClose={() => setPhotoModalOpen(false)}
      >
        <View style={styles.scannerModal}>
          <CameraView
            ref={photoCameraRef}
            style={styles.scannerCamera}
            facing="back"
          />
          <Pressable
            style={[styles.saveBtn, { margin: SPACING.md }]}
            onPress={async () => {
              const pic = await photoCameraRef.current?.takePictureAsync({
                quality: 0.35,
              });
              if (pic?.uri) {
                const dest = `${FileSystem.documentDirectory}photo_target_${initial.id}.jpg`;
                await FileSystem.copyAsync({ from: pic.uri, to: dest });
                setPhotoTargetUri(dest);
              }
              setPhotoModalOpen(false);
            }}
          >
            <Text style={styles.saveBtnText}>SAVE REFERENCE PHOTO</Text>
          </Pressable>
          <Pressable
            style={styles.scannerCloseBtn}
            onPress={() => setPhotoModalOpen(false)}
          >
            <Text style={styles.scannerCloseText}>CANCEL</Text>
          </Pressable>
        </View>
      </Modal>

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
            <Text style={styles.scannerCloseText}>CANCEL SCAN</Text>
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
    gap: 28,
    paddingBottom: 56,
  },
  headerSaveBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  headerSaveText: {
    color: COLORS.accent,
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 1.4,
  },
  dialStage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  dialColumn: {
    alignItems: 'center',
    gap: 6,
  },
  rockerBtn: {
    width: 72,
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rockerPressed: {
    backgroundColor: COLORS.surfacePressed,
  },
  dialDigits: {
    fontSize: 68,
    fontWeight: '300',
    letterSpacing: -2,
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  dialColon: {
    fontSize: 52,
    fontWeight: '200',
    color: COLORS.accent,
    marginBottom: 8,
  },
  periodStack: {
    gap: 8,
    marginLeft: 6,
  },
  periodBtn: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  periodBtnActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  periodText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    color: COLORS.textMuted,
  },
  periodTextActive: {
    color: COLORS.white,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.8,
    color: COLORS.textMuted,
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  presetLink: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  presetSep: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  daysRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dayCell: {
    flex: 1,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellActive: {
    backgroundColor: COLORS.textPrimary,
    borderColor: COLORS.textPrimary,
  },
  dayCellText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textMuted,
  },
  dayCellTextActive: {
    color: COLORS.black,
  },
  missionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  missionTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  missionTileActive: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accentSoft,
  },
  missionTileLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  missionTileLabelActive: {
    color: COLORS.textPrimary,
  },
  difficultyBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 3,
    gap: 3,
  },
  levelBlock: {
    gap: 8,
  },
  levelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  levelKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.6,
    color: COLORS.textMuted,
  },
  levelSummary: {
    fontSize: 11,
    color: COLORS.textSecondary,
    flex: 1,
    textAlign: 'right',
  },
  levelSummaryHardmode: {
    color: COLORS.danger,
    fontWeight: '700',
  },
  diffSegment: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: RADIUS.xs,
    alignItems: 'center',
    gap: 2,
  },
  diffSegmentActive: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  diffSegmentHardmode: {
    backgroundColor: COLORS.danger,
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  diffCode: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    color: COLORS.textMuted,
  },
  diffHardmodeIdle: {
    color: COLORS.danger,
  },
  diffText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textMuted,
  },
  diffTextActive: {
    color: COLORS.textPrimary,
  },
  barcodePanel: {
    flexDirection: 'row',
    gap: 8,
  },
  barcodeInput: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  scanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  scanBtnText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  groupSurface: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  groupRowStacked: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  rowDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginLeft: 16,
  },
  rowCopy: {
    flex: 1,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  rowSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  inlineInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '500',
  },
  toneChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  toneHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewToneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.xs,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  previewToneText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
    color: COLORS.accent,
  },
  toneChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  toneChipActive: {
    backgroundColor: COLORS.textPrimary,
    borderColor: COLORS.textPrimary,
  },
  toneChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  toneChipTextActive: {
    color: COLORS.black,
  },
  snoozeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  snoozePill: {
    minWidth: 38,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: RADIUS.xs,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  snoozePillActive: {
    backgroundColor: COLORS.textPrimary,
    borderColor: COLORS.textPrimary,
  },
  snoozePillText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  snoozePillTextActive: {
    color: COLORS.black,
  },
  saveBtn: {
    backgroundColor: COLORS.accent,
    paddingVertical: 18,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  saveBtnPressed: {
    opacity: 0.88,
  },
  saveBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  deleteLink: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  deleteLinkText: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.6,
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
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  scannerCloseText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.6,
  },
});
