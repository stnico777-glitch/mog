import { MD3LightTheme, useTheme } from 'react-native-paper';

const brandPalette = {
  charcoal: '#222626',
  graphite: '#4B4E4E',
  ivory: '#EBE7CA',
  parchment: '#D5D0B5',
  stone: '#A9A595',
  accentBlue: '#78ABCF',
  accentBlueLight: '#D8E8F4',
  success: '#3F6A58',
  error: '#8B3030',
};

export const theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: brandPalette.charcoal,
    onPrimary: brandPalette.ivory,
    primaryContainer: brandPalette.parchment,
    onPrimaryContainer: brandPalette.charcoal,
    secondary: brandPalette.accentBlue,
    onSecondary: brandPalette.charcoal,
    secondaryContainer: brandPalette.accentBlueLight,
    onSecondaryContainer: brandPalette.charcoal,
    tertiary: brandPalette.graphite,
    onTertiary: brandPalette.ivory,
    background: brandPalette.ivory,
    onBackground: brandPalette.charcoal,
    surface: '#F8F4E2',
    onSurface: brandPalette.charcoal,
    surfaceVariant: '#EEE9D1',
    onSurfaceVariant: brandPalette.graphite,
    outline: brandPalette.stone,
    outlineVariant: '#D8D2B8',
    shadow: brandPalette.charcoal,
    error: brandPalette.error,
    onError: brandPalette.ivory,
    errorContainer: '#EBCFCF',
    onErrorContainer: '#3A1212',
  },
  brand: {
    mutedText: brandPalette.graphite,
    cardSurface: '#F4F0DD',
    pillSurface: brandPalette.parchment,
    success: brandPalette.success,
  },
  darkGlass: {
    screenBackground: '#050507',
    screenAccent: '#78ABCF',
    screenAccentLight: '#A5CFF0',
    textPrimary: '#FFFFFF',
    textMuted: '#D4D7E3',
    cardSurface: 'rgba(255,255,255,0.08)',
    cardSurfaceStrong: 'rgba(255,255,255,0.16)',
    inputSurface: 'rgba(255,255,255,0.1)',
    border: 'rgba(255,255,255,0.35)',
    borderStrong: 'rgba(255,255,255,0.72)',
    tabBarSurface: 'rgba(5,5,7,0.96)',
    pillRadius: 999,
    cardRadius: 16,
  },
};

export type AppTheme = typeof theme;
export function useAppTheme() {
  return useTheme<AppTheme>();
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};
