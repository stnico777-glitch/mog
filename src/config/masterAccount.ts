import { EXPO_PUBLIC_MASTER_EMAIL } from '@env';

function normalize(email: string) {
  return email.trim().toLowerCase();
}

/**
 * True when `EXPO_PUBLIC_MASTER_EMAIL` is set and matches the user's email (case-insensitive).
 * Used for dev / test account affordances when `EXPO_PUBLIC_MASTER_EMAIL` matches.
 */
export function isMasterEmail(email: string | undefined | null): boolean {
  const raw = String(EXPO_PUBLIC_MASTER_EMAIL ?? '').trim();
  if (!raw) return false;
  if (!email) return false;
  return normalize(email) === normalize(raw);
}
