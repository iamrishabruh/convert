'use client';
import { useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';

export function RequestPresetClient() {
  const [form, setForm] = useState({
    businessType: '',
    platforms: '',
    weeklyImageVolume: '',
    requestedOutputs: '',
    email: ''
  });
  const [msg, setMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(k: string, v: string) {
    setForm(f => ({ ...f, [k]: v }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMsg('');
    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (data.session) headers.authorization = `Bearer ${data.session.access_token}`;
    const res  = await fetch('/api/preset-requests', { method: 'POST', headers, body: JSON.stringify(form) });
    const json = await res.json();
    setSubmitting(false);
    setMsg(res.ok
      ? '✓ Request received. We review high-signal workflow requests for new paid pack opportunities.'
      : json.error || 'Failed to submit. Try again.');
  }

  return (
    <form className="card mx-auto max-w-2xl space-y-5" onSubmit={submit}>
      <div className="text-center">
        <p className="eyebrow">Custom workflow intake</p>
        <h1 className="mt-2 text-3xl font-black tracking-[-0.05em]">Request a pack</h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted">
          Tell us the exact folders, sizes, and platforms your business needs. Strong requests help us prioritize new paid workflows.
        </p>
      </div>

      <label className="block">
        <span className="mb-2 block text-sm text-muted">Business type</span>
        <input className="input" placeholder="e.g. Roofing contractor" value={form.businessType} onChange={e => update('businessType', e.target.value)} required />
      </label>

      <label className="block">
        <span className="mb-2 block text-sm text-muted">Platforms you post to</span>
        <input className="input" placeholder="e.g. Instagram, Facebook, Google Business" value={form.platforms} onChange={e => update('platforms', e.target.value)} required />
      </label>

      <label className="block">
        <span className="mb-2 block text-sm text-muted">Images per week (optional)</span>
        <input className="input" placeholder="e.g. 20-30" value={form.weeklyImageVolume} onChange={e => update('weeklyImageVolume', e.target.value)} />
      </label>

      <label className="block">
        <span className="mb-2 block text-sm text-muted">What outputs do you need?</span>
        <textarea
          className="input min-h-32"
          placeholder="Include dimensions, folders, watermarks, filenames, or before/after layouts."
          value={form.requestedOutputs}
          onChange={e => update('requestedOutputs', e.target.value)}
          required
        />
      </label>

      <label className="block">
        <span className="mb-2 block text-sm text-muted">Email</span>
        <input className="input" placeholder="you@business.com" type="email" value={form.email} onChange={e => update('email', e.target.value)} required />
      </label>

      <button className="btn w-full py-4 text-base" disabled={submitting}>
        {submitting ? '⏳ Submitting…' : 'Submit pack request'}
      </button>

      {msg && (
        <p className={`text-sm ${msg.startsWith('✓') ? 'text-emerald-300' : 'text-red-300'}`}>
          {msg}
        </p>
      )}
    </form>
  );
}
