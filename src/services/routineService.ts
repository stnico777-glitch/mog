import { EXPO_PUBLIC_OPENROUTER_API_KEY, EXPO_PUBLIC_OPENROUTER_MODEL } from '@env';
import { expandCompactRunToMovement, getCompactSessionCodeListForPrompt } from '../config/compactRunningPlan';
import { APP_NAME } from '../config/env';
import { supabase, SUPABASE_IS_CONFIGURED } from './supabase/client';
import type { Routine, RoutineContent, DayBlock } from '../types/routine';
import { trackEvent } from './analyticsService';
import { loadLocalOnboardingPreferences, loadLocalRoutine, saveLocalRoutine } from './routineLocalStore';

/**
 * OpenRouter model — must support JSON mode. Default is coach-grade (not mini); override via env.
 * Suggested: openai/gpt-4o, anthropic/claude-3.5-sonnet, openai/gpt-4o-mini (cheaper).
 */
const OPENROUTER_MODEL =
  (typeof EXPO_PUBLIC_OPENROUTER_MODEL === 'string' && EXPO_PUBLIC_OPENROUTER_MODEL.trim()) || 'openai/gpt-4o';

/** Low for compact JSON; running plans expand locally from session codes. */
const OPENROUTER_TEMPERATURE = 0.22;

/** Never generate a single-week plan; always at least this many consecutive days (when model allows). */
export const MIN_PLAN_DAYS = 90;
/** Cap AI plan length to stay within model output limits (~16k tokens). */
const MAX_RACE_PLAN_DAYS = 180;
/**
 * Compact JSON per day allows larger segments (fewer round-trips, lower total latency).
 */
const LLM_SEGMENT_MAX_DAYS = 45;

export async function getActiveRoutine(userId: string): Promise<Routine | null> {
  if (!SUPABASE_IS_CONFIGURED) {
    return loadLocalRoutine(userId);
  }
  const { data, error } = await supabase
    .from('routines')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.warn('getActiveRoutine error', error);
    return loadLocalRoutine(userId);
  }
  if (data) return data as Routine;
  return loadLocalRoutine(userId);
}

async function fetchPreferencesForRoutine(userId: string): Promise<Record<string, unknown>> {
  if (!SUPABASE_IS_CONFIGURED) {
    return loadLocalOnboardingPreferences(userId);
  }
  const { data: profile, error } = await supabase.from('profiles').select('onboarding_data').eq('id', userId).single();
  if (error || !profile) return {};
  return (profile.onboarding_data as Record<string, unknown>) || {};
}

async function engagementHintForPrompt(userId: string): Promise<string> {
  if (!SUPABASE_IS_CONFIGURED) {
    return 'No historical engagement available.';
  }
  const { data: recentProgress } = await supabase
    .from('daily_progress')
    .select('journal_completed, workout_completed, scripture_completed')
    .eq('user_id', userId)
    .order('progress_date', { ascending: false })
    .limit(7);
  return recentProgress && recentProgress.length
    ? `Last ${recentProgress.length} days completions tracked.`
    : 'No completion history yet.';
}

/** Inserts into Supabase when configured; otherwise (or on failure) saves to device storage so the week is never empty. */
async function insertRoutineOrLocal(
  userId: string,
  content: RoutineContent,
  preferences: Record<string, unknown>,
  source: 'ai' | 'fallback'
): Promise<Routine | null> {
  const contentTagged: RoutineContent = { ...content, planSource: source };
  if (!SUPABASE_IS_CONFIGURED) {
    const had = await loadLocalRoutine(userId);
    const saved = await saveLocalRoutine(userId, contentTagged, preferences);
    if (!had) {
      void trackEvent(userId, 'first_routine_generated', { source });
    }
    return saved;
  }

  const { count } = await supabase
    .from('routines')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);

  const { data, error } = await supabase
    .from('routines')
    .insert({ user_id: userId, content: contentTagged, preferences })
    .select()
    .single();

  if (error) {
    console.warn('routine insert error', error);
    const had = await loadLocalRoutine(userId);
    const saved = await saveLocalRoutine(userId, contentTagged, preferences);
    if (!had) {
      void trackEvent(userId, 'first_routine_generated', { source: `${source}_local` });
    }
    return saved;
  }

  if (!count) {
    void trackEvent(userId, 'first_routine_generated');
  }
  return data as Routine;
}

type RoutineArchetype = 'beginner' | 'busy' | 'intermediate';

function resolveArchetype(preferences: Record<string, unknown>): RoutineArchetype {
  const practice = String(preferences.currentPractice || '').toLowerCase();
  const frequency = Number(preferences.workoutFrequency ?? 3);
  const goals = ((preferences.faithGoals as string[]) || []).map((item) => item.toLowerCase());
  const painPoints = ((preferences.faithPainPoints as string[]) || []).map((item) => item.toLowerCase());

  if (practice.includes('rare') || practice.includes('never') || painPoints.some((item) => item.includes('start'))) {
    return 'beginner';
  }
  if (frequency <= 2 || goals.some((item) => item.includes('consisten'))) {
    return 'busy';
  }
  return 'intermediate';
}

type FitnessGoal = 'running' | 'lifting' | 'hybrid' | 'general';

/** Soul Pace is faith + running; only legacy profiles may still be lifting-focused. */
function resolveFitnessGoal(preferences: Record<string, unknown>): FitnessGoal {
  if (preferences.fitnessGoal === 'lifting') return 'lifting';
  return 'running';
}

const LONG_RUN_DAY_LABEL: Record<string, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

/** Rich race context from onboarding (running goals, race date, long run day) for the AI prompt. */
function formatRacePlanningContext(preferences: Record<string, unknown>): string {
  const tg = String(preferences.runningTarget || '').trim();
  if (!tg || tg === 'general') return '';

  const ex = String(preferences.runningExperience || '').trim();
  const undecided = preferences.raceDateUndecided === true;
  const raceDate = String(preferences.raceDate || '').trim();
  const longRunKey = String(preferences.longRunDay || '').trim();
  const longRunLabel = longRunKey ? LONG_RUN_DAY_LABEL[longRunKey] || longRunKey : 'not specified';
  const avail = (preferences.availableDays as string[]) || [];
  const availLabels = avail.map((k) => LONG_RUN_DAY_LABEL[k] || k).join(', ') || 'not specified';

  let timeline: string;
  if (!undecided && raceDate && /^\d{4}-\d{2}-\d{2}$/.test(raceDate)) {
    const race = new Date(`${raceDate}T12:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    race.setHours(0, 0, 0, 0);
    const ms = race.getTime() - today.getTime();
    const days = Math.round(ms / (24 * 60 * 60 * 1000));
    const weeks = Math.max(0, Math.floor(days / 7));
    if (days < 0) {
      timeline = `Race date is in the past by ${Math.abs(days)} days — use a light recovery / maintenance week unless the user is training for another event.`;
    } else if (days === 0) {
      timeline = `Race is today — this week should be minimal stress (easy movement / pre-race or post-race recovery as appropriate).`;
    } else {
      timeline = `About ${weeks} week(s) and ${days} day(s) until race day — choose volume and intensity for this calendar week that fits a sensible phase (base, build, peak, or taper as appropriate).`;
    }
  } else if (undecided) {
    timeline =
      'Race date not committed yet — prioritize sustainable base building and consistency; no race-week taper.';
  } else {
    timeline = 'Race date unclear — conservative aerobic development.';
  }

  return `

### Race & training goal (from onboarding — honor these)
- Distance / event focus: ${tg}
- Running experience level: ${ex || 'not specified'}
- Race date: ${undecided ? 'TBD (user chose not to set a date yet)' : raceDate || 'unspecified'}
- Preferred long run day: ${longRunLabel}
- Days they can train: ${availLabels}
- Timeline: ${timeline}
Place the week's long run on the preferred long run day when that day appears in "Days they can train"; if not, use the nearest available day and note it in that day's movement description.`;
}

function branchTrainingLines(preferences: Record<string, unknown>, goal: FitnessGoal): string {
  if (goal === 'lifting') {
    const style = String(preferences.liftingStyle || preferences.workoutType || '').trim();
    return `- Lifting style / split: ${style || 'not specified'}`;
  }
  const ex = String(preferences.runningExperience || '').trim();
  const tg = String(preferences.runningTarget || '').trim();
  const lines = [
    `- Running experience: ${ex || 'not specified'}`,
    `- Running target / distance focus: ${tg || 'not specified'}`,
  ];
  if (tg && tg !== 'general') {
    const undecided = preferences.raceDateUndecided === true;
    const rd = String(preferences.raceDate || '').trim();
    const ld = String(preferences.longRunDay || '').trim();
    lines.push(
      `- Race date: ${undecided ? 'not set yet (build base volume)' : rd || 'not specified'}`
    );
    lines.push(`- Preferred long run day: ${ld || 'not specified'}`);
  }
  return lines.join('\n');
}

type PlanMode = 'race' | 'week';

/** When the full plan exceeds `LLM_SEGMENT_MAX_DAYS`, we generate sequential segments (fits model output limits). */
type PlanChunkMeta = {
  segmentIndex: number;
  segmentCount: number;
  fullPlanFirst: string;
  fullPlanLast: string;
  fullPlanDayCount: number;
  continuationFromPrev?: string;
};

function describePhaseForSegment(
  segmentIndex: number,
  segmentCount: number,
  planMode: PlanMode,
  raceYmd: string | undefined
): string {
  if (segmentCount <= 1) return 'full plan in one block';
  const t = segmentIndex / Math.max(1, segmentCount - 1);
  if (planMode === 'race' && raceYmd && /^\d{4}-\d{2}-\d{2}$/.test(raceYmd)) {
    if (t < 0.28) return 'base / aerobic foundation';
    if (t < 0.55) return 'build — add volume and quality';
    if (t < 0.78) return 'peak / race-specific stimulus';
    return 'taper, race week, or post-race recovery as dates fall in this segment';
  }
  if (t < 0.34) return 'base / aerobic foundation';
  if (t < 0.67) return 'build — progressive overload';
  return 'peak variation, deloads, or renewal as appropriate';
}

function summarizeLastThreeDays(days: unknown): string {
  if (!Array.isArray(days) || days.length === 0) return '';
  return days
    .slice(-3)
    .map((d) => {
      if (!d || typeof d !== 'object') return '';
      const rec = d as Record<string, unknown>;
      const date = rec.date;
      const m = rec.movement as Record<string, unknown> | undefined;
      if (!m) return '';
      if (m.rest === true) return `${String(date)}: rest`;
      const run = m.run as Record<string, unknown> | undefined;
      if (run && typeof run.c === 'string') {
        return `${String(date)}: ${run.c} ${run.mi}mi`;
      }
      if (typeof m.c === 'string' && m.mi != null) {
        return `${String(date)}: ${m.c} ${m.mi}mi`;
      }
      const title = typeof m.title === 'string' ? m.title.trim() : '';
      if (!title) return '';
      return `${String(date)}: ${title}`;
    })
    .filter(Boolean)
    .join('; ');
}

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDaysLocal(d: Date, delta: number): Date {
  const x = startOfLocalDay(d);
  x.setDate(x.getDate() + delta);
  return x;
}

/** Inclusive start/end local dates → ISO strings (capped at `MAX_RACE_PLAN_DAYS` entries). */
function buildDateRange(start: Date, end: Date): string[] {
  const s = startOfLocalDay(start);
  const e = startOfLocalDay(end);
  const dates: string[] = [];
  const cursor = new Date(s);
  let guard = 0;
  while (cursor <= e && guard < MAX_RACE_PLAN_DAYS) {
    dates.push(toLocalYmd(cursor));
    cursor.setDate(cursor.getDate() + 1);
    guard++;
  }
  return dates;
}

function minimumHorizonEnd(planStart: Date): Date {
  return addDaysLocal(planStart, MIN_PLAN_DAYS - 1);
}

function maximumHorizonEnd(planStart: Date): Date {
  return addDaysLocal(planStart, MAX_RACE_PLAN_DAYS - 1);
}

/** Preview / guest: consecutive local ISO dates from today (inclusive). */
export function getLocalDatesFromToday(dayCount: number): string[] {
  const start = startOfLocalDay(new Date());
  return buildDateRange(start, addDaysLocal(start, dayCount - 1));
}

/** First calendar day of the generated plan (onboarding: today / tomorrow / custom). Defaults to today. */
function computePlanStartDate(preferences: Record<string, unknown>): Date {
  const pref = String(preferences.planStartPreference || 'today').toLowerCase();
  const today = startOfLocalDay(new Date());

  if (pref === 'tomorrow') {
    const t = new Date(today);
    t.setDate(t.getDate() + 1);
    return t;
  }
  if (pref === 'custom') {
    const ymd = String(preferences.planStartDate || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
      return startOfLocalDay(new Date(`${ymd}T12:00:00`));
    }
  }
  return today;
}

/**
 * Every plan uses at least **MIN_PLAN_DAYS** consecutive calendar days from the preferred start (capped at
 * **MAX_RACE_PLAN_DAYS**). With a fixed race, the block runs at least through the later of race day or the
 * minimum horizon (so short races still get a full multi-month calendar).
 */
function getPlanDateRange(preferences: Record<string, unknown>): { dates: string[]; mode: PlanMode } {
  const planStart = computePlanStartDate(preferences);
  const minEnd = minimumHorizonEnd(planStart);
  const maxEnd = maximumHorizonEnd(planStart);

  const weekModeBlock = (): { dates: string[]; mode: PlanMode } => ({
    dates: buildDateRange(planStart, minEnd),
    mode: 'week',
  });

  if (resolveFitnessGoal(preferences) === 'lifting') {
    return weekModeBlock();
  }

  const rt = String(preferences.runningTarget || '').trim();
  if (!rt || rt === 'general') {
    return weekModeBlock();
  }

  if (preferences.raceDateUndecided === true) {
    return weekModeBlock();
  }

  const raceDateStr = String(preferences.raceDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raceDateStr)) {
    return weekModeBlock();
  }

  const raceEnd = startOfLocalDay(new Date(`${raceDateStr}T12:00:00`));

  if (raceEnd < planStart) {
    return weekModeBlock();
  }

  let end = raceEnd.getTime() >= minEnd.getTime() ? raceEnd : minEnd;
  if (end.getTime() > maxEnd.getTime()) end = maxEnd;
  return { dates: buildDateRange(planStart, end), mode: 'race' };
}

function fitnessGoalInstructions(goal: FitnessGoal, frequency: number): string {
  const base = `Schedule exactly ${frequency} non-rest training days across the week (rest on other days).`;
  if (goal !== 'lifting') {
    return `${base} **Running (compact):** \`movement.rest\` true = rest day. Else \`movement.run\`: { \`c\` session code, \`mi\` miles (number), optional \`x\` ≤12 words (rep scheme only—never explain session types). \`movement.type\` "cardio".`;
  }
  return `${base} **Strength / lifting split:** Use movement.type "strength" for lifting days. Rotate muscle emphasis in titles. Rest: rest: true. Descriptions: sets/reps, bodyweight or minimal equipment.`;
}

/** Short rules + local expansion for movement copy — keeps model I/O small. */
function buildCompactRunningRules(preferences: Record<string, unknown>, planMode: PlanMode, n: number): string {
  const frequency = (preferences.workoutFrequency as number) ?? 3;
  const longDay = String(preferences.longRunDay || '').trim();
  const rt = String(preferences.runningTarget || '').trim();
  const codes = getCompactSessionCodeListForPrompt();
  return `### Plan logic (compact)
- Allowed \`c\` codes: ${codes}
- Polarized training: vary \`c\` within each week; **${frequency}** workout days/week; long run on **${longDay || 'preferred day'}** when possible; event focus **${rt || 'general'}**. ${planMode === 'race' ? 'Taper before race.' : `Full block ${n} days.`}
- Do **not** repeat the same \`c\`+similar \`mi\` on consecutive training days unless one is recovery.`;
}

function buildPrompt(
  preferences: Record<string, unknown>,
  engagementHint: string | undefined,
  planDates: string[],
  planMode: PlanMode,
  chunk?: PlanChunkMeta
): string {
  const faithGoals = (preferences.faithGoals as string[]) || [];
  const painPoints = (preferences.faithPainPoints as string[]) || [];
  const currentPractice = (preferences.currentPractice as string) || 'weekly';
  const workoutType = (preferences.workoutType as string) || 'mixed';
  const frequency = (preferences.workoutFrequency as number) ?? 3;
  const availableDays = (preferences.availableDays as string[]) || ['mon', 'tue', 'wed', 'thu', 'fri'];
  const archetype = resolveArchetype(preferences);
  const fitnessGoal = resolveFitnessGoal(preferences);
  const branchLines = branchTrainingLines(preferences, fitnessGoal);
  const raceBlock = formatRacePlanningContext(preferences);
  const rt = String(preferences.runningTarget || '').trim();
  const racePlanning =
    fitnessGoal !== 'lifting' && rt && rt !== 'general'
      ? ` When a race date is set, taper weekly volume appropriately as that date approaches; if the date is TBD, prioritize sustainable base building. Place the weekly long run on the preferred long run day when it matches available training days.`
      : '';

  const n = planDates.length;
  const first = planDates[0] ?? '';
  const last = planDates[n - 1] ?? '';
  const raceYmd = String(preferences.raceDate || '').trim();
  const hasRaceYmd = /^\d{4}-\d{2}-\d{2}$/.test(raceYmd);
  const planExtendsPastRace = planMode === 'race' && hasRaceYmd && last > raceYmd;

  const coachPrinciplesN = chunk?.fullPlanDayCount ?? n;

  const timelineBlock = chunk
    ? `
### Plan segment ${chunk.segmentIndex + 1} of ${chunk.segmentCount} (full plan ${chunk.fullPlanFirst} → ${chunk.fullPlanLast}, **${chunk.fullPlanDayCount}** days total)
- Output **exactly ${n}** day objects for **${first}** through **${last}** only — no other dates.
- Phase emphasis for this segment: **${describePhaseForSegment(chunk.segmentIndex, chunk.segmentCount, planMode, hasRaceYmd ? raceYmd : undefined)}**.
- ${chunk.continuationFromPrev ? `**Continuity from the prior segment:** ${chunk.continuationFromPrev}` : '**First segment:** establish weekly rhythm, long-run placement, and easy/hard spacing.'}
- Each \`date\` must match that calendar day in order. Scripture and movement must still be unique per day (no duplicated JSON blocks).
`
    : planMode === 'race' && hasRaceYmd
      ? `
### Full plan horizon (race training)
- Output **exactly ${n}** day objects — consecutive calendar days from **${first}** through **${last}** (never fewer than ${MIN_PLAN_DAYS}).
- Goal race: **${raceYmd}**. ${planExtendsPastRace ? `This block extends past race day to **${last}** — use those days for recovery, easy aerobic work, and renewal (not peak race training).` : `Periodize toward that race: base → build → peak → taper in the ~10–14 days before ${raceYmd}. Race day: light / shakeout / rest as appropriate.`}
- Each \`date\` must match that calendar day in order.
`
      : planMode === 'race'
        ? `
### Full plan horizon (race training)
- Output **exactly ${n}** consecutive days from **${first}** through **${last}** (minimum ${MIN_PLAN_DAYS} days). Periodize across the block toward the user’s race goals in context.
`
        : `
### Minimum ${MIN_PLAN_DAYS}-day training calendar
- Output **exactly ${n}** consecutive day objects from **${first}** through **${last}** — never fewer than ${MIN_PLAN_DAYS} and never a single week only.
- Spread **${frequency}** non-rest training days per week across the full horizon; vary stimulus and recovery; align Scripture and movement daily.
`;

  const daySchemaLifting = `Each day object must have:
- date: YYYY-MM-DD
- scripture: { passage, reflection } (1-2 sentences)
- movement: { type, title, description, rest } — strength|cardio|rest as appropriate
- reflection: { question }`;

  const daySchemaRunning = `Each day (minimize tokens):
- date: YYYY-MM-DD
- scripture: { passage, reflection } — **one sentence each**
- movement: { "rest": true, "type": "rest" } OR { "rest": false, "type": "cardio", "run": { "c": "<code>", "mi": <number>, "x": "<optional ≤12 words>" } }
- reflection: { question } — **one short line**`;

  const daySchema = fitnessGoal === 'lifting' ? daySchemaLifting : daySchemaRunning;

  return `You are creating a daily faith + training routine for ${APP_NAME}. User context:
- Faith goals: [${faithGoals.length ? faithGoals.join(', ') : '—'}]
- Pain points: [${painPoints.length ? painPoints.join(', ') : '—'}]
- Practice: ${currentPractice}; style: ${workoutType}; goal: **${fitnessGoal}**
${branchLines}${raceBlock}
- ${frequency} training days/week; available: [${availableDays.join(', ')}]; archetype: ${archetype}
- Engagement: ${engagementHint || 'none'}

${fitnessGoalInstructions(fitnessGoal, frequency)}${racePlanning}
${fitnessGoal !== 'lifting' ? buildCompactRunningRules(preferences, planMode, coachPrinciplesN) : ''}
${timelineBlock}
Return **only** valid JSON: \`{"days":[...]}\` with exactly **${n}** entries (no wrappers).
${daySchema}

Output only valid JSON, no markdown.`;
}

function safeString(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.trim()) return value.trim();
  return fallback;
}

function cloneDayBlockForDate(source: DayBlock, date: string): DayBlock {
  return {
    date,
    scripture: source.scripture ? { ...source.scripture } : undefined,
    movement: source.movement
      ? {
          type: source.movement.type,
          title: source.movement.title,
          description: source.movement.description,
          rest: source.movement.rest,
        }
      : undefined,
    reflection: source.reflection ? { ...source.reflection } : undefined,
  };
}

function toLocalYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Monday through Sunday (local dates) of the week containing `reference`. */
export function getWeekMondayToSunday(reference: Date = new Date()): string[] {
  const local = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const dow = local.getDay(); // 0 Sun .. 6 Sat
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  local.setDate(local.getDate() + offsetToMonday);
  const monday = new Date(local.getFullYear(), local.getMonth(), local.getDate());
  const out: string[] = [];
  for (let i = 0; i < 7; i++) {
    const x = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    out.push(toLocalYmd(x));
  }
  return out;
}

/**
 * Ensures week-only plans roll to the current Mon–Sun window. **Full race plans** (more than 7 days) are
 * kept intact and only sorted by date.
 */
export function ensureRollingWeekDays(content: RoutineContent | null | undefined): RoutineContent | null {
  if (!content?.days?.length) return content ?? null;
  if (content.days.length > 7) {
    const sorted = [...content.days].sort((a, b) => a.date.localeCompare(b.date));
    return { ...content, weekStart: sorted[0]?.date, days: sorted };
  }
  const dates = getWeekMondayToSunday();
  const byDate = new Map(content.days.map((day) => [day.date, day]));
  const sortedExisting = [...content.days].sort((a, b) => a.date.localeCompare(b.date));
  const template = sortedExisting[Math.floor(sortedExisting.length / 2)] ?? sortedExisting[0];

  const days: DayBlock[] = dates.map((date, i) => {
    const hit = byDate.get(date);
    if (hit) return { ...hit, date };
    const src = sortedExisting[i % sortedExisting.length] ?? template;
    return cloneDayBlockForDate(src, date);
  });

  return { ...content, weekStart: dates[0], days };
}

function normalizeMovementForDay(
  movement: Record<string, unknown>,
  index: number
): { type: string; title: string; description: string; rest: boolean } {
  const validMovement = new Set(['strength', 'cardio', 'flexibility', 'mixed', 'rest']);

  if (movement.rest === true) {
    return {
      type: 'rest',
      title: 'Rest',
      description: 'Recovery — light walk, mobility, or prayer. No structured run.',
      rest: true,
    };
  }

  const run = movement.run as Record<string, unknown> | undefined;
  if (run && typeof run.c === 'string') {
    const mi = Number(run.mi);
    const x = typeof run.x === 'string' ? run.x.trim() : undefined;
    const expanded = expandCompactRunToMovement(run.c, Number.isFinite(mi) && mi > 0 ? mi : 3, x);
    const rawType = safeString(movement.type, 'cardio');
    return {
      type: validMovement.has(rawType) ? rawType : 'cardio',
      title: expanded.title,
      description: expanded.description,
      rest: false,
    };
  }

  const flatC = typeof movement.c === 'string' ? movement.c : '';
  if (flatC && movement.mi != null) {
    const mi = Number(movement.mi);
    const x = typeof movement.x === 'string' ? movement.x.trim() : undefined;
    const expanded = expandCompactRunToMovement(flatC, Number.isFinite(mi) && mi > 0 ? mi : 3, x);
    const rawType = safeString(movement.type, 'cardio');
    return {
      type: validMovement.has(rawType) ? rawType : 'cardio',
      title: expanded.title,
      description: expanded.description,
      rest: false,
    };
  }

  const rawType = safeString(movement.type, index % 3 === 0 ? 'strength' : 'rest');
  const movementType = validMovement.has(rawType) ? rawType : 'mixed';
  const isRest = movementType === 'rest';
  return {
    type: isRest ? 'rest' : movementType,
    title: safeString(
      movement.title,
      isRest ? 'Recovery walk and stretch' : '15-minute focused movement'
    ),
    description: safeString(
      movement.description,
      isRest ? 'Take a gentle walk and stretch for 10 minutes.' : 'Bodyweight squats, push-ups, and planks.'
    ),
    rest: isRest,
  };
}

function normalizeDays(rawDays: unknown, dates: string[]): RoutineContent['days'] {
  const dayList = Array.isArray(rawDays) ? rawDays : [];

  const byDate = new Map<string, Record<string, unknown>>();
  for (const item of dayList) {
    if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const ds = safeString(rec.date, '');
      if (/^\d{4}-\d{2}-\d{2}$/.test(ds)) {
        byDate.set(ds, rec);
      }
    }
  }

  return dates.map((date, index) => {
    const source = byDate.get(date) || (dayList[index] as Record<string, unknown>) || {};
    const scripture = (source.scripture as Record<string, unknown>) || {};
    const movement = (source.movement as Record<string, unknown>) || {};
    const reflection = (source.reflection as Record<string, unknown>) || {};
    const m = normalizeMovementForDay(movement, index);

    return {
      date,
      scripture: {
        passage: safeString(scripture.passage, 'Psalm 23'),
        reflection: safeString(scripture.reflection, 'Take one quiet minute to reflect on God as your shepherd.'),
      },
      movement: {
        type: m.type,
        title: m.title,
        description: m.description,
        rest: m.rest,
      },
      reflection: {
        question: safeString(reflection.question, 'Where did you notice God helping you today?'),
      },
    };
  });
}

/** Race plans can be large JSON; Edge + OpenRouter need time to stream a full completion. */
const EDGE_INVOKE_TIMEOUT_MS = 120_000;
const OPENROUTER_TIMEOUT_MS = 120_000;

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return await Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`timeout after ${ms}ms`)), ms)),
  ]);
}

async function fetchRoutineJsonFromLlmOnce(prompt: string): Promise<string | null> {
  /** Use Edge whenever Supabase is configured — anon JWT works for guests (no login required). */
  if (SUPABASE_IS_CONFIGURED) {
    try {
      const { data, error } = await withTimeout(
        supabase.functions.invoke<{ content?: string; error?: string }>('generate-routine', { body: { prompt } }),
        EDGE_INVOKE_TIMEOUT_MS
      );
      if (!error && data?.content && !data.error) {
        return data.content;
      }
      const payload =
        data && typeof data === 'object' ? JSON.stringify(data).slice(0, 800) : String(data ?? '');
      if (error) {
        console.warn('generate-routine edge invoke', error.message, payload || '(empty body)');
      } else if (data && typeof data === 'object' && 'error' in data && data.error) {
        console.warn('generate-routine edge body', String((data as { error?: unknown }).error), payload);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn('generate-routine edge invoke', msg);
    }
  }

  const apiKey = EXPO_PUBLIC_OPENROUTER_API_KEY?.trim();
  if (!apiKey || apiKey === 'your_openrouter_api_key') {
    return null;
  }

  const controller = new AbortController();
  const abortTimer = setTimeout(() => controller.abort(), OPENROUTER_TIMEOUT_MS);

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://soulpace.app',
        'X-Title': 'Soul Pace',
      },
      body: JSON.stringify({
        model: OPENROUTER_MODEL,
        temperature: OPENROUTER_TEMPERATURE,
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: 'json_object' },
        max_tokens: 16384,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const err = await res.text();
      console.warn('OpenRouter error', res.status, err);
      return null;
    }

    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return json.choices?.[0]?.message?.content ?? null;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.warn('OpenRouter fetch error', msg);
    return null;
  } finally {
    clearTimeout(abortTimer);
  }
}

const LLM_FETCH_RETRIES = 3;

async function fetchRoutineJsonFromLlm(prompt: string): Promise<string | null> {
  for (let attempt = 1; attempt <= LLM_FETCH_RETRIES; attempt++) {
    const out = await fetchRoutineJsonFromLlmOnce(prompt);
    if (out) return out;
    if (attempt < LLM_FETCH_RETRIES) {
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
  return null;
}

/**
 * OpenRouter `json_object` usually returns raw JSON; some models still wrap in markdown fences.
 */
function parseRoutineJsonFromLlmContent(content: string): unknown | null {
  const trimmed = content.trim();
  const attempts: (() => unknown)[] = [
    () => JSON.parse(trimmed),
    () => {
      const m = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (!m?.[1]) throw new Error('no_fence');
      return JSON.parse(m[1].trim());
    },
    () => {
      const start = trimmed.indexOf('{');
      const end = trimmed.lastIndexOf('}');
      if (start < 0 || end <= start) throw new Error('no_braces');
      return JSON.parse(trimmed.slice(start, end + 1));
    },
  ];
  for (const fn of attempts) {
    try {
      const v = fn();
      if (v && typeof v === 'object') return v;
    } catch {
      /* try next */
    }
  }
  return null;
}

/** Models sometimes nest `days` under `routine` / `data` despite instructions — accept common shapes. */
function extractDaysArrayFromLlmRoot(parsed: unknown): unknown[] | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const o = parsed as Record<string, unknown>;
  const tryPaths: (() => unknown)[] = [
    () => o.days,
    () => {
      const r = o.routine;
      return r && typeof r === 'object' ? (r as Record<string, unknown>).days : undefined;
    },
    () => {
      const d = o.data;
      return d && typeof d === 'object' ? (d as Record<string, unknown>).days : undefined;
    },
    () => {
      const r = o.result;
      return r && typeof r === 'object' ? (r as Record<string, unknown>).days : undefined;
    },
    () => {
      const p = o.plan;
      return p && typeof p === 'object' ? (p as Record<string, unknown>).days : undefined;
    },
  ];
  for (const get of tryPaths) {
    const v = get();
    if (Array.isArray(v) && v.length > 0) return v;
  }
  return null;
}

async function generateRoutineContentFromLlm(
  preferences: Record<string, unknown>,
  planDates: string[],
  planMode: PlanMode,
  engagementHint: string
): Promise<RoutineContent | null> {
  if (planDates.length === 0) return null;

  if (planDates.length <= LLM_SEGMENT_MAX_DAYS) {
    const prompt = buildPrompt(preferences, engagementHint, planDates, planMode);
    const content = await fetchRoutineJsonFromLlm(prompt);
    if (!content) return null;
    const parsedRoot = parseRoutineJsonFromLlmContent(content);
    const daysArr = extractDaysArrayFromLlmRoot(parsedRoot);
    if (!daysArr) {
      console.warn('LLM response missing valid days[]; snippet:', content.slice(0, 380));
      return null;
    }
    return {
      weekStart: planDates[0],
      days: normalizeDays(daysArr, planDates),
    };
  }

  const chunks: string[][] = [];
  for (let i = 0; i < planDates.length; i += LLM_SEGMENT_MAX_DAYS) {
    chunks.push(planDates.slice(i, i + LLM_SEGMENT_MAX_DAYS));
  }

  const mergedDays: unknown[] = [];
  let continuation = '';

  for (let i = 0; i < chunks.length; i++) {
    const chunkDates = chunks[i]!;
    const prompt = buildPrompt(preferences, engagementHint, chunkDates, planMode, {
      segmentIndex: i,
      segmentCount: chunks.length,
      fullPlanFirst: planDates[0]!,
      fullPlanLast: planDates[planDates.length - 1]!,
      fullPlanDayCount: planDates.length,
      continuationFromPrev: continuation || undefined,
    });
    const content = await fetchRoutineJsonFromLlm(prompt);
    if (!content) {
      console.warn(`LLM plan segment ${i + 1}/${chunks.length}: no response`);
      return null;
    }
    const parsedRoot = parseRoutineJsonFromLlmContent(content);
    const daysArr = extractDaysArrayFromLlmRoot(parsedRoot);
    if (!daysArr) {
      console.warn(
        `LLM plan segment ${i + 1}/${chunks.length}: invalid days[]; snippet:`,
        content.slice(0, 380)
      );
      return null;
    }
    mergedDays.push(...daysArr);
    continuation = summarizeLastThreeDays(daysArr);
  }

  return {
    weekStart: planDates[0],
    days: normalizeDays(mergedDays, planDates),
  };
}

export async function generateRoutine(
  userId: string,
  /** Pass latest onboarding snapshot so the first plan after signup does not rely on a second profiles fetch. */
  preferencesOverride?: Record<string, unknown>
): Promise<Routine | null> {
  try {
    const preferences = preferencesOverride ?? (await fetchPreferencesForRoutine(userId));
    const progressHint = await engagementHintForPrompt(userId);
    const { dates: planDates, mode: planMode } = getPlanDateRange(preferences);

    const routineContent = await generateRoutineContentFromLlm(preferences, planDates, planMode, progressHint);
    if (!routineContent) {
      console.warn('LLM unavailable; using fallback routine');
      return upsertFallbackRoutine(userId, preferences, resolveArchetype(preferences));
    }

    return insertRoutineOrLocal(userId, routineContent, preferences, 'ai');
  } catch (e) {
    console.warn('generateRoutine failed', e);
    const prefs = (preferencesOverride ?? {}) as Record<string, unknown>;
    return upsertFallbackRoutine(userId, prefs, resolveArchetype(prefs));
  }
}

type FallbackMovement = { movementTitle: string; movementDesc: string };

/** Rotates so offline fallback plans are not identical on every training day (still not coach-AI quality). */
const STRENGTH_FALLBACK_ROTATIONS: Record<RoutineArchetype, FallbackMovement[]> = {
  beginner: [
    {
      movementTitle: '10 min starter movement',
      movementDesc: 'Brisk walk + light bodyweight circuit (squats, wall push-ups, plank).',
    },
    {
      movementTitle: '8 min mobility + core',
      movementDesc: 'Hip circles, cat-cow, dead bug, side plank — easy breathing throughout.',
    },
    {
      movementTitle: '12 min full-body basics',
      movementDesc: 'Two rounds: squats, incline push-ups, reverse lunges, glute bridge.',
    },
    {
      movementTitle: '10 min walk + gentle strength',
      movementDesc: 'Easy walk warm-up, then slow bodyweight squats and wall sits.',
    },
  ],
  busy: [
    {
      movementTitle: '12 min express workout',
      movementDesc: '3 quick rounds: squats, push-ups, lunges, and breathing reset.',
    },
    {
      movementTitle: '10 min EMOM strength',
      movementDesc: 'Each minute: 8 squats min 1, 6 push-ups min 2, alternate 6 rounds.',
    },
    {
      movementTitle: '15 min circuit',
      movementDesc: 'Rotate 40s work / 20s move: jump-free cardio (march, shadow boxing) + planks.',
    },
    {
      movementTitle: '12 min upper + core',
      movementDesc: 'Push-up variations, rows with backpack if available, dead bug, plank.',
    },
  ],
  intermediate: [
    {
      movementTitle: '20 min strength flow',
      movementDesc: 'Bodyweight strength circuit with progressive intensity.',
    },
    {
      movementTitle: '25 min push/pull/legs lite',
      movementDesc: 'Superset push-ups and rows; finish with single-leg work and carries if space.',
    },
    {
      movementTitle: '20 min tempo strength',
      movementDesc: 'Controlled reps, full ROM; add a short finisher of walking lunges.',
    },
    {
      movementTitle: '22 min full-body complex',
      movementDesc: '5 movements, 5 rounds, easy pace — form over speed.',
    },
  ],
};

const RUNNING_FALLBACK_ROTATIONS: Record<RoutineArchetype, FallbackMovement[]> = {
  beginner: [
    {
      movementTitle: 'Easy 20–30 min walk/run',
      movementDesc: 'Keep effort conversational; walk whenever you need to.',
    },
    {
      movementTitle: 'Easy 25 min + 4 strides',
      movementDesc: 'Steady easy, then 4 × 15–20s relaxed pickups with full recovery jogs.',
    },
    {
      movementTitle: '30 min long easy',
      movementDesc: 'Slowest comfortable pace; focus on relaxed breathing and posture.',
    },
    {
      movementTitle: '20 min easy + hills optional',
      movementDesc: 'Flat easy jog or gentle hills at easy effort — no hard breathing.',
    },
  ],
  busy: [
    {
      movementTitle: 'Easy 25 min',
      movementDesc: 'Short aerobic day — consistency over pace.',
    },
    {
      movementTitle: 'Easy 22 min + strides',
      movementDesc: 'Mostly easy; finish with 3–4 relaxed 15s strides.',
    },
    {
      movementTitle: '28 min steady aerobic',
      movementDesc: 'Single block at easy-moderate RPE 4; no intervals.',
    },
    {
      movementTitle: '25 min recovery jog',
      movementDesc: 'Extra slow; treat as active recovery between harder weeks.',
    },
  ],
  intermediate: [
    {
      movementTitle: 'Easy 40 min + light strides',
      movementDesc: 'Comfortable aerobic; finish with a few relaxed 20-second pickups.',
    },
    {
      movementTitle: 'Long easy 55–65 min',
      movementDesc: 'True aerobic long run — conversational, fuel/hydrate as you would for race day.',
    },
    {
      movementTitle: 'Tempo 15 min + easy bookends',
      movementDesc: '10 min easy warm-up, 15 min steady tempo, 10 min cool-down easy.',
    },
    {
      movementTitle: '6 × 3 min threshold / 2 min easy',
      movementDesc: 'Warm up 10 min easy; main set at comfortably hard; cool down 8 min.',
    },
    {
      movementTitle: 'Hill repeats — 8 × 60–90s',
      movementDesc: 'Find a moderate hill; jog down recovery; keep hills strong but not all-out.',
    },
    {
      movementTitle: 'Easy 45 min aerobic',
      movementDesc: 'Flat easy miles; no strides — pure volume for aerobic base.',
    },
  ],
};

function buildFallbackRoutineContent(
  preferences: Record<string, unknown>,
  archetype: RoutineArchetype
): RoutineContent {
  const lifting = resolveFitnessGoal(preferences) === 'lifting';
  const rotations = lifting ? STRENGTH_FALLBACK_ROTATIONS[archetype] : RUNNING_FALLBACK_ROTATIONS[archetype];
  const { dates } = getPlanDateRange(preferences);

  let workoutIndex = 0;
  const days = dates.map((date, i) => {
    const isWorkoutDay = i % 2 === 0;
    if (!isWorkoutDay) {
      return {
        date,
        scripture: {
          passage: i % 2 === 0 ? 'Psalm 23' : 'Matthew 6:33',
          reflection: 'The Lord is faithful; stay rooted in Him today.',
        },
        movement: { type: 'rest', title: 'Recovery and gratitude walk', rest: true },
        reflection: { question: 'Where did you see God today?' },
      };
    }
    const pick = rotations[workoutIndex % rotations.length]!;
    workoutIndex += 1;
    return {
      date,
      scripture: { passage: i % 2 === 0 ? 'Psalm 23' : 'Matthew 6:33', reflection: 'The Lord is faithful; stay rooted in Him today.' },
      movement: {
        type: lifting ? 'strength' : 'cardio',
        title: pick.movementTitle,
        description: pick.movementDesc,
        rest: false,
      },
      reflection: { question: 'Where did you see God today?' },
    };
  });

  return { weekStart: days[0]?.date, days };
}

async function upsertFallbackRoutine(
  userId: string,
  preferences: Record<string, unknown>,
  archetype: RoutineArchetype
): Promise<Routine | null> {
  const routineContent = buildFallbackRoutineContent(preferences, archetype);
  return insertRoutineOrLocal(userId, routineContent, preferences, 'fallback');
}
