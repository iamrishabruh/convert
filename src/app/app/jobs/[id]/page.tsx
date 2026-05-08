'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const [id, setId] = useState<string>('');
  const [job, setJob] = useState<any>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { params.then(p => setId(p.id)); }, [params]);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    async function load() {
      const res = await fetch(`/api/jobs/${id}`);
      const data = await res.json();
      if (!alive) return;
      if (!res.ok) setError(data.error || 'Could not load job');
      else { setJob(data.job); setSignedUrl(data.signedUrl); }
      if (data.job && ['queued','processing'].includes(data.job.status)) setTimeout(load, 2500);
    }
    load(); return () => { alive = false; };
  }, [id]);

  if (error) return <main className="container section"><p className="alert error">{error}</p></main>;
  if (!job) return <main className="container section"><h1>Loading job…</h1></main>;
  return <main className="container section"><Link href="/app/jobs" className="muted">← Jobs</Link><h1>Conversion job</h1><div className="card"><p><b>Status:</b> {job.status}</p><p><b>Preset:</b> {job.preset}</p><p><b>Source images:</b> {job.source_image_count}</p><p><b>Output files:</b> {job.output_file_count}</p>{job.error_message && <p className="alert error">{job.error_message}</p>}{job.status === 'completed' && signedUrl && <a className="btn" href={signedUrl}>Download ZIP</a>}{['queued','processing'].includes(job.status) && <p className="alert">Your job is running in the queue. This page refreshes automatically.</p>}</div></main>;
}
