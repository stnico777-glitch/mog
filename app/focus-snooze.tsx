import { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { theme } from '../src/theme';
import { startBrickSnoozeFromApp } from '../src/services/nativeBrickBlocking';
import { setSnoozeEndsAtMs } from '../src/services/brickModeService';

const SNOOZE_PRESETS = [5, 10, 15, 30] as const;

export default function FocusSnoozeModal() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  async function onPick(minutes: (typeof SNOOZE_PRESETS)[number]) {
    if (busy) return;
    setBusy(true);
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await startBrickSnoozeFromApp(minutes);
      await setSnoozeEndsAtMs(Date.now() + minutes * 60_000);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)/screen-time');
    } catch (e) {
      Alert.alert('Could not start snooze', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  }

  function onCancel() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/screen-time');
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12, paddingBottom: Math.max(24, insets.bottom + 12) }]}>
      <Text style={styles.title}>Timed snooze</Text>
      <Text style={styles.sub}>
        Everything opens for a few minutes, then brick mode turns back on by itself.
      </Text>

      {busy ? (
        <ActivityIndicator size="large" color={theme.colors.secondary} style={{ marginVertical: 32 }} />
      ) : (
        <View style={styles.grid}>
          {SNOOZE_PRESETS.map((m) => (
            <Pressable
              key={m}
              onPress={() => void onPick(m)}
              style={({ pressed }) => [styles.chip, pressed && { opacity: 0.88 }]}
            >
              <Text style={styles.chipText}>{m} min</Text>
            </Pressable>
          ))}
        </View>
      )}

      <Pressable onPress={onCancel} style={styles.ghost} disabled={busy}>
        <Text style={styles.ghostText}>Cancel</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: theme.colors.onSurface,
    textAlign: 'center',
  },
  sub: {
    marginTop: 12,
    fontSize: 15,
    lineHeight: 22,
    color: theme.brand.mutedText,
    textAlign: 'center',
  },
  grid: {
    marginTop: 28,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
  chip: {
    width: '47%',
    borderRadius: 18,
    paddingVertical: 18,
    alignItems: 'center',
    backgroundColor: theme.colors.secondaryContainer,
  },
  chipText: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.colors.onSecondaryContainer,
  },
  ghost: {
    marginTop: 28,
    alignItems: 'center',
    paddingVertical: 12,
  },
  ghostText: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.brand.mutedText,
  },
});
