import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type OnboardingFooterProps = {
  primaryLabel: string;
  onPrimary: () => void | Promise<void>;
  primaryDisabled?: boolean;
  primaryRightIcon?: ReactNode;
  showSkip?: boolean;
  onSkip?: () => void | Promise<void>;
  skipLabel?: string;
};

export function OnboardingFooter({
  primaryLabel,
  onPrimary,
  primaryDisabled = false,
  primaryRightIcon,
  showSkip = true,
  onSkip,
  skipLabel = 'Skip',
}: OnboardingFooterProps) {
  const resolvedIcon =
    primaryRightIcon ??
    (
      <MaterialCommunityIcons
        name="chevron-right"
        size={24}
        color={primaryDisabled ? 'rgba(255,255,255,0.45)' : '#FFFFFF'}
        style={styles.buttonIcon}
      />
    );

  return (
    <View style={styles.footerWrapper}>
      <Button
        mode="contained"
        onPress={onPrimary}
        disabled={primaryDisabled}
        style={[styles.button, primaryDisabled && styles.buttonGlass]}
        contentStyle={styles.buttonContent}
      >
        <View style={styles.buttonInner}>
          <Text style={[styles.buttonLabel, primaryDisabled && styles.buttonLabelDisabled]}>{primaryLabel}</Text>
          {resolvedIcon}
        </View>
      </Button>
      {showSkip ? (
        <Button mode="text" onPress={onSkip || onPrimary} compact labelStyle={styles.skipLabel}>
          {skipLabel}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  footerWrapper: {
    alignItems: 'center',
    gap: 4,
  },
  button: {
    minWidth: 210,
    minHeight: 44,
    alignSelf: 'center',
    marginTop: 'auto',
    marginBottom: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.32)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
  },
  buttonGlass: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  buttonContent: {
    paddingVertical: 2,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLabel: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginRight: 0,
  },
  buttonLabelDisabled: {
    color: 'rgba(255,255,255,0.45)',
  },
  buttonIcon: {
    marginLeft: 0,
    marginTop: 2,
  },
  skipLabel: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 8,
  },
});

