import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabaseServer';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const body = await req.json();
  const { error } = await supabaseAdmin.from('preset_requests').insert({
    user_id: user?.id ?? null, email: body.email, business_type: body.businessType,
    platforms: body.platforms, weekly_image_volume: body.weeklyImageVolume,
    requested_outputs: body.requestedOutputs, status: 'new',
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
