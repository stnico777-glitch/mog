/**
 * Ported from Runzo Desktop (app/onboarding/glaze-solution.tsx).
 */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import LottieView from 'lottie-react-native';
import { APP_NAME } from '../../src/config/env';
import { useOnboardingTransition } from '../../src/contexts/OnboardingTransitionContext';

type IconName =
  | 'shield-checkmark-outline'
  | 'layers-outline'
  | 'stats-chart-outline'
  | 'notifications-outline';

interface Solution {
  title: string;
  description: string;
  icon: IconName;
  lottieUrl?: string;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const buildSolutions = (): Solution[] => [
  {
    title: 'Protect hour one',
    description: `Block noisy apps. Earn them back in ${APP_NAME}. God first.`,
    icon: 'shield-checkmark-outline',
    lottieUrl: 'https://lottie.host/35acf8a3-262a-4ce4-91a6-4ce5b363eed7/U3E0MO1kzD.lottie',
  },
  {
    title: 'One schedule',
    description: 'Prayer, scripture, and your run in one spot.',
    icon: 'layers-outline',
    lottieUrl: 'https://lottie.host/2314fa01-b9a4-4ccf-8c23-dfe0ab30a949/9Izb8vhqSY.lottie',
  },
  {
    title: 'Proof you showed up',
    description: 'Simple streaks. Jesus and training, same week.',
    icon: 'stats-chart-outline',
    lottieUrl: 'https://lottie.host/2a64857a-0774-4d44-98b6-31664f75ec56/nCc9Js0vmf.lottie',
  },
  {
    title: 'Structure, not shame',
    description: 'Timers when you want them. Clear words. No guilt.',
    icon: 'notifications-outline',
    lottieUrl: 'https://lottie.host/d3a53f3d-5c11-4c6c-933a-c69a7c79d51a/O4RHIe8J4R.lottie',
  },
];

const solutions = buildSolutions();

export default function GlazeSolutionScreen() {
  const { transitionPush, contentOpacity } = useOnboardingTransition();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const [currentSlide, setCurrentSlide] = useState(0);
  const scrollViewRef = useRef<ScrollView>(null);
  const dotAnimations = useRef(solutions.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    fadeAnim.setValue(1);
    slideAnim.setValue(0);
    dotAnimations[0].setValue(1);
  }, [fadeAnim, slideAnim, dotAnimations]);

  const handleScroll = (event: { nativeEvent: { contentOffset: { x: number } } }) => {
    const slide = Math.round(event.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    const scrollPosition = event.nativeEvent.contentOffset.x;
    if (slide === 0 && scrollPosition < -50) {
      router.replace({ pathname: '/onboarding/glaze-science', params: { targetSlide: '4' } });
      return;
    }
    if (slide !== currentSlide) {
      setCurrentSlide(slide);
      solutions.forEach((_, index) => {
        Animated.spring(dotAnimations[index], {
          toValue: index === slide ? 1 : 0,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }).start();
      });
    }
  };

  const handleNext = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (currentSlide < solutions.length - 1) {
      const nextSlide = currentSlide + 1;
      setCurrentSlide(nextSlide);
      solutions.forEach((_, index) => {
        Animated.spring(dotAnimations[index], {
          toValue: index === nextSlide ? 1 : 0,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }).start();
      });
      scrollViewRef.current?.scrollTo({ x: nextSlide * SCREEN_WIDTH, animated: true });
    } else {
      await transitionPush('/onboarding/glaze-paywall');
    }
  };

  return (
    <Animated.View style={[styles.container, { opacity: contentOpacity }]}>
      <LinearGradient
        colors={['#4ECDC4', '#45B7AF', '#3CA199']}
        style={[styles.container, { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }]}
      >
        <View style={styles.headerContainer}>
          <Text style={styles.brandText}>{APP_NAME}</Text>
          <Text style={styles.subtitleText}>For believers who run</Text>
        </View>
        <ScrollView
          ref={scrollViewRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          style={styles.scrollView}
          onScroll={handleScroll}
          scrollEventThrottle={16}
        >
          {solutions.map((solution, index) => (
            <View key={index} style={styles.slide}>
              <Animated.View style={[styles.slideInner, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
                <View style={styles.iconContainer}>
                  {solution.lottieUrl ? (
                    <LottieView source={{ uri: solution.lottieUrl }} autoPlay loop style={styles.lottieAnimation} />
                  ) : (
                    <Ionicons name={solution.icon} size={80} color="#FFFFFF" />
                  )}
                </View>
                <Text style={styles.titleText}>{solution.title}</Text>
                <Text style={styles.descriptionText}>{solution.description}</Text>
              </Animated.View>
            </View>
          ))}
        </ScrollView>

        <View style={styles.paginationContainer}>
          {solutions.map((_, index) => {
            const scale = dotAnimations[index].interpolate({ inputRange: [0, 1], outputRange: [1, 1.4] });
            const opacity = dotAnimations[index].interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });
            return (
              <Animated.View key={index} style={[styles.paginationDot, { transform: [{ scale }], opacity }]} />
            );
          })}
        </View>

        <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
          <Text style={styles.nextButtonText}>Next →</Text>
        </TouchableOpacity>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerContainer: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1 },
  brandText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 60,
    marginBottom: 50,
  },
  subtitleText: { fontSize: 28, fontWeight: '600', color: '#FFFFFF', textAlign: 'center', marginBottom: 30 },
  scrollView: { flex: 1, marginTop: -150 },
  slide: {
    width: SCREEN_WIDTH,
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'center',
    padding: 20,
    paddingTop: 150,
  },
  slideInner: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  iconContainer: { marginBottom: 20 },
  titleText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 20,
  },
  descriptionText: { fontSize: 18, color: '#FFFFFF', textAlign: 'center', lineHeight: 28 },
  nextButton: {
    backgroundColor: '#FFFFFF',
    padding: 15,
    borderRadius: 25,
    alignItems: 'center',
    marginBottom: 50,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    width: 120,
    alignSelf: 'center',
    position: 'absolute',
    bottom: 20,
  },
  nextButtonText: { color: '#000000', fontSize: 18, fontWeight: 'bold' },
  paginationContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'absolute',
    bottom: 170,
    left: 0,
    right: 0,
    zIndex: 2,
    backgroundColor: 'transparent',
  },
  paginationDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#FFFFFF', marginHorizontal: 6 },
  lottieAnimation: { width: 200, height: 200 },
});
