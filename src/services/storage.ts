import { createMMKV, type MMKV } from 'react-native-mmkv';
import type { Alarm, RingingState } from '@/types/alarm';

const STORAGE_ID = 'atech-alarm-storage';

const KEYS = {
  ALARMS: 'alarms_v1',
  IS_CURRENTLY_RINGING: 'isCurrentlyRinging',
  ACTIVE_ALARM_ID: 'activeAlarmId',
  RINGING_STARTED_AT: 'ringingStartedAt',
  ONBOARDING_COMPLETED: 'onboardingCompleted',
} as const;

type StorageAdapter = {
  getString: (key: string) => string | undefined;
  set: (key: string, value: string | boolean | number) => void;
  getBoolean: (key: string) => boolean | undefined;
  getNumber: (key: string) => number | undefined;
  remove: (key: string) => void;
};

function createFallbackAdapter(): StorageAdapter {
  const memory = new Map<string, string | boolean | number>();
  return {
    getString: (key) => {
      const value = memory.get(key);
      return typeof value === 'string' ? value : undefined;
    },
    set: (key, value) => {
      memory.set(key, value);
    },
    getBoolean: (key) => {
      const value = memory.get(key);
      return typeof value === 'boolean' ? value : undefined;
    },
    getNumber: (key) => {
      const value = memory.get(key);
      return typeof value === 'number' ? value : undefined;
    },
    remove: (key) => {
      memory.delete(key);
    },
  };
}

let mmkvInstance: MMKV | null = null;
let adapter: StorageAdapter;

try {
  mmkvInstance = createMMKV({ id: STORAGE_ID });
  adapter = {
    getString: (key) => mmkvInstance!.getString(key),
    set: (key, value) => mmkvInstance!.set(key, value),
    getBoolean: (key) => mmkvInstance!.getBoolean(key),
    getNumber: (key) => mmkvInstance!.getNumber(key),
    remove: (key) => {
      mmkvInstance!.remove(key);
    },
  };
} catch {
  // Fallback for web / static rendering environments where Nitro native module is unavailable
  adapter = createFallbackAdapter();
}

type StorageListener = () => void;
const listeners = new Set<StorageListener>();

function notifyListeners(): void {
  listeners.forEach((listener) => listener());
}

export const alarmStorage = {
  subscribe(listener: StorageListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  getAlarms(): Alarm[] {
    const raw = adapter.getString(KEYS.ALARMS);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Alarm[]) : [];
    } catch {
      return [];
    }
  },

  saveAlarms(alarms: Alarm[]): void {
    adapter.set(KEYS.ALARMS, JSON.stringify(alarms));
    notifyListeners();
  },

  getAlarmById(id: string): Alarm | undefined {
    return this.getAlarms().find((alarm) => alarm.id === id);
  },

  upsertAlarm(alarm: Alarm): Alarm[] {
    const alarms = this.getAlarms();
    const index = alarms.findIndex((item) => item.id === alarm.id);
    const updated =
      index >= 0
        ? alarms.map((item) => (item.id === alarm.id ? alarm : item))
        : [...alarms, alarm];

    updated.sort((a, b) => a.time.localeCompare(b.time));
    this.saveAlarms(updated);
    return updated;
  },

  deleteAlarm(id: string): Alarm[] {
    const updated = this.getAlarms().filter((alarm) => alarm.id !== id);
    this.saveAlarms(updated);
    return updated;
  },

  toggleAlarm(id: string, enabled: boolean): Alarm[] {
    const updated = this.getAlarms().map((alarm) =>
      alarm.id === id ? { ...alarm, enabled, snoozeCount: 0 } : alarm
    );
    this.saveAlarms(updated);
    return updated;
  },

  getRingingState(): RingingState {
    const isCurrentlyRinging = adapter.getBoolean(KEYS.IS_CURRENTLY_RINGING) ?? false;
    const activeAlarmId = adapter.getString(KEYS.ACTIVE_ALARM_ID) ?? null;
    const startedAt = adapter.getNumber(KEYS.RINGING_STARTED_AT) ?? null;
    return { isCurrentlyRinging, activeAlarmId, startedAt };
  },

  isCurrentlyRinging(): boolean {
    return adapter.getBoolean(KEYS.IS_CURRENTLY_RINGING) ?? false;
  },

  setRingingState(isRinging: boolean, alarmId: string | null): void {
    adapter.set(KEYS.IS_CURRENTLY_RINGING, isRinging);
    if (isRinging && alarmId) {
      adapter.set(KEYS.ACTIVE_ALARM_ID, alarmId);
      adapter.set(KEYS.RINGING_STARTED_AT, Date.now());
    } else {
      adapter.remove(KEYS.ACTIVE_ALARM_ID);
      adapter.remove(KEYS.RINGING_STARTED_AT);
    }

    const alarms = this.getAlarms().map((alarm) => ({
      ...alarm,
      isCurrentlyRinging: isRinging && alarm.id === alarmId,
    }));
    adapter.set(KEYS.ALARMS, JSON.stringify(alarms));
    notifyListeners();
  },

  isOnboardingCompleted(): boolean {
    return adapter.getBoolean(KEYS.ONBOARDING_COMPLETED) ?? false;
  },

  setOnboardingCompleted(completed: boolean): void {
    adapter.set(KEYS.ONBOARDING_COMPLETED, completed);
    notifyListeners();
  },
};
