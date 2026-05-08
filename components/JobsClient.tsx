'use client';
import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';

type Job = { id:string; preset:string; status:string; source_image_count:number; output_file_count:number; zip_signed_url?:string|null; created_at:string; error_message?:string|null };

export function JobsClient(){
  const [jobs,setJobs] = useState<Job[]>([]);
  const [loading,setLoading] = useState(true);
  async function load(){
    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    if(!data.session){ window.location.href='/login'; return; }
    const { data: rows } = await supabase.from('conversion_jobs').select('id,preset,status,source_image_count,output_file_count,zip_path,created_at,error_message').order('created_at',{ascending:false}).limit(50);
    const signed: Job[] = [];
    for(const r of rows || []){
      let zip_signed_url = null;
      if(r.status === 'completed' && r.zip_path){
        const res = await fetch(`/api/jobs/${r.id}`, { headers:{authorization:`Bearer ${data.session.access_token}`} });
        if(res.ok){ const json = await res.json(); zip_signed_url = json.job.zip_signed_url; }
      }
      signed.push({...r, zip_signed_url});
    }
    setJobs(signed); setLoading(false);
  }
  useEffect(()=>{ load(); },[]);
  return <div className="card"><h1 className="text-3xl font-black">Jobs</h1>{loading && <p className="mt-4 text-slate-400">Loading...</p>}<div className="mt-6 space-y-3">{jobs.map(j=><div key={j.id} className="rounded-xl border border-line p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">{j.preset} · {j.status}</p><p className="text-sm text-slate-400">{new Date(j.created_at).toLocaleString()} · {j.source_image_count} source images · {j.output_file_count || 0} outputs</p>{j.error_message && <p className="text-sm text-red-300">{j.error_message}</p>}</div>{j.zip_signed_url && <a className="btn-secondary px-4 py-2" href={j.zip_signed_url}>Download</a>}</div></div>)}</div></div>;
}
