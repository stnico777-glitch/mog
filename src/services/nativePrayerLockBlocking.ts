import { Platform } from 'react-native';
import { AuthorizationStatus } from 'react-native-device-activity';
import { APP_NAME } from '../config/env';
import { safeAsyncStorage } from './safeAsyncStorage';
import { SELECTION_USAGE_PULSE_MINUTES } from './focusSelectionUsageLedger';

const SCHEDULE_OK_KEY = 'soulpace_native_prayer_lock_schedule_v1';

export const PRAYER_LOCK_SELECTION_ID = 'soulpace_prayer_lock';
export const PRAYER_LOCK_ACTIVITY = 'soulpace_daily_prayer_lock';
/** Separate Device Activity used only to count time-in-pause-list (threshold signals). */
export const USAGE_DIGEST_ACTIVITY = 'soulpace_pause_usage_digest';
export const USAGE_DIGEST_PULSE_EVENT = 'usage_pulse_5m';
const SHIELD_ID = 'soulpace_prayer_shield';

type RNDeviceActivity = typeof import('react-native-device-activity');

function loadModule(): RNDeviceActivity | null {
  if (Platform.OS !== 'ios') return null;
  try {
    return require('react-native-device-activity') as RNDeviceActivity;
  } catch {
    return null;
  }
}

export function nativePrayerLockBlockingAvailable(): boolean {
  const m = loadModule();
  return !!m?.isAvailable?.();
}

export async function markNativeScheduleConfigured(ok: boolean): Promise<void> {
  if (ok) await safeAsyncStorage.setItem(SCHEDULE_OK_KEY, '1');
  else await safeAsyncStorage.removeItem(SCHEDULE_OK_KEY);
}

export async function getNativeScheduleConfigured(): Promise<boolean> {
  try {
    const v = await safeAsyncStorage.getItem(SCHEDULE_OK_KEY);
    return v === '1';
  } catch {
    return false;
  }
}

export function getNativeAuthorizationStatus(): number | null {
  const m = loadModule();
  if (!m?.isAvailable?.()) return null;
  try {
    return m.getAuthorizationStatus();
  } catch {
    return null;
  }
}

export async function requestScreenTimeAuthorization(): Promise<void> {
  const m = loadModule();
  if (!m?.isAvailable?.()) throw new Error('Screen Time APIs are not available on this build.');
  await m.requestAuthorization('individual');
}

/** One-time (or repeated) setup: shield copy + daily window + block at start / unblock at end; then sync blocks from prayer state. */
export async function applyPrayerLockNativeProfile(): Promise<void> {
  const m = loadModule();
  if (!m?.isAvailable?.()) return;

  if (m.getAuthorizationStatus() !== AuthorizationStatus.approved) {
    throw new Error('Screen Time access was not granted.');
  }

  const token = m.getFamilyActivitySelectionId(PRAYER_LOCK_SELECTION_ID);
  if (!token) {
    throw new Error('Choose at least one app or category in the Screen Time picker first.');
  }

  m.cleanUpAfterActivity(PRAYER_LOCK_ACTIVITY);
  m.stopMonitoring([PRAYER_LOCK_ACTIVITY]);

  m.updateShieldWithId(
    {
      title: 'nah, not today',
      subtitle: `Open ${APP_NAME} and finish your daily unlock — then you're free.`,
      primaryButtonLabel: "you're right",
      iconSystemName: 'brain.head.profile',
    },
    {
      primary: { behavior: 'close' },
    },
    SHIELD_ID
  );

  m.configureActions({
    activityName: PRAYER_LOCK_ACTIVITY,
    callbackName: 'intervalDidStart',
    actions: [
      {
        type: 'blockSelection',
        familyActivitySelectionId: PRAYER_LOCK_SELECTION_ID,
        shieldId: SHIELD_ID,
      },
    ],
  });

  m.configureActions({
    activityName: PRAYER_LOCK_ACTIVITY,
    callbackName: 'intervalDidEnd',
    actions: [
      {
        type: 'unblockSelection',
        familyActivitySelectionId: PRAYER_LOCK_SELECTION_ID,
      },
    ],
  });

  await m.startMonitoring(
    PRAYER_LOCK_ACTIVITY,
    {
      intervalStart: { hour: 0, minute: 0, second: 0 },
      intervalEnd: { hour: 23, minute: 59, second: 59 },
      repeats: true,
    },
    []
  );

  await startUsageDigestMonitoring();

  await markNativeScheduleConfigured(true);
  m.refreshManagedSettingsStore?.();
}

async function startUsageDigestMonitoring(): Promise<void> {
  const m = loadModule();
  if (!m?.isAvailable?.()) return;
  if (m.getAuthorizationStatus() !== AuthorizationStatus.approved) return;
  const token = m.getFamilyActivitySelectionId(PRAYER_LOCK_SELECTION_ID);
  if (!token) return;

  const da = require('react-native-device-activity') as typeof import('react-native-device-activity');
  m.cleanUpAfterActivity(USAGE_DIGEST_ACTIVITY);
  m.stopMonitoring([USAGE_DIGEST_ACTIVITY]);

  await da.startMonitoring(
    USAGE_DIGEST_ACTIVITY,
    {
      intervalStart: { hour: 0, minute: 0, second: 0 },
      intervalEnd: { hour: 23, minute: 59, second: 59 },
      repeats: true,
    },
    [
      {
        eventName: USAGE_DIGEST_PULSE_EVENT,
        threshold: { minute: SELECTION_USAGE_PULSE_MINUTES },
        familyActivitySelection: token,
        includesPastActivity: true,
      },
    ]
  );
}

/** Stop daily monitoring and clear the local “schedule configured” flag (daily shield off). */
export async function pausePrayerLockNativeProfile(): Promise<void> {
  const m = loadModule();
  if (!m?.isAvailable?.()) {
    await markNativeScheduleConfigured(false);
    return;
  }
  try {
    m.cleanUpAfterActivity(PRAYER_LOCK_ACTIVITY);
    m.cleanUpAfterActivity(USAGE_DIGEST_ACTIVITY);
    m.stopMonitoring([PRAYER_LOCK_ACTIVITY, USAGE_DIGEST_ACTIVITY]);
  } catch {
    /* ignore */
  }
  await markNativeScheduleConfigured(false);
  m.refreshManagedSettingsStore?.();
}

/**
 * Align Managed Settings with “has user prayed today?”
 * Only runs when `scheduleActive` is true (after Apply), so picking apps in the sheet doesn’t block early.
 */
export function syncNativeBlocksWithPrayerUnlocked(
  hasUnlockedToday: boolean,
  scheduleActive: boolean
): void {
  const m = loadModule();
  if (!m?.isAvailable?.() || !scheduleActive) return;
  if (m.getAuthorizationStatus() !== AuthorizationStatus.approved) return;
  const token = m.getFamilyActivitySelectionId(PRAYER_LOCK_SELECTION_ID);
  if (!token) return;

  if (hasUnlockedToday) {
    m.unblockSelection({ activitySelectionId: PRAYER_LOCK_SELECTION_ID }, 'prayer_completed');
  } else {
    m.blockSelection({ activitySelectionId: PRAYER_LOCK_SELECTION_ID }, 'awaiting_prayer');
  }
  m.refreshManagedSettingsStore?.();
}

export function liftNativeShieldsAfterPrayer(): void {
  const m = loadModule();
  if (!m?.isAvailable?.()) return;
  if (m.getAuthorizationStatus() !== AuthorizationStatus.approved) return;
  m.unblockSelection({ activitySelectionId: PRAYER_LOCK_SELECTION_ID }, 'prayer_unlock');
  m.refreshManagedSettingsStore?.();
}

/** True when Apple’s picker saved a selection token for Focus. */
export function hasNativeFamilySelection(): boolean {
  const m = loadModule();
  if (!m?.isAvailable?.()) return false;
  return !!m.getFamilyActivitySelectionId(PRAYER_LOCK_SELECTION_ID);
}
