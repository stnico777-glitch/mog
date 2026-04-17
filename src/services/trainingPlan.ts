/**
 * Training plan API (Runzo-style: central “plan” module for screens).
 * Generation is implemented in `routineService` using OpenRouter
 * (Supabase Edge `generate-routine` when configured — works for guests too; then client OpenRouter if `EXPO_PUBLIC_OPENROUTER_API_KEY` is set).
 */
import type { RoutineContent } from '../types/routine';

export function isFallbackPlan(content: RoutineContent | null | undefined): boolean {
  return content?.planSource === 'fallback';
}
import { ensureRollingWeekDays, generateRoutine, getActiveRoutine } from './routineService';

export { ensureRollingWeekDays, getWeekMondayToSunday } from './routineService';
export { generateRoutine } from './routineService';

/** Load the current week’s plan, generating one if none exists (same flow as Runzo `getUserTrainingPlan`). */
export async function getUserTrainingPlan(userId: string): Promise<RoutineContent | null> {
  let r = await getActiveRoutine(userId);
  if (!r) r = await generateRoutine(userId);
  const raw = r?.content ? (r.content as RoutineContent) : null;
  return raw ? ensureRollingWeekDays(raw) : null;
}

/** Alias for `generateRoutine` — weekly plan via OpenRouter (see module doc). */
export const generate = generateRoutine;

/** Generate a new plan and return the normalized current week (e.g. pull-to-refresh). */
export async function regenerateTrainingPlan(
  userId: string,
  preferencesOverride?: Record<string, unknown>
): Promise<RoutineContent | null> {
  const r = await generateRoutine(userId, preferencesOverride);
  const raw = r?.content ? (r.content as RoutineContent) : null;
  return raw ? ensureRollingWeekDays(raw) : null;
}
