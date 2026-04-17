import { View, Text, StyleSheet } from 'react-native';
import { Button } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { FontAwesome5 } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import { APP_NAME } from '../../config/env';

export function AuthEntryChoices() {
  const router = useRouter();
  const { signInAsGuest } = useAuth();

  const continueAsGuest = async () => {
    await signInAsGuest();
    router.replace('/(tabs)/');
  };

  return (
    <View style={styles.container}>
      <View style={styles.topSection}>
        <Text style={styles.logoWordmark}>{APP_NAME}</Text>
      </View>

      <View style={styles.middleSection}>
        <Text style={styles.title}>Built for you.</Text>
        <Text style={styles.title}>Helping you lock in on your calling.</Text>
        <Text style={styles.subtitle}>
          Never miss what God is doing in your faith and fitness.
        </Text>
      </View>

      <View style={styles.bottomSection}>
        <Button
          mode="contained"
          onPress={() => router.push('/login')}
          style={styles.glassButton}
          contentStyle={styles.glassButtonContent}
          labelStyle={styles.glassButtonLabel}
          icon={() => <FontAwesome5 name="chevron-right" size={14} color="#000000" />}
        >
          Start Quiz
        </Button>

        <Button
          mode="contained"
          onPress={() => router.push('/register')}
          style={styles.solidButton}
          contentStyle={styles.solidButtonContent}
          labelStyle={styles.solidButtonLabel}
        >
          Create an account
        </Button>

        <Button mode="text" onPress={continueAsGuest} labelStyle={styles.guestLabel}>
          Continue as guest
        </Button>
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
    marginTop: 40,
  },
  logoWordmark: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.8,
    textAlign: 'center',
    color: '#FFFFFF',
  },
  middleSection: {
    marginTop: 32,
  },
  title: { fontSize: 28, fontWeight: '800', marginBottom: 4, textAlign: 'left', color: '#FFFFFF' },
  subtitle: { fontSize: 16, lineHeight: 24, marginTop: 8, textAlign: 'left', color: '#FFFFFF' },
  bottomSection: {
    marginBottom: 48,
  },
  glassButton: {
    borderRadius: 999,
    marginBottom: 12,
    alignSelf: 'flex-end',
    minWidth: 150,
    paddingHorizontal: 0,
    backgroundColor: 'rgba(255,255,255,0.35)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  glassButtonContent: {
    flexDirection: 'row-reverse',
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  glassButtonLabel: {
    color: '#000000',
    fontWeight: '700',
    fontSize: 18,
  },
  solidButton: {
    borderRadius: 999,
    marginBottom: 12,
    backgroundColor: 'rgba(255,255,255,0.4)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,1)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  solidButtonContent: {
    paddingVertical: 8,
  },
  solidButtonLabel: {
    color: '#000000',
    fontWeight: '700',
  },
  guestLabel: {
    marginTop: 12,
    color: '#FFFFFF',
  },
});

