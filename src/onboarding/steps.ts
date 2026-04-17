/** All onboarding route segments (file names under app/onboarding/). */
export const ONBOARDING_ROUTES = [
  'faith-pain-points',
  'running-experience',
  'running-goals',
  'race-date',
  'plan-start',
  'long-run-day',
  'current-practice',
  'workout-frequency',
  'available-days',
  'notifications',
  'preferences-confirmation',
  'glaze-problem',
  'glaze-science',
  'glaze-solution',
  'glaze-paywall',
  'payment-success',
] as const;

/** Progress uses (index + 1) / TOTAL; max index is 15 (race path). */
export const TOTAL_ONBOARDING_STEPS = 16;

type StepBranch = { runningTarget?: string };

const STEPS_GENERAL: Record<string, number> = {
  'faith-pain-points': 0,
  'running-experience': 1,
  'running-goals': 2,
  'current-practice': 3,
  'workout-frequency': 4,
  'available-days': 5,
  notifications: 6,
  'preferences-confirmation': 7,
  'glaze-problem': 8,
  'glaze-science': 9,
  'glaze-solution': 10,
  'glaze-paywall': 11,
  'payment-success': 12,
};

const STEPS_RACE: Record<string, number> = {
  'faith-pain-points': 0,
  'running-experience': 1,
  'running-goals': 2,
  'race-date': 3,
  'plan-start': 4,
  'long-run-day': 5,
  'current-practice': 6,
  'workout-frequency': 7,
  'available-days': 8,
  notifications: 9,
  'preferences-confirmation': 10,
  'glaze-problem': 11,
  'glaze-science': 12,
  'glaze-solution': 13,
  'glaze-paywall': 14,
  'payment-success': 15,
};

function isRaceBranch(branch?: StepBranch): boolean {
  const t = branch?.runningTarget;
  return !!t && t !== 'general';
}

/** 0-based step index for progress and back-button visibility. */
export function getOnboardingStepIndex(pathname: string, branch?: StepBranch): number {
  const segment = pathname.split('/').filter(Boolean).pop() || '';
  const map = isRaceBranch(branch) ? STEPS_RACE : STEPS_GENERAL;
  return map[segment] ?? 0;
}

/** @deprecated Use getOnboardingStepIndex */
export function getCurrentStep(pathname: string, branch?: StepBranch): number {
  return getOnboardingStepIndex(pathname, branch);
}

export function getProgressFraction(pathname: string, branch?: StepBranch): number {
  const segment = pathname.split('/').filter(Boolean).pop() || '';
  /** “Review your rhythm” completes the main onboarding track — show a full bar before the glaze flow. */
  if (segment === 'preferences-confirmation') return 1;
  const idx = getOnboardingStepIndex(pathname, branch);
  return Math.min(1, (idx + 1) / TOTAL_ONBOARDING_STEPS);
}

export function getDefaultPreviousScreen(
  pathname: string,
  onboardingData?: { fitnessGoal?: 'running' | 'lifting' | 'hybrid' | 'general'; runningTarget?: string }
): string {
  const segment = pathname.split('/').filter(Boolean).pop() || '';
  const isRace = isRaceBranch({ runningTarget: onboardingData?.runningTarget });

  if (segment === 'race-date') return '/onboarding/running-goals';
  if (segment === 'plan-start') return '/onboarding/race-date';
  if (segment === 'long-run-day') return '/onboarding/plan-start';
  if (segment === 'current-practice') {
    return isRace ? '/onboarding/long-run-day' : '/onboarding/running-goals';
  }

  const step = getOnboardingStepIndex(pathname, { runningTarget: onboardingData?.runningTarget });
  if (step <= 0) return '/onboarding/welcome1';

  const linearPrev: Record<string, string> = {
    'running-experience': '/onboarding/faith-pain-points',
    'running-goals': '/onboarding/running-experience',
    'workout-frequency': '/onboarding/current-practice',
    'available-days': '/onboarding/workout-frequency',
    notifications: '/onboarding/available-days',
    'preferences-confirmation': '/onboarding/notifications',
    'glaze-problem': '/onboarding/preferences-confirmation',
    'glaze-science': '/onboarding/glaze-problem',
    'glaze-solution': '/onboarding/glaze-science',
    'glaze-paywall': '/onboarding/glaze-solution',
    'payment-success': '/onboarding/glaze-paywall',
  };
  if (linearPrev[segment]) return linearPrev[segment];
  return '/onboarding/welcome1';
}

/** Legacy profile routes: redirect targets for stale deep links. */
export function getProfileRouteForFitnessGoal(goal: 'running' | 'lifting' | 'hybrid' | 'general' | undefined): string {
  switch (goal) {
    case 'running':
      return '/onboarding/running-goals';
    case 'lifting':
    case 'hybrid':
    case 'general':
      return '/onboarding/running-experience';
    default:
      return '/onboarding/running-experience';
  }
}
