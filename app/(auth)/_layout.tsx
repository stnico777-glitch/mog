import { Stack } from 'expo-router';
import { WelcomeVideoProvider } from '../../src/contexts/WelcomeVideoContext';

export default function AuthLayout() {
  return (
    <WelcomeVideoProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </WelcomeVideoProvider>
  );
}
