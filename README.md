# Convert — Paid Queued MVP

Convert is a paid, usage-gated image workflow app for business image packs.

It includes:

- Next.js app deployable on Netlify
- Supabase Auth
- Supabase Postgres schema
- Supabase private Storage buckets
- Stripe Checkout subscriptions
- Stripe Customer Portal
- Stripe webhook provisioning
- BullMQ + Redis queue
- Separate worker process for image conversion
- Sharp image processing
- Archiver ZIP generation
- Three presets: Real Estate, Contractors, Beauty
- Usage gating by monthly source-image credits
- Request-a-preset funnel

## Architecture

```txt
User browser
  -> Netlify / Next.js app
  -> Supabase Auth validates user
  -> /api/jobs/create checks monthly usage
  -> uploads source files to Supabase Storage
  -> creates conversion_jobs + conversion_job_files rows
  -> enqueues BullMQ job in Redis
  -> Worker pulls job from Redis
  -> Worker downloads source images from Supabase Storage
  -> Sharp creates preset outputs
  -> Archiver creates ZIP
  -> Worker uploads ZIP to Supabase Storage
  -> App shows signed download URL
```

## Why the worker exists

Netlify Functions are good for API calls and Stripe webhooks, but image processing can be slow and memory-heavy. The queued worker keeps the web app fast and gives you retry behavior. Deploy the web app to Netlify and the worker to Railway, Render, Fly.io, or another always-on Node host.

## Local setup

```bash
npm install
cp .env.example .env.local
```

Fill in the env vars.

Run the web app:

```bash
npm run dev
```

Run the worker in a second terminal:

```bash
npm run worker
```

## Supabase setup

1. Create a Supabase project.
2. Go to SQL Editor.
3. Paste and run `supabase/schema.sql`.
4. Confirm the private Storage buckets exist:
   - `source-images`
   - `output-zips`
5. Go to Authentication > URL Configuration.
6. Add your local and production URLs:
   - `http://localhost:3000`
   - `https://YOUR-NETLIFY-SITE.netlify.app`
7. Copy these into `.env.local` and Netlify env vars:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`

Important: never expose `SUPABASE_SERVICE_ROLE_KEY` in client-side code. This project only imports it in server routes and the worker.

## Stripe setup

1. Create three Products or one Product with three recurring Prices:
   - Starter: `$9/month`
   - Business: `$29/month`
   - Pro: `$79/month`
2. Copy the recurring price IDs into env vars:
   - `STRIPE_PRICE_STARTER`
   - `STRIPE_PRICE_BUSINESS`
   - `STRIPE_PRICE_PRO`
3. Copy your secret key into:
   - `STRIPE_SECRET_KEY`
4. Add webhook endpoint:

```txt
https://YOUR-NETLIFY-SITE.netlify.app/api/stripe/webhook
```

5. Subscribe to these events:

```txt
checkout.session.completed
customer.subscription.created
customer.subscription.updated
customer.subscription.deleted
```

6. Copy the webhook signing secret into:

```txt
STRIPE_WEBHOOK_SECRET
```

For local testing, use Stripe CLI:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

## Redis / Queue setup

Use Upstash Redis for the fastest setup.

1. Create an Upstash Redis database.
2. Copy the Redis URL into:

```txt
REDIS_URL=rediss://...
```

3. Use the same `REDIS_URL` in Netlify and in your worker host.

## Netlify setup

1. Push this repo to GitHub.
2. Import the repo into Netlify.
3. Build command:

```bash
npm run build
```

4. Publish directory:

```txt
.next
```

5. Add all env vars from `.env.example`.
6. Deploy.

## Worker deployment

Deploy the same repo to Railway/Render/Fly and use this start command:

```bash
npm run worker
```

Set the same env vars on the worker host:

```txt
NEXT_PUBLIC_SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY
REDIS_URL
```

The worker does not need Stripe env vars unless you add payment logic there later.

## Usage model

Usage is charged by source image.

```txt
User uploads 30 images.
Each image creates 7 output files.
Monthly usage charged: 30 images, not 210 files.
```

The database RPC `reserve_image_usage` atomically checks and reserves credits before files are uploaded and queued. If the upload or worker fails, `refund_image_usage` is called.

## MVP limits

Current app limits:

- 100 images per job
- 15 MB per source image
- Private source images and private output ZIPs
- ZIP signed URLs last 15 minutes

You can increase limits later, but start small.

## Known next upgrades

- Add HEIC conversion verification on your deployment environment. Sharp support can vary depending on libvips build support.
- Add brand kit page and logo image watermarking.
- Add before/after collage generation for contractors/beauty.
- Add email notifications with Resend when jobs complete.
- Add admin dashboard for preset requests.
- Add Cloudflare R2 if Supabase Storage costs grow.
- Add cleanup job to delete old source images after 7–30 days.

## First paid launch offer

Use the web app as the self-serve product and sell custom presets as service revenue:

```txt
$99 founding setup + $29/month
Includes 1,500 images/month, all presets, watermarking, and one custom preset request.
```
