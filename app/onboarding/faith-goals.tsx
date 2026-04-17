import { Redirect } from 'expo-router';

/** Legacy route; faith-goals step removed from onboarding. */
export default function FaithGoalsRedirect() {
  return <Redirect href="/onboarding/running-experience" />;
}
