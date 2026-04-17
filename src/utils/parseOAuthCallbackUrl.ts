/** Parse Supabase OAuth redirect URLs (PKCE query or implicit hash). */
export function parseOAuthCallbackUrl(url: string): {
  code?: string;
  access_token?: string;
  refresh_token?: string;
  error?: string;
  error_description?: string;
} {
  try {
    const parsed = new URL(url);
    const code = parsed.searchParams.get('code') ?? undefined;
    const err = parsed.searchParams.get('error') ?? undefined;
    const errDesc = parsed.searchParams.get('error_description') ?? undefined;
    if (parsed.hash) {
      const hash = parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash;
      const params = new URLSearchParams(hash);
      return {
        code,
        access_token: params.get('access_token') ?? undefined,
        refresh_token: params.get('refresh_token') ?? undefined,
        error: err ?? params.get('error') ?? undefined,
        error_description: errDesc ?? params.get('error_description') ?? undefined,
      };
    }
    return { code, error: err, error_description: errDesc };
  } catch {
    return {};
  }
}
