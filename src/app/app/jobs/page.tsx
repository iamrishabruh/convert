import Link from 'next/link';
import { createClient } from '@/lib/supabaseServer';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export default async function JobsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <main className="container section"><h1>Log in required</h1><Link className="btn" href="/login">Log in</Link></main>;
  const { data: jobs } = await supabaseAdmin.from('conversion_jobs').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50);
  return <main className="container section"><h1>Jobs</h1><table className="table"><thead><tr><th>Created</th><th>Preset</th><th>Status</th><th>Images</th><th></th></tr></thead><tbody>{jobs?.map(j=><tr key={j.id}><td>{new Date(j.created_at).toLocaleString()}</td><td>{j.preset}</td><td>{j.status}</td><td>{j.source_image_count}</td><td><Link className="btn secondary" href={`/app/jobs/${j.id}`}>Open</Link></td></tr>)}</tbody></table></main>
}
