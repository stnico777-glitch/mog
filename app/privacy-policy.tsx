import { View, Text, StyleSheet, ScrollView, Pressable, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { PRIVACY_POLICY_URL } from '../src/config/urls';
import { PRIVACY_POLICY_TEXT } from '../src/legal/privacyPolicyText';
import { useAppTheme } from '../src/theme';

export default function PrivacyPolicyScreen() {
  const { colors, darkGlass } = useAppTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}
          style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.75 : 1 }]}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <MaterialCommunityIcons name="chevron-left" size={28} color={darkGlass.screenAccentLight} />
          <Text style={[styles.backLabel, { color: darkGlass.textPrimary }]}>Back</Text>
        </Pressable>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom, 24) + 24 }]}
      >
        <Text style={[styles.title, { color: colors.onSurface }]}>Privacy Policy</Text>
        <Text style={[styles.body, { color: darkGlass.textMuted }]}>{PRIVACY_POLICY_TEXT}</Text>
        <Pressable
          onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
          style={({ pressed }) => [
            styles.linkBtn,
            { borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurfaceStrong, opacity: pressed ? 0.9 : 1 },
          ]}
        >
          <MaterialCommunityIcons name="open-in-new" size={18} color={darkGlass.screenAccentLight} />
          <Text style={[styles.linkLabel, { color: darkGlass.textPrimary }]}>Open in browser</Text>
        </Pressable>
        <Text style={[styles.hint, { color: darkGlass.textMuted }]}>
          App Store listing uses the same public URL:{'\n'}
          {PRIVACY_POLICY_URL}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { paddingHorizontal: 8, paddingBottom: 8 },
  backBtn: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: 4 },
  backLabel: { fontSize: 17, fontWeight: '600', marginLeft: -2 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20 },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 16 },
  body: { fontSize: 15, lineHeight: 22 },
  linkBtn: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  linkLabel: { fontSize: 16, fontWeight: '600' },
  hint: { marginTop: 16, fontSize: 12, lineHeight: 18 },
});
