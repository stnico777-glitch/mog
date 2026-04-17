import { safeAsyncStorage } from './safeAsyncStorage';

const LOCKED_APP_IDS_KEY = 'soulpace_praylock_app_ids_v1';
const NAMES_KEY = 'soulpace_praylock_names_v1';
const STREAK_KEY = 'soulpace_praylock_streak_v1';
const UNLOCK_LOG_KEY = 'soulpace_praylock_unlocks_v1';

export type PrayerLockStreakState = {
  lastUnlockDay: string | null;
  streak: number;
};

export type UnlockEntry = { day: string; atMs: number };

function localDayString(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function previousLocalDay(dayStr: string): string | null {
  const [y, m, d] = dayStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  const y2 = dt.getFullYear();
  const m2 = String(dt.getMonth() + 1).padStart(2, '0');
  const d2 = String(dt.getDate()).padStart(2, '0');
  return `${y2}-${m2}-${d2}`;
}

export async function getPrayerNames(): Promise<string[]> {
  try {
    const raw = await safeAsyncStorage.getItem(NAMES_KEY);
    if (!raw) return [];
    const p = JSON.parse(raw) as string[];
    return Array.isArray(p) ? p.map((s) => String(s).trim()).filter(Boolean).slice(0, 24) : [];
  } catch {
    return [];
  }
}

export async function savePrayerNames(names: string[]): Promise<void> {
  const cleaned = names.map((s) => s.trim()).filter(Boolean).slice(0, 24);
  await safeAsyncStorage.setItem(NAMES_KEY, JSON.stringify(cleaned));
}

/** App icons the user ties to Focus unlock copy (ids from `distractionApps`). */
export async function getLockedAppIds(): Promise<string[]> {
  try {
    const raw = await safeAsyncStorage.getItem(LOCKED_APP_IDS_KEY);
    if (!raw) return [];
    const p = JSON.parse(raw) as string[];
    return Array.isArray(p) ? p.map((s) => String(s)).filter(Boolean).slice(0, 20) : [];
  } catch {
    return [];
  }
}

export async function saveLockedAppIds(ids: string[]): Promise<void> {
  const cleaned = [...new Set(ids)].slice(0, 20);
  await safeAsyncStorage.setItem(LOCKED_APP_IDS_KEY, JSON.stringify(cleaned));
}

async function readStreak(): Promise<PrayerLockStreakState> {
  try {
    const raw = await safeAsyncStorage.getItem(STREAK_KEY);
    if (!raw) return { lastUnlockDay: null, streak: 0 };
    const p = JSON.parse(raw) as PrayerLockStreakState;
    if (p && typeof p.streak === 'number') {
      return { lastUnlockDay: p.lastUnlockDay ?? null, streak: p.streak };
    }
  } catch {
    /* ignore */
  }
  return { lastUnlockDay: null, streak: 0 };
}

async function writeStreak(s: PrayerLockStreakState): Promise<void> {
  await safeAsyncStorage.setItem(STREAK_KEY, JSON.stringify(s));
}

async function readUnlockLog(): Promise<UnlockEntry[]> {
  try {
    const raw = await safeAsyncStorage.getItem(UNLOCK_LOG_KEY);
    if (!raw) return [];
    const p = JSON.parse(raw) as { entries?: UnlockEntry[] };
    return Array.isArray(p?.entries) ? p.entries : [];
  } catch {
    return [];
  }
}

async function writeUnlockLog(entries: UnlockEntry[]): Promise<void> {
  await safeAsyncStorage.setItem(UNLOCK_LOG_KEY, JSON.stringify({ entries }));
}

export async function getStreakState(): Promise<PrayerLockStreakState> {
  return readStreak();
}

export async function hasUnlockedToday(dayStr = localDayString()): Promise<boolean> {
  const s = await readStreak();
  return s.lastUnlockDay === dayStr;
}

/**
 * Record today’s Focus unlock (complete unlock flow before “opening” your day in the app).
 * Idempotent per calendar day.
 */
export async function recordDailyUnlock(): Promise<PrayerLockStreakState> {
  const today = localDayString();
  const s = await readStreak();
  if (s.lastUnlockDay === today) {
    return { lastUnlockDay: today, streak: Math.max(1, s.streak) };
  }

  const prev = previousLocalDay(today);
  let streak = 1;
  if (prev && s.lastUnlockDay === prev) {
    streak = (s.streak || 0) + 1;
  }

  const updated: PrayerLockStreakState = { lastUnlockDay: today, streak };
  await writeStreak(updated);

  const log = await readUnlockLog();
  if (!log.some((e) => e.day === today)) {
    log.push({ day: today, atMs: Date.now() });
    await writeUnlockLog(log.slice(-400));
  }

  return updated;
}

function weekStartMs(d = new Date()) {
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.getFullYear(), d.getMonth(), diff);
  monday.setHours(0, 0, 0, 0);
  return monday.getTime();
}

function dayMs(dayStr: string): number {
  const [y, m, d] = dayStr.split('-').map(Number);
  if (!y || !m || !d) return 0;
  return new Date(y, m - 1, d).setHours(0, 0, 0, 0);
}

/** Pray-lock completions this calendar week (Mon–Sun), local time. */
export async function getPrayersThisWeekCount(): Promise<number> {
  const startMs = weekStartMs();
  const endMs = startMs + 7 * 24 * 60 * 60 * 1000 - 1;
  const log = await readUnlockLog();
  return log.filter((e) => {
    const t = dayMs(e.day);
    return t >= startMs && t < endMs;
  }).length;
}
