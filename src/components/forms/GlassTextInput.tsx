import { useMemo } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { TextInput, type TextInputProps, useTheme } from 'react-native-paper';
import type { ThemeProp } from 'react-native-paper/lib/typescript/types';
import { useAppTheme } from '../../theme';

/** Labels / placeholders must not use app `onSurfaceVariant` (charcoal) on dark glass. */
const LABEL_ON_DARK = 'rgba(255, 255, 255, 0.9)';
const PLACEHOLDER_ON_DARK = 'rgba(255, 255, 255, 0.68)';

type Props = TextInputProps & {
  containerStyle?: StyleProp<ViewStyle>;
};

export function GlassTextInput({ containerStyle, style, mode, placeholderTextColor, ...props }: Props) {
  const { darkGlass } = useAppTheme();
  const baseTheme = useTheme();

  const theme = useMemo(() => {
    return {
      ...baseTheme,
      colors: {
        ...baseTheme.colors,
        primary: darkGlass.screenAccent,
        onSurface: darkGlass.textPrimary,
        onSurfaceVariant: LABEL_ON_DARK,
        background: darkGlass.screenBackground,
        surface: darkGlass.inputSurface,
      },
    } as ThemeProp;
  }, [baseTheme, darkGlass]);

  return (
    <TextInput
      {...props}
      mode={mode ?? 'outlined'}
      style={[{ backgroundColor: darkGlass.inputSurface }, style, containerStyle]}
      theme={theme}
      textColor={darkGlass.textPrimary}
      placeholderTextColor={placeholderTextColor ?? PLACEHOLDER_ON_DARK}
      outlineColor={darkGlass.border}
      activeOutlineColor={darkGlass.screenAccent}
      selectionColor={darkGlass.screenAccent}
    />
  );
}
