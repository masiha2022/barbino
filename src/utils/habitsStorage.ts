import { HABIT_TEMPLATES } from '../data/iranianFoods';

const HABITS_STORAGE_KEY = 'barbibash_habits_v2';
const CHALLENGE_STORAGE_KEY = 'barbibash_7day_challenge_v1';

interface StoredHabitsState {
  dateKey: string;
  checkedIds: string[];
  waterGlassesDone: number;
  streakDays: number;
  lastCompletedDate: string | null;
}

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayKey(): string {
  const now = new Date(Date.now() - 86400000);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readRawState(): Partial<StoredHabitsState> | null {
  try {
    const raw = localStorage.getItem(HABITS_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<StoredHabitsState>;
  } catch {
    return null;
  }
}

export function loadTodayHabits(): {
  checkedIds: string[];
  waterGlassesDone: number;
  streakDays: number;
} {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  const parsed = readRawState();
  if (!parsed) return { checkedIds: [], waterGlassesDone: 0, streakDays: 0 };

  const validIds = new Set(HABIT_TEMPLATES.map((h) => h.id));
  const isToday = parsed.dateKey === today;
  const checked =
    isToday && Array.isArray(parsed.checkedIds)
      ? parsed.checkedIds.filter((id) => validIds.has(id))
      : [];
  const waterGlassesDone =
    isToday && typeof parsed.waterGlassesDone === 'number'
      ? Math.max(0, Math.min(16, parsed.waterGlassesDone))
      : 0;
  const streakAlive =
    parsed.lastCompletedDate === today || parsed.lastCompletedDate === yesterday;
  const streakDays = streakAlive && typeof parsed.streakDays === 'number' ? parsed.streakDays : 0;

  return { checkedIds: checked, waterGlassesDone, streakDays };
}

export function toggleHabitForToday(
  habitId: string
): { checkedIds: string[]; waterGlassesDone: number; streakDays: number } {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  const current = loadTodayHabits();
  const parsed = readRawState();

  const prevLastCompleted = parsed?.lastCompletedDate ?? null;
  let nextStreak = current.streakDays;
  let nextLastCompleted = prevLastCompleted;

  const nextSet = new Set(current.checkedIds);
  if (nextSet.has(habitId)) {
    nextSet.delete(habitId);
  } else {
    nextSet.add(habitId);
  }
  const nextChecked = Array.from(nextSet);

  if (nextChecked.length >= 2) {
    if (prevLastCompleted !== today) {
      nextStreak = prevLastCompleted === yesterday ? current.streakDays + 1 : 1;
      nextLastCompleted = today;
    }
  } else if (prevLastCompleted === today) {
    nextStreak = Math.max(0, current.streakDays - 1);
    nextLastCompleted = current.streakDays > 1 ? yesterday : null;
  }

  try {
    const state: StoredHabitsState = {
      dateKey: today,
      checkedIds: nextChecked,
      waterGlassesDone: current.waterGlassesDone,
      streakDays: nextStreak,
      lastCompletedDate: nextLastCompleted,
    };
    localStorage.setItem(HABITS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }

  return {
    checkedIds: nextChecked,
    waterGlassesDone: current.waterGlassesDone,
    streakDays: nextStreak,
  };
}

export function setTodayWaterGlasses(
  glasses: number
): { checkedIds: string[]; waterGlassesDone: number; streakDays: number } {
  const today = getTodayKey();
  const current = loadTodayHabits();
  const parsed = readRawState();
  const clamped = Math.max(0, Math.min(16, glasses));

  try {
    const state: StoredHabitsState = {
      dateKey: today,
      checkedIds: current.checkedIds,
      waterGlassesDone: clamped,
      streakDays: current.streakDays,
      lastCompletedDate: parsed?.lastCompletedDate ?? null,
    };
    localStorage.setItem(HABITS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }

  return {
    checkedIds: current.checkedIds,
    waterGlassesDone: clamped,
    streakDays: current.streakDays,
  };
}

export function loadChallengeDays(): boolean[] {
  try {
    const raw = localStorage.getItem(CHALLENGE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed) && parsed.length === 7) {
        return parsed.map(Boolean);
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [false, false, false, false, false, false, false];
}

export function toggleChallengeDay(index: number): boolean[] {
  const current = loadChallengeDays();
  if (index >= 0 && index < 7) {
    current[index] = !current[index];
  }
  try {
    localStorage.setItem(CHALLENGE_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage errors
  }
  return [...current];
}
