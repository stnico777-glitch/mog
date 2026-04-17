<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Soul Pace – Development Plan</title>
  <style>
    body { font-family: Georgia, serif; max-width: 800px; margin: 40px auto; padding: 0 20px; line-height: 1.6; color: #333; }
    h1 { font-size: 28px; border-bottom: 2px solid #333; padding-bottom: 8px; }
    h2 { font-size: 20px; margin-top: 28px; }
    h3 { font-size: 16px; margin-top: 20px; }
    table { border-collapse: collapse; width: 100%; margin: 16px 0; }
    th, td { border: 1px solid #ccc; padding: 10px 12px; text-align: left; }
    th { background: #f5f5f5; font-weight: 600; }
    ul, ol { margin: 8px 0; padding-left: 24px; }
    li { margin: 4px 0; }
    hr { border: none; border-top: 1px solid #ddd; margin: 24px 0; }
    pre { background: #f8f8f8; padding: 16px; overflow-x: auto; font-size: 13px; border-radius: 4px; }
    code { font-family: 'Monaco', 'Consolas', monospace; background: #f5f5f5; padding: 2px 6px; border-radius: 3px; font-size: 0.9em; }
    strong { font-weight: 600; }
    p { margin: 12px 0; }
  </style>
</head>
<body>

<h1>Soul Pace – Development Plan</h1>
<p><em>Comprehensive development plan for a faith + fitness app modeled on Runzo. Use this document for copy-paste into Google Docs or other tools.</em></p>

<hr>

<h2>1. App concept</h2>
<p><strong>Soul Pace</strong> is a faith + fitness app that delivers a combined <strong>routine</strong> (prayer, scripture, reflection, and workouts) tailored to the user. Onboarding surfaces <strong>faith-journey pain points</strong> (e.g. consistency, doubt, isolation, discipline) and <strong>fitness preferences</strong>, then uses the same <strong>glaze</strong> pattern as Runzo (problem → science → solution → paywall) to position the app and gate premium content. The main experience is a <strong>daily/weekly routine</strong> shown on <strong>Home</strong>, with dedicated tabs for <strong>Prayer</strong>, <strong>Journaling</strong>, <strong>Community</strong>, and <strong>Activity</strong>.</p>
<p><strong>Target users:</strong> Men and women who want to integrate faith practices (prayer, scripture) with physical discipline (workouts) in one daily flow. The app answers “I want to be consistent but don’t know where to start” and “I want one place for prayer + movement.”</p>
<p><strong>Reference app:</strong> Runzo (same codebase patterns: Expo, Supabase, expo-router, onboarding with progress bar, glaze flow, tabs). Key Runzo files to mirror: app/_layout.tsx (AuthGuard), app/onboarding/_layout.tsx (progress bar + step count), src/contexts/AuthContext.tsx, src/contexts/OnboardingContext.tsx.</p>

<hr>

<h2>2. Tech stack (align with Runzo)</h2>
<p>Reuse the same stack for consistency and speed:</p>
<table>
  <tr><th>Layer</th><th>Choice</th></tr>
  <tr><td>Framework</td><td>Expo SDK 53, React 19, React Native 0.79.x</td></tr>
  <tr><td>Routing</td><td>expo-router (file-based under app/)</td></tr>
  <tr><td>UI</td><td>react-native-paper + custom theme (distinct from Runzo; e.g. warmer/serene palette)</td></tr>
  <tr><td>Backend / Auth</td><td>Supabase (auth, Postgres, storage)</td></tr>
  <tr><td>AI / content</td><td>OpenAI for routine generation (and optionally prayer prompts or journal prompts)</td></tr>
  <tr><td>Subscriptions</td><td>expo-in-app-purchases (StoreKit); optional Stripe later for web</td></tr>
  <tr><td>Env</td><td>react-native-dotenv → @env</td></tr>
</table>
<p>No run tracking or maps required unless you add “outdoor prayer walk” or similar later; focus is routine, prayer, journaling, community, and activity (workouts logged, not GPS).</p>

<hr>

<h2>3. High-level architecture</h2>

<h3>3.1 Navigation flow (detailed)</h3>
<pre>
Entry: / (index) → redirect handled by AuthGuard

AuthGuard logic (in app/_layout.tsx):
  • If loading (auth or onboarding) → show loading screen (e.g. "Soul Pace" splash)
  • If isGuest → router.replace('/(tabs)/') [Home]
  • If !session → router.replace('/onboarding/welcome1')
  • If session && !isOnboardingComplete → router.replace('/onboarding/welcome-community')
  • If session && isOnboardingComplete && in onboarding → router.replace('/(tabs)/')
  • Else → render Slot (current route)

Onboarding sequence (order of screens):
  1. /onboarding/welcome1
  2. /onboarding/welcome2
  3. /onboarding/welcome3
  4. /onboarding/welcome-community
  5. /onboarding/faith-pain-points
  6. /onboarding/faith-goals
  7. /onboarding/current-practice
  8. /onboarding/workout-type
  9. /onboarding/workout-frequency
  10. /onboarding/available-days
  11. /onboarding/notifications
  12. /onboarding/preferences-confirmation
  13. /onboarding/glaze-problem
  14. /onboarding/glaze-science
  15. /onboarding/glaze-solution
  16. /onboarding/glaze-paywall
  17. /onboarding/payment-success → completeOnboarding() → replace to /(tabs)/

Tabs (after onboarding or guest):
  • Home (index) – routine
  • Prayer
  • Journaling
  • Community
  • Activity

Settings: Accessible from Home (e.g. header icon) or profile → app/settings.tsx, app/subscription-management.tsx
Auth screens (if user logs out or needs to sign in): app/(auth)/login, register, forgot-password
</pre>

<h3>3.2 Root layout and providers</h3>
<p><strong>Root layout (app/_layout.tsx):</strong> PaperProvider → AuthProvider → OnboardingProvider → AuthGuard → Slot. Mirror Runzo app/_layout.tsx: same provider order, same AuthGuard redirect logic (adapt segment names: onboarding/welcome1, onboarding/welcome-community, (tabs)/ for Home). Optional: SplashScreen.preventAutoHideAsync() and hide after app ready.</p>
<p><strong>Tabs layout (app/(tabs)/_layout.tsx):</strong> Five tabs with icons and labels: Home, Prayer, Journaling, Community, Activity. Initial route Home. Tab bar styling: distinct from Runzo (e.g. warmer palette). Optional TabVisibilityContext if any screen needs to hide tab bar (e.g. during a modal).</p>

<hr>

<h2>4. Data model (Supabase)</h2>
<p>New Supabase project; create tables via migrations in <code>supabase/migrations/</code>. Order migrations by dependency (profiles first; then routines, prayer_entries, journal_entries, workouts, achievements, posts; then storage bucket and RLS).</p>

<h3>4.1 Table definitions (column-level)</h3>

<p><strong>profiles</strong></p>
<ul>
  <li><code>id</code> UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE</li>
  <li><code>onboarding_data</code> JSONB DEFAULT '{}' – stores: faithPainPoints (array), faithGoals (array), currentPractice (string or scale), workoutType, workoutFrequency, availableDays (array), notificationMorning, notificationPrayer, notificationWorkout, reminderTime, etc.</li>
  <li><code>onboarding_complete</code> BOOLEAN DEFAULT false</li>
  <li><code>subscription_status</code> TEXT – e.g. 'active', 'cancelled', 'expired', null</li>
  <li><code>subscription_plan</code> TEXT – e.g. 'monthly', 'quarterly', 'annual', null</li>
  <li><code>created_at</code>, <code>updated_at</code> TIMESTAMPTZ</li>
</ul>
<p>Trigger: on auth.users insert, insert into profiles (id) values (new.id).</p>

<p><strong>routines</strong></p>
<ul>
  <li><code>id</code> UUID PRIMARY KEY DEFAULT gen_random_uuid()</li>
  <li><code>user_id</code> UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE</li>
  <li><code>content</code> TEXT or JSONB – serialized routine (see Section 4.2 for structure)</li>
  <li><code>preferences</code> JSONB – snapshot of onboarding_data at generation time</li>
  <li><code>created_at</code>, <code>updated_at</code> TIMESTAMPTZ</li>
</ul>
<p>One active routine per user (e.g. latest by created_at) or add <code>is_active</code> boolean. RLS: user can only read/insert/update own row(s).</p>

<p><strong>prayer_entries</strong></p>
<ul>
  <li><code>id</code> UUID PRIMARY KEY DEFAULT gen_random_uuid()</li>
  <li><code>user_id</code> UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE</li>
  <li><code>content</code> TEXT NOT NULL</li>
  <li><code>type</code> TEXT – e.g. 'gratitude', 'intercession', 'confession', 'general'</li>
  <li><code>created_at</code> TIMESTAMPTZ DEFAULT now()</li>
</ul>
<p>Alternative: single <strong>journal_entries</strong> table with <code>entry_type</code> ('prayer' | 'journal') and optional <code>prayer_type</code>.</p>

<p><strong>journal_entries</strong></p>
<ul>
  <li><code>id</code> UUID PRIMARY KEY DEFAULT gen_random_uuid()</li>
  <li><code>user_id</code> UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE</li>
  <li><code>content</code> TEXT NOT NULL</li>
  <li><code>mood</code> TEXT optional – e.g. 'peaceful', 'struggling', 'grateful'</li>
  <li><code>prompt_id</code> or <code>prompt_text</code> optional – if from routine prompt</li>
  <li><code>created_at</code>, <code>updated_at</code> TIMESTAMPTZ</li>
</ul>

<p><strong>workouts</strong></p>
<ul>
  <li><code>id</code> UUID PRIMARY KEY DEFAULT gen_random_uuid()</li>
  <li><code>user_id</code> UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE</li>
  <li><code>workout_date</code> DATE NOT NULL</li>
  <li><code>title</code> TEXT – e.g. "Morning strength"</li>
  <li><code>duration</code> INTEGER – minutes</li>
  <li><code>type</code> TEXT – 'strength', 'cardio', 'flexibility', 'mixed', 'other'</li>
  <li><code>notes</code> TEXT optional</li>
  <li><code>created_at</code> TIMESTAMPTZ</li>
</ul>
<p>Optional later: distance, route_data (JSON) if adding run/walk tracking.</p>

<p><strong>achievements</strong></p>
<ul>
  <li><code>id</code> UUID PRIMARY KEY DEFAULT gen_random_uuid()</li>
  <li><code>user_id</code> UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE</li>
  <li><code>title</code> TEXT – e.g. "7-day prayer streak"</li>
  <li><code>description</code> TEXT</li>
  <li><code>icon</code> TEXT – icon name or emoji</li>
  <li><code>count</code> INTEGER DEFAULT 0</li>
  <li><code>last_achieved</code> TIMESTAMPTZ</li>
  <li><code>created_at</code> TIMESTAMPTZ</li>
</ul>

<p><strong>posts</strong> (community feed)</p>
<ul>
  <li><code>id</code> UUID PRIMARY KEY DEFAULT gen_random_uuid()</li>
  <li><code>user_id</code> UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE</li>
  <li><code>caption</code> TEXT</li>
  <li><code>description</code> TEXT optional</li>
  <li><code>image_url</code> TEXT – Supabase storage public URL</li>
  <li><code>likes</code> INTEGER DEFAULT 0 (or normalize to post_likes table)</li>
  <li><code>created_at</code> TIMESTAMPTZ</li>
</ul>
<p>RLS: SELECT for authenticated users; INSERT/UPDATE/DELETE only for own rows. Optional: post_likes(user_id, post_id) for like state.</p>

<p><strong>Storage:</strong> Create bucket e.g. <code>post-images</code> (public or signed); optional <code>journal-attachments</code>. Policy: authenticated users can upload; public read for post images if feed is public.</p>

<h3>4.2 Example routine content structure (JSON)</h3>
<p>When storing <code>routines.content</code> as JSON, use a structure like:</p>
<pre>
{
  "weekStart": "2025-03-17",
  "days": [
    {
      "date": "2025-03-17",
      "prayer": { "prompt": "Pray for clarity in one decision today.", "verse": "Proverbs 3:5-6" },
      "scripture": { "passage": "Psalm 23", "reflection": "The Lord is my shepherd..." },
      "movement": { "type": "strength", "title": "15 min bodyweight", "description": "Push-ups, squats, planks" },
      "reflection": { "question": "Where did you see God today?" }
    }
  ]
}
</pre>
<p>Parse this on the client to render Home blocks; optionally support plain text content if OpenAI returns markdown first.</p>

<hr>

<h2>5. Onboarding flow (faith + fitness, then glaze)</h2>

<h3>5.1 Screen list and route names</h3>
<p>Each step is one screen; total steps ~16–17 for progress bar. Map pathname to step index in onboarding _layout (like Runzo getCurrentStep(pathname)).</p>
<table>
  <tr><th>Step</th><th>Route / File</th><th>Purpose</th></tr>
  <tr><td>0–1</td><td>welcome1.tsx, welcome2.tsx, welcome3.tsx</td><td>App intro, value prop (faith + fitness in one)</td></tr>
  <tr><td>2</td><td>welcome-community.tsx</td><td>Invitation into “Soul Pace” community; CTA to sign up or continue as guest</td></tr>
  <tr><td>3</td><td>faith-pain-points.tsx</td><td>Multi-select: consistency, distant from God, lack accountability, don’t know where to start, balancing faith and fitness, other</td></tr>
  <tr><td>4</td><td>faith-goals.tsx</td><td>Single or multi: deeper prayer life, scripture habit, accountability, integrate faith and body</td></tr>
  <tr><td>5</td><td>current-practice.tsx</td><td>How often do you pray / read scripture? (scale or options: rarely, weekly, daily, etc.)</td></tr>
  <tr><td>6</td><td>workout-type.tsx</td><td>Strength, cardio, flexibility, mixed, none yet</td></tr>
  <tr><td>7</td><td>workout-frequency.tsx</td><td>Days per week (e.g. 1–5)</td></tr>
  <tr><td>8</td><td>available-days.tsx</td><td>Which days? (Mon–Sun multi-select)</td></tr>
  <tr><td>9</td><td>notifications.tsx</td><td>Morning reminder, prayer reminder, workout reminder; time picker</td></tr>
  <tr><td>10</td><td>preferences-confirmation.tsx</td><td>Summary of all choices; Edit / Continue</td></tr>
  <tr><td>11</td><td>glaze-problem.tsx</td><td>Reframe pain points: “It’s hard to stay consistent alone”</td></tr>
  <tr><td>12</td><td>glaze-science.tsx</td><td>Habit stacking, community, body as temple (short copy)</td></tr>
  <tr><td>13</td><td>glaze-solution.tsx</td><td>“Soul Pace gives you one routine: prayer, scripture, movement.”</td></tr>
  <tr><td>14</td><td>glaze-paywall.tsx</td><td>Plans (monthly/quarterly/annual), features, CTA</td></tr>
  <tr><td>15</td><td>payment-success.tsx</td><td>Thank you; completeOnboarding(); redirect to /(tabs)/</td></tr>
</table>

<h3>5.2 Data captured in onboarding_data</h3>
<ul>
  <li>faithPainPoints: string[]</li>
  <li>faithGoals: string[]</li>
  <li>currentPractice: string (e.g. 'rarely' | 'weekly' | 'daily')</li>
  <li>workoutType: string</li>
  <li>workoutFrequency: number</li>
  <li>availableDays: string[] (e.g. ['mon','tue','wed'])</li>
  <li>notifications: { morningReminders, prayerReminder, workoutReminder, morningTime }</li>
</ul>
<p>On payment-success: call updateOnboardingData (if any last-minute data), then completeOnboarding() which sets profiles.onboarding_complete = true and optionally triggers first routine generation.</p>

<hr>

<h2>6. Main tabs and features</h2>

<h3>6.1 Home (routine)</h3>
<p><strong>Purpose:</strong> Single place for “today’s” or “this week’s” routine.</p>
<p><strong>Content:</strong> Generated from OpenAI using onboarding_data + optional progress. Structure as daily blocks: Prayer (prompt or verse), Scripture (passage or reflection), Movement (workout of the day or rest), Reflection (one question).</p>
<p><strong>UI:</strong> Card-based or list; checkmarks or “Done” for each block; link to Prayer tab and Activity for logging workout. Show “Generate routine” or “Refresh” if none exists. Optional: week view (calendar strip) + today detail.</p>
<p><strong>Data:</strong> Load from routines (current active routine); generate or refresh via routineService that calls OpenAI and upserts routines. Runzo reference: app/(tabs)/plan.tsx (load plan, show calendar/text), src/services/trainingPlan.ts (getUserTrainingPlan, generate).</p>
<p><strong>OpenAI prompt (example):</strong> “You are creating a daily faith and fitness routine. User context: faith goals [X], pain points [Y], current practice [Z], workout type [W], frequency [N] days/week, available days [D]. Return a JSON object with key 'days', array of objects for the next 7 days. Each day: date (YYYY-MM-DD), prayer (object with prompt, verse), scripture (passage, reflection), movement (type, title, description or 'rest'), reflection (question). Keep prayer and scripture brief and encouraging; movement practical (no equipment or minimal).” Parse response and save to routines.content.</p>

<h3>6.2 Prayer</h3>
<p><strong>Purpose:</strong> Guided prayer and/or prayer history.</p>
<p><strong>Features:</strong> Optional “Prayer of the day” or prompt (from routine or standalone). Free-form prayer input; save to prayer_entries (or journal_entries with type). List of past prayers (date, snippet, type).</p>
<p><strong>UI:</strong> Simple form + list; optional categories (gratitude, intercession, confession). Top: today’s prompt from routine if available. Below: text input + “Save”; then list of past entries (newest first) with date and type.</p>

<h3>6.3 Journaling</h3>
<p><strong>Purpose:</strong> Private journal tied to faith/fitness journey.</p>
<p><strong>Features:</strong> Create entry (text, optional mood/prompt); list entries by date; edit/delete. Data: journal_entries table.</p>
<p><strong>UI:</strong> List + detail/edit screen or modal; optional prompts from routine or random. Runzo has no direct equivalent; keep UI simple (flat list by date, tap to expand/edit).</p>

<h3>6.4 Community</h3>
<p><strong>Purpose:</strong> Feed of posts from other users (and optional “brand” or ministry accounts).</p>
<p><strong>Features:</strong> Same as Runzo: feed (Supabase posts), create post (image + caption), likes, “time ago.” Data: posts table + storage bucket; optionally seed with mock or real ministry/partner posts. Runzo reference: app/(tabs)/community.tsx, src/components/CreatePostModal.tsx.</p>

<h3>6.5 Activity</h3>
<p><strong>Purpose:</strong> Workout and habit history, streaks, achievements.</p>
<p><strong>Features:</strong> Log workout (manual: type, duration, title, date) and/or link from Home “Movement” block. List recent workouts; optional simple stats (e.g. workouts this week). Achievements (e.g. “7-day prayer streak,” “First workout,” “10 journal entries”). Data: workouts, achievements; optionally aggregate prayer/journal streaks from entries. Runzo reference: app/(tabs)/today.tsx (workouts + achievements list), src/services/workoutService.ts (saveWorkout, getRecentWorkouts, getAchievements).</p>

<hr>

<h2>7. Implementation phases</h2>

<h3>Phase 1: Project and auth</h3>
<ul>
  <li>Create Expo app: <code>npx create-expo-app@latest soul-pace --template blank</code> (or tabs). Add expo-router: <code>npx expo install expo-router expo-linking expo-constants react-native-safe-area-context react-native-screens react-native-gesture-handler react-native-reanimated</code>. Set main in package.json to <code>"main": "expo-router/entry"</code>. Create <code>app/</code> directory and move entry to app/_layout.tsx.</li>
  <li>Configure app.json: name “Soul Pace”, slug <code>soul-pace</code>, scheme <code>soulpace</code> (deep links), bundleIdentifier (iOS) <code>com.soulpace.app</code>. Add plugins if needed (expo-router, expo-notifications later).</li>
  <li>Install Supabase and auth deps: <code>@supabase/supabase-js</code>, <code>@react-native-async-storage/async-storage</code>, <code>react-native-url-polyfill</code>. Add babel-plugin for env: <code>react-native-dotenv</code>, <code>babel-plugin-module-resolver</code> (alias @ to src). Create <code>.env.example</code> with EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY.</li>
  <li>Supabase client: src/lib/supabase.ts or src/services/supabase/client.ts – createClient(url, anonKey, { auth: { storage: AsyncStorage, persistSession: true } }).</li>
  <li>AuthContext (src/contexts/AuthContext.tsx): signUp(email, password, firstName), signIn(email, password), signOut(), signInAsGuest() (set AsyncStorage isGuest), session, user, loading, isGuest. On signIn ensure profile exists (ensureProfileExists). Mirror Runzo src/contexts/AuthContext.tsx.</li>
  <li>Root layout (app/_layout.tsx): PaperProvider → AuthProvider → OnboardingProvider → AuthGuard. AuthGuard: if loading show splash; if isGuest replace to /(tabs)/; if !session replace to /onboarding/welcome1; if session && !isOnboardingComplete replace to /onboarding/welcome-community; if session && isOnboardingComplete && in onboarding replace to /(tabs)/; else render Slot.</li>
  <li>Supabase project: Create project at supabase.com. Enable Email auth. Run migration: profiles table (id, onboarding_data JSONB, onboarding_complete boolean, subscription_status, subscription_plan, created_at, updated_at). Trigger on auth.users INSERT to insert into profiles(id). RLS: users can read/update own profile.</li>
</ul>

<h3>Phase 2: Onboarding shell and faith/fitness steps</h3>
<ul>
  <li>OnboardingContext (src/contexts/OnboardingContext.tsx): onboardingData (faithPainPoints, faithGoals, currentPractice, workoutType, workoutFrequency, availableDays, notifications), isOnboardingComplete, isLoading, updateOnboardingData(), completeOnboarding(), resetOnboarding(). Load from profiles on mount and on auth change; persist to profiles.onboarding_data and onboarding_complete. Mirror Runzo OnboardingContext.</li>
  <li>Onboarding layout (app/onboarding/_layout.tsx): Stack, screenOptions headerShown false. Progress bar component at top (currentStep / totalSteps). getCurrentStep(pathname) mapping each route to step index; getDefaultPreviousScreen(pathname) for Back. Total steps ~16. Runzo ref: app/onboarding/_layout.tsx (TOTAL_STEPS = 18, getCurrentStep, getDefaultPreviousScreen).</li>
  <li>OnboardingProgressBar (app/components/OnboardingProgressBar.tsx): Visual bar (currentStep / totalSteps). Runzo ref: app/components/OnboardingProgressBar.tsx.</li>
  <li>Screens to create: welcome1, welcome2, welcome3 (intro slides), welcome-community (CTA sign up / guest), faith-pain-points (multi-select chips or list), faith-goals (single or multi), current-practice (scale or picker), workout-type (picker), workout-frequency (number or picker), available-days (multi-select), notifications (toggles + time), preferences-confirmation (summary list + Edit/Continue). Each screen: read from useOnboarding().onboardingData, update via updateOnboardingData on Next, router.push to next or router.back().</li>
</ul>

<h3>Phase 3: Glaze and paywall</h3>
<ul>
  <li>glaze-problem.tsx: Copy Runzo app/onboarding/glaze-problem.tsx; replace copy with Soul Pace problem framing (consistency, alone, faith + body).</li>
  <li>glaze-science.tsx: Copy Runzo glaze-science; replace with habit stacking, community, body as temple (2–3 short paragraphs).</li>
  <li>glaze-solution.tsx: Copy Runzo glaze-solution; replace with “One routine: prayer, scripture, movement.”</li>
  <li>glaze-paywall.tsx: Plan selector (monthly / quarterly / annual), price display, feature list, “Continue” button → router.push('/onboarding/payment-success'). Optional: wire expo-in-app-purchases later.</li>
  <li>payment-success.tsx: Thank you message; call completeOnboarding(); setTimeout or useEffect then router.replace('/(tabs)/').</li>
</ul>

<h3>Phase 4: Tabs shell and Home (routine)</h3>
<ul>
  <li>app/(tabs)/_layout.tsx: Tabs with five screens: index (Home), prayer, journaling, community, activity. Icons: home, heart (or book), book-outline, people, fitness. Styling: distinct from Runzo (e.g. warmer colors).</li>
  <li>app/(tabs)/index.tsx (Home): useAuth(), useOnboarding(). Fetch routine: routineService.getActiveRoutine(userId). If null, call routineService.generateRoutine(userId) then display. Render daily blocks (prayer, scripture, movement, reflection) as cards with “Done” or link to Prayer/Activity.</li>
  <li>routineService (src/services/routineService.ts): getActiveRoutine(userId) – supabase from('routines').select().eq('user_id', userId).order('created_at', { ascending: false }).limit(1).single(). generateRoutine(userId): fetch profiles.onboarding_data, build OpenAI prompt (see Section 6.1), call OpenAI API, parse JSON, supabase from('routines').upsert({ user_id, content, preferences }). Use EXPO_PUBLIC_OPENAI_API_KEY from @env.</li>
</ul>

<h3>Phase 5: Prayer, Journaling, Activity</h3>
<ul>
  <li>Prayer tab (app/(tabs)/prayer.tsx): Optional “Prayer of the day” from routine; form (content, type dropdown); list prayer_entries (prayerService.getEntries(userId)). prayerService: getEntries, createEntry (content, type).</li>
  <li>Journaling tab (app/(tabs)/journaling.tsx): List journal_entries by date; FAB or button to add; modal or stack screen for edit. journalService: getEntries, createEntry, updateEntry, deleteEntry.</li>
  <li>Activity tab (app/(tabs)/activity.tsx): List workouts (workoutService.getRecentWorkouts), list achievements (workoutService.getAchievements). Form to log workout: title, type, duration, date. workoutService: saveWorkout, getRecentWorkouts, getAchievements. Seed achievements table with a few rows per user or global definitions; update count/last_achieved via app logic or Edge Function.</li>
</ul>

<h3>Phase 6: Community</h3>
<ul>
  <li>Migration: posts table; storage bucket post-images (public or signed). RLS: SELECT for authenticated; INSERT/UPDATE/DELETE own.</li>
  <li>app/(tabs)/community.tsx: Query posts with author info (join profiles or select user id). Display feed (image, caption, likes, “time ago”). Optional: mock ministry posts (hardcoded) mixed in. CreatePostModal: image picker (expo-image-picker), upload to storage, insert post. postService: getFeed(), createPost(), toggleLike().</li>
</ul>

<h3>Phase 7: Subscriptions and polish</h3>
<ul>
  <li>expo-in-app-purchases: Product IDs com.soulpace.subscription.monthly, .quarterly, .annual. subscription-management.tsx: read profiles.subscription_status; on iOS connect StoreKit, getPurchaseHistory, show plan and “Manage in App Store.”</li>
  <li>Settings (app/settings.tsx): Account email, subscription management link, terms of service, privacy policy, sign out. terms-of-service.tsx: WebView or Linking to hosted URL.</li>
  <li>expo-notifications: Request permission in onboarding or settings; schedule local notification from reminder time (optional).</li>
  <li>Theming: src/theme/index.ts – colors (e.g. warm neutrals, accent for CTA), spacing, typography. Apply in PaperProvider and tab bar. Splash and app icon: assets/splash.png, assets/icon.png (1024x1024).</li>
</ul>

<hr>

<h2>8. File structure (reference)</h2>
<p>Full tree with brief descriptions. Mirror Runzo where paths align.</p>
<pre>
app/
  _layout.tsx              # Root: PaperProvider, AuthProvider, OnboardingProvider, AuthGuard, Slot
  index.tsx                # Redirect to /onboarding/welcome1 or handled by AuthGuard
  (auth)/
    _layout.tsx            # Stack for auth screens
    login.tsx
    register.tsx
    forgot-password.tsx
  (tabs)/
    _layout.tsx            # Tabs: Home, Prayer, Journaling, Community, Activity
    index.tsx              # Home – routine view
    prayer.tsx
    journaling.tsx
    community.tsx
    activity.tsx
  onboarding/
    _layout.tsx            # Stack + progress bar, getCurrentStep, back routing
    welcome1.tsx, welcome2.tsx, welcome3.tsx
    welcome-community.tsx
    faith-pain-points.tsx, faith-goals.tsx, current-practice.tsx
    workout-type.tsx, workout-frequency.tsx, available-days.tsx
    notifications.tsx
    preferences-confirmation.tsx
    glaze-problem.tsx, glaze-science.tsx, glaze-solution.tsx
    glaze-paywall.tsx
    payment-success.tsx
  components/
    OnboardingProgressBar.tsx
    OnboardingLayout.tsx   # Optional wrapper with back button, progress
  settings.tsx
  subscription-management.tsx
  terms-of-service.tsx

src/
  contexts/
    AuthContext.tsx        # session, user, signUp, signIn, signOut, signInAsGuest, loading, isGuest
    OnboardingContext.tsx # onboardingData, updateOnboardingData, completeOnboarding, isOnboardingComplete
  services/
    supabase/
      client.ts            # createClient with AsyncStorage
    routineService.ts      # getActiveRoutine, generateRoutine (OpenAI)
    prayerService.ts      # getEntries, createEntry
    journalService.ts     # getEntries, createEntry, updateEntry, deleteEntry
    workoutService.ts     # saveWorkout, getRecentWorkouts, getAchievements
    postService.ts        # getFeed, createPost, toggleLike
  components/
    CreatePostModal.tsx   # Image picker, caption, upload, submit
  types/
    routine.ts            # Routine, DayBlock, PrayerBlock, etc.
    prayer.ts
    journal.ts
    workout.ts
    post.ts
  theme/
    index.ts              # colors, spacing, typography
  config/
    urls.ts               # PRIVACY_POLICY_URL, TERMS_URL, SUPPORT_EMAIL
    env.ts                # APP_NAME, SUPABASE_URL (fallback)

supabase/
  migrations/
    00001_profiles.sql
    00002_routines.sql
    00003_prayer_entries.sql
    00004_journal_entries.sql
    00005_workouts.sql
    00006_achievements.sql
    00007_posts.sql
    00008_storage_bucket.sql
    00009_rls_policies.sql
</pre>

<hr>

<h2>9. Differences from Runzo (summary)</h2>
<table>
  <tr><th>Area</th><th>Runzo</th><th>Soul Pace</th></tr>
  <tr><td>Core</td><td>Run tracking, training plan, activity</td><td>Routine (prayer + scripture + movement), prayer, journal, activity</td></tr>
  <tr><td>Onboarding</td><td>Race/fitness goals, plan duration</td><td>Faith pain points + goals, fitness type/frequency, glaze same pattern</td></tr>
  <tr><td>Tabs</td><td>Activity, Plan, Run, Club, Support</td><td>Home, Prayer, Journaling, Community, Activity</td></tr>
  <tr><td>Data</td><td>workouts (GPS), training_plans, posts</td><td>routines, prayer_entries, journal_entries, workouts (simple), posts</td></tr>
  <tr><td>AI</td><td>Training plan generation</td><td>Routine generation (faith + fitness blocks)</td></tr>
</table>

<hr>

<h2>10. Gaps, risks, and considerations</h2>
<table>
  <tr><th>Area</th><th>Risk / Gap</th><th>Mitigation</th></tr>
  <tr><td>Paywall / IAP</td><td>No real purchase flow in v1</td><td>Ship with “Continue” to payment-success; add StoreKit purchase and receipt validation in a later phase. Document product IDs for App Store Connect.</td></tr>
  <tr><td>OpenAI</td><td>Cost, rate limits, prompt stability</td><td>Cache routine per user; refresh weekly or on demand. Handle API errors (retry, fallback to cached or placeholder routine). Keep prompt in versioned constant.</td></tr>
  <tr><td>Content moderation</td><td>Community posts and journal content</td><td>RLS and auth only; optional later: report flow, moderation dashboard, or Supabase Edge Function to scan content.</td></tr>
  <tr><td>Achievements</td><td>Streak logic and seeding</td><td>Define streak rules (e.g. prayer_entries per day); compute in app or via Edge Function. Seed achievements table with definitions; update user achievements on relevant actions.</td></tr>
  <tr><td>Guest mode</td><td>Limited data; no routine generation</td><td>Allow guest to see sample routine or placeholder; prompt to sign up to personalize. Persist isGuest in AsyncStorage; clear on sign-in.</td></tr>
  <tr><td>Theology / content</td><td>Scripture and prayer copy must be sound</td><td>Review AI-generated scripture/prayer content; consider curated set or human review before shipping. Disclaimer if content is AI-generated.</td></tr>
</table>

<hr>

<h2>11. Success criteria</h2>
<ul>
  <li>User can sign up, complete onboarding (faith + fitness + glaze + paywall), and land on Home.</li>
  <li>Home shows a generated routine (prayer, scripture, movement, reflection) that reflects onboarding.</li>
  <li>Prayer and Journaling tabs allow create/list; Activity allows log workout and view history/achievements.</li>
  <li>Community shows feed and create post with image.</li>
  <li>Subscription status is readable; paywall blocks or limits premium content if desired.</li>
  <li>Settings and terms/privacy are accessible; guest mode can access limited experience (e.g. Home only or sample routine).</li>
</ul>
<p>This plan gives you a full roadmap to build Soul Pace using the same patterns as Runzo while centering faith + fitness and the five-tab experience you specified.</p>

</body>
</html>
