import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { TextInput, Button } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { supabase } from '../../src/services/supabase/client';
import { useAppTheme } from '../../src/theme';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { colors, brand } = useAppTheme();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const onReset = async () => {
    if (!email.trim()) {
      setError('Enter your email.');
      return;
    }
    setError('');
    setLoading(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: 'soulpace://reset-password',
    });
    setLoading(false);
    if (err) {
      setError(err.message || 'Failed to send reset email.');
      return;
    }
    setSent(true);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.title, { color: colors.onSurface }]}>Reset password</Text>
      {sent ? (
        <Text style={[styles.success, { color: brand.success }]}>Check your email for a reset link.</Text>
      ) : (
        <>
          {error ? <Text style={[styles.error, { color: colors.error }]}>{error}</Text> : null}
          <TextInput
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            mode="outlined"
            style={styles.input}
          />
          <Button mode="contained" onPress={onReset} loading={loading} style={styles.button}>
            Send reset link
          </Button>
        </>
      )}
      <Button mode="text" onPress={() => router.push('/login')}>
        Back to sign in
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 24 },
  error: { marginBottom: 12 },
  success: { marginBottom: 16 },
  input: { marginBottom: 12 },
  button: { marginTop: 8, marginBottom: 8 },
});
