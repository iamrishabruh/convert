import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdmin, createSupabaseAnon } from '@/lib/supabase-admin';
import { z } from 'zod';

const Schema = z.object({ businessType:z.string().min(1), platforms:z.string().min(1), weeklyImageVolume:z.string().optional(), requestedOutputs:z.string().min(1), email:z.string().email() });

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = Schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid form' }, { status: 400 });
  let userId = null;
  const auth = req.headers.get('authorization') || '';
  if(auth.startsWith('Bearer ')){
    const { data } = await createSupabaseAnon().auth.getUser(auth.slice(7));
    userId = data.user?.id || null;
  }
  const supabase = createSupabaseAdmin();
  const { error } = await supabase.from('preset_requests').insert({
    user_id: userId,
    business_type: parsed.data.businessType,
    platforms: parsed.data.platforms,
    weekly_image_volume: parsed.data.weeklyImageVolume || '',
    requested_outputs: parsed.data.requestedOutputs,
    email: parsed.data.email,
    status: 'new'
  });
  if(error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
