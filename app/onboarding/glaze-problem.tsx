/**
 * Glaze problem step — matches Soul Pace onboarding (OnboardingStepLayout + dark glass cards).
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useOnboarding } from '../../src/contexts/OnboardingContext';
import { useOnboardingTransition } from '../../src/contexts/OnboardingTransitionContext';
import { OnboardingStepLayout } from '../../src/components/onboarding/OnboardingStepLayout';
import { OnboardingFooter } from '../../src/components/onboarding/OnboardingFooter';
import { APP_NAME } from '../../src/config/env';
import { theme } from '../../src/theme';

const dg = theme.darkGlass;

type Challenge = {
  id: string;
  title: string;
  description: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
};

const CHALLENGES: Challenge[] = [
  {
    id: 'phone_mornings',
    title: 'Phone wins the morning',
    description: 'I reach for feeds before prayer or movement gets a fair shot.',
    icon: 'cellphone',
  },
  {
    id: 'rhythm_discipline',
    title: 'Discipline when life gets loud',
    description: 'I start strong, then slip—and I want a system, not a mood.',
    icon: 'heart-pulse',
  },
  {
    id: 'no_plan',
    title: 'No clear morning plan',
    description: 'I do not know the smallest win to aim for before the day hijacks me.',
    icon: 'map-outline',
  },
  {
    id: 'accountability',
    title: 'Quiet struggle',
    description: 'No one sees when I skip, so it is easy to skip.',
    icon: 'account-group-outline',
  },
  {
    id: 'fragile_hour',
    title: 'The first hour vanishes',
    description: 'Meetings, kids, and notifications eat the margin before I get centered.',
    icon: 'clock-outline',
  },
  {
    id: 'faith_body_split',
    title: 'Faith and fitness feel separate',
    description: 'I move my body but forget to invite Jesus into the rhythm.',
    icon: 'book-cross',
  },
  {
    id: 'running_on_empty',
    title: 'Running on empty',
    description: 'I am tired before the day starts—sleep and recovery are a fight.',
    icon: 'weather-night',
  },
  {
    id: 'comparison_noise',
    title: 'Comparison and noise',
    description: 'Feeds and pace posts make me feel behind before I even start.',
    icon: 'chart-line-variant',
  },
];

export default function GlazeProblemScreen() {
  const { onboardingData, updateOnboardingData } = useOnboarding();
  const { transitionPush } = useOnboardingTransition();
  const [selected, setSelected] = useState<string[]>(onboardingData.glazeChallengeIds ?? []);

  const toggle = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const onNext = async () => {
    if (selected.length === 0) return;
    await updateOnboardingData({ glazeChallengeIds: selected });
    await transitionPush('/onboarding/glaze-science');
  };

  return (
    <OnboardingStepLayout
      title="What's holding you back?"
      subtitle={`Select all that apply. We built ${APP_NAME} for faith, fitness, and everyday life.`}
      icon="weather-sunset-up"
      compactTop
    >
      <View style={styles.list}>
        {CHALLENGES.map((c) => {
          const on = selected.includes(c.id);
          return (
            <Pressable
              key={c.id}
              onPress={() => toggle(c.id)}
              style={[styles.card, on && styles.cardSelected]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
            >
              <View style={[styles.iconWrap, on && styles.iconWrapSelected]}>
                <MaterialCommunityIcons name={c.icon} size={22} color={on ? '#FFFFFF' : dg.screenAccent} />
              </View>
              <View style={styles.textBlock}>
                <Text style={styles.cardTitle}>{c.title}</Text>
                <Text style={styles.cardDesc}>{c.description}</Text>
              </View>
              <View style={styles.trailing}>
                {on ? <MaterialCommunityIcons name="check" size={20} color="#FFFFFF" /> : <View style={styles.trailingSpacer} />}
              </View>
            </Pressable>
          );
        })}
      </View>
      <OnboardingFooter primaryLabel="Next" onPrimary={onNext} primaryDisabled={selected.length === 0} />
    </OnboardingStepLayout>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 10,
    paddingBottom: 4,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 72,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: dg.cardRadius,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderColor: 'rgba(255,255,255,0.45)',
  },
  cardSelected: {
    backgroundColor: 'rgba(120,171,207,0.34)',
    borderColor: dg.screenAccent,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(120,171,207,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  iconWrapSelected: {
    backgroundColor: 'rgba(120,171,207,0.55)',
  },
  textBlock: {
    flex: 1,
    minWidth: 0,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: dg.textPrimary,
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 14,
    color: dg.textMuted,
    lineHeight: 20,
  },
  trailing: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trailingSpacer: {
    width: 20,
    height: 20,
  },
});
