import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Pressable,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../../contexts/AuthContext';
import { useAppTheme, spacing } from '../../theme';
import {
  getUserTrainingPlan,
  getWeekMondayToSunday,
  isFallbackPlan,
  regenerateTrainingPlan,
} from '../../services/trainingPlan';
import { PlanBuildingLoader } from '../plan/PlanBuildingLoader';
import { getLocalDatesFromToday, MIN_PLAN_DAYS } from '../../services/routineService';
import type { RoutineContent, DayBlock } from '../../types/routine';
import { getDailyProgress, markActionCompleted, type DailyProgress } from '../../services/engagementService';
import { trackAppOpenMilestones, trackEvent } from '../../services/analyticsService';
import { getDailyVerseForCalendarDay } from '../../data/dailyPrayerGuideCalendar';
import { getGuestProgressUserId } from '../../services/guestProgressUserId';
function localDayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getInitialSelectedDate(routine: RoutineContent | null): string | null {
  if (!routine?.days?.length) return null;
  const todayIso = localDayKey();
  return routine.days.find((x) => x.date === todayIso)?.date || routine.days[0]?.date || null;
}

function getWeekdayShort(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString([], { weekday: 'short' });
}

function getWeekdayLong(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString([], { weekday: 'long' });
}

function formatWeekRange(days: DayBlock[]): string {
  if (!days.length) return '';
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const a = new Date(`${sorted[0].date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const b = new Date(`${sorted[sorted.length - 1].date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `${a} — ${b}`;
}

/** Full training calendar (race → horizon) or a single week when the plan is week-only. */
function formatPlanSummary(days: DayBlock[]): string {
  if (!days.length) return '';
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length <= 7) return formatWeekRange(sorted);
  const a = new Date(`${sorted[0].date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const b = new Date(`${sorted[sorted.length - 1].date}T12:00:00`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return `${a} — ${b} · ${sorted.length} days`;
}

function pillarsForDay(day: DayBlock): Array<'scripture' | 'prayer' | 'workout'> {
  const list: Array<'scripture' | 'prayer' | 'workout'> = [];
  if (day.scripture) {
    list.push('scripture');
    list.push('prayer');
  }
  if (day.movement) list.push('workout');
  return list;
}

function workoutPillarDone(day: DayBlock, p: DailyProgress): boolean {
  if (!day.movement) return true;
  if (day.movement.rest) return true;
  return p.workout_completed;
}

function countDonePillars(day: DayBlock, p: DailyProgress | null): number {
  if (!p) return 0;
  let n = 0;
  if (day.scripture && p.scripture_completed) n++;
  if (day.scripture && p.prayer_completed) n++;
  if (day.movement && workoutPillarDone(day, p)) n++;
  return n;
}

function isDayComplete(day: DayBlock, p: DailyProgress | null): boolean {
  const pillars = pillarsForDay(day);
  if (!pillars.length || !p) return false;
  for (const key of pillars) {
    if (key === 'scripture' && !p.scripture_completed) return false;
    if (key === 'prayer' && !p.prayer_completed) return false;
    if (key === 'workout' && !workoutPillarDone(day, p)) return false;
  }
  return true;
}

export default function ScheduleTab() {
  const router = useRouter();
  const { user, isGuest } = useAuth();
  const { darkGlass } = useAppTheme();
  const styles = useMemo(() => buildStyles(), []);

  const [routine, setRoutine] = useState<{ content: RoutineContent } | null>(null);
  const [loading, setLoading] = useState(true);
  /** Full-screen plan loader while pull-to-refresh regenerates (hides stale or fallback strip). */
  const [planRegenerating, setPlanRegenerating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [todayProgress, setTodayProgress] = useState<DailyProgress | null>(null);
  const [progressByDate, setProgressByDate] = useState<Record<string, DailyProgress>>({});
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [guestProgressUid, setGuestProgressUid] = useState<string | null>(null);

  const progressUserId = user?.id ?? guestProgressUid;
  const verseOfDay = useMemo(() => getDailyVerseForCalendarDay(localDayKey()), []);

  useEffect(() => {
    if (!isGuest) {
      setGuestProgressUid(null);
      return;
    }
    if (user?.id) {
      setGuestProgressUid(null);
      return;
    }
    void getGuestProgressUserId().then(setGuestProgressUid);
  }, [isGuest, user?.id]);

  /** Only fetch progress for the current Mon–Sun strip + selected day (not all 90+ plan days — avoids huge parallel load). */
  const refreshProgressForWeek = useCallback(async () => {
    const days = routine?.content?.days ?? [];
    if (!days.length || !progressUserId) {
      setProgressByDate({});
      return;
    }
    const byDate = new Map(days.map((d) => [d.date, d]));
    const week = getWeekMondayToSunday();
    const toFetch = new Set<string>();
    for (const iso of week) {
      if (byDate.has(iso)) toFetch.add(iso);
    }
    if (selectedDate && byDate.has(selectedDate)) toFetch.add(selectedDate);
    const dateList = [...toFetch];
    const entries = await Promise.all(dateList.map((date) => getDailyProgress(progressUserId, date)));
    setProgressByDate((prev) => {
      const next = { ...prev };
      dateList.forEach((date, i) => {
        next[date] = entries[i];
      });
      return next;
    });
    const idx = selectedDate ? dateList.indexOf(selectedDate) : -1;
    const cur = idx >= 0 ? entries[idx] : entries[0];
    setTodayProgress(cur ?? null);
  }, [progressUserId, routine?.content?.days, selectedDate]);

  const loadRoutine = async () => {
    setLoading(true);
    try {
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
        setRoutine({ content });
        setSelectedDate(getInitialSelectedDate(content));
        return;
      }
      const normalized = await getUserTrainingPlan(user.id);
      setRoutine(normalized ? { content: normalized } : null);
      setSelectedDate(getInitialSelectedDate(normalized));
    } catch (e) {
      console.warn('ScheduleTab loadRoutine', e);
      setRoutine(null);
      setSelectedDate(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRoutine();
  }, [user?.id, isGuest]);

  const allDays = routine?.content?.days || [];

  const { weekIsos, weekStripDays } = useMemo(() => {
    const week = getWeekMondayToSunday();
    const byDate = new Map(allDays.map((d) => [d.date, d]));
    return { weekIsos: week, weekStripDays: week.map((iso) => byDate.get(iso) ?? null) };
  }, [allDays]);

  useEffect(() => {
    if (!allDays.length) return;
    if (!selectedDate || !allDays.some((d) => d.date === selectedDate)) {
      setSelectedDate(allDays[0].date);
    }
  }, [allDays, selectedDate]);

  useEffect(() => {
    void refreshProgressForWeek();
  }, [refreshProgressForWeek, allDays.length, progressUserId]);

  useEffect(() => {
    if (!user?.id || isGuest) return;
    trackAppOpenMilestones(user.id);
  }, [user?.id, isGuest]);

  useFocusEffect(
    useCallback(() => {
      void refreshProgressForWeek();
    }, [refreshProgressForWeek])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    if (user?.id && !isGuest) {
      setPlanRegenerating(true);
    }
    try {
      if (user?.id && !isGuest) {
        const normalized = await regenerateTrainingPlan(user.id);
        setRoutine(normalized ? { content: normalized } : null);
        setSelectedDate(getInitialSelectedDate(normalized));
      } else {
        await loadRoutine();
      }
      await refreshProgressForWeek();
    } finally {
      setRefreshing(false);
      setPlanRegenerating(false);
    }
  };

  const markScriptureDone = async () => {
    if (!progressUserId || !selectedDate) return;
    const updated = await markActionCompleted(progressUserId, 'scripture', selectedDate);
    setTodayProgress(updated);
    setProgressByDate((prev) => ({ ...prev, [selectedDate]: updated }));
    await refreshProgressForWeek();
  };

  const markPrayerDone = async () => {
    if (!progressUserId || !selectedDate) return;
    const updated = await markActionCompleted(progressUserId, 'prayer', selectedDate);
    setTodayProgress(updated);
    setProgressByDate((prev) => ({ ...prev, [selectedDate]: updated }));
    await refreshProgressForWeek();
  };

  const markWorkoutDone = async () => {
    if (!progressUserId || !selectedDate) return;
    const cur = progressByDate[selectedDate] ?? todayProgress;
    if (cur?.workout_completed) return;
    const updated = await markActionCompleted(progressUserId, 'workout', selectedDate);
    setTodayProgress(updated);
    setProgressByDate((prev) => ({ ...prev, [selectedDate]: updated }));
    if (user?.id && !isGuest) {
      void trackEvent(user.id, 'workout_logged', { date: selectedDate, source: 'today_schedule' });
    }
    await refreshProgressForWeek();
  };

  const day = selectedDate ? (allDays.find((item) => item.date === selectedDate) as DayBlock | undefined) : undefined;
  const progressForSelected = selectedDate ? progressByDate[selectedDate] ?? todayProgress : todayProgress;
  const pillars = day ? pillarsForDay(day) : [];
  const donePillars = day && progressForSelected ? countDonePillars(day, progressForSelected) : 0;
  const pillarTotal = pillars.length || 1;
  const pillarRatio = Math.min(1, donePillars / pillarTotal);
  const selectedDayComplete =
    day && progressForSelected ? isDayComplete(day, progressForSelected) : false;

  /** Completion for the current calendar week only (Mon–Sun strip). */
  const weekCompleteCount = useMemo(() => {
    let c = 0;
    let total = 0;
    for (const d of weekStripDays) {
      if (!d) continue;
      total++;
      const p = progressByDate[d.date];
      if (isDayComplete(d, p ?? null)) c++;
    }
    return { c, total };
  }, [weekStripDays, progressByDate]);

  const selectDay = async (date: string) => {
    setSelectedDate(date);
    const p = progressByDate[date];
    if (p) setTodayProgress(p);
    else if (progressUserId) {
      const row = await getDailyProgress(progressUserId, date);
      setTodayProgress(row);
    }
    if (user?.id && !isGuest) {
      await trackEvent(user.id, 'home_day_selected', { date });
    }
  };

  const onStartDay = () => {
    if (!day) {
      router.push('/(tabs)/daily-start');
      return;
    }
    router.push({ pathname: '/(tabs)/daily-start', params: { date: day.date } });
  };

  /** Signed-in account or guest with a stable local progress id — can record checklist taps and Daily Start marks. */
  const canRecordProgress = !!progressUserId;

  if (loading || planRegenerating) {
    return (
      <View style={[styles.planScene, styles.centered]}>
        <PlanBuildingLoader />
      </View>
    );
  }

  if (routine?.content && isFallbackPlan(routine.content) && !isGuest) {
    return (
      <View style={styles.planScene}>
        <ScrollView
          contentContainerStyle={styles.emptyWrap}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={darkGlass.screenAccent} />}
        >
          <MaterialCommunityIcons name="cloud-alert-outline" size={44} color={darkGlass.screenAccentLight} style={{ alignSelf: 'center', marginBottom: 16 }} />
          <Text style={[styles.emptyTitle, { color: darkGlass.textPrimary }]}>Plan didn&apos;t load</Text>
          <Text style={[styles.emptyBody, { color: darkGlass.textMuted }]}>
            We couldn&apos;t build your personalized calendar this time. Pull to refresh or try again — nothing&apos;s wrong with your account.
          </Text>
          {user && !isGuest && (
            <TouchableOpacity
              style={[styles.emptyBtn, { backgroundColor: darkGlass.screenAccent }]}
              onPress={onRefresh}
              disabled={refreshing || planRegenerating}
            >
              <Text style={[styles.emptyBtnText, { color: '#0a0a0c' }]}>{refreshing ? 'Trying…' : 'Try again'}</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>
    );
  }

  if (!day || !allDays.length) {
    return (
      <View style={styles.planScene}>
        <ScrollView contentContainerStyle={styles.emptyWrap} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={darkGlass.screenAccent} />}>
          <Text style={[styles.emptyTitle, { color: darkGlass.textPrimary }]}>No week yet</Text>
          <Text style={[styles.emptyBody, { color: darkGlass.textMuted }]}>
            Build a week to see your rhythm, verse of the day, and plan by day.
          </Text>
          {user && !isGuest && (
            <TouchableOpacity style={[styles.emptyBtn, { backgroundColor: darkGlass.screenAccent }]} onPress={onRefresh} disabled={refreshing}>
              <Text style={[styles.emptyBtnText, { color: darkGlass.textPrimary }]}>{refreshing ? '…' : 'Build week'}</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.planScene}>
      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={[styles.planScrollContent, { paddingTop: spacing.xs }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={darkGlass.screenAccent} />}
      >
        {/* Verse of the day */}
        <View style={[styles.votdCard, { backgroundColor: darkGlass.cardSurfaceStrong, borderColor: darkGlass.border }]}>
          <LinearGradient
            colors={['rgba(140, 190, 224, 0.95)', darkGlass.screenAccent, 'rgba(45, 62, 82, 0.98)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.votdVisual}
          >
            <MaterialCommunityIcons name="book-open-page-variant" size={30} color="#FFFFFF" />
          </LinearGradient>
          <View style={styles.votdTextCol}>
            <Text style={[styles.votdKicker, { color: darkGlass.textMuted }]}>Verse of the day</Text>
            <Text style={[styles.votdRef, { color: darkGlass.screenAccentLight }]} numberOfLines={2}>
              {verseOfDay.ref} · NIV
            </Text>
          </View>
        </View>

        {/* Week summary */}
        <View style={[styles.weekRow, { borderColor: darkGlass.border }]}>
          <View style={styles.weekRowLeft}>
            <MaterialCommunityIcons name="calendar-month-outline" size={20} color={darkGlass.screenAccentLight} />
            <Text style={[styles.weekRange, { color: darkGlass.textPrimary }]} numberOfLines={2}>
              {formatPlanSummary(allDays)}
            </Text>
          </View>
          <Text style={[styles.weekComplete, { color: darkGlass.screenAccent }]}>
            {weekCompleteCount.total > 0
              ? `${weekCompleteCount.c}/${weekCompleteCount.total} this week`
              : '—'}
          </Text>
        </View>

        <Pressable
          onPress={() => router.push('/training-plan')}
          style={({ pressed }) => [
            styles.planBtn,
            { borderColor: darkGlass.screenAccent, backgroundColor: darkGlass.cardSurface, opacity: pressed ? 0.9 : 1 },
          ]}
          accessibilityRole="button"
          accessibilityLabel="View full week training plan"
        >
          <MaterialCommunityIcons name="clipboard-text-outline" size={20} color={darkGlass.screenAccentLight} />
          <Text style={[styles.planBtnText, { color: darkGlass.textPrimary }]}>Full plan</Text>
          <MaterialCommunityIcons name="chevron-right" size={22} color={darkGlass.textMuted} />
        </Pressable>

        {/* Schedule card for selected day — one surface: weekday header + tasks + Start */}
        <View style={[styles.scheduleCard, { borderColor: darkGlass.screenAccent }]}>
          <LinearGradient
            colors={['rgba(120, 171, 207, 0.55)', 'rgba(40, 55, 72, 0.92)', 'rgba(12, 14, 18, 0.97)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.45, y: 1 }}
            style={styles.scheduleCardGradient}
          >
            <View style={styles.scheduleHeader}>
              <View style={styles.scheduleHeaderBottom}>
                <View style={styles.headerWeekStrip}>
                  {weekStripDays.map((d, idx) => {
                    const iso = weekIsos[idx];
                    if (!d) {
                      return (
                        <View key={`hdr-${iso}`} style={styles.headerWeekPill}>
                          <Text style={[styles.headerWeekDow, { opacity: 0.35 }]}>{getWeekdayShort(iso)}</Text>
                          <View style={styles.headerWeekDoneSpacer} />
                        </View>
                      );
                    }
                    const sel = d.date === selectedDate;
                    const p = progressByDate[d.date];
                    const done = isDayComplete(d, p ?? null);
                    return (
                      <Pressable
                        key={`hdr-${d.date}`}
                        onPress={() => void selectDay(d.date)}
                        hitSlop={4}
                        style={styles.headerWeekPill}
                      >
                        <Text style={[styles.headerWeekDow, sel && styles.headerWeekDowSelected]}>{getWeekdayShort(d.date)}</Text>
                        {done ? (
                          <Ionicons name="checkmark-circle" size={10} color="rgba(102, 198, 163, 0.95)" style={{ marginTop: 1 }} />
                        ) : (
                          <View style={styles.headerWeekDoneSpacer} />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={styles.scheduleWeekday}>{getWeekdayLong(day.date)}</Text>
              </View>
            </View>

            <View style={[styles.scheduleBody, { backgroundColor: 'rgba(5, 7, 10, 0.42)' }]}>
              <View style={styles.scheduleProgressRow}>
                <Text style={[styles.scheduleProgressLabel, { color: darkGlass.textMuted }]}>
                  {donePillars}/{pillarTotal} complete
                </Text>
              </View>
              <View style={[styles.progressTrack, { backgroundColor: 'rgba(255,255,255,0.1)' }]}>
                <View style={[styles.progressFill, { width: `${pillarRatio * 100}%`, backgroundColor: darkGlass.screenAccent }]} />
              </View>

              {day.scripture ? (
                <Pressable
                  style={[styles.checkRow, styles.checkRowPillar]}
                  onPress={() => {
                    if (!canRecordProgress || progressForSelected?.scripture_completed) return;
                    void markScriptureDone();
                  }}
                >
                  <Ionicons
                    style={styles.checkRowIcon}
                    name={progressForSelected?.scripture_completed ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={progressForSelected?.scripture_completed ? '#66C6A3' : darkGlass.textMuted}
                  />
                  <View style={styles.checkCopy}>
                    <Text style={[styles.checkTitlePillar, { color: darkGlass.textMuted }]}>Word</Text>
                    <Text style={[styles.checkSubPillar, { color: darkGlass.screenAccentLight }]} numberOfLines={2}>
                      {day.scripture.passage}
                    </Text>
                  </View>
                  <MaterialCommunityIcons
                    name="book-open-variant"
                    size={18}
                    color={darkGlass.screenAccentLight}
                    style={styles.checkRowEndIcon}
                  />
                </Pressable>
              ) : null}

              {day.scripture ? (
                <Pressable
                  style={[styles.checkRow, styles.checkRowPillar]}
                  onPress={() => {
                    if (!canRecordProgress || progressForSelected?.prayer_completed) return;
                    void markPrayerDone();
                  }}
                >
                  <Ionicons
                    style={styles.checkRowIcon}
                    name={progressForSelected?.prayer_completed ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={progressForSelected?.prayer_completed ? '#66C6A3' : darkGlass.textMuted}
                  />
                  <View style={styles.checkCopy}>
                    <Text style={[styles.checkTitlePillar, { color: darkGlass.textMuted }]}>Prayer guide</Text>
                    <Text style={[styles.checkSubPillar, { color: darkGlass.screenAccentLight }]} numberOfLines={3}>
                      Verse, bullet prompts, then movement
                    </Text>
                  </View>
                  <MaterialCommunityIcons
                    name="hands-pray"
                    size={18}
                    color={darkGlass.screenAccentLight}
                    style={styles.checkRowEndIcon}
                  />
                </Pressable>
              ) : null}

              {day.movement ? (
                <Pressable
                  style={[styles.checkRow, styles.checkRowPillar]}
                  onPress={() => {
                    if (day.movement?.rest) return;
                    if (canRecordProgress && !progressForSelected?.workout_completed) void markWorkoutDone();
                  }}
                  disabled={!!day.movement?.rest}
                >
                  <Ionicons
                    style={styles.checkRowIcon}
                    name={progressForSelected?.workout_completed || day.movement.rest ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={progressForSelected?.workout_completed || day.movement.rest ? '#66C6A3' : darkGlass.textMuted}
                  />
                  <View style={styles.checkCopy}>
                    <Text style={[styles.checkTitlePillar, { color: darkGlass.textMuted }]}>Run</Text>
                    <Text
                      style={[styles.checkSubPillar, { color: darkGlass.screenAccentLight }]}
                      numberOfLines={day.movement.rest ? 1 : 2}
                    >
                      {day.movement.rest ? 'Rest day' : movementHeadline(day)}
                    </Text>
                  </View>
                  <Ionicons
                    name="flash-outline"
                    size={18}
                    color={darkGlass.screenAccentLight}
                    style={styles.checkRowEndIcon}
                  />
                </Pressable>
              ) : null}

              <TouchableOpacity
                style={[styles.startBtn, { backgroundColor: darkGlass.screenAccent }]}
                onPress={onStartDay}
                activeOpacity={0.9}
                accessibilityLabel={selectedDayComplete ? 'Restart Daily Start' : 'Start Daily Start'}
              >
                <Text style={[styles.startBtnText, { color: darkGlass.textPrimary }]}>
                  {selectedDayComplete ? 'Restart' : 'Start'}
                </Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </View>
      </ScrollView>
    </View>
  );
}

function movementHeadline(day: DayBlock): string {
  if (day.movement?.rest) return 'Rest & recovery';
  return day.movement?.title || day.movement?.type || 'Run';
}

function buildStyles() {
  return StyleSheet.create({
    planScene: { flex: 1, backgroundColor: 'transparent', overflow: 'hidden' },
    planScrollContent: {
      paddingBottom: 100,
      paddingHorizontal: spacing.lg,
      backgroundColor: 'transparent',
    },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    mainScroll: { flex: 1 },
    emptyWrap: { padding: 24, paddingTop: 48, alignItems: 'center' },
    emptyTitle: { fontSize: 22, fontWeight: '700', marginBottom: 8 },
    emptyBody: { fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 20 },
    emptyBtn: { paddingHorizontal: 24, paddingVertical: 14, borderRadius: 14 },
    emptyBtnText: { fontWeight: '600', fontSize: 16 },
    votdCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      borderRadius: 18,
      borderWidth: 1,
      paddingVertical: 12,
      paddingHorizontal: 16,
      marginBottom: 6,
    },
    votdVisual: {
      width: 60,
      height: 60,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.22,
      shadowRadius: 10,
      elevation: 5,
    },
    votdTextCol: { flex: 1, minWidth: 0 },
    votdKicker: {
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 1.2,
      textTransform: 'uppercase',
      marginBottom: 4,
    },
    votdRef: { fontSize: 21, fontWeight: '800', letterSpacing: -0.4, lineHeight: 26 },
    weekRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 6,
      paddingHorizontal: 4,
      marginBottom: 6,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    weekRowLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
    weekRange: { fontSize: 14, fontWeight: '600', flex: 1 },
    weekComplete: { fontSize: 12, fontWeight: '800', letterSpacing: 0.6 },
    planBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: 14,
      borderWidth: 1,
      marginBottom: 10,
    },
    planBtnText: { flex: 1, fontSize: 15, fontWeight: '800' },
    scheduleCard: {
      borderRadius: 16,
      borderWidth: 1.5,
      overflow: 'hidden',
      marginBottom: 6,
    },
    scheduleCardGradient: {
      width: '100%',
    },
    scheduleHeader: {
      height: 88,
      justifyContent: 'flex-end',
      paddingHorizontal: 14,
      paddingBottom: 8,
    },
    scheduleHeaderBottom: { width: '100%', zIndex: 1 },
    headerWeekStrip: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4,
      paddingRight: 2,
    },
    headerWeekPill: { flex: 1, alignItems: 'center', minWidth: 0 },
    headerWeekDow: {
      fontSize: 9,
      fontWeight: '700',
      color: 'rgba(255,255,255,0.42)',
      textAlign: 'center',
    },
    headerWeekDowSelected: { color: '#fff', fontSize: 10 },
    headerWeekDoneSpacer: { height: 11, marginTop: 1 },
    scheduleWeekday: {
      fontSize: 22,
      fontWeight: '800',
      color: '#fff',
      letterSpacing: -0.4,
      zIndex: 1,
    },
    scheduleBody: { padding: 10, paddingTop: 12 },
    scheduleProgressRow: { marginBottom: 4 },
    scheduleProgressLabel: { fontSize: 12, fontWeight: '600' },
    progressTrack: { height: 4, borderRadius: 999, overflow: 'hidden', marginBottom: 8 },
    progressFill: { height: '100%', borderRadius: 999 },
    checkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 7,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: 'rgba(255,255,255,0.08)',
    },
    /** Word + Prayer guide: same vertical rhythm and type scale as Verse of the day card. */
    checkRowPillar: {
      alignItems: 'flex-start',
      paddingTop: 8,
      paddingBottom: 8,
    },
    checkRowIcon: { marginTop: 4 },
    checkRowEndIcon: { marginTop: 4 },
    checkCopy: { flex: 1, minWidth: 0 },
    checkTitlePillar: {
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 1,
      textTransform: 'uppercase',
      marginBottom: 5,
    },
    checkSubPillar: {
      fontSize: 15,
      fontWeight: '800',
      letterSpacing: -0.3,
      lineHeight: 20,
    },
    startBtn: {
      marginTop: 4,
      paddingVertical: 12,
      borderRadius: 12,
      alignItems: 'center',
    },
    startBtnText: { fontSize: 15, fontWeight: '800' },
  });
}
