import { EXPO_PUBLIC_SUPABASE_ANON_KEY, EXPO_PUBLIC_SUPABASE_URL } from '@env';
import { supabase, SUPABASE_IS_CONFIGURED } from './supabase/client';

function pickEnv(key: string, babelVal: string | undefined): string {
  const env = typeof process !== 'undefined' ? process.env : undefined;
  const fromProcess =
    env && typeof (env as Record<string, string | undefined>)[key] === 'string'
      ? String((env as Record<string, string>)[key]).trim()
      : '';
  return fromProcess || (babelVal?.trim() ?? '');
}

const supabaseUrl = pickEnv('EXPO_PUBLIC_SUPABASE_URL', EXPO_PUBLIC_SUPABASE_URL);
const anonKey = pickEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY', EXPO_PUBLIC_SUPABASE_ANON_KEY);

/**
 * Deletes the signed-in user via Edge Function (service role), after removing storage objects.
 * Requires `delete-account` function deployed with secrets: SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY.
 */
export async function deleteAccountViaEdgeFunction(accessToken: string): Promise<{ error: Error | null }> {
  if (!SUPABASE_IS_CONFIGURED || !supabaseUrl || !anonKey) {
    return { error: new Error('Supabase is not configured.') };
  }

  const url = `${supabaseUrl.replace(/\/$/, '')}/functions/v1/delete-account`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: anonKey,
      'Content-Type': 'application/json',
    },
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const j = (await res.json()) as { error?: string };
      if (j.error) msg = j.error;
    } catch {
      /* ignore */
    }
    return { error: new Error(msg) };
  }

  return { error: null };
}

export async function deleteAccountForCurrentSession(): Promise<{ error: Error | null }> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    return { error: new Error('Not signed in.') };
  }
  const { error } = await deleteAccountViaEdgeFunction(session.access_token);
  if (error) return { error };
  await supabase.auth.signOut();
  return { error: null };
}
