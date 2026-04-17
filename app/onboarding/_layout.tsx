import { Stack, usePathname } from 'expo-router';
import { OnboardingProgressBar } from '../../src/components/onboarding/OnboardingProgressBar';
import { View, StyleSheet } from 'react-native';
import { IconButton } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import {
  getCurrentStep,
  getDefaultPreviousScreen,
  ONBOARDING_ROUTES,
  TOTAL_ONBOARDING_STEPS,
} from '../../src/onboarding/steps';
import { useAuth } from '../../src/contexts/AuthContext';
import { useOnboarding } from '../../src/contexts/OnboardingContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OnboardingTransitionProvider, useOnboardingTransition } from '../../src/contexts/OnboardingTransitionContext';
import { AnimatedMetalBackground } from '../../src/components/onboarding/AnimatedMetalBackground';
import { WelcomeVideoProvider } from '../../src/contexts/WelcomeVideoContext';

export {
  getCurrentStep,
  getDefaultPreviousScreen,
  getOnboardingStepIndex,
  getProgressFraction,
  ONBOARDING_ROUTES,
  TOTAL_ONBOARDING_STEPS,
} from '../../src/onboarding/steps';

export default function OnboardingLayout() {
  return (
    <WelcomeVideoProvider>
      <OnboardingTransitionProvider>
        <OnboardingLayoutContent />
      </OnboardingTransitionProvider>
    </WelcomeVideoProvider>
  );
}

function OnboardingLayoutContent() {
  const pathname = usePathname();
  const { user, isGuest } = useAuth();
  const { onboardingData } = useOnboarding();
  const { transitionBack, transitionReplace } = useOnboardingTransition();
  const insets = useSafeAreaInsets();
  const step = getCurrentStep(pathname, { runningTarget: onboardingData.runningTarget });
  const currentRoute = pathname.split('/').filter(Boolean).pop() ?? '';
  const isGlazeProblem = currentRoute === 'glaze-problem';
  const isActualOnboardingStep = ONBOARDING_ROUTES.includes(currentRoute as (typeof ONBOARDING_ROUTES)[number]);
  /** Glaze science/solution/paywall use full-bleed gradients + own chrome; glaze-problem matches main onboarding. */
  const isGlazeRoute = ['glaze-science', 'glaze-solution', 'glaze-paywall'].includes(currentRoute);
  const showOnboardingChrome = (!!user || isGuest) && isActualOnboardingStep && !isGlazeRoute;
  const showBack = showOnboardingChrome && step > 0;

  const handleBack = async () => {
    if (showBack) {
      await transitionBack();
      return;
    }
    await transitionReplace(getDefaultPreviousScreen(pathname, onboardingData));
  };

  return (
    <View style={[styles.container, isGlazeRoute && styles.containerGlaze]}>
      {!isGlazeRoute ? (
        <View style={styles.backgroundLayer} pointerEvents="none">
          <AnimatedMetalBackground />
          <LinearGradient
            colors={['rgba(0,0,0,0.95)', 'rgba(70,70,70,0.18)', 'rgba(0,0,0,0.95)']}
            locations={[0, 0.5, 1]}
            style={StyleSheet.absoluteFill}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
          />
          <LinearGradient
            colors={['rgba(0,0,0,0.95)', 'rgba(70,70,70,0.18)', 'rgba(0,0,0,0.95)']}
            locations={[0, 0.5, 1]}
            style={StyleSheet.absoluteFill}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
          />
        </View>
      ) : null}
      {showOnboardingChrome ? (
        <View
          style={[
            styles.header,
            {
              paddingTop: insets.top + (isGlazeProblem ? 4 : 20),
              paddingBottom: isGlazeProblem ? 0 : 10,
            },
          ]}
        >
          <IconButton
            icon="arrow-left"
            onPress={handleBack}
            iconColor="#FFFFFF"
            size={26}
            style={[styles.backButton, { top: insets.top + 4 }]}
          />
          {!isGlazeProblem ? (
            <View style={styles.progressContainer}>
              <OnboardingProgressBar />
            </View>
          ) : null}
        </View>
      ) : null}
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'none',
          contentStyle: { backgroundColor: 'transparent', flex: 1 },
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050507' },
  containerGlaze: { backgroundColor: '#000000' },
  backgroundLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingBottom: 10,
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  backButton: {
    position: 'absolute',
    left: 8,
    zIndex: 1,
    margin: 0,
  },
  progressContainer: {
    width: '100%',
    maxWidth: 240,
  },
});
