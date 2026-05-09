import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getBearerUser } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { currentMonthKey, getPlanDefinition, PLAN_LIMITS } from '@/lib/plans';
import { getPreset } from '@/lib/presets';
import { createConvertQueue, queuePriorityForPlan } from '@/lib/queue';

export const runtime = 'nodejs';
export const maxDuration = 60;

const ACCEPTED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const MAX_FILE_BYTES = 25 * 1024 * 1024;

// Map of filename extension → canonical MIME. Used as a fallback when
// file.type is empty/unknown — happens often with HEIC photos picked from
// the iOS camera roll, where Safari hands us a File with type === ''.
const EXT_TO_MIME: Record<string, string> = {
  jpg:  'image/jpeg',
  jpeg: 'image/jpeg',
  png:  'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
};

function sanitizeSlug(input: string, fallback: string) {
  return input
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-z0-9-_]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 80) || fallback;
}

/**
 * Returns the canonical MIME type for an uploaded file.
 *  1. If file.type is already a recognised image MIME, use it.
 *  2. Otherwise, infer from the filename extension (iOS Safari fallback).
 *  3. Returns null if neither matches — caller should reject the file.
 */
function resolveMimeType(file: File): string | null {
  if (file.type && ACCEPTED.has(file.type)) return file.type;
  const ext = file.name.toLowerCase().split('.').pop() || '';
  return EXT_TO_MIME[ext] ?? null;
}

function extensionForFile(file: File) {
  const mime = resolveMimeType(file);
  if (mime === 'image/png')  return 'png';
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/heic' || mime === 'image/heif') return 'heic';
  return 'jpg';
}

async function cleanupSourceUploads(supabase: ReturnType<typeof createSupabaseAdmin>, paths: string[]) {
  if (!paths.length) return;
  const { error } = await supabase.storage.from('source-images').remove(paths);
  if (error) console.error('[jobs.create] source cleanup failed', { paths, error: error.message });
}

export async function POST(req: NextRequest) {
  const { user, error } = await getBearerUser(req);
  if (!user) return NextResponse.json({ error }, { status: 401 });

  const form = await req.formData();
  const presetKey = String(form.get('preset') || '');
  const preset = getPreset(presetKey);
  if (!preset) return NextResponse.json({ error: 'Invalid preset' }, { status: 400 });

  // Collect files with their roles.
  // Paired presets (contractors, beauty) use 'afterImage' + optional 'beforeImage'.
  // All other presets use generic 'images'.
  type FileRole = 'main' | 'before' | 'after';
  type FileWithRole = { file: File; role: FileRole };
  let filesWithRoles: FileWithRole[];

  if (preset.supportsPairing) {
    const afterImages  = form.getAll('afterImage').filter((v): v is File => v instanceof File);
    const beforeImages = form.getAll('beforeImage').filter((v): v is File => v instanceof File);
    if (!afterImages.length) return NextResponse.json({ error: 'Upload at least one After image.' }, { status: 400 });
    filesWithRoles = [
      ...afterImages.map(f  => ({ file: f,  role: 'after'  as FileRole })),
      ...beforeImages.map(f => ({ file: f,  role: 'before' as FileRole })),
    ];
  } else {
    const images = form.getAll('images').filter((v): v is File => v instanceof File);
    if (!images.length) return NextResponse.json({ error: 'Upload at least one image.' }, { status: 400 });
    filesWithRoles = images.map(f => ({ file: f, role: 'main' as FileRole }));
  }

  for (const { file } of filesWithRoles) {
    const mime = resolveMimeType(file);
    if (!mime) {
      return NextResponse.json({ error: `Unsupported file type: "${file.name}" (${file.type || 'unknown extension'}). Use JPG, PNG, WebP, or HEIC.` }, { status: 400 });
    }
    if (file.size > MAX_FILE_BYTES) {
      const sizeMB = (file.size / 1024 / 1024).toFixed(1);
      return NextResponse.json({ error: `"${file.name}" is ${sizeMB} MB — max is 25 MB. Compress or resize it before uploading.` }, { status: 400 });
    }
  }

  // Credits are charged only for 'after' and 'main' files (the ones that generate outputs).
  // 'before' files are only used as collage source — no credit charged for them.
  const creditFiles = filesWithRoles.filter(f => f.role !== 'before');
  const images = creditFiles.map(f => f.file); // alias for downstream limit checks

  const supabase = createSupabaseAdmin();
  let { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  if (!profile) {
    const { data: inserted, error: insertError } = await supabase.from('profiles').insert({ id: user.id, email: user.email, plan: 'free', monthly_image_limit: PLAN_LIMITS.free.monthlyImages }).select('*').single();
    if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 });
    profile = inserted;
  }

  const plan = getPlanDefinition(profile.plan);
  if (images.length > plan.maxImagesPerJob) {
    return NextResponse.json({ error: `Your ${plan.name} plan allows ${plan.maxImagesPerJob} images per job. Upload fewer images or upgrade.` }, { status: 402 });
  }

  // Job history is never a blocker — jobs are always allowed regardless of stored count.
  // History may fail to display or be pruned later, but it never prevents a new conversion.

  const month = currentMonthKey();
  await supabase.from('usage_monthly').upsert({ user_id: user.id, month, images_used: 0 }, { onConflict: 'user_id,month', ignoreDuplicates: true });
  const { data: usage } = await supabase.from('usage_monthly').select('images_used').eq('user_id', user.id).eq('month', month).single();
  const used = usage?.images_used || 0;
  if (used + images.length > plan.monthlyImages) {
    return NextResponse.json({ error: `Limit reached. You have ${Math.max(0, plan.monthlyImages - used)} images left this month. Upgrade to keep converting.` }, { status: 402 });
  }

  const jobId = randomUUID();
  const businessName = String(form.get('businessName') || '').trim().slice(0, 120);
  const requestedWatermarkText = String(form.get('watermarkText') || '').trim().slice(0, 120);
  const requestedPrefix = sanitizeSlug(String(form.get('filenamePrefix') || 'convert'), 'convert');

  if (requestedWatermarkText && !plan.features.watermarking) {
    return NextResponse.json({ error: 'Custom watermarking is available on Starter and higher plans.' }, { status: 402 });
  }
  if (requestedPrefix !== 'convert' && !plan.features.customFilenamePrefix) {
    return NextResponse.json({ error: 'Custom filename prefixes are available on Business and Pro plans.' }, { status: 402 });
  }

  const watermarkText = plan.features.convertWatermarkRequired
    ? 'Converted with Convert'
    : (requestedWatermarkText || businessName || '');
  const filenamePrefix = plan.features.customFilenamePrefix ? requestedPrefix : 'convert';

  const fileRows = [];
  const uploadedPaths: string[] = [];
  for (const { file, role } of filesWithRoles) {
    const ext = extensionForFile(file);
    // Resolve once and reuse for both Supabase contentType and the DB row,
    // so HEIC files arriving with an empty file.type from iOS are stored
    // with their real MIME (image/heic) — matters for the worker pipeline.
    const resolvedMime = resolveMimeType(file) ?? 'application/octet-stream';
    const safeName = sanitizeSlug(file.name, 'image');
    const path = `${user.id}/${jobId}/sources/${randomUUID()}-${safeName}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const { error: uploadError } = await supabase.storage.from('source-images').upload(path, buffer, { contentType: resolvedMime, upsert: false });
    if (uploadError) {
      await cleanupSourceUploads(supabase, uploadedPaths);
      console.error('[jobs.create] upload failed', { jobId, userId: user.id, error: uploadError.message });
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }
    uploadedPaths.push(path);
    fileRows.push({ job_id: jobId, user_id: user.id, original_filename: file.name, source_path: path, mime_type: resolvedMime, bytes: file.size, status: 'uploaded', file_role: role });
  }

  const { error: jobError } = await supabase.from('conversion_jobs').insert({
    id: jobId,
    user_id: user.id,
    preset: presetKey,
    status: 'queued',
    source_image_count: creditFiles.length,
    output_file_count: 0,
    business_name: businessName,
    watermark_text: watermarkText,
    filename_prefix: filenamePrefix
  });
  if (jobError) {
    await cleanupSourceUploads(supabase, uploadedPaths);
    console.error('[jobs.create] job insert failed', { jobId, userId: user.id, error: jobError.message });
    return NextResponse.json({ error: jobError.message }, { status: 500 });
  }

  const { error: filesError } = await supabase.from('conversion_job_files').insert(fileRows);
  if (filesError) {
    await cleanupSourceUploads(supabase, uploadedPaths);
    await supabase.from('conversion_jobs').delete().eq('id', jobId).eq('user_id', user.id);
    console.error('[jobs.create] file row insert failed', { jobId, userId: user.id, error: filesError.message });
    return NextResponse.json({ error: filesError.message }, { status: 500 });
  }

  // Reservation creates an auditable ledger row and increments usage_monthly exactly once per job.
  const { error: reserveError } = await supabase.rpc('reserve_usage', {
    p_user_id: user.id,
    p_month: month,
    p_job_id: jobId,
    p_amount: creditFiles.length,
    p_limit: plan.monthlyImages
  });
  if (reserveError) {
    await cleanupSourceUploads(supabase, uploadedPaths);
    // Also remove file rows so no orphaned DB rows reference deleted storage paths
    await supabase.from('conversion_job_files').delete().eq('job_id', jobId);
    await supabase.from('conversion_jobs').update({ status: 'failed', error_message: reserveError.message, completed_at: new Date().toISOString() }).eq('id', jobId);
    console.error('[jobs.create] usage reservation failed', { jobId, userId: user.id, error: reserveError.message });
    const status = reserveError.message.includes('limit') ? 402 : 500;
    return NextResponse.json({ error: status === 402 ? `Limit reached. You have ${Math.max(0, plan.monthlyImages - used)} images left this month. Upgrade to keep converting.` : reserveError.message }, { status });
  }

  const queue = createConvertQueue();
  try {
    await queue.add('convert', { jobId }, { jobId, priority: queuePriorityForPlan(plan.key) });
  } catch (queueError) {
    const message = queueError instanceof Error ? queueError.message : 'Queue add failed';
    await supabase.from('conversion_jobs').update({ status: 'failed', error_message: message, completed_at: new Date().toISOString() }).eq('id', jobId);
    await supabase.rpc('refund_usage', { p_user_id: user.id, p_month: month, p_job_id: jobId, p_amount: creditFiles.length, p_reason: 'queue_add_failed' });
    // Clean up storage + file rows so nothing is left orphaned
    await cleanupSourceUploads(supabase, uploadedPaths);
    await supabase.from('conversion_job_files').delete().eq('job_id', jobId);
    console.error('[jobs.create] queue add failed', { jobId, userId: user.id, error: message });
    return NextResponse.json({ error: 'Unable to queue this job. Credits were released; please retry.' }, { status: 503 });
  } finally {
    await queue.close();
  }

  console.log('[jobs.create] queued', { jobId, userId: user.id, plan: plan.key, creditImages: creditFiles.length, totalFiles: filesWithRoles.length });

  return NextResponse.json({ job: { id: jobId, status: 'queued' } });
}
