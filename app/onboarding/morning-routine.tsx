import { Redirect } from 'expo-router';

/** Legacy route: morning window removed from onboarding; go to faith rhythm. */
export default function MorningRoutineRedirect() {
  return <Redirect href="/onboarding/current-practice" />;
}
