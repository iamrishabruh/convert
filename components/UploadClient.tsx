'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { saveActiveJob, loadActiveJob, clearActiveJob, TERMINAL_STATUSES } from '@/lib/active-job';

// TODO: add new presets here when they are added to lib/presets.ts
// Each entry is [presetKey, displayName] — key must match the key in PRESETS exactly.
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

// TODO: add a matching entry here for every new preset added to lib/presets.ts.
// Keys must match PRESETS keys. perImageOutputs must reflect the actual outputs[] array in presets.ts.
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

// Presets that use separate Before / After file inputs instead of a generic multi-file input.
// TODO: add new preset keys here when a new preset has supportsPairing: true in lib/presets.ts
const PAIRED_PRESETS = new Set(['contractors', 'beauty']);

export function UploadClient() {
  // Generic multi-file input (real_estate and any non-pairing presets)
  const [files, setFiles] = useState<FileList | null>(null);
  // Separate before/after inputs (contractors, beauty)
  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [afterFile,  setAfterFile]  = useState<File | null>(null);

  const [preset, setPreset] = useState('real_estate');
  const [businessName, setBusinessName] = useState('');
  const [watermarkText, setWatermarkText] = useState('');
  const [filenamePrefix, setFilenamePrefix] = useState('convert');
  const [job, setJob] = useState<JobStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [isLimitError, setIsLimitError] = useState(false);
  const [plan, setPlan] = useState<{ key: string; features: PlanFeatures } | null>(null);

  const isPaired = PAIRED_PRESETS.has(preset);

  // On mount: restore any in-progress or recently finished job from localStorage
  useEffect(() => {
    const stored = loadActiveJob();
    if (stored) setJob(stored);
  }, []);

  // Poll while job is non-terminal; keep localStorage in sync with every update
  useEffect(() => {
    if (!job || TERMINAL_STATUSES.has(job.status)) return;
    const timer = setInterval(async () => {
      const supabase = createBrowserSupabase();
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      const res  = await fetch(`/api/jobs/${job.id}`, { headers: { authorization: `Bearer ${data.session.access_token}` } });
      const json = await res.json();
      if (res.ok && json.job) {
        setJob(json.job);
        saveActiveJob(json.job);
      }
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
    setLoading(true); setMessage(''); setIsLimitError(false); setJob(null);

    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    if (!data.session) { window.location.href = '/login'; return; }

    const form = new FormData();
    form.append('preset', preset);
    form.append('businessName', businessName);
    form.append('watermarkText', watermarkText);
    form.append('filenamePrefix', filenamePrefix || 'convert');

    if (isPaired) {
      if (!afterFile) { setLoading(false); setMessage('Upload an After image to continue.'); return; }
      form.append('afterImage', afterFile);
      if (beforeFile) form.append('beforeImage', beforeFile);
    } else {
      if (!files?.length) { setLoading(false); setMessage('Choose at least one image.'); return; }
      Array.from(files).forEach(f => form.append('images', f));
    }

    const res = await fetch('/api/jobs/create', { method: 'POST', headers: { authorization: `Bearer ${data.session.access_token}` }, body: form });
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setMessage(json.error || 'Failed to create job');
      setIsLimitError(res.status === 402);
      return;
    }
    saveActiveJob(json.job);
    setJob(json.job);
  }

  const canWatermark = plan?.features.watermarking;
  const canCustomPrefix = plan?.features.customFilenamePrefix;
  const hasFreeWatermark = plan?.features.convertWatermarkRequired;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <form onSubmit={submit} className="card space-y-0 divide-y divide-line">

        {/* Page title */}
        <div className="pb-5">
          <p className="eyebrow">New job</p>
          <h1 className="mt-2 text-3xl font-black tracking-[-0.05em]">Create image pack</h1>
          <p className="mt-1 text-sm text-muted">Upload photos → get a ZIP of platform-ready files.</p>
        </div>

        {/* Step 1 */}
        <div className="space-y-3 py-5">
          <p className="text-xs font-bold uppercase tracking-widest text-muted">Step 1 — Choose a preset</p>
          <label className="block">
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

        {/* Step 2 */}
        <div className="space-y-4 py-5">
          <p className="text-xs font-bold uppercase tracking-widest text-muted">Step 2 — Upload images</p>

          {isPaired ? (
            // Before/After paired inputs
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {/* After image — required, generates all standard outputs */}
                <div>
                  <label className="block">
                    <span className="mb-2 block text-sm font-bold">After image <span className="text-red-400">*</span></span>
                    <input
                      className="input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                      onChange={e => setAfterFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  <p className="mt-1 text-xs text-muted">
                    Required · generates all {PRESET_INFO[preset]?.perImageCount ?? 6} output files
                  </p>
                  {afterFile && (
                    <p className="mt-1 text-xs text-emerald-400">✓ {afterFile.name}</p>
                  )}
                </div>

                {/* Before image — optional, used only for the collage */}
                <div>
                  <label className="block">
                    <span className="mb-2 block text-sm font-bold text-muted">Before image <span className="text-muted text-xs font-normal">(optional)</span></span>
                    <input
                      className="input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                      onChange={e => setBeforeFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  <p className="mt-1 text-xs text-muted">
                    Optional · used only for the Before/After collage
                  </p>
                  {beforeFile && (
                    <p className="mt-1 text-xs text-emerald-400">✓ {beforeFile.name}</p>
                  )}
                </div>
              </div>

              {/* Output summary */}
              <div className="border border-line bg-panel/30 px-4 py-3 text-xs text-muted">
                {afterFile
                  ? beforeFile
                    ? <span>You&apos;ll get <strong className="text-paper">{(PRESET_INFO[preset]?.perImageCount ?? 6) + 1} output files</strong> — {PRESET_INFO[preset]?.perImageCount ?? 6} from your After image + 1 Before/After collage.</span>
                    : <span>You&apos;ll get <strong className="text-paper">{PRESET_INFO[preset]?.perImageCount ?? 6} output files</strong> from your After image. Add a Before image to also get the collage.</span>
                  : <span>Add an After image above to see your output count.</span>
                }
              </div>
            </div>
          ) : (
            // Standard multi-file input
            <label className="block">
              <input className="input" type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" onChange={e => setFiles(e.target.files)} />
              <span className="mt-1.5 block text-xs text-muted">
                JPG, PNG, WebP, or HEIC · max 15 MB per file
                {files?.length ? (
                  <> · <strong className="text-paper">{files.length} file{files.length !== 1 ? 's' : ''} selected</strong>
                    {PRESET_INFO[preset] && <> → ~{files.length * PRESET_INFO[preset].perImageCount} output files</>}
                  </>
                ) : null}
              </span>
            </label>
          )}
        </div>

        {/* Step 3 */}
        <div className="space-y-4 py-5">
          <p className="text-xs font-bold uppercase tracking-widest text-muted">Step 3 — Brand settings</p>
          <label className="block">
            <span className="mb-2 block text-sm text-muted">Business name</span>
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

        </div>{/* end step 3 */}

        {/* Notices + submit */}
        <div className="space-y-4 pt-5">
          {hasFreeWatermark && (
            <div className="border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              Free plan: outputs will include a &ldquo;Con-vrt&rdquo; watermark. <Link href="/app/billing" className="underline">Upgrade to remove it.</Link>
            </div>
          )}

          {message && (
            <div className={`px-4 py-3 text-sm border ${isLimitError ? 'border-amber-500/30 bg-amber-500/10 text-amber-200' : 'border-red-500/30 bg-red-500/10 text-red-300'}`}>
              {message}
              {isLimitError && <> <Link href="/app/billing" className="underline font-medium">Upgrade your plan →</Link></>}
            </div>
          )}

          <button className="btn w-full py-4 text-base" disabled={loading}>
            {loading ? '⏳ Uploading & queuing…' : '⚡ Generate ZIP'}
          </button>
        </div>
      </form>

      <aside className="space-y-4">
        <div className="card">
          <p className="eyebrow mb-3">Your ZIP</p>
          {!job && (
            <div className="space-y-3 text-center py-6 border border-dashed border-line">
              <p className="text-3xl">📦</p>
              <p className="text-sm font-bold">Nothing queued yet</p>
              <p className="text-xs text-muted">Complete the form and click &ldquo;Generate ZIP&rdquo; to start.</p>
            </div>
          )}
          {job && (
            <div className="space-y-4">
              <div className={`flex items-center gap-3 border px-4 py-3 ${
                job.status === 'completed' ? 'border-emerald-500/40 bg-emerald-500/10' :
                job.status === 'failed'    ? 'border-red-500/40 bg-red-500/10' :
                                             'border-line bg-panel/40'
              }`}>
                <StatusBadge status={job.status} />
                <div>
                  <p className="text-sm font-bold capitalize">{job.status}</p>
                  <p className="text-xs text-muted">Job ID: {job.id.slice(0, 8)}…</p>
                </div>
              </div>

              {job.status === 'queued' && (
                <p className="text-sm text-muted">In the queue — will start processing shortly.</p>
              )}
              {job.status === 'processing' && (
                <p className="text-sm text-muted animate-pulse">Building your folders and compressing the ZIP…</p>
              )}
              {job.error_message && (
                <div className="border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                  {job.error_message}
                </div>
              )}
              {job.status === 'completed' && job.zip_signed_url && (
                <a className="btn w-full text-center py-3" href={job.zip_signed_url} download>
                  ↓ Download ZIP
                </a>
              )}
              {job.status === 'failed' && (
                <button className="btn-secondary w-full" onClick={() => { clearActiveJob(); setJob(null); }}>Try again</button>
              )}
            </div>
          )}
        </div>

        <div className="card text-sm space-y-1">
          <p className="font-bold">Credits</p>
          <p className="text-muted">1 credit per source image processed. Output files in the ZIP do not consume extra credits. For Before/After presets, the Before image is free — only the After image costs a credit.</p>
          <p className="pt-2"><Link href="/app/jobs" className="underline hover:text-paper text-muted">View full job history →</Link></p>
        </div>

        <div className="card text-sm space-y-1">
          <p className="font-bold">File requirements</p>
          <ul className="space-y-1 text-muted mt-1">
            <li>· JPG, PNG, WebP, or HEIC</li>
            <li>· Max 15 MB per file</li>
            <li>· At least 1080 px wide recommended</li>
          </ul>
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
