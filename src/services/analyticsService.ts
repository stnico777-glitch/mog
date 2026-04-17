import { supabase } from './supabase/client';
import { safeAsyncStorage } from './safeAsyncStorage';

type AnalyticsEventName =
  | 'onboarding_completed'
  | 'first_routine_generated'
  | 'journal_saved'
  | 'workout_logged'
  | 'daily_loop_completed'
  | 'home_day_selected'
  | 'daily_start_completed'
  | 'day2_open'
  | 'day3_open'
  | 'day7_open';

export type AnalyticsEvent = {
  id: string;
  user_id: string;
  event_name: AnalyticsEventName;
  event_date: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

const LOCAL_EVENT_KEY = 'soulpace_analytics_events';
const FIRST_OPEN_PREFIX = 'soulpace_first_open_';
const DAY_EVENT_PREFIX = 'soulpace_day_event_';

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function dayDiff(fromDate: string, toDate: string): number {
  const from = new Date(`${fromDate}T00:00:00.000Z`).getTime();
  const to = new Date(`${toDate}T00:00:00.000Z`).getTime();
  return Math.floor((to - from) / 86400000);
}

async function appendLocalEvent(event: Omit<AnalyticsEvent, 'id' | 'created_at'>) {
  const raw = await safeAsyncStorage.getItem(LOCAL_EVENT_KEY);
  const existing = raw ? (JSON.parse(raw) as AnalyticsEvent[]) : [];
  const next: AnalyticsEvent = {
    ...event,
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    created_at: new Date().toISOString(),
  };
  await safeAsyncStorage.setItem(LOCAL_EVENT_KEY, JSON.stringify([next, ...existing].slice(0, 500)));
}

export async function trackEvent(
  userId: string,
  eventName: AnalyticsEventName,
  metadata?: Record<string, unknown>
): Promise<void> {
  if (!userId) return;

  const eventDate = today();
  const payload = {
    user_id: userId,
    event_name: eventName,
    event_date: eventDate,
    metadata: metadata || null,
  };

  const { error } = await supabase.from('app_events').insert(payload);
  if (error) {
    await appendLocalEvent(payload);
  }
}

export async function trackAppOpenMilestones(userId: string): Promise<void> {
  if (!userId) return;
  const firstOpenKey = `${FIRST_OPEN_PREFIX}${userId}`;
  const firstOpen = await safeAsyncStorage.getItem(firstOpenKey);
  const todayDate = today();

  if (!firstOpen) {
    await safeAsyncStorage.setItem(firstOpenKey, todayDate);
    return;
  }

  const elapsedDays = dayDiff(firstOpen, todayDate);
  if (elapsedDays < 1) return;

  if (elapsedDays >= 1) {
    const day2Key = `${DAY_EVENT_PREFIX}${userId}_day2`;
    if ((await safeAsyncStorage.getItem(day2Key)) !== '1') {
      await trackEvent(userId, 'day2_open');
      await safeAsyncStorage.setItem(day2Key, '1');
    }
  }

  if (elapsedDays >= 2) {
    const day3Key = `${DAY_EVENT_PREFIX}${userId}_day3`;
    if ((await safeAsyncStorage.getItem(day3Key)) !== '1') {
      await trackEvent(userId, 'day3_open');
      await safeAsyncStorage.setItem(day3Key, '1');
    }
  }

  if (elapsedDays >= 6) {
    const day7Key = `${DAY_EVENT_PREFIX}${userId}_day7`;
    if ((await safeAsyncStorage.getItem(day7Key)) !== '1') {
      await trackEvent(userId, 'day7_open');
      await safeAsyncStorage.setItem(day7Key, '1');
    }
  }
}

export type RetentionSnapshot = {
  hasDay1Retention: boolean;
  hasDay2Open: boolean;
  hasDay3Open: boolean;
  hasDay7Open: boolean;
  actionsInFirst24h: number;
};

export async function getRetentionSnapshot(userId: string): Promise<RetentionSnapshot> {
  if (!userId) {
    return { hasDay1Retention: false, hasDay2Open: false, hasDay3Open: false, hasDay7Open: false, actionsInFirst24h: 0 };
  }

  const { data } = await supabase
    .from('app_events')
    .select('event_name, created_at')
    .eq('user_id', userId)
    .in('event_name', ['day2_open', 'day3_open', 'day7_open', 'journal_saved', 'workout_logged', 'onboarding_completed'])
    .order('created_at', { ascending: true });

  const rows = (data || []) as Array<{ event_name: string; created_at: string }>;
  const onboarding = rows.find((row) => row.event_name === 'onboarding_completed');
  const firstAnchorTime = onboarding ? new Date(onboarding.created_at).getTime() : Date.now();
  const cutoff = firstAnchorTime + 86400000;
  const first24hActions = rows.filter((row) => {
    if (!['journal_saved', 'workout_logged'].includes(row.event_name)) return false;
    const created = new Date(row.created_at).getTime();
    return created >= firstAnchorTime && created <= cutoff;
  }).length;

  return {
    hasDay1Retention: first24hActions > 0,
    hasDay2Open: rows.some((row) => row.event_name === 'day2_open'),
    hasDay3Open: rows.some((row) => row.event_name === 'day3_open'),
    hasDay7Open: rows.some((row) => row.event_name === 'day7_open'),
    actionsInFirst24h: first24hActions,
  };
}
