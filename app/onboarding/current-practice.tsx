import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useOnboarding } from '../../src/contexts/OnboardingContext';
import { useOnboardingTransition } from '../../src/contexts/OnboardingTransitionContext';
import { OnboardingStepLayout } from '../../src/components/onboarding/OnboardingStepLayout';
import { OnboardingChips } from '../../src/components/onboarding/OnboardingChips';
import { OnboardingFooter } from '../../src/components/onboarding/OnboardingFooter';

const OPTIONS = [
  { value: 'rarely', label: 'Rarely' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'daily', label: 'Daily' },
  { value: 'multiple', label: 'Multiple times a day' },
];

export default function CurrentPracticeScreen() {
  const { onboardingData, updateOnboardingData } = useOnboarding();
  const { transitionPush } = useOnboardingTransition();
  const [value, setValue] = useState<string | null>(onboardingData.currentPractice ?? null);

  const onNext = async () => {
    if (!value) return;
    await updateOnboardingData({ currentPractice: value });
    await transitionPush('/onboarding/workout-frequency');
  };

  const onSkip = async () => {
    await transitionPush('/onboarding/workout-frequency');
  };

  const handlePick = async (label: string) => {
    const picked = OPTIONS.find((o) => o.label === label)?.value || null;
    if (!picked) return;
    setValue(picked);
    await updateOnboardingData({ currentPractice: picked });
    setTimeout(() => {
      transitionPush('/onboarding/workout-frequency');
    }, 140);
  };

  return (
    <OnboardingStepLayout
      title="Current rhythm"
      subtitle="How often do you pray or read scripture right now?"
      icon="book-heart-outline"
    >
      <OnboardingChips
        mode="single"
        options={OPTIONS.map((o) => o.label)}
        value={value ? OPTIONS.find((o) => o.value === value)?.label ?? null : null}
        onChange={handlePick}
      />
      <OnboardingFooter primaryLabel="Next" onPrimary={onNext} primaryDisabled={!value} onSkip={onSkip} />
    </OnboardingStepLayout>
  );
}

const styles = StyleSheet.create({
  container: {},
});
