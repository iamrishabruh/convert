import { NextRequest, NextResponse } from 'next/server';
import { getBearerUser } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { getPlanDefinition } from '@/lib/plans';
import { z } from 'zod';

const BrandKitSchema = z.object({
  businessName: z.string().max(120).optional().default(''),
  watermarkText: z.string().max(120).optional().default(''),
  filenamePrefix: z.string().max(80).optional().default('convert')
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
    .select('business_name,watermark_text,filename_prefix,updated_at')
    .eq('user_id', user.id)
    .maybeSingle();

  return NextResponse.json({ brandKit, plan: { key: plan.key, features: plan.features } });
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

  const { data, error: upsertError } = await supabase
    .from('brand_kits')
    .upsert({
      user_id: user.id,
      business_name: parsed.data.businessName.trim(),
      watermark_text: parsed.data.watermarkText.trim(),
      filename_prefix: filenamePrefix,
      updated_at: new Date().toISOString()
    }, { onConflict: 'user_id' })
    .select('business_name,watermark_text,filename_prefix,updated_at')
    .single();

  if (upsertError) return NextResponse.json({ error: upsertError.message }, { status: 500 });
  return NextResponse.json({ brandKit: data });
}
