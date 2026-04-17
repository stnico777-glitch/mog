import { usePathname } from 'expo-router';
import { View, StyleSheet } from 'react-native';
import { getProgressFraction } from '../../onboarding/steps';
import { useOnboarding } from '../../contexts/OnboardingContext';

export function OnboardingProgressBar() {
  const pathname = usePathname();
  const { onboardingData } = useOnboarding();
  const segment = pathname.split('/').filter(Boolean).pop() ?? '';
  /** Glaze problem is a narrative beat off the linear meter — hide the bar entirely. */
  if (segment === 'glaze-problem') return null;

  const progress = getProgressFraction(pathname, { runningTarget: onboardingData.runningTarget });

  return (
    <View style={styles.wrapper}>
      <View style={[styles.bar, { width: `${progress * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    height: 6,
    width: '100%',
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: 'rgba(89, 109, 147, 0.35)',
  },
  bar: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#78ABCF',
  },
});
