import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { VideoView } from 'expo-video';
import { useAppTheme } from '../../src/theme';
import { APP_NAME } from '../../src/config/env';
import { useWelcomeVideoPlayer } from '../../src/contexts/WelcomeVideoContext';
import { useAuth } from '../../src/contexts/AuthContext';
import { AuthEntryChoices } from '../../src/components/auth/AuthEntryChoices';
import fishLogo from '../../assets/moglogofish.png';

export default function Welcome1Screen() {
  const { colors } = useAppTheme();
  const { player } = useWelcomeVideoPlayer();
  const router = useRouter();
  const { signInAsGuest } = useAuth();
  const { guest } = useLocalSearchParams<{ guest?: string }>();
  const [typedText, setTypedText] = useState('');
  const fadeValue = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const bottomOpacity = useRef(new Animated.Value(0)).current;
  const fullText = useMemo(
    () => 'Soul care and miles, a faith and fitness routine that actually sticks',
    []
  );
  const [showLogin, setShowLogin] = useState(false);

  useEffect(() => {
    if (guest === '1') {
      void (async () => {
        await signInAsGuest();
        router.replace('/(tabs)/');
      })();
    }
  }, [guest, signInAsGuest, router]);

  useEffect(() => {
    let ticker: ReturnType<typeof setInterval> | null = null;
    const bottomDelay = setTimeout(() => {
      Animated.timing(bottomOpacity, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }).start();
    }, 4000);
    const fadeDelay = setTimeout(() => {
      Animated.timing(fadeValue, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }).start();
    }, 1650);

    const logoDelay = setTimeout(() => {
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }).start();
    }, 1500);

    const typeDelay = setTimeout(() => {
      let idx = 0;
      ticker = setInterval(() => {
        idx += 1;
        setTypedText(fullText.slice(0, idx));
        if (idx >= fullText.length && ticker) {
          clearInterval(ticker);
          ticker = null;
        }
      }, 55);
    }, 1900);

    return () => {
      clearTimeout(bottomDelay);
      clearTimeout(fadeDelay);
      clearTimeout(logoDelay);
      clearTimeout(typeDelay);
      if (ticker) clearInterval(ticker);
    };
  }, [fadeValue, logoOpacity, bottomOpacity, fullText]);

  const handlePress = () => {
    if (!showLogin) {
      setShowLogin(true);
    }
  };

  return (
    <View style={styles.container}>
      <VideoView player={player} style={styles.videoBackground} contentFit="cover" nativeControls={false} />

      {!showLogin ? (
        <Pressable style={StyleSheet.absoluteFill} onPress={handlePress}>
          <View style={styles.content}>
            <Animated.View style={[styles.logoWrapper, { opacity: logoOpacity }]}>
              <Text style={styles.logoText}>{APP_NAME}</Text>
            </Animated.View>
            <Animated.View
              style={{
                opacity: fadeValue,
                transform: [
                  {
                    translateY: fadeValue.interpolate({
                      inputRange: [0, 1],
                      outputRange: [12, 0],
                    }),
                  },
                ],
              }}
            >
              <Text style={[styles.caption, { color: colors.onPrimary }]}>Welcome</Text>
              <Text style={[styles.tagline, { color: '#D4D7E3' }]}>{typedText}</Text>
            </Animated.View>
          </View>
          <Animated.View style={[styles.fishWrapper, { opacity: bottomOpacity }]}>
            <Image source={fishLogo} style={styles.fishLogo} resizeMode="contain" />
          </Animated.View>
          <Animated.Text style={[styles.hint, { color: '#FFFFFF', opacity: bottomOpacity }]}>
            Tap anywhere to continue
          </Animated.Text>
        </Pressable>
      ) : (
        <View style={styles.loginOverlay} pointerEvents="box-none">
          <AuthEntryChoices />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#050507',
  },
  videoBackground: {
    ...StyleSheet.absoluteFillObject,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 24,
    paddingBottom: 340, // raise the main text block slightly higher on screen
  },
  logoWrapper: {
    position: 'absolute',
    top: 64,
    alignSelf: 'center',
  },
  fishWrapper: {
    position: 'absolute',
    bottom: 100,
    alignSelf: 'center',
  },
  fishLogo: {
    width: 77,
    height: 77,
    tintColor: '#FFFFFF',
  },
  logoText: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#FFFFFF',
  },
  caption: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.2,
    textAlign: 'center',
    marginBottom: 30,
  },
  tagline: {
    fontSize: 22,
    fontWeight: '600',
    letterSpacing: 0.4,
    textAlign: 'center',
    minHeight: 32,
  },
  hint: {
    position: 'absolute',
    bottom: 55,
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 14,
    letterSpacing: 0.3,
    paddingHorizontal: 24,
  },
  loginOverlay: {
    ...StyleSheet.absoluteFillObject,
    padding: 24,
    justifyContent: 'center',
    zIndex: 2,
  },
});
