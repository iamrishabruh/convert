import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getBearerUser } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { currentMonthKey, PLAN_LIMITS, PlanKey } from '@/lib/plans';
import { getPreset } from '@/lib/presets';
import { createConvertQueue } from '@/lib/queue';

export const runtime = 'nodejs';
export const maxDuration = 60;

const ACCEPTED = new Set(['image/jpeg','image/png','image/webp','image/heic','image/heif']);

export async function POST(req: NextRequest) {
  const { user, error } = await getBearerUser(req);
  if (!user) return NextResponse.json({ error }, { status: 401 });

  const form = await req.formData();
  const presetKey = String(form.get('preset') || '');
  const preset = getPreset(presetKey);
  if (!preset) return NextResponse.json({ error: 'Invalid preset' }, { status: 400 });

  const images = form.getAll('images').filter((v): v is File => v instanceof File);
  if (!images.length) return NextResponse.json({ error: 'Upload at least one image' }, { status: 400 });
  for (const f of images) {
    if (!ACCEPTED.has(f.type)) return NextResponse.json({ error: `Unsupported file type: ${f.name} (${f.type})` }, { status: 400 });
    if (f.size > 15 * 1024 * 1024) return NextResponse.json({ error: `${f.name} is over 15MB. Compress or split the batch.` }, { status: 400 });
  }

  const supabase = createSupabaseAdmin();
  let { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  if (!profile) {
    const { data: inserted, error: insertError } = await supabase.from('profiles').insert({ id: user.id, email: user.email, plan: 'free', monthly_image_limit: PLAN_LIMITS.free.monthlyImages }).select('*').single();
    if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 });
    profile = inserted;
  }

  const plan = (profile.plan || 'free') as PlanKey;
  const limits = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
  if (images.length > limits.maxImagesPerJob) {
    return NextResponse.json({ error: `Your ${plan} plan allows ${limits.maxImagesPerJob} images per job. Upload fewer images or upgrade.` }, { status: 402 });
  }

  const month = currentMonthKey();
  await supabase.from('usage_monthly').upsert({ user_id: user.id, month, images_used: 0 }, { onConflict: 'user_id,month', ignoreDuplicates: true });
  const { data: usage } = await supabase.from('usage_monthly').select('images_used').eq('user_id', user.id).eq('month', month).single();
  const used = usage?.images_used || 0;
  if (used + images.length > limits.monthlyImages) {
    return NextResponse.json({ error: `Limit reached. You have ${Math.max(0, limits.monthlyImages - used)} images left this month.` }, { status: 402 });
  }

  const jobId = randomUUID();
  const businessName = String(form.get('businessName') || '');
  const watermarkText = String(form.get('watermarkText') || businessName || '');
  const filenamePrefix = String(form.get('filenamePrefix') || 'convert').replace(/[^a-z0-9-_]+/gi, '-').toLowerCase();

  const fileRows = [];
  for (const file of images) {
    const ext = file.name.split('.').pop() || 'jpg';
    const safeName = file.name.replace(/[^a-z0-9._-]+/gi, '-').toLowerCase();
    const path = `${user.id}/${jobId}/sources/${randomUUID()}-${safeName}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const { error: uploadError } = await supabase.storage.from('source-images').upload(path, buffer, { contentType: file.type, upsert: false });
    if (uploadError) return NextResponse.json({ error: uploadError.message }, { status: 500 });
    fileRows.push({ job_id: jobId, user_id: user.id, original_filename: file.name, source_path: path, mime_type: file.type, bytes: file.size, status: 'uploaded' });
  }

  const { error: jobError } = await supabase.from('conversion_jobs').insert({
    id: jobId,
    user_id: user.id,
    preset: presetKey,
    status: 'queued',
    source_image_count: images.length,
    output_file_count: 0,
    business_name: businessName,
    watermark_text: watermarkText,
    filename_prefix: filenamePrefix
  });
  if (jobError) return NextResponse.json({ error: jobError.message }, { status: 500 });
  const { error: filesError } = await supabase.from('conversion_job_files').insert(fileRows);
  if (filesError) return NextResponse.json({ error: filesError.message }, { status: 500 });

  // Reserve usage when job is queued. Failed jobs are not auto-refunded in MVP; admin can adjust manually.
  await supabase.rpc('increment_monthly_usage', { p_user_id: user.id, p_month: month, p_amount: images.length });

  const queue = createConvertQueue();
  await queue.add('convert', { jobId }, { jobId });
  await queue.close();

  return NextResponse.json({ job: { id: jobId, status: 'queued' } });
}
