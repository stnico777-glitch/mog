import { useEffect, useMemo, useState } from 'react';
import type { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Alert, Modal, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useOnboarding } from '../../src/contexts/OnboardingContext';
import { useOnboardingTransition } from '../../src/contexts/OnboardingTransitionContext';
import { OnboardingStepLayout } from '../../src/components/onboarding/OnboardingStepLayout';
import { OnboardingFooter } from '../../src/components/onboarding/OnboardingFooter';

const BORDER = 'rgba(255, 255, 255, 0.2)';
const SHEET = 'rgba(22, 24, 28, 0.98)';

function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseYmd(ymd: string): Date {
  const [a, b, c] = ymd.split('-').map(Number);
  return new Date(a, b - 1, c, 12, 0, 0, 0);
}

type Pref = 'today' | 'tomorrow' | 'custom';

export default function PlanStartScreen() {
  const router = useRouter();
  const { onboardingData, updateOnboardingData } = useOnboarding();
  const { transitionPush } = useOnboardingTransition();

  const [preference, setPreference] = useState<Pref | null>(() => {
    const p = onboardingData.planStartPreference;
    if (p === 'today' || p === 'tomorrow' || p === 'custom') return p;
    return null;
  });
  const [customYmd, setCustomYmd] = useState<string | undefined>(() =>
    onboardingData.planStartPreference === 'custom' ? onboardingData.planStartDate : undefined
  );

  const [iosPickerOpen, setIosPickerOpen] = useState(false);
  const [iosTempDate, setIosTempDate] = useState(() => new Date());
  const [showAndroidPicker, setShowAndroidPicker] = useState(false);

  useEffect(() => {
    const t = onboardingData.runningTarget;
    if (!t || t === 'general') {
      router.replace('/onboarding/current-practice');
      return;
    }
    const hasRace =
      onboardingData.raceDateUndecided === true || !!onboardingData.raceDate;
    if (!hasRace) {
      router.replace('/onboarding/race-date');
    }
  }, [onboardingData.raceDate, onboardingData.raceDateUndecided, onboardingData.runningTarget, router]);

  const raceMaxDate = useMemo(() => {
    if (onboardingData.raceDateUndecided || !onboardingData.raceDate) {
      return new Date(new Date().getFullYear() + 2, 11, 31);
    }
    try {
      return parseYmd(onboardingData.raceDate);
    } catch {
      return new Date(new Date().getFullYear() + 2, 11, 31);
    }
  }, [onboardingData.raceDate, onboardingData.raceDateUndecided]);

  const summary = useMemo(() => {
    if (preference === 'today') return 'Starts today';
    if (preference === 'tomorrow') return 'Starts tomorrow';
    if (preference === 'custom' && customYmd) {
      try {
        return `Starts ${format(parseYmd(customYmd), 'MMMM d, yyyy')}`;
      } catch {
        return 'Pick a date';
      }
    }
    return 'Choose when your plan begins';
  }, [preference, customYmd]);

  const valid =
    preference === 'today' ||
    preference === 'tomorrow' ||
    (preference === 'custom' && !!customYmd);

  const onNext = async () => {
    if (!valid || !preference) return;
    if (
      preference === 'custom' &&
      customYmd &&
      onboardingData.raceDate &&
      !onboardingData.raceDateUndecided &&
      customYmd > onboardingData.raceDate
    ) {
      Alert.alert('Start before race', 'Choose a start date on or before your race day.');
      return;
    }
    await updateOnboardingData({
      planStartPreference: preference,
      planStartDate: preference === 'custom' ? customYmd : undefined,
    });
    await transitionPush('/onboarding/long-run-day');
  };

  const pickToday = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setPreference('today');
    setCustomYmd(undefined);
    setIosPickerOpen(false);
    setShowAndroidPicker(false);
  };

  const pickTomorrow = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setPreference('tomorrow');
    setCustomYmd(undefined);
    setIosPickerOpen(false);
    setShowAndroidPicker(false);
  };

  const openCustomPicker = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const base = customYmd ? parseYmd(customYmd) : new Date();
    setIosTempDate(base);
    setPreference('custom');
    if (Platform.OS === 'ios') {
      setIosPickerOpen(true);
    } else {
      setShowAndroidPicker(true);
    }
  };

  const confirmIosCustom = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setCustomYmd(toYmd(iosTempDate));
    setPreference('custom');
    setIosPickerOpen(false);
  };

  const onAndroidDateChange = (event: DateTimePickerEvent, selected?: Date) => {
    setShowAndroidPicker(false);
    if (event.type === 'dismissed' || !selected) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setCustomYmd(toYmd(selected));
    setPreference('custom');
  };

  return (
    <OnboardingStepLayout
      title="Plan start"
      subtitle="Your training calendar runs from this day through race day — pick what fits your life."
    >
      <View>
        <Text style={styles.blockLabel}>Preferred start</Text>
        <Text style={styles.blockSub}>Today, tomorrow, or a date you’re ready to begin.</Text>

        <TouchableOpacity
          style={[styles.option, preference === 'today' && styles.optionSelected]}
          onPress={pickToday}
          activeOpacity={0.85}
        >
          <Text style={styles.optionText}>Today</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.option, preference === 'tomorrow' && styles.optionSelected]}
          onPress={pickTomorrow}
          activeOpacity={0.85}
        >
          <Text style={styles.optionText}>Tomorrow</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.option, preference === 'custom' && styles.optionSelected]}
          onPress={openCustomPicker}
          activeOpacity={0.85}
        >
          <Text style={styles.optionText}>
            {preference === 'custom' && customYmd
              ? format(parseYmd(customYmd), 'MMMM d, yyyy')
              : 'Choose a date…'}
          </Text>
        </TouchableOpacity>

        <Text style={styles.summary}>{summary}</Text>

        {Platform.OS === 'android' && showAndroidPicker ? (
          <DateTimePicker
            value={customYmd ? parseYmd(customYmd) : new Date()}
            mode="date"
            display="default"
            onChange={onAndroidDateChange}
            minimumDate={new Date()}
            maximumDate={raceMaxDate}
          />
        ) : null}
      </View>

      <OnboardingFooter
        primaryLabel="Next"
        onPrimary={() => void onNext()}
        primaryDisabled={!valid}
        showSkip={false}
      />

      {Platform.OS === 'ios' ? (
        <Modal visible={iosPickerOpen} transparent animationType="fade" onRequestClose={() => setIosPickerOpen(false)}>
          <View style={styles.modalRoot}>
            <Pressable style={styles.modalBackdrop} onPress={() => setIosPickerOpen(false)} accessibilityLabel="Dismiss" />
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Start date</Text>
              <DateTimePicker
                value={iosTempDate}
                mode="date"
                display="spinner"
                themeVariant="dark"
                onChange={(_, d) => d && setIosTempDate(d)}
                minimumDate={new Date()}
                maximumDate={raceMaxDate}
              />
              <TouchableOpacity style={styles.modalDone} onPress={confirmIosCustom} activeOpacity={0.9}>
                <Text style={styles.modalDoneText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      ) : null}
    </OnboardingStepLayout>
  );
}

const styles = StyleSheet.create({
  blockLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.92)',
    marginBottom: 4,
    marginTop: 4,
  },
  blockSub: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 12,
    lineHeight: 20,
  },
  option: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: BORDER,
    marginBottom: 10,
  },
  optionSelected: {
    borderColor: 'rgba(120, 171, 207, 0.85)',
    backgroundColor: 'rgba(120, 171, 207, 0.18)',
  },
  optionText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
  },
  summary: {
    marginTop: 8,
    fontSize: 13,
    color: 'rgba(255,255,255,0.6)',
    textAlign: 'center',
    lineHeight: 18,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: SHEET,
    borderRadius: 20,
    paddingTop: 18,
    paddingBottom: 20,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.95)',
    textAlign: 'center',
    marginBottom: 4,
  },
  modalDone: {
    marginTop: 4,
    marginHorizontal: 16,
    backgroundColor: 'rgba(255,255,255,0.32)',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    paddingVertical: 14,
    alignItems: 'center',
  },
  modalDoneText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
