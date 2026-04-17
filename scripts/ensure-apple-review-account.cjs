/**
 * Creates or updates the Apple Review demo user in Supabase Auth (email confirmed).
 *
 * Requires (see .env.example):
 *   EXPO_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY  — Dashboard → Project Settings → API (never ship in the app)
 *   APPLE_REVIEW_EMAIL         — optional; default matches src/config/appleReviewAccount.ts
 *   APPLE_REVIEW_PASSWORD      — same value you paste into App Store Connect
 *
 * Run: npm run apple-review:ensure
 */
const { createClient } = require('@supabase/supabase-js');

/** Keep in sync with src/config/appleReviewAccount.ts */
const DEFAULT_REVIEW_EMAIL = 'appreview@soulpace.app';

function mustGet(name) {
  const v = process.env[name];
  if (typeof v === 'string' && v.trim()) return v.trim();
  console.error(`Missing env: ${name}`);
  process.exit(1);
}

async function main() {
  const url = mustGet('EXPO_PUBLIC_SUPABASE_URL');
  const serviceKey = mustGet('SUPABASE_SERVICE_ROLE_KEY');
  const email = (process.env.APPLE_REVIEW_EMAIL || DEFAULT_REVIEW_EMAIL).trim().toLowerCase();
  const password = mustGet('APPLE_REVIEW_PASSWORD');

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: created, error: createErr } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (!createErr && created?.user) {
    console.log(`Created Apple Review user: ${email}`);
    return;
  }

  const msg = createErr?.message || '';
  const duplicate =
    createErr &&
    (/already been registered|already registered|duplicate|exists/i.test(msg) ||
      createErr.status === 422);

  if (!duplicate) {
    console.error(createErr);
    process.exit(1);
  }

  const { data: list, error: listErr } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listErr) {
    console.error(listErr);
    process.exit(1);
  }

  const user = list.users.find((u) => (u.email || '').toLowerCase() === email);
  if (!user) {
    console.error(`Duplicate email error but user not found in list: ${email}`);
    process.exit(1);
  }

  const { error: updErr } = await supabase.auth.admin.updateUserById(user.id, {
    password,
    email_confirm: true,
  });
  if (updErr) {
    console.error(updErr);
    process.exit(1);
  }

  console.log(`Updated Apple Review user (password + confirmed): ${email}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
