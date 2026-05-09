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
import { currentMonthKey } from '@/lib/plans';
import { applyLogoBadge, createSideBySide, extForFormat, transformImage, validateImageBuffer, WatermarkOptions } from './image';

function slug(input: string) { return input.replace(/\.[^.]+$/, '').replace(/[^a-z0-9-_]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'image'; }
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
  const { data: files, error: filesError } = await supabase.from('conversion_job_files').select('*').eq('job_id', jobId).order('created_at', { ascending: true });
  if (filesError || !files?.length) throw new Error(filesError?.message || 'No files');

  const entries: { path: string; buffer: Buffer }[] = [];
  let outputCount = 0;

  // Build watermark options from the job's stored watermark_text:
  //   'Converted with Convert'  → free plan → Convert logo badge on EVERY output
  //   any other non-empty text  → paid plan → text badge on spec.watermark outputs only
  //   empty / null              → paid plan, no watermark
  const wmOptions: WatermarkOptions =
    job.watermark_text === 'Converted with Convert'
      ? { type: 'logo' }
      : (job.watermark_text ? { type: 'text', text: job.watermark_text } : undefined);

  // Pre-flight: download and validate all source images before generating any outputs.
  // Fail immediately (UnrecoverableError) on bad image data — retrying won't help.
  const downloadedFiles: { file: typeof files[0]; buffer: Buffer }[] = [];
  for (const file of files) {
    const { data, error } = await supabase.storage.from('source-images').download(file.source_path);
    if (error || !data) throw new Error(`Download failed for "${file.original_filename}": ${error?.message || 'unknown error'}`);
    const buffer = Buffer.from(await data.arrayBuffer());
    try {
      await validateImageBuffer(buffer, file.original_filename);
    } catch (validationErr) {
      const msg = validationErr instanceof Error ? validationErr.message : String(validationErr);
      throw new UnrecoverableError(msg);
    }
    downloadedFiles.push({ file, buffer });
  }

  // Split files by role: 'before' files are only used for collages, not standard outputs.
  // 'after' and 'main' files both get the full set of standard outputs.
  // (Legacy jobs with no file_role column store 'main' as the default.)
  const byRole = {
    before: downloadedFiles.filter(d => d.file.file_role === 'before'),
    after:  downloadedFiles.filter(d => d.file.file_role === 'after'),
    main:   downloadedFiles.filter(d => !d.file.file_role || d.file.file_role === 'main'),
  };

  // Files that get the full standard output set
  const toProcess = [...byRole.main, ...byRole.after];

  // All images validated — now generate standard outputs for 'main' and 'after' files.
  for (const { file, buffer } of toProcess) {
    const base = `${job.filename_prefix || 'convert'}-${slug(file.original_filename)}`;
    // Store the original regardless of role
    entries.push({ path: `originals/${safeOriginalName(file.original_filename)}`, buffer });
    for (const spec of preset.outputs) {
      let out: Buffer;
      try {
        out = await transformImage(buffer, spec, wmOptions);
      } catch (transformErr) {
        const msg = transformErr instanceof Error ? transformErr.message : String(transformErr);
        throw new UnrecoverableError(`Failed to generate "${spec.suffix}" output for "${file.original_filename}": ${msg}`);
      }
      const ext = extForFormat(spec.format);
      entries.push({ path: `${spec.folder}/${base}-${spec.suffix}.${ext}`, buffer: out });
      outputCount++;
    }
  }

  // Store before-image originals (no standard outputs generated from them)
  for (const { file, buffer } of byRole.before) {
    entries.push({ path: `originals/before-${safeOriginalName(file.original_filename)}`, buffer });
  }

  // Generate before/after collages
  if (preset.supportsPairing) {
    // Helper: apply logo branding to a collage when user is on free plan
    async function brandCollage(raw: Buffer): Promise<Buffer> {
      if (wmOptions?.type === 'logo') return applyLogoBadge(raw);
      return raw;
    }

    // New-style: explicit before/after roles
    const pairCount = Math.min(byRole.before.length, byRole.after.length);
    for (let i = 0; i < pairCount; i++) {
      const raw = await createSideBySide(
        byRole.before[i].buffer,
        byRole.after[i].buffer,
        job.business_name || 'Before / After',
        wmOptions?.type === 'text' ? wmOptions.text : undefined,
      );
      entries.push({ path: `00-before-after-collages/${job.filename_prefix || 'convert'}-pair-${i + 1}.jpg`, buffer: await brandCollage(raw) });
      outputCount++;
    }
    // Legacy: if all files are 'main' with no explicit roles, pair them up in order
    if (byRole.before.length === 0 && byRole.main.length >= 2) {
      for (let i = 0; i + 1 < byRole.main.length; i += 2) {
        const raw = await createSideBySide(
          byRole.main[i].buffer,
          byRole.main[i + 1].buffer,
          job.business_name || 'Before / After',
          wmOptions?.type === 'text' ? wmOptions.text : undefined,
        );
        entries.push({ path: `00-before-after-collages/${job.filename_prefix || 'convert'}-pair-${Math.floor(i / 2) + 1}.jpg`, buffer: await brandCollage(raw) });
        outputCount++;
      }
    }
  }

  const summary = `Converted by Convert\nPreset: ${preset.name}\nJob ID: ${jobId}\nSource images: ${files.length}\nGenerated files: ${outputCount}\nGenerated: ${new Date().toISOString()}\n`;
  entries.push({ path: 'summary.txt', buffer: Buffer.from(summary) });
  const zipBuffer = await zipFromEntries(entries);
  const zipPath = `${job.user_id}/${jobId}/convert-${jobId}.zip`;
  const { error: uploadError } = await supabase.storage.from('output-zips').upload(zipPath, zipBuffer, { contentType: 'application/zip', upsert: true });
  if (uploadError) throw new Error(uploadError.message);
  await supabase.from('conversion_jobs').update({ status: 'completed', completed_at: new Date().toISOString(), output_file_count: outputCount, zip_path: zipPath, error_message: null, retry_count: bullJob.attemptsMade }).eq('id', jobId);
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
    retry_count: retryCount
  }).eq('id', jobId);

  // Reservations charge one source image credit when queued; refunds reverse that ledger entry once final failure is known.
  const { error: refundError } = await supabase.rpc('refund_usage', {
    p_user_id: job.user_id,
    p_month: month,
    p_job_id: jobId,
    p_amount: job.source_image_count,
    p_reason: reason || 'worker_failed'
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
  // Reduce idle Redis polling to save Upstash commands
  stalledInterval: 60_000,      // check for stalled jobs every 60s (default: 30s)
  maxStalledCount: 2,           // max stalled retries before marking failed
  drainDelay: 10,               // ms between polling when queue is empty (default: 5)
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
