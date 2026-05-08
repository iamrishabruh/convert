# Convert — Vercel Production MVP

A paid, queued image-conversion SaaS scaffold for business-specific image packs.

## Stack

- Vercel: Next.js app + API routes
- Supabase: Auth, Postgres, Storage
- Stripe: Checkout, Billing Portal, Webhooks
- Upstash Redis: BullMQ queue backend
- Render/Railway/Fly: always-on worker
- Sharp: image transforms
- Archiver: ZIP generation

## Core Flow

1. User signs up with Supabase Auth.
2. User selects a preset and uploads images.
3. `/api/jobs/create` verifies the bearer token, checks plan limits, uploads source files to Supabase Storage, reserves monthly credits, creates a conversion job, and pushes the job to Redis.
4. Worker consumes the job from BullMQ, processes images with Sharp, creates an organized ZIP, uploads it to Supabase Storage, and marks the job completed.
5. User polls `/api/jobs/[id]` and downloads a signed ZIP URL.
6. Stripe Checkout upgrades users; Stripe webhook updates plan and monthly image limits.

## Local Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

In another terminal:

```bash
npm run worker
```

## Supabase Setup

1. Create a Supabase project.
2. Go to SQL Editor.
3. Paste and run `supabase/schema.sql`.
4. Copy your Project URL, publishable key, and secret key into `.env.local`.

Supabase's newer key UI may show:

- Publishable key -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Secret key -> `SUPABASE_SERVICE_ROLE_KEY`

## Stripe Setup

Create products/prices:

- Convert Starter — $9/month
- Convert Business — $29/month
- Convert Pro — $79/month

Copy the Price IDs into:

```bash
STRIPE_PRICE_STARTER=
STRIPE_PRICE_BUSINESS=
STRIPE_PRICE_PRO=
```

Create a webhook endpoint:

```txt
https://YOUR_DOMAIN/api/stripe/webhook
```

Subscribe to:

- checkout.session.completed
- customer.subscription.created
- customer.subscription.updated
- customer.subscription.deleted
- invoice.payment_failed

Copy the signing secret into:

```bash
STRIPE_WEBHOOK_SECRET=
```

## Redis Setup

Create an Upstash Redis database and copy the Redis URL:

```bash
REDIS_URL=rediss://default:...
```

Use the same URL in Vercel and in your worker host.

## Vercel Setup

Add all `.env.example` variables to Vercel Project Settings -> Environment Variables.

Deploy from GitHub.

## Worker Setup

Deploy the same repo to Render/Railway/Fly as a background worker.

Start command:

```bash
npm run worker
```

Worker env vars:

```bash
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
REDIS_URL=
WORKER_CONCURRENCY=2
```

## Limits

- Free: 20 images/month, 10 images/job
- Starter: 250 images/month, 50 images/job
- Business: 1500 images/month, 100 images/job
- Pro: 7500 images/month, 250 images/job

One uploaded source image = one credit, regardless of how many output files are generated.

## Production Notes

- Keep `SUPABASE_SERVICE_ROLE_KEY` off the frontend.
- Stripe webhook route uses raw body via `req.text()`.
- Jobs reserve usage when queued. For a stronger production version, add automatic refunds on failed jobs.
- For higher volume, move source/output storage to Cloudflare R2 or S3 and add virus scanning/content moderation.
