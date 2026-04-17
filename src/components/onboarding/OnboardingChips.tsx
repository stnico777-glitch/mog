import { useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type MultiProps = {
  mode: 'multi';
  options: string[];
  values: string[];
  onChange: (nextValues: string[]) => void;
};

type SingleProps = {
  mode: 'single';
  options: string[];
  value: string | null;
  onChange: (nextValue: string) => void;
};

type OnboardingChipsProps = (MultiProps | SingleProps) & {
  style?: object;
};

export function OnboardingChips(props: OnboardingChipsProps) {
  const chipScales = useRef<Record<string, Animated.Value>>({});
  const chipColors = useRef<Record<string, Animated.Value>>({});

  const isSelected = (key: string) => {
    if (props.mode === 'multi') return props.values.includes(key);
    return props.value === key;
  };

  const getChipScale = (key: string) => {
    if (!chipScales.current[key]) {
      chipScales.current[key] = new Animated.Value(1);
    }
    return chipScales.current[key];
  };

  const getChipColor = (key: string) => {
    const selected = isSelected(key);
    if (!chipColors.current[key]) {
      chipColors.current[key] = new Animated.Value(selected ? 1 : 0);
    }
    return chipColors.current[key];
  };

  const animateChip = (key: string) => {
    const selected = isSelected(key);
    const scale = getChipScale(key);
    const color = getChipColor(key);
    scale.setValue(0.96);

    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: false,
        speed: 22,
        bounciness: 10,
      }),
      Animated.timing(color, {
        toValue: selected ? 0 : 1,
        duration: 180,
        useNativeDriver: false,
      }),
    ]).start();
  };

  const handlePress = (key: string) => {
    animateChip(key);
    if (props.mode === 'multi') {
      const next = props.values.includes(key) ? props.values.filter((x) => x !== key) : [...props.values, key];
      props.onChange(next);
      return;
    }
    props.onChange(key);
  };

  return (
    <View style={[styles.chips, props.style]}>
      {props.options.map((label) => {
        const selected = isSelected(label);
        const colorAnim = getChipColor(label);
        const animatedStyle = {
          backgroundColor: colorAnim.interpolate({
            inputRange: [0, 1],
            outputRange: ['rgba(255,255,255,0.12)', 'rgba(120,171,207,0.34)'],
          }),
          borderColor: colorAnim.interpolate({
            inputRange: [0, 1],
            outputRange: ['rgba(255,255,255,0.45)', '#78ABCF'],
          }),
        };

        return (
          <Animated.View
            key={label}
            style={[styles.chipWrap, { transform: [{ scale: getChipScale(label) }] }, animatedStyle]}
          >
            <Pressable onPress={() => handlePress(label)} style={styles.chipPressable}>
              <View style={styles.chipContent}>
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
                {selected ? (
                  <MaterialCommunityIcons name="check" size={18} color="#FFFFFF" style={styles.chipIcon} />
                ) : (
                  <View style={styles.chipIconPlaceholder} />
                )}
              </View>
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { marginBottom: 20, gap: 10 },
  chipPressable: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 999,
  },
  chipContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chipIcon: {
    marginLeft: 12,
  },
  chipIconPlaceholder: {
    width: 18,
    marginLeft: 12,
  },
  chipWrap: {
    alignSelf: 'stretch',
    minHeight: 56,
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderColor: 'rgba(255,255,255,0.45)',
  },
  chipText: { color: '#FFFFFF', fontWeight: '600', fontSize: 16 },
  chipTextSelected: { color: '#FFFFFF' },
});

