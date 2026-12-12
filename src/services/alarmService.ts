import { AlarmEngine } from '../../modules/alarm-engine';
import { statsStorage } from '@/services/statsStorage';
import { alarmStorage } from '@/services/storage';
import type { Alarm } from '@/types/alarm';
import { getNextTriggerDate } from '@/utils/alarmTime';

function toNativePayload(alarm: Alarm, triggerAtMillis: number) {
  return {
    id: alarm.id,
    label: alarm.label,
    triggerAtMillis,
    soundUri: alarm.soundUri,
    volume: alarm.volume,
    antiShutdownEnabled: alarm.antiShutdownEnabled,
    flashlightEnabled: alarm.flashlightEnabled ?? true,
    wakeUpCheckEnabled: alarm.wakeUpCheckEnabled,
    wakeUpCheckDelayMinutes: alarm.wakeUpCheckDelayMinutes,
    days: alarm.days,
    time: alarm.time,
  };
}

export const alarmService = {
  async saveAndScheduleAlarm(alarm: Alarm): Promise<Alarm[]> {
    const alarms = alarmStorage.upsertAlarm(alarm);

    if (alarm.enabled) {
      const nextDate = getNextTriggerDate(alarm);
      if (nextDate) {
        await AlarmEngine.scheduleAlarm(toNativePayload(alarm, nextDate.getTime()));
      }
    } else {
      await AlarmEngine.cancelAlarm(alarm.id);
    }

    return alarms;
  },

  async toggleAlarm(id: string, enabled: boolean): Promise<Alarm[]> {
    const alarms = alarmStorage.toggleAlarm(id, enabled);
    const alarm = alarms.find((item) => item.id === id);

    if (alarm && enabled) {
      const nextDate = getNextTriggerDate(alarm);
      if (nextDate) {
        await AlarmEngine.scheduleAlarm(toNativePayload(alarm, nextDate.getTime()));
      }
    } else {
      await AlarmEngine.cancelAlarm(id);
    }

    return alarms;
  },

  async deleteAlarm(id: string): Promise<Alarm[]> {
    await AlarmEngine.cancelAlarm(id);
    await AlarmEngine.cancelWakeUpCheck(id);
    return alarmStorage.deleteAlarm(id);
  },

  async triggerAlarmNow(alarm: Alarm): Promise<void> {
    alarmStorage.setRingingState(true, alarm.id);
    await AlarmEngine.triggerAlarmNow(toNativePayload(alarm, Date.now()));
  },

  async snoozeActiveAlarm(alarm: Alarm): Promise<void> {
    statsStorage.recordSnooze();
    const updated: Alarm = {
      ...alarm,
      snoozeCount: alarm.snoozeCount + 1,
      isCurrentlyRinging: false,
    };
    alarmStorage.upsertAlarm(updated);
    alarmStorage.setRingingState(false, null);
    await AlarmEngine.snoozeAlarm(alarm.id, alarm.snoozeMinutes, alarm.label);
  },

  async stopActiveAlarm(alarm?: Alarm): Promise<void> {
    const startedAt = alarmStorage.getRingingState().startedAt;
    await AlarmEngine.stopAlarm();
    alarmStorage.setRingingState(false, null);

    if (!alarm) return;

    const dismissSeconds = startedAt
      ? Math.max(1, Math.round((Date.now() - startedAt) / 1000))
      : 1;
    statsStorage.recordDismissal({
      label: alarm.label,
      challengeType: alarm.challengeType,
      difficulty: alarm.challengeDifficulty,
      dismissSeconds,
      snoozesUsed: alarm.snoozeCount,
    });

    // Reset snooze count and reschedule if repeating, otherwise disable one-shot alarm
    if (alarm.days.length > 0) {
      const resetAlarm: Alarm = {
        ...alarm,
        snoozeCount: 0,
        isCurrentlyRinging: false,
      };
      alarmStorage.upsertAlarm(resetAlarm);
      const nextDate = getNextTriggerDate(resetAlarm);
      if (nextDate) {
        await AlarmEngine.scheduleAlarm(
          toNativePayload(resetAlarm, nextDate.getTime())
        );
      }
    } else {
      alarmStorage.upsertAlarm({
        ...alarm,
        enabled: false,
        snoozeCount: 0,
        isCurrentlyRinging: false,
      });
    }

    // Schedule Wake-Up Check confirmation 5-10 min after dismissal
    if (alarm.wakeUpCheckEnabled) {
      await AlarmEngine.scheduleWakeUpCheck(
        alarm.id,
        alarm.label,
        alarm.wakeUpCheckDelayMinutes
      );
    }
  },

  async syncNativeRingingState(): Promise<{
    isCurrentlyRinging: boolean;
    activeAlarmId: string | null;
  }> {
    const nativeState = await AlarmEngine.getNativeRingingState();
    if (nativeState.isCurrentlyRinging) {
      alarmStorage.setRingingState(true, nativeState.activeAlarmId);
      return {
        isCurrentlyRinging: true,
        activeAlarmId: nativeState.activeAlarmId,
      };
    }
    return alarmStorage.getRingingState();
  },
};
