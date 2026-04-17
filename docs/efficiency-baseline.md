# App Efficiency Baseline

## Product Intent Snapshot
- Faith + fitness habit app focused on daily consistency across prayer, scripture, reflection, workouts, and community support.
- Primary user journeys: onboarding -> personalized routine -> execution across Home, Prayer, Journaling, Community, and Activity tabs.

## Route Consistency Baseline
- Root guard and redirects: `app/_layout.tsx`
- Hard redirect entrypoint: `app/index.tsx`
- Tabs shell: `app/(tabs)/_layout.tsx`
- Onboarding route map source: `src/onboarding/steps.ts`
- Notable drift observed:
  - `app/onboarding/welcome-community.tsx` redirects to welcome screen.
  - `app/(auth)/register.tsx` currently routes all CTAs through guest onboarding.
  - `src/components/auth/LoginForm.tsx` links to `/privacy-policy` while no matching route existed.

## Largest Screen-Level Files (Current)
- `app/onboarding/notifications.tsx` (~517 LOC)
- `app/(tabs)/prayer.tsx` (~387 LOC)
- `app/(tabs)/index.tsx` (~331 LOC)
- `app/(tabs)/activity.tsx` (~191 LOC)
- `app/(tabs)/community.tsx` (~87 LOC)
- `app/(tabs)/journaling.tsx` (~122 LOC)

## List Rendering Baseline
- Dynamic collections currently rendered with `ScrollView + map` in:
  - `app/(tabs)/prayer.tsx`
  - `app/(tabs)/community.tsx`
  - `app/(tabs)/journaling.tsx`
  - `app/(tabs)/activity.tsx`
- Expected impact: increasing render cost as data volume grows.

## Query Fan-Out Hotspots
- `src/services/prayerService.ts`:
  - `getPrayerBoard()` loads requests and then decoration queries (prayers, comments, saved, prayed).
  - Prayer screen often triggers full board/my/saved/unread reload after each action.
- `app/(tabs)/prayer.tsx`:
  - `loadRequests()` bundles board, my requests, saved requests, and unread notifications every reload.

## Startup/Bundling Baseline
- `src/contexts/WelcomeVideoContext.tsx` preloads and runs intro video player.
- `app/_layout.tsx` mounts `WelcomeVideoProvider` globally (root scope), not only onboarding/auth.
- Intro media payload is concentrated in welcome assets and can influence cold-start memory pressure.

## Baseline Success Metrics To Track
- Reduce large-screen LOC by 20-35% without visual change.
- Reduce prayer board roundtrips per action.
- Move list-heavy tab rendering to virtualization (`FlatList`).
- Keep routing behavior deterministic for guest/authenticated/onboarding-complete users.
