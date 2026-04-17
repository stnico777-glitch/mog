import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { DEFAULT_AUDIO_COVER_GRADIENT } from '../../services/audioCatalog';

type Props = {
  /** At least two color strings; third optional for a richer blend. */
  colors?: readonly string[] | undefined;
  style?: StyleProp<ViewStyle>;
};

/**
 * Album-style square art for guided-audio tiles, hero player, and mini bar.
 */
export function AudioCoverArt({ colors, style }: Props) {
  const stops =
    colors && colors.length >= 2 ? (colors as [string, string, ...string[]]) : DEFAULT_AUDIO_COVER_GRADIENT;
  return (
    <View style={[styles.clip, style]} accessibilityIgnoresInvertColors>
      <LinearGradient colors={stops} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.04)' },
});
