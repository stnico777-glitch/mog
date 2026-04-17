import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useOnboarding } from '../../src/contexts/OnboardingContext';
import { OnboardingStepLayout } from '../../src/components/onboarding/OnboardingStepLayout';
import { ActivityIndicator } from 'react-native-paper';

export default function PaymentSuccessScreen() {
  const router = useRouter();
  const { completeOnboarding } = useOnboarding();

  useEffect(() => {
    (async () => {
      await completeOnboarding();
      router.replace('/(tabs)/');
    })();
  }, []);

  return (
    <OnboardingStepLayout title="Thank you" subtitle="You're all set. Your routine awaits." icon="check-circle-outline">
      <ActivityIndicator style={styles.loader} color="#FFFFFF" />
    </OnboardingStepLayout>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: 'auto', marginBottom: 8 },
});
