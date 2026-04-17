import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

type TransitionAction = () => void | Promise<void>;

type OnboardingTransitionContextType = {
  transitionPush: (href: string) => Promise<void>;
  transitionReplace: (href: string) => Promise<void>;
  transitionBack: () => Promise<void>;
  contentOpacity: Animated.Value;
};

const OnboardingTransitionContext = createContext<OnboardingTransitionContextType | undefined>(undefined);

const FADE_OUT_MS = 220;
const FADE_IN_MS = 260;

export function OnboardingTransitionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const contentOpacity = useRef(new Animated.Value(1)).current;
  const [blockingTouches, setBlockingTouches] = useState(false);
  const inFlight = useRef(false);

  const runTransition = useCallback(
    async (action: TransitionAction) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setBlockingTouches(true);

      try {
        await new Promise<void>((resolve) => {
          Animated.timing(contentOpacity, {
            toValue: 0,
            duration: FADE_OUT_MS,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }).start(() => resolve());
        });

        await action();

        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            Animated.timing(contentOpacity, {
              toValue: 1,
              duration: FADE_IN_MS,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }).start(() => resolve());
          });
        });
      } catch (e) {
        console.warn('Onboarding transition failed', e);
        contentOpacity.setValue(1);
      } finally {
        setBlockingTouches(false);
        inFlight.current = false;
      }
    },
    [contentOpacity]
  );

  const value = useMemo<OnboardingTransitionContextType>(
    () => ({
      transitionPush: (href) => runTransition(() => router.push(href)),
      transitionReplace: (href) => runTransition(() => router.replace(href)),
      transitionBack: () => runTransition(() => router.back()),
      contentOpacity,
    }),
    [runTransition, router, contentOpacity]
  );

  return (
    <OnboardingTransitionContext.Provider value={value}>
      {children}
      <View pointerEvents={blockingTouches ? 'auto' : 'none'} style={styles.touchBlocker} />
    </OnboardingTransitionContext.Provider>
  );
}

export function useOnboardingTransition() {
  const ctx = useContext(OnboardingTransitionContext);
  if (ctx === undefined) {
    throw new Error('useOnboardingTransition must be used within OnboardingTransitionProvider');
  }
  return ctx;
}

const styles = StyleSheet.create({
  touchBlocker: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 50,
  },
});
