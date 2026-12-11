import { useEffect, useState } from 'react';
import { alarmStorage } from '@/services/storage';
import type { Alarm, RingingState } from '@/types/alarm';

export function useAlarms() {
  const [alarms, setAlarms] = useState<Alarm[]>(() => alarmStorage.getAlarms());
  const [ringingState, setRingingState] = useState<RingingState>(() =>
    alarmStorage.getRingingState()
  );

  useEffect(() => {
    const unsubscribe = alarmStorage.subscribe(() => {
      setAlarms(alarmStorage.getAlarms());
      setRingingState(alarmStorage.getRingingState());
    });
    return unsubscribe;
  }, []);

  return {
    alarms,
    ringingState,
    upsertAlarm: (alarm: Alarm) => alarmStorage.upsertAlarm(alarm),
    deleteAlarm: (id: string) => alarmStorage.deleteAlarm(id),
    toggleAlarm: (id: string, enabled: boolean) => alarmStorage.toggleAlarm(id, enabled),
    setRingingState: (isRinging: boolean, alarmId: string | null) =>
      alarmStorage.setRingingState(isRinging, alarmId),
  };
}
