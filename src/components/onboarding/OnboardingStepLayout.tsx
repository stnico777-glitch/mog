import { Children, ReactNode, isValidElement } from 'react';
import { Animated, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OnboardingFooter } from './OnboardingFooter';
import { theme } from '../../theme';
import { useOnboardingTransition } from '../../contexts/OnboardingTransitionContext';

type OnboardingStepLayoutProps = {
  title: string;
  subtitle?: string;
  icon?: string;
  /** Less top padding when the global progress bar is hidden (e.g. glaze-problem). */
  compactTop?: boolean;
  children: ReactNode;
};

export function OnboardingStepLayout({ title, subtitle, children, compactTop = false }: OnboardingStepLayoutProps) {
  const { contentOpacity } = useOnboardingTransition();
  const insets = useSafeAreaInsets();
  const childArray = Children.toArray(children);
  const isActionButtonElement = (node: ReactNode) =>
    isValidElement(node) &&
    typeof node.props === 'object' &&
    node.props &&
    (
      (node.props as any).__onboardingFooter ||
      node.type === OnboardingFooter
    );

  let splitIndex = childArray.length;
  for (let i = childArray.length - 1; i >= 0; i -= 1) {
    if (isActionButtonElement(childArray[i])) {
      splitIndex = i;
    } else {
      break;
    }
  }

  const footerChildren = splitIndex < childArray.length ? childArray.slice(splitIndex) : [];
  const bodyChildren = splitIndex < childArray.length ? childArray.slice(0, splitIndex) : childArray;

  const onboardingTheme = {
    ...theme,
    colors: {
      ...theme.colors,
      primary: '#FFFFFF',
      onPrimary: '#000000',
      secondary: '#FFFFFF',
      onSecondary: '#000000',
      background: '#050507',
      onBackground: '#FFFFFF',
      surface: 'rgba(255,255,255,0.08)',
      onSurface: '#FFFFFF',
      surfaceVariant: 'rgba(255,255,255,0.18)',
      onSurfaceVariant: '#D4D7E3',
      outline: 'rgba(255,255,255,0.5)',
      shadow: '#000000',
    },
    brand: {
      ...theme.brand,
      cardSurface: 'rgba(255,255,255,0.08)',
      pillSurface: 'rgba(255,255,255,0.18)',
    },
  };

  return (
    <PaperProvider theme={onboardingTheme}>
      <View style={styles.screen}>
        <Animated.View style={[styles.mainColumn, { opacity: contentOpacity }]}>
          <ScrollView
            style={styles.scroll}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
          >
            <View
              style={[
                styles.hero,
                compactTop && { paddingTop: Math.max(insets.top + 32, 68) },
              ]}
            >
              <Text style={styles.title}>{title}</Text>
              {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            </View>
            {bodyChildren}
          </ScrollView>
        </Animated.View>

        {footerChildren.length ? (
          <View style={[styles.footerSlot, { paddingBottom: Math.max(16, insets.bottom) }]}>{footerChildren}</View>
        ) : null}
      </View>
    </PaperProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: 'transparent',
    paddingHorizontal: 20,
  },
  /** Hero + scroll share space above the footer; footer is in document flow (not absolute). */
  mainColumn: {
    flex: 1,
    minHeight: 0,
  },
  scroll: {
    flex: 1,
  },
  hero: {
    paddingTop: 140,
    paddingBottom: 16,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 10,
    paddingHorizontal: 10,
  },
  subtitle: {
    fontSize: 15,
    color: '#D4D7E3',
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
  },
  bodyContent: {
    paddingHorizontal: 4,
    paddingBottom: 20,
    gap: 12,
  },
  footerSlot: {
    alignItems: 'center',
    paddingTop: 8,
  },
});
