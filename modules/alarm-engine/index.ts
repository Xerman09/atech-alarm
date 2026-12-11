import { requireOptionalNativeModule } from 'expo-modules-core';

export interface NativeAlarmPayload {
  id: string;
  label: string;
  triggerAtMillis: number;
  soundUri: string;
  volume: number;
  antiShutdownEnabled: boolean;
  wakeUpCheckEnabled: boolean;
  wakeUpCheckDelayMinutes: number;
  days: number[];
  time: string;
}

export interface NativeRingingState {
  isCurrentlyRinging: boolean;
  activeAlarmId: string | null;
  activeAlarmLabel: string | null;
}

export interface NativeAlarmEngineInterface {
  scheduleAlarm(payload: NativeAlarmPayload): Promise<boolean>;
  cancelAlarm(alarmId: string): Promise<boolean>;
  triggerAlarmNow(payload: NativeAlarmPayload): Promise<boolean>;
  stopAlarm(): Promise<boolean>;
  snoozeAlarm(alarmId: string, snoozeMinutes: number, label: string): Promise<boolean>;
  getNativeRingingState(): Promise<NativeRingingState>;
  scheduleWakeUpCheck(alarmId: string, label: string, delayMinutes: number): Promise<boolean>;
  cancelWakeUpCheck(alarmId: string): Promise<boolean>;
}

const NativeAlarmEngine =
  requireOptionalNativeModule<NativeAlarmEngineInterface>('AlarmEngine');

export const AlarmEngine: NativeAlarmEngineInterface = {
  async scheduleAlarm(payload) {
    if (!NativeAlarmEngine) return false;
    return NativeAlarmEngine.scheduleAlarm(payload);
  },
  async cancelAlarm(alarmId) {
    if (!NativeAlarmEngine) return false;
    return NativeAlarmEngine.cancelAlarm(alarmId);
  },
  async triggerAlarmNow(payload) {
    if (!NativeAlarmEngine) return false;
    return NativeAlarmEngine.triggerAlarmNow(payload);
  },
  async stopAlarm() {
    if (!NativeAlarmEngine) return false;
    return NativeAlarmEngine.stopAlarm();
  },
  async snoozeAlarm(alarmId, snoozeMinutes, label) {
    if (!NativeAlarmEngine) return false;
    return NativeAlarmEngine.snoozeAlarm(alarmId, snoozeMinutes, label);
  },
  async getNativeRingingState() {
    if (!NativeAlarmEngine) {
      return {
        isCurrentlyRinging: false,
        activeAlarmId: null,
        activeAlarmLabel: null,
      };
    }
    return NativeAlarmEngine.getNativeRingingState();
  },
  async scheduleWakeUpCheck(alarmId, label, delayMinutes) {
    if (!NativeAlarmEngine) return false;
    return NativeAlarmEngine.scheduleWakeUpCheck(alarmId, label, delayMinutes);
  },
  async cancelWakeUpCheck(alarmId) {
    if (!NativeAlarmEngine) return false;
    return NativeAlarmEngine.cancelWakeUpCheck(alarmId);
  },
};
