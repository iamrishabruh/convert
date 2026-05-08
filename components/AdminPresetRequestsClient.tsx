'use client';
import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';

type PresetRequest = {
  id: string;
  user_id?: string | null;
  business_type: string;
  platforms: string;
  weekly_image_volume?: string | null;
  requested_outputs: string;
  email: string;
  status: string;
  created_at: string;
};

const statuses = ['new', 'reviewing', 'planned', 'completed', 'rejected'];

export function AdminPresetRequestsClient() {
  const [requests, setRequests] = useState<PresetRequest[]>([]);
  const [message, setMessage] = useState('Loading...');
  const [token, setToken] = useState<string | null>(null);

  async function load() {
    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      window.location.href = '/login';
      return;
    }
    setToken(data.session.access_token);
    const res = await fetch('/api/admin/preset-requests', { headers: { authorization: `Bearer ${data.session.access_token}` } });
    const json = await res.json();
    if (!res.ok) {
      setMessage(json.error || 'Admin access required');
      return;
    }
    setRequests(json.presetRequests || []);
    setMessage('');
  }

  useEffect(() => { load(); }, []);

  async function updateStatus(id: string, status: string) {
    if (!token) return;
    const res = await fetch(`/api/admin/preset-requests/${id}`, {
      method: 'PATCH',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ status })
    });
    const json = await res.json();
    if (!res.ok) {
      setMessage(json.error || 'Unable to update status');
      return;
    }
    setRequests((rows) => rows.map((row) => row.id === id ? { ...row, status } : row));
  }

  return (
    <div className="card">
      <h1 className="text-3xl font-black">Preset requests</h1>
      {message && <p className="mt-4 text-slate-300">{message}</p>}
      <div className="mt-6 space-y-4">
        {requests.map((request) => (
          <div key={request.id} className="rounded-xl border border-line p-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-lg font-bold">{request.business_type}</p>
                <p className="text-sm text-slate-400">{request.email} · {new Date(request.created_at).toLocaleString()}</p>
              </div>
              <select className="input max-w-48" value={request.status} onChange={(e) => updateStatus(request.id, e.target.value)}>
                {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </div>
            <p className="mt-3 text-sm text-slate-300"><b>Platforms:</b> {request.platforms}</p>
            <p className="mt-2 text-sm text-slate-300"><b>Weekly volume:</b> {request.weekly_image_volume || 'Not provided'}</p>
            <p className="mt-2 text-sm text-slate-300"><b>Requested outputs:</b> {request.requested_outputs}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
