# Efficiency Refactor QA Checklist

## Goal
Validate that codebase efficiency improvements preserve visual parity, interaction parity, and business logic parity.

## Core Navigation And Access
- [ ] Launch as logged-out user lands on onboarding/auth flow correctly.
- [ ] Guest path reaches onboarding question flow and then tabs.
- [ ] Authenticated + onboarding-incomplete user is routed into onboarding steps.
- [ ] Authenticated + onboarding-complete user lands in tabs without redirect loops.
- [ ] Back navigation from onboarding header remains correct for each step.

## Auth And Legal Integrity
- [ ] Register screen routes:
  - Continue with Email -> email form fades in on same `/(auth)/register` screen
  - Continue with Google -> OAuth (no separate email screen)
  - Skip for now -> guest onboarding route
  - Already have an account -> `/(auth)/login`
- [ ] Login legal links open both Terms and Privacy screens.
- [ ] Privacy screen opens configured privacy URL.
- [ ] Terms screen opens configured terms URL.

## Tab Visual/UX Parity
- [ ] Home screen cards and actions look unchanged.
- [ ] Prayer cards and board actions look unchanged.
- [ ] Journaling list/card spacing and FAB placement look unchanged.
- [ ] Community feed cards and create-post FAB/modal look unchanged.
- [ ] Activity cards, chips, and logging form look unchanged.
- [ ] Tab bar icons, labels, and active states remain unchanged.

## Data/Logic Parity
- [ ] Prayer comment expand/collapse works repeatedly for the same request.
- [ ] Mark all notifications read clears unread count and persists.
- [ ] Saving, praying, commenting, and marking answered update UI correctly.
- [ ] Journal entry create/list behavior unchanged.
- [ ] Workout log create/list behavior unchanged.
- [ ] Community create post still uploads image and refreshes feed.
- [ ] Home day selection and progress updates still behave correctly.

## Performance Regression Checks
- [ ] Long lists in Prayer/Journaling/Community/Activity scroll smoothly with no visible regressions.
- [ ] Switching tab filters in Prayer stays responsive.
- [ ] Repeated actions in Prayer no longer trigger full-page loading feel.
- [ ] Welcome video only initializes where needed (onboarding/auth), not globally.

## Dependency/Build Safety
- [ ] `npm install` succeeds with updated dependency graph.
- [ ] TypeScript diagnostics show no new errors in touched files.
- [ ] App boots on iOS simulator/device.
- [ ] App boots on Android simulator/device.

## Final Acceptance
- [ ] No visual diffs requiring design sign-off.
- [ ] No broken routes.
- [ ] No broken auth/onboarding funnels.
- [ ] No analytics/engagement side effects missing for core actions.
