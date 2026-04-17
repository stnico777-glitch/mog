import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { safeAsyncStorage } from './safeAsyncStorage';
import { supabase } from './supabase/client';

type ReminderPreferences = {
  prayerReminder?: boolean;
  workoutReminder?: boolean;
  prayerTimes?: string[];
  workoutTimes?: string[];
  prayerTime?: string;
  workoutTime?: string;
  morningTime?: string;
};

const SCHEDULE_KEY_PREFIX = 'soulpace_notif_ids_';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

function parseTime(value: string): { hour: number; minute: number } | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

async function cancelExistingSchedules(userId: string) {
  const key = `${SCHEDULE_KEY_PREFIX}${userId}`;
  const raw = await safeAsyncStorage.getItem(key);
  if (!raw) return;
  const ids = JSON.parse(raw) as string[];
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
  await safeAsyncStorage.removeItem(key);
}

async function storeSchedules(userId: string, ids: string[]) {
  await safeAsyncStorage.setItem(`${SCHEDULE_KEY_PREFIX}${userId}`, JSON.stringify(ids));
}

const REQUEST_OPTIONS: Notifications.NotificationPermissionsRequest = {
  ios: {
    allowAlert: true,
    allowBadge: true,
    allowSound: true,
  },
};

/** Used from onboarding and from sync — requests system permission if not already granted. */
export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
    return true;
  }
  const requested = await Notifications.requestPermissionsAsync(REQUEST_OPTIONS);
  return requested.granted || requested.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

export async function getNotificationPermissionGranted(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  return current.granted || current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

async function ensurePermissions(): Promise<boolean> {
  return requestNotificationPermissions();
}

async function scheduleDailyReminder(timeValue: string, title: string, body: string): Promise<string | null> {
  const parsed = parseTime(timeValue);
  if (!parsed) return null;
  return Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: parsed.hour,
      minute: parsed.minute,
    },
  });
}

export async function syncUserReminders(userId: string, preferences?: ReminderPreferences): Promise<void> {
  if (!userId || !preferences) return;

  await cancelExistingSchedules(userId);
  const hasPermission = await ensurePermissions();
  if (!hasPermission) return;

  const prayerTimes =
    preferences.prayerTimes?.length
      ? preferences.prayerTimes
      : preferences.prayerTime
        ? [preferences.prayerTime]
        : preferences.morningTime
          ? [preferences.morningTime]
          : [];

  const workoutTimes =
    preferences.workoutTimes?.length
      ? preferences.workoutTimes
      : preferences.workoutTime
        ? [preferences.workoutTime]
        : [];

  const scheduledIds: string[] = [];

  if (preferences.prayerReminder) {
    for (const time of prayerTimes) {
      const id = await scheduleDailyReminder(time, 'Prayer time', 'Take a moment to connect with God.');
      if (id) scheduledIds.push(id);
    }
  }

  if (preferences.workoutReminder) {
    for (const time of workoutTimes) {
      const id = await scheduleDailyReminder(time, 'Movement time', 'A short workout today keeps your routine strong.');
      if (id) scheduledIds.push(id);
    }
  }

  // Comeback nudge: gentle evening reminder.
  const comebackId = await scheduleDailyReminder('20:30', 'Stay consistent', 'If you missed today, restart with one small step.');
  if (comebackId) scheduledIds.push(comebackId);

  await storeSchedules(userId, scheduledIds);
}

export type InAppNotification = {
  id: string;
  user_id: string;
  actor_user_id: string | null;
  actor_first_name: string | null;
  type: string;
  title: string;
  body: string;
  entity_id: string | null;
  is_read: boolean;
  created_at: string;
};

export async function getInAppNotifications(userId: string, unreadOnly = false): Promise<InAppNotification[]> {
  let query = supabase
    .from('user_notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (unreadOnly) {
    query = query.eq('is_read', false);
  }
  const { data, error } = await query;
  if (error) {
    console.warn('getInAppNotifications error', error);
    return [];
  }
  return (data as InAppNotification[]) || [];
}

export async function markInAppNotificationRead(userId: string, notificationId: string): Promise<boolean> {
  const { error } = await supabase
    .from('user_notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('id', notificationId);
  if (error) {
    console.warn('markInAppNotificationRead error', error);
    return false;
  }
  return true;
}
