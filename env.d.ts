declare module '@env' {
  export const EXPO_PUBLIC_SUPABASE_URL: string;
  export const EXPO_PUBLIC_SUPABASE_ANON_KEY: string;
  /** Dev/local fallback when Edge Function is not used — prefer server-side OPENROUTER_API_KEY on Supabase. */
  export const EXPO_PUBLIC_OPENROUTER_API_KEY: string;
  /** OpenRouter model id (https://openrouter.ai/models). Stronger models = better coaching quality; costs more. */
  export const EXPO_PUBLIC_OPENROUTER_MODEL: string | undefined;
  /** Single login email for master-only Community tab. Omit or leave empty to disable. */
  export const EXPO_PUBLIC_MASTER_EMAIL: string | undefined;
}

declare module '*.png';
declare module '*.jpg';
declare module '*.jpeg';
declare module '*.mp4';
declare module '*.mp3';
declare module '*.json';
