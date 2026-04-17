# App Store Connect checklist (Soul Pace)

Use this after `eas build --platform ios --profile production` and before review submission.

## Prerequisites

- Apple Developer Program (paid) and App ID matching `com.soulpace.app` from [app.json](../app.json).
- **APPLE_TEAM_ID** set for EAS builds (project env or local): 10-character Team ID from [Apple Developer](https://developer.apple.com/account) → Membership.
- **EAS environment variables** (Expo dashboard → Project → Environment variables or `eas env:create`):
  - `EXPO_PUBLIC_SUPABASE_URL`
  - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
  - Optional: `EXPO_PUBLIC_MASTER_EMAIL` for master Community access.
  - Optional: `EXPO_PUBLIC_PRIVACY_POLICY_URL`, `EXPO_PUBLIC_TERMS_URL`, `EXPO_PUBLIC_SUPPORT_URL` (defaults in [src/config/urls.ts](../src/config/urls.ts)).

## Legal URLs (hosting)

1. **Deploy** static pages from [docs/legal](./legal) (or mirror the same text in `src/legal/`) to your public HTTPS domain, e.g.:
   - `https://www.soulpace.app/privacy` — Privacy Policy
   - `https://www.soulpace.app/terms` — Terms of Service
   - `https://www.soulpace.app/support` — Support (App Store Connect **Support URL**)
2. Confirm each URL loads without a login and matches the in-app policy copy.

## Account deletion (Guideline 5.1.1(v))

1. Deploy the **delete-account** Edge Function: `supabase functions deploy delete-account` (from repo root with CLI linked to the project).
2. Supabase injects `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` into Edge Functions by default.
3. In the app, **Settings → Account → Delete account** calls `POST /functions/v1/delete-account` with the user’s JWT, then signs out locally.

## Build and upload

1. `npm run eas:build:ios -- --profile production`
2. `npm run eas:submit:ios -- --profile production` (or upload the `.ipa` from the EAS artifact page via Transporter).

### Xcode / iOS SDK (deadline)

Apple requires a minimum **iOS SDK** for uploads; check [Submitting to App Store](https://developer.apple.com/app-store/submitting/) for the current rule (e.g. **iOS 26 SDK** after **April 28, 2026**).

In the **EAS build log**, confirm the image uses a compliant Xcode (search for “Xcode” / “SDK”). Upgrade Expo or the EAS image if the build uses an older SDK than Apple allows.

### Privacy manifest (ITMS-91053)

The app sets **ios.privacyManifests** in [app.config.js](../app.config.js) (merged with SDK manifests). If App Store Connect still reports **ITMS-91053**, open the email from Apple, identify the **missing API category**, add the matching **reason code** from [Apple’s list](https://developer.apple.com/documentation/bundleresources/privacy_manifest_files) to `privacyManifests.NSPrivacyAccessedAPITypes`, and rebuild.

## App Store Connect — App Privacy (nutrition labels)

Answer based on actual behavior. Typical categories for this app:

| Data type | Examples | Notes |
|-----------|----------|--------|
| Contact info | Email, name | Account sign-up |
| User content | Posts, captions, images, prayer/journal text | Community and features |
| Location | Coarse/fine when recording runs | If stored or sent to your backend |
| Usage data | In-app product events (e.g. Supabase `app_events`) | If linked to the user |
| Diagnostics | Crash logs | If you use a crash reporter |

**Tracking:** Declare only if you or third parties use data for cross-app advertising per Apple’s definition. **Supabase** is your processor; disclose data sent to Supabase in “Data linked to the user” as appropriate.

**Third-party SDKs:** Supabase; maps/audio libraries as applicable (see dependency privacy manifests bundled in the build).

## App Store Connect — metadata

1. **New App** → iOS → Bundle ID `com.soulpace.app` → SKU (any unique string).
2. **Privacy Policy URL** — must match a live HTTPS page (same as [urls.ts](../src/config/urls.ts)).

## Screenshots, description, keywords

- Provide **required** screenshot sizes for **iPhone** and, if you ship iPad (`supportsTablet: true` in [app.json](../app.json)), **iPad** sizes.
- Screenshots and description must match the current build (Guideline 2.3).

## Age rating

Complete the questionnaire honestly (faith content, community, fitness, health/fitness disclaimers).

## Encryption export compliance

In App Store Connect, answer the **encryption** export questions. If the app only uses HTTPS/TLS and standard Apple APIs for encryption, you typically qualify for **exempt** / standard exemptions (no custom cryptography).

## Apple Review demo account (Supabase)

Use one **dedicated** email/password that exists in **production** Supabase Auth so reviewers can sign in.

1. Canonical email (also in [src/config/appleReviewAccount.ts](../src/config/appleReviewAccount.ts)): **`appreview@soulpace.app`** (override with `APPLE_REVIEW_EMAIL` if you use another address).
2. In **`.env`** (never commit), set:
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (Dashboard → Project Settings → API → **service_role** secret)
   - `APPLE_REVIEW_PASSWORD` (same password you will paste into App Store Connect)
3. Run **`npm run apple-review:ensure`** once against the **production** project. The script creates the user with **email confirmed** or updates the password if the user already exists. The `profiles` row is created automatically by your existing `on_auth_user_created` trigger.
4. In **App Store Connect → App Review Information**, enter **User name** = that email and **Password** = `APPLE_REVIEW_PASSWORD`.

If you change the password later, run the script again with the new `APPLE_REVIEW_PASSWORD`.

## Review notes (paste in App Review Information)

Suggested text (adjust as needed):

- The app uses **Family Controls** (Screen Time) to help users defer distracting apps until they complete their morning faith/movement flow. Granting permission is optional; the app explains usage via the system permission dialog.
- **Location** is used only when the user records outdoor activities ([expo-location](../app.json) string).
- **Onboarding “Continue”** after the membership story screen does **not** charge via In-App Purchase; the app is free to use. Subscriptions/IAP are not implemented in this build.
- **Demo account:** Sign in with the **email and password** provided above (email: **`appreview@soulpace.app`** unless you overrode it). The account is **pre-verified** in Supabase Auth.
- **Account deletion:** Reviewers can delete the test account from **Settings → Account → Delete account** after testing.

## TestFlight

1. Internal testing with your team first.
2. Verify: email sign-up/sign-in, Google OAuth (if enabled), prayer wall, journal, community image upload, routine generation (Edge Function + `OPENROUTER_API_KEY` secret on Supabase), Screen Time flows on a **physical device**, **Settings → Delete account** (with Edge Function deployed).

## Supabase (OAuth)

In the Supabase project → **Authentication** → **URL configuration**, ensure **Redirect URLs** include `soulpace://auth/callback` and any Expo dev URLs used during development.
