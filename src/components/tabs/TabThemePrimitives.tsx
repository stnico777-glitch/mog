import { ReactNode } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Button, Card } from 'react-native-paper';
import { useAppTheme } from '../../theme';

type TabBackgroundProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

type GlassCardProps = Omit<React.ComponentProps<typeof Card>, 'mode' | 'elevation'>;

type PillButtonProps = React.ComponentProps<typeof Button> & {
  variant?: 'primary' | 'outline' | 'ghost';
};

type TextProps = {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
};

export function TabBackground({ children, style }: TabBackgroundProps) {
  const { darkGlass } = useAppTheme();
  return (
    <View style={[styles.screen, { backgroundColor: darkGlass.screenBackground }, style]}>
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.95)', 'rgba(70,70,70,0.18)', 'rgba(0,0,0,0.95)']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.95)', 'rgba(70,70,70,0.18)', 'rgba(0,0,0,0.95)']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}

export function GlassCard({ style, ...props }: GlassCardProps) {
  const { darkGlass } = useAppTheme();
  return (
    <Card
      mode="contained"
      style={[
        styles.card,
        {
          backgroundColor: darkGlass.cardSurface,
          borderColor: darkGlass.border,
          borderRadius: darkGlass.cardRadius,
        },
        style,
      ]}
      {...props}
    />
  );
}

export function PillButton({ variant = 'primary', style, labelStyle, ...props }: PillButtonProps) {
  const { darkGlass } = useAppTheme();
  const isPrimary = variant === 'primary';
  const isOutline = variant === 'outline';

  return (
    <Button
      mode={isPrimary ? 'contained' : variant === 'ghost' ? 'text' : 'outlined'}
      style={[
        styles.pillButton,
        {
          borderRadius: darkGlass.pillRadius,
          backgroundColor: isPrimary ? darkGlass.cardSurfaceStrong : 'transparent',
          borderColor: isPrimary ? darkGlass.borderStrong : isOutline ? darkGlass.border : 'transparent',
          borderWidth: variant === 'ghost' ? 0 : 1,
        },
        style,
      ]}
      labelStyle={[
        styles.pillLabel,
        { color: isPrimary ? darkGlass.textPrimary : darkGlass.textMuted },
        labelStyle,
      ]}
      {...props}
    />
  );
}

export function SectionTitle({ children, style }: TextProps) {
  const { darkGlass } = useAppTheme();
  return <Text style={[styles.sectionTitle, { color: darkGlass.textPrimary }, style]}>{children}</Text>;
}

export function MutedText({ children, style }: TextProps) {
  const { darkGlass } = useAppTheme();
  return <Text style={[styles.mutedText, { color: darkGlass.textMuted }, style]}>{children}</Text>;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  card: {
    borderWidth: 1,
    marginBottom: 12,
  },
  pillButton: {
    minHeight: 42,
  },
  pillLabel: {
    fontWeight: '700',
    fontSize: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  mutedText: {
    fontSize: 14,
    marginBottom: 16,
  },
});
