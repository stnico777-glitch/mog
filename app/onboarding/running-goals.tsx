import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useOnboarding } from '../../src/contexts/OnboardingContext';
import { useOnboardingTransition } from '../../src/contexts/OnboardingTransitionContext';
import { OnboardingStepLayout } from '../../src/components/onboarding/OnboardingStepLayout';
import { OnboardingChips } from '../../src/components/onboarding/OnboardingChips';
import { OnboardingFooter } from '../../src/components/onboarding/OnboardingFooter';

/** Maps to `runningTarget`; drives plan emphasis (Runzo-style distance focus). */
const OPTIONS = [
  { value: 'general', label: 'Health & habit, no race on the calendar' },
  { value: '5k', label: '5K' },
  { value: '10k', label: '10K' },
  { value: 'half', label: 'Half marathon' },
  { value: 'marathon', label: 'Marathon' },
  { value: 'ultra', label: 'Ultra (50K+)' },
] as const;

export default function RunningGoalsScreen() {
  const { onboardingData, updateOnboardingData } = useOnboarding();
  const { transitionPush } = useOnboardingTransition();
  const [value, setValue] = useState<(typeof OPTIONS)[number]['value'] | null>(
    (onboardingData.runningTarget as (typeof OPTIONS)[number]['value'] | undefined) ?? null
  );

  const persistAndNext = async (picked: (typeof OPTIONS)[number]['value']) => {
    const clearRace =
      picked === 'general'
        ? {
            raceDate: undefined,
            raceDateUndecided: undefined,
            longRunDay: undefined,
          }
        : {};
    await updateOnboardingData({
      fitnessGoal: 'running',
      runningTarget: picked,
      ...clearRace,
    });
    if (picked === 'general') {
      await transitionPush('/onboarding/current-practice');
    } else {
      await transitionPush('/onboarding/race-date');
    }
  };

  const onNext = async () => {
    if (!value) return;
    await persistAndNext(value);
  };

  const onSkip = async () => {
    await persistAndNext('general');
  };

  const handlePick = async (label: string) => {
    const picked = OPTIONS.find((o) => o.label === label)?.value || null;
    if (!picked) return;
    setValue(picked);
    const clearRace =
      picked === 'general'
        ? {
            raceDate: undefined,
            raceDateUndecided: undefined,
            longRunDay: undefined,
          }
        : {};
    await updateOnboardingData({ fitnessGoal: 'running', runningTarget: picked, ...clearRace });
    setTimeout(() => {
      transitionPush(picked === 'general' ? '/onboarding/current-practice' : '/onboarding/race-date');
    }, 140);
  };

  return (
    <OnboardingStepLayout
      title="What are you training for?"
      subtitle="We’ll shape your schedule around this—faith first, then your miles, one day at a time."
      icon="flag-checkered"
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
