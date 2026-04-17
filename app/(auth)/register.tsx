import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { FontAwesome5 } from '@expo/vector-icons';
import { Button } from 'react-native-paper';
import { VideoView } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWelcomeVideoPlayer } from '../../src/contexts/WelcomeVideoContext';
import { useAuth } from '../../src/contexts/AuthContext';
import { APP_NAME } from '../../src/config/env';
import { GlassTextInput } from '../../src/components/forms/GlassTextInput';

function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const trimmed = fullName.trim();
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

export default function RegisterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { player } = useWelcomeVideoPlayer();
  const { signUp } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const onRegister = async () => {
    if (!name.trim() || !email.trim() || !password) {
      setFormError('Enter your name, email, and password.');
      return;
    }
    if (password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }
    const { firstName, lastName } = splitFullName(name);
    if (!firstName) {
      setFormError('Enter your name.');
      return;
    }
    setFormError('');
    setLoading(true);
    const { error: err, needsEmailConfirmation } = await signUp(
      email.trim(),
      password,
      firstName,
      lastName
    );
    setLoading(false);
    if (err) {
      setFormError(err.message || 'Sign up failed.');
      return;
    }
    if (needsEmailConfirmation) {
      router.replace({ pathname: '/login', params: { confirmed: 'pending' } });
      return;
    }
    router.replace('/onboarding/faith-pain-points');
  };

  return (
    <View style={styles.root}>
      <VideoView player={player} style={styles.videoBackground} contentFit="cover" nativeControls={false} />
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={[styles.backButton, { top: insets.top + 8 }]}
          onPress={() => router.back()}
          hitSlop={12}
        >
          <FontAwesome5 name="chevron-left" size={18} color="#FFFFFF" />
        </Pressable>

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingTop: insets.top + 52, paddingBottom: Math.max(insets.bottom, 24) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topSection}>
            <Text style={styles.logoWordmark}>{APP_NAME}</Text>
          </View>

          <View style={styles.middleSection}>
            <Text style={styles.title}>Create account</Text>
            <Text style={styles.subtitle}>Growth in Faith, Fitness, & Focus</Text>

            {formError ? <Text style={styles.error}>{formError}</Text> : null}

            <GlassTextInput
              label="Name"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              style={styles.input}
            />
            <GlassTextInput
              label="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              style={styles.input}
            />
            <GlassTextInput
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password-new"
              textContentType="newPassword"
              style={styles.input}
            />
          </View>

          <View style={styles.bottomSection}>
            <Button
              mode="contained"
              onPress={onRegister}
              loading={loading}
              disabled={loading}
              style={styles.primaryButton}
              contentStyle={styles.primaryButtonContent}
              labelStyle={styles.primaryButtonLabel}
            >
              Sign up
            </Button>

            <View style={styles.bottomBar}>
              <Button
                mode="text"
                onPress={() => router.push('/login')}
                textColor="#FFFFFF"
                labelStyle={styles.bottomBarLabel}
              >
                Already have an account? Sign in
              </Button>
            </View>

            <Text style={styles.legal}>
              By continuing, you agree to our{' '}
              <Text style={styles.legalLink} onPress={() => router.push('/terms-of-service')}>
                Terms of Service
              </Text>{' '}
              and{' '}
              <Text style={styles.legalLink} onPress={() => router.push('/privacy-policy')}>
                Privacy Policy
              </Text>
              .
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#050507',
  },
  videoBackground: {
    ...StyleSheet.absoluteFillObject,
  },
  keyboardAvoid: {
    flex: 1,
  },
  backButton: {
    position: 'absolute',
    left: 24,
    zIndex: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
  },
  topSection: {
    alignItems: 'center',
    marginTop: 8,
  },
  logoWordmark: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.8,
    textAlign: 'center',
    marginBottom: 8,
    color: '#FFFFFF',
  },
  middleSection: {
    marginTop: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'left',
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    marginBottom: 20,
    textAlign: 'left',
    color: '#FFFFFF',
  },
  error: {
    marginBottom: 12,
    color: '#FFFFFF',
    fontSize: 14,
  },
  input: {
    marginBottom: 12,
  },
  bottomSection: {
    marginTop: 24,
    marginBottom: 8,
  },
  primaryButton: {
    borderRadius: 999,
    marginBottom: 12,
    backgroundColor: '#FFFFFF',
  },
  primaryButtonContent: {
    paddingVertical: 8,
  },
  primaryButtonLabel: {
    color: '#000000',
    fontWeight: '700',
  },
  bottomBar: {
    marginTop: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(10, 10, 25, 0.75)',
    overflow: 'hidden',
  },
  bottomBarLabel: {
    fontWeight: '600',
    color: '#FFFFFF',
  },
  legal: {
    marginTop: 16,
    fontSize: 11,
    textAlign: 'center',
    color: '#FFFFFF',
  },
  legalLink: {
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
});
