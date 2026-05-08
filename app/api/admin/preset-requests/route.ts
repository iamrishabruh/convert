import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/supabase-admin';

export async function GET(req: NextRequest) {
  const { isAdmin, error } = await requireAdminUser(req);
  if (!isAdmin) return NextResponse.json({ error }, { status: error === 'Missing bearer token' ? 401 : 403 });

  const { data, error: requestsError } = await createSupabaseAdmin()
    .from('preset_requests')
    .select('id,user_id,business_type,platforms,weekly_image_volume,requested_outputs,email,status,created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  if (requestsError) return NextResponse.json({ error: requestsError.message }, { status: 500 });
  return NextResponse.json({ presetRequests: data || [] });
}
