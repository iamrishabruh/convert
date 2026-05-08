import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import archiver from 'archiver';
import { PassThrough } from 'stream';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { getPreset } from '@/lib/presets';
import { ConvertJobPayload } from '@/lib/queue';
import { createSideBySide, extForFormat, transformImage } from './image';

function slug(input: string) { return input.replace(/\.[^.]+$/, '').replace(/[^a-z0-9-_]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'image'; }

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
  for (const entry of entries) archive.append(entry.buffer, { name: entry.path });
  await archive.finalize();
  return streamToBuffer(pass);
}

async function processJob(jobId: string) {
  const supabase = createSupabaseAdmin();
  await supabase.from('conversion_jobs').update({ status: 'processing', started_at: new Date().toISOString() }).eq('id', jobId);
  const { data: job, error: jobError } = await supabase.from('conversion_jobs').select('*').eq('id', jobId).single();
  if (jobError || !job) throw new Error(jobError?.message || 'Job not found');
  const preset = getPreset(job.preset);
  if (!preset) throw new Error('Invalid preset');
  const { data: files, error: filesError } = await supabase.from('conversion_job_files').select('*').eq('job_id', jobId).order('created_at', { ascending: true });
  if (filesError || !files?.length) throw new Error(filesError?.message || 'No files');

  const entries: { path: string; buffer: Buffer }[] = [];
  let outputCount = 0;
  const sourceBuffers: { name: string; buffer: Buffer }[] = [];

  for (const file of files) {
    const { data, error } = await supabase.storage.from('source-images').download(file.source_path);
    if (error || !data) throw new Error(error?.message || `Unable to download ${file.source_path}`);
    const buffer = Buffer.from(await data.arrayBuffer());
    sourceBuffers.push({ name: file.original_filename, buffer });
    const base = `${job.filename_prefix || 'convert'}-${slug(file.original_filename)}`;
    entries.push({ path: `originals/${file.original_filename}`, buffer });
    for (const spec of preset.outputs) {
      const out = await transformImage(buffer, spec, job.watermark_text || job.business_name || '');
      const ext = extForFormat(spec.format);
      entries.push({ path: `${spec.folder}/${base}-${spec.suffix}.${ext}`, buffer: out });
      outputCount++;
    }
  }

  if (preset.supportsPairing && sourceBuffers.length >= 2) {
    for (let i = 0; i + 1 < sourceBuffers.length; i += 2) {
      const collage = await createSideBySide(sourceBuffers[i].buffer, sourceBuffers[i+1].buffer, job.business_name || 'Before / After', job.watermark_text || '');
      entries.push({ path: `00-before-after-collages/${job.filename_prefix || 'convert'}-pair-${i/2 + 1}.jpg`, buffer: collage });
      outputCount++;
    }
  }

  const summary = `Converted by Convert\nPreset: ${preset.name}\nJob ID: ${jobId}\nSource images: ${files.length}\nGenerated files: ${outputCount}\nGenerated: ${new Date().toISOString()}\n`;
  entries.push({ path: 'summary.txt', buffer: Buffer.from(summary) });
  const zipBuffer = await zipFromEntries(entries);
  const zipPath = `${job.user_id}/${jobId}/convert-${jobId}.zip`;
  const { error: uploadError } = await supabase.storage.from('output-zips').upload(zipPath, zipBuffer, { contentType: 'application/zip', upsert: true });
  if (uploadError) throw new Error(uploadError.message);
  await supabase.from('conversion_jobs').update({ status: 'completed', completed_at: new Date().toISOString(), output_file_count: outputCount, zip_path: zipPath }).eq('id', jobId);
}

const connection = new IORedis(process.env.REDIS_URL!, { maxRetriesPerRequest: null, enableReadyCheck: false });

const worker = new Worker<ConvertJobPayload>('convert-image-jobs', async (job) => {
  await processJob(job.data.jobId);
}, { connection, concurrency: Number(process.env.WORKER_CONCURRENCY || 2) });

worker.on('completed', (job) => console.log(`completed ${job.id}`));
worker.on('failed', async (job, err) => {
  console.error(`failed ${job?.id}`, err);
  const jobId = job?.data.jobId;
  if (jobId) await createSupabaseAdmin().from('conversion_jobs').update({ status: 'failed', error_message: err.message, completed_at: new Date().toISOString() }).eq('id', jobId);
});

console.log('Convert worker listening for jobs...');
