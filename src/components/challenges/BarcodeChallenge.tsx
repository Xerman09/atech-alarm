import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import { TypingChallenge } from '@/components/challenges/TypingChallenge';

interface BarcodeChallengeProps {
  barcodeTarget?: string;
  onComplete: () => void;
}

const EMERGENCY_OVERRIDE_PHRASE =
  'I am using the emergency barcode override because I am awake and away from my registered item right now.';

export function BarcodeChallenge({
  barcodeTarget,
  onComplete,
}: BarcodeChallengeProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const [useFallback, setUseFallback] = useState(false);
  const [matched, setMatched] = useState(false);

  if (useFallback) {
    return (
      <View style={styles.container}>
        <View style={styles.fallbackBanner}>
          <Ionicons name="warning-outline" size={18} color={COLORS.warning} />
          <Text style={styles.fallbackBannerText}>
            Emergency 100-Character Fallback
          </Text>
        </View>
        <TypingChallenge
          difficulty={3}
          customPhrase={EMERGENCY_OVERRIDE_PHRASE}
          onComplete={onComplete}
        />
        <Pressable
          style={styles.switchBtn}
          onPress={() => setUseFallback(false)}
        >
          <Text style={styles.switchBtnText}>Return to Barcode Scanner</Text>
        </Pressable>
      </View>
    );
  }

  const handleBarcodeScanned = (result: BarcodeScanningResult) => {
    if (matched) return;
    const scannedValue = result.data?.trim();
    if (!scannedValue) return;

    setLastScanned(scannedValue);
    if (!barcodeTarget || scannedValue === barcodeTarget.trim()) {
      setMatched(true);
      onComplete();
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.instruction}>
        {barcodeTarget
          ? `Scan your registered barcode (${barcodeTarget})`
          : 'Scan any barcode or QR code to dismiss'}
      </Text>

      {!permission ? (
        <View style={styles.permissionBox}>
          <Text style={styles.permissionText}>Checking camera permission...</Text>
        </View>
      ) : !permission.granted ? (
        <View style={styles.permissionBox}>
          <Ionicons name="camera-outline" size={40} color={COLORS.accent} />
          <Text style={styles.permissionText}>
            Camera access is required to scan your wake-up barcode.
          </Text>
          <Pressable style={styles.grantBtn} onPress={requestPermission}>
            <Text style={styles.grantBtnText}>Grant Camera Permission</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.cameraWrapper}>
          <CameraView
            style={styles.camera}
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
            onBarcodeScanned={handleBarcodeScanned}
          />
          <View style={styles.scanFrame} pointerEvents="none" />
        </View>
      )}

      {lastScanned && barcodeTarget && lastScanned !== barcodeTarget.trim() ? (
        <Text style={styles.mismatchText}>
          Scanned &ldquo;{lastScanned}&rdquo; — does not match target!
        </Text>
      ) : null}

      <Pressable
        style={styles.switchBtn}
        onPress={() => setUseFallback(true)}
      >
        <Text style={styles.switchBtnText}>
          Lost barcode? Use 100-char Emergency Fallback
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
    fontSize: 14,
    textAlign: 'center',
    fontWeight: '600',
  },
  cameraWrapper: {
    width: '100%',
    height: 280,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.accent,
    position: 'relative',
  },
  camera: {
    flex: 1,
  },
  scanFrame: {
    position: 'absolute',
    top: '22%',
    left: '14%',
    right: '14%',
    bottom: '22%',
    borderWidth: 2,
    borderColor: COLORS.accent,
    borderRadius: RADIUS.md,
  },
  permissionBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.md,
  },
  permissionText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  grantBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
  },
  grantBtnText: {
    color: COLORS.white,
    fontWeight: '800',
    fontSize: 15,
  },
  mismatchText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  fallbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.warningSoft,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  fallbackBannerText: {
    color: COLORS.warning,
    fontWeight: '800',
    fontSize: 13,
  },
  switchBtn: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  switchBtnText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});
