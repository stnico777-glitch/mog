import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, StyleSheet, ScrollView, Linking, Pressable, Switch } from 'react-native';
import Slider from '@react-native-community/slider';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { User } from '@supabase/supabase-js';
import { useGuidedAudioBar } from '../src/contexts/GuidedAudioBarContext';
import { useAuth } from '../src/contexts/AuthContext';
import { SUPPORT_EMAIL, SUPPORT_URL } from '../src/config/urls';
import { useTabVisibility } from '../src/contexts/TabVisibilityContext';
import { useAppTheme } from '../src/theme';
import { TabBackground, GlassCard, PillButton, SectionTitle, MutedText } from '../src/components/tabs/TabThemePrimitives';

type SettingsSection = 'account' | 'audio' | 'help';

const SETTINGS_SECTIONS: { id: SettingsSection; label: string }[] = [
  { id: 'account', label: 'Account' },
  { id: 'audio', label: 'Audio' },
  { id: 'help', label: 'Help' },
];

const SETTINGS_SECTION_SUBTITLE: Record<SettingsSection, string> = {
  account: 'Account, subscription, and sign out.',
  audio: 'Instrumental bed under guided audio and Daily Start.',
  help: 'Legal, privacy, and support.',
};

function getAccountDisplayName(user: User | null): string {
  if (!user) return '';
  const m = user.user_metadata as Record<string, unknown>;
  const first = typeof m.first_name === 'string' ? m.first_name.trim() : '';
  const last = typeof m.last_name === 'string' ? m.last_name.trim() : '';
  const fromFirstLast = [first, last].filter(Boolean).join(' ');
  if (fromFirstLast) return fromFirstLast;
  const full =
    typeof m.full_name === 'string'
      ? m.full_name.trim()
      : typeof m.name === 'string'
        ? m.name.trim()
        : '';
  if (full) return full;
  if (user.email) {
    const local = user.email.split('@')[0];
    if (local) return local;
  }
  return 'Account';
}

type SettingsRowProps = {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  value?: string;
  onPress: () => void;
  external?: boolean;
};

function SettingsRow({ icon, label, value, onPress, external }: SettingsRowProps) {
  const { darkGlass } = useAppTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed ? { opacity: 0.85 } : null]}>
      <View style={styles.rowLeft}>
        <View style={[styles.iconWrap, { backgroundColor: darkGlass.cardSurfaceStrong, borderColor: darkGlass.border }]}>
          <MaterialCommunityIcons name={icon} size={18} color={darkGlass.textPrimary} />
        </View>
        <View style={styles.rowTextBlock}>
          <Text style={[styles.rowLabel, { color: darkGlass.textPrimary }]}>{label}</Text>
          {value ? <Text style={[styles.rowValue, { color: darkGlass.textMuted }]}>{value}</Text> : null}
        </View>
      </View>
      <MaterialCommunityIcons
        name={external ? 'open-in-new' : 'chevron-right'}
        size={20}
        color={darkGlass.textMuted}
      />
    </Pressable>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, isGuest, signOut } = useAuth();
  const displayName = useMemo(() => getAccountDisplayName(user), [user]);
  const { setHideTabBar } = useTabVisibility();
  const { darkGlass } = useAppTheme();
  const {
    instrumentalBedEnabled,
    setInstrumentalBedEnabled,
    instrumentalBedVolume,
    previewInstrumentalBedVolume,
    setInstrumentalBedVolume,
  } = useGuidedAudioBar();

  const [section, setSection] = useState<SettingsSection>('account');

  useFocusEffect(
    useCallback(() => {
      setHideTabBar(true);
      return () => setHideTabBar(false);
    }, [setHideTabBar])
  );

  const goBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/');
  }, [router]);

  return (
    <TabBackground>
      <View style={styles.screenRoot}>
        <View style={[styles.topBar, { paddingTop: insets.top + 4 }]}>
          <Pressable
            onPress={goBack}
            hitSlop={12}
            style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.75 : 1 }]}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <MaterialCommunityIcons name="chevron-left" size={28} color={darkGlass.screenAccentLight} />
            <Text style={[styles.backLabel, { color: darkGlass.textPrimary }]}>Back</Text>
          </Pressable>
        </View>

        <View style={styles.headerBlock} pointerEvents="box-none">
          <SectionTitle>Settings</SectionTitle>
          <MutedText style={styles.headerSubtitle}>{SETTINGS_SECTION_SUBTITLE[section]}</MutedText>

          <View
            style={[styles.segmentBar, { backgroundColor: darkGlass.cardSurfaceStrong, borderColor: darkGlass.borderStrong }]}
            accessibilityRole="tablist"
          >
            {SETTINGS_SECTIONS.map((s, i) => {
              const active = section === s.id;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => setSection(s.id)}
                  style={({ pressed }) => [
                    styles.segmentBtn,
                    i > 0 ? styles.segmentBtnSpaced : null,
                    active
                      ? { backgroundColor: darkGlass.screenAccent }
                      : { backgroundColor: 'transparent' },
                    pressed && !active ? { opacity: 0.88 } : null,
                  ]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Text
                    style={[
                      styles.segmentLabel,
                      { color: active ? '#0a0a0c' : darkGlass.textPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {s.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {section === 'account' ? (
          <>
            <GlassCard>
              <View style={styles.section}>
                <Text style={[styles.groupLabel, { color: darkGlass.textMuted }]}>Signed in</Text>
                {isGuest ? (
                  <View style={styles.accountIdentity}>
                    <Text style={[styles.accountName, { color: darkGlass.textPrimary }]}>Guest</Text>
                    <Text style={[styles.accountEmail, { color: darkGlass.textMuted }]}>
                      Browse without a full account. Sign up anytime to sync across devices.
                    </Text>
                  </View>
                ) : user ? (
                  <View style={styles.accountIdentity}>
                    <Text style={[styles.accountName, { color: darkGlass.textPrimary }]} numberOfLines={2}>
                      {displayName}
                    </Text>
                    <Text style={[styles.accountEmail, { color: darkGlass.textMuted }]} numberOfLines={2}>
                      {user.email ?? 'No email on file'}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.accountIdentity}>
                    <Text style={[styles.accountEmail, { color: darkGlass.textMuted }]}>Not signed in.</Text>
                  </View>
                )}
                <SettingsRow
                  icon="card-account-details-outline"
                  label="Subscription"
                  value="Manage your plan"
                  onPress={() => router.push('/subscription-management')}
                />
              </View>
            </GlassCard>
            <PillButton
              variant="primary"
              onPress={() => signOut()}
              style={[styles.signOut, { backgroundColor: darkGlass.cardSurfaceStrong }]}
            >
              Sign out
            </PillButton>
          </>
        ) : null}

        {section === 'audio' ? (
          <GlassCard>
            <View style={styles.section}>
              <Text style={[styles.groupLabel, { color: darkGlass.textMuted }]}>Audio</Text>
              <View style={[styles.instrumentalRow, { borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurfaceStrong }]}>
                <View style={styles.instrumentalRowText}>
                  <Text style={[styles.instrumentalTitle, { color: darkGlass.textPrimary }]}>Instrumental</Text>
                  <Text style={[styles.instrumentalDesc, { color: darkGlass.textMuted }]}>
                    Soft loop under guided voice (Audio and Daily Start). A random instrumental is picked each time you
                    play.
                  </Text>
                </View>
                <Switch
                  value={instrumentalBedEnabled}
                  onValueChange={(v) => void setInstrumentalBedEnabled(v)}
                  trackColor={{ false: 'rgba(255,255,255,0.18)', true: darkGlass.screenAccent }}
                  thumbColor="#f4f4f5"
                  ios_backgroundColor="rgba(255,255,255,0.18)"
                />
              </View>
              <View style={styles.volumeBlock}>
                <View style={styles.volumeRow}>
                  <Text style={[styles.volumeLabel, { color: darkGlass.textPrimary }]}>Volume</Text>
                  <Text style={[styles.volumeValue, { color: darkGlass.screenAccentLight }]}>
                    {Math.round(instrumentalBedVolume * 100)}%
                  </Text>
                </View>
                <Slider
                  style={styles.volumeSlider}
                  minimumValue={0}
                  maximumValue={1}
                  value={instrumentalBedVolume}
                  onValueChange={(v) => previewInstrumentalBedVolume(v)}
                  onSlidingComplete={(v) => void setInstrumentalBedVolume(v)}
                  minimumTrackTintColor={darkGlass.screenAccent}
                  maximumTrackTintColor="rgba(255,255,255,0.2)"
                  thumbTintColor="#f0f4f8"
                />
              </View>
            </View>
          </GlassCard>
        ) : null}

        {section === 'help' ? (
          <GlassCard>
            <View style={styles.section}>
              <SettingsRow
                icon="file-document-outline"
                label="Terms of Service"
                onPress={() => router.push('/terms-of-service')}
              />
              <SettingsRow
                icon="shield-account-outline"
                label="Privacy Policy"
                onPress={() => router.push('/privacy-policy')}
              />
              <SettingsRow
                icon="web"
                label="Support website"
                value="Help & contact"
                onPress={() => void Linking.openURL(SUPPORT_URL)}
                external
              />
              <SettingsRow
                icon="help-circle-outline"
                label="Email support"
                value={SUPPORT_EMAIL}
                onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
                external
              />
            </View>
          </GlassCard>
        ) : null}
        </ScrollView>
      </View>
    </TabBackground>
  );
}

const styles = StyleSheet.create({
  screenRoot: { flex: 1 },
  topBar: { paddingLeft: 8, paddingRight: 16, paddingBottom: 4 },
  backBtn: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: 4 },
  backLabel: { fontSize: 17, fontWeight: '600', marginLeft: -2 },
  headerBlock: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 },
  headerSubtitle: { marginBottom: 12 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 48 },
  segmentBar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 48,
    marginTop: 4,
    padding: 4,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  segmentBtn: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnSpaced: { marginLeft: 4 },
  segmentLabel: { fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  section: { padding: 8 },
  groupLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 6,
    marginLeft: 2,
  },
  instrumentalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  instrumentalRowText: { flex: 1, minWidth: 0 },
  instrumentalTitle: { fontSize: 15, fontWeight: '700' },
  instrumentalDesc: { fontSize: 12, lineHeight: 17, marginTop: 4, paddingRight: 8 },
  volumeBlock: { marginTop: 4, paddingHorizontal: 4 },
  volumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  volumeLabel: { fontSize: 14, fontWeight: '700' },
  volumeValue: { fontSize: 14, fontWeight: '800' },
  volumeSlider: { width: '100%', height: 40 },
  row: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 8 },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  rowTextBlock: { flex: 1 },
  rowLabel: { fontSize: 15, fontWeight: '700' },
  rowValue: { fontSize: 13, marginTop: 2 },
  accountIdentity: {
    paddingHorizontal: 6,
    paddingVertical: 10,
    marginBottom: 4,
  },
  accountName: { fontSize: 20, fontWeight: '800', letterSpacing: 0.2 },
  accountEmail: { fontSize: 14, marginTop: 6, lineHeight: 20 },
  signOut: { marginTop: 24 },
});
