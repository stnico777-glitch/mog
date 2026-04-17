import { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { TextInput, Button } from 'react-native-paper';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { APP_NAME } from '../../config/env';
import { loadMasterLogin } from '../../services/masterAccountStorage';

export function LoginForm() {
  const router = useRouter();
  const params = useLocalSearchParams<{ confirmed?: string }>();
  const { signIn, signInAsGuest } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    loadMasterLogin().then((saved) => {
      if (cancelled || !saved) return;
      setEmail(saved.email);
      setPassword(saved.password);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const onContinueAsGuest = async () => {
    await signInAsGuest();
    router.replace('/(tabs)/');
  };

  const onLogin = async () => {
    if (!email.trim() || !password) {
      setError('Enter email and password.');
      return;
    }
    setError('');
    setLoading(true);
    const { error: err } = await signIn(email.trim(), password);
    setLoading(false);
    if (err) {
      setError(err.message || 'Sign in failed.');
      return;
    }
    // AuthGuard sends incomplete onboarding → `/onboarding/faith-pain-points`, complete → tabs.
  };

  return (
    <View style={styles.container}>
      <View style={styles.topSection}>
        <Text style={styles.logoWordmark}>{APP_NAME}</Text>
      </View>

      <View style={styles.middleSection}>
        <Text style={styles.title}>Welcome!</Text>
        <Text style={styles.subtitle}>
          Let&apos;s start by strengthening your faith and fitness.
        </Text>
        {params.confirmed === 'pending' ? (
          <Text style={styles.successHint}>
            Account created. Check your email to confirm, then sign in below.
          </Text>
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <TextInput
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          mode="outlined"
          style={styles.input}
        />
        <TextInput
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          mode="outlined"
          style={styles.input}
        />
      </View>

      <View style={styles.bottomSection}>
        <Button
          mode="contained"
          onPress={onLogin}
          loading={loading}
          style={styles.primaryButton}
          contentStyle={styles.primaryButtonContent}
          labelStyle={styles.primaryButtonLabel}
        >
          Log in
        </Button>

        <View style={styles.bottomBar}>
          <Button
            mode="text"
            onPress={() => router.push('/register')}
            textColor="#FFFFFF"
            labelStyle={styles.bottomBarLabel}
          >
            Sign up
          </Button>
        </View>

        <Button mode="text" onPress={onContinueAsGuest} labelStyle={styles.guestLabel}>
          Continue as guest
        </Button>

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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'stretch',
  },
  topSection: {
    alignItems: 'center',
    marginTop: 24,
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
    marginTop: 32,
  },
  title: { fontSize: 28, fontWeight: '800', marginBottom: 8, textAlign: 'left', color: '#FFFFFF' },
  subtitle: { fontSize: 16, lineHeight: 24, marginBottom: 20, textAlign: 'left', color: '#FFFFFF' },
  successHint: { marginBottom: 14, color: '#A8F5D0', fontSize: 14, lineHeight: 20 },
  error: { marginBottom: 12, color: '#FFFFFF' },
  input: { marginBottom: 12 },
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
  bottomSection: {
    marginBottom: 32,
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
  guestLabel: {
    marginTop: 12,
    color: '#FFFFFF',
  },
});

