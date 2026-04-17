import { Redirect } from 'expo-router';

/** Legacy route: profile wizard removed; send users to the current flow. */
export default function LiftingProfileScreen() {
  return <Redirect href="/onboarding/running-experience" />;
}
