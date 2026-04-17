import { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useOnboarding } from '../../src/contexts/OnboardingContext';
import { useOnboardingTransition } from '../../src/contexts/OnboardingTransitionContext';
import { OnboardingStepLayout } from '../../src/components/onboarding/OnboardingStepLayout';
import { OnboardingChips } from '../../src/components/onboarding/OnboardingChips';
import { OnboardingFooter } from '../../src/components/onboarding/OnboardingFooter';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export default function AvailableDaysScreen() {
  const { onboardingData, updateOnboardingData } = useOnboarding();
  const { transitionPush } = useOnboardingTransition();
  const [selected, setSelected] = useState<string[]>(onboardingData.availableDays || []);
  const dayLabels = useMemo(() => DAYS.map((d) => d.charAt(0).toUpperCase() + d.slice(1)), []);

  const onNext = async () => {
    await updateOnboardingData({ availableDays: selected });
    await transitionPush('/onboarding/notifications');
  };

  return (
    <OnboardingStepLayout
      title="Available days"
      subtitle="Select the days you can commit to."
      icon="calendar-check-outline"
    >
      <OnboardingChips
        mode="multi"
        options={dayLabels}
        values={selected.map((d) => d.charAt(0).toUpperCase() + d.slice(1))}
        onChange={(nextLabels) =>
          setSelected(nextLabels.map((l) => l.toLowerCase().slice(0, 3)))
        }
      />
      <OnboardingFooter primaryLabel="Next" onPrimary={onNext} primaryDisabled={selected.length === 0} />
    </OnboardingStepLayout>
  );
}

const styles = StyleSheet.create({
  container: {},
});
