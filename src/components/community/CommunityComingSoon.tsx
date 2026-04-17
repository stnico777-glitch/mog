import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { TabBackground, SectionTitle, MutedText } from '../tabs/TabThemePrimitives';
import { useAppTheme } from '../../theme';

export function CommunityComingSoon() {
  const { darkGlass } = useAppTheme();
  return (
    <TabBackground style={styles.wrap}>
      <View style={styles.inner}>
        <MaterialCommunityIcons name="account-group-outline" size={56} color={darkGlass.screenAccent} />
        <SectionTitle style={styles.title}>Coming soon</SectionTitle>
        <MutedText style={styles.subtitle}>
          The community wall isn&apos;t available yet. You&apos;ll get updates here once it opens.
        </MutedText>
      </View>
    </TabBackground>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  inner: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    gap: 16,
  },
  title: { textAlign: 'center' },
  subtitle: { textAlign: 'center', maxWidth: 320 },
});
