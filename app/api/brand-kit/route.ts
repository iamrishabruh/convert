import { NextRequest, NextResponse } from 'next/server';
import { getBearerUser } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { getPlanDefinition, LOGO_POSITIONS, LOGO_SCALES } from '@/lib/plans';
import { z } from 'zod';

const BrandKitSchema = z.object({
  businessName: z.string().max(120).optional().default(''),
  watermarkText: z.string().max(120).optional().default(''),
  filenamePrefix: z.string().max(80).optional().default('convert'),
  logoPosition: z.enum(LOGO_POSITIONS).optional(),
  logoOpacity: z.number().min(0.30).max(1.00).optional(),
  logoScale: z.enum(LOGO_SCALES).optional(),
});

function sanitizePrefix(input: string) {
  return input
    .replace(/[^a-z0-9-_]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 80) || 'convert';
}

export async function GET(req: NextRequest) {
  const { user, error } = await getBearerUser(req);
  if (!user) return NextResponse.json({ error }, { status: 401 });

  const supabase = createSupabaseAdmin();
  const { data: profile } = await supabase.from('profiles').select('plan').eq('id', user.id).single();
  const plan = getPlanDefinition(profile?.plan);
  const { data: brandKit } = await supabase
    .from('brand_kits')
    .select('business_name,watermark_text,filename_prefix,logo_path,logo_position,logo_opacity,logo_scale,updated_at')
    .eq('user_id', user.id)
    .maybeSingle();

  // Sign a 1-hour preview URL so the client can render the current logo
  // without ever exposing the private bucket directly.
  let logoSignedUrl: string | null = null;
  if (brandKit?.logo_path) {
    const { data: signed } = await supabase.storage
      .from('brand-assets')
      .createSignedUrl(brandKit.logo_path, 60 * 60);
    logoSignedUrl = signed?.signedUrl ?? null;
  }

  return NextResponse.json({
    brandKit: brandKit
      ? { ...brandKit, logo_signed_url: logoSignedUrl }
      : null,
    plan: { key: plan.key, features: plan.features },
  });
}

export async function PUT(req: NextRequest) {
  const { user, error } = await getBearerUser(req);
  if (!user) return NextResponse.json({ error }, { status: 401 });

  const body = await req.json();
  const parsed = BrandKitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid brand kit' }, { status: 400 });
  }

  const supabase = createSupabaseAdmin();
  const { data: profile } = await supabase.from('profiles').select('plan').eq('id', user.id).single();
  const plan = getPlanDefinition(profile?.plan);

  if (!plan.features.savedBrandKits) {
    return NextResponse.json({ error: 'Saved brand kits are available on Business and Pro plans.' }, { status: 402 });
  }

  const filenamePrefix = sanitizePrefix(parsed.data.filenamePrefix);
  if (filenamePrefix !== 'convert' && !plan.features.customFilenamePrefix) {
    return NextResponse.json({ error: 'Custom filename prefixes are available on Business and Pro plans.' }, { status: 402 });
  }

  // Logo placement settings are part of the customWatermarkLogo feature; reject
  // attempts to set them on plans that don't include it. Saved fields stay
  // at their last value if the user later downgrades.
  const wantsLogoSettings = parsed.data.logoPosition || parsed.data.logoOpacity !== undefined || parsed.data.logoScale;
  if (wantsLogoSettings && !plan.features.customWatermarkLogo) {
    return NextResponse.json(
      { error: 'Logo watermarking is available on Business and Pro plans.' },
      { status: 402 },
    );
  }

  const upsertPayload: Record<string, unknown> = {
    user_id: user.id,
    business_name: parsed.data.businessName.trim(),
    watermark_text: parsed.data.watermarkText.trim(),
    filename_prefix: filenamePrefix,
    updated_at: new Date().toISOString(),
  };
  if (parsed.data.logoPosition)            upsertPayload.logo_position = parsed.data.logoPosition;
  if (parsed.data.logoOpacity !== undefined) upsertPayload.logo_opacity  = parsed.data.logoOpacity;
  if (parsed.data.logoScale)               upsertPayload.logo_scale    = parsed.data.logoScale;

  const { data, error: upsertError } = await supabase
    .from('brand_kits')
    .upsert(upsertPayload, { onConflict: 'user_id' })
    .select('business_name,watermark_text,filename_prefix,logo_path,logo_position,logo_opacity,logo_scale,updated_at')
    .single();

  if (upsertError) return NextResponse.json({ error: upsertError.message }, { status: 500 });
  return NextResponse.json({ brandKit: data });
}
