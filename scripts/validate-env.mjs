// Required env vars by deployment scope.
//
// Optional vars (Feature-expansion 2026-05): RESEND_API_KEY, RESEND_FROM_EMAIL,
// REPLICATE_API_TOKEN, REPLICATE_STAGING_MODEL, OPENAI_API_KEY are NOT in the
// "required" lists below — if missing, the corresponding feature degrades
// gracefully (worker logs a clear error, that file falls back, job still
// finishes). They appear in the optional warning section so operators
// running `npm run validate:env` can see they exist.
const scopes = {
  local: [
    'NEXT_PUBLIC_SITE_URL',
    'NEXT_PUBLIC_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET',
    'STRIPE_PRICE_STARTER',
    'STRIPE_PRICE_BUSINESS',
    'STRIPE_PRICE_PRO',
    'REDIS_URL'
  ],
  vercel: [
    'NEXT_PUBLIC_SITE_URL',
    'NEXT_PUBLIC_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET',
    'STRIPE_PRICE_STARTER',
    'STRIPE_PRICE_BUSINESS',
    'STRIPE_PRICE_PRO',
    'REDIS_URL',
    'ADMIN_EMAILS'
  ],
  worker: [
    'NEXT_PUBLIC_SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'REDIS_URL'
  ]
};

const optional = {
  RESEND_API_KEY:           'Email-the-ZIP (Feature 7) — emails will be skipped silently.',
  RESEND_FROM_EMAIL:        'Email-the-ZIP (Feature 7) — defaults to "Con-vrt <noreply@con-vrt.com>".',
  REPLICATE_API_TOKEN:      'Virtual staging (Feature 5, Pro) — staged photos will fall back to original.',
  REPLICATE_STAGING_MODEL:  'Virtual staging (Feature 5, Pro) — defaults to adirik/interior-design.',
  OPENAI_API_KEY:           'Auto room detection (Feature 6, Pro) — falls back to "other".'
};

const scope = process.argv[2] || 'local';
if (!scopes[scope]) {
  console.error(`Unknown env scope "${scope}". Use one of: ${Object.keys(scopes).join(', ')}`);
  process.exit(1);
}

const missing = scopes[scope].filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing ${scope} env vars:\n${missing.map((key) => `- ${key}`).join('\n')}`);
  process.exit(1);
}

const missingOptional = Object.entries(optional).filter(([key]) => !process.env[key]);
if (missingOptional.length) {
  console.warn(`\nOptional env vars not set (feature will gracefully degrade):`);
  for (const [key, note] of missingOptional) console.warn(`  - ${key}: ${note}`);
}

console.log(`\nAll required ${scope} env vars are present.`);
