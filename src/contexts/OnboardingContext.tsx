import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase, SUPABASE_IS_CONFIGURED } from '../services/supabase/client';
import { useAuth } from './AuthContext';
import { safeAsyncStorage } from '../services/safeAsyncStorage';
import { generate } from '../services/trainingPlan';
import { trackEvent } from '../services/analyticsService';
import { syncUserReminders } from '../services/notificationService';

export type OnboardingData = {
  faithPainPoints?: string[];
  faithGoals?: string[];
  currentPractice?: string;
  /** AI weekly plans: Soul Pace is faith + running; `lifting` only for legacy profiles. */
  fitnessGoal?: 'running' | 'lifting' | 'hybrid' | 'general';
  /** Single-chip movement style from simplified onboarding (e.g. "Walk / easy cardio"). */
  movementPreference?: string;
  /** Typical wake window for morning shield copy (e.g. before_6, 6_to_7). */
  morningWakeWindow?: string;
  /** Running branch: experience level (e.g. beginner / building / experienced). */
  runningExperience?: string;
  /** Running branch: target distance or focus. */
  runningTarget?: string;
  /** Target race date (YYYY-MM-DD). Omitted if `raceDateUndecided`. */
  raceDate?: string;
  /** User has not committed to a race date yet. */
  raceDateUndecided?: boolean;
  /** First day of the generated training calendar (race path). */
  planStartPreference?: 'today' | 'tomorrow' | 'custom';
  /** When `planStartPreference` is `custom`, ISO date (YYYY-MM-DD). */
  planStartDate?: string;
  /** Preferred long run day: `mon`–`sun`. */
  longRunDay?: string;
  /** Lifting branch: style / split (also mirrored into workoutType for AI). */
  liftingStyle?: string;
  /** Hybrid branch: balance preference. */
  hybridPriority?: string;
  /** Glaze problem step: selected challenge ids (e.g. phone_mornings, rhythm_discipline). */
  glazeChallengeIds?: string[];
  /** @deprecated Prefer liftingStyle; kept for migrated profiles. */
  workoutType?: string;
  workoutFrequency?: number;
  availableDays?: string[];
  notifications?: {
    morningReminders?: boolean;
    prayerReminder?: boolean;
    workoutReminder?: boolean;
    morningTime?: string;
    prayerTime?: string;
    workoutTime?: string;
    prayerTimes?: string[];
    workoutTimes?: string[];
  };
};

type OnboardingContextType = {
  onboardingData: OnboardingData;
  isOnboardingComplete: boolean;
  isLoading: boolean;
  updateOnboardingData: (data: Partial<OnboardingData>) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  resetOnboarding: () => Promise<void>;
};

const defaultData: OnboardingData = {};
const DEV_AUTH_USER_PREFIX = 'local-dev-';

/** Drop fields removed from onboarding UI so persisted JSON stays clean. */
function sanitizeOnboardingData(input: OnboardingData): OnboardingData {
  const o = { ...input };
  delete (o as Record<string, unknown>).raceGoalTime;
  return o;
}

function getDevOnboardingKey(userId: string) {
  return `soulpace_dev_onboarding_${userId}`;
}

function getLegacyDevOnboardingKey(userId: string) {
  return `mog_dev_onboarding_${userId}`;
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [onboardingData, setOnboardingData] = useState<OnboardingData>(defaultData);
  const [isOnboardingComplete, setIsOnboardingComplete] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const isDevLocalProfileMode = __DEV__ && !SUPABASE_IS_CONFIGURED && !!user?.id?.startsWith(DEV_AUTH_USER_PREFIX);

  const loadProfile = useCallback(async (userId: string) => {
    if (__DEV__ && !SUPABASE_IS_CONFIGURED && userId.startsWith(DEV_AUTH_USER_PREFIX)) {
      let serialized = await safeAsyncStorage.getItem(getDevOnboardingKey(userId));
      if (!serialized) {
        serialized = await safeAsyncStorage.getItem(getLegacyDevOnboardingKey(userId));
      }
      if (serialized) {
        const parsed = JSON.parse(serialized) as { onboardingData: OnboardingData; onboardingComplete: boolean };
        setOnboardingData(sanitizeOnboardingData(parsed.onboardingData || defaultData));
        setIsOnboardingComplete(!!parsed.onboardingComplete);
      } else {
        setOnboardingData(defaultData);
        setIsOnboardingComplete(false);
      }
      setIsLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('onboarding_data, onboarding_complete')
        .eq('id', userId)
        .single();
      if (!error && data) {
        setOnboardingData(sanitizeOnboardingData(((data.onboarding_data as OnboardingData) || defaultData)));
        setIsOnboardingComplete(!!data.onboarding_complete);
      } else {
        setOnboardingData(defaultData);
        setIsOnboardingComplete(false);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user?.id) {
      setOnboardingData(defaultData);
      setIsOnboardingComplete(false);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    loadProfile(user.id);
  }, [user?.id, loadProfile]);

  useEffect(() => {
    if (!user?.id) return;
    if (!onboardingData.notifications) return;
    syncUserReminders(user.id, onboardingData.notifications).catch((error) => {
      console.warn('Failed to sync reminders', error);
    });
  }, [user?.id, onboardingData.notifications]);

  const updateOnboardingData = useCallback(
    async (data: Partial<OnboardingData>) => {
      const next = sanitizeOnboardingData({ ...onboardingData, ...data });
      setOnboardingData(next);
      if (!user?.id) return;

      if (isDevLocalProfileMode) {
        await safeAsyncStorage.setItem(
          getDevOnboardingKey(user.id),
          JSON.stringify({
            onboardingData: next,
            onboardingComplete: isOnboardingComplete,
          })
        );
        return;
      }

      await supabase.from('profiles').update({ onboarding_data: next, updated_at: new Date().toISOString() }).eq('id', user.id);
    },
    [user?.id, onboardingData, isDevLocalProfileMode, isOnboardingComplete]
  );

  const completeOnboarding = useCallback(async () => {
    if (!user?.id) {
      setIsOnboardingComplete(true);
      return;
    }

    const finalData = sanitizeOnboardingData(onboardingData);

    if (isDevLocalProfileMode) {
      await safeAsyncStorage.setItem(
        getDevOnboardingKey(user.id),
        JSON.stringify({
          onboardingData: finalData,
          onboardingComplete: true,
        })
      );
      setIsOnboardingComplete(true);
      await trackEvent(user.id, 'onboarding_completed');
      await generate(user.id, finalData as Record<string, unknown>);
      return;
    }

    await supabase
      .from('profiles')
      .update({
        onboarding_data: finalData,
        onboarding_complete: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);
    setIsOnboardingComplete(true);
    await trackEvent(user.id, 'onboarding_completed');
    await generate(user.id, finalData as Record<string, unknown>);
  }, [user?.id, isDevLocalProfileMode, onboardingData]);

  const resetOnboarding = useCallback(async () => {
    if (!user?.id) {
      setOnboardingData(defaultData);
      setIsOnboardingComplete(false);
      return;
    }

    if (isDevLocalProfileMode) {
      await safeAsyncStorage.setItem(
        getDevOnboardingKey(user.id),
        JSON.stringify({
          onboardingData: defaultData,
          onboardingComplete: false,
        })
      );
      setOnboardingData(defaultData);
      setIsOnboardingComplete(false);
      return;
    }

    await supabase.from('profiles').update({ onboarding_data: defaultData, onboarding_complete: false, updated_at: new Date().toISOString() }).eq('id', user.id);
    setOnboardingData(defaultData);
    setIsOnboardingComplete(false);
  }, [user?.id, isDevLocalProfileMode]);

  const value: OnboardingContextType = {
    onboardingData,
    isOnboardingComplete,
    isLoading,
    updateOnboardingData,
    completeOnboarding,
    resetOnboarding,
  };

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding() {
  const ctx = useContext(OnboardingContext);
  if (ctx === undefined) throw new Error('useOnboarding must be used within OnboardingProvider');
  return ctx;
}
