/** Runzo-inspired palette and tokens (teal accent, rounded dark chrome). */
export const runzoColors = {
  teal: '#4ECDC4',
  tealDark: '#3BA89F',
  surfaceDark: '#1A1A1A',
  headerDark: '#2A2A2A',
  white: '#FFFFFF',
  black: '#000000',
  danger: '#FF3B30',
  success: '#34C759',
  warning: '#FF9500',
  primary: '#4ECDC4',
  gray: {
    100: '#F2F2F7',
    200: '#E5E5EA',
    300: '#D1D1D6',
    400: '#C7C7CC',
    500: '#AEAEB2',
    600: '#8E8E93',
    700: '#636366',
    800: '#48484A',
  },
};

/** Compatible with Runzo `colors` / `spacing` / `typography` imports. */
export const colors = {
  primary: '#4ECDC4',
  white: '#FFFFFF',
  black: '#000000',
  success: '#34C759',
  danger: '#FF3B30',
  warning: '#FF9500',
  light: '#F2F2F7',
  dark: '#1C1C1E',
  gray: runzoColors.gray,
};

export const spacing = {
  xs: 4,
  sm: 8,
  base: 16,
  lg: 24,
  xl: 32,
  '2xl': 48,
  '3xl': 64,
};

export const typography = {
  fontSize: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
  },
};

export const runzoSpacing = spacing;
export const runzoType = typography.fontSize;
