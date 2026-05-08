'use client';
import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';

const presetOptions = [
  ['real_estate', 'Real Estate Listing Pack'],
  ['contractors', 'Before/After Proof Pack'],
  ['beauty', 'Beauty Content Pack']
];

type JobStatus = { id: string; status: string; error_message?: string; zip_signed_url?: string | null };
type PlanFeatures = { savedBrandKits:boolean; customFilenamePrefix:boolean; watermarking:boolean; convertWatermarkRequired:boolean };

export function UploadClient() {
  const [files, setFiles] = useState<FileList | null>(null);
  const [preset, setPreset] = useState('real_estate');
  const [businessName, setBusinessName] = useState('');
  const [watermarkText, setWatermarkText] = useState('');
  const [filenamePrefix, setFilenamePrefix] = useState('convert');
  const [job, setJob] = useState<JobStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [plan, setPlan] = useState<{ key:string; features:PlanFeatures } | null>(null);

  useEffect(() => {
    if (!job || ['completed', 'failed'].includes(job.status)) return;
    const timer = setInterval(async () => {
      const supabase = createBrowserSupabase();
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      const res = await fetch(`/api/jobs/${job.id}`, { headers: { authorization: `Bearer ${data.session.access_token}` } });
      const json = await res.json();
      if (res.ok) setJob(json.job);
    }, 2500);
    return () => clearInterval(timer);
  }, [job]);

  useEffect(() => {
    async function prefillBrandKit() {
      const supabase = createBrowserSupabase();
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      const res = await fetch('/api/brand-kit', { headers: { authorization: `Bearer ${data.session.access_token}` } });
      const json = await res.json();
      if (!res.ok) return;
      setPlan(json.plan);
      if (json.brandKit) {
        setBusinessName(json.brandKit.business_name || '');
        setWatermarkText(json.brandKit.watermark_text || '');
        setFilenamePrefix(json.brandKit.filename_prefix || 'convert');
      }
    }
    prefillBrandKit();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!files?.length) return setMessage('Choose at least one image.');
    setLoading(true); setMessage(''); setJob(null);
    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    if (!data.session) { window.location.href = '/login'; return; }
    const form = new FormData();
    Array.from(files).forEach(f => form.append('images', f));
    form.append('preset', preset);
    form.append('businessName', businessName);
    form.append('watermarkText', watermarkText);
    form.append('filenamePrefix', filenamePrefix || 'convert');
    const res = await fetch('/api/jobs/create', { method: 'POST', headers: { authorization: `Bearer ${data.session.access_token}` }, body: form });
    const json = await res.json();
    setLoading(false);
    if (!res.ok) { setMessage(`${json.error || 'Failed to create job'}${res.status === 402 ? ' Visit Billing to upgrade.' : ''}`); return; }
    setJob(json.job);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <form onSubmit={submit} className="card space-y-5">
        <h1 className="text-3xl font-black">Create image pack</h1>
        <div className="rounded-xl border border-line bg-card/70 p-4 text-sm text-slate-300">
          <b className="text-white">What Convert does:</b> upload business photos once, choose a preset, and receive a ZIP organized into platform-ready folders. 1 uploaded source image = 1 credit.
        </div>
        <label className="block"><span className="mb-2 block text-sm text-slate-300">Preset</span><select className="input" value={preset} onChange={e=>setPreset(e.target.value)}>{presetOptions.map(([k,n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <label className="block"><span className="mb-2 block text-sm text-slate-300">Images</span><input className="input" type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e=>setFiles(e.target.files)} /><span className="mt-2 block text-xs text-slate-500">JPG, PNG, or WebP. HEIC/HEIF is disabled until the production image runtime is verified.</span></label>
        <div className="grid gap-4 md:grid-cols-3">
          <label><span className="mb-2 block text-sm text-slate-300">Business name</span><input className="input" value={businessName} onChange={e=>setBusinessName(e.target.value)} placeholder="Apex Realty" /></label>
          <label><span className="mb-2 block text-sm text-slate-300">Watermark text</span><input className="input" value={watermarkText} onChange={e=>setWatermarkText(e.target.value)} placeholder="@apexrealty" /></label>
          <label><span className="mb-2 block text-sm text-slate-300">Filename prefix</span><input className="input" value={filenamePrefix} onChange={e=>setFilenamePrefix(e.target.value)} placeholder="apex-main-st" /></label>
        </div>
        {plan && <p className="text-xs text-slate-400">Current plan: <b className="capitalize text-slate-200">{plan.key}</b>. {plan.features.convertWatermarkRequired ? 'Free jobs include a Convert watermark.' : 'Custom watermarking is enabled.'} {plan.features.customFilenamePrefix ? 'Custom filename prefixes are enabled.' : 'Custom filename prefixes require Business or Pro.'}</p>}
        <button className="btn" disabled={loading}>{loading ? 'Creating job...' : 'Generate ZIP'}</button>
        {message && <p className="text-sm text-red-300">{message} {message.includes('upgrade') && <a className="underline" href="/app/billing">Open Billing</a>}</p>}
      </form>
      <aside className="card h-fit">
        <h2 className="text-xl font-bold">Job status</h2>
        {!job && <p className="mt-3 text-slate-400">Your queued job will appear here.</p>}
        {job && <div className="mt-4 space-y-3">
          <p>Status: <span className="font-semibold capitalize">{job.status}</span></p>
          {job.status === 'queued' && <p className="text-sm text-slate-400">Waiting for the worker to pick up your job.</p>}
          {job.status === 'processing' && <p className="text-sm text-slate-400">Creating preset outputs and building your ZIP.</p>}
          {job.error_message && <p className="text-red-300">{job.error_message}</p>}
          {job.status === 'completed' && job.zip_signed_url && <a className="btn w-full" href={job.zip_signed_url}>Download ZIP</a>}
          {job.status !== 'completed' && <button className="btn-secondary w-full opacity-60" disabled>Download available when completed</button>}
        </div>}
      </aside>
    </div>
  );
}
