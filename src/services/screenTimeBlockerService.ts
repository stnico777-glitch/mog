import { safeAsyncStorage } from './safeAsyncStorage';

const ACTIVE_KEY = 'soulpace_screen_blocker_active';
const LOG_KEY = 'soulpace_screen_blocker_log_v1';

export type ActiveFocusSession = {
  endTimeMs: number;
  plannedMinutes: number;
  startedAtMs: number;
};

export type CompletedSessionEntry = {
  id: string;
  endedAtMs: number;
  /** Minutes counted toward your weekly total */
  minutesLogged: number;
  completedFully: boolean;
};

type SessionLog = {
  entries: CompletedSessionEntry[];
};

function weekStartMs(d = new Date()) {
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.getFullYear(), d.getMonth(), diff);
  monday.setHours(0, 0, 0, 0);
  return monday.getTime();
}

export async function getActiveSession(): Promise<ActiveFocusSession | null> {
  try {
    const raw = await safeAsyncStorage.getItem(ACTIVE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as ActiveFocusSession;
    if (
      typeof p.endTimeMs === 'number' &&
      typeof p.plannedMinutes === 'number' &&
      typeof p.startedAtMs === 'number'
    ) {
      if (p.endTimeMs <= Date.now()) return null;
      return p;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export async function setActiveSession(session: ActiveFocusSession | null): Promise<void> {
  if (!session) {
    await safeAsyncStorage.removeItem(ACTIVE_KEY);
    return;
  }
  await safeAsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(session));
}

export async function startSession(plannedMinutes: number): Promise<ActiveFocusSession> {
  const now = Date.now();
  const session: ActiveFocusSession = {
    startedAtMs: now,
    plannedMinutes,
    endTimeMs: now + plannedMinutes * 60_000,
  };
  await setActiveSession(session);
  return session;
}

async function readLog(): Promise<SessionLog> {
  try {
    const raw = await safeAsyncStorage.getItem(LOG_KEY);
    if (!raw) return { entries: [] };
    const p = JSON.parse(raw) as SessionLog;
    return p?.entries?.length ? p : { entries: [] };
  } catch {
    return { entries: [] };
  }
}

async function writeLog(log: SessionLog): Promise<void> {
  await safeAsyncStorage.setItem(LOG_KEY, JSON.stringify({ entries: log.entries.slice(-200) }));
}

/** End session and append to local log. */
export async function finishSession(
  active: ActiveFocusSession,
  minutesLogged: number,
  completedFully: boolean
): Promise<void> {
  await setActiveSession(null);
  const log = await readLog();
  const m = Math.max(1, Math.round(minutesLogged));
  log.entries.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    endedAtMs: Date.now(),
    minutesLogged: Math.min(m, active.plannedMinutes + 5),
    completedFully,
  });
  await writeLog(log);
}

export type WeekStats = {
  sessions: number;
  totalMinutes: number;
};

export async function getThisWeekStats(): Promise<WeekStats> {
  const start = weekStartMs();
  const log = await readLog();
  const entries = log.entries.filter((e) => e.endedAtMs >= start);
  const totalMinutes = entries.reduce((sum, e) => sum + e.minutesLogged, 0);
  return {
    sessions: entries.length,
    totalMinutes,
  };
}
