import 'react-native-get-random-values';
import './webCryptoPolyfill';
import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import { EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY } from '@env';
import { supabaseStorage } from '../safeAsyncStorage';

/** Expo Metro injects `EXPO_PUBLIC_*` from `.env`; `@env` is a Babel fallback — use both so the simulator stays wired. */
function pickEnv(key: string, babelVal: string | undefined): string {
  const env = typeof process !== 'undefined' ? process.env : undefined;
  const fromProcess = env && typeof (env as Record<string, string | undefined>)[key] === 'string'
    ? String((env as Record<string, string>)[key]).trim()
    : '';
  return fromProcess || (babelVal?.trim() ?? '');
}

const supabaseUrl = pickEnv('EXPO_PUBLIC_SUPABASE_URL', EXPO_PUBLIC_SUPABASE_URL);
const supabaseAnonKey = pickEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY', EXPO_PUBLIC_SUPABASE_ANON_KEY);

const hasValidUrl = typeof supabaseUrl === 'string' && /^https?:\/\/\S+$/i.test(supabaseUrl);
const hasValidAnonKey = Boolean(supabaseAnonKey && supabaseAnonKey !== 'your_supabase_anon_key');
const hasPlaceholderUrl = supabaseUrl === 'your_supabase_url';
const isConfigured = hasValidUrl && hasValidAnonKey && !hasPlaceholderUrl;
export const SUPABASE_IS_CONFIGURED = isConfigured;

if (!isConfigured) {
  console.warn(
    'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env'
  );
}

// Use harmless fallbacks so module import never crashes when env vars are missing.
const safeUrl = isConfigured ? supabaseUrl : 'https://placeholder.supabase.co';
const safeAnonKey = isConfigured ? supabaseAnonKey : 'placeholder-anon-key';

export const supabase = createClient(safeUrl, safeAnonKey, {
  auth: {
    storage: supabaseStorage,
    persistSession: true,
    autoRefreshToken: true,
    flowType: 'pkce',
    detectSessionInUrl: false,
  },
});
