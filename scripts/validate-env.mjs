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

console.log(`All required ${scope} env vars are present.`);
