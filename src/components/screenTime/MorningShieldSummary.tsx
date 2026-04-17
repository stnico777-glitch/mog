import { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, AppState, type AppStateStatus } from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AuthorizationStatus } from 'react-native-device-activity';
import { useAppTheme } from '../../theme';
import { APP_NAME } from '../../config/env';
import { getActiveSession, type ActiveFocusSession } from '../../services/screenTimeBlockerService';
import { hasUnlockedToday } from '../../services/prayerLockService';
import {
  getNativeScheduleConfigured,
  getNativeAuthorizationStatus,
  nativePrayerLockBlockingAvailable,
} from '../../services/nativePrayerLockBlocking';
import { getBrickModeEnabled, getSnoozeEndsAtMs } from '../../services/brickModeService';

function formatCountdown(ms: number): string {
  const totalS = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalS / 60);
  const s = totalS % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

type Props = {
  /** When false, hide CTAs (e.g. guest preview). */
  interactive?: boolean;
  /** Tighter card when nested inside another surface (e.g. Schedule step). */
  embedded?: boolean;
};

export function MorningShieldSummary({ interactive = true, embedded = false }: Props) {
  const router = useRouter();
  const { darkGlass } = useAppTheme();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [active, setActive] = useState<ActiveFocusSession | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [scheduleReady, setScheduleReady] = useState(false);
  const [brick, setBrick] = useState(false);
  const [snoozeEnd, setSnoozeEnd] = useState<number | null>(null);
  const [authStatus, setAuthStatus] = useState<number | null>(null);

  const iosNative = nativePrayerLockBlockingAvailable();
  const authApproved = authStatus === AuthorizationStatus.approved;

  const refresh = useCallback(async () => {
    const [session, u, sched, brickOn, snooze, auth] = await Promise.all([
      getActiveSession(),
      hasUnlockedToday(),
      getNativeScheduleConfigured(),
      getBrickModeEnabled(),
      getSnoozeEndsAtMs(),
      Promise.resolve(getNativeAuthorizationStatus()),
    ]);
    setActive(session);
    setUnlocked(u);
    setScheduleReady(sched);
    setBrick(brickOn);
    setSnoozeEnd(snooze);
    setAuthStatus(auth);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (next === 'active') void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  useEffect(() => {
    if (!active && !(snoozeEnd && Date.now() < snoozeEnd)) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active, snoozeEnd]);

  const remainingFocusMs = active ? Math.max(0, active.endTimeMs - nowMs) : 0;
  const snoozeActive = snoozeEnd != null && nowMs < snoozeEnd;

  const openFocus = () => {
    if (!interactive) return;
    router.push('/(tabs)/screen-time');
  };

  let title = 'Morning shield';
  let subtitle = 'Put distractions behind a shield until you have done the work.';
  let statusIcon: React.ComponentProps<typeof MaterialCommunityIcons>['name'] = 'shield-outline';
  let showCta = interactive;

  if (Platform.OS !== 'ios' || !iosNative) {
    title = 'Morning shield (iOS)';
    subtitle = 'Screen Time shields work on iOS. You can still run your faith and movement stack here.';
    statusIcon = 'cellphone-information';
  } else if (authStatus != null && !authApproved) {
    title = 'Allow Screen Time';
    subtitle = `${APP_NAME} needs Screen Time access to guard your morning from stray scrolling.`;
    statusIcon = 'lock-alert-outline';
  } else if (!scheduleReady) {
    title = 'Finish morning shield';
    subtitle = 'Pick apps to pause and set your daily window in Focus.';
    statusIcon = 'shield-half-full';
  } else if (snoozeActive && snoozeEnd) {
    title = 'Shield snoozed';
    subtitle = `Resumes in ${formatCountdown(snoozeEnd - nowMs)}.`;
    statusIcon = 'sleep';
    showCta = true;
  } else if (brick) {
    title = 'Brick mode';
    subtitle = 'Strict blocking is on — open Focus to adjust.';
    statusIcon = 'cube-outline';
  } else if (active && remainingFocusMs > 0) {
    title = 'Focus session';
    subtitle = `${formatCountdown(remainingFocusMs)} left on your timer.`;
    statusIcon = 'timer-sand';
  } else if (unlocked) {
    title = 'Morning unlock done';
    subtitle = 'You cleared today’s shield. Come back tomorrow.';
    statusIcon = 'check-decagram-outline';
    showCta = false;
  } else {
    title = 'Shield ready';
    subtitle = 'Distracting apps stay blocked until you finish your unlock flow in Focus.';
    statusIcon = 'shield-lock-outline';
  }

  return (
    <View
      style={[
        styles.wrap,
        embedded && styles.wrapEmbedded,
        { borderColor: darkGlass.border, backgroundColor: darkGlass.tabBarSurface },
      ]}
    >
      <View style={styles.row}>
        <View style={[styles.iconCircle, { backgroundColor: darkGlass.screenAccent + '22' }]}>
          <MaterialCommunityIcons name={statusIcon} size={24} color={darkGlass.screenAccent} />
        </View>
        <View style={styles.copy}>
          <Text style={[styles.title, { color: darkGlass.textPrimary }]}>{title}</Text>
          <Text style={[styles.sub, { color: darkGlass.textMuted }]}>{subtitle}</Text>
        </View>
      </View>
      {showCta ? (
        <TouchableOpacity
          style={[styles.cta, { backgroundColor: darkGlass.screenAccent }]}
          onPress={openFocus}
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityLabel="Open Focus and morning shield settings"
        >
          <Text style={[styles.ctaText, { color: darkGlass.textPrimary }]}>Open Focus</Text>
          <MaterialCommunityIcons name="chevron-right" size={20} color={darkGlass.textPrimary} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
  },
  wrapEmbedded: {
    marginBottom: 0,
    padding: 12,
    borderRadius: 14,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  sub: { fontSize: 14, lineHeight: 20 },
  cta: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 12,
    borderRadius: 12,
  },
  ctaText: { fontSize: 15, fontWeight: '700' },
});
