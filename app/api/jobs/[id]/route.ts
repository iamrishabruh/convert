import { NextRequest, NextResponse } from 'next/server';
import { getBearerUser } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/supabase-admin';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await getBearerUser(req);
  if (!user) return NextResponse.json({ error }, { status: 401 });
  const { id } = await params;
  const supabase = createSupabaseAdmin();
  const { data: job, error: jobError } = await supabase
    .from('conversion_jobs')
    .select('id,preset,status,source_image_count,output_file_count,error_message,created_at,started_at,completed_at,zip_path,retry_count')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();
  if (jobError || !job) return NextResponse.json({ error: 'Job not found' }, { status: 404 });
  let zip_signed_url = null;
  if (job.status === 'completed' && job.zip_path) {
    const { data } = await supabase.storage.from('output-zips').createSignedUrl(job.zip_path, 60 * 60);
    zip_signed_url = data?.signedUrl || null;
  }
  return NextResponse.json({
    job: {
      id: job.id,
      preset: job.preset,
      status: job.status,
      source_image_count: job.source_image_count,
      output_file_count: job.output_file_count,
      error_message: job.error_message,
      retry_count: job.retry_count,
      created_at: job.created_at,
      started_at: job.started_at,
      completed_at: job.completed_at,
      zip_signed_url
    }
  });
}
