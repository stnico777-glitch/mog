import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useOnboarding } from '../../src/contexts/OnboardingContext';
import { useOnboardingTransition } from '../../src/contexts/OnboardingTransitionContext';
import { OnboardingStepLayout } from '../../src/components/onboarding/OnboardingStepLayout';
import { OnboardingChips } from '../../src/components/onboarding/OnboardingChips';
import { OnboardingFooter } from '../../src/components/onboarding/OnboardingFooter';

const DAYS = [1, 2, 3, 4, 5, 6].map((n) => `${n}`);

export default function WorkoutFrequencyScreen() {
  const { onboardingData, updateOnboardingData } = useOnboarding();
  const { transitionPush } = useOnboardingTransition();
  const [value, setValue] = useState<string | null>(
    onboardingData.workoutFrequency != null ? String(onboardingData.workoutFrequency) : null
  );

  const onNext = async () => {
    if (!value) return;
    await updateOnboardingData({ workoutFrequency: parseInt(value, 10) });
    await transitionPush('/onboarding/available-days');
  };

  const onSkip = async () => {
    await transitionPush('/onboarding/available-days');
  };

  const handlePick = async (label: string) => {
    setValue(label);
    await updateOnboardingData({ workoutFrequency: parseInt(label, 10) });
    setTimeout(() => {
      transitionPush('/onboarding/available-days');
    }, 140);
  };

  return (
    <OnboardingStepLayout
      title="Weekly consistency"
      subtitle="How many days per week can you run or cross-train (honest number)?"
      icon="calendar-week"
    >
      <OnboardingChips mode="single" options={DAYS} value={value} onChange={handlePick} />
      <OnboardingFooter primaryLabel="Next" onPrimary={onNext} primaryDisabled={!value} onSkip={onSkip} />
    </OnboardingStepLayout>
  );
}

const styles = StyleSheet.create({
  container: {},
});
