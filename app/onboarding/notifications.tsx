import { useCallback, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useOnboarding } from '../../src/contexts/OnboardingContext';
import { useOnboardingTransition } from '../../src/contexts/OnboardingTransitionContext';
import { OnboardingStepLayout } from '../../src/components/onboarding/OnboardingStepLayout';
import { OnboardingFooter } from '../../src/components/onboarding/OnboardingFooter';
import {
  getNotificationPermissionGranted,
  requestNotificationPermissions,
} from '../../src/services/notificationService';

const DEFAULT_PRAYER_TIME = '07:00';
const ACCENT = '#78ABCF';

/**
 * Arrow placement matches Runzo `app/onboarding/notifications.tsx`: large chevron-up,
 * bottom-right in the body, pointing toward the system permission alert.
 */
export default function NotificationsScreen() {
  const { updateOnboardingData } = useOnboarding();
  const { transitionPush } = useOnboardingTransition();
  const { height: windowHeight } = useWindowDimensions();
  const [saving, setSaving] = useState(false);

  /**
   * Ask after focus + short delay so the stack transition finishes. Prompting during the
   * navigation animation often prevents the system permission UI from showing on iOS.
   */
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web') return undefined;
      let cancelled = false;
      const timer = setTimeout(() => {
        if (cancelled) return;
        requestNotificationPermissions().catch(() => undefined);
      }, 550);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }, [])
  );

  const onNext = async () => {
    setSaving(true);
    try {
      const granted = await getNotificationPermissionGranted();
      await updateOnboardingData({
        notifications: {
          morningReminders: granted,
          prayerReminder: false,
          workoutReminder: false,
          prayerTimes: [],
          workoutTimes: [],
          morningTime: DEFAULT_PRAYER_TIME,
        },
      });
      await transitionPush('/onboarding/preferences-confirmation');
    } finally {
      setSaving(false);
    }
  };

  const onSkip = async () => {
    await transitionPush('/onboarding/preferences-confirmation');
  };

  /** Explicit height: ScrollView children don’t expand with flex like Runzo’s full-screen layout. */
  const iconAreaHeight = Math.max(320, Math.round(windowHeight * 0.48));

  return (
    <OnboardingStepLayout
      title="Morning reminders"
      subtitle="We’ll send reminders so you can stay on rhythm with prayer and movement."
      icon="bell-ring-outline"
    >
      <View style={[styles.iconContainer, { height: iconAreaHeight }]}>
        <Ionicons name="chevron-up" size={80} color={ACCENT} style={styles.chevron} />
      </View>
      <OnboardingFooter
        primaryLabel="Next"
        onPrimary={onNext}
        onSkip={onSkip}
        primaryDisabled={saving}
        primaryRightIcon={
          saving ? <ActivityIndicator color="#FFFFFF" style={{ marginLeft: 8 }} /> : undefined
        }
      />
    </OnboardingStepLayout>
  );
}

const styles = StyleSheet.create({
  /** Runzo: `app/onboarding/notifications.tsx` — bottom-right chevron, paddingBottom 137, paddingRight 65 */
  iconContainer: {
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    marginTop: 40,
    paddingBottom: 137,
    paddingRight: 65,
  },
  chevron: {
    textShadowColor: 'rgba(120, 171, 207, 0.35)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
});
