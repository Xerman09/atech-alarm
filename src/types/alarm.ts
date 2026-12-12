export type ChallengeType =
  | 'MATH'
  | 'SHAKE'
  | 'BARCODE'
  | 'TYPING'
  | 'MEMORY'
  | 'STEPS'
  | 'PHOTO'
  | 'REACTION'
  | 'SQUATS'
  | 'RANDOM'
  | 'NONE';

export type ChallengeDifficulty = 1 | 2 | 3 | 4;

export interface Alarm {
  id: string;
  label: string;
  time: string; // HH:mm (24-hour)
  days: number[]; // 0-6 (Sun-Sat)
  enabled: boolean;
  soundUri: string;
  volume: number; // 0.0 - 1.0
  snoozeCount: number;
  maxSnoozes: number;
  snoozeMinutes: number;
  challengeType: ChallengeType;
  challengeDifficulty: ChallengeDifficulty;
  barcodeTarget?: string;
  photoTargetUri?: string;
  antiShutdownEnabled: boolean;
  wakeUpCheckEnabled: boolean;
  wakeUpCheckDelayMinutes: number; // 5-10 minutes
  jumpscareEnabled?: boolean; // Randomly triggers (~35% chance) mid-challenge
  flashlightEnabled?: boolean; // Rapid camera torch strobe while ringing
  accountabilityPhone?: string; // Friend's number for overdue SMS shame alert
  accountabilityDelayMinutes?: number; // Default 3 minutes
  isCurrentlyRinging: boolean; // Critical flag for reboot persistence
}

export interface RingingState {
  isCurrentlyRinging: boolean;
  activeAlarmId: string | null;
  startedAt: number | null;
}

export const DEFAULT_ALARM_VALUES: Omit<Alarm, 'id'> = {
  label: 'Wake Up',
  time: '07:00',
  days: [1, 2, 3, 4, 5],
  enabled: true,
  soundUri: 'extreme_loud',
  volume: 1.0,
  snoozeCount: 0,
  maxSnoozes: 2,
  snoozeMinutes: 5,
  challengeType: 'MATH',
  challengeDifficulty: 2,
  antiShutdownEnabled: true,
  wakeUpCheckEnabled: true,
  wakeUpCheckDelayMinutes: 5,
  jumpscareEnabled: true,
  flashlightEnabled: true,
  isCurrentlyRinging: false,
};
