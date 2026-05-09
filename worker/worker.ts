import { config } from 'dotenv';
config({ path: '.env.local' });

import { Job, UnrecoverableError, Worker } from 'bullmq';
import IORedis from 'ioredis';
import _archiverImport from 'archiver';
// tsx/esbuild ESM interop may or may not unwrap the .default — handle both
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const archiver: typeof _archiverImport = ((_archiverImport as any).default ?? _archiverImport) as typeof _archiverImport;
import { PassThrough } from 'stream';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { getPreset } from '@/lib/presets';
import { ConvertJobPayload } from '@/lib/queue';
import {
  currentMonthKey,
  LOGO_POSITIONS,
  LOGO_SCALES,
  ROOM_LABELS,
  STAGEABLE_ROOMS,
  VIRTUAL_STAGING_EXTRA_CREDITS,
  type LogoPosition,
  type LogoScale,
  type RoomLabel,
  type StageableRoom,
} from '@/lib/plans';
import sharp from 'sharp';
import {
  applyLogoBadge,
  cornerCoords,
  createSideBySide,
  customLogoBadge,
  extForFormat,
  transformImage,
  validateImageBuffer,
  WatermarkOptions,
} from './image';
import { virtualStageImage } from './staging';
import { detectRoom } from './room-detect';
import { sendEmail } from '@/lib/email';
import { zipReadyHtml, zipReadySubject, zipReadyText } from '@/lib/email-templates';

function slug(input: string) {
  return input.replace(/\.[^.]+$/, '').replace(/[^a-z0-9-_]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'image';
}
function safeOriginalName(input: string, fallbackExt = 'jpg') {
  const ext = input.includes('.') ? input.split('.').pop()?.replace(/[^a-z0-9]+/gi, '').toLowerCase() : fallbackExt;
  return `${slug(input)}.${ext || fallbackExt}`;
}

async function streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = [];
  return new Promise((resolve, reject) => {
    stream.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
    stream.on('error', reject);
    stream.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

async function zipFromEntries(entries: { path: string; buffer: Buffer }[]) {
  const archive = archiver('zip', { zlib: { level: 8 } });
  const pass = new PassThrough();
  archive.pipe(pass);
  for (const entry of entries) archive.append(entry.buffer, { name: entry.path.replace(/^\/+/, '') });
  await archive.finalize();
  return streamToBuffer(pass);
}

/** Narrows job.options (jsonb, can be anything) to the worker's flag shape. */
type JobOptions = {
  enhance?: boolean;
  auto_room_detect?: boolean;
  use_logo_watermark?: boolean;
};
function readOptions(raw: unknown): JobOptions {
  if (!raw || typeof raw !== 'object') return {};
  const o = raw as Record<string, unknown>;
  return {
    enhance:            o.enhance === true,
    auto_room_detect:   o.auto_room_detect === true,
    use_logo_watermark: o.use_logo_watermark === true,
  };
}

function isLogoPosition(v: unknown): v is LogoPosition {
  return typeof v === 'string' && (LOGO_POSITIONS as readonly string[]).includes(v);
}
function isLogoScale(v: unknown): v is LogoScale {
  return typeof v === 'string' && (LOGO_SCALES as readonly string[]).includes(v);
}
function isRoomLabel(v: unknown): v is RoomLabel {
  return typeof v === 'string' && (ROOM_LABELS as readonly string[]).includes(v);
}
function isStageableRoom(v: unknown): v is StageableRoom {
  return typeof v === 'string' && (STAGEABLE_ROOMS as readonly string[]).includes(v);
}

/**
 * After all standard outputs use a `room_label` (when present), filenames
 * include that label as a prefix and a 1-based counter scoped to the
 * (label, file_role) pair. e.g. `kitchen-1-listing.jpg`, `kitchen-2-listing.jpg`.
 *
 * Files without a label keep the legacy slug-based naming.
 *
 * The cover photo always wins: its base prefix is `00-cover` regardless of
 * room label (so MLS still sorts it first). Room label is appended.
 */
function buildBaseName(args: {
  filenamePrefix: string;
  originalFilename: string;
  isCover: boolean;
  roomLabel: RoomLabel | null;
  roomCounter: number;
}): string {
  const { filenamePrefix, originalFilename, isCover, roomLabel, roomCounter } = args;
  const sluggedOriginal = slug(originalFilename);
  const labelPart       = roomLabel ? `${roomLabel}-${roomCounter}` : sluggedOriginal;
  const prefix          = isCover ? '00-cover' : filenamePrefix || 'convert';
  return `${prefix}-${labelPart}`;
}

async function processJob(bullJob: Job<ConvertJobPayload, void, string>) {
  const jobId = bullJob.data.jobId;
  const supabase = createSupabaseAdmin();
  await supabase
    .from('conversion_jobs')
    .update({ status: 'processing', started_at: new Date().toISOString(), retry_count: bullJob.attemptsMade })
    .eq('id', jobId);
  const { data: job, error: jobError } = await supabase.from('conversion_jobs').select('*').eq('id', jobId).single();
  if (jobError || !job) throw new Error(jobError?.message || 'Job not found');
  if (job.status === 'completed') {
    console.log('[worker] skipping already completed job', { jobId, bullJobId: bullJob.id });
    return;
  }
  const preset = getPreset(job.preset);
  if (!preset) throw new Error('Invalid preset');
  const { data: files, error: filesError } = await supabase
    .from('conversion_job_files')
    .select('*')
    .eq('job_id', jobId)
    .order('created_at', { ascending: true });
  if (filesError || !files?.length) throw new Error(filesError?.message || 'No files');

  const opts = readOptions(job.options);
  const summaryNotes: string[] = []; // appended to summary.txt

  // ── Build watermark options ───────────────────────────────────────────────
  // Priority:
  //   1. Custom user logo (Business+ + opted in + has logo snapshot)
  //   2. Free-tier Convert logo (when watermark_text === 'Converted with Convert')
  //   3. Custom text watermark (any other non-empty watermark_text)
  //   4. None
  let wmOptions: WatermarkOptions = undefined;
  if (
    opts.use_logo_watermark &&
    job.watermark_logo_path &&
    isLogoPosition(job.watermark_logo_position) &&
    isLogoScale(job.watermark_logo_scale) &&
    typeof job.watermark_logo_opacity === 'number'
  ) {
    const { data: logoBlob, error: logoErr } = await supabase.storage
      .from('brand-assets')
      .download(job.watermark_logo_path);
    if (logoErr || !logoBlob) {
      console.warn('[worker] logo download failed; falling back to text/none', { jobId, error: logoErr?.message });
      summaryNotes.push(`note: brand logo could not be loaded (${logoErr?.message ?? 'unknown'}) — text/no watermark used instead`);
    } else {
      wmOptions = {
        type: 'logo-custom',
        buffer: Buffer.from(await logoBlob.arrayBuffer()),
        position: job.watermark_logo_position,
        opacity: job.watermark_logo_opacity,
        scale: job.watermark_logo_scale,
      };
    }
  }
  if (!wmOptions) {
    wmOptions = job.watermark_text === 'Converted with Convert'
      ? { type: 'logo' }
      : (job.watermark_text ? { type: 'text', text: job.watermark_text } : undefined);
  }

  // ── Pre-flight: download + validate every source ──────────────────────────
  type FileRow = typeof files[number];
  type Loaded  = { file: FileRow; buffer: Buffer; effectiveBuffer: Buffer; stagedFailed?: boolean };
  const downloaded: Loaded[] = [];
  for (const file of files) {
    const { data, error } = await supabase.storage.from('source-images').download(file.source_path);
    if (error || !data) throw new Error(`Download failed for "${file.original_filename}": ${error?.message || 'unknown error'}`);
    const buffer = Buffer.from(await data.arrayBuffer());
    try { await validateImageBuffer(buffer, file.original_filename); }
    catch (validationErr) {
      const msg = validationErr instanceof Error ? validationErr.message : String(validationErr);
      throw new UnrecoverableError(msg);
    }
    downloaded.push({ file, buffer, effectiveBuffer: buffer });
  }

  // ── Virtual staging (Pro) — replace effectiveBuffer for staged files ─────
  // Run in parallel; if any fails we fall back to original AND refund credits.
  const stagingTargets = downloaded.filter(d =>
    d.file.is_staged && d.file.file_role !== 'before' && isStageableRoom(d.file.staged_room_type),
  );
  if (stagingTargets.length) {
    await Promise.all(stagingTargets.map(async (target) => {
      const room = target.file.staged_room_type as StageableRoom;
      try {
        const stagedBuffer = await virtualStageImage(target.buffer, room);
        await validateImageBuffer(stagedBuffer, `staged-${target.file.original_filename}`);
        target.effectiveBuffer = stagedBuffer;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error('[worker] staging failed', { jobId, file: target.file.original_filename, error: msg });
        target.stagedFailed = true;
        summaryNotes.push(
          `photo ${target.file.original_filename}: staging failed (${msg}); original used; you have not been charged extra credits`,
        );
        // Refund the extra 4 credits for this file. refund_usage is keyed
        // per-job, so for multiple staging failures we accumulate refunds
        // by issuing additional `adjust_usage` rows. We use adjust_usage
        // here (negative amount) to bypass the per-job idempotency on
        // refund_usage, which is reserved for whole-job refunds.
        const month = currentMonthKey(new Date(job.created_at));
        const { error: adjErr } = await supabase.rpc('adjust_usage', {
          p_user_id: job.user_id,
          p_month: month,
          p_amount: -VIRTUAL_STAGING_EXTRA_CREDITS,
          p_reason: `staging_failed:${target.file.id}`,
        });
        if (adjErr) console.error('[worker] staging refund failed', { jobId, error: adjErr.message });
      }
    }));
  }

  // ── Auto room detection (Pro) — fill missing labels in parallel ───────────
  // We DON'T persist 'other' results: if OPENAI_API_KEY is missing or the
  // model can't classify the photo, detectRoom() returns 'other' for every
  // file. Stamping that on every filename ("other-1-listing.jpg",
  // "other-2-listing.jpg"…) would be worse than just using the legacy
  // slug-based naming, so we skip it.
  if (opts.auto_room_detect) {
    const targets = downloaded.filter(d => !d.file.room_label && d.file.file_role !== 'before');
    if (targets.length) {
      const detected = await Promise.all(targets.map(async (t) => ({
        t,
        label: await detectRoom(t.effectiveBuffer),
      })));
      const useful = detected.filter(({ label }) => label !== 'other');
      for (const { t, label } of useful) {
        t.file.room_label = label;
        t.file.room_label_source = 'auto';
      }
      const updates = useful.map(({ t, label }) =>
        supabase.from('conversion_job_files')
          .update({ room_label: label, room_label_source: 'auto' })
          .eq('id', t.file.id),
      );
      const results = await Promise.allSettled(updates);
      for (const r of results) if (r.status === 'rejected') console.error('[worker] room_label persist failed', { jobId, reason: r.reason });
      const skipped = detected.length - useful.length;
      if (skipped > 0) summaryNotes.push(`auto room detection: ${skipped} photo(s) couldn't be classified — fell back to default filenames`);
    }
  }

  // Split files by role: 'before' files are only used for collages.
  const byRole = {
    before: downloaded.filter(d => d.file.file_role === 'before'),
    after:  downloaded.filter(d => d.file.file_role === 'after'),
    main:   downloaded.filter(d => !d.file.file_role || d.file.file_role === 'main'),
  };
  const toProcess = [...byRole.main, ...byRole.after];

  // ── Filename planning ─────────────────────────────────────────────────────
  // For files that have a room label, count files-per-label so we can
  // assign deterministic 1-based counters (kitchen-1, kitchen-2, etc.).
  const labelCounters = new Map<string, number>();
  function nextCounterFor(label: RoomLabel): number {
    const n = (labelCounters.get(label) ?? 0) + 1;
    labelCounters.set(label, n);
    return n;
  }
  // Sort: cover first, then by created_at order (already sorted from the SQL query).
  toProcess.sort((a, b) => Number(b.file.is_cover) - Number(a.file.is_cover));

  // ── Generate outputs ──────────────────────────────────────────────────────
  const entries: { path: string; buffer: Buffer }[] = [];
  let outputCount = 0;

  // Per-job folder prefix (Business+ feature). Empty string = legacy layout.
  const folderPrefix = job.listing_label ? `${job.listing_label}/` : '';

  for (const { file, effectiveBuffer } of toProcess) {
    const roomLabel = isRoomLabel(file.room_label) ? file.room_label : null;
    const roomCounter = roomLabel ? nextCounterFor(roomLabel) : 0;
    const base = buildBaseName({
      filenamePrefix:   job.filename_prefix || 'convert',
      originalFilename: file.original_filename,
      isCover:          file.is_cover === true,
      roomLabel,
      roomCounter,
    });

    // Store the original (un-staged) regardless of role; these are FYI files
    // for the user. Cover photo gets a `00-cover-` prefix here too.
    const originalLabel = file.is_cover ? '00-cover-' : '';
    entries.push({
      path: `${folderPrefix}originals/${originalLabel}${safeOriginalName(file.original_filename)}`,
      buffer: effectiveBuffer,
    });

    for (const spec of preset.outputs) {
      let out: Buffer;
      try {
        out = await transformImage(effectiveBuffer, spec, wmOptions, { enhance: opts.enhance });
      } catch (transformErr) {
        const msg = transformErr instanceof Error ? transformErr.message : String(transformErr);
        throw new UnrecoverableError(`Failed to generate "${spec.suffix}" output for "${file.original_filename}": ${msg}`);
      }
      const ext = extForFormat(spec.format);
      entries.push({ path: `${folderPrefix}${spec.folder}/${base}-${spec.suffix}.${ext}`, buffer: out });
      outputCount++;
    }
  }

  // Store before-image originals — never enhanced, never staged.
  for (const { file, buffer } of byRole.before) {
    entries.push({
      path: `${folderPrefix}originals/before-${safeOriginalName(file.original_filename)}`,
      buffer,
    });
  }

  // ── Before/After collages — same-as-before logic ──────────────────────────
  if (preset.supportsPairing) {
    async function brandCollage(raw: Buffer): Promise<Buffer> {
      // Free plan: stamp the Con-vrt brand badge in the bottom-right.
      if (wmOptions?.type === 'logo') return applyLogoBadge(raw);
      // Paid Business+/Pro user with a custom logo: composite their logo at
      // the chosen position. We fall through to a no-op for `text` because
      // createSideBySide already rendered the text caption inside the collage.
      if (wmOptions?.type === 'logo-custom') {
        try {
          const meta    = await sharp(raw).metadata();
          const actualW = meta.width  ?? 1080;
          const actualH = meta.height ?? 1080;
          const badge   = await customLogoBadge(wmOptions.buffer, actualW, wmOptions.opacity, wmOptions.scale);
          const bMeta   = await sharp(badge).metadata();
          const bw  = bMeta.width  ?? 100;
          const bh  = bMeta.height ?? 100;
          const pad = Math.max(12, Math.floor(actualW * 0.025));
          const { left, top } = cornerCoords(wmOptions.position, actualW, actualH, bw, bh, pad);
          return await sharp(raw).composite([{ input: badge, left, top }]).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
        } catch (err) {
          // Logo failure on a collage shouldn't fail the job — emit unbranded.
          const msg = err instanceof Error ? err.message : String(err);
          console.warn('[worker] brand-collage custom logo failed', { jobId, error: msg });
          summaryNotes.push(`note: brand logo could not be applied to a collage (${msg})`);
          return raw;
        }
      }
      return raw;
    }

    const pairCount = Math.min(byRole.before.length, byRole.after.length);
    for (let i = 0; i < pairCount; i++) {
      const raw = await createSideBySide(
        byRole.before[i].buffer,
        byRole.after[i].effectiveBuffer,
        job.business_name || 'Before / After',
        wmOptions?.type === 'text' ? wmOptions.text : undefined,
      );
      entries.push({
        path: `${folderPrefix}00-before-after-collages/${job.filename_prefix || 'convert'}-pair-${i + 1}.jpg`,
        buffer: await brandCollage(raw),
      });
      outputCount++;
    }
    if (byRole.before.length === 0 && byRole.main.length >= 2) {
      for (let i = 0; i + 1 < byRole.main.length; i += 2) {
        const raw = await createSideBySide(
          byRole.main[i].effectiveBuffer,
          byRole.main[i + 1].effectiveBuffer,
          job.business_name || 'Before / After',
          wmOptions?.type === 'text' ? wmOptions.text : undefined,
        );
        entries.push({
          path: `${folderPrefix}00-before-after-collages/${job.filename_prefix || 'convert'}-pair-${Math.floor(i / 2) + 1}.jpg`,
          buffer: await brandCollage(raw),
        });
        outputCount++;
      }
    }
  }

  // ── summary.txt ───────────────────────────────────────────────────────────
  const summaryLines: string[] = [];
  if (job.listing_label) summaryLines.push(`Listing: ${job.listing_label}`);
  summaryLines.push(
    `Converted by Convert`,
    `Preset: ${preset.name}`,
    `Job ID: ${jobId}`,
    `Source images: ${files.length}`,
    `Generated files: ${outputCount}`,
    `Generated: ${new Date().toISOString()}`,
  );
  if (opts.enhance) summaryLines.push('Photo enhancement: ON');
  if (opts.auto_room_detect) summaryLines.push('Auto room detection: ON');
  if (summaryNotes.length) {
    summaryLines.push('', 'Notes:');
    for (const n of summaryNotes) summaryLines.push(`  - ${n}`);
  }
  entries.push({ path: `${folderPrefix}summary.txt`, buffer: Buffer.from(summaryLines.join('\n') + '\n') });

  const zipBuffer = await zipFromEntries(entries);
  const zipPath = `${job.user_id}/${jobId}/convert-${jobId}.zip`;
  const { error: uploadError } = await supabase.storage
    .from('output-zips')
    .upload(zipPath, zipBuffer, { contentType: 'application/zip', upsert: true });
  if (uploadError) throw new Error(uploadError.message);

  await supabase.from('conversion_jobs').update({
    status: 'completed',
    completed_at: new Date().toISOString(),
    output_file_count: outputCount,
    zip_path: zipPath,
    error_message: null,
    retry_count: bullJob.attemptsMade,
  }).eq('id', jobId);

  // ── Email recipients (Feature 7) ──────────────────────────────────────────
  // Best-effort, never blocks job completion.
  const recipients: string[] = Array.isArray(job.notify_emails) ? job.notify_emails : [];
  if (recipients.length) {
    await sendZipEmails({
      jobId,
      recipients,
      presetName: preset.name,
      listingLabel: job.listing_label,
      outputFileCount: outputCount,
      zipPath,
    });
  }
}

/** Sends ZIP-ready emails in parallel. Logs failures, never throws. */
async function sendZipEmails(args: {
  jobId: string;
  recipients: string[];
  presetName: string;
  listingLabel: string | null;
  outputFileCount: number;
  zipPath: string;
}): Promise<void> {
  const supabase = createSupabaseAdmin();
  const expiresIn = 60 * 60 * 24 * 7; // 7 days
  const { data: signed, error: signErr } = await supabase.storage
    .from('output-zips')
    .createSignedUrl(args.zipPath, expiresIn);
  if (signErr || !signed?.signedUrl) {
    console.error('[worker] notify: sign URL failed', { jobId: args.jobId, error: signErr?.message });
    await supabase.from('conversion_jobs')
      .update({ notify_errors: [`sign-url: ${signErr?.message ?? 'unknown'}`] })
      .eq('id', args.jobId);
    return;
  }
  const subject = zipReadySubject({ presetName: args.presetName, listingLabel: args.listingLabel });
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://con-vrt.com').replace(/\/$/, '');
  const jobUrl  = `${siteUrl}/app/jobs`;
  const baseInput = {
    presetName: args.presetName,
    listingLabel: args.listingLabel,
    outputFileCount: args.outputFileCount,
    signedZipUrl: signed.signedUrl,
    jobUrl,
    expiresInDays: 7,
  };

  const results = await Promise.allSettled(args.recipients.map(to => sendEmail({
    to,
    subject,
    html: zipReadyHtml({ ...baseInput, recipientName: to }),
    text: zipReadyText({ ...baseInput, recipientName: to }),
  })));
  const errors: string[] = [];
  results.forEach((r, i) => {
    const to = args.recipients[i];
    if (r.status === 'rejected') errors.push(`${to}: ${String(r.reason)}`);
    else if (!r.value.ok)        errors.push(`${to}: ${r.value.error}`);
  });
  await supabase.from('conversion_jobs').update({
    notify_sent_at: new Date().toISOString(),
    notify_errors: errors.length ? errors : null,
  }).eq('id', args.jobId);
  if (errors.length) console.error('[worker] notify: partial failures', { jobId: args.jobId, errors });
}

async function refundFailedJob(jobId: string, reason: string, retryCount: number) {
  const supabase = createSupabaseAdmin();
  const { data: job, error } = await supabase
    .from('conversion_jobs')
    .select('id,user_id,source_image_count,created_at')
    .eq('id', jobId)
    .single();
  if (error || !job) {
    console.error('[worker] failed job lookup for refund failed', { jobId, error: error?.message });
    return;
  }

  const month = currentMonthKey(new Date(job.created_at));
  await supabase.from('conversion_jobs').update({
    status: 'failed',
    error_message: reason,
    completed_at: new Date().toISOString(),
    retry_count: retryCount,
  }).eq('id', jobId);

  const { error: refundError } = await supabase.rpc('refund_usage', {
    p_user_id: job.user_id,
    p_month: month,
    p_job_id: jobId,
    p_amount: job.source_image_count,
    p_reason: reason || 'worker_failed',
  });
  if (refundError) console.error('[worker] usage refund failed', { jobId, error: refundError.message });
}

const connection = new IORedis(process.env.REDIS_URL!, { maxRetriesPerRequest: null, enableReadyCheck: false });

const worker = new Worker<ConvertJobPayload, void, string>('convert-image-jobs', async (job) => {
  await processJob(job);
}, {
  connection,
  concurrency: Number(process.env.WORKER_CONCURRENCY || 2),
  lockDuration: Number(process.env.WORKER_LOCK_DURATION_MS || 10 * 60 * 1000),
  stalledInterval: 60_000,
  maxStalledCount: 2,
  drainDelay: 10,
});

worker.on('completed', (job) => {
  const duration = job.finishedOn && job.processedOn ? job.finishedOn - job.processedOn : undefined;
  console.log('[worker] completed', { jobId: job.data.jobId, bullJobId: job.id, durationMs: duration });
});
worker.on('failed', async (job, err) => {
  console.error('[worker] failed attempt', { jobId: job?.data.jobId, bullJobId: job?.id, attemptsMade: job?.attemptsMade, attempts: job?.opts.attempts, error: err.message });
  const jobId = job?.data.jobId;
  const attempts = Number(job?.opts.attempts || 1);
  const attemptsMade = Number(job?.attemptsMade || 0);
  if (jobId && attemptsMade >= attempts) {
    await refundFailedJob(jobId, err.message || 'worker_failed', attemptsMade);
    console.error('[worker] final failure refunded', { jobId, bullJobId: job?.id });
  } else if (jobId) {
    await createSupabaseAdmin().from('conversion_jobs').update({ retry_count: attemptsMade, error_message: err.message }).eq('id', jobId);
  }
});

console.log('Convert worker listening for jobs...');
