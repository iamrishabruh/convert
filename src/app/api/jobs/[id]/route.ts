import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabaseServer';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  const { data: job, error } = await supabaseAdmin.from('conversion_jobs').select('*').eq('id', id).eq('user_id', user.id).single();
  if (error) return NextResponse.json({ error: error.message }, { status: 404 });
  let signedUrl: string | null = null;
  if (job.status === 'completed' && job.zip_path) {
    const signed = await supabaseAdmin.storage.from('output-zips').createSignedUrl(job.zip_path, 60 * 15);
    signedUrl = signed.data?.signedUrl || null;
  }
  return NextResponse.json({ job, signedUrl });
}
