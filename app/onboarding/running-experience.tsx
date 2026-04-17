import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useOnboarding } from '../../src/contexts/OnboardingContext';
import { useOnboardingTransition } from '../../src/contexts/OnboardingTransitionContext';
import { OnboardingStepLayout } from '../../src/components/onboarding/OnboardingStepLayout';
import { OnboardingChips } from '../../src/components/onboarding/OnboardingChips';
import { OnboardingFooter } from '../../src/components/onboarding/OnboardingFooter';

/** Maps to `runningExperience` on profile; used for AI weekly running plans. */
const OPTIONS = [
  { value: 'beginner', label: 'New: building my first miles' },
  { value: 'returning', label: 'Returning after a break' },
  { value: 'building', label: 'Running weekly, building consistency' },
  { value: 'experienced', label: 'Comfortable: regular miles & workouts' },
] as const;

export default function RunningExperienceScreen() {
  const { onboardingData, updateOnboardingData } = useOnboarding();
  const { transitionPush } = useOnboardingTransition();
  const [value, setValue] = useState<(typeof OPTIONS)[number]['value'] | null>(
    (onboardingData.runningExperience as (typeof OPTIONS)[number]['value'] | undefined) ?? null
  );

  const persistAndNext = async (picked: (typeof OPTIONS)[number]['value']) => {
    await updateOnboardingData({
      fitnessGoal: 'running',
      runningExperience: picked,
    });
    await transitionPush('/onboarding/running-goals');
  };

  const onNext = async () => {
    if (!value) return;
    await persistAndNext(value);
  };

  const onSkip = async () => {
    await persistAndNext('building');
  };

  const handlePick = async (label: string) => {
    const picked = OPTIONS.find((o) => o.label === label)?.value || null;
    if (!picked) return;
    setValue(picked);
    await updateOnboardingData({ fitnessGoal: 'running', runningExperience: picked });
    setTimeout(() => {
      transitionPush('/onboarding/running-goals');
    }, 140);
  };

  return (
    <OnboardingStepLayout
      title="Where are you as a runner?"
      subtitle="We use this to shape your weekly miles, rest days, and how Scripture pairs with your training."
      icon="run-fast"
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

const styles = StyleSheet.create({});
