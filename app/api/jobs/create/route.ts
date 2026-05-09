import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getBearerUser } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import {
  currentMonthKey,
  getPlanDefinition,
  PLAN_LIMITS,
  ROOM_LABELS,
  STAGEABLE_ROOMS,
  VIRTUAL_STAGING_EXTRA_CREDITS,
  type RoomLabel,
  type StageableRoom,
} from '@/lib/plans';
import { getPreset } from '@/lib/presets';
import { createConvertQueue, queuePriorityForPlan } from '@/lib/queue';
import { isValidEmail } from '@/lib/email';

export const runtime = 'nodejs';
export const maxDuration = 60;

const ACCEPTED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const MAX_FILE_BYTES = 25 * 1024 * 1024;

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

/** Parses JSON map { filename: roomType } and validates room types. Returns null on bad input. */
function parseStagedRoomTypes(raw: string): Record<string, StageableRoom> | null {
  if (!raw) return {};
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!parsed || typeof parsed !== 'object') return null;
  const out: Record<string, StageableRoom> = {};
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof v !== 'string') return null;
    if (!(STAGEABLE_ROOMS as readonly string[]).includes(v)) return null;
    out[k] = v as StageableRoom;
  }
  return out;
}

/** Parses JSON map { filename: roomLabel } and validates labels. Returns null on bad input. */
function parseRoomLabels(raw: string): Record<string, RoomLabel> | null {
  if (!raw) return {};
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!parsed || typeof parsed !== 'object') return null;
  const out: Record<string, RoomLabel> = {};
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof v !== 'string') return null;
    if (!(ROOM_LABELS as readonly string[]).includes(v)) return null;
    out[k] = v as RoomLabel;
  }
  return out;
}

/** Returns up to MAX_NOTIFY emails — deduped, validated, lowercased, with the requester always included unless notifyMe='false'. */
function buildNotifyList(
  rawEmails: string,
  notifyMe: boolean,
  requesterEmail: string | undefined,
  maxAdditional: number,
): { ok: true; emails: string[] } | { ok: false; status: 400 | 402; error: string } {
  const additional = rawEmails
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
  for (const e of additional) {
    if (!isValidEmail(e)) return { ok: false, status: 400, error: `Invalid email: ${e}` };
  }
  const dedupAdditional = Array.from(new Set(additional));
  if (dedupAdditional.length > maxAdditional) {
    return {
      ok: false,
      status: 402,
      error: `Too many extra recipients — max ${maxAdditional} on this plan.`,
    };
  }
  const out = new Set<string>(dedupAdditional);
  if (notifyMe && requesterEmail) out.add(requesterEmail.toLowerCase());
  return { ok: true, emails: Array.from(out) };
}

export async function POST(req: NextRequest) {
  const { user, error } = await getBearerUser(req);
  if (!user) return NextResponse.json({ error }, { status: 401 });

  const form = await req.formData();
  const presetKey = String(form.get('preset') || '');
  const preset = getPreset(presetKey);
  if (!preset) return NextResponse.json({ error: 'Invalid preset' }, { status: 400 });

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

  const creditFiles = filesWithRoles.filter(f => f.role !== 'before');
  const images = creditFiles.map(f => f.file);

  const supabase = createSupabaseAdmin();
  let { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  if (!profile) {
    const { data: inserted, error: insertError } = await supabase.from('profiles').insert({
      id: user.id, email: user.email, plan: 'free', monthly_image_limit: PLAN_LIMITS.free.monthlyImages,
    }).select('*').single();
    if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 });
    profile = inserted;
  }

  const plan = getPlanDefinition(profile.plan);
  if (images.length > plan.maxImagesPerJob) {
    return NextResponse.json({ error: `Your ${plan.name} plan allows ${plan.maxImagesPerJob} images per job. Upload fewer images or upgrade.` }, { status: 402 });
  }

  // ── Parse + gate every new field ──────────────────────────────────────────

  const businessName            = String(form.get('businessName') || '').trim().slice(0, 120);
  const requestedWatermarkText  = String(form.get('watermarkText') || '').trim().slice(0, 120);
  const requestedPrefix         = sanitizeSlug(String(form.get('filenamePrefix') || 'convert'), 'convert');
  const useLogoWatermarkRaw     = String(form.get('useLogoWatermark') || '');
  const requestedListingLabel   = String(form.get('listingLabel') || '').trim();
  const enhanceRaw              = String(form.get('enhance') || '');
  const coverFilenameRaw        = String(form.get('coverFilename') || '').trim();
  const stagedFilenamesRaw      = String(form.get('stagedFilenames') || '').trim();
  const stagedRoomTypesRaw      = String(form.get('stagedRoomTypes') || '').trim();
  const roomLabelsRaw           = String(form.get('roomLabels') || '').trim();
  const autoRoomDetectRaw       = String(form.get('autoRoomDetect') || '');
  const notifyEmailsRaw         = String(form.get('notifyEmails') || '');
  const notifyMeRaw             = String(form.get('notifyMe') || 'true');

  const wantsLogoWatermark = useLogoWatermarkRaw === 'true';
  const wantsEnhance       = enhanceRaw === 'true';
  const wantsAutoRooms     = autoRoomDetectRaw === 'true';
  const notifyMe           = notifyMeRaw !== 'false';

  if (requestedWatermarkText && !plan.features.watermarking) {
    return NextResponse.json({ error: 'Custom watermarking is available on Starter and higher plans.' }, { status: 402 });
  }
  if (requestedPrefix !== 'convert' && !plan.features.customFilenamePrefix) {
    return NextResponse.json({ error: 'Custom filename prefixes are available on Business and Pro plans.' }, { status: 402 });
  }
  if (wantsLogoWatermark && !plan.features.customWatermarkLogo) {
    return NextResponse.json({ error: 'Logo watermarking is available on Business and Pro plans.' }, { status: 402 });
  }
  if (wantsEnhance && !plan.features.photoEnhancement) {
    return NextResponse.json({ error: 'Photo enhancement is available on Pro.' }, { status: 402 });
  }

  // Listing label (Business+) — silently ignored on lower plans.
  let listingLabel: string | null = null;
  if (requestedListingLabel && plan.features.perListingFolder) {
    listingLabel = sanitizeSlug(requestedListingLabel, 'listing');
  }

  // Cover photo (Business+) — silently ignored on lower plans.
  let coverFilename: string | null = null;
  if (coverFilenameRaw && plan.features.coverPhotoSelection) {
    // Must match exactly one of the *credit* files (i.e. not a `before` image)
    const matchCount = creditFiles.filter(f => f.file.name === coverFilenameRaw).length;
    if (matchCount === 0) {
      return NextResponse.json({ error: `Cover photo "${coverFilenameRaw}" doesn't match any uploaded file.` }, { status: 400 });
    }
    if (matchCount > 1) {
      return NextResponse.json({ error: `Multiple files share the name "${coverFilenameRaw}" — rename one before marking a cover.` }, { status: 400 });
    }
    coverFilename = coverFilenameRaw;
  }

  // Virtual staging (Pro) — strict gate, returns 402 on misuse.
  let stagedSet = new Set<string>();
  let stagedTypes: Record<string, StageableRoom> = {};
  if (stagedFilenamesRaw || stagedRoomTypesRaw) {
    if (!plan.features.virtualStaging) {
      return NextResponse.json({ error: 'Virtual staging is available on Pro.' }, { status: 402 });
    }
    const rawList = stagedFilenamesRaw.split(',').map(s => s.trim()).filter(Boolean);
    const types   = parseStagedRoomTypes(stagedRoomTypesRaw);
    if (!types) {
      return NextResponse.json({
        error: `Invalid stagedRoomTypes — must be JSON object mapping filename → one of: ${(STAGEABLE_ROOMS as readonly string[]).join(', ')}`,
      }, { status: 400 });
    }
    for (const name of rawList) {
      if (!types[name]) {
        return NextResponse.json({ error: `Missing room type for staged file "${name}".` }, { status: 400 });
      }
      const matches = creditFiles.filter(f => f.file.name === name).length;
      if (matches === 0) {
        return NextResponse.json({ error: `Staged file "${name}" doesn't match any uploaded file.` }, { status: 400 });
      }
    }
    stagedSet   = new Set(rawList);
    stagedTypes = types;
  }

  // Manual room labels (Business+) — silently ignored on lower plans.
  let roomLabels: Record<string, RoomLabel> = {};
  if (roomLabelsRaw && plan.features.manualRoomLabels) {
    const parsed = parseRoomLabels(roomLabelsRaw);
    if (!parsed) {
      return NextResponse.json({
        error: `Invalid roomLabels — must be JSON object mapping filename → one of: ${(ROOM_LABELS as readonly string[]).join(', ')}`,
      }, { status: 400 });
    }
    roomLabels = parsed;
  }

  // Auto room detection (Pro) — silently ignored on lower plans.
  const enableAutoRoomDetect = wantsAutoRooms && plan.features.autoRoomDetection;

  // Email-the-ZIP — additional recipients gated by maxNotifyRecipients.
  // Invalid email format → 400 (bad input). Quota exceeded → 402 (upgrade).
  const notifyResult = buildNotifyList(notifyEmailsRaw, notifyMe, user.email ?? undefined, plan.features.maxNotifyRecipients);
  if (!notifyResult.ok) {
    return NextResponse.json({ error: notifyResult.error }, { status: notifyResult.status });
  }
  const notifyEmails = notifyResult.emails;

  // ── Credits: base + virtual-staging surcharge ─────────────────────────────
  // Each credit file = 1 credit base. Each staged photo adds VIRTUAL_STAGING_EXTRA_CREDITS.
  const stagedCreditFiles = creditFiles.filter(f => stagedSet.has(f.file.name));
  const totalCredits = creditFiles.length + stagedCreditFiles.length * VIRTUAL_STAGING_EXTRA_CREDITS;

  const month = currentMonthKey();
  await supabase.from('usage_monthly').upsert({ user_id: user.id, month, images_used: 0 }, { onConflict: 'user_id,month', ignoreDuplicates: true });
  const { data: usage } = await supabase.from('usage_monthly').select('images_used').eq('user_id', user.id).eq('month', month).single();
  const used = usage?.images_used || 0;
  if (used + totalCredits > plan.monthlyImages) {
    return NextResponse.json({ error: `Limit reached. You have ${Math.max(0, plan.monthlyImages - used)} credits left this month. Upgrade to keep converting.` }, { status: 402 });
  }

  // ── Brand-kit logo snapshot (so re-uploads don't change in-flight jobs) ──
  let logoSnapshot: { path: string; position: string; opacity: number; scale: string } | null = null;
  if (wantsLogoWatermark && plan.features.customWatermarkLogo) {
    const { data: kit } = await supabase
      .from('brand_kits')
      .select('logo_path,logo_position,logo_opacity,logo_scale')
      .eq('user_id', user.id)
      .maybeSingle();
    if (!kit?.logo_path) {
      return NextResponse.json({
        error: 'Upload a logo in Brand Kit before turning on logo watermarking.',
      }, { status: 400 });
    }
    logoSnapshot = {
      path: kit.logo_path,
      position: kit.logo_position || 'bottom-right',
      opacity:  kit.logo_opacity  ?? 0.85,
      scale:    kit.logo_scale    || 'medium',
    };
  }

  const watermarkText = plan.features.convertWatermarkRequired
    ? 'Converted with Convert'
    : (requestedWatermarkText || businessName || '');
  const filenamePrefix = plan.features.customFilenamePrefix ? requestedPrefix : 'convert';

  // ── Persist files + job ───────────────────────────────────────────────────

  const jobId = randomUUID();
  const fileRows: Array<Record<string, unknown>> = [];
  const uploadedPaths: string[] = [];

  for (const { file, role } of filesWithRoles) {
    const ext = extensionForFile(file);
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

    const isCover  = coverFilename === file.name && role !== 'before';
    const isStaged = stagedSet.has(file.name) && role !== 'before';
    const stagedRoom = isStaged ? (stagedTypes[file.name] ?? null) : null;
    const manualRoom = roomLabels[file.name];
    fileRows.push({
      job_id: jobId,
      user_id: user.id,
      original_filename: file.name,
      source_path: path,
      mime_type: resolvedMime,
      bytes: file.size,
      status: 'uploaded',
      file_role: role,
      is_cover: isCover,
      is_staged: isStaged,
      staged_room_type: stagedRoom,
      room_label: manualRoom ?? null,
      // Always 'manual' on insert — the worker overwrites it to 'auto' iff
      // auto-detect is enabled AND the model returns a non-'other' label.
      room_label_source: 'manual',
    });
  }

  const options = {
    enhance:              wantsEnhance && plan.features.photoEnhancement,
    auto_room_detect:     enableAutoRoomDetect,
    use_logo_watermark:   wantsLogoWatermark && plan.features.customWatermarkLogo,
  };

  const { error: jobError } = await supabase.from('conversion_jobs').insert({
    id: jobId,
    user_id: user.id,
    preset: presetKey,
    status: 'queued',
    source_image_count: totalCredits,
    output_file_count: 0,
    business_name: businessName,
    watermark_text: watermarkText,
    filename_prefix: filenamePrefix,
    listing_label: listingLabel,
    options,
    notify_emails: notifyEmails,
    watermark_logo_path:     logoSnapshot?.path     ?? null,
    watermark_logo_position: logoSnapshot?.position ?? null,
    watermark_logo_opacity:  logoSnapshot?.opacity  ?? null,
    watermark_logo_scale:    logoSnapshot?.scale    ?? null,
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

  const { error: reserveError } = await supabase.rpc('reserve_usage', {
    p_user_id: user.id,
    p_month: month,
    p_job_id: jobId,
    p_amount: totalCredits,
    p_limit: plan.monthlyImages,
  });
  if (reserveError) {
    await cleanupSourceUploads(supabase, uploadedPaths);
    await supabase.from('conversion_job_files').delete().eq('job_id', jobId);
    await supabase.from('conversion_jobs').update({ status: 'failed', error_message: reserveError.message, completed_at: new Date().toISOString() }).eq('id', jobId);
    console.error('[jobs.create] usage reservation failed', { jobId, userId: user.id, error: reserveError.message });
    const status = reserveError.message.includes('limit') ? 402 : 500;
    return NextResponse.json({
      error: status === 402
        ? `Limit reached. You have ${Math.max(0, plan.monthlyImages - used)} credits left this month. Upgrade to keep converting.`
        : reserveError.message,
    }, { status });
  }

  const queue = createConvertQueue();
  try {
    await queue.add('convert', { jobId }, { jobId, priority: queuePriorityForPlan(plan.key) });
  } catch (queueError) {
    const message = queueError instanceof Error ? queueError.message : 'Queue add failed';
    await supabase.from('conversion_jobs').update({ status: 'failed', error_message: message, completed_at: new Date().toISOString() }).eq('id', jobId);
    await supabase.rpc('refund_usage', { p_user_id: user.id, p_month: month, p_job_id: jobId, p_amount: totalCredits, p_reason: 'queue_add_failed' });
    await cleanupSourceUploads(supabase, uploadedPaths);
    await supabase.from('conversion_job_files').delete().eq('job_id', jobId);
    console.error('[jobs.create] queue add failed', { jobId, userId: user.id, error: message });
    return NextResponse.json({ error: 'Unable to queue this job. Credits were released; please retry.' }, { status: 503 });
  } finally {
    await queue.close();
  }

  console.log('[jobs.create] queued', {
    jobId, userId: user.id, plan: plan.key,
    creditFiles: creditFiles.length, totalCredits,
    stagedFiles: stagedCreditFiles.length,
    listingLabel, enhance: options.enhance, autoRooms: options.auto_room_detect,
    notifyEmails: notifyEmails.length,
  });

  return NextResponse.json({
    job: { id: jobId, status: 'queued', credits_charged: totalCredits },
  });
}
