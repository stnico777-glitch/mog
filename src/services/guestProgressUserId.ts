import { safeAsyncStorage } from './safeAsyncStorage';

const KEY = 'soulpace_guest_progress_uid';

/** Stable pseudo user id so guest sessions can persist daily progress locally (Supabase may fail; local fallback still keys by this id). */
export async function getGuestProgressUserId(): Promise<string> {
  const existing = await safeAsyncStorage.getItem(KEY);
  if (existing) return existing;
  const id = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  await safeAsyncStorage.setItem(KEY, id);
  return id;
}
