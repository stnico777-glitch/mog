import { Platform } from 'react-native';
import { AuthorizationStatus } from 'react-native-device-activity';
import type { DeviceActivitySchedule, ShieldActions, ShieldConfiguration } from 'react-native-device-activity';
import { APP_SCHEME } from '../config/appIdentifiers';
import { PRAYER_LOCK_ACTIVITY, USAGE_DIGEST_ACTIVITY } from './nativePrayerLockBlocking';
export const BRICK_ALLOWLIST_SELECTION_ID = 'soulpace_brick_allowlist';
export const BRICK_SHIELD_ID = 'soulpace_brick_shield';
export const BRICK_SNOOZE_ACTIVITY = 'soulpace_brick_snooze';
/** Deep link handled by `app/focus-snooze.tsx` (must match app.json scheme). */
export const FOCUS_SNOOZE_URL = `${APP_SCHEME}://focus-snooze`;

type RNDeviceActivity = typeof import('react-native-device-activity');

function loadModule(): RNDeviceActivity | null {
  if (Platform.OS !== 'ios') return null;
  try {
    return require('react-native-device-activity') as RNDeviceActivity;
  } catch {
    return null;
  }
}

export function nativeBrickBlockingAvailable(): boolean {
  return !!loadModule()?.isAvailable?.();
}

function deviceActivityScheduleForMinutesFromNow(minutes: number): DeviceActivitySchedule {
  const start = new Date();
  const end = new Date(start.getTime() + Math.max(1, minutes) * 60_000);
  return {
    intervalStart: {
      hour: start.getHours(),
      minute: start.getMinutes(),
      second: start.getSeconds(),
    },
    intervalEnd: {
      hour: end.getHours(),
      minute: end.getMinutes(),
      second: end.getSeconds(),
    },
    repeats: false,
  };
}

export function buildBrickShieldCopy(preset: 'playful' | 'minimal'): {
  shieldConfiguration: ShieldConfiguration;
  shieldActions: ShieldActions;
} {
  const playful = preset === 'playful';
  const shieldConfiguration: ShieldConfiguration = playful
    ? {
        title: 'hey — your brain called',
        subtitle: 'Brick mode is on. Tap below only if you really need a timed break.',
        iconSystemName: 'brain.head.profile',
        primaryButtonLabel: "I'm good",
        secondaryButtonLabel: 'Snooze in app…',
        backgroundColor: { red: 250, green: 248, blue: 244, alpha: 1 },
        titleColor: { red: 20, green: 20, blue: 20, alpha: 1 },
        subtitleColor: { red: 90, green: 90, blue: 90, alpha: 1 },
        primaryButtonBackgroundColor: { red: 102, green: 198, blue: 163, alpha: 1 },
        primaryButtonLabelColor: { red: 255, green: 255, blue: 255, alpha: 1 },
      }
    : {
        title: 'Focus',
        subtitle: 'This app is paused while brick mode is on.',
        iconSystemName: 'moon.zzz.fill',
        primaryButtonLabel: 'Close',
        secondaryButtonLabel: 'Timed snooze',
        backgroundColor: { red: 255, green: 255, blue: 255, alpha: 1 },
        titleColor: { red: 20, green: 20, blue: 20, alpha: 1 },
        subtitleColor: { red: 90, green: 90, blue: 90, alpha: 1 },
        primaryButtonBackgroundColor: { red: 66, green: 133, blue: 244, alpha: 1 },
        primaryButtonLabelColor: { red: 255, green: 255, blue: 255, alpha: 1 },
      };

  const secondaryOpen = {
    behavior: 'close' as const,
    type: 'openUrl',
    url: FOCUS_SNOOZE_URL,
  } as unknown as ShieldActions['secondary'];

  const shieldActions: ShieldActions = {
    primary: { behavior: 'close' },
    secondary: secondaryOpen,
  };

  return { shieldConfiguration, shieldActions };
}

/** Persist per-id shield and copy to default keys used by Managed Settings. */
export function syncBrickShieldToStore(
  preset: 'playful' | 'minimal',
  triggeredBy: string
): void {
  const m = loadModule();
  if (!m?.isAvailable?.()) return;
  const { shieldConfiguration, shieldActions } = buildBrickShieldCopy(preset);
  m.updateShieldWithId(shieldConfiguration, shieldActions as ShieldActions, BRICK_SHIELD_ID);
  m.updateShield(shieldConfiguration, shieldActions as ShieldActions, triggeredBy);
}

export function configureBrickSnoozeReblockActions(): void {
  const m = loadModule();
  if (!m?.isAvailable?.()) return;
  m.cleanUpAfterActivity(BRICK_SNOOZE_ACTIVITY);
  m.stopMonitoring([BRICK_SNOOZE_ACTIVITY]);
  m.configureActions({
    activityName: BRICK_SNOOZE_ACTIVITY,
    callbackName: 'intervalDidEnd',
    actions: [{ type: 'enableBlockAllMode', shieldId: BRICK_SHIELD_ID }],
  });
}

export function readNativeIsBlockingAll(): boolean {
  const m = loadModule();
  if (!m?.isAvailable?.()) return false;
  try {
    const v = m.userDefaultsGet?.('isBlockingAll');
    return v === true || v === 1 || v === '1';
  } catch {
    return false;
  }
}

export async function enableStrictBrick(preset: 'playful' | 'minimal'): Promise<void> {
  const m = loadModule();
  if (!m?.isAvailable?.()) throw new Error('Screen Time is not available on this build.');
  if (m.getAuthorizationStatus() !== AuthorizationStatus.approved) {
    throw new Error('Screen Time access was not granted.');
  }
  m.stopMonitoring([BRICK_SNOOZE_ACTIVITY]);
  m.cleanUpAfterActivity(BRICK_SNOOZE_ACTIVITY);
  const token = m.getFamilyActivitySelectionId(BRICK_ALLOWLIST_SELECTION_ID);
  if (!token) {
    throw new Error('Choose at least one app to always allow (include this app) before turning on brick mode.');
  }
  const meta = m.activitySelectionMetadata?.({ activitySelectionId: BRICK_ALLOWLIST_SELECTION_ID });
  if (!meta || meta.applicationCount + meta.categoryCount + meta.webDomainCount < 1) {
    throw new Error('Always-allow list looks empty. Pick apps again.');
  }

  configureBrickSnoozeReblockActions();
  syncBrickShieldToStore(preset, 'brick_enable');

  try {
    m.addSelectionToWhitelistAndUpdateBlock(
      { activitySelectionId: BRICK_ALLOWLIST_SELECTION_ID },
      'brick_allowlist_seed'
    );
  } catch (e) {
    throw new Error(
      e instanceof Error && e.message.includes('Whitelist')
        ? 'Turn on “categories” style for the allow list (picker setting) and pick again — iOS needs that for whitelisting.'
        : e instanceof Error
          ? e.message
          : 'Could not apply allow list.'
    );
  }

  m.stopMonitoring([PRAYER_LOCK_ACTIVITY, USAGE_DIGEST_ACTIVITY]);
  m.enableBlockAllMode('brick_on');
  m.refreshManagedSettingsStore?.();
}

export async function disableStrictBrick(): Promise<void> {
  const m = loadModule();
  if (!m?.isAvailable?.()) return;
  m.stopMonitoring([BRICK_SNOOZE_ACTIVITY]);
  m.cleanUpAfterActivity(BRICK_SNOOZE_ACTIVITY);
  m.disableBlockAllMode('brick_off');
  try {
    m.removeSelectionFromWhitelistAndUpdateBlock(
      { activitySelectionId: BRICK_ALLOWLIST_SELECTION_ID },
      'brick_off_clear_allowlist'
    );
  } catch {
    /* selection may be missing or iOS version quirks */
  }
  m.refreshManagedSettingsStore?.();
}

export async function startBrickSnoozeFromApp(minutes: number): Promise<void> {
  const m = loadModule();
  if (!m?.isAvailable?.()) throw new Error('Screen Time is not available.');
  if (m.getAuthorizationStatus() !== AuthorizationStatus.approved) {
    throw new Error('Screen Time access was not granted.');
  }
  configureBrickSnoozeReblockActions();
  m.disableBlockAllMode('brick_snooze_start');
  const schedule = deviceActivityScheduleForMinutesFromNow(minutes);
  await m.startMonitoring(BRICK_SNOOZE_ACTIVITY, schedule, []);
  m.refreshManagedSettingsStore?.();
}
