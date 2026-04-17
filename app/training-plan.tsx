import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOnboarding } from '../src/contexts/OnboardingContext';
import { View, Text, StyleSheet, ScrollView, Pressable, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../src/contexts/AuthContext';
import { useAppTheme, spacing } from '../src/theme';
import { getLocalDatesFromToday, MIN_PLAN_DAYS } from '../src/services/routineService';
import { getUserTrainingPlan, isFallbackPlan } from '../src/services/trainingPlan';
import { PlanBuildingLoader } from '../src/components/plan/PlanBuildingLoader';
import type { RoutineContent, DayBlock } from '../src/types/routine';
import { classifyRunDay, RACE_DAY_COLOR } from '../src/utils/runPlanDayStyle';
import { RoutinePlanCalendar } from '../src/components/plan/RoutinePlanCalendar';

function weekdayLabel(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function runSessionLabel(day: DayBlock): { headline: string; sub: string; isRest: boolean } {
  const m = day.movement;
  if (!m) return { headline: 'Session TBD', sub: 'Your plan will fill in here.', isRest: true };
  if (m.rest) {
    return {
      headline: m.title || 'Recovery day',
      sub: m.description || 'Let your body and soul recover — light movement or full rest.',
      isRest: true,
    };
  }
  return {
    headline: m.title || 'Run',
    sub: m.description || '',
    isRest: false,
  };
}

const LEGEND_ITEMS: Array<{ type: string; color: string }> = [
  { type: 'Race', color: RACE_DAY_COLOR },
  { type: 'Long', color: '#FF6B6B' },
  { type: 'Speed', color: '#FFD93D' },
  { type: 'Easy', color: '#4ECDC4' },
  { type: 'Recovery', color: '#6C5CE7' },
  { type: 'Strength', color: '#6C5CE7' },
  { type: 'Cross', color: '#00B894' },
  { type: 'Run + lift', color: '#FF9F43' },
  { type: 'Rest', color: '#95A5A6' },
];

export default function TrainingPlanScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { darkGlass } = useAppTheme();
  const { user, isGuest } = useAuth();
  const { onboardingData } = useOnboarding();
  const goalRaceDate = useMemo(() => {
    if (onboardingData.raceDateUndecided) return undefined;
    const rd = onboardingData.raceDate?.trim();
    return rd && /^\d{4}-\d{2}-\d{2}$/.test(rd) ? rd : undefined;
  }, [onboardingData.raceDate, onboardingData.raceDateUndecided]);
  const classifyOpts = useMemo(() => ({ goalRaceDate }), [goalRaceDate]);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState<DayBlock[]>([]);
  const [planMeta, setPlanMeta] = useState<RoutineContent | null>(null);
  const [view, setView] = useState<'list' | 'calendar'>('list');

  const load = useCallback(async () => {
    setLoading(true);
    if (!user?.id) {
      const dates = getLocalDatesFromToday(MIN_PLAN_DAYS);
      const content: RoutineContent = {
        weekStart: dates[0],
        days: dates.map((date, i) => {
          const isWorkout = i % 2 === 0;
          return {
            date,
            scripture: {
              passage: isWorkout ? 'Psalm 23' : 'Matthew 6:33',
              reflection: 'The Lord is my shepherd.',
            },
            movement: isWorkout
              ? {
                  type: 'cardio',
                  title: 'Easy run',
                  rest: false,
                  description: '20 minutes at an easy, conversational pace.',
                }
              : {
                  type: 'rest',
                  title: 'Recovery day',
                  rest: true,
                  description: 'Light walk and stretching.',
                },
            reflection: { question: 'Where did you see God today?' },
          };
        }),
      };
      setDays([...content.days].sort((a, b) => a.date.localeCompare(b.date)));
      setPlanMeta(null);
      setLoading(false);
      return;
    }
    const normalized = await getUserTrainingPlan(user.id);
    setPlanMeta(normalized);
    if (normalized?.days?.length) {
      setDays([...normalized.days].sort((a, b) => a.date.localeCompare(b.date)));
    } else {
      setDays([]);
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const legendInWeek = useMemo(() => {
    const seen = new Map<string, string>();
    days.forEach((d) => {
      const { type, color } = classifyRunDay(d, classifyOpts);
      if (!seen.has(type)) seen.set(type, color);
    });
    return Array.from(seen.entries()).map(([type, color]) => ({ type, color }));
  }, [days, classifyOpts]);

  return (
    <View style={[styles.root, { backgroundColor: darkGlass.screenBackground }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: Platform.OS === 'ios' ? 10 : insets.top + 8,
            borderBottomColor: darkGlass.border,
          },
        ]}
      >
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backHit}>
          <MaterialCommunityIcons name="chevron-left" size={28} color={darkGlass.screenAccentLight} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: darkGlass.textPrimary }]}>
          {days.length > 7 ? 'Training plan' : 'Week plan'}
        </Text>
        <View style={styles.headerToggle}>
          <Pressable
            onPress={() => setView('list')}
            style={[
              styles.toggleBtn,
              view === 'list' && { backgroundColor: darkGlass.screenAccent + '35', borderColor: darkGlass.screenAccent },
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: view === 'list' }}
            accessibilityLabel="List view"
          >
            <MaterialCommunityIcons
              name="format-list-bulleted"
              size={22}
              color={view === 'list' ? darkGlass.screenAccentLight : darkGlass.textMuted}
            />
          </Pressable>
          <Pressable
            onPress={() => setView('calendar')}
            style={[
              styles.toggleBtn,
              view === 'calendar' && { backgroundColor: darkGlass.screenAccent + '35', borderColor: darkGlass.screenAccent },
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: view === 'calendar' }}
            accessibilityLabel="Calendar view"
          >
            <MaterialCommunityIcons
              name="calendar-month-outline"
              size={22}
              color={view === 'calendar' ? darkGlass.screenAccentLight : darkGlass.textMuted}
            />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <PlanBuildingLoader compact />
        </View>
      ) : user?.id && !isGuest && isFallbackPlan(planMeta) ? (
        <View style={[styles.centered, styles.fallbackWrap]}>
          <MaterialCommunityIcons name="cloud-alert-outline" size={44} color={darkGlass.screenAccentLight} />
          <Text style={[styles.fallbackTitle, { color: darkGlass.textPrimary }]}>Plan didn&apos;t load</Text>
          <Text style={[styles.fallbackBody, { color: darkGlass.textMuted }]}>
            We couldn&apos;t load your personalized calendar. Try again in a moment.
          </Text>
          <Pressable
            onPress={() => void load()}
            style={({ pressed }) => [styles.fallbackBtn, { backgroundColor: darkGlass.screenAccent, opacity: pressed ? 0.9 : 1 }]}
          >
            <Text style={styles.fallbackBtnText}>Try again</Text>
          </Pressable>
        </View>
      ) : view === 'calendar' ? (
        <ScrollView
          contentContainerStyle={[styles.scrollCalendar, { paddingBottom: insets.bottom + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.intro, { color: darkGlass.textMuted }]}>
            Swipe between months to see your full schedule. Tap a day for details — colors match the Run tab.
          </Text>
          <RoutinePlanCalendar days={days} />
          <View style={[styles.legendCard, { borderColor: darkGlass.border }]}>
            <Text style={[styles.legendTitle, { color: darkGlass.textMuted }]}>Key</Text>
            <View style={styles.legendGrid}>
              {LEGEND_ITEMS.map((item) => (
                <View key={item.type} style={styles.legendRow}>
                  <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                  <Text style={[styles.legendText, { color: darkGlass.textPrimary }]}>{item.type}</Text>
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.intro, { color: darkGlass.textMuted }]}>
            {days.length > 7
              ? 'Your full calendar through race day — pace, distance, and recovery — with Scripture alongside.'
              : 'Your week of runs — pace, distance, and recovery — with Scripture alongside. Open Schedule for today’s card.'}
          </Text>
          {days.map((d) => {
            const run = runSessionLabel(d);
            const { type, color } = classifyRunDay(d, classifyOpts);
            const runIcon =
              run.isRest ? 'sleep' : type === 'Race Day' ? 'flag-checkered' : 'run-fast';
            return (
              <View
                key={d.date}
                style={[styles.dayCard, { borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurfaceStrong }]}
              >
                <Text style={[styles.dayKicker, { color: darkGlass.screenAccentLight }]}>{weekdayLabel(d.date)}</Text>

                <View
                  style={[
                    styles.runBlock,
                    {
                      borderLeftColor: color,
                      backgroundColor: `${color}18`,
                      borderColor: `${color}55`,
                    },
                  ]}
                >
                  <View style={styles.runBlockHeader}>
                    <MaterialCommunityIcons name={runIcon as 'sleep' | 'run-fast' | 'flag-checkered'} size={22} color={color} />
                    <Text style={[styles.runTypePill, { color }]} numberOfLines={2}>
                      {type}
                    </Text>
                  </View>
                  <Text style={[styles.runHeadline, { color: darkGlass.textPrimary }]} numberOfLines={3}>
                    {run.headline}
                  </Text>
                  {run.sub ? (
                    <Text style={[styles.runBody, { color: darkGlass.textMuted }]}>{run.sub}</Text>
                  ) : null}
                </View>

                <View style={styles.wordRow}>
                  <MaterialCommunityIcons name="book-open-page-variant" size={18} color={darkGlass.textMuted} />
                  <View style={styles.wordCopy}>
                    <Text style={[styles.wordKicker, { color: darkGlass.textMuted }]}>Word</Text>
                    <Text style={[styles.passage, { color: darkGlass.textPrimary }]} numberOfLines={2}>
                      {d.scripture?.passage || '—'}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })}
          {legendInWeek.length > 0 ? (
            <View style={[styles.weekLegend, { borderColor: darkGlass.border }]}>
              <Text style={[styles.legendTitle, { color: darkGlass.textMuted }]}>This week</Text>
              <View style={styles.weekLegendWrap}>
                {legendInWeek.map(({ type, color }) => (
                  <View key={type} style={styles.weekLegendChip}>
                    <View style={[styles.legendDot, { backgroundColor: color }]} />
                    <Text style={[styles.weekLegendText, { color: darkGlass.textPrimary }]} numberOfLines={1}>
                      {type}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backHit: { padding: 4, marginRight: 4 },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  headerToggle: { flexDirection: 'row', gap: 6 },
  toggleBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  fallbackWrap: { paddingHorizontal: 28, gap: 12 },
  fallbackTitle: { fontSize: 20, fontWeight: '800', textAlign: 'center', marginTop: 8 },
  fallbackBody: { fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 320 },
  fallbackBtn: { marginTop: 8, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 14 },
  fallbackBtnText: { color: '#0a0a0c', fontWeight: '800', fontSize: 16 },
  scroll: { padding: spacing.lg, gap: 14 },
  scrollCalendar: { paddingTop: spacing.sm },
  intro: { fontSize: 14, lineHeight: 21, marginBottom: 4, paddingHorizontal: spacing.lg },
  dayCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  dayKicker: { fontSize: 12, fontWeight: '800', letterSpacing: 0.6 },
  runBlock: {
    borderRadius: 14,
    borderWidth: 1,
    borderLeftWidth: 5,
    padding: 14,
    gap: 8,
  },
  runBlockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  runTypePill: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  runHeadline: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
    lineHeight: 26,
  },
  runBody: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
  },
  wordRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingTop: 2,
  },
  wordCopy: { flex: 1, minWidth: 0 },
  wordKicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  passage: { fontSize: 14, fontWeight: '600', lineHeight: 20 },
  weekLegend: {
    marginTop: 8,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  weekLegendWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  weekLegendChip: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '48%' },
  weekLegendText: { fontSize: 12, fontWeight: '600', flex: 1 },
  legendCard: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  legendTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  legendGrid: { gap: 8 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 13, fontWeight: '600' },
});
