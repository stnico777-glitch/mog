import type { DayBlock } from '../types/routine';

export type ClassifyRunDayOptions = {
  /** YYYY-MM-DD — when set, that calendar day is labeled Race Day (unless rest). */
  goalRaceDate?: string;
};

/** Amber — Race Day in calendar / plan (distinct from Easy Run). */
export const RACE_DAY_COLOR = '#F4A261';

/** Shared run / session colors — matches Runs plan calendar & training plan. */
export function classifyRunDay(day: DayBlock, options?: ClassifyRunDayOptions): { type: string; color: string } {
  if (day.movement?.rest) return { type: 'Rest Day', color: '#95A5A6' };

  const goalRace = options?.goalRaceDate?.trim();
  if (goalRace && /^\d{4}-\d{2}-\d{2}$/.test(goalRace) && day.date === goalRace) {
    return { type: 'Race Day', color: RACE_DAY_COLOR };
  }

  const t = (day.movement?.type || '').toLowerCase();
  const title = (day.movement?.title || '').toLowerCase();
  const desc = (day.movement?.description || '').toLowerCase();
  const blob = `${t} ${title} ${desc}`;

  /** Goal race / A-race (before generic "run" + cardio catch-all). */
  const isRaceSession =
    /\bmi\s+race\b/.test(title) ||
    /\brace\s+effort\b/.test(desc) ||
    /\btune-up\s+race\b/.test(desc) ||
    (/\brace\b/.test(title) && /\d/.test(title) && /\b(mi|mile|miles)\b/.test(title));
  if (isRaceSession) return { type: 'Race Day', color: RACE_DAY_COLOR };

  if (blob.includes('long')) return { type: 'Long Run', color: '#FF6B6B' };
  if (blob.includes('speed') || blob.includes('interval') || blob.includes('tempo')) return { type: 'Speed Work', color: '#FFD93D' };
  if (
    blob.includes('strength') ||
    blob.includes('upper') ||
    blob.includes('lower') ||
    blob.includes('lift') ||
    blob.includes('push') ||
    blob.includes('pull')
  ) {
    return { type: 'Strength', color: '#6C5CE7' };
  }
  if (blob.includes('hybrid')) return { type: 'Run + strength', color: '#FF9F43' };
  if (blob.includes('recovery')) return { type: 'Recovery Run', color: '#6C5CE7' };
  if (blob.includes('cross')) return { type: 'Cross Training', color: '#00B894' };
  if (blob.includes('easy') || blob.includes('run') || t.includes('cardio')) return { type: 'Easy Run', color: '#4ECDC4' };
  return { type: day.movement?.title || 'Run', color: '#4ECDC4' };
}
