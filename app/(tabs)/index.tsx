import { Redirect } from 'expo-router';

/** Default tab route: land on Schedule (Soul Pace first tab). */
export default function TabsIndex() {
  return <Redirect href="/(tabs)/schedule" />;
}
