# Changelog

## 2026-05-09 — Feature expansion (real-estate workflow)

Adds 7 features behind the existing plan-gating system. All gates flow through `lib/plans.ts` (`features.<flag>`); no `plan === 'pro'` checks anywhere.

### New features

1. **Custom watermark logo** (Business + Pro)
   - Upload PNG/WebP/SVG to Brand Kit (max 2 MB, private `brand-assets` bucket).
   - Per-kit position (4 corners), opacity (0.30–1.00), and scale (small/medium/large).
   - Worker downloads logo once per job and composites at the chosen corner with the chosen opacity.
   - Replaces the text watermark when the user opts in.

2. **Cover photo selection** (Business + Pro)
   - Per-tile star icon in the upload UI; one cover per job (DB-enforced via partial unique index).
   - Worker prefixes every output for the cover photo with `00-cover-` so MLS / portals sort it first.

3. **Per-listing folder naming** (Business + Pro)
   - Optional "Listing or project label" field on the upload form.
   - Worker wraps every output (and `summary.txt`) in a `<label>/` parent directory inside the ZIP.

4. **Photo enhancement** (Pro)
   - Pipeline: `.normalize().modulate({brightness:1.04}).sharpen({sigma:0.8})`.
   - Applied after `.rotate()` and before resize. Skipped for the `originals/` and collage outputs.

5. **Virtual staging** (Pro)
   - Replicate-backed (default model `adirik/interior-design`, swap with `REPLICATE_STAGING_MODEL`).
   - Each staged photo costs 5 credits (1 base + 4 surcharge for the API call).
   - Per-photo "stage as living-room/bedroom/dining-room/office/kitchen" dropdown.
   - Failure isolation: if Replicate fails for one photo, the original is used, the extra 4 credits are refunded via `adjust_usage`, and a note appears in `summary.txt`. Other staging calls in the same job continue.

6. **Room labels** (manual = Business+, auto-detect = Pro)
   - Manual: per-photo dropdown (10 standard rooms).
   - Auto: OpenAI `gpt-4o-mini` Vision call (~$0.001/photo) on Pro.
   - Worker uses the room as the filename prefix (`kitchen-1-listing.jpg`, `kitchen-2-listing.jpg`, …).
   - Cover photo prefix (`00-cover-`) takes precedence over the room prefix.

7. **Email the ZIP**
   - Free + Starter: requester only.
   - Business + Pro: requester + up to 5 additional recipients.
   - Sent via Resend after the job completes; signed download URL valid 7 days.
   - Best-effort: `Promise.allSettled` so one bad recipient never blocks the others; failures stored in `conversion_jobs.notify_errors`.

### Schema migrations

All new SQL is in `supabase/schema.sql` and is safe to re-run (`IF NOT EXISTS` everywhere). Apply once in Supabase SQL Editor.

- `conversion_jobs`: `listing_label`, `options jsonb`, `notify_emails text[]`, `notify_errors text[]`, `notify_sent_at`, `watermark_logo_path`, `watermark_logo_position`, `watermark_logo_opacity`, `watermark_logo_scale`.
- `conversion_job_files`: `is_cover`, `is_staged`, `staged_room_type`, `room_label`, `room_label_source` + partial unique index `conversion_job_files_one_cover_per_job`.
- `brand_kits`: `logo_position`, `logo_opacity`, `logo_scale` + check constraints.
- New private storage bucket `brand-assets` (2 MB limit, PNG/WebP/SVG).

### New env vars (all optional — features degrade gracefully if missing)

- `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
- `REPLICATE_API_TOKEN`, `REPLICATE_STAGING_MODEL` (defaults to `adirik/interior-design`)
- `OPENAI_API_KEY`

### Cost notes (per Pro photo, May 2026)

- Virtual staging via Replicate: ~$0.04–$0.10 → covered by the 4-credit surcharge.
- Auto room detection via gpt-4o-mini Vision: ~$0.001 → absorbed into base credit.

### Tests

- `tests/cover-photo.test.ts` — 00-cover prefix and sort order.
- `tests/listing-folder.test.ts` — folder-prefix derivation.
- `tests/enhance-pipeline.test.ts` — Sharp pipeline produces different output when enabled.
- `tests/notify-emails.test.ts` — plan-based recipient limits, dedup, validation.
- `tests/plans.test.ts` — feature flags per tier.
- TODO: virtual staging + auto-room detection tests punted (deterministic mocking would just duplicate the flag checks already covered by route-level integration; revisit once a staging-API mock is needed).

### Backwards compatibility

- `transformImage(buf, spec)` and `transformImage(buf, spec, watermark)` still work — the new `options` arg is optional and defaults to no enhancement.
- Existing watermark options (`{type:'logo'}`, `{type:'text'}`, `undefined`) all behave exactly as before.
- Free users see no UI changes apart from the new "Email when ready" disclosure.
