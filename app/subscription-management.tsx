import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Linking,
  Platform,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../src/contexts/AuthContext';
import { useTabVisibility } from '../src/contexts/TabVisibilityContext';
import { supabase } from '../src/services/supabase/client';
import { useAppTheme } from '../src/theme';
import {
  TabBackground,
  GlassCard,
  PillButton,
  SectionTitle,
  MutedText,
} from '../src/components/tabs/TabThemePrimitives';

const MANAGE_SUBSCRIPTION_URL = Platform.select({
  ios: 'https://apps.apple.com/account/subscriptions',
  android: 'https://play.google.com/store/account/subscriptions',
  default: 'https://apps.apple.com/account/subscriptions',
});

function formatPlanLabel(plan: string): string {
  return plan
    .trim()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

type RowProps = {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  value: string;
};

function InfoRow({ icon, label, value }: RowProps) {
  const { darkGlass } = useAppTheme();
  return (
    <View style={styles.infoRow}>
      <View style={styles.rowLeft}>
        <View
          style={[styles.iconWrap, { backgroundColor: darkGlass.cardSurfaceStrong, borderColor: darkGlass.border }]}
        >
          <MaterialCommunityIcons name={icon} size={18} color={darkGlass.textPrimary} />
        </View>
        <View style={styles.rowTextBlock}>
          <Text style={[styles.rowLabel, { color: darkGlass.textPrimary }]}>{label}</Text>
          <Text style={[styles.rowValue, { color: darkGlass.textMuted }]} numberOfLines={3}>
            {value}
          </Text>
        </View>
      </View>
    </View>
  );
}

export default function SubscriptionManagementScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, isGuest } = useAuth();
  const { setHideTabBar } = useTabVisibility();
  const { darkGlass } = useAppTheme();
  const [status, setStatus] = useState<string | null>(null);
  const [plan, setPlan] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const goBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      setHideTabBar(true);
      return () => setHideTabBar(false);
    }, [setHideTabBar])
  );

  useEffect(() => {
    if (!user?.id || isGuest) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const { data } = await supabase
          .from('profiles')
          .select('subscription_status, subscription_plan')
          .eq('id', user.id)
          .single();
        if (cancelled) return;
        if (data) {
          setStatus((data as { subscription_status: string | null }).subscription_status);
          setPlan((data as { subscription_plan: string | null }).subscription_plan);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, isGuest]);

  const openManage = () => {
    void Linking.openURL(MANAGE_SUBSCRIPTION_URL);
  };

  const displayStatus = status?.trim() ? status.trim() : 'Not subscribed';
  const displayPlan = plan?.trim() ? formatPlanLabel(plan) : '—';

  const manageLabel =
    Platform.OS === 'android' ? 'Manage in Play Store' : 'Manage in App Store';

  return (
    <TabBackground>
      <View style={styles.root}>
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

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom, 32) + 24 }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerBlock}>
            <SectionTitle>Subscriptions</SectionTitle>
            <MutedText style={styles.subtitle}>
              View your plan here. Billing changes are handled in the {Platform.OS === 'android' ? 'Play Store' : 'App Store'}.
            </MutedText>
          </View>

          {isGuest || !user?.id ? (
            <GlassCard>
              <View style={styles.cardInner}>
                <MutedText style={styles.guestCopy}>
                  Create a full account to sync subscription status across devices. You can sign up from Settings → Account.
                </MutedText>
              </View>
            </GlassCard>
          ) : loading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color={darkGlass.screenAccent} />
            </View>
          ) : (
            <GlassCard>
              <View style={styles.cardInner}>
                <Text style={[styles.groupLabel, { color: darkGlass.textMuted }]}>Your plan</Text>
                <InfoRow icon="information" label="Status" value={displayStatus} />
                <InfoRow icon="package-variant" label="Plan" value={displayPlan} />
              </View>
            </GlassCard>
          )}

          {!isGuest && user?.id ? (
            <PillButton variant="outline" onPress={openManage} style={styles.manageBtn}>
              {manageLabel}
            </PillButton>
          ) : null}
        </ScrollView>
      </View>
    </TabBackground>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    paddingLeft: 8,
    paddingRight: 16,
    paddingBottom: 4,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  backLabel: {
    fontSize: 17,
    fontWeight: '600',
    marginLeft: -2,
  },
  headerBlock: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 12,
  },
  subtitle: {
    marginTop: 6,
    lineHeight: 20,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  cardInner: {
    padding: 12,
  },
  groupLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 10,
    marginLeft: 2,
  },
  infoRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  rowTextBlock: {
    flex: 1,
    minWidth: 0,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  rowValue: {
    fontSize: 13,
    marginTop: 3,
    lineHeight: 18,
  },
  loadingWrap: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestCopy: {
    fontSize: 14,
    lineHeight: 20,
  },
  manageBtn: {
    marginTop: 20,
    alignSelf: 'stretch',
  },
});
