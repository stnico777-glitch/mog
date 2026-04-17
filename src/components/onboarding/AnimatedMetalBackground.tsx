import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

export function AnimatedMetalBackground() {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration: 5000,
          useNativeDriver: false,
        }),
        Animated.timing(progress, {
          toValue: 0,
          duration: 5000,
          useNativeDriver: false,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [progress]);

  const baseColor = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['#050507', '#5E5E64', '#050507'],
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[styles.base, { backgroundColor: baseColor }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    ...StyleSheet.absoluteFillObject,
  },
});
