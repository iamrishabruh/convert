# Convert — business image workflow SaaS

See the [engineering review and verification record](docs/engineering-case-study.md) for executed checks, source references, and limitations.

## Reviewer quick start

**Engineering focus:** asynchronous SaaS architecture, tenant-scoped storage, usage reservation and idempotent billing. Review the architecture and end-to-end flow below, then run the documented typecheck and tests. Full integration requires configured external services; no live throughput or revenue benchmark is claimed here.

```mermaid
flowchart LR
  UI[Next.js] --> API[Authenticated API]
  API --> DB[(Supabase)]
  API --> Q[BullMQ / Redis]
  Q --> W[Image worker]
  W --> S[Private storage]
  Stripe --> API
```

Convert is a paid, queued image workflow app for businesses. It is not a generic image converter: users choose a business preset, upload source photos once, and receive an organized ZIP of platform-ready folders for websites, social media, Google Business, email, listings, watermarked files, before/after collages, and other preset-specific outputs.

Current presets:

1. Real Estate Listing Pack
2. Contractor / Before-After Proof Pack
3. Beauty Content Pack

## Architecture

- Vercel hosts the Next.js app and API routes.
- Supabase handles Auth, Postgres, private Storage, and RLS-protected user data.
- Stripe handles subscriptions, Checkout, Billing Portal, and signed webhooks.
- Upstash Redis powers BullMQ.
- A separate Render/Railway/Fly worker consumes queued jobs.
- Sharp transforms images.
- Archiver creates ZIP downloads.

## End-to-end user flow

1. A user signs up or logs in with Supabase Auth.
2. The Supabase trigger creates a `profiles` row with `plan = free` and `monthly_image_limit = 20`.
3. The user goes to `/app/upload`, chooses a preset, and uploads JPG/PNG/WebP source images.
4. The browser sends the images and upload fields to `/api/jobs/create` with a Supabase bearer token.
5. `/api/jobs/create` verifies the token, loads the profile, enforces plan limits/features, uploads source images to private Supabase Storage, creates job/file rows, reserves credits through `reserve_usage`, and queues a BullMQ job with plan priority.
6. The worker marks the job `processing`, downloads sources, runs Sharp preset transforms, creates optional before/after collages, writes `summary.txt`, zips the output, uploads the ZIP to private Storage, and marks the job `completed`.
7. The frontend polls `/api/jobs/[id]`.
8. `/api/jobs/[id]` verifies job ownership and returns a consistent job shape plus a one-hour signed ZIP URL when completed.
9. Stripe Checkout upgrades users. Stripe webhooks update `profiles.plan`, `monthly_image_limit`, customer/subscription IDs, and `subscription_status`.

## Plans, limits, and features

Plan definitions live in `lib/plans.ts` and are enforced in API routes via `features.<flag>`.

| Plan | Monthly credits | Max images/job | Headline features |
| --- | ---: | ---: | --- |
| Free | 20 | 10 | Con-vrt watermark required |
| Starter | 250 | 50 | Custom text watermark, Con-vrt watermark removed |
| Business | 1,500 | 100 | Saved brand kit + **custom logo watermark**, custom filename prefix, **per-listing folder**, **cover photo selection**, **manual room labels**, **email ZIP to up to 5 extra recipients** |
| Pro | 7,500 | 250 | All Business features + highest queue priority + **photo enhancement** (auto brightness/contrast/sharpen) + **virtual staging** (5 credits/photo) + **auto room detection** |

One uploaded source image = one credit. Generated output files do not consume additional credits. Virtually-staged photos cost 5 credits each (1 base + 4 surcharge for the staging API call).

### Feature-expansion (2026-05) — what each new feature does

- **Custom logo watermark** (Business+): upload a PNG/WebP/SVG to your Brand Kit and we stamp it on every watermarked output instead of the text badge. Position, size, and opacity are configurable.
- **Cover photo selection** (Business+): mark one source photo as the listing cover; its outputs all get a `00-cover-` prefix so MLS / portals sort it first.
- **Per-listing folder** (Business+): set a `Listing label` (e.g. `123-main-st`) and the ZIP unzips to `123-main-st/01-listing-ready-jpg/...` so multi-listing workflows stay organised.
- **Photo enhancement** (Pro): auto brightness + contrast normalisation + light sharpen on every output. Skipped for the `originals/` folder so you keep the untouched source.
- **Virtual staging** (Pro): each photo can be flagged as "stage as living-room / bedroom / etc.", which is sent to a Replicate-hosted SDXL interior-staging model (default `adirik/interior-design`, override with `REPLICATE_STAGING_MODEL`). The staged result becomes the source for ALL output transforms. Each staged photo costs 5 credits.
- **Room labels** (Business+ manual / Pro auto): tag each photo with a room (kitchen, bedroom, …) and we use it as the filename prefix (`kitchen-1-listing.jpg`). Pro accounts can leave the dropdowns on "Auto" and we'll detect the room with OpenAI Vision (`gpt-4o-mini`).
- **Email the ZIP** (all plans): when a job completes we email the signed download link (valid 7 days) to the requester. Business+ can add up to 5 extra recipients (assistants, partners, VAs).

Optional env vars unlock the corresponding feature; missing them degrades gracefully (worker logs and falls back, job still completes):
- `RESEND_API_KEY` + `RESEND_FROM_EMAIL` — email delivery
- `REPLICATE_API_TOKEN` (and optional `REPLICATE_STAGING_MODEL`) — virtual staging
- `OPENAI_API_KEY` — auto room detection

## Usage tracking and failed-job refunds

`usage_monthly` is the fast aggregate table shown in billing UI. It is updated through auditable database functions:

- `reserve_usage(user_id, month, job_id, amount, limit)` creates one reservation ledger row per job and increments `usage_monthly`.
- `refund_usage(user_id, month, job_id, amount, reason)` creates one refund ledger row per job and decrements `usage_monthly` without allowing usage to go below zero.
- `adjust_usage(user_id, month, amount, reason)` supports admin manual adjustments.

`usage_ledger` stores reservations, refunds, and adjustments with `user_id`, `job_id`, `month`, `amount`, `type`, `reason`, and `created_at`. Reservations and refunds are idempotent per `job_id`, so duplicate requests or retries do not double-charge or double-refund.

The worker does not refund transient attempts. If BullMQ exhausts all attempts and the job finally fails, the worker marks the job `failed`, stores the error message/retry count, and calls `refund_usage` for the source image count.

## Queue and worker processing

API routes enqueue jobs on `convert-image-jobs`. BullMQ jobs use retry attempts and exponential backoff. Queue priority is plan-based:

1. Pro
2. Business
3. Starter
4. Free

The worker command is:

```bash
npm run worker
```

Worker concurrency is configurable with `WORKER_CONCURRENCY`; lock duration is configurable with `WORKER_LOCK_DURATION_MS`. The worker logs job IDs, BullMQ IDs, failures, and completion duration.

## Stripe behavior

The webhook route verifies the raw body with `STRIPE_WEBHOOK_SECRET` and stores processed event IDs in `stripe_events` for idempotency.

Subscription behavior:

- `active` or `trialing`: plan is mapped from the Stripe price ID.
- Unknown/missing price ID: safely maps to `free` and logs a warning.
- `past_due`, `unpaid`, `canceled`, `incomplete_expired`, deleted, or other non-active states: downgrade to `free`.
- `invoice.payment_failed`: retrieves the subscription when possible and updates the profile status/plan.

## Admin

Set `ADMIN_EMAILS` to a comma-separated allowlist. Admin APIs verify the signed-in Supabase user email against that list.

Admin pages:

- `/admin`
- `/admin/jobs`
- `/admin/preset-requests`

Admins can view recent jobs, inspect errors/retries, view preset requests, and update preset request status to `new`, `reviewing`, `planned`, `completed`, or `rejected`.

## Local setup

```bash
npm install
cp .env.example .env.local
npm run validate:env
npm run dev
```

In another terminal:

```bash
npm run worker
```

Useful checks:

```bash
npm run typecheck
npm test
npm run validate:schema
```

## Supabase setup

1. Create a Supabase project.
2. Go to SQL Editor.
3. Paste and run `supabase/schema.sql`.
4. Create/verify private Storage buckets from the schema:
   - `source-images` private, 15 MB file limit, JPG/PNG/WebP.
   - `output-zips` private, 500 MB file limit, ZIP.
5. Copy the Project URL, publishable key, and service role key into your env.

Supabase's newer key UI may show:

- Publishable key -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Secret/service key -> `SUPABASE_SERVICE_ROLE_KEY`

## Stripe setup

Create recurring monthly prices:

- Convert Starter — `$9/month`
- Convert Business — `$29/month`
- Convert Pro — `$79/month`

Copy price IDs into:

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

- `checkout.session.completed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.payment_failed`

Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.

## Upstash Redis setup

Create an Upstash Redis database and copy the TLS Redis URL:

```bash
REDIS_URL=rediss://default:...
```

Use the same URL in Vercel and the worker host.

## Vercel deployment

Set these Vercel environment variables:

```bash
NEXT_PUBLIC_SITE_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
STRIPE_SECRET_KEY=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRICE_STARTER=
STRIPE_PRICE_BUSINESS=
STRIPE_PRICE_PRO=
REDIS_URL=
ADMIN_EMAILS=
```

Deploy from GitHub. Keep `SUPABASE_SERVICE_ROLE_KEY` server-only; never expose it to browser code.

## Worker deployment

Deploy the same repo to Render, Railway, Fly, or another always-on worker host.

Build/install command:

```bash
npm install
```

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
WORKER_LOCK_DURATION_MS=600000
```

The worker does not need Stripe or browser publishable keys.

## Required env vars by environment

Local `.env.local`:

```bash
NEXT_PUBLIC_SITE_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
STRIPE_SECRET_KEY=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRICE_STARTER=
STRIPE_PRICE_BUSINESS=
STRIPE_PRICE_PRO=
REDIS_URL=
ADMIN_EMAILS=
WORKER_CONCURRENCY=
WORKER_LOCK_DURATION_MS=

# Optional — feature-expansion (2026-05). Missing values degrade gracefully.
RESEND_API_KEY=
RESEND_FROM_EMAIL=
REPLICATE_API_TOKEN=
REPLICATE_STAGING_MODEL=
OPENAI_API_KEY=
```

Vercel:

```bash
NEXT_PUBLIC_SITE_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
STRIPE_SECRET_KEY=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRICE_STARTER=
STRIPE_PRICE_BUSINESS=
STRIPE_PRICE_PRO=
REDIS_URL=
ADMIN_EMAILS=

# Optional
RESEND_API_KEY=
RESEND_FROM_EMAIL=
```

Worker host (needs every optional key for the corresponding feature to work, since the worker is what actually calls the third-party APIs):

```bash
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
REDIS_URL=
WORKER_CONCURRENCY=
WORKER_LOCK_DURATION_MS=
NEXT_PUBLIC_SITE_URL=          # used in the email body's "view this job" link

# Optional — set the ones you want to enable
RESEND_API_KEY=
RESEND_FROM_EMAIL=
REPLICATE_API_TOKEN=
REPLICATE_STAGING_MODEL=
OPENAI_API_KEY=
```

## Security and production notes

- Protected API routes require a Supabase bearer token and never trust `user_id` from request bodies.
- Signed ZIP URLs are created only after job ownership is verified and expire after one hour.
- User-facing tables have RLS policies for own-row access; admin APIs use service role plus `ADMIN_EMAILS`.
- Storage buckets are private.
- Preset requests can be inserted anonymously, but users can only select their own request rows through RLS.
- HEIC/HEIF uploads are disabled until the production Sharp/libvips build is verified.
- ZIP paths are generated from preset definitions and sanitized filenames; user paths are never trusted.
- Source images are currently retained in private Supabase Storage for audit/debugging and possible reprocessing. Define a retention/deletion policy before high-volume production use.
- Add virus scanning/content moderation if uploads come from untrusted public traffic at scale.
- For higher volume or longer retention, consider moving source/output storage to S3/R2 with lifecycle policies.
