import type { Alarm, ChallengeType } from '@/types/alarm';

export const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const RINGTONE_OPTIONS = [
  { id: 'extreme_loud', label: 'MAX OVERDRIVE (Too Loud)' },
  { id: 'emergency_siren', label: 'Emergency Siren' },
  { id: 'radar_pulse', label: 'Radar Pulse' },
  { id: 'brutal_bell', label: 'Brutal Bell' },
  { id: 'default_alarm', label: 'System Default' },
] as const;

export const CHALLENGE_META: Record<
  ChallengeType,
  { label: string; shortLabel: string; description: string; icon: string }
> = {
  MATH: {
    label: 'Math Equations',
    shortLabel: 'Math',
    description: 'Solve 1–5 arithmetic problems scaled by difficulty.',
    icon: 'calculator-outline',
  },
  SHAKE: {
    label: 'Shake Mission',
    shortLabel: 'Shake',
    description: 'Shake your device vigorously until the progress bar hits 100%.',
    icon: 'phone-portrait-outline',
  },
  BARCODE: {
    label: 'Barcode / QR Scan',
    shortLabel: 'Barcode',
    description: 'Scan a registered barcode or QR code (with typing fallback).',
    icon: 'barcode-outline',
  },
  TYPING: {
    label: 'Typing Challenge',
    shortLabel: 'Typing',
    description: 'Transcribe a sentence character-for-character with paste disabled.',
    icon: 'keypad-outline',
  },
  MEMORY: {
    label: 'Memory Grid',
    shortLabel: 'Memory',
    description: 'Repeat the flashing sequence of tiles in exact order.',
    icon: 'grid-outline',
  },
  STEPS: {
    label: 'Walk / Steps',
    shortLabel: 'Steps',
    description: 'Get out of bed and walk 15–50 real steps.',
    icon: 'footsteps-outline',
  },
  PHOTO: {
    label: 'Photo Match',
    shortLabel: 'Photo',
    description: 'Snap a photo matching a registered spot (e.g. bathroom sink).',
    icon: 'camera-outline',
  },
  REACTION: {
    label: 'Reaction Tap',
    shortLabel: 'Reaction',
    description: 'Tap the fast-moving target dot 10–30 times before it jumps.',
    icon: 'locate-outline',
  },
  SQUATS: {
    label: 'Squats Mission',
    shortLabel: 'Squats',
    description: 'Hold phone upright and complete 8–25 vertical squats.',
    icon: 'fitness-outline',
  },
  RANDOM: {
    label: 'Random Mission',
    shortLabel: 'Random',
    description: 'Picks a surprise mission (Math, Shake, Typing, or Barcode) when the alarm rings.',
    icon: 'shuffle-outline',
  },
  NONE: {
    label: 'No Challenge',
    shortLabel: 'None',
    description: 'Dismiss immediately with a single tap.',
    icon: 'checkmark-circle-outline',
  },
};

export function parseTime(time: string): { hours: number; minutes: number } {
  const [hStr, mStr] = time.split(':');
  const hours = Math.min(23, Math.max(0, Number.parseInt(hStr ?? '7', 10) || 0));
  const minutes = Math.min(59, Math.max(0, Number.parseInt(mStr ?? '0', 10) || 0));
  return { hours, minutes };
}

export function formatTime24(hours: number, minutes: number): string {
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function formatTime12(time: string): { timeText: string; period: 'AM' | 'PM' } {
  const { hours, minutes } = parseTime(time);
  const period: 'AM' | 'PM' = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;
  return {
    timeText: `${displayHour}:${String(minutes).padStart(2, '0')}`,
    period,
  };
}

export function formatDaysSummary(days: number[]): string {
  if (days.length === 0) return 'Once';
  if (days.length === 7) return 'Every day';
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.join(',') === '1,2,3,4,5') return 'Weekdays';
  if (sorted.join(',') === '0,6') return 'Weekends';
  return sorted.map((d) => DAY_LABELS[d]).join(', ');
}

export function getNextTriggerDate(alarm: Alarm, now: Date = new Date()): Date | null {
  if (!alarm.enabled) return null;
  const { hours, minutes } = parseTime(alarm.time);

  // One-time alarm (no repeat days selected)
  if (alarm.days.length === 0) {
    const candidate = new Date(now);
    candidate.setHours(hours, minutes, 0, 0);
    if (candidate.getTime() <= now.getTime()) {
      candidate.setDate(candidate.getDate() + 1);
    }
    return candidate;
  }

  let best: Date | null = null;
  for (let offset = 0; offset <= 7; offset++) {
    const candidate = new Date(now);
    candidate.setDate(now.getDate() + offset);
    candidate.setHours(hours, minutes, 0, 0);

    if (
      alarm.days.includes(candidate.getDay()) &&
      candidate.getTime() > now.getTime()
    ) {
      if (!best || candidate.getTime() < best.getTime()) {
        best = candidate;
      }
    }
  }
  return best;
}

export function getNextActiveAlarm(
  alarms: Alarm[],
  now: Date = new Date()
): { alarm: Alarm; triggerAt: Date } | null {
  let closest: { alarm: Alarm; triggerAt: Date } | null = null;

  for (const alarm of alarms) {
    const triggerAt = getNextTriggerDate(alarm, now);
    if (!triggerAt) continue;
    if (!closest || triggerAt.getTime() < closest.triggerAt.getTime()) {
      closest = { alarm, triggerAt };
    }
  }

  return closest;
}

export function formatCountdown(target: Date, now: Date = new Date()): string {
  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const totalMinutes = Math.ceil(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${Math.max(1, minutes)}m`;
}
