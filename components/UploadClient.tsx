'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createBrowserSupabase } from '@/lib/supabase-browser';

const presetOptions = [
  ['real_estate', 'Real Estate Listing Pack'],
  ['contractors', 'Before/After Proof Pack'],
  ['beauty', 'Beauty Content Pack']
];

// 'exact' = cover fit (always exactly W×H). 'max' = inside fit (preserves aspect ratio, fits within W×H).
type OutputRow = { folder: string; size: string; fit: 'exact' | 'max'; format: string };
type PresetInfo = {
  perImageCount: number;
  perImageOutputs: OutputRow[];
  bonusOutputs: OutputRow[];
  recommendation: string;
  tip?: string;
};

const PRESET_INFO: Record<string, PresetInfo> = {
  real_estate: {
    perImageCount: 7,
    perImageOutputs: [
      { folder: '01-listing-ready-jpg',  size: '2048 × 1536', fit: 'max',   format: 'JPEG' },
      { folder: '02-website-webp',        size: '1600 × 1200', fit: 'max',   format: 'WebP' },
      { folder: '03-instagram-square',    size: '1080 × 1080', fit: 'exact', format: 'JPEG' },
      { folder: '04-instagram-story',     size: '1080 × 1920', fit: 'exact', format: 'JPEG' },
      { folder: '05-google-business',     size: '720 × 720',   fit: 'exact', format: 'JPEG' },
      { folder: '06-email-compressed',    size: '1200 × 900',  fit: 'max',   format: 'JPEG' },
      { folder: '07-watermarked',         size: '1600 × 1200', fit: 'max',   format: 'JPEG + watermark' },
    ],
    bonusOutputs: [
      { folder: 'originals',             size: 'original',    fit: 'max',   format: 'original file' },
    ],
    recommendation: 'Source images should be at least 2048px wide. Landscape (4:3) works best.',
  },
  contractors: {
    perImageCount: 6,
    perImageOutputs: [
      { folder: '01-google-business-posts', size: '720 × 720',   fit: 'exact', format: 'JPEG' },
      { folder: '02-facebook-posts',        size: '1200 × 630',  fit: 'exact', format: 'JPEG' },
      { folder: '03-instagram-feed',        size: '1080 × 1080', fit: 'exact', format: 'JPEG' },
      { folder: '04-instagram-story',       size: '1080 × 1920', fit: 'exact', format: 'JPEG' },
      { folder: '05-website-gallery',       size: '1400 × 1000', fit: 'max',   format: 'WebP' },
      { folder: '06-watermarked',           size: '1400 × 1000', fit: 'max',   format: 'JPEG + watermark' },
    ],
    bonusOutputs: [
      { folder: 'originals',              size: 'original',    fit: 'max',   format: 'original file' },
      { folder: '00-before-after-collages', size: '1080 × 1080', fit: 'exact', format: 'JPEG — requires 2 images' },
    ],
    recommendation: 'Source images should be at least 1080px wide.',
    tip: 'Upload 2 images (before first, then after) to also generate the side-by-side collage.',
  },
  beauty: {
    perImageCount: 6,
    perImageOutputs: [
      { folder: '01-instagram-feed',       size: '1080 × 1080', fit: 'exact', format: 'JPEG' },
      { folder: '02-instagram-story',      size: '1080 × 1920', fit: 'exact', format: 'JPEG' },
      { folder: '03-website-gallery',      size: '1400 × 1000', fit: 'max',   format: 'WebP' },
      { folder: '04-google-business',      size: '720 × 720',   fit: 'exact', format: 'JPEG' },
      { folder: '05-watermarked',          size: '1400 × 1000', fit: 'max',   format: 'JPEG + watermark' },
      { folder: '06-disclaimer-version',   size: '1080 × 1080', fit: 'exact', format: 'JPEG + watermark' },
    ],
    bonusOutputs: [
      { folder: 'originals',              size: 'original',    fit: 'max',   format: 'original file' },
      { folder: '00-before-after-collages', size: '1080 × 1080', fit: 'exact', format: 'JPEG — requires 2 images' },
    ],
    recommendation: 'Source images should be at least 1080px wide. Portrait orientation works well for stories.',
    tip: 'Upload 2 images (before first, then after) to also generate the side-by-side collage.',
  },
};

type JobStatus = { id: string; status: string; error_message?: string; zip_signed_url?: string | null };
type PlanFeatures = { savedBrandKits: boolean; customFilenamePrefix: boolean; watermarking: boolean; convertWatermarkRequired: boolean };

function LockedField({ label, reason, href }: { label: string; reason: string; href: string }) {
  return (
    <div>
      <span className="mb-2 block text-sm text-slate-300">{label}</span>
      <div className="input flex cursor-not-allowed items-center justify-between opacity-60">
        <span className="text-slate-500 text-sm">Locked</span>
        <span className="text-xs text-slate-500">🔒</span>
      </div>
      <p className="mt-1 text-xs text-slate-500">{reason} <Link href={href} className="underline hover:text-paper">Upgrade</Link></p>
    </div>
  );
}

export function UploadClient() {
  const [files, setFiles] = useState<FileList | null>(null);
  const [preset, setPreset] = useState('real_estate');
  const [businessName, setBusinessName] = useState('');
  const [watermarkText, setWatermarkText] = useState('');
  const [filenamePrefix, setFilenamePrefix] = useState('convert');
  const [job, setJob] = useState<JobStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [isLimitError, setIsLimitError] = useState(false);
  const [plan, setPlan] = useState<{ key: string; features: PlanFeatures } | null>(null);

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
    setLoading(true); setMessage(''); setIsLimitError(false); setJob(null);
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
    if (!res.ok) {
      setMessage(json.error || 'Failed to create job');
      setIsLimitError(res.status === 402);
      return;
    }
    setJob(json.job);
  }

  const canWatermark = plan?.features.watermarking;
  const canCustomPrefix = plan?.features.customFilenamePrefix;
  const hasFreeWatermark = plan?.features.convertWatermarkRequired;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <form onSubmit={submit} className="card space-y-5">
        <h1 className="text-3xl font-black">Create image pack</h1>

        <div>
          <label className="block">
            <span className="mb-2 block text-sm text-slate-300">Preset</span>
            <select className="input" value={preset} onChange={e => setPreset(e.target.value)}>
              {presetOptions.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
          </label>
          {PRESET_INFO[preset] && (() => {
            const info = PRESET_INFO[preset];
            return (
              <div className="mt-3 rounded-lg border border-line bg-panel/40 p-3 space-y-3">
                <p className="text-xs font-semibold text-slate-200">
                  {info.perImageCount} output files per source image
                </p>
                <div className="grid gap-1">
                  {info.perImageOutputs.map(o => (
                    <div key={o.folder} className="flex items-baseline gap-2 text-xs">
                      <span className="font-mono text-slate-500 shrink-0 w-52">{o.folder}/</span>
                      <span className="text-slate-300 shrink-0">
                        {o.fit === 'max' ? 'up to ' : ''}{o.size}
                      </span>
                      <span className="text-slate-500">{o.format}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-line pt-2 space-y-1">
                  <p className="text-xs text-slate-500 font-medium">Also included in ZIP:</p>
                  {info.bonusOutputs.map(o => (
                    <div key={o.folder} className="flex items-baseline gap-2 text-xs">
                      <span className="font-mono text-slate-600 shrink-0 w-52">{o.folder}/</span>
                      <span className="text-slate-500">{o.format}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-amber-300/80 pt-1">📐 {info.recommendation}</p>
                {info.tip && <p className="text-xs text-slate-400">💡 {info.tip}</p>}
              </div>
            );
          })()}
        </div>

        <label className="block">
          <span className="mb-2 block text-sm text-slate-300">Images</span>
          <input className="input" type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" onChange={e => setFiles(e.target.files)} />
          <span className="mt-1 block text-xs text-slate-500">JPG, PNG, WebP, or HEIC · max 15MB per file</span>
        </label>

        <label className="block">
          <span className="mb-2 block text-sm text-slate-300">Business name</span>
          <input className="input" value={businessName} onChange={e => setBusinessName(e.target.value)} placeholder="Apex Realty" />
        </label>

        <div className="grid gap-4 md:grid-cols-2">
          {canWatermark ? (
            <label>
              <span className="mb-2 block text-sm text-slate-300">Watermark text</span>
              <input className="input" value={watermarkText} onChange={e => setWatermarkText(e.target.value)} placeholder="@apexrealty" />
              <p className="mt-1 text-xs text-slate-500">Burned onto watermarked output files.</p>
            </label>
          ) : (
            <LockedField
              label="Watermark text"
              reason="Custom watermarking requires Starter or higher."
              href="/app/billing"
            />
          )}

          {canCustomPrefix ? (
            <label>
              <span className="mb-2 block text-sm text-slate-300">Filename prefix</span>
              <input className="input" value={filenamePrefix} onChange={e => setFilenamePrefix(e.target.value)} placeholder="apex-main-st" />
              <p className="mt-1 text-xs text-slate-500">Prefix added to every output filename.</p>
            </label>
          ) : (
            <LockedField
              label="Filename prefix"
              reason="Custom filename prefixes require Business or Pro."
              href="/app/billing"
            />
          )}
        </div>

        {hasFreeWatermark && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            Free plan: outputs will include a &ldquo;Converted with Convert&rdquo; watermark. <Link href="/app/billing" className="underline">Upgrade to remove it.</Link>
          </div>
        )}

        <button className="btn w-full" disabled={loading}>
          {loading ? 'Uploading & queuing...' : 'Generate ZIP'}
        </button>

        {message && (
          <div className={`rounded-lg px-4 py-3 text-sm ${isLimitError ? 'border border-amber-500/30 bg-amber-500/10 text-amber-200' : 'border border-red-500/30 bg-red-500/10 text-red-300'}`}>
            {message}
            {isLimitError && <> <Link href="/app/billing" className="underline font-medium">Upgrade your plan →</Link></>}
          </div>
        )}
      </form>

      <aside className="space-y-4">
        <div className="card">
          <h2 className="text-lg font-bold">Job status</h2>
          {!job && <p className="mt-3 text-sm text-slate-400">Submit a job to see status here.</p>}
          {job && (
            <div className="mt-4 space-y-3">
              <div className="flex items-center gap-2">
                <StatusBadge status={job.status} />
                <span className="text-sm capitalize text-slate-300">{job.status}</span>
              </div>
              {job.status === 'queued' && <p className="text-sm text-slate-400">Waiting for the worker to pick up your job…</p>}
              {job.status === 'processing' && <p className="text-sm text-slate-400">Building your output folders and ZIP…</p>}
              {job.error_message && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                  {job.error_message}
                </div>
              )}
              {job.status === 'completed' && job.zip_signed_url && (
                <a className="btn w-full text-center" href={job.zip_signed_url} download>Download ZIP</a>
              )}
              {job.status === 'failed' && (
                <button className="btn-secondary w-full" onClick={() => setJob(null)}>Try again</button>
              )}
            </div>
          )}
        </div>

        <div className="card text-sm text-slate-400 space-y-1">
          <p className="font-semibold text-slate-200">How credits work</p>
          <p>1 uploaded source image = 1 credit, regardless of how many output files are generated.</p>
          <p className="pt-1"><Link href="/app/jobs" className="underline hover:text-paper">View full job history →</Link></p>
        </div>
      </aside>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    queued: 'bg-slate-500',
    processing: 'bg-blue-500 animate-pulse',
    completed: 'bg-emerald-500',
    failed: 'bg-red-500',
    cancelled: 'bg-slate-600'
  };
  return <span className={`inline-block h-2.5 w-2.5 rounded-full ${colors[status] ?? 'bg-slate-500'}`} />;
}
