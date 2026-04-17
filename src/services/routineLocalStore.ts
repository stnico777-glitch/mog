import { safeAsyncStorage } from './safeAsyncStorage';
import type { Routine, RoutineContent } from '../types/routine';

const ROUTINE_PREFIX = 'soulpace_local_routine_';

export function localRoutineStorageKey(userId: string): string {
  return `${ROUTINE_PREFIX}${userId}`;
}

export async function loadLocalRoutine(userId: string): Promise<Routine | null> {
  const raw = await safeAsyncStorage.getItem(localRoutineStorageKey(userId));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Routine;
  } catch {
    return null;
  }
}

/** Persists a week plan when Supabase is unavailable or insert failed. */
export async function saveLocalRoutine(
  userId: string,
  content: RoutineContent,
  preferences: Record<string, unknown>
): Promise<Routine> {
  const existing = await loadLocalRoutine(userId);
  const now = new Date().toISOString();
  const routine: Routine = {
    id: existing?.id ?? `local-routine-${userId}`,
    user_id: userId,
    content,
    preferences,
    created_at: existing?.created_at ?? now,
    updated_at: now,
  };
  await safeAsyncStorage.setItem(localRoutineStorageKey(userId), JSON.stringify(routine));
  return routine;
}

/**
 * Dev / no-Supabase: onboarding lives in the same key `OnboardingProvider` uses
 * (`soulpace_dev_onboarding_${userId}`).
 */
export async function loadLocalOnboardingPreferences(userId: string): Promise<Record<string, unknown>> {
  const raw =
    (await safeAsyncStorage.getItem(`soulpace_dev_onboarding_${userId}`)) ??
    (await safeAsyncStorage.getItem(`mog_dev_onboarding_${userId}`));
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as { onboardingData?: Record<string, unknown> };
    return parsed.onboardingData || {};
  } catch {
    return {};
  }
}
