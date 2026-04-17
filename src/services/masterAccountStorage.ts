import { safeAsyncStorage } from './safeAsyncStorage';

const KEY = 'soulpace_master_saved_login';

type SavedLogin = { email: string; password: string };

export async function saveMasterLogin(email: string, password: string): Promise<void> {
  await safeAsyncStorage.setItem(KEY, JSON.stringify({ email: email.trim(), password }));
}

export async function clearMasterLogin(): Promise<void> {
  await safeAsyncStorage.removeItem(KEY);
}

export async function loadMasterLogin(): Promise<SavedLogin | null> {
  try {
    const raw = await safeAsyncStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedLogin;
    if (parsed && typeof parsed.email === 'string' && typeof parsed.password === 'string') {
      return { email: parsed.email, password: parsed.password };
    }
  } catch {
    /* ignore */
  }
  return null;
}
