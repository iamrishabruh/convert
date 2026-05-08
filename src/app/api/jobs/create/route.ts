import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabaseServer';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { getPreset } from '@/lib/presets';
import { getConvertQueue } from '@/lib/queue';
import { currentMonthKey, safeFileBase, slugify } from '@/lib/utils';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });

  const form = await req.formData();
  const presetKey = String(form.get('preset') || '');
  const businessName = String(form.get('businessName') || '');
  const watermarkText = String(form.get('watermarkText') || businessName || '');
  const filenamePrefix = slugify(String(form.get('filenamePrefix') || businessName || 'convert'));
  let preset;
  try { preset = getPreset(presetKey); } catch { return NextResponse.json({ error: 'Unknown preset.' }, { status: 400 }); }
  const images = form.getAll('images').filter((v): v is File => v instanceof File);
  if (images.length === 0) return NextResponse.json({ error: 'Upload at least one image.' }, { status: 400 });
  if (images.length > 100) return NextResponse.json({ error: 'MVP limit: 100 images per job.' }, { status: 400 });
  for (const image of images) {
    if (!ALLOWED.has(image.type)) return NextResponse.json({ error: `Unsupported file type: ${image.name}` }, { status: 400 });
    if (image.size > MAX_FILE_BYTES) return NextResponse.json({ error: `${image.name} is larger than 15 MB.` }, { status: 400 });
  }

  const month = currentMonthKey();
  const { data: reserve, error: reserveError } = await supabaseAdmin.rpc('reserve_image_usage', {
    p_user_id: user.id,
    p_month: month,
    p_count: images.length,
  });
  if (reserveError) return NextResponse.json({ error: reserveError.message }, { status: 500 });
  if (!reserve?.ok) return NextResponse.json({ error: `Image limit reached. You have ${reserve?.remaining ?? 0} images left this month. Upgrade to process this batch.` }, { status: 402 });

  const { data: job, error: jobError } = await supabaseAdmin.from('conversion_jobs').insert({
    user_id: user.id,
    preset: preset.key,
    status: 'queued',
    source_image_count: images.length,
    output_file_count: images.length * preset.outputs.length,
    month_key: month,
    business_name: businessName,
    watermark_text: watermarkText,
    filename_prefix: filenamePrefix,
  }).select('*').single();
  if (jobError) return NextResponse.json({ error: jobError.message }, { status: 500 });

  try {
    for (let i = 0; i < images.length; i++) {
      const image = images[i];
      const arrayBuffer = await image.arrayBuffer();
      const ext = image.name.split('.').pop()?.toLowerCase() || 'jpg';
      const base = safeFileBase(image.name);
      const sourcePath = `${user.id}/${job.id}/source/${String(i + 1).padStart(3, '0')}-${base}.${ext}`;
      const { error: uploadError } = await supabaseAdmin.storage.from('source-images').upload(sourcePath, Buffer.from(arrayBuffer), { contentType: image.type, upsert: false });
      if (uploadError) throw uploadError;
      const { error: fileError } = await supabaseAdmin.from('conversion_job_files').insert({
        job_id: job.id,
        user_id: user.id,
        original_filename: image.name,
        source_path: sourcePath,
        status: 'uploaded',
        position: i + 1,
      });
      if (fileError) throw fileError;
    }
    await getConvertQueue().add('convert', { jobId: job.id, userId: user.id });
  } catch (err: any) {
    await supabaseAdmin.from('conversion_jobs').update({ status: 'failed', error_message: err.message || 'Upload failed' }).eq('id', job.id);
    await supabaseAdmin.rpc('refund_image_usage', { p_user_id: user.id, p_month: month, p_count: images.length });
    return NextResponse.json({ error: err.message || 'Upload failed' }, { status: 500 });
  }

  return NextResponse.json({ jobId: job.id, status: 'queued' });
}
