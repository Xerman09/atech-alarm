import { type ComponentRef, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as FileSystem from 'expo-file-system/legacy';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import { TypingChallenge } from '@/components/challenges/TypingChallenge';

interface PhotoMatchChallengeProps {
  photoTargetUri?: string;
  onComplete: () => void;
}

const EMERGENCY_PHRASE =
  'I am using the emergency photo override because I am awake and away from my registered photo spot right now.';

/**
 * Computes a lightweight 16-bucket byte-distribution signature from base64 JPEG
 * data to verify a live photo is reasonably similar (not a pitch-black lens cover).
 */
function computeSignature(base64: string): number[] {
  const buckets = new Array<number>(16).fill(0);
  const step = Math.max(1, Math.floor(base64.length / 2000));
  let total = 0;
  for (let i = 0; i < base64.length; i += step) {
    buckets[base64.charCodeAt(i) % 16]++;
    total++;
  }
  return total > 0 ? buckets.map((b) => b / total) : buckets;
}

function computeSimilarity(a: number[], b: number[]): number {
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff += Math.abs(a[i] - b[i]);
  }
  return Math.max(0, 1 - diff / 2);
}

export function PhotoMatchChallenge({
  photoTargetUri,
  onComplete,
}: PhotoMatchChallengeProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<ComponentRef<typeof CameraView>>(null);
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [useFallback, setUseFallback] = useState(false);

  if (useFallback) {
    return (
      <View style={styles.container}>
        <Text style={styles.fallbackTitle}>EMERGENCY PHOTO OVERRIDE</Text>
        <TypingChallenge
          difficulty={3}
          customPhrase={EMERGENCY_PHRASE}
          onComplete={onComplete}
        />
        <Pressable style={styles.linkBtn} onPress={() => setUseFallback(false)}>
          <Text style={styles.linkText}>Return to Photo Match</Text>
        </Pressable>
      </View>
    );
  }

  const handleCapture = async () => {
    if (!cameraRef.current || checking) return;
    setChecking(true);
    setFeedback(null);

    try {
      const captured = await cameraRef.current.takePictureAsync({
        quality: 0.25,
        base64: true,
      });

      if (!captured?.base64 || captured.base64.length < 2500) {
        setFeedback('Photo too dark or covered — turn on a light and try again!');
        setChecking(false);
        return;
      }

      if (!photoTargetUri) {
        onComplete();
        return;
      }

      const refBase64 = await FileSystem.readAsStringAsync(photoTargetUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const similarity = computeSimilarity(
        computeSignature(refBase64),
        computeSignature(captured.base64)
      );

      if (similarity >= 0.72) {
        onComplete();
      } else {
        setFeedback(
          `Scene mismatch (${Math.round(similarity * 100)}%) — line up with your reference spot.`
        );
      }
    } catch {
      setFeedback('Could not capture photo — try again.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.instruction}>
        Go to your registered spot and match the reference photo
      </Text>

      <View style={styles.previewRow}>
        {photoTargetUri ? (
          <View style={styles.refBox}>
            <Text style={styles.boxTag}>TARGET</Text>
            <Image source={{ uri: photoTargetUri }} style={styles.refImage} />
          </View>
        ) : null}

        <View style={styles.cameraBox}>
          <Text style={styles.boxTag}>LIVE</Text>
          {!permission?.granted ? (
            <Pressable style={styles.grantWrap} onPress={requestPermission}>
              <Text style={styles.grantText}>GRANT CAMERA</Text>
            </Pressable>
          ) : (
            <CameraView ref={cameraRef} style={styles.camera} facing="back" />
          )}
        </View>
      </View>

      {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}

      <Pressable
        style={[styles.captureBtn, checking && styles.disabledBtn]}
        onPress={() => {
          void handleCapture();
        }}
        disabled={checking || !permission?.granted}
      >
        <Text style={styles.captureText}>
          {checking ? 'VERIFYING...' : 'CAPTURE & MATCH'}
        </Text>
      </Pressable>

      <Pressable style={styles.linkBtn} onPress={() => setUseFallback(true)}>
        <Text style={styles.linkText}>
          Away from home? Use Emergency Override
        </Text>
      </Pressable>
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
    fontSize: 13,
    textAlign: 'center',
  },
  previewRow: {
    flexDirection: 'row',
    gap: 10,
    height: 220,
  },
  refBox: {
    flex: 1,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  cameraBox: {
    flex: 1,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.accent,
    backgroundColor: COLORS.surface,
  },
  boxTag: {
    position: 'absolute',
    top: 8,
    left: 8,
    zIndex: 2,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.xs,
    backgroundColor: 'rgba(0,0,0,0.72)',
    color: COLORS.textPrimary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  refImage: {
    width: '100%',
    height: '100%',
  },
  camera: {
    flex: 1,
  },
  grantWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grantText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  feedbackText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  captureBtn: {
    backgroundColor: COLORS.accent,
    paddingVertical: 18,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  disabledBtn: {
    opacity: 0.55,
  },
  captureText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  fallbackTitle: {
    color: COLORS.warning,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.6,
    textAlign: 'center',
  },
  linkBtn: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  linkText: {
    color: COLORS.textMuted,
    fontSize: 12,
    textDecorationLine: 'underline',
  },
});
