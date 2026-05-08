import 'dotenv/config';
import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import sharp from 'sharp';
import archiver from 'archiver';
import { PassThrough } from 'stream';
import { createClient } from '@supabase/supabase-js';
import { getPreset } from '../src/lib/presets';
import { safeFileBase, slugify } from '../src/lib/utils';

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

const connection = new IORedis(process.env.REDIS_URL!, { maxRetriesPerRequest: null, enableReadyCheck: false });

type JobRow = {
  id: string; user_id: string; preset: string; source_image_count: number; output_file_count: number;
  business_name: string | null; watermark_text: string | null; filename_prefix: string | null; month_key: string;
};

type FileRow = { id: string; original_filename: string; source_path: string; position: number };

async function streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = [];
  return new Promise((resolve, reject) => {
    stream.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
    stream.on('error', reject);
    stream.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

function watermarkSvg(text: string, width: number, height: number) {
  const safe = text.replace(/[<>&'"]/g, '');
  const fontSize = Math.max(24, Math.round(width * 0.035));
  return Buffer.from(`
  <svg width="${width}" height="${height}">
    <style>.wm{fill:white;font-size:${fontSize}px;font-family:Arial,sans-serif;font-weight:700;}</style>
    <rect x="0" y="${height - fontSize * 2.2}" width="${width}" height="${fontSize * 2.2}" fill="rgba(0,0,0,0.35)" />
    <text class="wm" x="${Math.round(fontSize * 0.8)}" y="${Math.round(height - fontSize * 0.75)}">${safe}</text>
  </svg>`);
}

async function transformImage(input: Buffer, output: any, watermarkText?: string | null) {
  const resized = await sharp(input, { failOn: 'none' })
    .rotate()
    .resize({
      width: output.width,
      height: output.height,
      fit: output.fit,
      withoutEnlargement: output.fit === 'inside',
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    })
    .toBuffer();

  let working = sharp(resized, { failOn: 'none' });
  if (output.watermark && watermarkText) {
    const meta = await sharp(resized).metadata();
    const width = meta.width || output.width;
    const height = meta.height || output.height;
    working = working.composite([{ input: watermarkSvg(watermarkText, width, height), gravity: 'southwest' }]);
  }

  if (output.format === 'jpeg') return working.jpeg({ quality: output.quality, mozjpeg: true }).toBuffer();
  if (output.format === 'png') return working.png().toBuffer();
  return working.webp({ quality: output.quality }).toBuffer();
}

async function archiveToBuffer(files: { path: string; data: Buffer }[]) {
  const archive = archiver('zip', { zlib: { level: 9 } });
  const pass = new PassThrough();
  archive.pipe(pass);
  for (const f of files) archive.append(f.data, { name: f.path });
  archive.finalize();
  return streamToBuffer(pass);
}

new Worker('convert-jobs', async (bullJob) => {
  const { jobId, userId } = bullJob.data as { jobId: string; userId: string };
  const { data: job, error: jobError } = await supabase.from('conversion_jobs').select('*').eq('id', jobId).eq('user_id', userId).single<JobRow>();
  if (jobError || !job) throw new Error(jobError?.message || 'Job not found');
  const preset = getPreset(job.preset);
  await supabase.from('conversion_jobs').update({ status: 'processing', started_at: new Date().toISOString() }).eq('id', jobId);

  const { data: files, error: filesError } = await supabase.from('conversion_job_files').select('*').eq('job_id', jobId).order('position', { ascending: true }).returns<FileRow[]>();
  if (filesError || !files) throw new Error(filesError?.message || 'No source files found');

  const outputFiles: { path: string; data: Buffer }[] = [];
  const summaryLines: string[] = [
    'Converted by Convert',
    `Preset: ${preset.name}`,
    `Uploaded images: ${files.length}`,
    `Generated: ${new Date().toISOString()}`,
    ''
  ];
  let generated = 0;

  for (const file of files) {
    const dl = await supabase.storage.from('source-images').download(file.source_path);
    if (dl.error || !dl.data) throw new Error(`Could not download ${file.original_filename}: ${dl.error?.message}`);
    const inputBuffer = Buffer.from(await dl.data.arrayBuffer());
    const base = `${slugify(job.filename_prefix || 'convert')}-${String(file.position).padStart(3, '0')}-${safeFileBase(file.original_filename)}`;
    for (const output of preset.outputs) {
      const ext = output.format === 'jpeg' ? 'jpg' : output.format;
      const transformed = await transformImage(inputBuffer, output, job.watermark_text || job.business_name || '');
      outputFiles.push({ path: `${output.folder}/${base}.${ext}`, data: transformed });
      generated++;
    }
  }

  summaryLines.push(`Output files: ${generated}`);
  summaryLines.push(`Business: ${job.business_name || ''}`);
  outputFiles.push({ path: 'summary.txt', data: Buffer.from(summaryLines.join('\n'), 'utf8') });

  const zip = await archiveToBuffer(outputFiles);
  const zipPath = `${userId}/${jobId}/convert-${slugify(job.business_name || 'image-pack')}-${jobId.slice(0, 8)}.zip`;
  const uploaded = await supabase.storage.from('output-zips').upload(zipPath, zip, { contentType: 'application/zip', upsert: true });
  if (uploaded.error) throw uploaded.error;

  await supabase.from('conversion_jobs').update({
    status: 'completed', completed_at: new Date().toISOString(), output_file_count: generated, zip_path: zipPath, output_total_bytes: zip.length
  }).eq('id', jobId);
}, { connection, concurrency: Number(process.env.WORKER_CONCURRENCY || 2) })
.on('completed', (job) => console.log(`Completed ${job.id}`))
.on('failed', async (job, err) => {
  console.error(`Failed ${job?.id}`, err);
  const data = job?.data as any;
  if (data?.jobId) {
    const { data: row } = await supabase.from('conversion_jobs').select('user_id,month_key,source_image_count').eq('id', data.jobId).single();
    await supabase.from('conversion_jobs').update({ status: 'failed', error_message: err.message }).eq('id', data.jobId);
    if (row) await supabase.rpc('refund_image_usage', { p_user_id: row.user_id, p_month: row.month_key, p_count: row.source_image_count });
  }
});

console.log('Convert worker running. Queue: convert-jobs');
