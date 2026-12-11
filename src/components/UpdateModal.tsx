import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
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
        if (!update.isForced && !isBusy) {
          onDismiss();
        }
      }}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={styles.iconBadge}>
              <Ionicons name="cloud-download-outline" size={24} color={COLORS.accent} />
            </View>
            <View style={styles.headerText}>
              <Text style={styles.title}>Update Available</Text>
              <Text style={styles.versionTag}>
                {update.tagName}
                {update.apkSizeBytes ? ` • ${formatBytes(update.apkSizeBytes)}` : ''}
              </Text>
            </View>
            {update.isForced ? (
              <View style={styles.forcePill}>
                <Text style={styles.forcePillText}>REQUIRED</Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.sectionLabel}>What&apos;s new</Text>
          <ScrollView style={styles.notesBox} showsVerticalScrollIndicator={false}>
            <Text style={styles.notesText}>{update.releaseNotes}</Text>
          </ScrollView>

          {isDownloading || isInstalling ? (
            <View style={styles.progressSection}>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${percent}%` }]} />
              </View>
              <View style={styles.progressMeta}>
                <ActivityIndicator size="small" color={COLORS.accent} />
                <Text style={styles.progressLabel}>
                  {isInstalling
                    ? 'Launching Android installer...'
                    : `Downloading APK... ${percent}%`}
                </Text>
              </View>
            </View>
          ) : null}

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle-outline" size={16} color={COLORS.danger} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <View style={styles.actionsRow}>
            {!update.isForced ? (
              <Pressable
                style={[styles.secondaryBtn, isBusy && styles.disabledBtn]}
                onPress={onDismiss}
                disabled={isBusy}
              >
                <Text style={styles.secondaryBtnText}>Later</Text>
              </Pressable>
            ) : null}

            <Pressable
              style={[styles.primaryBtn, isBusy && styles.disabledBtn]}
              onPress={onUpdateNow}
              disabled={isBusy}
            >
              <Text style={styles.primaryBtnText}>
                {isDownloading
                  ? `Downloading ${percent}%`
                  : isInstalling
                    ? 'Installing...'
                    : errorMessage
                      ? 'Retry Update'
                      : 'Update Now'}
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
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  versionTag: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  forcePill: {
    backgroundColor: COLORS.dangerSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  forcePillText: {
    color: COLORS.danger,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    color: COLORS.textMuted,
  },
  notesBox: {
    maxHeight: 160,
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  notesText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  progressSection: {
    gap: SPACING.sm,
  },
  progressTrack: {
    height: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.background,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.full,
  },
  progressMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  progressLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.dangerSoft,
    padding: SPACING.sm,
    borderRadius: RADIUS.sm,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    flex: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  primaryBtn: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
  disabledBtn: {
    opacity: 0.6,
  },
});
