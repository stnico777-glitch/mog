import { Text, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useOnboarding } from '../../src/contexts/OnboardingContext';
import { APP_NAME } from '../../src/config/env';
import { useOnboardingTransition } from '../../src/contexts/OnboardingTransitionContext';
import { OnboardingStepLayout } from '../../src/components/onboarding/OnboardingStepLayout';
import { OnboardingFooter } from '../../src/components/onboarding/OnboardingFooter';

const WAKE_LABEL: Record<string, string> = {
  before_6: 'Before 6',
  '6_to_7': '6 to 7',
  '7_to_8': '7 to 8',
  after_8: 'After 8',
};

const RUN_EXP_LABEL: Record<string, string> = {
  beginner: 'New: building first miles',
  returning: 'Returning after a break',
  building: 'Building consistency',
  experienced: 'Regular miles & workouts',
};

const RUN_TARGET_LABEL: Record<string, string> = {
  general: 'Health & habit',
  '5k': '5K',
  '10k': '10K',
  half: 'Half marathon',
  marathon: 'Marathon',
  ultra: 'Ultra (50K+)',
};

const PRACTICE_LABEL: Record<string, string> = {
  rarely: 'Rarely',
  weekly: 'Weekly',
  daily: 'Daily',
  multiple: 'Multiple times a day',
};

const DAY_SHORT: Record<string, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
};

export default function PreferencesConfirmationScreen() {
  const { onboardingData } = useOnboarding();
  const { transitionPush } = useOnboardingTransition();
  const d = onboardingData;
  const entries: Array<{ label: string; value: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }> = [];

  if (d.faithPainPoints?.length) {
    entries.push({ label: 'Why I am here', value: d.faithPainPoints.join(', '), icon: 'heart-outline' });
  }
  if (d.faithGoals?.length) {
    entries.push({ label: 'Faith growth', value: d.faithGoals.join(', '), icon: 'cross' });
  }
  if (d.runningExperience) {
    entries.push({
      label: 'Running level',
      value: RUN_EXP_LABEL[d.runningExperience] || d.runningExperience,
      icon: 'run-fast',
    });
  }
  if (d.runningTarget) {
    entries.push({
      label: 'Running focus',
      value: RUN_TARGET_LABEL[d.runningTarget] || d.runningTarget,
      icon: 'map-marker-radius',
    });
  }
  if (d.runningTarget && d.runningTarget !== 'general') {
    const raceDateLine = d.raceDateUndecided
      ? 'Date TBD'
      : d.raceDate
        ? d.raceDate
        : '—';
    entries.push({
      label: 'Race date',
      value: raceDateLine,
      icon: 'calendar-star',
    });
    const startLine =
      d.planStartPreference === 'today'
        ? 'Starts today'
        : d.planStartPreference === 'tomorrow'
          ? 'Starts tomorrow'
          : d.planStartPreference === 'custom' && d.planStartDate
            ? d.planStartDate
            : 'Starts today (default)';
    entries.push({
      label: 'Plan starts',
      value: startLine,
      icon: 'calendar-clock',
    });
    if (d.longRunDay) {
      entries.push({
        label: 'Long run day',
        value: DAY_SHORT[d.longRunDay] || d.longRunDay,
        icon: 'terrain',
      });
    }
  }
  if (d.morningWakeWindow) {
    entries.push({
      label: 'Morning window',
      value: WAKE_LABEL[d.morningWakeWindow] || d.morningWakeWindow,
      icon: 'weather-sunset-up',
    });
  }
  if (d.currentPractice) {
    entries.push({
      label: 'Prayer & scripture now',
      value: PRACTICE_LABEL[d.currentPractice] || d.currentPractice,
      icon: 'book-open-variant',
    });
  }
  if (d.workoutFrequency != null) {
    entries.push({ label: 'Training days / week', value: String(d.workoutFrequency), icon: 'calendar-week' });
  }
  if (d.availableDays?.length) {
    entries.push({ label: 'Available days', value: d.availableDays.join(', '), icon: 'calendar-check-outline' });
  }

  const onNext = async () => transitionPush('/onboarding/glaze-problem');

  return (
    <OnboardingStepLayout
      title="Review your rhythm"
      subtitle="We will build your week of Scripture, prayer, and runs, then drop it on Schedule."
      icon="check-decagram-outline"
    >
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <MaterialCommunityIcons name="star-four-points-circle-outline" size={16} color="#A5CFF0" />
          <Text style={styles.cardHeaderText}>Your {APP_NAME} setup</Text>
        </View>
        {entries.map((entry, index) => (
          <View key={`${entry.label}-${index}`} style={[styles.row, index < entries.length - 1 && styles.rowWithDivider]}>
            <View style={styles.rowTop}>
              <View style={styles.iconChip}>
                <MaterialCommunityIcons name={entry.icon} size={14} color="#A5CFF0" />
              </View>
              <Text style={styles.label}>{entry.label}</Text>
            </View>
            <Text style={styles.value}>{entry.value}</Text>
          </View>
        ))}
      </View>
      <OnboardingFooter primaryLabel="Continue" onPrimary={onNext} onSkip={onNext} />
    </OnboardingStepLayout>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
    backgroundColor: 'rgba(255,255,255,0.11)',
    overflow: 'hidden',
    marginBottom: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  cardHeaderText: {
    color: '#A5CFF0',
    fontWeight: '700',
    fontSize: 13,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  row: {
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  rowWithDivider: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.18)',
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 5,
  },
  iconChip: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(120,171,207,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(165,207,240,0.55)',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D4D7E3',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  value: {
    fontSize: 18,
    lineHeight: 25,
    color: '#FFFFFF',
    fontWeight: '600',
    textAlign: 'center',
  },
  container: {},
});
