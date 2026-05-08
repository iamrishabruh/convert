'use client';
import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';

type AdminJob = {
  id: string;
  user_id: string;
  preset: string;
  status: string;
  source_image_count: number;
  output_file_count: number;
  retry_count: number;
  error_message?: string | null;
  created_at: string;
  started_at?: string | null;
  completed_at?: string | null;
};

export function AdminJobsClient() {
  const [jobs, setJobs] = useState<AdminJob[]>([]);
  const [message, setMessage] = useState('Loading...');

  useEffect(() => {
    async function load() {
      const supabase = createBrowserSupabase();
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        window.location.href = '/login';
        return;
      }
      const res = await fetch('/api/admin/jobs', { headers: { authorization: `Bearer ${data.session.access_token}` } });
      const json = await res.json();
      if (!res.ok) {
        setMessage(json.error || 'Admin access required');
        return;
      }
      setJobs(json.jobs || []);
      setMessage('');
    }
    load();
  }, []);

  return (
    <div className="card overflow-x-auto">
      <h1 className="text-3xl font-black">Admin jobs</h1>
      {message && <p className="mt-4 text-slate-300">{message}</p>}
      <table className="mt-6 min-w-full text-left text-sm">
        <thead className="text-slate-400"><tr><th className="p-2">Created</th><th className="p-2">User</th><th className="p-2">Preset</th><th className="p-2">Status</th><th className="p-2">Counts</th><th className="p-2">Retries</th><th className="p-2">Error</th></tr></thead>
        <tbody>
          {jobs.map((job) => (
            <tr key={job.id} className="border-t border-line align-top">
              <td className="p-2 whitespace-nowrap">{new Date(job.created_at).toLocaleString()}</td>
              <td className="p-2 font-mono text-xs">{job.user_id}</td>
              <td className="p-2">{job.preset}</td>
              <td className="p-2">{job.status}</td>
              <td className="p-2">{job.source_image_count} in / {job.output_file_count || 0} out</td>
              <td className="p-2">{job.retry_count || 0}</td>
              <td className="p-2 max-w-xs text-red-200">{job.error_message}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
