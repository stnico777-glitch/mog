import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../src/contexts/AuthContext';
import { useTabVisibility } from '../src/contexts/TabVisibilityContext';
import { useAppTheme, spacing } from '../src/theme';
import { runzoColors } from '../src/theme/runzo';
import { calculatePace } from '../src/utils/distance';
import { TabBackground, GlassCard, SectionTitle, MutedText } from '../src/components/tabs/TabThemePrimitives';
import {
  getRecentDailyProgress,
  buildStreakSummary,
  type DailyProgress,
} from '../src/services/engagementService';
import { getRecentWorkouts, parseGpsWorkoutNotes, type Workout } from '../src/services/workoutService';
import { getGuestProgressUserId } from '../src/services/guestProgressUserId';

const WORKOUT_FETCH_LIMIT = 200;

function formatHistoryDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function hasAnyPillar(p: DailyProgress): boolean {
  return (
    p.scripture_completed ||
    p.prayer_completed ||
    p.workout_completed ||
    p.journal_completed
  );
}

function workoutRowMeta(w: Workout): { mi: string; pace: string; durationLabel: string } {
  const meta = parseGpsWorkoutNotes(w.notes);
  const mi =
    meta?.distanceMiles != null && meta.distanceMiles > 0
      ? `${meta.distanceMiles.toFixed(2)} mi`
      : '—';
  const pace = meta?.avgPace?.trim() ? meta.avgPace : meta?.distanceMiles && meta.durationSeconds ? calculatePace(meta.distanceMiles, meta.durationSeconds) : '—';
  const durationLabel =
    meta?.durationSeconds != null
      ? `${Math.round(meta.durationSeconds / 60)} min`
      : w.duration != null
        ? `${w.duration} min`
        : '';
  return { mi, pace, durationLabel };
}

function computeGpsRunStats(workouts: Workout[]) {
  let totalMiles = 0;
  let totalSeconds = 0;
  const daysWithGpsRun = new Set<string>();
  let gpsRuns = 0;

  for (const w of workouts) {
    const meta = parseGpsWorkoutNotes(w.notes);
    if (!meta?.distanceMiles || meta.distanceMiles <= 0) continue;
    gpsRuns += 1;
    totalMiles += meta.distanceMiles;
    daysWithGpsRun.add(w.workout_date);
    if (meta.durationSeconds && meta.durationSeconds > 0) totalSeconds += meta.durationSeconds;
    else if (w.duration != null && w.duration > 0) totalSeconds += w.duration * 60;
  }

  const avgPace =
    totalMiles > 0.01 && totalSeconds > 0 ? calculatePace(totalMiles, totalSeconds) : '—';
  const milesPerRunDay =
    daysWithGpsRun.size > 0 ? totalMiles / daysWithGpsRun.size : 0;

  return {
    totalMiles,
    avgPace,
    milesPerRunDay,
    runDays: daysWithGpsRun.size,
    gpsRuns,
  };
}

export default function ActivityHistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { setHideTabBar } = useTabVisibility();
  const { user, isGuest } = useAuth();
  const { darkGlass } = useAppTheme();

  const [guestUid, setGuestUid] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [allProgressRows, setAllProgressRows] = useState<DailyProgress[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);

  const progressUserId = user?.id ?? guestUid;
  const waitingGuestUid = isGuest && !user?.id && guestUid === null;

  useEffect(() => {
    if (!isGuest) {
      setGuestUid(null);
      return;
    }
    if (user?.id) {
      setGuestUid(null);
      return;
    }
    void getGuestProgressUserId().then(setGuestUid);
  }, [isGuest, user?.id]);

  const load = useCallback(async () => {
    if (!progressUserId) {
      setAllProgressRows([]);
      setWorkouts([]);
      setLoading(false);
      return;
    }
    const [rows, runs] = await Promise.all([
      getRecentDailyProgress(progressUserId, 45),
      user?.id && !isGuest ? getRecentWorkouts(user.id, WORKOUT_FETCH_LIMIT) : Promise.resolve([] as Workout[]),
    ]);
    setAllProgressRows(rows);
    setWorkouts(runs);
  }, [progressUserId, user?.id, isGuest]);

  useEffect(() => {
    setLoading(true);
    void load().finally(() => setLoading(false));
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      setHideTabBar(true);
      return () => setHideTabBar(false);
    }, [setHideTabBar])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const streaks = useMemo(() => buildStreakSummary(allProgressRows), [allProgressRows]);
  const progressRows = useMemo(() => allProgressRows.filter(hasAnyPillar), [allProgressRows]);
  const runStats = useMemo(() => computeGpsRunStats(workouts), [workouts]);
  const showRunAnalytics = !!user?.id && !isGuest;

  const goBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/schedule');
  }, [router]);

  return (
    <TabBackground>
      <View style={styles.screenRoot}>
        <View style={[styles.topBar, { paddingTop: insets.top + 4 }]}>
          <Pressable
            onPress={goBack}
            hitSlop={12}
            style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.75 : 1 }]}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <MaterialCommunityIcons name="chevron-left" size={28} color={darkGlass.screenAccentLight} />
            <Text style={[styles.backLabel, { color: darkGlass.textPrimary }]}>Back</Text>
          </Pressable>
        </View>

        <View style={styles.headerBlock} pointerEvents="box-none">
          <SectionTitle>Activity</SectionTitle>
          <MutedText style={styles.headerSubtitle}>
            Running volume and pace (GPS runs) plus your schedule streak.
          </MutedText>
        </View>

        {loading || waitingGuestUid ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={darkGlass.screenAccent} />
          </View>
        ) : !progressUserId ? (
          <ScrollView contentContainerStyle={styles.emptyWrap}>
            <MaterialCommunityIcons name="account-outline" size={40} color={darkGlass.textMuted} />
            <Text style={[styles.emptyTitle, { color: darkGlass.textPrimary }]}>Sign in to see history</Text>
            <Text style={[styles.emptyBody, { color: darkGlass.textMuted }]}>
              Activity syncs from your schedule when you’re signed in.
            </Text>
          </ScrollView>
        ) : (
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={darkGlass.screenAccent} />
            }
          >
            {showRunAnalytics ? (
              <LinearGradient
                colors={['#1a3d3a', runzoColors.tealDark, runzoColors.teal]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.runzoHero}
              >
                <Text style={styles.heroKicker}>GPS runs (recent)</Text>
                <Text style={styles.heroTotalMi}>{runStats.totalMiles > 0 ? runStats.totalMiles.toFixed(1) : '0'}</Text>
                <Text style={styles.heroTotalLabel}>total mi</Text>
                <View style={styles.heroStatRow}>
                  <View style={styles.heroStatCell}>
                    <Text style={styles.heroStatValue}>{runStats.avgPace}</Text>
                    <Text style={styles.heroStatLabel}>avg pace / mi</Text>
                  </View>
                  <View style={styles.heroStatDivider} />
                  <View style={styles.heroStatCell}>
                    <Text style={styles.heroStatValue}>
                      {runStats.milesPerRunDay > 0 ? runStats.milesPerRunDay.toFixed(1) : '—'}
                    </Text>
                    <Text style={styles.heroStatLabel}>mi / day ran</Text>
                  </View>
                  <View style={styles.heroStatDivider} />
                  <View style={styles.heroStatCell}>
                    <Text style={styles.heroStatValue}>{runStats.gpsRuns}</Text>
                    <Text style={styles.heroStatLabel}>runs</Text>
                  </View>
                </View>
                <Text style={styles.heroHint}>
                  {runStats.gpsRuns === 0
                    ? 'Start a tracked run on the Run tab to build mileage and pace here.'
                    : `Across ${runStats.runDays} day${runStats.runDays === 1 ? '' : 's'} with a run · last ${WORKOUT_FETCH_LIMIT} activities`}
                </Text>
              </LinearGradient>
            ) : null}

            <View style={[styles.streakRow, showRunAnalytics && { marginTop: spacing.lg }]}>
              <View style={[styles.streakCell, { borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurfaceStrong }]}>
                <Text style={[styles.streakValue, { color: darkGlass.screenAccent }]}>{streaks.overall}</Text>
                <Text style={[styles.streakLabel, { color: darkGlass.textMuted }]}>Day streak</Text>
              </View>
              <View style={[styles.streakCell, { borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurfaceStrong }]}>
                <Text style={[styles.streakValue, { color: darkGlass.screenAccent }]}>{streaks.workout}</Text>
                <Text style={[styles.streakLabel, { color: darkGlass.textMuted }]}>Run days</Text>
              </View>
              <View style={[styles.streakCell, { borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurfaceStrong }]}>
                <Text style={[styles.streakValue, { color: darkGlass.screenAccent }]}>{streaks.journal}</Text>
                <Text style={[styles.streakLabel, { color: darkGlass.textMuted }]}>Journal</Text>
              </View>
            </View>

            <Text style={[styles.sectionKicker, { color: darkGlass.textMuted }]}>Schedule</Text>
            {progressRows.length === 0 ? (
              <GlassCard style={styles.emptyCard}>
                <Text style={[styles.emptyCardText, { color: darkGlass.textMuted }]}>
                  No completions yet. Check off Word, Prayer, and Run on Schedule — they show up here.
                </Text>
              </GlassCard>
            ) : (
              <GlassCard style={styles.listCard}>
                {progressRows.map((row, i) => (
                  <View
                    key={row.progress_date}
                    style={[
                      styles.progressRow,
                      i < progressRows.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: darkGlass.border },
                    ]}
                  >
                    <View style={styles.progressRowLeft}>
                      <Text style={[styles.progressDate, { color: darkGlass.textPrimary }]}>{formatHistoryDate(row.progress_date)}</Text>
                      <View style={styles.pillarChips}>
                        <PillarDot label="Word" done={row.scripture_completed} accent={darkGlass.screenAccent} muted={darkGlass.textMuted} />
                        <PillarDot label="Prayer" done={row.prayer_completed} accent={darkGlass.screenAccent} muted={darkGlass.textMuted} />
                        <PillarDot label="Run" done={row.workout_completed} accent={darkGlass.screenAccent} muted={darkGlass.textMuted} />
                        {row.journal_completed ? (
                          <PillarDot label="Journal" done accent={darkGlass.screenAccent} muted={darkGlass.textMuted} />
                        ) : null}
                      </View>
                    </View>
                  </View>
                ))}
              </GlassCard>
            )}

            {showRunAnalytics && workouts.length > 0 ? (
              <>
                <Text style={[styles.sectionKicker, { color: darkGlass.textMuted, marginTop: spacing.lg }]}>Run log</Text>
                <GlassCard style={styles.listCard}>
                  {workouts.map((w, i) => {
                    const row = workoutRowMeta(w);
                    const isGps = parseGpsWorkoutNotes(w.notes) != null;
                    return (
                      <View
                        key={w.id}
                        style={[
                          styles.runRow,
                          i < workouts.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: darkGlass.border },
                        ]}
                      >
                        <View style={[styles.runIconWrap, { borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurfaceStrong }]}>
                          <MaterialCommunityIcons name="run-fast" size={20} color={darkGlass.screenAccentLight} />
                        </View>
                        <View style={styles.runText}>
                          <Text style={[styles.runDateLine, { color: darkGlass.textMuted }]}>{formatHistoryDate(w.workout_date)}</Text>
                          <Text style={[styles.runTitle, { color: darkGlass.textPrimary }]} numberOfLines={1}>
                            {w.title || 'Run'}
                          </Text>
                          {row.durationLabel ? (
                            <Text style={[styles.runMeta, { color: darkGlass.textMuted }]}>{row.durationLabel}</Text>
                          ) : null}
                        </View>
                        <View style={styles.runMetrics}>
                          <Text style={[styles.runMi, { color: runzoColors.teal }]}>{isGps ? row.mi : '—'}</Text>
                          <Text style={[styles.runPaceLabel, { color: darkGlass.textMuted }]}>pace</Text>
                          <Text style={[styles.runPace, { color: darkGlass.textPrimary }]}>{isGps ? row.pace : '—'}</Text>
                        </View>
                      </View>
                    );
                  })}
                </GlassCard>
              </>
            ) : null}
          </ScrollView>
        )}
      </View>
    </TabBackground>
  );
}

function PillarDot({
  label,
  done,
  accent,
  muted,
}: {
  label: string;
  done: boolean;
  accent: string;
  muted: string;
}) {
  return (
    <View style={styles.pillarChip}>
      <MaterialCommunityIcons name={done ? 'check-circle' : 'circle-outline'} size={14} color={done ? accent : muted} />
      <Text style={[styles.pillarChipText, { color: done ? accent : muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: { flex: 1 },
  topBar: { paddingLeft: 8, paddingRight: 16, paddingBottom: 4 },
  backBtn: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: 4 },
  backLabel: { fontSize: 17, fontWeight: '600', marginLeft: -2 },
  headerBlock: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 },
  headerSubtitle: { marginBottom: 0 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 48 },
  emptyWrap: { padding: 24, alignItems: 'center', paddingTop: 48 },
  emptyTitle: { fontSize: 18, fontWeight: '700', marginTop: 12, marginBottom: 8 },
  emptyBody: { fontSize: 15, lineHeight: 22, textAlign: 'center' },
  runzoHero: {
    borderRadius: 18,
    padding: 18,
    marginBottom: 0,
    overflow: 'hidden',
  },
  heroKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.65)',
    marginBottom: 6,
  },
  heroTotalMi: {
    fontSize: 44,
    fontWeight: '800',
    letterSpacing: -1.5,
    color: '#FFFFFF',
    lineHeight: 48,
  },
  heroTotalLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.85)',
    marginBottom: 16,
  },
  heroStatRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: 'rgba(0,0,0,0.22)',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  heroStatCell: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  heroStatDivider: { width: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.25)' },
  heroStatValue: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  heroStatLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.7)',
    marginTop: 4,
    textAlign: 'center',
  },
  heroHint: {
    fontSize: 12,
    lineHeight: 16,
    color: 'rgba(255,255,255,0.55)',
    marginTop: 12,
  },
  streakRow: { flexDirection: 'row', gap: 8, marginBottom: spacing.lg },
  streakCell: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  streakValue: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  streakLabel: { fontSize: 11, fontWeight: '700', marginTop: 4, textAlign: 'center' },
  sectionKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 8,
    marginLeft: 2,
  },
  listCard: { padding: 0, overflow: 'hidden' },
  emptyCard: { padding: 16 },
  emptyCardText: { fontSize: 14, lineHeight: 20 },
  progressRow: { paddingVertical: 12, paddingHorizontal: 14 },
  progressRowLeft: { gap: 8 },
  progressDate: { fontSize: 15, fontWeight: '800' },
  pillarChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pillarChip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pillarChipText: { fontSize: 12, fontWeight: '700' },
  runRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14 },
  runIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  runText: { flex: 1, minWidth: 0 },
  runDateLine: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase', marginBottom: 2 },
  runTitle: { fontSize: 15, fontWeight: '700' },
  runMeta: { fontSize: 12, marginTop: 2, lineHeight: 17 },
  runMetrics: { alignItems: 'flex-end', minWidth: 88 },
  runMi: { fontSize: 17, fontWeight: '800', letterSpacing: -0.4 },
  runPaceLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 4 },
  runPace: { fontSize: 14, fontWeight: '800' },
});
