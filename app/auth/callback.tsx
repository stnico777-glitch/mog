import { useEffect, useRef } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { supabase, SUPABASE_IS_CONFIGURED } from '../../src/services/supabase/client';
import { parseOAuthCallbackUrl } from '../../src/utils/parseOAuthCallbackUrl';
import { theme } from '../../src/theme';

/**
 * Handles cold-start OAuth redirects (e.g. soulpace://auth/callback?code=...).
 * Interactive Google sign-in uses `WebBrowser.openAuthSessionAsync` in AuthContext (custom-scheme redirect).
 * This screen handles cold-start / external deep links to the same URL.
 */
export default function AuthCallbackScreen() {
  const router = useRouter();
  const urlFromHook = Linking.useURL();
  const ran = useRef(false);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (!ran.current) {
        ran.current = true;
        router.replace('/register');
      }
    }, 6000);
    return () => clearTimeout(timeout);
  }, [router]);

  useEffect(() => {
    if (ran.current) return;

    (async () => {
      const link = urlFromHook ?? (await Linking.getInitialURL());
      if (!link) return;

      ran.current = true;

      if (!SUPABASE_IS_CONFIGURED) {
        WebBrowser.dismissBrowser();
        router.replace('/register');
        return;
      }

      const parsed = parseOAuthCallbackUrl(link);
      if (parsed.error) {
        WebBrowser.dismissBrowser();
        router.replace('/register');
        return;
      }

      try {
        if (parsed.code) {
          const { error } = await supabase.auth.exchangeCodeForSession(parsed.code);
          if (error) {
            WebBrowser.dismissBrowser();
            router.replace('/register');
            return;
          }
        } else if (parsed.access_token && parsed.refresh_token) {
          const { error } = await supabase.auth.setSession({
            access_token: parsed.access_token,
            refresh_token: parsed.refresh_token,
          });
          if (error) {
            WebBrowser.dismissBrowser();
            router.replace('/register');
            return;
          }
        } else {
          WebBrowser.dismissBrowser();
          router.replace('/register');
          return;
        }
        WebBrowser.dismissBrowser();
        router.replace('/onboarding/faith-pain-points');
      } catch {
        WebBrowser.dismissBrowser();
        router.replace('/register');
      }
    })();
  }, [urlFromHook, router]);

  return (
    <View style={styles.root}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
  },
});
