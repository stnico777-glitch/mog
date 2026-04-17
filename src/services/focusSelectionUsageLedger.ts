import { safeAsyncStorage } from './safeAsyncStorage';
import { DISTRACTION_APPS } from '../data/distractionApps';

const STORAGE_KEY = 'soulpace_focus_selection_usage_v1';

/** Each threshold crossing from Screen Time counts as this many minutes of use in your pause list. */
export const SELECTION_USAGE_PULSE_MINUTES = 5;

type Stored = {
  weekId: string;
  pulseCount: number;
};

function mondayWeekId(d = new Date()): string {
  const local = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = local.getDay();
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  local.setDate(local.getDate() + offsetToMonday);
  const y = local.getFullYear();
  const m = String(local.getMonth() + 1).padStart(2, '0');
  const day = String(local.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function read(): Promise<Stored> {
  try {
    const raw = await safeAsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return { weekId: mondayWeekId(), pulseCount: 0 };
    const p = JSON.parse(raw) as Stored;
    if (p?.weekId && typeof p.pulseCount === 'number') return p;
  } catch {
    /* ignore */
  }
  return { weekId: mondayWeekId(), pulseCount: 0 };
}

async function write(data: Stored): Promise<void> {
  await safeAsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

/** Call when iOS reports a usage threshold for the pause-list digest activity. */
export async function recordSelectionUsagePulse(): Promise<void> {
  const currentWeek = mondayWeekId();
  const prev = await read();
  const pulseCount = prev.weekId === currentWeek ? prev.pulseCount + 1 : 1;
  await write({ weekId: currentWeek, pulseCount });
}

export async function getSelectionUsagePulsesThisWeek(): Promise<number> {
  const s = await read();
  return s.weekId === mondayWeekId() ? s.pulseCount : 0;
}

export function estimateMinutesFromPulses(pulses: number): number {
  return pulses * SELECTION_USAGE_PULSE_MINUTES;
}

/** Split estimated pause-list minutes across labels (iOS does not expose per-app totals to Soul Pace). */
export function splitSelectionMinutesForCulprits(totalMinutes: number): { id: string; label: string; minutes: number }[] {
  const apps = DISTRACTION_APPS.slice(0, 4);
  const weights = [0.32, 0.28, 0.22, 0.18];
  const t = Math.max(0, totalMinutes);
  if (t <= 0) {
    return apps.map((a) => ({ id: a.id, label: a.label, minutes: 0 }));
  }
  const raw = weights.map((w) => Math.round(t * w));
  const sum = raw.reduce((a, b) => a + b, 0);
  const drift = t - sum;
  if (raw.length && drift !== 0) {
    raw[0] = Math.max(0, raw[0] + drift);
  }
  return apps.map((a, i) => ({ id: a.id, label: a.label, minutes: raw[i] ?? 0 }));
}
