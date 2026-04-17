import { useEffect } from 'react';
import { useRouter } from 'expo-router';

/** Legacy route: training style is captured on branch profile screens. */
export default function WorkoutTypeRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/onboarding/running-experience');
  }, [router]);
  return null;
}
