import { NextRequest, NextResponse } from 'next/server';
import { getBearerUser } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { getPlanDefinition } from '@/lib/plans';

export const runtime = 'nodejs';
export const maxDuration = 30;

const ACCEPTED_LOGO_MIMES = new Set(['image/png', 'image/webp', 'image/svg+xml']);
const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

function extForMime(mime: string): string {
  if (mime === 'image/png')     return 'png';
  if (mime === 'image/webp')    return 'webp';
  if (mime === 'image/svg+xml') return 'svg';
  return 'png';
}

/** All previous logos for this user, used so DELETE / re-upload doesn't leak files. */
async function listExistingLogos(supabase: ReturnType<typeof createSupabaseAdmin>, userId: string): Promise<string[]> {
  const { data } = await supabase.storage.from('brand-assets').list(userId, { limit: 100 });
  return (data || []).map((entry) => `${userId}/${entry.name}`);
}

/**
 * POST: upload a brand-kit logo. Replaces any existing logo for this user.
 *
 * Body: multipart/form-data with one field `logo` (File).
 *
 * Gating: returns 402 if the caller's plan doesn't include `customWatermarkLogo`.
 */
export async function POST(req: NextRequest) {
  const { user, error } = await getBearerUser(req);
  if (!user) return NextResponse.json({ error }, { status: 401 });

  const supabase = createSupabaseAdmin();
  const { data: profile } = await supabase.from('profiles').select('plan').eq('id', user.id).single();
  const plan = getPlanDefinition(profile?.plan);

  if (!plan.features.customWatermarkLogo) {
    return NextResponse.json(
      { error: 'Logo watermarking is available on Business and Pro plans.' },
      { status: 402 },
    );
  }

  const form = await req.formData();
  const logo = form.get('logo');
  if (!(logo instanceof File)) {
    return NextResponse.json({ error: 'Missing logo file (form field "logo").' }, { status: 400 });
  }
  if (!ACCEPTED_LOGO_MIMES.has(logo.type)) {
    return NextResponse.json(
      { error: `Unsupported logo type "${logo.type || 'unknown'}". Use PNG, WebP, or SVG.` },
      { status: 400 },
    );
  }
  if (logo.size > MAX_LOGO_BYTES) {
    const sizeMB = (logo.size / 1024 / 1024).toFixed(2);
    return NextResponse.json(
      { error: `Logo is ${sizeMB} MB — max is 2 MB.` },
      { status: 400 },
    );
  }

  const ext = extForMime(logo.type);
  // Use a stable filename so the DB row never points at a stale path. Old
  // versions of the same extension are overwritten via upsert; alternate-ext
  // versions get cleaned up afterwards.
  const path = `${user.id}/logo.${ext}`;
  const buffer = Buffer.from(await logo.arrayBuffer());
  const { error: uploadError } = await supabase.storage
    .from('brand-assets')
    .upload(path, buffer, { contentType: logo.type, upsert: true });
  if (uploadError) {
    console.error('[brand-kit.logo] upload failed', { userId: user.id, error: uploadError.message });
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  // Drop other-extension copies (e.g. user uploads PNG, then later WebP)
  const existing = await listExistingLogos(supabase, user.id);
  const stale = existing.filter(p => p !== path);
  if (stale.length) {
    const { error: removeError } = await supabase.storage.from('brand-assets').remove(stale);
    if (removeError) console.warn('[brand-kit.logo] stale cleanup failed', { stale, error: removeError.message });
  }

  // Make sure the brand_kits row exists (may not if user never saved a kit
  // but is on Business+ — gating allows the upload regardless).
  const { error: upsertError } = await supabase
    .from('brand_kits')
    .upsert(
      { user_id: user.id, logo_path: path, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' },
    );
  if (upsertError) {
    console.error('[brand-kit.logo] DB upsert failed', { userId: user.id, error: upsertError.message });
    return NextResponse.json({ error: upsertError.message }, { status: 500 });
  }

  const { data: signed } = await supabase.storage
    .from('brand-assets')
    .createSignedUrl(path, 60 * 60);

  return NextResponse.json({
    logo: {
      path,
      mime_type: logo.type,
      bytes: logo.size,
      signed_url: signed?.signedUrl ?? null,
    },
  });
}

/**
 * DELETE: removes the user's brand-kit logo file and clears `logo_path`.
 * Idempotent — returns 200 even if there was no logo to delete.
 */
export async function DELETE(req: NextRequest) {
  const { user, error } = await getBearerUser(req);
  if (!user) return NextResponse.json({ error }, { status: 401 });

  const supabase = createSupabaseAdmin();
  const { data: profile } = await supabase.from('profiles').select('plan').eq('id', user.id).single();
  const plan = getPlanDefinition(profile?.plan);

  if (!plan.features.customWatermarkLogo) {
    return NextResponse.json(
      { error: 'Logo watermarking is available on Business and Pro plans.' },
      { status: 402 },
    );
  }

  const existing = await listExistingLogos(supabase, user.id);
  if (existing.length) {
    const { error: removeError } = await supabase.storage.from('brand-assets').remove(existing);
    if (removeError) {
      console.error('[brand-kit.logo] delete failed', { userId: user.id, error: removeError.message });
      return NextResponse.json({ error: removeError.message }, { status: 500 });
    }
  }

  const { error: updateError } = await supabase
    .from('brand_kits')
    .update({ logo_path: null, updated_at: new Date().toISOString() })
    .eq('user_id', user.id);
  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
