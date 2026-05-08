import { NextRequest, NextResponse } from 'next/server';
import { getBearerUser } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/supabase-admin';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await getBearerUser(req);
  if (!user) return NextResponse.json({ error }, { status: 401 });
  const { id } = await params;
  const supabase = createSupabaseAdmin();
  const { data: job, error: jobError } = await supabase.from('conversion_jobs').select('*').eq('id', id).eq('user_id', user.id).single();
  if (jobError || !job) return NextResponse.json({ error: 'Job not found' }, { status: 404 });
  let zip_signed_url = null;
  if (job.zip_path) {
    const { data } = await supabase.storage.from('output-zips').createSignedUrl(job.zip_path, 60 * 60);
    zip_signed_url = data?.signedUrl || null;
  }
  return NextResponse.json({ job: { ...job, zip_signed_url } });
}
