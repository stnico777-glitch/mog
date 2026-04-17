import { Redirect } from 'expo-router';

/** Legacy route: Soul Pace is running + faith; use running-experience + running-goals. */
export default function FitnessGoalRedirect() {
  return <Redirect href="/onboarding/running-experience" />;
}
