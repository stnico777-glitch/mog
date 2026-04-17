import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { format, parseISO, isValid } from 'date-fns';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, spacing } from '../../theme';
import type { DayBlock } from '../../types/routine';
import { classifyRunDay } from '../../utils/runPlanDayStyle';

type Props = {
  days: DayBlock[];
  /** YYYY-MM-DD goal race from onboarding — highlights that day as Race Day. */
  goalRaceDate?: string;
  onDaySelect?: () => void;
  onWorkoutDetailsLayout?: (y: number) => void;
  /** Syncs parent schedule when user picks a day on the calendar. */
  onSelectDate?: (isoDate: string) => void;
};

export function RoutinePlanCalendar({ days, goalRaceDate, onDaySelect, onWorkoutDetailsLayout, onSelectDate }: Props) {
  const { darkGlass } = useAppTheme();
  const [markedDates, setMarkedDates] = useState<Record<string, object>>({});
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const workoutDetailsRef = useRef<View>(null);

  const byDate = useMemo(() => {
    const m = new Map<string, DayBlock>();
    days.forEach((d) => m.set(d.date, d));
    return m;
  }, [days]);

  const classifyOpts = useMemo(() => ({ goalRaceDate }), [goalRaceDate]);

  useEffect(() => {
    const marked: Record<string, unknown> = {};
    days.forEach((day) => {
      const { color } = classifyRunDay(day, classifyOpts);
      marked[day.date] = {
        selected: true,
        selectedColor: color,
        marked: true,
        customStyles: {
          container: {
            backgroundColor: `${color}28`,
            borderRadius: 4,
            padding: 2,
          },
          text: {
            color: '#FFFFFF',
            fontWeight: '600',
          },
        },
      };
    });
    setMarkedDates(marked as Record<string, object>);
  }, [days, classifyOpts]);

  const handleDayPress = (day: { dateString: string }) => {
    if (!byDate.has(day.dateString)) return;
    onSelectDate?.(day.dateString);
    if (selectedDate === day.dateString) {
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start(() => setSelectedDate(null));
    } else {
      setSelectedDate(day.dateString);
      slideAnim.setValue(0);
      Animated.spring(slideAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }).start();
      if (onDaySelect) setTimeout(() => onDaySelect(), 100);
    }
  };

  const closeWorkoutDetails = () => {
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => setSelectedDate(null));
  };

  const selectedDay = selectedDate ? byDate.get(selectedDate) : undefined;

  /** Show the month that contains the start of the plan so long race calendars open on the right page. */
  const initialMonth = days.length ? days[0].date : undefined;

  const calendarTheme = useMemo(
    () => ({
      calendarBackground: '#0A0A0D',
      textSectionTitleColor: darkGlass.textMuted,
      selectedDayBackgroundColor: darkGlass.screenAccent,
      selectedDayTextColor: darkGlass.textPrimary,
      todayTextColor: darkGlass.screenAccentLight,
      dayTextColor: darkGlass.textPrimary,
      textDisabledColor: 'rgba(255,255,255,0.22)',
      dotColor: darkGlass.screenAccent,
      selectedDotColor: darkGlass.textPrimary,
      arrowColor: darkGlass.screenAccent,
      monthTextColor: darkGlass.textPrimary,
      indicatorColor: darkGlass.screenAccent,
      textDayFontWeight: '500' as const,
      textMonthFontWeight: '700' as const,
      textDayHeaderFontWeight: '600' as const,
    }),
    [darkGlass]
  );

  return (
    <View style={[styles.container, { backgroundColor: 'transparent' }]}>
      <Calendar
        current={initialMonth}
        markedDates={markedDates}
        markingType="custom"
        onDayPress={handleDayPress}
        theme={calendarTheme}
        enableSwipeMonths
        style={[styles.calendar, { borderColor: darkGlass.border, backgroundColor: '#0A0A0D' }]}
      />

      {selectedDate && selectedDay ? (
        <Animated.View
          ref={workoutDetailsRef}
          onLayout={() => {
            if (onWorkoutDetailsLayout && workoutDetailsRef.current) {
              workoutDetailsRef.current.measure((_x, _y, _w, _h, _px, py) => {
                onWorkoutDetailsLayout(py);
              });
            }
          }}
          style={[
            styles.workoutDetails,
            {
              borderTopColor: darkGlass.border,
              backgroundColor: 'rgba(5,5,7,0.92)',
              opacity: slideAnim,
              transform: [
                {
                  translateY: slideAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [20, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.workoutDetailsHeader}>
            <View style={styles.workoutDetailsHeaderLeft}>
              <Ionicons name="calendar" size={20} color={darkGlass.screenAccentLight} />
              <Text style={[styles.workoutDetailsTitle, { color: darkGlass.textPrimary }]}>
                {isValid(parseISO(selectedDate)) ? format(parseISO(`${selectedDate}T12:00:00`), 'EEEE, MMMM d') : selectedDate}
              </Text>
            </View>
            <TouchableOpacity onPress={closeWorkoutDetails} style={styles.closeButton}>
              <Ionicons name="close-circle" size={28} color={darkGlass.textMuted} />
            </TouchableOpacity>
          </View>

          {(() => {
            const { type, color } = classifyRunDay(selectedDay, classifyOpts);
            const icons: Record<string, 'walk' | 'flash' | 'fitness' | 'leaf' | 'moon' | 'bicycle' | 'trophy'> = {
              'Race Day': 'trophy',
              'Long Run': 'walk',
              'Speed Work': 'flash',
              'Easy Run': 'fitness',
              'Recovery Run': 'leaf',
              'Rest Day': 'moon',
              Strength: 'fitness',
              'Run + strength': 'flash',
              'Cross Training': 'bicycle',
            };
            return (
              <View
                style={[
                  styles.workoutCard,
                  { borderLeftColor: color, backgroundColor: 'rgba(255,255,255,0.06)', borderColor: darkGlass.border },
                ]}
              >
                <View style={styles.workoutCardHeader}>
                  <View style={[styles.workoutIconContainer, { backgroundColor: `${color}15` }]}>
                    <Ionicons name={(icons[type] || 'fitness') as 'fitness'} size={24} color={color} />
                  </View>
                  <View style={styles.workoutCardHeaderText}>
                    <Text style={[styles.workoutWeek, { color: darkGlass.textMuted }]}>Scheduled</Text>
                    <Text style={[styles.workoutType, { color }]}>{type}</Text>
                  </View>
                </View>
                {selectedDay.movement?.title ? (
                  <View style={styles.workoutDescriptionContainer}>
                    <Text style={[styles.workoutDescription, { color: darkGlass.textPrimary }]}>{selectedDay.movement.title}</Text>
                    {selectedDay.movement.description ? (
                      <Text style={[styles.workoutDescription, { marginTop: 8, color: darkGlass.textMuted }]}>{selectedDay.movement.description}</Text>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })()}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'transparent',
  },
  calendar: {
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 12,
    borderWidth: 1,
  },
  workoutDetails: {
    padding: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  workoutDetailsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  workoutDetailsHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  workoutDetailsTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  closeButton: {
    padding: spacing.xs,
  },
  workoutCard: {
    padding: spacing.lg,
    borderRadius: 20,
    borderLeftWidth: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
    borderWidth: 1,
  },
  workoutCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  workoutIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  workoutCardHeaderText: {
    flex: 1,
  },
  workoutWeek: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.xs,
  },
  workoutType: {
    fontSize: 20,
    fontWeight: '900',
  },
  workoutDescriptionContainer: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  workoutDescription: {
    fontSize: 16,
    lineHeight: 22,
  },
});
