import { supabase } from './supabase/client';
import { safeAsyncStorage } from './safeAsyncStorage';
import { trackEvent } from './analyticsService';

export type DailyProgress = {
  id?: string;
  user_id: string;
  progress_date: string;
  prayer_completed: boolean;
  scripture_completed: boolean;
  journal_completed: boolean;
  workout_completed: boolean;
  updated_at?: string;
};

const LOCAL_PROGRESS_PREFIX = 'soulpace_daily_progress_';
const DAILY_LOOP_EVENT_PREFIX = 'soulpace_daily_loop_';

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function yesterday(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

function localKey(userId: string) {
  return `${LOCAL_PROGRESS_PREFIX}${userId}`;
}

async function getLocalRows(userId: string): Promise<DailyProgress[]> {
  const raw = await safeAsyncStorage.getItem(localKey(userId));
  return raw ? (JSON.parse(raw) as DailyProgress[]) : [];
}

async function saveLocalRows(userId: string, rows: DailyProgress[]) {
  await safeAsyncStorage.setItem(localKey(userId), JSON.stringify(rows.slice(0, 60)));
}

function mergePatch(row: DailyProgress | undefined, userId: string, date: string, patch: Partial<DailyProgress>): DailyProgress {
  return {
    user_id: userId,
    progress_date: date,
    prayer_completed: row?.prayer_completed || false,
    scripture_completed: row?.scripture_completed || false,
    journal_completed: row?.journal_completed || false,
    workout_completed: row?.workout_completed || false,
    ...patch,
  };
}

export async function getDailyProgress(userId: string, date = today()): Promise<DailyProgress> {
  if (!userId) {
    return {
      user_id: '',
      progress_date: date,
      prayer_completed: false,
      scripture_completed: false,
      journal_completed: false,
      workout_completed: false,
    };
  }

  const { data, error } = await supabase
    .from('daily_progress')
    .select('*')
    .eq('user_id', userId)
    .eq('progress_date', date)
    .maybeSingle();

  if (!error && data) {
    return data as DailyProgress;
  }

  const localRows = await getLocalRows(userId);
  const row = localRows.find((item) => item.progress_date === date);
  return mergePatch(row, userId, date, {});
}

export async function upsertDailyProgress(
  userId: string,
  patch: Partial<DailyProgress>,
  date = today()
): Promise<DailyProgress> {
  if (!userId) {
    return {
      user_id: '',
      progress_date: date,
      prayer_completed: false,
      scripture_completed: false,
      journal_completed: false,
      workout_completed: false,
      ...patch,
    };
  }

  const current = await getDailyProgress(userId, date);
  const next = mergePatch(current, userId, date, patch);

  const { data, error } = await supabase
    .from('daily_progress')
    .upsert(next, { onConflict: 'user_id,progress_date' })
    .select()
    .single();

  if (!error && data) {
    await maybeTrackDailyLoop(userId, data as DailyProgress);
    return data as DailyProgress;
  }

  const localRows = await getLocalRows(userId);
  const filtered = localRows.filter((item) => item.progress_date !== date);
  const merged = [next, ...filtered].sort((a, b) => (a.progress_date < b.progress_date ? 1 : -1));
  await saveLocalRows(userId, merged);
  await maybeTrackDailyLoop(userId, next);
  return next;
}

async function maybeTrackDailyLoop(userId: string, progress: DailyProgress) {
  const completedCount = [
    progress.scripture_completed,
    progress.prayer_completed,
    progress.workout_completed,
  ].filter(Boolean).length;

  if (completedCount < 3) return;
  const key = `${DAILY_LOOP_EVENT_PREFIX}${userId}_${progress.progress_date}`;
  if ((await safeAsyncStorage.getItem(key)) === '1') return;
  await trackEvent(userId, 'daily_loop_completed', { progressDate: progress.progress_date, completedCount });
  await safeAsyncStorage.setItem(key, '1');
}

export async function markActionCompleted(
  userId: string,
  action: 'scripture' | 'prayer' | 'journal' | 'workout',
  /** When set, updates progress for that calendar day (e.g. past week day on Schedule tab). */
  progressDate?: string
): Promise<DailyProgress> {
  const date = progressDate ?? today();
  const patchMap: Record<typeof action, Partial<DailyProgress>> = {
    scripture: { scripture_completed: true },
    prayer: { prayer_completed: true },
    journal: { journal_completed: true },
    workout: { workout_completed: true },
  };
  return upsertDailyProgress(userId, patchMap[action], date);
}

export async function getRecentDailyProgress(userId: string, limit = 21): Promise<DailyProgress[]> {
  if (!userId) return [];

  const { data, error } = await supabase
    .from('daily_progress')
    .select('*')
    .eq('user_id', userId)
    .order('progress_date', { ascending: false })
    .limit(limit);

  if (!error && data) {
    return data as DailyProgress[];
  }

  const localRows = await getLocalRows(userId);
  return localRows.slice(0, limit);
}

export function getProgressSummary(progress: DailyProgress): { completed: number; total: number } {
  const completed = [
    progress.scripture_completed,
    progress.prayer_completed,
    progress.workout_completed,
  ].filter(Boolean).length;
  return { completed, total: 3 };
}

function normalizeRecentRows(rows: DailyProgress[]): DailyProgress[] {
  return [...rows].sort((a, b) => (a.progress_date > b.progress_date ? -1 : 1));
}

function calculateStreak(rows: DailyProgress[], predicate: (row: DailyProgress) => boolean): number {
  const sorted = normalizeRecentRows(rows);
  let streak = 0;
  let cursor = today();

  for (const row of sorted) {
    if (row.progress_date !== cursor) {
      if (streak === 0 && row.progress_date === yesterday()) {
        cursor = row.progress_date;
      } else {
        break;
      }
    }
    if (!predicate(row)) break;
    streak += 1;
    const d = new Date(`${cursor}T00:00:00.000Z`);
    d.setDate(d.getDate() - 1);
    cursor = d.toISOString().slice(0, 10);
  }
  return streak;
}

export type StreakSummary = {
  overall: number;
  journal: number;
  workout: number;
};

export function buildStreakSummary(rows: DailyProgress[]): StreakSummary {
  return {
    overall: calculateStreak(
      rows,
      (row) =>
        row.scripture_completed || row.prayer_completed || row.journal_completed || row.workout_completed
    ),
    journal: calculateStreak(rows, (row) => row.journal_completed),
    workout: calculateStreak(rows, (row) => row.workout_completed),
  };
}
