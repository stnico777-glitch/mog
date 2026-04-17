/**
 * Ported from Runzo Desktop (app/onboarding/glaze-paywall.tsx).
 * Continue → payment-success (completeOnboarding runs there).
 */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import LottieView from 'lottie-react-native';
import { useOnboarding } from '../../src/contexts/OnboardingContext';
import { useAuth } from '../../src/contexts/AuthContext';
import type { OnboardingData } from '../../src/contexts/OnboardingContext';
import { theme } from '../../src/theme';
import { APP_NAME } from '../../src/config/env';
import { useOnboardingTransition } from '../../src/contexts/OnboardingTransitionContext';

/** Plan card: multiple shades of blue (theme accent at the light end). Screen stays black. */
const planCardGradient = [
  '#1A3048',
  '#2E5A82',
  '#4A8EBE',
  theme.colors.secondary,
  theme.darkGlass.screenAccentLight,
] as const;

function planSummaryLine(d: OnboardingData): string {
  if (d.runningTarget) {
    const m: Record<string, string> = {
      general: 'Faith + miles',
      '5k': '5K path',
      '10k': '10K path',
      half: 'Half marathon path',
      marathon: 'Marathon path',
      ultra: 'Ultra path',
    };
    return m[d.runningTarget] || d.runningTarget;
  }
  return 'Faith + running';
}

const MembershipCard = ({ name }: { name: string }) => {
  const cardSlideAnim = useRef(new Animated.Value(100)).current;
  const cardScaleAnim = useRef(new Animated.Value(0)).current;
  const { onboardingData } = useOnboarding();

  useEffect(() => {
    Animated.sequence([
      Animated.delay(4700),
      Animated.parallel([
        Animated.spring(cardSlideAnim, { toValue: 0, tension: 25, friction: 9, useNativeDriver: true }),
        Animated.spring(cardScaleAnim, { toValue: 1, tension: 25, friction: 9, useNativeDriver: true }),
      ]),
    ]).start();
  }, [cardSlideAnim, cardScaleAnim]);

  return (
    <Animated.View
      style={{
        transform: [{ translateY: cardSlideAnim }, { scale: cardScaleAnim }],
      }}
    >
      <LinearGradient
        colors={[...planCardGradient]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.cardContainer}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleContainer}>
            <Text style={styles.cardTitle}>{APP_NAME}</Text>
            <Text style={styles.cardSubtitle}>PREMIUM</Text>
          </View>
          <View style={styles.lottieContainer}>
            <LottieView
              source={{ uri: 'https://lottie.host/2463a776-4186-41e4-bd4c-5b4c05709aec/cpAligKeGH.lottie' }}
              autoPlay
              loop
              style={styles.lottieAnimation}
            />
          </View>
          <Ionicons name="medal" size={40} color="#FFFFFF" />
        </View>
        <View style={styles.cardContent}>
          <Text style={[styles.cardLabel, { textAlign: 'center' }]}>Your Plan</Text>
          <Text style={[styles.streakText, { textAlign: 'center' }]}>{planSummaryLine(onboardingData)}</Text>
        </View>
        <View style={styles.cardFooter}>
          <View>
            <Text style={styles.footerLabel}>Name</Text>
            <Text style={styles.footerValue}>{name}</Text>
          </View>
          <View>
            <Text style={styles.footerLabel}>Focus</Text>
            <Text style={styles.footerValue}>{onboardingData.fitnessGoal ? String(onboardingData.fitnessGoal) : '-'}</Text>
          </View>
        </View>
      </LinearGradient>
    </Animated.View>
  );
};

const TypewriterText = ({
  text,
  style,
  onComplete,
}: {
  text: string;
  style: object;
  onComplete: () => void;
}) => {
  const [displayText, setDisplayText] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const [showSecondText, setShowSecondText] = useState(false);
  const [secondDisplayText, setSecondDisplayText] = useState('');
  const [secondCurrentIndex, setSecondCurrentIndex] = useState(0);
  const [startTyping, setStartTyping] = useState(false);
  const secondFadeAnim = useRef(new Animated.Value(1)).current;
  const [showThirdText, setShowThirdText] = useState(false);
  const [thirdDisplayText, setThirdDisplayText] = useState('');
  const [thirdCurrentIndex, setThirdCurrentIndex] = useState(0);
  const thirdFadeAnim = useRef(new Animated.Value(1)).current;
  const [showFourthText, setShowFourthText] = useState(false);
  const [fourthDisplayText, setFourthDisplayText] = useState('');
  const [fourthCurrentIndex, setFourthCurrentIndex] = useState(0);
  const fourthFadeAnim = useRef(new Animated.Value(1)).current;

  const secondText = "Based on your answers, we've built a plan just for you.";
  const thirdText = "It's designed to get you to exactly where you want to go.";
  const fourthText = 'Now its time to invest in yourself.';

  useEffect(() => {
    const initialDelay = setTimeout(() => setStartTyping(true), 500);
    return () => clearTimeout(initialDelay);
  }, []);

  useEffect(() => {
    if (startTyping && currentIndex < text.length) {
      const timer = setTimeout(() => {
        setDisplayText((prev) => prev + text[currentIndex]);
        setCurrentIndex((prev) => prev + 1);
        if (currentIndex % 2 === 0) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        }
      }, 30);
      return () => clearTimeout(timer);
    }
    if (currentIndex === text.length) {
      const fadeOutTimer = setTimeout(() => {
        Animated.timing(fadeAnim, { toValue: 0, duration: 500, useNativeDriver: true }).start(() => setShowSecondText(true));
      }, 500);
      return () => clearTimeout(fadeOutTimer);
    }
    return undefined;
  }, [currentIndex, text, startTyping, fadeAnim]);

  useEffect(() => {
    if (showSecondText && secondCurrentIndex < secondText.length) {
      const timer = setTimeout(() => {
        setSecondDisplayText((prev) => prev + secondText[secondCurrentIndex]);
        setSecondCurrentIndex((prev) => prev + 1);
        if (secondCurrentIndex % 2 === 0) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        }
      }, 30);
      return () => clearTimeout(timer);
    }
    if (secondCurrentIndex === secondText.length) {
      const fadeOutTimer = setTimeout(() => {
        Animated.timing(secondFadeAnim, { toValue: 0, duration: 500, useNativeDriver: true }).start(() => setShowThirdText(true));
      }, 500);
      return () => clearTimeout(fadeOutTimer);
    }
    return undefined;
  }, [showSecondText, secondCurrentIndex, secondFadeAnim]);

  useEffect(() => {
    if (showThirdText && thirdCurrentIndex < thirdText.length) {
      const timer = setTimeout(() => {
        setThirdDisplayText((prev) => prev + thirdText[thirdCurrentIndex]);
        setThirdCurrentIndex((prev) => prev + 1);
        if (thirdCurrentIndex % 2 === 0) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        }
      }, 30);
      return () => clearTimeout(timer);
    }
    if (thirdCurrentIndex === thirdText.length) {
      const fadeOutTimer = setTimeout(() => {
        Animated.timing(thirdFadeAnim, { toValue: 0, duration: 500, useNativeDriver: true }).start(() => setShowFourthText(true));
      }, 500);
      return () => clearTimeout(fadeOutTimer);
    }
    return undefined;
  }, [showThirdText, thirdCurrentIndex, thirdFadeAnim]);

  useEffect(() => {
    if (showFourthText && fourthCurrentIndex < fourthText.length) {
      const timer = setTimeout(() => {
        setFourthDisplayText((prev) => prev + fourthText[fourthCurrentIndex]);
        setFourthCurrentIndex((prev) => prev + 1);
        if (fourthCurrentIndex % 2 === 0) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        }
      }, 30);
      return () => clearTimeout(timer);
    }
    if (fourthCurrentIndex === fourthText.length) {
      const fadeOutTimer = setTimeout(() => {
        Animated.timing(fourthFadeAnim, { toValue: 0, duration: 500, useNativeDriver: true }).start();
      }, 500);
      return () => clearTimeout(fadeOutTimer);
    }
    return undefined;
  }, [showFourthText, fourthCurrentIndex, fourthFadeAnim]);

  useEffect(() => {
    if (showFourthText && fourthCurrentIndex === fourthText.length) {
      onComplete();
    }
  }, [showFourthText, fourthCurrentIndex, onComplete]);

  return (
    <View style={styles.textContainer}>
      <Animated.Text style={[style, styles.textPosition, { opacity: fadeAnim }]}>{displayText}</Animated.Text>
      {showSecondText ? (
        <Animated.Text style={[style, styles.textPosition, { opacity: secondFadeAnim }]}>{secondDisplayText}</Animated.Text>
      ) : null}
      {showThirdText ? (
        <Animated.Text style={[style, styles.textPosition, { opacity: thirdFadeAnim }]}>{thirdDisplayText}</Animated.Text>
      ) : null}
      {showFourthText ? (
        <Animated.Text style={[style, styles.textPosition, { opacity: fourthFadeAnim }]}>{fourthDisplayText}</Animated.Text>
      ) : null}
    </View>
  );
};

export default function GlazePaywallScreen() {
  const router = useRouter();
  const { contentOpacity } = useOnboardingTransition();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const { user } = useAuth();
  const [showContinueButton, setShowContinueButton] = useState(false);

  const firstName =
    (user?.user_metadata as { first_name?: string; firstName?: string } | undefined)?.first_name ||
    (user?.user_metadata as { first_name?: string; firstName?: string } | undefined)?.firstName ||
    '';

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 50, friction: 7, useNativeDriver: true }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  const handleContinue = async () => {
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      router.replace('/onboarding/payment-success');
    } catch (error) {
      console.error('Error continuing:', error);
    }
  };

  return (
    <Animated.View style={[styles.container, { opacity: contentOpacity }]}>
    <LinearGradient colors={['#000000', '#1a1a1a', '#2a2a2a']} style={styles.container}>
      {showContinueButton ? (
        <TouchableOpacity style={styles.continueButton} onPress={handleContinue}>
          <Text style={styles.continueButtonText}>Continue</Text>
          <Ionicons name="arrow-forward" size={24} color="#1a1a1a" />
        </TouchableOpacity>
      ) : null}
      <Animated.View
        style={[
          styles.content,
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
        ]}
      >
        <TypewriterText
          text={`Hey ${firstName || 'there'}!`}
          style={styles.greetingText}
          onComplete={() => setShowContinueButton(true)}
        />
        <View style={styles.cardWrapper}>
          <MembershipCard name={firstName || 'Friend'} />
        </View>
      </Animated.View>
      <View style={styles.bottomLottieContainer}>
        <LottieView
          source={{ uri: 'https://lottie.host/6c86419d-88c4-48bd-92c0-4c8fd3629d98/CfuVw7ru8R.lottie' }}
          autoPlay
          loop
          style={styles.bottomLottieAnimation}
        />
      </View>
    </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, justifyContent: 'flex-start', alignItems: 'center', padding: 20, paddingTop: 100 },
  textContainer: { width: '100%', height: 200, position: 'relative' },
  textPosition: { position: 'absolute', top: 0, left: 0, right: 0, textAlign: 'center' },
  greetingText: { color: '#fff', fontSize: 32, fontWeight: 'bold', textAlign: 'center', lineHeight: 40 },
  cardWrapper: { width: '100%', paddingHorizontal: 20, marginTop: -50 },
  cardContainer: { borderRadius: 24, padding: 24, height: 390, overflow: 'hidden' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 100 },
  cardTitleContainer: { justifyContent: 'center', alignItems: 'center' },
  cardTitle: { color: '#fff', fontSize: 14, fontWeight: '800' },
  cardSubtitle: { color: '#fff', fontSize: 12, fontWeight: '600' },
  cardContent: { marginBottom: 30 },
  cardLabel: { color: '#fff', fontSize: 16, opacity: 0.8, marginBottom: 8 },
  streakText: { color: '#fff', fontSize: 36, fontWeight: 'bold' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.2)',
    paddingTop: 20,
  },
  footerLabel: { color: '#fff', fontSize: 14, opacity: 0.8, marginBottom: 4 },
  footerValue: { color: '#fff', fontSize: 16, fontWeight: '600' },
  bottomLottieContainer: {
    width: '100%',
    height: 200,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomLottieAnimation: { width: '100%', height: '100%' },
  lottieContainer: {
    width: 120,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'absolute',
    left: '50%',
    marginLeft: -50,
    top: 10,
  },
  lottieAnimation: { width: '100%', height: '100%' },
  continueButton: {
    position: 'absolute',
    top: 60,
    right: 20,
    backgroundColor: '#4ECDC4',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 100,
  },
  continueButtonText: { color: '#1a1a1a', fontSize: 16, fontWeight: 'bold', marginRight: 8 },
});
