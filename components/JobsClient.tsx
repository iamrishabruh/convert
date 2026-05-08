'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createBrowserSupabase } from '@/lib/supabase-browser';

type Job = {
  id: string;
  preset: string;
  status: string;
  source_image_count: number;
  output_file_count: number;
  zip_signed_url?: string | null;
  created_at: string;
  completed_at?: string | null;
  error_message?: string | null;
};

// TODO: add a label here for every new preset added to lib/presets.ts.
const PRESET_LABELS: Record<string, string> = {
  real_estate: 'Real Estate Listing Pack',
  contractors: 'Before/After Proof Pack',
  beauty: 'Beauty Content Pack'
};

const STATUS_CONFIG: Record<string, { label: string; dot: string; text: string }> = {
  queued:     { label: 'Queued',     dot: 'bg-slate-400',                  text: 'text-slate-300' },
  processing: { label: 'Processing', dot: 'bg-blue-400 animate-pulse',     text: 'text-blue-300' },
  completed:  { label: 'Completed',  dot: 'bg-emerald-400',                text: 'text-emerald-300' },
  failed:     { label: 'Failed',     dot: 'bg-red-400',                    text: 'text-red-300' },
  cancelled:  { label: 'Cancelled',  dot: 'bg-slate-600',                  text: 'text-slate-500' }
};

function fmt(date: string) {
  return new Date(date).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function JobsClient() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true); setError('');
    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    if (!data.session) { window.location.href = '/login'; return; }

    const { data: rows, error: rowErr } = await supabase
      .from('conversion_jobs')
      .select('id,preset,status,source_image_count,output_file_count,zip_path,created_at,completed_at,error_message')
      .order('created_at', { ascending: false })
      .limit(100);

    if (rowErr) { setError(rowErr.message); setLoading(false); return; }

    const signed: Job[] = [];
    for (const r of rows || []) {
      let zip_signed_url = null;
      if (r.status === 'completed' && r.zip_path) {
        const res = await fetch(`/api/jobs/${r.id}`, { headers: { authorization: `Bearer ${data.session.access_token}` } });
        if (res.ok) { const json = await res.json(); zip_signed_url = json.job.zip_signed_url; }
      }
      signed.push({ ...r, zip_signed_url });
    }
    setJobs(signed);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  // Jobs are already sorted newest-first from the query. Render as a single flat list
  // so chronological order is always preserved — no grouping that would reorder entries.
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="eyebrow">Account</p>
          <h1 className="mt-2 text-3xl font-black tracking-[-0.05em]">Job history</h1>
          <p className="mt-1 text-sm text-muted">Most recent jobs at the top. Credits reserved at queue time — failed jobs auto-refund.</p>
        </div>
        <div className="flex gap-3">
          <button onClick={load} className="btn-secondary text-sm">Refresh</button>
          <Link href="/app/upload" className="btn text-sm">New job →</Link>
        </div>
      </div>

      {loading && <p className="text-muted">Loading…</p>}
      {error && <p className="text-red-300">{error}</p>}

      {!loading && jobs.length === 0 && (
        <div className="card text-center py-12">
          <p className="text-muted">No jobs yet.</p>
          <Link href="/app/upload" className="btn mt-4 inline-block">Create your first image pack</Link>
        </div>
      )}

      {!loading && jobs.length > 0 && (
        <div className="space-y-3">
          {jobs.map(j => <JobRow key={j.id} job={j} />)}
        </div>
      )}
    </div>
  );
}


function JobRow({ job }: { job: Job }) {
  const cfg = STATUS_CONFIG[job.status] ?? STATUS_CONFIG.queued;
  return (
    <div className="rounded-xl border border-line bg-panel/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 flex-shrink-0 rounded-full ${cfg.dot}`} />
            <span className={`text-xs font-bold uppercase tracking-wide ${cfg.text}`}>{cfg.label}</span>
          </div>
          <p className="font-semibold">{PRESET_LABELS[job.preset] ?? job.preset}</p>
          <p className="text-sm text-slate-400">
            {fmt(job.created_at)} · {job.source_image_count} source image{job.source_image_count !== 1 ? 's' : ''}
            {job.output_file_count > 0 && ` · ${job.output_file_count} outputs`}
            {job.completed_at && ` · done ${fmt(job.completed_at)}`}
          </p>
          {job.error_message && (
            <div className="mt-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {job.error_message}
            </div>
          )}
        </div>
        <div className="flex-shrink-0">
          {job.status === 'completed' && job.zip_signed_url ? (
            <a href={job.zip_signed_url} download className="btn-secondary px-4 py-2 text-sm">Download ZIP</a>
          ) : job.status === 'completed' ? (
            <span className="text-sm text-slate-500">ZIP expired</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
