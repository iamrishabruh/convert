'use client';
import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';

type Job = { id:string; preset:string; status:string; source_image_count:number; output_file_count:number; zip_signed_url?:string|null; created_at:string; completed_at?:string|null; error_message?:string|null };

export function JobsClient(){
  const [jobs,setJobs] = useState<Job[]>([]);
  const [loading,setLoading] = useState(true);
  async function load(){
    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    if(!data.session){ window.location.href='/login'; return; }
    const { data: rows } = await supabase.from('conversion_jobs').select('id,preset,status,source_image_count,output_file_count,zip_path,created_at,completed_at,error_message').order('created_at',{ascending:false}).limit(50);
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
  return <div className="card"><h1 className="text-3xl font-black">Jobs</h1><p className="mt-2 text-sm text-slate-400">Queued and processing jobs will update when the worker finishes. Failed jobs show the worker error and automatically release reserved credits after final retry.</p>{loading && <p className="mt-4 text-slate-400">Loading...</p>}<div className="mt-6 space-y-3">{jobs.map(j=><div key={j.id} className="rounded-xl border border-line p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">{j.preset} · <span className="capitalize">{j.status}</span></p><p className="text-sm text-slate-400">{new Date(j.created_at).toLocaleString()} · {j.source_image_count} source images · {j.output_file_count || 0} outputs{j.completed_at ? ` · completed ${new Date(j.completed_at).toLocaleString()}` : ''}</p>{j.status === 'queued' && <p className="text-sm text-slate-400">Waiting for worker pickup.</p>}{j.status === 'processing' && <p className="text-sm text-slate-400">Generating files.</p>}{j.error_message && <p className="text-sm text-red-300">{j.error_message}</p>}</div>{j.status === 'completed' && j.zip_signed_url ? <a className="btn-secondary px-4 py-2" href={j.zip_signed_url}>Download</a> : <span className="text-sm text-slate-500">No download yet</span>}</div></div>)}</div></div>;
}
