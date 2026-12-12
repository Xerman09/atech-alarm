import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';
import { AlarmEngine } from '../../../modules/alarm-engine';

interface JumpscareOverlayProps {
  visible: boolean;
  onFinish: () => void;
}

const SCARE_MESSAGES = [
  'WAKE UP!!',
  'GET OUT OF BED!',
  'I SEE YOU SLEEPING...',
  'NO MORE SNOOZING!!',
];

export function JumpscareOverlay({ visible, onFinish }: JumpscareOverlayProps) {
  const scaleAnim = useRef(new Animated.Value(0.35)).current;
  const shakeX = useRef(new Animated.Value(0)).current;
  const shakeY = useRef(new Animated.Value(0)).current;
  const [flashInverted, setFlashInverted] = useState(false);

  const message = useMemo(
    () => SCARE_MESSAGES[Math.floor(Math.random() * SCARE_MESSAGES.length)],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visible]
  );

  useEffect(() => {
    if (!visible) return;

    scaleAnim.setValue(0.35);
    shakeX.setValue(0);
    shakeY.setValue(0);

    // Sharp burst vibration + synthesized max-volume horror stinger sound
    Vibration.vibrate([0, 90, 35, 160, 35, 240]);
    void AlarmEngine.playJumpscareSound();

    // Rapid zoom-in lunge
    Animated.spring(scaleAnim, {
      toValue: 1.22,
      friction: 3,
      tension: 180,
      useNativeDriver: true,
    }).start();

    // Intense camera-shake jitter loop
    const shakeLoop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(shakeX, { toValue: -18, duration: 35, useNativeDriver: true }),
          Animated.timing(shakeY, { toValue: 12, duration: 35, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(shakeX, { toValue: 18, duration: 35, useNativeDriver: true }),
          Animated.timing(shakeY, { toValue: -14, duration: 35, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(shakeX, { toValue: -12, duration: 35, useNativeDriver: true }),
          Animated.timing(shakeY, { toValue: -10, duration: 35, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(shakeX, { toValue: 14, duration: 35, useNativeDriver: true }),
          Animated.timing(shakeY, { toValue: 14, duration: 35, useNativeDriver: true }),
        ]),
      ])
    );
    shakeLoop.start();

    // Strobe flash between blood-red/black and stark white/black
    const strobe = setInterval(() => {
      setFlashInverted((prev) => !prev);
    }, 90);

    const dismissTimer = setTimeout(() => {
      shakeLoop.stop();
      clearInterval(strobe);
      onFinish();
    }, 1150);

    return () => {
      shakeLoop.stop();
      clearInterval(strobe);
      clearTimeout(dismissTimer);
    };
  }, [visible, onFinish, scaleAnim, shakeX, shakeY]);

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent={false} animationType="none" statusBarTranslucent>
      <View
        style={[
          styles.backdrop,
          flashInverted ? styles.backdropFlash : styles.backdropDark,
        ]}
      >
        <Animated.View
          style={[
            styles.faceWrapper,
            {
              transform: [
                { scale: scaleAnim },
                { translateX: shakeX },
                { translateY: shakeY },
              ],
            },
          ]}
        >
          {/* Hollow staring eyes */}
          <View style={styles.eyesRow}>
            <View style={styles.eyeSocket}>
              <View style={styles.eyePupil} />
            </View>
            <View style={styles.eyeSocket}>
              <View style={styles.eyePupil} />
            </View>
          </View>

          {/* Wide screaming mouth with jagged teeth */}
          <View style={styles.mouth}>
            <View style={styles.teethRow}>
              <View style={styles.toothTop} />
              <View style={styles.toothTop} />
              <View style={styles.toothTop} />
              <View style={styles.toothTop} />
              <View style={styles.toothTop} />
            </View>
            <View style={styles.teethRowBottom}>
              <View style={styles.toothBottom} />
              <View style={styles.toothBottom} />
              <View style={styles.toothBottom} />
              <View style={styles.toothBottom} />
            </View>
          </View>

          <Text
            style={[
              styles.scareText,
              flashInverted ? styles.scareTextInverted : styles.scareTextDefault,
            ]}
          >
            {message}
          </Text>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdropDark: {
    backgroundColor: '#050000',
  },
  backdropFlash: {
    backgroundColor: '#B91C1C',
  },
  faceWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 36,
  },
  eyesRow: {
    flexDirection: 'row',
    gap: 44,
  },
  eyeSocket: {
    width: 96,
    height: 112,
    borderRadius: 48,
    backgroundColor: '#FFFFFF',
    borderWidth: 8,
    borderColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#EF4444',
    shadowOpacity: 0.95,
    shadowRadius: 24,
    elevation: 20,
  },
  eyePupil: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#DC2626',
    borderWidth: 5,
    borderColor: '#000000',
  },
  mouth: {
    width: 220,
    height: 130,
    borderRadius: 60,
    backgroundColor: '#000000',
    borderWidth: 6,
    borderColor: '#EF4444',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    overflow: 'hidden',
  },
  teethRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  teethRowBottom: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  toothTop: {
    width: 0,
    height: 0,
    borderLeftWidth: 14,
    borderRightWidth: 14,
    borderTopWidth: 34,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#F8FAFC',
  },
  toothBottom: {
    width: 0,
    height: 0,
    borderLeftWidth: 15,
    borderRightWidth: 15,
    borderBottomWidth: 32,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#F8FAFC',
  },
  scareText: {
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 3,
    textAlign: 'center',
  },
  scareTextDefault: {
    color: '#EF4444',
  },
  scareTextInverted: {
    color: '#FFFFFF',
  },
});
