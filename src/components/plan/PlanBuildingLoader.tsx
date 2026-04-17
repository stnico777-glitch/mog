import { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme';

const ROTATE_MS = 3200;

const MESSAGES = [
  { text: 'Building your training calendar…', sub: 'Miles, recovery, and race timing in one flow.' },
  { text: 'Lining up Scripture with your runs…', sub: 'Each day gets a verse and a focused session.' },
  { text: 'Shaping workouts for your goal…', sub: 'Easy, long runs, quality — balanced like a real coach.' },
  { text: 'Almost there…', sub: 'Longer plans take a moment — we’re stitching segments together.' },
];

type PlanBuildingLoaderProps = {
  /** Slightly smaller when embedded in a sheet */
  compact?: boolean;
};

export function PlanBuildingLoader({ compact }: PlanBuildingLoaderProps) {
  const { darkGlass } = useAppTheme();
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      setIdx((i) => (i + 1) % MESSAGES.length);
    }, ROTATE_MS);
    return () => clearInterval(t);
  }, []);

  const msg = MESSAGES[idx] ?? MESSAGES[0];

  const styles = useMemo(
    () =>
      StyleSheet.create({
        root: {
          flex: 1,
          minHeight: compact ? 220 : undefined,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 28,
          paddingVertical: compact ? 24 : 40,
        },
        iconWrap: {
          width: 72,
          height: 72,
          borderRadius: 36,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 22,
          backgroundColor: 'rgba(255,255,255,0.06)',
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: 'rgba(255,255,255,0.12)',
        },
        title: {
          fontSize: compact ? 17 : 19,
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 0.2,
          lineHeight: compact ? 24 : 26,
        },
        sub: {
          marginTop: 10,
          fontSize: 14,
          lineHeight: 20,
          textAlign: 'center',
          maxWidth: 320,
        },
        spinner: { marginTop: 28 },
      }),
    [compact]
  );

  return (
    <View style={styles.root} accessibilityRole="progressbar" accessibilityLabel="Generating training plan">
      <View style={styles.iconWrap}>
        <MaterialCommunityIcons name="run-fast" size={36} color={darkGlass.screenAccentLight} />
      </View>
      <Text style={[styles.title, { color: darkGlass.textPrimary }]}>{msg.text}</Text>
      <Text style={[styles.sub, { color: darkGlass.textMuted }]}>{msg.sub}</Text>
      <ActivityIndicator style={styles.spinner} size="large" color={darkGlass.screenAccent} />
    </View>
  );
}
