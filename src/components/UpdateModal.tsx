import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { AvailableUpdate, UpdateStatus } from '@/hooks/useGitHubUpdater';

interface UpdateModalProps {
  visible: boolean;
  update: AvailableUpdate | null;
  status: UpdateStatus;
  downloadProgress: number;
  errorMessage: string | null;
  onDismiss: () => void;
  onUpdateNow: () => void;
}

function formatBytes(bytes: number): string {
  if (!bytes) return '';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UpdateModal({
  visible,
  update,
  status,
  downloadProgress,
  errorMessage,
  onDismiss,
  onUpdateNow,
}: UpdateModalProps) {
  if (!update) return null;

  const isDownloading = status === 'downloading';
  const isInstalling = status === 'installing';
  const isBusy = isDownloading || isInstalling;
  const percent = Math.round(downloadProgress * 100);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!update.isForced && !isBusy) onDismiss();
      }}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.topRow}>
            <Text style={styles.kicker}>
              {update.isForced ? 'REQUIRED UPDATE' : 'NEW RELEASE'}
            </Text>
            <Text style={styles.meta}>
              {update.tagName}
              {update.apkSizeBytes ? `  ·  ${formatBytes(update.apkSizeBytes)}` : ''}
            </Text>
          </View>

          <Text style={styles.title}>Update Available</Text>

          <ScrollView style={styles.notesBox} showsVerticalScrollIndicator={false}>
            <Text style={styles.notesText}>{update.releaseNotes}</Text>
          </ScrollView>

          {isDownloading || isInstalling ? (
            <View style={styles.progressSection}>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${percent}%` }]} />
              </View>
              <View style={styles.progressRow}>
                <ActivityIndicator size="small" color={COLORS.accent} />
                <Text style={styles.progressText}>
                  {isInstalling
                    ? 'LAUNCHING INSTALLER...'
                    : `DOWNLOADING APK  ${percent}%`}
                </Text>
              </View>
            </View>
          ) : null}

          {errorMessage ? (
            <Text style={styles.errorText}>{errorMessage}</Text>
          ) : null}

          <View style={styles.actionsRow}>
            {!update.isForced ? (
              <Pressable
                style={[styles.secondaryBtn, isBusy && styles.disabled]}
                onPress={onDismiss}
                disabled={isBusy}
              >
                <Text style={styles.secondaryText}>LATER</Text>
              </Pressable>
            ) : null}

            <Pressable
              style={[styles.primaryBtn, isBusy && styles.disabled]}
              onPress={onUpdateNow}
              disabled={isBusy}
            >
              <Text style={styles.primaryText}>
                {isDownloading
                  ? `${percent}%`
                  : isInstalling
                    ? 'INSTALLING'
                    : errorMessage
                      ? 'RETRY'
                      : 'UPDATE NOW'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.86)',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.lg,
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kicker: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.8,
    color: COLORS.accent,
  },
  meta: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  notesBox: {
    maxHeight: 150,
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.sm,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  notesText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 20,
  },
  progressSection: {
    gap: 8,
  },
  progressTrack: {
    height: 4,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.accent,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    fontVariant: ['tabular-nums'],
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
  },
  secondaryText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  primaryBtn: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
  },
  primaryText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.6,
  },
  disabled: {
    opacity: 0.55,
  },
});
