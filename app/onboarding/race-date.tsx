import { useEffect, useMemo, useState } from 'react';
import type { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Modal, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import * as Haptics from 'expo-haptics';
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

export default function RaceDateScreen() {
  const router = useRouter();
  const { onboardingData, updateOnboardingData } = useOnboarding();
  const { transitionPush } = useOnboardingTransition();

  const [raceDateUndecided, setRaceDateUndecided] = useState(
    () => onboardingData.raceDateUndecided === true
  );
  const [raceDate, setRaceDate] = useState<string | undefined>(() => onboardingData.raceDate);

  const [iosPickerOpen, setIosPickerOpen] = useState(false);
  const [iosTempDate, setIosTempDate] = useState(() => new Date());
  const [showAndroidPicker, setShowAndroidPicker] = useState(false);

  const dateDisplay = useMemo(() => {
    if (raceDateUndecided) return 'Let AI plan your race date';
    if (raceDate) {
      try {
        return format(parseYmd(raceDate), 'MMMM d, yyyy');
      } catch {
        return 'Select date';
      }
    }
    return 'Select date';
  }, [raceDate, raceDateUndecided]);

  const pickerValue = raceDate ? parseYmd(raceDate) : new Date();

  useEffect(() => {
    const t = onboardingData.runningTarget;
    if (!t || t === 'general') {
      router.replace('/onboarding/current-practice');
    }
  }, [onboardingData.runningTarget, router]);

  const valid = raceDateUndecided || !!raceDate;

  const onNext = async () => {
    if (!valid) return;
    await updateOnboardingData({
      raceDate: raceDateUndecided ? undefined : raceDate,
      raceDateUndecided: raceDateUndecided || undefined,
    });
    await transitionPush('/onboarding/plan-start');
  };

  const openDatePicker = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIosTempDate(raceDate ? parseYmd(raceDate) : new Date());
    if (Platform.OS === 'ios') {
      setIosPickerOpen(true);
    } else {
      setShowAndroidPicker(true);
    }
  };

  const confirmIosDate = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setRaceDate(toYmd(iosTempDate));
    setRaceDateUndecided(false);
    setIosPickerOpen(false);
  };

  const onAndroidDateChange = (event: DateTimePickerEvent, selected?: Date) => {
    setShowAndroidPicker(false);
    if (event.type === 'dismissed' || !selected) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setRaceDate(toYmd(selected));
    setRaceDateUndecided(false);
  };

  const handleLetAiChoose = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setRaceDateUndecided(true);
    setRaceDate(undefined);
    setIosPickerOpen(false);
    setShowAndroidPicker(false);
  };

  return (
    <OnboardingStepLayout
      title="Your race"
      subtitle="We’ll line up your week so the long run and build match what you’re training for."
    >
      <View>
        <Text style={styles.blockLabel}>Race date</Text>
        <Text style={styles.blockSub}>When is your race?</Text>

        <TouchableOpacity style={styles.dateButton} onPress={openDatePicker} activeOpacity={0.85}>
          <Text style={styles.dateButtonText}>{dateDisplay}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.chooseAiButton} onPress={handleLetAiChoose} activeOpacity={0.85}>
          <Text style={styles.chooseAiText}>Let AI choose optimal date</Text>
        </TouchableOpacity>

        {Platform.OS === 'android' && showAndroidPicker ? (
          <DateTimePicker
            value={pickerValue}
            mode="date"
            display="default"
            onChange={onAndroidDateChange}
            minimumDate={new Date()}
            maximumDate={new Date(new Date().getFullYear() + 3, 11, 31)}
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
              <Text style={styles.modalTitle}>Race date</Text>
              <DateTimePicker
                value={iosTempDate}
                mode="date"
                display="spinner"
                themeVariant="dark"
                onChange={(_, d) => d && setIosTempDate(d)}
                minimumDate={new Date()}
                maximumDate={new Date(new Date().getFullYear() + 3, 11, 31)}
              />
              <TouchableOpacity style={styles.modalDone} onPress={confirmIosDate} activeOpacity={0.9}>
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
  dateButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: BORDER,
    marginBottom: 12,
  },
  dateButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
  },
  chooseAiButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: BORDER,
    marginBottom: 8,
  },
  chooseAiText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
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
