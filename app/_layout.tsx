import { useEffect } from 'react';
import * as WebBrowser from 'expo-web-browser';
import { Stack, useRouter, useSegments, usePathname } from 'expo-router';
import { PaperProvider } from 'react-native-paper';
import { AuthProvider, useAuth } from '../src/contexts/AuthContext';
import { OnboardingProvider, useOnboarding } from '../src/contexts/OnboardingContext';
import { GuidedAudioBarProvider } from '../src/contexts/GuidedAudioBarContext';
import { TabVisibilityProvider } from '../src/contexts/TabVisibilityContext';
import { theme } from '../src/theme';

/** Routes under app/(tabs). Expo Router often omits the "(tabs)" segment, so segment0 may be "schedule" etc. */
const TAB_ROUTE_NAMES = new Set(['schedule', 'runs', 'audio', 'community', 'screen-time', 'index']);

/** Opened from the Screen Time shield (`soulpace://focus-snooze`). */
const STANDALONE_DEEP_LINK_SEGMENTS = new Set(['focus-snooze', 'daily-start', 'training-plan']);

/** Logged-out users can open these routes (e.g. from login legal links) without being sent to `/login`. */
const UNAUTHENTICATED_ALLOWED_SEGMENTS = new Set(['terms-of-service', 'privacy-policy']);

/**
 * Expo Router often omits the `(auth)` group from `useSegments()`, so `/register` yields segment0 `register`
 * not `(auth)`. Treat these as auth stack routes so AuthGuard does not redirect to `/login`.
 */
const AUTH_STACK_LEAF_SEGMENTS = new Set(['login', 'register', 'forgot-password']);

/** Pathname is reliable during transitions; `useSegments()` can lag behind after `router.push`. */
function pathnameMatchesAuthStack(p: string): boolean {
  return p === '/login' || p === '/register' || p === '/forgot-password';
}

function isMainTabsRoute(segment0: string, pathname: string): boolean {
  if (segment0 === '(tabs)') return true;
  if (TAB_ROUTE_NAMES.has(segment0)) return true;
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] === '(tabs)' && parts.length >= 2 && TAB_ROUTE_NAMES.has(parts[1])) return true;
  if (parts[0] && TAB_ROUTE_NAMES.has(parts[0])) return true;
  return false;
}

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { session, loading, isGuest } = useAuth();
  const { isOnboardingComplete, isLoading: onboardingLoading } = useOnboarding();
  const router = useRouter();
  const segments = useSegments() as string[];
  const pathname = usePathname();

  const segment0 = segments[0] ?? pathname.split('/').filter(Boolean)[0] ?? '';
  const inOnboardingPath = pathname === '/onboarding' || pathname.startsWith('/onboarding/');
  const inOnboarding = segment0 === 'onboarding';
  const inAuth =
    segment0 === '(auth)' ||
    AUTH_STACK_LEAF_SEGMENTS.has(segment0) ||
    segments.includes('(auth)') ||
    pathnameMatchesAuthStack(pathname);
  const segment1 = segments[1] ?? pathname.split('/').filter(Boolean)[1] ?? '';
  /** OAuth return via `soulpace://auth/callback` — must finish code exchange before AuthGuard sends user away. */
  const isOAuthCallbackPath =
    pathname.includes('/auth/callback') || (segment0 === 'auth' && segment1 === 'callback');
  /** Guests may use login/register to upgrade to a full account — must not redirect away from `(auth)`. */
  const guestAllowedRoutes = new Set([
    '(auth)',
    'login',
    'register',
    'forgot-password',
    '(tabs)',
    'onboarding',
    'settings',
    'subscription-management',
    'terms-of-service',
    'activity-history',
  ]);
  const guestRouteOk =
    guestAllowedRoutes.has(segment0) ||
    pathnameMatchesAuthStack(pathname) ||
    isMainTabsRoute(segment0, pathname) ||
    STANDALONE_DEEP_LINK_SEGMENTS.has(segment0);

  useEffect(() => {
    if (loading) return;
    if (session && onboardingLoading) return;

    if (isGuest) {
      if (!guestRouteOk) {
        router.replace('/onboarding/faith-pain-points');
        return;
      }
      return;
    }

    if (!session) {
      if (inAuth) return;
      if (isOAuthCallbackPath) return;
      if (
        UNAUTHENTICATED_ALLOWED_SEGMENTS.has(segment0) ||
        pathname === '/privacy-policy' ||
        pathname === '/terms-of-service'
      ) {
        return;
      }
      if (STANDALONE_DEEP_LINK_SEGMENTS.has(segment0)) return;
      /** Only pathname — stale segments can still say welcome1 after navigating to `/register`. */
      const onWelcome1 = pathname === '/onboarding/welcome1';
      if (onWelcome1) return;
      if (isMainTabsRoute(segment0, pathname)) {
        router.replace('/onboarding/welcome1');
        return;
      }
      if (inOnboarding) {
        router.replace('/onboarding/welcome1');
        return;
      }
      router.replace('/onboarding/welcome1');
      return;
    }

    if (!isOnboardingComplete) {
      if (pathnameMatchesAuthStack(pathname)) return;
      if (inOnboardingPath) return;
      if (isMainTabsRoute(segment0, pathname)) return;
      if (STANDALONE_DEEP_LINK_SEGMENTS.has(segment0)) return;
      if (!inOnboardingPath) {
        router.replace('/onboarding/faith-pain-points');
      }
      return;
    }

    if (inOnboardingPath) {
      router.replace('/(tabs)/');
    }
  }, [
    session,
    isGuest,
    isOnboardingComplete,
    loading,
    onboardingLoading,
    inOnboarding,
    inOnboardingPath,
    segments,
    pathname,
    segment0,
    segment1,
    inAuth,
    isOAuthCallbackPath,
    router,
  ]);

  return <>{children}</>;
}

export default function RootLayout() {
  useEffect(() => {
    WebBrowser.maybeCompleteAuthSession();
  }, []);

  return (
    <PaperProvider theme={theme}>
      <AuthProvider>
        <OnboardingProvider>
          <AuthGuard>
            <GuidedAudioBarProvider>
              <TabVisibilityProvider>
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen
                    name="focus-snooze"
                    options={{
                      presentation: 'modal',
                      animation: 'slide_from_bottom',
                    }}
                  />
                  <Stack.Screen
                    name="training-plan"
                    options={{
                      presentation: 'modal',
                      animation: 'slide_from_bottom',
                    }}
                  />
                </Stack>
              </TabVisibilityProvider>
            </GuidedAudioBarProvider>
          </AuthGuard>
        </OnboardingProvider>
      </AuthProvider>
    </PaperProvider>
  );
}

