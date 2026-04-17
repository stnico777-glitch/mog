/**
 * Ported from Runzo Desktop (app/onboarding/glaze-science.tsx).
 */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions, ScrollView, Animated } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import LottieView from 'lottie-react-native';
import { Ionicons } from '@expo/vector-icons';
import { APP_NAME } from '../../src/config/env';

type IconName =
  | 'phone-portrait-outline'
  | 'battery-half-outline'
  | 'heart-outline'
  | 'construct-outline'
  | 'sunny-outline';

interface Reason {
  title: string;
  description: string;
  icon: IconName;
  lottieUrl?: string;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const AnimatedGradient = Animated.createAnimatedComponent(LinearGradient);

const buildReasons = (): Reason[] => [
  {
    title: 'Wrong app first',
    description: 'You wanted God or a run first. The feed opened instead.',
    icon: 'phone-portrait-outline',
  },
  {
    title: 'Nothing left',
    description: 'Prayer and training get what is left. Often that is nothing.',
    icon: 'battery-half-outline',
  },
  {
    title: 'Half days',
    description: 'Some days you hit faith. Some days fitness. Rarely both.',
    icon: 'heart-outline',
  },
  {
    title: 'Not your fault',
    description: 'Apps want your attention. That is how they are built.',
    icon: 'construct-outline',
  },
  {
    title: `Meet ${APP_NAME}`,
    description: 'Pray. Move. Then pick up your phone because you mean to.',
    icon: 'sunny-outline',
  },
];

const reasons = buildReasons();

export default function GlazeScienceScreen() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const scrollViewRef = useRef<ScrollView>(null);
  const { targetSlide } = useLocalSearchParams<{ targetSlide?: string }>();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const bgColorAnim = useRef(new Animated.Value(0)).current;
  const subtitleAnim = useRef(new Animated.Value(1)).current;
  const dotAnimations = useRef(reasons.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    dotAnimations[0].setValue(1);
    if (targetSlide) {
      const slideIndex = parseInt(String(targetSlide), 10);
      scrollViewRef.current?.scrollTo({ x: slideIndex * SCREEN_WIDTH, animated: false });
      setCurrentSlide(slideIndex);
      bgColorAnim.setValue(slideIndex === 4 ? 1 : 0);
      subtitleAnim.setValue(slideIndex === 4 ? 0 : 1);
      reasons.forEach((_, index) => {
        dotAnimations[index].setValue(index === slideIndex ? 1 : 0);
      });
    }
  }, [targetSlide]);

  const handleScroll = (event: { nativeEvent: { contentOffset: { x: number } } }) => {
    const slide = Math.round(event.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    if (slide !== currentSlide) {
      setCurrentSlide(slide);
      reasons.forEach((_, index) => {
        Animated.spring(dotAnimations[index], {
          toValue: index === slide ? 1 : 0,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }).start();
      });
    }
  };

  const handleMomentumScrollEnd = (event: { nativeEvent: { contentOffset: { x: number } } }) => {
    const slide = Math.round(event.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setCurrentSlide(slide);
    Animated.parallel([
      Animated.timing(bgColorAnim, { toValue: slide >= 4 ? 1 : 0, duration: 200, useNativeDriver: true }),
      Animated.timing(subtitleAnim, { toValue: slide >= 4 ? 0 : 1, duration: 200, useNativeDriver: true }),
    ]).start();
  };

  const handleNext = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (currentSlide < reasons.length - 1) {
      const nextSlide = currentSlide + 1;
      setCurrentSlide(nextSlide);
      reasons.forEach((_, index) => {
        Animated.spring(dotAnimations[index], {
          toValue: index === nextSlide ? 1 : 0,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }).start();
      });
      Animated.parallel([
        Animated.timing(bgColorAnim, { toValue: nextSlide >= 4 ? 1 : 0, duration: 200, useNativeDriver: true }),
        Animated.timing(subtitleAnim, { toValue: nextSlide >= 4 ? 0 : 1, duration: 200, useNativeDriver: true }),
      ]).start();
      scrollViewRef.current?.scrollTo({ x: nextSlide * SCREEN_WIDTH, animated: true });
    } else {
      router.replace('/onboarding/glaze-solution');
    }
  };

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      <AnimatedGradient
        colors={[
          bgColorAnim.interpolate({ inputRange: [0, 1], outputRange: ['#FF0000', '#0066CC'] }),
          bgColorAnim.interpolate({ inputRange: [0, 1], outputRange: ['#FF0000', '#0066CC'] }),
          bgColorAnim.interpolate({ inputRange: [0, 1], outputRange: ['#FF0000', '#0066CC'] }),
        ]}
        style={[styles.container, { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }]}
      >
        <View style={styles.contentContainer}>
          <View style={styles.headerContainer}>
            <Text style={styles.brandText}>{APP_NAME}</Text>
            <Animated.Text style={[styles.subtitleText, { opacity: subtitleAnim }]}>
              How the morning gets away
            </Animated.Text>
          </View>
          <ScrollView
            ref={scrollViewRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            style={styles.scrollView}
            onScroll={handleScroll}
            onMomentumScrollEnd={handleMomentumScrollEnd}
            scrollEventThrottle={16}
            decelerationRate="fast"
            snapToInterval={SCREEN_WIDTH}
            snapToAlignment="center"
            disableIntervalMomentum
          >
            {reasons.map((reason, index) => (
              <View key={index} style={[styles.slide, index === 4 ? styles.blueSlide : styles.redSlide]}>
                <View style={styles.slideContent}>
                  <View style={styles.iconContainer}>
                    {reason.lottieUrl ? (
                      <LottieView source={{ uri: reason.lottieUrl }} autoPlay loop style={styles.lottieAnimation} />
                    ) : (
                      <Ionicons name={reason.icon} size={80} color="#FFFFFF" />
                    )}
                  </View>
                  <Text style={styles.titleText}>{reason.title}</Text>
                  <Text style={styles.descriptionText}>{reason.description}</Text>
                </View>
              </View>
            ))}
          </ScrollView>

          <View style={styles.paginationContainer}>
            {reasons.map((_, index) => {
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
        </View>
      </AnimatedGradient>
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
  slideContent: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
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
  redSlide: { backgroundColor: '#FF0000' },
  blueSlide: { backgroundColor: '#0066CC' },
  contentContainer: { flex: 1 },
  lottieAnimation: { width: 170, height: 170 },
});
