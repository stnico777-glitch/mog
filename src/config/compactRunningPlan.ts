/**
 * Compact plan format: the model outputs minimal JSON; we expand titles/descriptions locally
 * (saves tokens, latency, and cost).
 */

export const RUN_SESSION_CODES = [
  'easy',
  'recovery',
  'long',
  'tempo',
  'threshold',
  'intervals',
  'hills',
  'strides',
  'progression',
  'mp',
  'race',
  'shakeout',
  'walk',
  'cross',
  'strength',
  'mixed',
] as const;

export type RunSessionCode = (typeof RUN_SESSION_CODES)[number];

export function isRunSessionCode(s: string): s is RunSessionCode {
  return (RUN_SESSION_CODES as readonly string[]).includes(s);
}

function fmtMi(mi: number): string {
  if (!Number.isFinite(mi) || mi <= 0) return '?';
  return Math.abs(mi - Math.round(mi)) < 0.05 ? String(Math.round(mi)) : mi.toFixed(1);
}

type Template = {
  title: (mi: string) => string;
  description: (mi: string, note?: string) => string;
};

const TEMPLATES: Record<string, Template> = {
  easy: {
    title: (mi) => `${mi} mi easy`,
    description: (mi, note) =>
      `Easy aerobic miles at conversational effort. ${note ?? 'Finish feeling refreshed, not depleted.'}`,
  },
  recovery: {
    title: (mi) => `${mi} mi recovery`,
    description: (mi, note) =>
      `Very easy jog or run/walk; keep heart rate low. ${note ?? 'Movement over pace.'}`,
  },
  long: {
    title: (mi) => `${mi} mi long run`,
    description: (mi, note) =>
      `Steady aerobic long run; fuel and hydrate as you would for race day. ${note ?? 'Stay easy—save intensity for other days.'}`,
  },
  tempo: {
    title: (mi) => `${mi} mi tempo`,
    description: (mi, note) =>
      `Sustained comfortably hard effort (roughly hour-race effort). ${note ?? 'Include warm-up and cool-down in total or as noted.'}`,
  },
  threshold: {
    title: (mi) => `${mi} mi threshold`,
    description: (mi, note) =>
      `Threshold / cruise intervals or continuous block at “hard but controlled.” ${note ?? 'Recovery jogs between reps as needed.'}`,
  },
  intervals: {
    title: (mi) => `${mi} mi intervals`,
    description: (mi, note) =>
      `VO2-style repeats with full recovery. ${note ?? 'Quality over volume—stop if form breaks down.'}`,
  },
  hills: {
    title: (mi) => `${mi} mi hills`,
    description: (mi, note) =>
      `Hill repeats or rolling route; strong but not all-out. ${note ?? 'Walk/jog recovery downhill.'}`,
  },
  strides: {
    title: (mi) => `${mi} mi + strides`,
    description: (mi, note) =>
      `Easy miles plus short relaxed pickups (e.g. 15–25 s). ${note ?? 'Focus on quick feet, not sprinting.'}`,
  },
  progression: {
    title: (mi) => `${mi} mi progression`,
    description: (mi, note) =>
      `Start easy, finish the last third gradually faster—still controlled. ${note ?? 'No racing the middle.'}`,
  },
  mp: {
    title: (mi) => `${mi} mi marathon pace`,
    description: (mi, note) =>
      `Includes segments at goal marathon effort within the miles. ${note ?? 'Practice fueling and rhythm.'}`,
  },
  race: {
    title: (mi) => `${mi} mi race`,
    description: (mi, note) =>
      `Race effort or tune-up race per plan context. ${note ?? 'Follow pre-race routine.'}`,
  },
  shakeout: {
    title: (mi) => `${mi} mi shakeout`,
    description: (mi, note) =>
      `Short, light jog to stay loose before a key day. ${note ?? 'Nothing heroic.'}`,
  },
  walk: {
    title: (mi) => `${mi} mi walk / jog`,
    description: (mi, note) =>
      `Easy walk, walk/jog, or cross-training day as prescribed. ${note ?? 'Listen to your body.'}`,
  },
  cross: {
    title: (mi) => `${mi} mi easy or cross`,
    description: (mi, note) =>
      `Optional easy miles or low-impact cross-training. ${note ?? 'Keep it aerobic.'}`,
  },
  strength: {
    title: (mi) => `${mi} mi + strength`,
    description: (mi, note) => {
      const base = 'Short easy run plus supplemental strength; keep lifting controlled after easy running.';
      return note ? `${base} ${note}` : base;
    },
  },
  mixed: {
    title: (mi) => `${mi} mi mixed`,
    description: (mi, note) =>
      `Varied aerobic session as scheduled. ${note ?? 'Follow effort cues in your plan phase.'}`,
  },
};

const DEFAULT_TEMPLATE: Template = TEMPLATES.easy!;

export function expandCompactRunToMovement(code: string, mi: number, note?: string): { title: string; description: string } {
  const key = isRunSessionCode(code) ? code : 'easy';
  const t = TEMPLATES[key] ?? DEFAULT_TEMPLATE;
  const ms = fmtMi(mi);
  const n = note?.trim();
  const desc = t.description(ms, n || undefined).replace(/\s+/g, ' ').trim();
  return {
    title: t.title(ms),
    description: desc,
  };
}

/** One line for LLM prompt — keeps input small. */
export function getCompactSessionCodeListForPrompt(): string {
  return RUN_SESSION_CODES.join(', ');
}
