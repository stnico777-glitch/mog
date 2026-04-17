import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { format, parseISO, differenceInDays, isValid } from 'date-fns';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme, spacing } from '../../theme';
import type { RoutineContent } from '../../types/routine';

type Props = {
  routine: RoutineContent;
  fitnessGoalLabel?: string;
};

export function RoutinePlanProgress({ routine, fitnessGoalLabel }: Props) {
  const { darkGlass } = useAppTheme();
  const progressAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;

  const days = routine.days || [];
  const first = days[0]?.date;
  const last = days[days.length - 1]?.date;
  const startDate = first ? parseISO(`${first}T12:00:00`) : new Date();
  const endDate = last ? parseISO(`${last}T12:00:00`) : startDate;
  const today = new Date();

  let totalDays = 0;
  let daysCompleted = 0;
  let progressPercentage = 0;

  if (first && last && isValid(startDate) && isValid(endDate)) {
    totalDays = Math.max(1, differenceInDays(endDate, startDate) + 1);
    daysCompleted = Math.min(Math.max(0, differenceInDays(today, startDate) + 1), totalDays);
    progressPercentage = Math.round(Math.min(100, (daysCompleted / totalDays) * 100));
  }

  useEffect(() => {
    Animated.parallel([
      Animated.timing(progressAnim, {
        toValue: progressPercentage,
        duration: 1000,
        useNativeDriver: false,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();
  }, [progressPercentage, progressAnim, scaleAnim]);

  const animatedWidth = progressAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  const goalLine = fitnessGoalLabel || 'Faith & fitness week';

  return (
    <Animated.View style={[styles.container, { transform: [{ scale: scaleAnim }] }]}>
      <LinearGradient
        colors={['rgba(255,255,255,0.12)', 'rgba(5,5,7,0.85)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.gradientBackground, { borderWidth: 1, borderColor: darkGlass.border }]}
      >
        <View style={styles.header}>
          <View style={styles.raceDayContainer}>
            <LinearGradient
              colors={['rgba(120, 171, 207, 0.25)', 'rgba(120, 171, 207, 0.08)']}
              style={styles.iconContainer}
            >
              <View style={[styles.iconInner, { backgroundColor: 'rgba(120, 171, 207, 0.15)' }]}>
                <Ionicons name="flag" size={19} color={darkGlass.screenAccentLight} />
              </View>
            </LinearGradient>
            <View style={styles.raceDayInfo}>
              <Text style={[styles.raceDayTitle, { color: darkGlass.screenAccentLight }]}>Training focus</Text>
              <Text style={[styles.raceDayDate, { color: darkGlass.textPrimary }]}>{goalLine}</Text>
            </View>
          </View>
          <LinearGradient
            colors={['rgba(120, 171, 207, 0.2)', 'rgba(120, 171, 207, 0.06)']}
            style={[styles.statusContainer, { borderWidth: 1, borderColor: 'rgba(120, 171, 207, 0.25)' }]}
          >
            <Text style={[styles.statusText, { color: darkGlass.screenAccentLight }]}>
              {first && last ? `${format(parseISO(`${first}T12:00:00`), 'MMM d')} – ${format(parseISO(`${last}T12:00:00`), 'MMM d')}` : 'This week'}
            </Text>
          </LinearGradient>
        </View>

        <View style={styles.progressContainer}>
          <View style={styles.progressHeader}>
            <Text style={[styles.progressLabel, { color: darkGlass.textMuted }]}>Week progress</Text>
            <View style={styles.progressPercentageContainer}>
              <Animated.Text style={[styles.progressPercentage, { color: darkGlass.screenAccentLight }]}>
                {progressAnim.interpolate({
                  inputRange: [0, 100],
                  outputRange: ['0', '100'],
                })}
              </Animated.Text>
              <Text style={[styles.progressPercentageSymbol, { color: darkGlass.screenAccentLight }]}>%</Text>
            </View>
          </View>
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBar}>
              <Animated.View style={{ width: animatedWidth, overflow: 'hidden', borderRadius: 8 }}>
                <LinearGradient
                  colors={[darkGlass.screenAccent, darkGlass.screenAccentLight]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.progressFillGradient}
                />
              </Animated.View>
            </View>
          </View>
          <View style={styles.dateLabels}>
            <View style={styles.dateLabelContainer}>
              <View style={styles.dateIconContainer}>
                <Ionicons name="play" size={14} color={darkGlass.textMuted} />
              </View>
              <Text style={[styles.dateLabel, { color: darkGlass.textMuted }]}>{first ? format(parseISO(`${first}T12:00:00`), 'MMMM d') : '—'}</Text>
            </View>
            <View style={styles.dateLabelContainer}>
              <View style={styles.dateIconContainer}>
                <Ionicons name="flag" size={14} color={darkGlass.textMuted} />
              </View>
              <Text style={[styles.dateLabel, { color: darkGlass.textMuted }]}>{last ? format(parseISO(`${last}T12:00:00`), 'MMMM d') : '—'}</Text>
            </View>
          </View>
        </View>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 24,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    marginBottom: spacing.xl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 12,
    overflow: 'hidden',
  },
  gradientBackground: {
    borderRadius: 24,
    padding: 20,
  },
  header: {
    marginBottom: spacing.md + 4,
  },
  raceDayContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  iconInner: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  raceDayInfo: {
    flex: 1,
  },
  raceDayTitle: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 1,
  },
  raceDayDate: {
    fontSize: 18,
    fontWeight: '900',
  },
  statusContainer: {
    marginTop: spacing.sm,
    paddingVertical: spacing.xs + 1,
    paddingHorizontal: spacing.md + 2,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
  },
  progressContainer: {
    marginTop: spacing.md + 4,
    paddingTop: spacing.md + 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  progressLabel: {
    fontSize: 14,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  progressPercentageContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  progressPercentage: {
    fontSize: 24,
    fontWeight: '900',
  },
  progressPercentageSymbol: {
    fontSize: 18,
    fontWeight: '700',
    marginLeft: 2,
  },
  progressBarContainer: {
    marginBottom: spacing.md,
  },
  progressBar: {
    height: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    overflow: 'hidden',
  },
  progressFillGradient: {
    height: '100%',
    borderRadius: 8,
  },
  dateLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  dateLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateIconContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dateLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
});
