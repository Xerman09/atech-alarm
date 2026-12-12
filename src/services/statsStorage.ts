import { createMMKV } from 'react-native-mmkv';
import type { ChallengeDifficulty, ChallengeType } from '@/types/alarm';

export interface WakeUpLogEntry {
  timestamp: number;
  label: string;
  challengeType: ChallengeType;
  difficulty: ChallengeDifficulty;
  dismissSeconds: number;
  snoozesUsed: number;
}

export interface WakeUpStats {
  currentStreak: number;
  bestStreak: number;
  lastWakeDate: string | null; // YYYY-MM-DD
  totalDismissed: number;
  hardmodeWins: number;
  totalSnoozes: number;
  totalDismissSeconds: number;
  history: WakeUpLogEntry[];
}

const DEFAULT_STATS: WakeUpStats = {
  currentStreak: 0,
  bestStreak: 0,
  lastWakeDate: null,
  totalDismissed: 0,
  hardmodeWins: 0,
  totalSnoozes: 0,
  totalDismissSeconds: 0,
  history: [],
};

const KEY = 'wakeup_stats_v1';

let fallbackData: string | null = null;
let mmkv: ReturnType<typeof createMMKV> | null = null;

try {
  mmkv = createMMKV({ id: 'atech-alarm-storage' });
} catch {
  mmkv = null;
}

function getTodayIso(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function getYesterdayIso(date: Date = new Date()): string {
  const prev = new Date(date);
  prev.setDate(prev.getDate() - 1);
  return prev.toISOString().slice(0, 10);
}

export const statsStorage = {
  getStats(): WakeUpStats {
    const raw = mmkv ? mmkv.getString(KEY) : fallbackData;
    if (!raw) return DEFAULT_STATS;
    try {
      return { ...DEFAULT_STATS, ...(JSON.parse(raw) as Partial<WakeUpStats>) };
    } catch {
      return DEFAULT_STATS;
    }
  },

  saveStats(stats: WakeUpStats): void {
    const raw = JSON.stringify(stats);
    if (mmkv) {
      mmkv.set(KEY, raw);
    } else {
      fallbackData = raw;
    }
  },

  recordSnooze(): void {
    const stats = this.getStats();
    this.saveStats({
      ...stats,
      totalSnoozes: stats.totalSnoozes + 1,
    });
  },

  recordDismissal(entry: Omit<WakeUpLogEntry, 'timestamp'>): WakeUpStats {
    const stats = this.getStats();
    const now = new Date();
    const today = getTodayIso(now);
    const yesterday = getYesterdayIso(now);

    let nextStreak = stats.currentStreak;
    if (stats.lastWakeDate === today) {
      nextStreak = Math.max(1, stats.currentStreak);
    } else if (stats.lastWakeDate === yesterday) {
      nextStreak = stats.currentStreak + 1;
    } else {
      nextStreak = 1;
    }

    const updated: WakeUpStats = {
      currentStreak: nextStreak,
      bestStreak: Math.max(stats.bestStreak, nextStreak),
      lastWakeDate: today,
      totalDismissed: stats.totalDismissed + 1,
      hardmodeWins:
        stats.hardmodeWins + (entry.difficulty === 4 ? 1 : 0),
      totalSnoozes: stats.totalSnoozes,
      totalDismissSeconds: stats.totalDismissSeconds + entry.dismissSeconds,
      history: [{ ...entry, timestamp: now.getTime() }, ...stats.history].slice(
        0,
        20
      ),
    };

    this.saveStats(updated);
    return updated;
  },
};
