/**
 * Supabase Auth PKCE uses `crypto.subtle.digest('SHA-256', ...)`.
 * React Native / Hermes does not ship Web Crypto (`crypto.subtle`), so @supabase/auth-js
 * falls back to plain PKCE and logs a warning. We only polyfill SHA-256 digest via expo-crypto.
 */
import * as ExpoCrypto from 'expo-crypto';

function install() {
  const w = globalThis as typeof globalThis & { crypto?: Crypto };
  if (typeof w.crypto === 'undefined') {
    w.crypto = {} as Crypto;
  }
  const subtle = w.crypto.subtle;
  if (subtle && typeof subtle.digest === 'function') {
    return;
  }

  const next: SubtleCrypto = {
    ...subtle,
    digest: async (algorithm, data) => {
      const name =
        typeof algorithm === 'string'
          ? algorithm
          : algorithm != null && typeof algorithm === 'object' && 'name' in algorithm
            ? String((algorithm as { name: string }).name)
            : '';
      if (name !== 'SHA-256') {
        throw new Error(`webCryptoPolyfill: unsupported digest algorithm ${name}`);
      }
      const bytes =
        data instanceof ArrayBuffer
          ? new Uint8Array(data)
          : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      return ExpoCrypto.digest(ExpoCrypto.CryptoDigestAlgorithm.SHA256, bytes);
    },
  } as SubtleCrypto;

  Object.defineProperty(w.crypto, 'subtle', {
    value: next,
    configurable: true,
    enumerable: true,
    writable: true,
  });
}

install();
