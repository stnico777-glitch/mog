import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useOnboarding } from '../../src/contexts/OnboardingContext';
import { useOnboardingTransition } from '../../src/contexts/OnboardingTransitionContext';
import { OnboardingStepLayout } from '../../src/components/onboarding/OnboardingStepLayout';
import { OnboardingChips } from '../../src/components/onboarding/OnboardingChips';
import { OnboardingFooter } from '../../src/components/onboarding/OnboardingFooter';

/** First onboarding beat: why Soul Pace. */
const WHY_HERE = [
  'Affirmations',
  'Guided prayer+scripture',
  'Build discipline',
  'Win the morning',
  'Prepare for a race',
  'Soul care',
  'General fitness',
];

export default function FaithPainPointsScreen() {
  const { onboardingData, updateOnboardingData } = useOnboarding();
  const { transitionPush } = useOnboardingTransition();
  const [selected, setSelected] = useState<string[]>(onboardingData.faithPainPoints ?? []);

  const onNext = async () => {
    // Persist in the background — awaiting Supabase blocked navigation when the network was slow or RLS errored.
    void updateOnboardingData({ faithPainPoints: selected });
    await transitionPush('/onboarding/running-experience');
  };

  return (
    <OnboardingStepLayout
      title="Why are you here?"
      subtitle="Pick what resonates; you can choose more than one."
      icon="road-variant"
    >
      <OnboardingChips mode="multi" options={WHY_HERE} values={selected} onChange={setSelected} />
      <OnboardingFooter
        key={selected.join('|')}
        primaryLabel="Next"
        onPrimary={onNext}
        primaryDisabled={selected.length === 0}
      />
    </OnboardingStepLayout>
  );
}

const styles = StyleSheet.create({
  container: {},
});
