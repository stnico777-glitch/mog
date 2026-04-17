import { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useOnboarding } from '../../src/contexts/OnboardingContext';
import { useOnboardingTransition } from '../../src/contexts/OnboardingTransitionContext';
import { OnboardingStepLayout } from '../../src/components/onboarding/OnboardingStepLayout';
import { OnboardingFooter } from '../../src/components/onboarding/OnboardingFooter';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

const ACCENT = '#78ABCF';
const ACCENT_TINT = 'rgba(120, 171, 207, 0.22)';
const BORDER = 'rgba(255, 255, 255, 0.2)';

const DAY_ROWS: { key: (typeof DAYS)[number]; label: string }[] = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
];

export default function LongRunDayScreen() {
  const router = useRouter();
  const { onboardingData, updateOnboardingData } = useOnboarding();
  const { transitionPush } = useOnboardingTransition();

  const [longRunDay, setLongRunDay] = useState<string | undefined>(() => onboardingData.longRunDay);

  useEffect(() => {
    const t = onboardingData.runningTarget;
    if (!t || t === 'general') {
      router.replace('/onboarding/current-practice');
      return;
    }
    const hasRaceChoice =
      onboardingData.raceDateUndecided === true || !!onboardingData.raceDate;
    if (!hasRaceChoice) {
      router.replace('/onboarding/race-date');
      return;
    }
    const hasPlanStart =
      onboardingData.planStartPreference === 'today' ||
      onboardingData.planStartPreference === 'tomorrow' ||
      (onboardingData.planStartPreference === 'custom' && !!onboardingData.planStartDate);
    if (!hasPlanStart) {
      router.replace('/onboarding/plan-start');
    }
  }, [
    onboardingData.runningTarget,
    onboardingData.raceDate,
    onboardingData.raceDateUndecided,
    onboardingData.planStartPreference,
    onboardingData.planStartDate,
    router,
  ]);

  const valid = !!longRunDay;

  const onNext = async () => {
    if (!valid) return;
    await updateOnboardingData({ longRunDay });
    await transitionPush('/onboarding/current-practice');
  };

  const selectLongRunDay = (key: (typeof DAYS)[number]) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLongRunDay(key);
  };

  return (
    <OnboardingStepLayout
      title="Long run day"
      subtitle="We’ll line up your week so the long run and build match what you’re training for."
    >
      <View>
        <Text style={styles.blockSub}>Which day would you like for your long run?</Text>

        {DAY_ROWS.map(({ key, label }) => {
          const selected = longRunDay === key;
          return (
            <TouchableOpacity
              key={key}
              style={[styles.dayRow, selected && styles.dayRowSelected]}
              onPress={() => selectLongRunDay(key)}
              activeOpacity={0.85}
            >
              <Text style={[styles.dayRowText, selected && styles.dayRowTextSelected]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <OnboardingFooter
        primaryLabel="Next"
        onPrimary={() => void onNext()}
        primaryDisabled={!valid}
        showSkip={false}
      />
    </OnboardingStepLayout>
  );
}

const styles = StyleSheet.create({
  blockSub: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 12,
    lineHeight: 20,
  },
  dayRow: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: BORDER,
  },
  dayRowSelected: {
    backgroundColor: ACCENT_TINT,
    borderColor: ACCENT,
  },
  dayRowText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
  },
  dayRowTextSelected: {
    color: '#fff',
  },
});
