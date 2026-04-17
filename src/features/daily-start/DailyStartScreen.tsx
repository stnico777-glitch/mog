/**
 * Daily Start — verse → prayer guide → movement audio → done.
 * Global mini player (GuidedAudioBar) handles bottom chrome; workout step uses Listen and run → Run tab.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Pressable,
  Animated,
  useWindowDimensions,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../../contexts/AuthContext';
import { useTabVisibility } from '../../contexts/TabVisibilityContext';
import { useAppTheme, spacing } from '../../theme';
import { APP_NAME } from '../../config/env';
import { type PrayerVerse } from '../../data/prayerLockVerses';
import { getDailyVerseForCalendarDay, getPrayerGuideForDay } from '../../data/dailyPrayerGuideCalendar';
import { getLocalDatesFromToday, MIN_PLAN_DAYS } from '../../services/routineService';
import { getUserTrainingPlan, isFallbackPlan } from '../../services/trainingPlan';
import { PlanBuildingLoader } from '../../components/plan/PlanBuildingLoader';
import type { RoutineContent, DayBlock, MovementBlock } from '../../types/routine';
import { markActionCompleted } from '../../services/engagementService';
import { getGuestProgressUserId } from '../../services/guestProgressUserId';
import { AudioCoverArt } from '../../components/audio/AudioCoverArt';
import { trackEvent } from '../../services/analyticsService';
import { AUDIO_CATALOG, type AudioCatalogItem, resolveAudioPlaybackSource } from '../../services/audioCatalog';
import { isGuidedAudioNativeAvailable } from '../../services/guidedAudioPlayback';
import { useGuidedAudioBarOptional } from '../../contexts/GuidedAudioBarContext';

type Step = 'verse' | 'prayer' | 'workout' | 'done';

const TYPEWRITER_MS = 34;
const TYPEWRITER_RUSH_MS = 8;
const TYPEWRITER_RUSH_CHARS = 5;
const IMMERSIVE_BG = ['#050507', '#0c1218', '#141c24'] as const;
/** Verse + prayer steps share this top inset so body copy starts on the same vertical line. */
const IMMERSIVE_CONTENT_TOP_EXTRA = 32;

function localDayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Expo Router may pass search params as `string | string[]` — wrong shape used to fall back to “today” and write progress to the wrong day. */
function resolveProgressDateKey(params: { date?: string | string[] }): string {
  const raw = params.date;
  const s = Array.isArray(raw) ? raw[0] : raw;
  if (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return localDayKey();
}

function pickWorkoutAudio(movement: MovementBlock | undefined): AudioCatalogItem {
  if (!movement || movement.rest) {
    return AUDIO_CATALOG.find((t) => t.id === 'audio-cast-out-anxiety') ?? AUDIO_CATALOG[0];
  }
  const t = (movement.type || '').toLowerCase();
  const title = (movement.title || '').toLowerCase();
  if (t.includes('cardio') || t.includes('run') || title.includes('run')) {
    return AUDIO_CATALOG.find((x) => x.id === 'audio-i-am-wise') ?? AUDIO_CATALOG[0];
  }
  if (t.includes('strength') || t.includes('lift') || title.includes('lift')) {
    return AUDIO_CATALOG.find((x) => x.id === 'audio-i-am-disciplined') ?? AUDIO_CATALOG[0];
  }
  return AUDIO_CATALOG.find((x) => x.id === 'audio-i-am-wise') ?? AUDIO_CATALOG[0];
}

function formatMs(ms: number): string {
  if (!ms || ms < 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function verseTypeString(verse: PrayerVerse) {
  return `Verse of the day\n\n${verse.ref}\n\n${verse.text}`;
}

// --- Verse ---

function VerseTypewriterScreen({
  verse,
  textPrimary,
  accent,
  topInset,
  bottomInset,
  onContinue,
}: {
  verse: PrayerVerse;
  textPrimary: string;
  accent: string;
  topInset: number;
  bottomInset: number;
  onContinue: () => void;
}) {
  const full = useMemo(() => verseTypeString(verse), [verse]);
  const [index, setIndex] = useState(0);
  const [typingDone, setTypingDone] = useState(false);
  const [rushTyping, setRushTyping] = useState(false);
  const btnOpacity = useRef(new Animated.Value(0)).current;
  const typedEndRef = useRef(false);

  useEffect(() => {
    setIndex(0);
    setTypingDone(false);
    setRushTyping(false);
    typedEndRef.current = false;
    btnOpacity.setValue(0);
  }, [verse, btnOpacity]);

  useEffect(() => {
    if (full.length === 0) return;
    if (index >= full.length) {
      if (!typedEndRef.current) {
        typedEndRef.current = true;
        setTypingDone(true);
        Animated.timing(btnOpacity, { toValue: 1, duration: 420, useNativeDriver: true }).start();
      }
      return;
    }
    const delay = rushTyping ? TYPEWRITER_RUSH_MS : TYPEWRITER_MS;
    const step = rushTyping ? TYPEWRITER_RUSH_CHARS : 1;
    const t = setTimeout(() => {
      setIndex((i) => {
        const next = Math.min(i + step, full.length);
        if (step === 1 && next > 0 && next % 3 === 0 && next < full.length) {
          try {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          } catch {
            /* ignore */
          }
        }
        return next;
      });
    }, delay);
    return () => clearTimeout(t);
  }, [index, full, full.length, btnOpacity, rushTyping]);

  const shown = full.slice(0, index);

  return (
    <LinearGradient colors={[...IMMERSIVE_BG]} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill}>
      <ScrollView
        style={verseStyles.scroll}
        contentContainerStyle={[
          verseStyles.scrollInner,
          { paddingTop: topInset + IMMERSIVE_CONTENT_TOP_EXTRA, paddingBottom: bottomInset + 28 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onTouchStart={() => setRushTyping(true)}
        onTouchEnd={() => setRushTyping(false)}
        onTouchCancel={() => setRushTyping(false)}
      >
        <View style={verseStyles.typeMeasureWrap}>
          {/* Full verse invisibly reserves final layout so typing does not shift vertically */}
          <Text style={[verseStyles.typeBlock, verseStyles.typeMeasureGhost, { color: textPrimary }]} accessible={false}>
            {full}
          </Text>
          <Text style={[verseStyles.typeBlock, verseStyles.typeVisible, { color: textPrimary }]}>{shown}</Text>
        </View>
      </ScrollView>
      {typingDone ? (
        <Animated.View style={[verseStyles.footer, { paddingBottom: bottomInset + 16, opacity: btnOpacity }]}>
          <TouchableOpacity
            style={[verseStyles.continueBtn, { backgroundColor: accent }]}
            onPress={() => {
              try {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              } catch {
                /* ignore */
              }
              onContinue();
            }}
            activeOpacity={0.9}
          >
            <Text style={[verseStyles.continueLabel, { color: textPrimary }]}>Next</Text>
            <Ionicons name="arrow-forward" size={22} color={textPrimary} />
          </TouchableOpacity>
        </Animated.View>
      ) : null}
    </LinearGradient>
  );
}

const verseStyles = StyleSheet.create({
  scroll: { flex: 1 },
  scrollInner: { flexGrow: 1, paddingHorizontal: 28, justifyContent: 'flex-start', minHeight: 360 },
  typeMeasureWrap: { width: '100%', position: 'relative' },
  typeBlock: { fontSize: 22, lineHeight: 34, fontWeight: '600' },
  typeMeasureGhost: { opacity: 0 },
  typeVisible: { position: 'absolute', left: 0, right: 0, top: 0 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 28, alignItems: 'center', gap: 10 },
  continueBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 16, paddingHorizontal: 28, borderRadius: 999 },
  continueLabel: { fontSize: 17, fontWeight: '800' },
});

const prayerStyles = StyleSheet.create({
  /** Matches `verseStyles.typeBlock` (verse of the day body). */
  kicker: {
    fontSize: 22,
    lineHeight: 34,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginBottom: 14,
  },
  intro: { fontSize: 22, lineHeight: 34, fontWeight: '600', marginBottom: 22 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 16 },
  /** Same typography as verse body — bullet was heavier and read as a different font. */
  bulletText: { flex: 1 },
});

function PrayerGuideScreen({
  intro,
  steps,
  textPrimary,
  textMuted,
  accent,
  topInset,
  bottomInset,
  onContinue,
}: {
  intro: string;
  steps: [string, string, string];
  textPrimary: string;
  textMuted: string;
  accent: string;
  topInset: number;
  bottomInset: number;
  onContinue: () => void;
}) {
  return (
    <LinearGradient colors={[...IMMERSIVE_BG]} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill}>
      <ScrollView
        style={verseStyles.scroll}
        contentContainerStyle={[
          verseStyles.scrollInner,
          { paddingTop: topInset + IMMERSIVE_CONTENT_TOP_EXTRA, paddingBottom: bottomInset + 100 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={[prayerStyles.kicker, { color: textMuted }]}>PRAYER GUIDE</Text>
        <Text style={[prayerStyles.intro, { color: textPrimary }]}>{intro}</Text>
        {steps.map((line, i) => (
          <View key={i} style={prayerStyles.bulletRow}>
            <Text style={[verseStyles.typeBlock, { color: accent }]}>•</Text>
            <Text style={[verseStyles.typeBlock, prayerStyles.bulletText, { color: textPrimary }]}>{line}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={[verseStyles.footer, { paddingBottom: bottomInset + 16 }]}>
        <TouchableOpacity
          style={[verseStyles.continueBtn, { backgroundColor: accent }]}
          onPress={() => {
            try {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            } catch {
              /* ignore */
            }
            onContinue();
          }}
          activeOpacity={0.9}
        >
          <Text style={[verseStyles.continueLabel, { color: textPrimary }]}>Next</Text>
          <Ionicons name="arrow-forward" size={22} color={textPrimary} />
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}

// --- Main screen ---

export default function DailyStartScreen() {
  const router = useRouter();
  const navigation = useNavigation<{ setOptions: (o: Record<string, unknown>) => void }>();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const { setHideTabBar } = useTabVisibility();
  const { width: windowWidth } = useWindowDimensions();
  const { darkGlass } = useAppTheme();
  const { user, isGuest } = useAuth();
  const params = useLocalSearchParams<{ date?: string | string[] }>();
  const dateKey = resolveProgressDateKey(params);

  const resolveProgressUserId = useCallback(async () => {
    if (user?.id) return user.id;
    if (isGuest) return getGuestProgressUserId();
    return null;
  }, [user?.id, isGuest]);

  const [loading, setLoading] = useState(true);
  const [planFallback, setPlanFallback] = useState(false);
  const [day, setDay] = useState<DayBlock | null>(null);
  const [step, setStep] = useState<Step>('verse');

  const immersiveFade = useRef(new Animated.Value(1)).current;
  const workoutFade = useRef(new Animated.Value(1)).current;

  const guidedBar = useGuidedAudioBarOptional();
  /** Only auto-complete once per mount; replays can finish without duplicating marks/step. */
  const dailyAutoCompleteFromTrackRef = useRef(false);

  const immersive = step === 'verse' || step === 'prayer';
  /** Tab bar only on workout / done; verse + prayer guide stay full-screen. */
  const bottomLayoutInset = insets.bottom + (immersive ? 0 : tabBarHeight);

  useFocusEffect(
    useCallback(() => {
      return () => {
        setHideTabBar(false);
      };
    }, [setHideTabBar])
  );

  useEffect(() => {
    setHideTabBar(immersive);
  }, [immersive, setHideTabBar]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: !immersive,
      title: 'Start',
      headerBackTitle: 'Schedule',
      headerStyle: immersive ? undefined : { backgroundColor: '#050507' },
      headerTintColor: immersive ? undefined : '#FFFFFF',
      headerTitleStyle: immersive ? undefined : { color: '#FFFFFF', fontWeight: '700' },
      headerShadowVisible: false,
    });
  }, [navigation, immersive]);

  useEffect(() => {
    setStep('verse');
    immersiveFade.setValue(1);
    workoutFade.setValue(1);
  }, [dateKey, immersiveFade, workoutFade]);

  useEffect(() => {
    dailyAutoCompleteFromTrackRef.current = false;
  }, [dateKey]);

  const verse: PrayerVerse = useMemo(() => getDailyVerseForCalendarDay(dateKey), [dateKey]);
  const prayerGuide = useMemo(() => getPrayerGuideForDay(dateKey, day), [dateKey, day]);
  const recommended = useMemo(() => pickWorkoutAudio(day?.movement), [day?.movement]);
  const isRest = !!day?.movement?.rest;

  const loadRoutine = useCallback(async () => {
    setLoading(true);
    setPlanFallback(false);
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
        const d = content.days.find((x) => x.date === dateKey) ?? content.days[0];
        setDay(d ?? null);
        setLoading(false);
        return;
      }
      const normalized = await getUserTrainingPlan(user.id);
      if (normalized && isFallbackPlan(normalized) && !isGuest) {
        setPlanFallback(true);
        setDay(null);
        return;
      }
      const d = normalized?.days.find((x) => x.date === dateKey) ?? normalized?.days[0];
      setDay(d ?? null);
    } finally {
      setLoading(false);
    }
  }, [user?.id, dateKey, isGuest]);

  useEffect(() => {
    void loadRoutine();
  }, [loadRoutine]);

  /** Workout only — Word and prayer are marked on verse/prayer steps; this logs movement when audio ends. */
  const persistMarksAfterAudio = useCallback(async () => {
    if (!day) return;
    const uid = await resolveProgressUserId();
    if (!uid) return;
    if (day.movement && !day.movement.rest) await markActionCompleted(uid, 'workout', dateKey);
    if (user?.id && !isGuest) {
      void trackEvent(user.id, 'daily_start_completed', { date: dateKey, rest: isRest });
    }
  }, [resolveProgressUserId, day, dateKey, isRest, user?.id, isGuest]);

  const startRecommended = useCallback(async () => {
    if (!guidedBar) return;
    if (guidedBar.isStartingSession) return;
    if (!isGuidedAudioNativeAvailable()) {
      Alert.alert(
        'Audio not available in this build',
        'This binary does not include guided audio. Run npx expo run:ios (or android) after syncing native deps. You can still tap Listen and run.'
      );
      return;
    }
    try {
      await guidedBar.startSession({
        meta: {
          title: recommended.title,
          subtitle: 'Daily Start',
          origin: 'daily-start',
          dateKey,
          coverGradient: [...recommended.coverGradient],
        },
        source: resolveAudioPlaybackSource(recommended),
        lockScreen: { title: recommended.title, artist: `${APP_NAME} Daily Start` },
        onDidJustFinish: async () => {
          if (dailyAutoCompleteFromTrackRef.current) return;
          dailyAutoCompleteFromTrackRef.current = true;
          await persistMarksAfterAudio();
          setStep('done');
        },
      });
    } catch {
      Alert.alert('Playback', 'Could not load this track. Try again, or tap Listen and run.');
    }
  }, [guidedBar, recommended, dateKey, persistMarksAfterAudio]);

  const togglePlay = useCallback(async () => {
    if (!guidedBar) return;
    const idleThisDay =
      guidedBar.idleAtEndMeta?.origin === 'daily-start' && guidedBar.idleAtEndMeta.dateKey === dateKey;
    if (idleThisDay) {
      await guidedBar.restart();
      return;
    }
    const matchesThisDay =
      guidedBar.session?.origin === 'daily-start' && guidedBar.session.dateKey === dateKey;
    if (matchesThisDay) {
      await guidedBar.toggle();
      return;
    }
    await startRecommended();
  }, [guidedBar, dateKey, startRecommended]);

  /** Start or resume guided audio, log movement, then open the Run tab (mini player continues). */
  const listenAndRun = useCallback(async () => {
    if (guidedBar && isGuidedAudioNativeAvailable()) {
      const sessionMatches =
        guidedBar.session?.origin === 'daily-start' && guidedBar.session.dateKey === dateKey;
      const idleThisDay =
        guidedBar.idleAtEndMeta?.origin === 'daily-start' && guidedBar.idleAtEndMeta.dateKey === dateKey;
      try {
        if (idleThisDay) {
          await guidedBar.restart();
        } else if (sessionMatches) {
          if (!guidedBar.isPlaying) {
            await guidedBar.toggle();
          }
        } else {
          await startRecommended();
        }
      } catch {
        /* startRecommended surfaces its own alert */
      }
    } else if (!isGuidedAudioNativeAvailable()) {
      Alert.alert(
        'Audio not available in this build',
        'This binary does not include guided audio. Run npx expo run:ios (or android) after syncing native deps. You can still open Run.',
      );
    }
    await persistMarksAfterAudio();
    router.replace('/(tabs)/runs');
  }, [guidedBar, dateKey, persistMarksAfterAudio, router, startRecommended]);

  const sessionMatchesBar =
    guidedBar?.session?.origin === 'daily-start' && guidedBar.session.dateKey === dateKey;
  const idleMatchesDay =
    guidedBar?.idleAtEndMeta?.origin === 'daily-start' && guidedBar.idleAtEndMeta.dateKey === dateKey;
  const barMatchesThisDay = sessionMatchesBar || idleMatchesDay;
  const pendingThisDay =
    guidedBar?.pendingMeta?.origin === 'daily-start' && guidedBar.pendingMeta.dateKey === dateKey;
  const loadingHero = !!guidedBar?.isStartingSession && (!!pendingThisDay || !!sessionMatchesBar);
  const showPause = sessionMatchesBar && guidedBar.isPlaying;
  const showRestartHero = idleMatchesDay;
  const posMs = barMatchesThisDay ? guidedBar.positionMs : 0;
  const durMs = barMatchesThisDay ? guidedBar.durationMs : 0;
  const progress = durMs > 0 ? Math.min(1, posMs / durMs) : 0;
  const playerArtSize = Math.min(272, Math.max(216, windowWidth - spacing.lg * 2 - 24));
  const guidedAudioReady = useMemo(() => isGuidedAudioNativeAvailable(), []);

  const workoutInstruction = isRest
    ? 'Tap Listen and run to start audio and open the Run tab.'
    : 'Tap Listen and run to start audio and open the Run tab — keep listening in the mini player.';

  const onVerseContinue = useCallback(() => {
    void (async () => {
      const uid = await resolveProgressUserId();
      if (uid) {
        await markActionCompleted(uid, 'scripture', dateKey);
      }
      Animated.timing(immersiveFade, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;
        setStep('prayer');
        immersiveFade.setValue(0);
        Animated.timing(immersiveFade, {
          toValue: 1,
          duration: 340,
          useNativeDriver: true,
        }).start();
      });
    })();
  }, [resolveProgressUserId, dateKey, immersiveFade]);

  const onPrayerContinue = useCallback(async () => {
    const uid = await resolveProgressUserId();
    if (uid) {
      await markActionCompleted(uid, 'prayer', dateKey);
    }
    Animated.timing(immersiveFade, {
      toValue: 0,
      duration: 280,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;
      workoutFade.setValue(0);
      setStep('workout');
      Animated.timing(workoutFade, {
        toValue: 1,
        duration: 340,
        useNativeDriver: true,
      }).start();
    });
  }, [resolveProgressUserId, dateKey, immersiveFade, workoutFade]);

  /** Leave Daily Start without stopping guided audio (mini bar keeps the session). */
  const continueToApp = useCallback(() => {
    router.replace('/(tabs)/');
  }, [router]);

  const scrollTopPad = spacing.lg + 8;

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: '#050507' }]}>
        <PlanBuildingLoader compact />
      </View>
    );
  }

  if (planFallback) {
    return (
      <View style={[styles.centered, { backgroundColor: '#050507', paddingHorizontal: 28 }]}>
        <Text style={[styles.fallbackTitle, { color: darkGlass.textPrimary }]}>Plan didn&apos;t load</Text>
        <Text style={[styles.fallbackSub, { color: darkGlass.textMuted }]}>
          Go back to Schedule and pull to refresh, or try again here.
        </Text>
        <TouchableOpacity
          style={[styles.fallbackBtn, { backgroundColor: darkGlass.screenAccent }]}
          onPress={() => void loadRoutine()}
          activeOpacity={0.9}
        >
          <Text style={styles.fallbackBtnLabel}>Try again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!day) {
    return (
      <View style={[styles.centered, { backgroundColor: '#050507' }]}>
        <ActivityIndicator size="large" color={darkGlass.screenAccent} />
      </View>
    );
  }

  if (immersive) {
    return (
      <View style={[styles.root, { backgroundColor: '#050507' }]}>
        <Animated.View style={[styles.root, { opacity: immersiveFade }]}>
          {step === 'verse' ? (
            <VerseTypewriterScreen
              key={`v-${dateKey}`}
              verse={verse}
              textPrimary={darkGlass.textPrimary}
              accent={darkGlass.screenAccent}
              topInset={insets.top}
              bottomInset={bottomLayoutInset}
              onContinue={onVerseContinue}
            />
          ) : (
            <PrayerGuideScreen
              key={`p-${dateKey}`}
              intro={prayerGuide.intro}
              steps={prayerGuide.steps}
              textPrimary={darkGlass.textPrimary}
              textMuted={darkGlass.textMuted}
              accent={darkGlass.screenAccent}
              topInset={insets.top}
              bottomInset={bottomLayoutInset}
              onContinue={() => void onPrayerContinue()}
            />
          )}
        </Animated.View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: '#050507' }]}>
      {/*
        Opaque underlay: animating opacity on the scroll surface would show the tab navigator’s default (gray) background while workoutFade ramps from 0→1 after the verse step.
      */}
      <Animated.View style={[styles.root, { opacity: workoutFade }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            styles.scrollMain,
            step === 'done' ? styles.scrollDone : null,
            {
              paddingTop: step === 'done' ? 0 : scrollTopPad,
              paddingBottom: bottomLayoutInset + 28,
            },
          ]}
          showsVerticalScrollIndicator={false}
        >
        {step === 'workout' ? (
          <View style={styles.workoutStack}>
            <Text style={[styles.sessionTitle, { color: darkGlass.textPrimary }]} numberOfLines={2}>
              {day.movement?.title || day.movement?.type || (isRest ? 'Recovery' : 'Your session')}
            </Text>
            <Text style={[styles.instructions, { color: darkGlass.textMuted }]} numberOfLines={3}>
              {workoutInstruction}
            </Text>
            {!guidedAudioReady ? (
              <View style={[styles.nativeMissingBanner, { borderColor: 'rgba(255, 193, 7, 0.45)', backgroundColor: 'rgba(255, 193, 7, 0.08)' }]}>
                <Ionicons name="warning-outline" size={22} color="#FFC107" />
                <Text style={[styles.nativeMissingText, { color: darkGlass.textPrimary }]}>
                  Audio isn’t in this build. Run <Text style={{ fontWeight: '800' }}>npx expo run:ios</Text>, or tap Listen and
                  run.
                </Text>
              </View>
            ) : null}

            <View style={[styles.playerArtWrap, { width: playerArtSize, height: playerArtSize }]}>
              <AudioCoverArt colors={recommended.coverGradient} style={StyleSheet.absoluteFillObject} />
              <LinearGradient
                colors={['transparent', 'rgba(5,5,7,0.5)']}
                style={StyleSheet.absoluteFillObject}
                pointerEvents="none"
              />
              <Pressable
                onPress={() => void togglePlay()}
                style={[
                  styles.playerPlayMain,
                  { backgroundColor: darkGlass.screenAccent, opacity: guidedAudioReady ? 1 : 0.45 },
                ]}
                disabled={loadingHero || !guidedAudioReady}
                accessibilityRole="button"
                accessibilityLabel={
                  loadingHero ? 'Loading' : showRestartHero ? 'Play again' : showPause ? 'Pause' : 'Play'
                }
              >
                {loadingHero ? (
                  <ActivityIndicator color={darkGlass.textPrimary} />
                ) : (
                  <Ionicons
                    name={showRestartHero ? 'refresh' : showPause ? 'pause' : 'play'}
                    size={36}
                    color={darkGlass.textPrimary}
                    style={{ marginLeft: showPause ? 0 : 4 }}
                  />
                )}
              </Pressable>
            </View>

            <View style={styles.trackBlock}>
              <Text style={[styles.trackTitle, { color: darkGlass.textPrimary }]} numberOfLines={1}>
                {recommended.title}
              </Text>
              <Text style={[styles.trackSub, { color: darkGlass.textMuted }]} numberOfLines={1}>
                {recommended.category} · guided audio
              </Text>
            </View>

            <View style={[styles.progressTrack, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
              <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: darkGlass.screenAccent }]} />
            </View>
            <Text style={[styles.timeRow, { color: darkGlass.textMuted }]}>
              {formatMs(posMs)} / {durMs > 0 ? formatMs(durMs) : recommended.durationLabel}
            </Text>

            <TouchableOpacity
              style={[styles.listenRunBtn, { backgroundColor: darkGlass.screenAccent }]}
              onPress={() => void listenAndRun()}
              activeOpacity={0.9}
              accessibilityRole="button"
              accessibilityLabel="Listen and run — open Run tab; audio keeps playing"
            >
              <Text style={[styles.listenRunBtnText, { color: darkGlass.textPrimary }]}>Listen and run</Text>
            </TouchableOpacity>
            <Pressable
              onPress={continueToApp}
              style={({ pressed }) => [styles.continueToAppBtn, { opacity: pressed ? 0.55 : 0.72 }]}
              accessibilityRole="button"
              accessibilityLabel="Continue to the app; audio keeps playing"
            >
              <View style={styles.continueToAppRow}>
                <Text style={[styles.continueToAppText, { color: darkGlass.textMuted }]}>Continue to app</Text>
                <Ionicons name="arrow-forward" size={16} color={darkGlass.textMuted} style={styles.continueToAppArrow} />
              </View>
            </Pressable>
          </View>
        ) : null}

        {step === 'done' ? (
          <View style={styles.doneStack}>
            <Ionicons name="checkmark-circle" size={56} color="#66C6A3" style={{ marginBottom: 12 }} />
            <Text style={[styles.doneTitle, { color: darkGlass.textPrimary }]}>Well done</Text>
            <Text style={[styles.body, { color: darkGlass.textMuted, textAlign: 'center', maxWidth: 320 }]}>
              {isRest
                ? 'Recovery and the Word are logged for this day. Keep honoring rest.'
                : 'Word and movement are logged for this day. Nice work staying present.'}
            </Text>
            <TouchableOpacity
              style={[
                styles.primaryBtn,
                styles.doneBackToTodayBtn,
                { backgroundColor: darkGlass.screenAccent },
              ]}
              onPress={() => router.replace('/(tabs)/')}
              activeOpacity={0.9}
            >
              <Text style={[styles.primaryBtnText, { color: darkGlass.textPrimary }]}>Back to Schedule</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  fallbackTitle: { fontSize: 20, fontWeight: '800', textAlign: 'center', marginBottom: 10 },
  fallbackSub: { fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 300, marginBottom: 22 },
  fallbackBtn: { paddingVertical: 14, paddingHorizontal: 28, borderRadius: 14 },
  fallbackBtnLabel: { color: '#0a0a0c', fontSize: 16, fontWeight: '800' },
  scroll: { paddingHorizontal: spacing.lg, gap: 16 },
  scrollMain: { flexGrow: 1 },
  /** Center the completion block in the area below the header / above the home indicator. */
  scrollDone: { justifyContent: 'center' },
  body: { fontSize: 15, lineHeight: 22 },
  primaryBtn: { marginTop: 20, paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  /** `stretch` would override parent `alignItems:center` and pin full-width; keep a centered pill. */
  doneBackToTodayBtn: {
    alignSelf: 'center',
    paddingHorizontal: 40,
    width: 320,
    maxWidth: '100%',
  },
  primaryBtnText: { fontSize: 16, fontWeight: '800' },
  workoutStack: { alignItems: 'center', width: '100%', paddingTop: 8 },
  doneStack: { alignItems: 'center', width: '100%', maxWidth: 360, alignSelf: 'center' },
  sessionTitle: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 10,
    textAlign: 'center',
    letterSpacing: -0.4,
    maxWidth: 340,
  },
  instructions: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 20,
    maxWidth: 300,
    fontWeight: '500',
  },
  trackBlock: { alignItems: 'center', marginTop: 4, marginBottom: 14, maxWidth: 320, paddingHorizontal: 8 },
  trackTitle: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  trackSub: { fontSize: 13, fontWeight: '500', marginTop: 4, textAlign: 'center' },
  playerArtWrap: {
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  playerPlayMain: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  listenRunBtn: {
    marginTop: 22,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 14,
    alignItems: 'center',
    alignSelf: 'center',
    minWidth: 200,
  },
  listenRunBtnText: { fontSize: 16, fontWeight: '800' },
  continueToAppBtn: {
    marginTop: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignSelf: 'center',
  },
  continueToAppRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  continueToAppText: { fontSize: 14, fontWeight: '600', letterSpacing: 0.2 },
  continueToAppArrow: { marginTop: 1 },
  nativeMissingBanner: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
    width: '100%',
    maxWidth: 320,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 18,
  },
  nativeMissingText: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  progressTrack: { height: 5, borderRadius: 999, overflow: 'hidden', marginTop: 0, width: '100%', maxWidth: 320 },
  progressFill: { height: '100%', borderRadius: 999 },
  timeRow: { fontSize: 12, fontWeight: '600', marginTop: 6, textAlign: 'center' },
  doneTitle: { fontSize: 26, fontWeight: '800', textAlign: 'center', marginBottom: 8 },
});
