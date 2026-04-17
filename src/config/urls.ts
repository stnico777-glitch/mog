/**
 * Public HTTPS URLs for App Store Connect (Privacy Policy, Terms, Support).
 * Override via EXPO_PUBLIC_* in `.env` for staging; defaults target production hosting.
 */
function envStr(key: string): string | undefined {
  if (typeof process === 'undefined') return undefined;
  const v = process.env[key];
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}

/** Hosted from `docs/legal` on Vercel (project: legal). Override when using a custom domain. */
const DEFAULT_PRIVACY = 'https://legal-iota-nine.vercel.app/privacy';
const DEFAULT_TERMS = 'https://legal-iota-nine.vercel.app/terms';
const DEFAULT_SUPPORT = 'https://legal-iota-nine.vercel.app/support';

export const PRIVACY_POLICY_URL = envStr('EXPO_PUBLIC_PRIVACY_POLICY_URL') ?? DEFAULT_PRIVACY;
export const TERMS_URL = envStr('EXPO_PUBLIC_TERMS_URL') ?? DEFAULT_TERMS;
/** App Store Connect “Support URL” — public page with contact options. */
export const SUPPORT_URL = envStr('EXPO_PUBLIC_SUPPORT_URL') ?? DEFAULT_SUPPORT;
export const SUPPORT_EMAIL = 'support@soulpace.app';
