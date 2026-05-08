import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/supabase-admin';

export async function GET(req: NextRequest) {
  const { isAdmin, error } = await requireAdminUser(req);
  if (!isAdmin) return NextResponse.json({ error }, { status: error === 'Missing bearer token' ? 401 : 403 });

  const supabase = createSupabaseAdmin();
  const { data, error: jobsError } = await supabase
    .from('conversion_jobs')
    .select('id,user_id,preset,status,source_image_count,output_file_count,retry_count,error_message,created_at,started_at,completed_at')
    .order('created_at', { ascending: false })
    .limit(100);

  if (jobsError) return NextResponse.json({ error: jobsError.message }, { status: 500 });
  return NextResponse.json({ jobs: data || [] });
}
