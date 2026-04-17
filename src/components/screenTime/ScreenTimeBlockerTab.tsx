import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import type { ActivitySelectionMetadata } from 'react-native-device-activity';
import {
  AuthorizationStatus,
  onDeviceActivityMonitorEvent,
  getEvents,
} from 'react-native-device-activity';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Alert,
  AppState,
  ActivityIndicator,
  type AppStateStatus,
  Linking,
  Platform,
  Pressable,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppTheme, type AppTheme } from '../../theme';
import { TabBackground, GlassCard, MutedText } from '../tabs/TabThemePrimitives';
import {
  getActiveSession,
  startSession,
  finishSession,
  getThisWeekStats,
  type ActiveFocusSession,
} from '../../services/screenTimeBlockerService';
import { savePrayerNames, hasUnlockedToday, recordDailyUnlock, saveLockedAppIds } from '../../services/prayerLockService';
import { getVerseForLocalDay, type PrayerVerse } from '../../data/prayerLockVerses';
import { DISTRACTION_APPS } from '../../data/distractionApps';
import {
  estimateMinutesFromPulses,
  getSelectionUsagePulsesThisWeek,
  recordSelectionUsagePulse,
  splitSelectionMinutesForCulprits,
  SELECTION_USAGE_PULSE_MINUTES,
} from '../../services/focusSelectionUsageLedger';
import {
  PRAYER_LOCK_SELECTION_ID,
  USAGE_DIGEST_PULSE_EVENT,
  applyPrayerLockNativeProfile,
  getNativeScheduleConfigured,
  liftNativeShieldsAfterPrayer,
  nativePrayerLockBlockingAvailable,
  syncNativeBlocksWithPrayerUnlocked,
} from '../../services/nativePrayerLockBlocking';
import {
  getBrickModeEnabled,
  setBrickModeEnabled,
  getSnoozeEndsAtMs,
  setSnoozeEndsAtMs,
  getInterventionPreset,
  setInterventionPreset,
  getFocusSetupWizardSeen,
  setFocusSetupWizardSeen,
  type InterventionPreset,
} from '../../services/brickModeService';
import {
  BRICK_ALLOWLIST_SELECTION_ID,
  disableStrictBrick,
  enableStrictBrick,
  nativeBrickBlockingAvailable,
  readNativeIsBlockingAll,
  syncBrickShieldToStore,
} from '../../services/nativeBrickBlocking';
const PRESETS = [15, 25, 45, 60] as const;

const FOCUS_SEGMENTS = [
  { key: 'overview', label: 'Overview', icon: 'view-dashboard-outline' as const },
  {
    key: 'options',
    label: 'Options',
    icon: 'shield-lock-outline' as const,
  },
];

/** Brainrot-adjacent: light surfaces + punchy accents (original palette, not a copy of their assets). */
const BR = {
  cream: '#FAF8F4',
  creamBorder: 'rgba(20, 20, 20, 0.08)',
  ink: '#141414',
  inkMuted: '#5A5A5A',
  coral: '#FF6B6B',
  sun: '#FFD54F',
  violet: '#B388FF',
  sky: '#42A5F5',
  mint: '#66C6A3',
  barBlue: '#4FC3F7',
};

const IOSFamilyPickerSheet =
  Platform.OS === 'ios'
    ? (require('react-native-device-activity')
        .DeviceActivitySelectionSheetViewPersisted as ComponentType<{
        familyActivitySelectionId: string;
        includeEntireCategory?: boolean;
        style?: object;
        onSelectionChange?: (e: { nativeEvent: ActivitySelectionMetadata }) => void;
        onDismissRequest?: (e: unknown) => void;
      }>)
    : null;

function localDayString() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatMs(ms: number): string {
  const totalS = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalS / 60);
  const s = totalS % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

type FocusInsightsCulpritRow = {
  id: string;
  label: string;
  minutes: number;
  widthPct: number;
  tint: string;
  icon: string;
};

function FocusInsightsCard({
  darkGlass,
  nativePickMeta,
  selectionUsageMinutes,
  culpritRows,
}: {
  darkGlass: AppTheme['darkGlass'];
  nativePickMeta: ActivitySelectionMetadata | null;
  selectionUsageMinutes: number;
  culpritRows: FocusInsightsCulpritRow[];
}) {
  return (
    <GlassCard style={styles.cardElevated}>
      <Text style={[styles.dashSectionTitle, { color: darkGlass.textPrimary }]}>Pause list split</Text>
      <MutedText style={[styles.dashSectionSub, { color: darkGlass.textMuted }]}>
        Weekly split from Screen Time thresholds (~{SELECTION_USAGE_PULSE_MINUTES}m). Per‑app time isn’t shared with Soul Pace — estimate
        only.
      </MutedText>
      {nativePickMeta && nativePickMeta.applicationCount > 0 ? (
        <View style={[styles.pauseListBanner, { borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurface }]}>
          <MaterialCommunityIcons name="apps" size={18} color={darkGlass.screenAccentLight} />
          <Text style={[styles.pauseListText, { color: darkGlass.textPrimary }]}>
            List · {nativePickMeta.applicationCount} app{nativePickMeta.applicationCount === 1 ? '' : 's'}
            {nativePickMeta.categoryCount > 0
              ? ` · ${nativePickMeta.categoryCount} categor${nativePickMeta.categoryCount === 1 ? 'y' : 'ies'}`
              : ''}
          </Text>
        </View>
      ) : null}
      <View style={styles.culpritTotalRow}>
        <Text style={[styles.culpritTotalLabel, { color: darkGlass.textMuted }]}>Pause list (est.)</Text>
        <Text style={[styles.culpritTotalValue, { color: darkGlass.textPrimary }]}>
          {selectionUsageMinutes}m this week
        </Text>
      </View>
      <View style={styles.culpritList}>
        {culpritRows.map((row) => (
          <View key={row.id} style={styles.culpritRow}>
            <View style={[styles.culpritIcon, { backgroundColor: row.tint + '22' }]}>
              <MaterialCommunityIcons name={row.icon as never} size={18} color={row.tint} />
            </View>
            <View style={styles.culpritCopy}>
              <View style={styles.culpritLabelRow}>
                <Text style={[styles.culpritLabel, { color: darkGlass.textPrimary }]}>{row.label}</Text>
                <Text style={[styles.culpritMinutes, { color: darkGlass.textMuted }]}>{row.minutes}m</Text>
              </View>
              <View style={[styles.culpritTrack, { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
                <View
                  style={[
                    styles.culpritFill,
                    { width: `${row.widthPct}%`, backgroundColor: darkGlass.screenAccent },
                  ]}
                />
              </View>
            </View>
          </View>
        ))}
      </View>
    </GlassCard>
  );
}

/** 0–100: mostly rises when estimated pause-list (phone) usage is lower; small nudge for Soul Pace focus + setup. */
function computeMindScore(
  week: { totalMinutes: number; sessions: number },
  pauseListMinutes: number,
  unlocked: boolean,
  blockingReady: boolean,
  inFocusSession: boolean
): number {
  const u = Math.max(0, pauseListMinutes);
  let s = 100 - Math.min(65, u * 0.72);
  s += Math.min(14, week.totalMinutes * 0.35);
  s += Math.min(6, week.sessions * 1.1);
  if (blockingReady) s += 7;
  if (unlocked) s += 5;
  if (inFocusSession) s += 4;
  return Math.min(100, Math.max(0, Math.round(s)));
}

export function ScreenTimeBlockerTab() {
  const { darkGlass } = useAppTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const dayKey = localDayString();

  const [unlocked, setUnlocked] = useState(false);
  const [loadingLock, setLoadingLock] = useState(true);
  const [unlockPhase, setUnlockPhase] = useState<null | 'confirm'>(null);
  const [confirmSeconds, setConfirmSeconds] = useState(5);
  const confirmTick = useRef<ReturnType<typeof setInterval> | null>(null);

  const verse: PrayerVerse = useMemo(() => getVerseForLocalDay(dayKey), [dayKey]);

  const [active, setActive] = useState<ActiveFocusSession | null>(null);
  const [tick, setTick] = useState(0);
  const [customMin, setCustomMin] = useState('');
  const [showIosPicker, setShowIosPicker] = useState(false);
  const [nativePickMeta, setNativePickMeta] = useState<ActivitySelectionMetadata | null>(null);
  const [nativeAuthTick, setNativeAuthTick] = useState(0);
  const [nativeScheduleReady, setNativeScheduleReady] = useState(false);
  const [weekStats, setWeekStats] = useState({ sessions: 0, totalMinutes: 0 });
  /** Estimated minutes in pause-list apps from iOS threshold signals (see focusSelectionUsageLedger). */
  const [selectionUsageMinutes, setSelectionUsageMinutes] = useState(0);
  const appState = useRef(AppState.currentState);
  /** Latest known `lastCalledAt` for usage digest threshold (avoids double-counting Darwin notifies). */
  const lastDigestPulseAtRef = useRef<number | null>(null);

  const [brickMode, setBrickMode] = useState(false);
  const [brickAllowMeta, setBrickAllowMeta] = useState<ActivitySelectionMetadata | null>(null);
  const [showBrickAllowPicker, setShowBrickAllowPicker] = useState(false);
  const [interventionPreset, setInterventionPresetState] = useState<InterventionPreset>('playful');
  const [snoozeEndsAtMs, setSnoozeEndsAtState] = useState<number | null>(null);
  const [brickBusy, setBrickBusy] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [setupModalVisible, setSetupModalVisible] = useState(false);
  const [setupStep, setSetupStep] = useState(0);
  const [focusSegment, setFocusSegment] = useState(0);

  useEffect(() => {
    if (focusSegment >= FOCUS_SEGMENTS.length) {
      setFocusSegment(0);
    }
  }, [focusSegment]);

  /** During unlock confirmation or an active focus timer, switch to Options. */
  useFocusEffect(
    useCallback(() => {
      if (unlockPhase === 'confirm' || active !== null) {
        setFocusSegment(1);
      }
    }, [unlockPhase, active])
  );

  const iosNative = nativePrayerLockBlockingAvailable();
  const brickNative = nativeBrickBlockingAvailable();

  const authApproved = useMemo(() => {
    if (!iosNative) return false;
    try {
      const m = require('react-native-device-activity') as typeof import('react-native-device-activity');
      return m.getAuthorizationStatus() === AuthorizationStatus.approved;
    } catch {
      return false;
    }
  }, [iosNative, nativeAuthTick]);

  const hasSystemTargetList = useMemo(() => {
    if (!iosNative || !authApproved) return false;
    try {
      const m = require('react-native-device-activity') as typeof import('react-native-device-activity');
      return !!m.getFamilyActivitySelectionId(PRAYER_LOCK_SELECTION_ID);
    } catch {
      return false;
    }
  }, [iosNative, authApproved, nativeAuthTick, nativePickMeta]);

  const hasBrickAllowlist = useMemo(() => {
    if (!brickNative || !authApproved) return false;
    try {
      const m = require('react-native-device-activity') as typeof import('react-native-device-activity');
      return !!m.getFamilyActivitySelectionId(BRICK_ALLOWLIST_SELECTION_ID);
    } catch {
      return false;
    }
  }, [brickNative, authApproved, nativeAuthTick, brickAllowMeta]);

  const remainingMs = useMemo(() => {
    if (!active) return 0;
    return Math.max(0, active.endTimeMs - Date.now());
  }, [active, tick]);

  const mindScore = useMemo(
    () =>
      computeMindScore(weekStats, selectionUsageMinutes, unlocked, nativeScheduleReady, !!active),
    [weekStats, selectionUsageMinutes, unlocked, nativeScheduleReady, active]
  );

  const brainLine = useMemo(() => {
    if (brickMode) return 'Brick on — only your allow list opens.';
    if (active) return 'Timer running.';
    if (unlocked) return 'Unlocked for today — see you tomorrow.';
    if (mindScore >= 75) return 'Solid week on pause-list time.';
    if (mindScore >= 48) return 'Steady — a little less scrolling helps.';
    return 'Add setup in Options when you’re ready.';
  }, [active, unlocked, mindScore, brickMode]);

  const culpritRows = useMemo(() => {
    const split = splitSelectionMinutesForCulprits(selectionUsageMinutes);
    const max = Math.max(1, ...split.map((r) => r.minutes));
    return split.map((row) => {
      const app = DISTRACTION_APPS.find((a) => a.id === row.id);
      return {
        id: row.id,
        label: row.label,
        minutes: row.minutes,
        widthPct: max > 0 ? (row.minutes / max) * 100 : 0,
        tint: app?.tint ?? '#78ABCF',
        icon: app?.icon ?? 'cellphone-information',
      };
    });
  }, [selectionUsageMinutes]);

  const syncDigestPulseRefFromNative = useCallback(() => {
    if (!iosNative) return;
    try {
      const rows = getEvents();
      const pulse = rows.find((x) => x.eventName === USAGE_DIGEST_PULSE_EVENT);
      const t = pulse?.lastCalledAt?.getTime() ?? 0;
      lastDigestPulseAtRef.current = t > 0 ? t : lastDigestPulseAtRef.current;
    } catch {
      /* ignore */
    }
  }, [iosNative]);

  const refreshSelectionUsage = useCallback(async () => {
    syncDigestPulseRefFromNative();
    const pulses = await getSelectionUsagePulsesThisWeek();
    setSelectionUsageMinutes(estimateMinutesFromPulses(pulses));
  }, [syncDigestPulseRefFromNative]);

  const refreshLock = useCallback(async () => {
    const [u, w] = await Promise.all([hasUnlockedToday(), getThisWeekStats()]);
    setUnlocked(u);
    setWeekStats(w);
    await refreshSelectionUsage();
    setLoadingLock(false);
  }, [refreshSelectionUsage]);

  useEffect(() => {
    void refreshLock();
    void (async () => {
      setNativeScheduleReady(await getNativeScheduleConfigured());
    })();
  }, [refreshLock]);

  useEffect(() => {
    if (!iosNative) return;
    const sub = onDeviceActivityMonitorEvent((e) => {
      if (e.callbackName !== 'eventDidReachThreshold') return;
      try {
        const rows = getEvents();
        const pulse = rows.find((x) => x.eventName === USAGE_DIGEST_PULSE_EVENT);
        const t = pulse?.lastCalledAt?.getTime() ?? 0;
        const prev = lastDigestPulseAtRef.current;
        if (t > 0 && prev != null && t > prev) {
          lastDigestPulseAtRef.current = t;
          void (async () => {
            await recordSelectionUsagePulse();
            await refreshSelectionUsage();
          })();
        } else if (t > 0) {
          lastDigestPulseAtRef.current = t;
        }
      } catch {
        /* ignore */
      }
    });
    return () => sub.remove();
  }, [iosNative, refreshSelectionUsage]);

  useFocusEffect(
    useCallback(() => {
      void refreshSelectionUsage();
    }, [refreshSelectionUsage])
  );

  useEffect(() => {
    void (async () => {
      const [enabled, preset, snoozeEnd] = await Promise.all([
        getBrickModeEnabled(),
        getInterventionPreset(),
        getSnoozeEndsAtMs(),
      ]);
      setInterventionPresetState(preset);
      setSnoozeEndsAtState(snoozeEnd);
      const nativeAll = readNativeIsBlockingAll();
      if (nativeAll && !enabled) await setBrickModeEnabled(true);
      setBrickMode(nativeAll || enabled);
    })();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'ios' || loadingLock) return;
    void (async () => {
      const seen = await getFocusSetupWizardSeen();
      if (!seen) {
        setSetupStep(0);
        setSetupModalVisible(true);
      }
    })();
  }, [loadingLock]);

  useEffect(() => {
    if (!brickNative || !authApproved) return;
    try {
      const m = require('react-native-device-activity') as typeof import('react-native-device-activity');
      if (!m.getFamilyActivitySelectionId(BRICK_ALLOWLIST_SELECTION_ID)) {
        setBrickAllowMeta(null);
        return;
      }
      const meta = m.activitySelectionMetadata?.({ activitySelectionId: BRICK_ALLOWLIST_SELECTION_ID });
      setBrickAllowMeta(meta ?? null);
    } catch {
      setBrickAllowMeta(null);
    }
  }, [brickNative, authApproved, nativeAuthTick, showBrickAllowPicker]);

  useEffect(() => {
    if (!iosNative) return;
    const m = require('react-native-device-activity') as typeof import('react-native-device-activity');
    const sub = m.onAuthorizationStatusChange?.(() => setNativeAuthTick((k) => k + 1));
    setNativeAuthTick((k) => k + 1);
    return () => sub?.remove();
  }, [iosNative]);

  useEffect(() => {
    if (!iosNative || loadingLock || brickMode) return;
    syncNativeBlocksWithPrayerUnlocked(unlocked, nativeScheduleReady);
  }, [iosNative, unlocked, loadingLock, nativeScheduleReady, brickMode]);

  useEffect(() => {
    if (!snoozeEndsAtMs) return;
    const id = setInterval(() => {
      if (Date.now() >= snoozeEndsAtMs) {
        void setSnoozeEndsAtMs(null);
        setSnoozeEndsAtState(null);
        setBrickMode(readNativeIsBlockingAll());
      }
    }, 2000);
    return () => clearInterval(id);
  }, [snoozeEndsAtMs]);

  useEffect(() => {
    (async () => {
      const stored = await getActiveSession();
      setActive(stored);
    })();
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (appState.current.match(/inactive|background/) && next === 'active') {
        setTick((t) => t + 1);
      }
      appState.current = next;
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => {
      setTick((t) => t + 1);
      const left = active.endTimeMs - Date.now();
      if (left <= 0) {
        clearInterval(id);
        void (async () => {
          await finishSession(active, active.plannedMinutes, true);
          setActive(null);
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          await refreshLock();
        })();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [active, refreshLock]);

  useEffect(() => {
    const unsub = navigation.addListener('beforeRemove', (e) => {
      if (!active) return;
      e.preventDefault();
      Alert.alert('Leave timer?', 'End this session?', [
        { text: 'Stay', style: 'cancel' },
        {
          text: 'End',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              await endEarly();
              navigation.dispatch(e.data.action);
            })();
          },
        },
      ]);
    });
    return unsub;
  }, [navigation, active]);

  useEffect(() => {
    if (unlockPhase !== 'confirm') {
      if (confirmTick.current) {
        clearInterval(confirmTick.current);
        confirmTick.current = null;
      }
      return;
    }
    setConfirmSeconds(5);
    confirmTick.current = setInterval(() => {
      setConfirmSeconds((s) => {
        if (s <= 1) {
          if (confirmTick.current) clearInterval(confirmTick.current);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => {
      if (confirmTick.current) clearInterval(confirmTick.current);
    };
  }, [unlockPhase]);

  async function beginUnlockFlow() {
    if (brickMode) {
      Alert.alert('Brick is on', 'Turn brick off to unlock for the day.');
      return;
    }
    if (iosNative && (!nativeScheduleReady || !hasSystemTargetList)) {
      Alert.alert(
        'Setup needed',
        'Allow Screen Time, set your pause list (Options), then try again.',
      );
      return;
    }
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await savePrayerNames([]);
    await saveLockedAppIds([]);
    setUnlockPhase('confirm');
  }

  async function completeFocusUnlock() {
    if (confirmSeconds > 0) return;
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await recordDailyUnlock();
    setUnlocked(true);
    setUnlockPhase(null);
    liftNativeShieldsAfterPrayer();
    await refreshLock();
  }

  async function enableBrickConfirmed() {
    setBrickBusy(true);
    try {
      await enableStrictBrick(interventionPreset);
      await setBrickModeEnabled(true);
      setBrickMode(true);
      await setSnoozeEndsAtMs(null);
      setSnoozeEndsAtState(null);
      setNativeAuthTick((k) => k + 1);
    } catch (e) {
      Alert.alert('Could not enable', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setBrickBusy(false);
    }
  }

  async function disableBrickConfirmed() {
    setBrickBusy(true);
    try {
      await disableStrictBrick();
      await setBrickModeEnabled(false);
      await setSnoozeEndsAtMs(null);
      setSnoozeEndsAtState(null);
      setBrickMode(false);
      if (nativeScheduleReady) {
        await applyPrayerLockNativeProfile();
        const u = await hasUnlockedToday();
        syncNativeBlocksWithPrayerUnlocked(u, true);
      }
      setNativeAuthTick((k) => k + 1);
    } catch (e) {
      Alert.alert('Could not disable', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setBrickBusy(false);
    }
  }

  function onPressBrickToggle(next: boolean) {
    if (brickBusy) return;
    if (!iosNative) {
      Alert.alert(
        'Native iOS only',
        'Brick needs Screen Time extensions — use a dev or TestFlight build, or run npx expo run:ios. Not in Expo Go.',
      );
      return;
    }
    if (!authApproved) {
      Alert.alert('Screen Time', 'Allow access in Settings, then try again.');
      return;
    }
    if (next) {
      if (!hasBrickAllowlist) {
        Alert.alert('Allow list', 'Choose allowed apps — include Soul Pace so you can return here.');
        return;
      }
      Alert.alert(
        'Turn brick on?',
        'Most apps block except your allow list. Daily unlock pauses until brick is off.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Turn on', onPress: () => void enableBrickConfirmed() },
        ]
      );
      return;
    }
    Alert.alert('Turn brick off?', 'You can turn it back on here anytime.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Turn off', style: 'destructive', onPress: () => void disableBrickConfirmed() },
    ]);
  }

  async function onInterventionPresetChange(p: InterventionPreset) {
    setInterventionPresetState(p);
    await setInterventionPreset(p);
    if (brickMode) {
      syncBrickShieldToStore(p, 'intervention_preset');
      try {
        const m = require('react-native-device-activity') as typeof import('react-native-device-activity');
        m.refreshManagedSettingsStore?.();
      } catch {
        /* ignore */
      }
    }
  }

  async function onPickPreset(minutes: number) {
    if (!unlocked) {
      Alert.alert('Not yet', 'Finish unlock first.');
      return;
    }
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const s = await startSession(minutes);
    setActive(s);
  }

  async function onPickCustom() {
    if (!unlocked) {
      Alert.alert('Not yet', 'Finish unlock first.');
      return;
    }
    const raw = parseInt(customMin.replace(/\D/g, ''), 10);
    if (!Number.isFinite(raw) || raw < 5 || raw > 180) {
      Alert.alert('Minutes', 'Use 5–180.');
      return;
    }
    await onPickPreset(raw);
    setCustomMin('');
  }

  async function endEarly() {
    if (!active) return;
    const elapsedMs = Date.now() - active.startedAtMs;
    const minutes = Math.max(1, Math.round(elapsedMs / 60_000));
    await finishSession(active, minutes, false);
    setActive(null);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await refreshLock();
  }

  function confirmEndEarly() {
    Alert.alert('End timer?', 'Stops now.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'End', style: 'destructive', onPress: () => void endEarly() },
    ]);
  }

  const openOsScreenTimeHint = () => {
    if (Platform.OS === 'ios') {
      Linking.openURL('App-Prefs:root=SCREEN_TIME').catch(() =>
        Linking.openSettings().catch(() => {})
      );
    } else {
      Linking.openSettings().catch(() => {});
    }
  };

  if (loadingLock) {
    return (
      <TabBackground>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={darkGlass.screenAccent} style={{ marginTop: 12 }} />
          <MutedText style={{ marginTop: 16 }}>Loading…</MutedText>
        </View>
      </TabBackground>
    );
  }

  return (
    <TabBackground>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(40, insets.bottom + 24) }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.focusSegmentScroll}
          style={styles.focusSegmentBar}
        >
          {FOCUS_SEGMENTS.map((seg, i) => {
            const selected = focusSegment === i;
            return (
              <Pressable
                key={seg.key}
                onPress={() => {
                  try {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  } catch {
                    /* ignore */
                  }
                  setFocusSegment(i);
                }}
                style={({ pressed }) => [
                  styles.focusSegmentPill,
                  {
                    borderColor: selected ? darkGlass.screenAccent : darkGlass.border,
                    backgroundColor: selected ? 'rgba(120, 171, 207, 0.28)' : darkGlass.cardSurfaceStrong,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
              >
                <MaterialCommunityIcons
                  name={seg.icon}
                  size={18}
                  color={selected ? darkGlass.screenAccentLight : darkGlass.textMuted}
                />
                <Text
                  style={[
                    styles.focusSegmentLabel,
                    { color: selected ? darkGlass.textPrimary : darkGlass.textMuted },
                  ]}
                  numberOfLines={1}
                >
                  {seg.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {focusSegment === 0 ? (
          <>
            <GlassCard style={styles.cardElevated}>
              <View style={styles.dashMindBlock}>
                <View style={styles.dashMindHeader}>
                  <View style={[styles.dashMindIconWrap, { backgroundColor: darkGlass.screenAccent + '22' }]}>
                    <MaterialCommunityIcons name="brain" size={28} color={darkGlass.screenAccentLight} />
                  </View>
                  <View style={styles.dashMindHeaderText}>
                    <Text style={[styles.dashKicker, { color: darkGlass.screenAccentLight }]}>Mind score</Text>
                    <Text style={[styles.dashMindScoreValue, { color: darkGlass.textPrimary }]}>{mindScore}</Text>
                  </View>
                </View>
                <MutedText style={styles.dashTileCaption}>
                  Rises when pause-list time stays low; focus sessions and setup add a little boost.
                </MutedText>
                <View style={[styles.dashScoreTrack, { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
                  <View style={[styles.dashScoreFill, { width: `${mindScore}%`, backgroundColor: darkGlass.screenAccent }]} />
                </View>
                <Text style={[styles.dashBrainLine, { color: darkGlass.textMuted }]} numberOfLines={3}>
                  {brainLine}
                </Text>
                {active ? (
                  <MutedText style={[styles.dashTimerHint, { color: darkGlass.screenAccentLight }]}>
                    Timer · {formatMs(remainingMs)}
                  </MutedText>
                ) : null}
              </View>
            </GlassCard>
            <FocusInsightsCard
              darkGlass={darkGlass}
              nativePickMeta={nativePickMeta}
              selectionUsageMinutes={selectionUsageMinutes}
              culpritRows={culpritRows}
            />
          </>
        ) : null}

        {focusSegment === 1 ? (
        <>
        {Platform.OS === 'ios' ? (
          <GlassCard style={styles.cardElevated}>
            <View style={styles.focusBrickIntro}>
              {!iosNative ? (
                <View style={[styles.buildHintBanner, { borderColor: 'rgba(255,193,7,0.5)', backgroundColor: 'rgba(255,193,7,0.12)' }]}>
                  <MaterialCommunityIcons name="information-outline" size={22} color="#FFC107" />
                  <Text style={[styles.buildHintText, { color: darkGlass.textPrimary }]}>
                    Screen Time needs a native iOS build — run <Text style={{ fontWeight: '800' }}>npx expo run:ios</Text>. Not in Expo
                    Go. You can still read the guide below.
                  </Text>
                </View>
              ) : null}
              <View style={styles.brickDashboardRow}>
                <View style={{ flex: 1, minWidth: 0, paddingRight: 12 }}>
                  <Text style={[styles.dashSectionTitle, { color: darkGlass.textPrimary, marginBottom: 6 }]}>Brick mode</Text>
                  <Text style={[styles.focusBrickBody, { color: darkGlass.textMuted }]}>
                    Stays on until you turn it off (even outside Soul Pace). iOS blocks{' '}
                    <Text style={{ fontWeight: '800', color: darkGlass.textPrimary }}>almost everything</Text> except your allow list —
                    set it under Advanced (include Soul Pace). Pauses the daily unlock while on.
                  </Text>
                </View>
                <Pressable
                  disabled={!iosNative || !authApproved || brickBusy}
                  onPress={() => onPressBrickToggle(!brickMode)}
                  accessibilityRole="switch"
                  accessibilityState={{
                    checked: brickMode,
                    disabled: !iosNative || !authApproved || !!brickBusy,
                  }}
                  style={[
                    styles.brickSwitchTrack,
                    brickMode && styles.brickSwitchTrackOn,
                    (!iosNative || !authApproved || brickBusy) && { opacity: 0.45 },
                  ]}
                >
                  <View style={[styles.brickSwitchKnob, brickMode && styles.brickSwitchKnobOn]} />
                </Pressable>
              </View>
              <Pressable
                onPress={() => {
                  setSetupStep(0);
                  setSetupModalVisible(true);
                }}
                style={({ pressed }) => [styles.focusHowLink, { opacity: pressed ? 0.85 : 1 }]}
                accessibilityRole="button"
                accessibilityLabel="How Focus works"
              >
                <MaterialCommunityIcons name="book-open-page-variant" size={20} color={darkGlass.screenAccentLight} />
                <Text style={[styles.focusHowLinkText, { color: darkGlass.screenAccentLight }]}>How it works</Text>
                <MaterialCommunityIcons name="chevron-right" size={22} color={darkGlass.textMuted} />
              </Pressable>
            </View>
          </GlassCard>
        ) : (
          <GlassCard style={styles.cardElevated}>
            <Text style={[styles.dashSectionTitle, { color: darkGlass.textPrimary, marginBottom: 8 }]}>iPhone + native build</Text>
            <Text style={[styles.focusBrickBody, { color: darkGlass.textMuted }]}>
              Brick and shields use Apple Screen Time — use a dev or production iOS build with the extensions.
            </Text>
            <Pressable
              onPress={() => {
                setSetupStep(0);
                setSetupModalVisible(true);
              }}
              style={({ pressed }) => [styles.focusHowLink, { marginTop: 12, opacity: pressed ? 0.85 : 1 }]}
            >
              <MaterialCommunityIcons name="book-open-page-variant" size={20} color={darkGlass.screenAccentLight} />
              <Text style={[styles.focusHowLinkText, { color: darkGlass.screenAccentLight }]}>How it works</Text>
              <MaterialCommunityIcons name="chevron-right" size={22} color={darkGlass.textMuted} />
            </Pressable>
          </GlassCard>
        )}

        {Platform.OS === 'ios' && iosNative ? (
          <>
            <TouchableOpacity
              style={[styles.advancedToggle, { borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurface }]}
              onPress={() => setAdvancedOpen((o) => !o)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityState={{ expanded: advancedOpen }}
            >
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={[styles.advancedToggleTitle, { color: darkGlass.textPrimary }]}>Strict brick</Text>
                <Text style={[styles.advancedToggleSub, { color: darkGlass.textMuted }]}>Only your allow list can open.</Text>
              </View>
              <Ionicons name={advancedOpen ? 'chevron-up' : 'chevron-down'} size={22} color={darkGlass.textMuted} />
            </TouchableOpacity>

            {advancedOpen ? (
            <>
            <View
              style={[
                styles.brainCard,
                { backgroundColor: BR.cream, borderColor: BR.creamBorder, shadowColor: BR.ink },
              ]}
            >
              <Text style={[styles.creamSectionTitle, { color: BR.ink, marginBottom: 10 }]}>How brick works</Text>
              <Text style={[styles.guideStep, { color: BR.ink }]}>1. Choose allowed apps (include Soul Pace).</Text>
              <Text style={[styles.guideStep, { color: BR.ink }]}>2. Turn brick on — everything else is blocked.</Text>
              <Text style={[styles.guideStep, { color: BR.ink }]}>3. Blocked apps show Apple’s shield (outside Soul Pace).</Text>
              <Text style={[styles.guideStep, { color: BR.ink }]}>4. Snooze on the shield if you need a timed break.</Text>
            </View>

            <View
              style={[
                styles.brainCard,
                { backgroundColor: BR.cream, borderColor: BR.creamBorder, shadowColor: BR.ink },
              ]}
            >
              <Text style={[styles.creamSectionTitle, { color: BR.ink }]}>Allow list</Text>
              <MutedText style={[styles.creamMuted, { color: BR.inkMuted, marginBottom: 12 }]}>
                Required for strict brick — add Soul Pace so you can reopen this app.
              </MutedText>
              <TouchableOpacity
                activeOpacity={0.9}
                disabled={!authApproved}
                onPress={() => {
                  if (!authApproved) {
                    Alert.alert('Screen Time', 'Allow access, then pick your list.');
                    return;
                  }
                  setShowBrickAllowPicker(true);
                }}
                style={[styles.coralWide, { backgroundColor: BR.sun, opacity: authApproved ? 1 : 0.5 }]}
              >
                <MaterialCommunityIcons name="shield-plus-outline" size={22} color="#3E2723" />
                <Text style={[styles.tileWideText, { color: '#3E2723' }]}>Choose allow list</Text>
              </TouchableOpacity>
              {showBrickAllowPicker && IOSFamilyPickerSheet ? (
                <IOSFamilyPickerSheet
                  familyActivitySelectionId={BRICK_ALLOWLIST_SELECTION_ID}
                  includeEntireCategory
                  style={{ width: 1, height: 1, position: 'absolute', opacity: 0, bottom: 0, right: 0 }}
                  onSelectionChange={(e) => {
                    setBrickAllowMeta(e.nativeEvent);
                    setNativeAuthTick((k) => k + 1);
                  }}
                  onDismissRequest={() => {
                    setShowBrickAllowPicker(false);
                    setNativeAuthTick((k) => k + 1);
                  }}
                />
              ) : null}
              <View style={[styles.statusPill, { borderColor: BR.sky + '99', backgroundColor: BR.sky + '18', marginTop: 12 }]}>
                <MaterialCommunityIcons name="information" size={16} color={BR.sky} />
                <Text style={[styles.statusPillText, { color: darkGlass.textPrimary }]}>
                  {brickAllowMeta
                    ? `${brickAllowMeta.applicationCount} app${brickAllowMeta.applicationCount === 1 ? '' : 's'} · ${brickAllowMeta.categoryCount} categories`
                    : hasBrickAllowlist
                      ? 'Saved'
                      : 'None yet'}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.brainCard,
                { backgroundColor: BR.cream, borderColor: BR.creamBorder, shadowColor: BR.ink },
              ]}
            >
              <Text style={[styles.creamSectionTitle, { color: BR.ink, marginBottom: 6 }]}>Shield</Text>
              <MutedText style={[styles.creamMuted, { color: BR.inkMuted, marginBottom: 10 }]}>
                Brick switch is at the top. Set how the system shield reads when a blocked app opens.
              </MutedText>
              {snoozeEndsAtMs != null && snoozeEndsAtMs > Date.now() ? (
                <Text style={[styles.snoozeHint, { color: BR.inkMuted }]}>Snooze on — brick returns after the timer.</Text>
              ) : (
                <MutedText style={[styles.creamMuted, { color: BR.inkMuted }]}>
                  Only the allow list opens while brick is on.
                </MutedText>
              )}
              <Text style={[styles.interventionLabel, { color: BR.ink, marginTop: 14 }]}>Shield message</Text>
              <View style={styles.presetRow}>
                <Pressable
                  onPress={() => void onInterventionPresetChange('playful')}
                  style={[
                    styles.presetPill,
                    interventionPreset === 'playful' && { backgroundColor: BR.sky },
                    interventionPreset !== 'playful' && { backgroundColor: 'rgba(0,0,0,0.06)' },
                  ]}
                >
                  <Text style={[styles.presetPillText, { color: interventionPreset === 'playful' ? '#fff' : BR.ink }]}>
                    playful
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void onInterventionPresetChange('minimal')}
                  style={[
                    styles.presetPill,
                    interventionPreset === 'minimal' && { backgroundColor: BR.ink },
                    interventionPreset !== 'minimal' && { backgroundColor: 'rgba(0,0,0,0.06)' },
                  ]}
                >
                  <Text style={[styles.presetPillText, { color: interventionPreset === 'minimal' ? '#fff' : BR.ink }]}>
                    minimal
                  </Text>
                </Pressable>
              </View>
            </View>
            </>
            ) : null}
          </>
        ) : null}

        {!brickMode && unlockPhase === 'confirm' ? (
          <View style={[styles.brainCard, { backgroundColor: darkGlass.cardSurface, borderColor: darkGlass.border }]}>
            <Text style={[styles.creamSectionTitle, { color: darkGlass.textPrimary }]}>Unlock</Text>
            <Text style={[styles.creamMuted, { color: darkGlass.textMuted }]}>Read, wait for the cue, then confirm.</Text>
            <View style={[styles.verseQuote, { borderLeftColor: darkGlass.screenAccent }]}>
              <Text style={[styles.verseRef, { color: darkGlass.screenAccentLight }]}>{verse.ref}</Text>
              <Text style={[styles.verseBody, { color: darkGlass.textPrimary }]}>{verse.text}</Text>
            </View>
            <View style={styles.countdownRow}>
              <View style={styles.dotsRow}>
                {[0, 1, 2, 3, 4].map((i) => (
                  <View
                    key={i}
                    style={[
                      styles.prepDot,
                      {
                        borderColor: darkGlass.border,
                        backgroundColor: 'rgba(255,255,255,0.06)',
                      },
                      i < 5 - confirmSeconds && {
                        backgroundColor: darkGlass.screenAccent,
                        borderColor: darkGlass.screenAccent,
                      },
                    ]}
                  />
                ))}
              </View>
              <Text style={[styles.countdownMeta, { color: darkGlass.textMuted }]}>
                {confirmSeconds > 0 ? `${confirmSeconds}s` : 'ready'}
              </Text>
            </View>
            <Pressable
              onPress={() => void completeFocusUnlock()}
              disabled={confirmSeconds > 0}
              style={({ pressed }) => [
                styles.creamBtn,
                {
                  backgroundColor: confirmSeconds > 0 ? 'rgba(255,255,255,0.18)' : darkGlass.screenAccent,
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
            >
              <Text style={styles.creamBtnText}>
                {confirmSeconds > 0 ? `Wait ${confirmSeconds}s` : 'Unlock for today'}
              </Text>
            </Pressable>
            <Pressable onPress={() => setUnlockPhase(null)} style={styles.creamGhost}>
              <Text style={[styles.creamGhostText, { color: darkGlass.textMuted }]}>Cancel</Text>
            </Pressable>
          </View>
        ) : brickMode ? (
          <View style={[styles.brainCard, { backgroundColor: darkGlass.cardSurface, borderColor: darkGlass.border }]}>
            <Text style={[styles.creamSectionTitle, { color: darkGlass.textPrimary }]}>Brick on</Text>
            <Text style={[styles.creamMuted, { color: darkGlass.textMuted }]}>
              Daily unlock is off. Turn brick off above when you’re done.
            </Text>
          </View>
        ) : unlocked ? null : (
          <View style={[styles.brainCard, { backgroundColor: darkGlass.cardSurface, borderColor: darkGlass.border, gap: 10 }]}>
            <View>
              <Text style={[styles.creamSectionTitle, { color: darkGlass.textPrimary, marginBottom: 4 }]}>Daily unlock</Text>
              <Text style={[styles.creamMuted, { color: darkGlass.textMuted }]}>
                Lifts pause-list limits for today (brick off). Separate from the optional timer below.
              </Text>
            </View>
            <Pressable
              onPress={() => void beginUnlockFlow()}
              style={({ pressed }) => [
                styles.creamBtn,
                { backgroundColor: darkGlass.screenAccent, marginTop: 0, opacity: pressed ? 0.92 : 1 },
              ]}
            >
              <Text style={styles.creamBtnText}>Begin daily unlock</Text>
            </Pressable>
          </View>
        )}

        {active ? (
          <View
            style={[
              styles.brainCard,
              { backgroundColor: darkGlass.cardSurface, borderColor: darkGlass.border },
            ]}
          >
            <Text style={[styles.creamSectionTitle, { color: darkGlass.textPrimary, marginBottom: 4 }]}>Timer</Text>
            <Text style={[styles.creamMuted, { color: darkGlass.textMuted, marginBottom: 8, textAlign: 'center' }]}>
              {active.plannedMinutes} min
            </Text>
            <Text style={[styles.timer, { color: darkGlass.textPrimary }]}>{formatMs(remainingMs)}</Text>
            <Pressable
              onPress={confirmEndEarly}
              style={({ pressed }) => [
                styles.creamOutlineBtn,
                {
                  borderColor: darkGlass.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text style={[styles.creamOutlineText, { color: darkGlass.textPrimary }]}>end early</Text>
            </Pressable>
          </View>
        ) : !brickMode && unlocked && !unlockPhase ? (
          <View
            style={[
              styles.brainCard,
              { backgroundColor: darkGlass.cardSurface, borderColor: darkGlass.border },
            ]}
          >
            <Text style={[styles.unlockedInline, { color: darkGlass.screenAccentLight }]}>Unlocked today</Text>
            <Text style={[styles.timerPresetsLabel, { color: darkGlass.textMuted }]}>Optional timer</Text>
            <View style={styles.presets}>
              {PRESETS.map((m) => (
                <Pressable
                  key={m}
                  onPress={() => void onPickPreset(m)}
                  style={({ pressed }) => [
                    styles.presetChip,
                    {
                      backgroundColor: pressed ? darkGlass.cardSurfaceStrong : darkGlass.inputSurface,
                      borderWidth: 1,
                      borderColor: darkGlass.border,
                    },
                  ]}
                >
                  <Text style={[styles.presetChipText, { color: darkGlass.textPrimary }]}>{m}m</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.customRow}>
              <TextInput
                value={customMin}
                onChangeText={setCustomMin}
                placeholder="min"
                placeholderTextColor={darkGlass.textMuted}
                keyboardType="number-pad"
                style={[
                  styles.input,
                  styles.inputCompact,
                  {
                    backgroundColor: darkGlass.inputSurface,
                    borderColor: darkGlass.border,
                    color: darkGlass.textPrimary,
                  },
                ]}
              />
              <Pressable
                onPress={() => void onPickCustom()}
                style={({ pressed }) => [
                  styles.customGo,
                  { backgroundColor: darkGlass.screenAccent, opacity: pressed ? 0.88 : 1 },
                ]}
              >
                <Text style={styles.customGoText}>go</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {iosNative && IOSFamilyPickerSheet ? (
          <>
            <TouchableOpacity
              style={[styles.pauseListEditRow, { borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurface }]}
              onPress={() => setShowIosPicker(true)}
              activeOpacity={0.85}
            >
              <MaterialCommunityIcons name="apps" size={22} color={darkGlass.screenAccentLight} />
              <Text style={[styles.pauseListEditLabel, { color: darkGlass.textPrimary }]}>Pause list</Text>
              <MaterialCommunityIcons name="chevron-right" size={22} color={darkGlass.textMuted} />
            </TouchableOpacity>
            {showIosPicker ? (
              <IOSFamilyPickerSheet
                familyActivitySelectionId={PRAYER_LOCK_SELECTION_ID}
                style={{ width: 1, height: 1, position: 'absolute', opacity: 0, bottom: 0, right: 0 }}
                onSelectionChange={(e) => {
                  setNativePickMeta(e.nativeEvent);
                  setNativeAuthTick((k) => k + 1);
                }}
                onDismissRequest={() => {
                  setShowIosPicker(false);
                  setNativeAuthTick((k) => k + 1);
                }}
              />
            ) : null}
          </>
        ) : null}

        <Pressable onPress={openOsScreenTimeHint} style={({ pressed }) => [styles.settingsLink, { opacity: pressed ? 0.85 : 1 }]}>
          <MaterialCommunityIcons name="cog-outline" size={20} color={darkGlass.screenAccent} />
          <Text style={[styles.settingsLinkText, { color: darkGlass.textMuted }]}>Screen Time settings</Text>
          <MaterialCommunityIcons name="chevron-right" size={20} color={darkGlass.textMuted} />
        </Pressable>
        </>
        ) : null}
      </ScrollView>

      <Modal
        visible={setupModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setSetupModalVisible(false)}
      >
        <View style={styles.setupModalBackdrop}>
          <View style={[styles.setupModalCard, { borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurfaceStrong }]}>
            <Text style={[styles.setupModalTitle, { color: darkGlass.textPrimary }]}>
              {setupStep === 0 && 'Focus basics'}
              {setupStep === 1 && 'Brick'}
              {setupStep === 2 && 'List & timer'}
            </Text>
            {setupStep === 0 ? (
              <Text style={[styles.setupModalBody, { color: darkGlass.textMuted }]}>
                Two layers:{'\n\n'}
                <Text style={{ fontWeight: '800', color: darkGlass.textPrimary }}>Brick</Text> — hard lock until you turn it off;
                only your allow list opens.{'\n\n'}
                <Text style={{ fontWeight: '800', color: darkGlass.textPrimary }}>Shield + pause list</Text> — day-to-day: pick
                apps to limit, unlock once per day when brick is off.
              </Text>
            ) : null}
            {setupStep === 1 ? (
              <Text style={[styles.setupModalBody, { color: darkGlass.textMuted }]}>
                Turn brick on at the top — it stays on (even if you leave Soul Pace) until you turn it off. Under{' '}
                <Text style={{ fontWeight: '700' }}>Strict brick</Text>, set your allow list and include Soul Pace. Daily unlock pauses
                while brick is on.
              </Text>
            ) : null}
            {setupStep === 2 ? (
              <Text style={[styles.setupModalBody, { color: darkGlass.textMuted }]}>
                <Text style={{ fontWeight: '800', color: darkGlass.textPrimary }}>Pause list</Text> chooses what Screen Time watches.
                After today’s unlock (with brick off), limits lift until tomorrow.{'\n\n'}
                The <Text style={{ fontWeight: '800', color: darkGlass.textPrimary }}>timer</Text> is optional — it doesn’t block by
                itself; brick and Screen Time do.
              </Text>
            ) : null}

            <View style={styles.setupModalDots}>
              {[0, 1, 2].map((i) => (
                <View
                  key={i}
                  style={[
                    styles.setupDot,
                    { backgroundColor: setupStep === i ? darkGlass.screenAccent : 'rgba(255,255,255,0.2)' },
                  ]}
                />
              ))}
            </View>

            <View style={styles.setupModalActions}>
              {setupStep > 0 ? (
                <Pressable
                  onPress={() => setSetupStep((s) => Math.max(0, s - 1))}
                  style={({ pressed }) => [styles.setupGhostBtn, { opacity: pressed ? 0.8 : 1 }]}
                >
                  <Text style={[styles.setupGhostBtnText, { color: darkGlass.textMuted }]}>Back</Text>
                </Pressable>
              ) : (
                <View style={{ width: 72 }} />
              )}
              <Pressable
                onPress={() => {
                  if (setupStep < 2) {
                    setSetupStep((s) => s + 1);
                  } else {
                    void setFocusSetupWizardSeen();
                    setSetupModalVisible(false);
                  }
                }}
                style={({ pressed }) => [
                  styles.setupPrimaryBtn,
                  { backgroundColor: darkGlass.screenAccent, opacity: pressed ? 0.9 : 1 },
                ]}
              >
                <Text style={[styles.setupPrimaryBtnText, { color: darkGlass.textPrimary }]}>
                  {setupStep < 2 ? 'Next' : 'Got it'}
                </Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                void setFocusSetupWizardSeen();
                setSetupModalVisible(false);
              }}
              style={({ pressed }) => [styles.setupSkip, { opacity: pressed ? 0.75 : 1 }]}
            >
              <Text style={{ color: darkGlass.textMuted, fontSize: 14, fontWeight: '600' }}>Skip</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </TabBackground>
  );
}

const styles = StyleSheet.create({
  brainEmoji: { fontSize: 52, textAlign: 'center', marginBottom: 6 },
  brainEmojiSmall: { fontSize: 40, marginBottom: 4 },
  brainHey: { fontSize: 14, textAlign: 'center', fontWeight: '600' },
  brainTagline: { fontSize: 17, fontWeight: '700', textAlign: 'center', marginTop: 8, lineHeight: 24, paddingHorizontal: 4 },
  brainDate: { fontSize: 12, textAlign: 'center', marginTop: 10 },
  brainCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    marginBottom: 2,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6,
  },
  peaceHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 8, marginTop: 18 },
  peaceNumber: { fontSize: 44, fontWeight: '800', fontVariant: ['tabular-nums'] },
  peaceLabel: { fontSize: 14, fontWeight: '600', textTransform: 'lowercase' },
  peaceTrack: { height: 8, borderRadius: 999, overflow: 'hidden', marginTop: 10 },
  peaceFill: { height: '100%', borderRadius: 999 },
  miniStats: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.06)' },
  miniStat: { gap: 2 },
  miniStatLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  miniStatValue: { fontSize: 16, fontWeight: '700' },

  coralWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 18,
  },
  tileWideText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  tileRow: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  tileSq: {
    flex: 1,
    minWidth: 120,
    minHeight: 100,
    borderRadius: 22,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  tileSqLabel: { fontSize: 12, fontWeight: '800', textTransform: 'lowercase' },

  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusPillText: { fontSize: 13, fontWeight: '700' },

  cardElevated: {
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  focusSegmentScroll: {
    flexGrow: 1,
    gap: 10,
    paddingVertical: 4,
    paddingHorizontal: 2,
    paddingBottom: 12,
  },
  focusSegmentBar: { marginBottom: 4, maxHeight: 60 },
  focusSegmentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  focusSegmentLabel: { fontSize: 13, fontWeight: '700', letterSpacing: -0.2 },
  dashMindBlock: { gap: 10 },
  dashMindHeader: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  dashMindIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashMindHeaderText: { flex: 1, minWidth: 0 },
  dashKicker: { fontSize: 10, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 4 },
  dashMindScoreValue: { fontSize: 34, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  dashTileCaption: { fontSize: 11, lineHeight: 15, marginTop: 0 },
  dashTimerHint: { fontSize: 11, fontWeight: '600', marginTop: 4 },
  dashScoreTrack: { height: 6, borderRadius: 999, overflow: 'hidden', marginTop: 8 },
  dashScoreFill: { height: '100%', borderRadius: 999 },
  dashBrainLine: { fontSize: 12, lineHeight: 16, marginTop: 10 },
  dashSectionTitle: { fontSize: 15, fontWeight: '800', marginBottom: 6 },
  dashSectionSub: { fontSize: 12, lineHeight: 17, marginBottom: 10 },
  pauseListBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  pauseListText: { flex: 1, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  pauseListEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  pauseListEditLabel: { flex: 1, fontSize: 15, fontWeight: '700' },
  culpritList: { gap: 12 },
  culpritRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  culpritIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  culpritCopy: { flex: 1, minWidth: 0 },
  culpritLabel: { fontSize: 14, fontWeight: '700', marginBottom: 4 },
  culpritTrack: { height: 5, borderRadius: 999, overflow: 'hidden' },
  culpritFill: { height: '100%', borderRadius: 999 },
  culpritTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingVertical: 8,
    paddingHorizontal: 2,
  },
  culpritTotalLabel: { fontSize: 12, fontWeight: '600' },
  culpritTotalValue: { fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  culpritLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  culpritMinutes: { fontSize: 12, fontWeight: '700' },
  scroll: { paddingHorizontal: 20, paddingTop: 12, gap: 14 },
  advancedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
  advancedToggleTitle: { fontSize: 16, fontWeight: '700' },
  advancedToggleSub: { fontSize: 12, lineHeight: 17, marginTop: 4 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  verseQuote: {
    borderLeftWidth: 3,
    paddingLeft: 14,
    paddingVertical: 8,
    marginTop: 12,
  },
  verseRef: { fontSize: 12, fontWeight: '800', letterSpacing: 0.6, marginBottom: 8 },
  verseBody: { fontSize: 16, lineHeight: 24, fontStyle: 'italic' },
  countdownRow: { marginTop: 16, alignItems: 'center' },
  dotsRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  prepDot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1 },
  countdownMeta: { fontSize: 12, fontWeight: '600' },

  creamSectionTitle: { fontSize: 18, fontWeight: '800', textAlign: 'center', marginBottom: 8 },
  creamMuted: { fontSize: 14, lineHeight: 20, textAlign: 'center' },

  creamBtn: {
    marginTop: 18,
    borderRadius: 999,
    paddingVertical: 16,
    alignItems: 'center',
  },
  creamBtnText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  creamGhost: { marginTop: 14, paddingVertical: 8, alignItems: 'center' },
  creamGhostText: { fontSize: 15, fontWeight: '600' },
  creamOutlineBtn: {
    marginTop: 16,
    borderRadius: 999,
    paddingVertical: 14,
    borderWidth: 2,
    borderColor: 'rgba(0,0,0,0.12)',
    alignItems: 'center',
  },
  creamOutlineText: { fontSize: 16, fontWeight: '700' },

  unlockedInline: {
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 6,
  },
  timerPresetsLabel: { fontSize: 12, textAlign: 'center', marginBottom: 12, fontWeight: '600' },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
  presetChip: {
    flex: 1,
    minWidth: '20%',
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  presetChipText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
  },
  inputCompact: { flex: 1, minWidth: 0 },
  customGo: { minWidth: 72, borderRadius: 999, paddingVertical: 14, alignItems: 'center' },
  customGoText: { color: '#fff', fontWeight: '800', fontSize: 15 },

  activeCard: { padding: 18, alignItems: 'stretch' },
  timer: { fontSize: 42, fontVariant: ['tabular-nums'], fontWeight: '200', textAlign: 'center' },

  guideStep: { fontSize: 14, lineHeight: 22, marginBottom: 8, paddingLeft: 2 },
  brickHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  brickSwitchTrack: {
    width: 54,
    height: 32,
    borderRadius: 16,
    padding: 3,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.14)',
  },
  brickSwitchTrackOn: {
    backgroundColor: BR.coral,
  },
  brickSwitchKnob: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#fff',
  },
  brickSwitchKnobOn: {
    marginLeft: 'auto',
  },
  snoozeHint: { fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 4 },
  interventionLabel: { fontSize: 12, fontWeight: '800', textTransform: 'lowercase', letterSpacing: 0.5 },
  presetRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  presetPill: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: 'center',
  },
  presetPillText: { fontSize: 14, fontWeight: '800' },

  settingsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  settingsLinkText: { flex: 1, fontSize: 13 },

  focusBrickIntro: { gap: 14 },
  buildHintBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 4,
  },
  buildHintText: { flex: 1, fontSize: 13, lineHeight: 19 },
  brickDashboardRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  focusBrickBody: { fontSize: 14, lineHeight: 22 },
  focusHowLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  focusHowLinkText: { flex: 1, fontWeight: '700', fontSize: 14 },
  setupModalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', padding: 24 },
  setupModalCard: { borderRadius: 20, borderWidth: 1, padding: 22, maxWidth: 420, width: '100%', alignSelf: 'center' },
  setupModalTitle: { fontSize: 20, fontWeight: '800', marginBottom: 14, textAlign: 'center' },
  setupModalBody: { fontSize: 15, lineHeight: 23 },
  setupModalDots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 16, marginBottom: 8 },
  setupDot: { width: 8, height: 8, borderRadius: 4 },
  setupModalActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, gap: 12 },
  setupGhostBtn: { paddingVertical: 12, paddingHorizontal: 8, minWidth: 72 },
  setupGhostBtnText: { fontSize: 16, fontWeight: '700' },
  setupPrimaryBtn: { flex: 1, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  setupPrimaryBtnText: { fontSize: 16, fontWeight: '800' },
  setupSkip: { alignItems: 'center', paddingTop: 14 },
});
