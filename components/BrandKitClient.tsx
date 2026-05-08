'use client';
import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';

type BrandKit = {
  business_name?: string | null;
  watermark_text?: string | null;
  filename_prefix?: string | null;
  updated_at?: string | null;
};

export function BrandKitClient() {
  const [brandKit, setBrandKit] = useState({ businessName: '', watermarkText: '', filenamePrefix: 'convert' });
  const [canSave, setCanSave] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  async function authHeaders() {
    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      window.location.href = '/login';
      return null;
    }
    return { authorization: `Bearer ${data.session.access_token}` };
  }

  useEffect(() => {
    async function load() {
      const headers = await authHeaders();
      if (!headers) return;
      const res = await fetch('/api/brand-kit', { headers });
      const json = await res.json();
      if (res.ok) {
        const kit = (json.brandKit || {}) as BrandKit;
        setBrandKit({
          businessName: kit.business_name || '',
          watermarkText: kit.watermark_text || '',
          filenamePrefix: kit.filename_prefix || 'convert'
        });
        setCanSave(Boolean(json.plan?.features?.savedBrandKits));
      } else {
        setMessage(json.error || 'Unable to load brand kit');
      }
      setLoading(false);
    }
    load();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage('Saving...');
    const headers = await authHeaders();
    if (!headers) return;
    const res = await fetch('/api/brand-kit', {
      method: 'PUT',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify(brandKit)
    });
    const json = await res.json();
    setMessage(res.ok ? 'Brand kit saved. Uploads will prefill these fields.' : json.error || 'Unable to save brand kit');
  }

  return (
    <form onSubmit={save} className="card mx-auto max-w-3xl space-y-5">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-glow">Business and Pro</p>
        <h1 className="mt-2 text-3xl font-black">Brand Kit</h1>
        <p className="mt-3 text-slate-300">Save reusable business name, watermark text, and filename prefix for future image packs. Logo uploads are coming soon.</p>
      </div>
      {loading ? <p className="text-slate-400">Loading...</p> : (
        <>
          {!canSave && <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100">Saved brand kits are included on Business and Pro plans. You can still enter these fields manually per upload.</div>}
          <label className="block"><span className="mb-2 block text-sm text-slate-300">Business name</span><input className="input" value={brandKit.businessName} onChange={(e) => setBrandKit((k) => ({ ...k, businessName: e.target.value }))} placeholder="Apex Realty" /></label>
          <label className="block"><span className="mb-2 block text-sm text-slate-300">Watermark text</span><input className="input" value={brandKit.watermarkText} onChange={(e) => setBrandKit((k) => ({ ...k, watermarkText: e.target.value }))} placeholder="@apexrealty" /></label>
          <label className="block"><span className="mb-2 block text-sm text-slate-300">Filename prefix</span><input className="input" value={brandKit.filenamePrefix} onChange={(e) => setBrandKit((k) => ({ ...k, filenamePrefix: e.target.value }))} placeholder="apex-main-st" /></label>
          <button className="btn" disabled={!canSave}>Save brand kit</button>
        </>
      )}
      {message && <p className="text-sm text-slate-300">{message}</p>}
    </form>
  );
}
