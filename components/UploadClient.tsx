'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { saveActiveJob, loadActiveJob, clearActiveJob, TERMINAL_STATUSES } from '@/lib/active-job';

// ── Pack catalog (UI metadata) ────────────────────────────────────────────────
type PackKey = 'real_estate' | 'contractors' | 'beauty';

type PackCard = {
  key: PackKey;
  name: string;
  tagline: string;
  icon: string;
  outputCount: number;
  paired: boolean;
};

const PACKS: PackCard[] = [
  { key: 'real_estate', name: 'Real Estate Listing',  tagline: 'Listings, social, Google, email', icon: '🏠', outputCount: 7, paired: false },
  { key: 'contractors', name: 'Before / After Proof', tagline: 'Job-site proof for Google + social', icon: '🛠️', outputCount: 6, paired: true  },
  { key: 'beauty',      name: 'Beauty Content',       tagline: 'Salons, med-spas, treatment results', icon: '💅', outputCount: 6, paired: true  },
];

type OutputRow = { folder: string; size: string; fit: 'exact' | 'max'; format: string };
type PackInfo  = { perImageOutputs: OutputRow[]; bonusOutputs: OutputRow[]; recommendation: string; tip?: string };

const PACK_INFO: Record<PackKey, PackInfo> = {
  real_estate: {
    perImageOutputs: [
      { folder: '01-listing-ready-jpg',  size: '2048 × 1536', fit: 'max',   format: 'JPEG' },
      { folder: '02-website-webp',        size: '1600 × 1200', fit: 'max',   format: 'WebP' },
      { folder: '03-instagram-square',    size: '1080 × 1080', fit: 'exact', format: 'JPEG' },
      { folder: '04-instagram-story',     size: '1080 × 1920', fit: 'exact', format: 'JPEG' },
      { folder: '05-google-business',     size: '720 × 720',   fit: 'exact', format: 'JPEG' },
      { folder: '06-email-compressed',    size: '1200 × 900',  fit: 'max',   format: 'JPEG' },
      { folder: '07-watermarked',         size: '1600 × 1200', fit: 'max',   format: 'JPEG + watermark' },
    ],
    bonusOutputs: [{ folder: 'originals', size: 'original', fit: 'max', format: 'original file' }],
    recommendation: 'Source images should be at least 2048px wide. Landscape (4:3) works best.',
  },
  contractors: {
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
      { folder: '00-before-after-collages', size: '1080 × 1080', fit: 'exact', format: 'JPEG — needs both images' },
    ],
    recommendation: 'Source images should be at least 1080px wide.',
    tip: 'Add a Before image to also generate a side-by-side collage (free).',
  },
  beauty: {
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
      { folder: '00-before-after-collages', size: '1080 × 1080', fit: 'exact', format: 'JPEG — needs both images' },
    ],
    recommendation: 'Source images should be at least 1080px wide. Portrait works well for stories.',
    tip: 'Add a Before image to also generate a side-by-side collage (free).',
  },
};

// ── Constants matching the server ────────────────────────────────────────────
const ROOM_LABELS = ['exterior', 'living-room', 'kitchen', 'dining-room', 'bedroom', 'bathroom', 'office', 'garage', 'backyard', 'other'] as const;
type RoomLabel = typeof ROOM_LABELS[number];
const STAGEABLE_ROOMS = ['living-room', 'bedroom', 'dining-room', 'office', 'kitchen'] as const;
type StageableRoom = typeof STAGEABLE_ROOMS[number];
const STAGING_EXTRA_CREDITS = 4;

type JobStatus = { id: string; status: string; error_message?: string; zip_signed_url?: string | null };
type PlanFeatures = {
  savedBrandKits: boolean;
  customFilenamePrefix: boolean;
  watermarking: boolean;
  convertWatermarkRequired: boolean;
  customWatermarkLogo: boolean;
  coverPhotoSelection: boolean;
  perListingFolder: boolean;
  photoEnhancement: boolean;
  virtualStaging: boolean;
  manualRoomLabels: boolean;
  autoRoomDetection: boolean;
  maxNotifyRecipients: number;
};

type BrandKitInfo = {
  business_name?: string | null;
  watermark_text?: string | null;
  filename_prefix?: string | null;
  logo_path?: string | null;
  logo_signed_url?: string | null;
};

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const ACCEPT_TYPES = 'image/*,.heic,.heif,.HEIC,.HEIF';
const ACCEPTED_MIMES = new Set(['', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const ACCEPTED_EXTS  = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'];

function looksLikeAcceptedImage(f: File): boolean {
  if (ACCEPTED_MIMES.has(f.type)) return true;
  const lower = f.name.toLowerCase();
  return ACCEPTED_EXTS.some(ext => lower.endsWith(ext));
}
const fmtMB = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);

// ─────────────────────────────────────────────────────────────────────────────

export function UploadClient() {
  const [pack, setPack] = useState<PackKey>('real_estate');

  const [files, setFiles] = useState<File[]>([]);
  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [afterFile,  setAfterFile]  = useState<File | null>(null);

  // Brand
  const [businessName,   setBusinessName]   = useState('');
  const [watermarkText,  setWatermarkText]  = useState('');
  const [filenamePrefix, setFilenamePrefix] = useState('convert');
  const [useLogoWatermark, setUseLogoWatermark] = useState(false);

  // Per-job options
  const [listingLabel, setListingLabel] = useState('');
  // key = `${name}::${size}` for collision safety; value = room or 'cover'
  const [coverFileKey, setCoverFileKey] = useState<string | null>(null);
  const [enhance, setEnhance] = useState(false);
  const [stagedRooms, setStagedRooms] = useState<Record<string, StageableRoom>>({});
  const [roomLabels, setRoomLabels]   = useState<Record<string, RoomLabel>>({});
  const [autoDetectRooms, setAutoDetectRooms] = useState(true);

  // Email-the-ZIP
  const [notifyMe, setNotifyMe] = useState(true);
  const [notifyExtra, setNotifyExtra] = useState('');

  // Job lifecycle
  const [job, setJob]                 = useState<JobStatus | null>(null);
  const [loading, setLoading]         = useState(false);
  const [uploadPct, setUploadPct]     = useState<number | null>(null);
  const [message, setMessage]         = useState('');
  const [isLimitError, setIsLimitErr] = useState(false);

  // Plan + UI
  const [plan, setPlan]               = useState<{ key: string; features: PlanFeatures } | null>(null);
  const [brandKit, setBrandKit]       = useState<BrandKitInfo | null>(null);
  const [showBrandKit, setShowBrandKit] = useState(false);
  const [showOrganize, setShowOrganize] = useState(false);
  const [showPro, setShowPro]           = useState(false);
  const [showEmail, setShowEmail]       = useState(false);

  const meta     = PACKS.find(p => p.key === pack)!;
  const info     = PACK_INFO[pack];
  const isPaired = meta.paired;

  const fileKey = (f: File) => `${f.name}::${f.size}`;

  // Restore in-progress job
  useEffect(() => { const stored = loadActiveJob(); if (stored) setJob(stored); }, []);

  // Poll non-terminal jobs
  useEffect(() => {
    if (!job || TERMINAL_STATUSES.has(job.status)) return;
    const timer = setInterval(async () => {
      const supabase = createBrowserSupabase();
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      const res  = await fetch(`/api/jobs/${job.id}`, { headers: { authorization: `Bearer ${data.session.access_token}` } });
      const json = await res.json();
      if (res.ok && json.job) { setJob(json.job); saveActiveJob(json.job); }
    }, 2500);
    return () => clearInterval(timer);
  }, [job]);

  // Prefill from saved brand kit + plan features
  useEffect(() => {
    (async () => {
      const supabase = createBrowserSupabase();
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      const res  = await fetch('/api/brand-kit', { headers: { authorization: `Bearer ${data.session.access_token}` } });
      const json = await res.json();
      if (!res.ok) return;
      setPlan(json.plan);
      setBrandKit(json.brandKit);
      if (json.brandKit) {
        setBusinessName(json.brandKit.business_name || '');
        setWatermarkText(json.brandKit.watermark_text || '');
        setFilenamePrefix(json.brandKit.filename_prefix || 'convert');
        // Default: opt in to logo watermark if user has uploaded one
        if (json.brandKit.logo_path) setUseLogoWatermark(true);
      }
    })();
  }, []);

  // Switching packs clears any incompatible file selection + per-file state
  useEffect(() => {
    setMessage('');
    setCoverFileKey(null);
    setStagedRooms({});
    setRoomLabels({});
    if (isPaired) setFiles([]);
    else { setBeforeFile(null); setAfterFile(null); }
  }, [pack, isPaired]);

  function addFiles(list: FileList | File[] | null) {
    if (!list) return;
    const all = Array.from(list);
    const tooBig: string[] = [];
    const wrongType: string[] = [];
    const accepted: File[] = [];

    for (const f of all) {
      if (!looksLikeAcceptedImage(f)) { wrongType.push(f.name); continue; }
      if (f.size > MAX_FILE_BYTES)    { tooBig.push(`${f.name} (${fmtMB(f.size)} MB)`); continue; }
      accepted.push(f);
    }

    const errors: string[] = [];
    if (tooBig.length)    errors.push(`Too large (max 25 MB): ${tooBig.join(', ')}`);
    if (wrongType.length) errors.push(`Unsupported file type: ${wrongType.join(', ')}`);
    setMessage(errors.join(' · '));
    setIsLimitErr(false);

    if (!accepted.length) return;

    setFiles(prev => {
      const seen = new Set(prev.map(f => fileKey(f)));
      const fresh = accepted.filter(f => !seen.has(fileKey(f)));
      return [...prev, ...fresh];
    });
  }

  function validatePairedFile(f: File | null): File | null {
    if (!f) return null;
    if (!looksLikeAcceptedImage(f)) {
      setMessage(`Unsupported file type: ${f.name}`); setIsLimitErr(false); return null;
    }
    if (f.size > MAX_FILE_BYTES) {
      setMessage(`${f.name} is ${fmtMB(f.size)} MB — max is 25 MB.`); setIsLimitErr(false); return null;
    }
    setMessage('');
    return f;
  }

  function removeFile(idx: number) {
    setFiles(prev => {
      const removed = prev[idx];
      if (removed) {
        const k = fileKey(removed);
        if (coverFileKey === k) setCoverFileKey(null);
        if (stagedRooms[removed.name]) {
          setStagedRooms(s => { const n = { ...s }; delete n[removed.name]; return n; });
        }
        if (roomLabels[removed.name]) {
          setRoomLabels(s => { const n = { ...s }; delete n[removed.name]; return n; });
        }
      }
      return prev.filter((_, i) => i !== idx);
    });
  }

  function setCover(file: File) {
    if (!plan?.features.coverPhotoSelection) return;
    const k = fileKey(file);
    setCoverFileKey(prev => prev === k ? null : k);
  }

  function toggleStaging(file: File, room: StageableRoom | '') {
    setStagedRooms(prev => {
      const next = { ...prev };
      if (!room) delete next[file.name];
      else       next[file.name] = room;
      return next;
    });
  }

  function setRoomLabel(file: File, label: RoomLabel | '') {
    setRoomLabels(prev => {
      const next = { ...prev };
      if (!label) delete next[file.name];
      else        next[file.name] = label;
      return next;
    });
  }

  // ── Submit ──────────────────────────────────────────────────────────────
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setMessage(''); setIsLimitErr(false); setJob(null); setUploadPct(0);

    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    if (!data.session) { setLoading(false); setUploadPct(null); window.location.href = '/login'; return; }

    const form = new FormData();
    form.append('preset', pack);
    form.append('businessName', businessName);
    form.append('watermarkText', watermarkText);
    form.append('filenamePrefix', filenamePrefix || 'convert');
    if (plan?.features.customWatermarkLogo && useLogoWatermark && brandKit?.logo_path) {
      form.append('useLogoWatermark', 'true');
    }
    if (plan?.features.perListingFolder && listingLabel.trim()) {
      form.append('listingLabel', listingLabel.trim());
    }
    if (plan?.features.photoEnhancement && enhance) {
      form.append('enhance', 'true');
    }
    if (plan?.features.autoRoomDetection) {
      form.append('autoRoomDetect', autoDetectRooms ? 'true' : 'false');
    }

    // Build cover + per-file metadata
    const allFiles = isPaired ? (afterFile ? [afterFile] : []) : files;
    if (plan?.features.coverPhotoSelection) {
      if (isPaired && afterFile) {
        // Paired packs: the After image is always the cover (we say so in the
        // UI, this is the implementation). It still has to be a Business+
        // plan, hence the canCover gate above.
        form.append('coverFilename', afterFile.name);
      } else if (coverFileKey) {
        const target = allFiles.find(f => fileKey(f) === coverFileKey);
        if (target) form.append('coverFilename', target.name);
      }
    }

    if (plan?.features.virtualStaging) {
      const stagedNames: string[] = [];
      const stagedTypes: Record<string, StageableRoom> = {};
      for (const f of allFiles) {
        const room = stagedRooms[f.name];
        if (room) { stagedNames.push(f.name); stagedTypes[f.name] = room; }
      }
      if (stagedNames.length) {
        form.append('stagedFilenames', stagedNames.join(','));
        form.append('stagedRoomTypes', JSON.stringify(stagedTypes));
      }
    }

    if (plan?.features.manualRoomLabels) {
      const labels: Record<string, RoomLabel> = {};
      for (const f of allFiles) {
        const lbl = roomLabels[f.name];
        if (lbl) labels[f.name] = lbl;
      }
      if (Object.keys(labels).length) form.append('roomLabels', JSON.stringify(labels));
    }

    // Email-the-ZIP
    form.append('notifyMe', notifyMe ? 'true' : 'false');
    if (plan?.features.maxNotifyRecipients && notifyExtra.trim()) {
      form.append('notifyEmails', notifyExtra.trim());
    }

    if (isPaired) {
      if (!afterFile) { setLoading(false); setUploadPct(null); setMessage('Add an After image to continue.'); return; }
      form.append('afterImage', afterFile);
      if (beforeFile) form.append('beforeImage', beforeFile);
    } else {
      if (files.length === 0) { setLoading(false); setUploadPct(null); setMessage('Choose at least one image.'); return; }
      files.forEach(f => form.append('images', f));
    }

    try {
      const result = await new Promise<{ ok: boolean; status: number; body: { job?: JobStatus; error?: string } }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/jobs/create');
        xhr.setRequestHeader('authorization', `Bearer ${data.session!.access_token}`);
        xhr.timeout = 120_000;
        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) setUploadPct(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
        };
        xhr.upload.onload = () => setUploadPct(100);
        xhr.onload = () => {
          let parsed: { job?: JobStatus; error?: string } = {};
          try { parsed = JSON.parse(xhr.responseText); }
          catch { parsed = { error: `Server returned an unexpected response (HTTP ${xhr.status}).` }; }
          resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, body: parsed });
        };
        xhr.onerror   = () => reject(new Error('Network error. Check your connection and try again.'));
        xhr.ontimeout = () => reject(new Error('Upload timed out. Your connection may be slow — try again on Wi-Fi or with fewer images.'));
        xhr.onabort   = () => reject(new Error('Upload was cancelled.'));
        xhr.send(form);
      });

      if (!result.ok) {
        setMessage(result.body.error || `Failed to create job (HTTP ${result.status}).`);
        setIsLimitErr(result.status === 402);
        return;
      }
      const newJob = result.body.job;
      if (!newJob) { setMessage('Server did not return a job. Please try again.'); return; }
      saveActiveJob(newJob);
      setJob(newJob);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed. Please try again.';
      setMessage(msg);
      setIsLimitErr(false);
    } finally {
      setLoading(false);
      setUploadPct(null);
    }
  }

  const canWatermark     = plan?.features.watermarking;
  const canCustomPrefix  = plan?.features.customFilenamePrefix;
  const canCustomLogo    = plan?.features.customWatermarkLogo;
  const canCover         = plan?.features.coverPhotoSelection;
  const canListingFolder = plan?.features.perListingFolder;
  const canEnhance       = plan?.features.photoEnhancement;
  const canStaging       = plan?.features.virtualStaging;
  const canManualRooms   = plan?.features.manualRoomLabels;
  const canAutoRooms     = plan?.features.autoRoomDetection;
  const maxNotify        = plan?.features.maxNotifyRecipients ?? 0;
  const hasFreeWatermark = plan?.features.convertWatermarkRequired;

  // Summary numbers
  const allCreditFiles = isPaired ? (afterFile ? [afterFile] : []) : files;
  const stagedCount = canStaging ? allCreditFiles.filter(f => stagedRooms[f.name]).length : 0;
  const baseCredits = allCreditFiles.length;
  const totalCredits = baseCredits + stagedCount * STAGING_EXTRA_CREDITS;
  const outputCount = useMemo(() => {
    if (isPaired) return afterFile ? meta.outputCount + (beforeFile ? 1 : 0) : 0;
    return files.length * meta.outputCount;
  }, [isPaired, afterFile, beforeFile, files.length, meta.outputCount]);
  const ready = isPaired ? !!afterFile : files.length > 0;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      <form onSubmit={submit} className="space-y-10">

        {/* ── Header ─────────────────────────────────────────────────── */}
        <header>
          <h1 className="text-4xl font-black tracking-[-0.06em] md:text-5xl">Create an image pack</h1>
          <p className="mt-2 text-muted">Pick a pack, drop in your photos, and we&rsquo;ll send back a ready-to-use ZIP.</p>
        </header>

        {/* ── Step 1 — Pack picker ───────────────────────────────────── */}
        <section>
          <StepLabel n={1} title="Choose your pack" />
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {PACKS.map(p => {
              const active = p.key === pack;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setPack(p.key)}
                  className={`group flex flex-col items-start gap-2 border p-4 text-left transition-all ${
                    active ? 'border-paper bg-paper/10 shadow-[0_0_0_1px_rgba(240,238,232,0.6)_inset]' : 'border-line bg-panel/40 hover:border-paper/40 hover:bg-panel'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-2xl">{p.icon}</span>
                    <span className={`flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-bold ${active ? 'border-paper bg-paper text-ink' : 'border-line text-transparent'}`}>✓</span>
                  </div>
                  <p className="text-base font-black tracking-[-0.02em]">{p.name}</p>
                  <p className="text-xs text-muted">{p.tagline}</p>
                  <p className="mt-1 text-[11px] font-bold uppercase tracking-widest text-muted">
                    {p.outputCount} files / image{p.paired ? ' · paired' : ''}
                  </p>
                </button>
              );
            })}
          </div>

          <details className="mt-4 border border-line bg-panel/30 px-4 py-3">
            <summary className="cursor-pointer select-none text-sm font-bold text-paper">See exactly what&rsquo;s in this pack</summary>
            <div className="mt-3 grid gap-1.5">
              {info.perImageOutputs.map(o => (
                <div key={o.folder} className="flex items-baseline gap-3 text-xs">
                  <span className="w-52 shrink-0 truncate font-mono text-muted">{o.folder}/</span>
                  <span className="shrink-0">{o.fit === 'max' ? 'up to ' : ''}{o.size}</span>
                  <span className="text-muted">{o.format}</span>
                </div>
              ))}
              <div className="mt-2 border-t border-line pt-2">
                {info.bonusOutputs.map(o => (
                  <div key={o.folder} className="flex items-baseline gap-3 text-xs">
                    <span className="w-52 shrink-0 truncate font-mono text-muted">{o.folder}/</span>
                    <span className="text-muted">{o.format}</span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-amber-700">📐 {info.recommendation}</p>
              {info.tip && <p className="text-xs text-muted">💡 {info.tip}</p>}
            </div>
          </details>
        </section>

        {/* ── Step 2 — Upload ────────────────────────────────────────── */}
        <section>
          <StepLabel n={2} title={isPaired ? 'Upload your before & after' : 'Upload your photos'} />

          {/* Listing label — Business+ */}
          {(canListingFolder || canCover) && (
            <div className="mt-4">
              <Field label="Listing or project label (optional)" hint="Wraps every output folder so you can keep multiple listings separate inside the ZIP.">
                {canListingFolder ? (
                  <input
                    className="input"
                    value={listingLabel}
                    onChange={e => setListingLabel(e.target.value)}
                    placeholder="123-main-st"
                    maxLength={80}
                  />
                ) : (
                  <LockedInline reason="Available on Business+ for organising multi-listing workflows." />
                )}
              </Field>
            </div>
          )}

          {isPaired ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <PairedSlot
                role="after"
                required
                file={afterFile}
                onChange={f => { setAfterFile(validatePairedFile(f)); }}
                helper={`Generates all ${meta.outputCount} output files`}
              />
              <PairedSlot
                role="before"
                file={beforeFile}
                onChange={f => setBeforeFile(validatePairedFile(f))}
                helper="Optional · used for the collage only · free"
              />
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <Dropzone onDrop={addFiles} />
              {files.length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {files.map((f, i) => (
                    <FileTile
                      key={fileKey(f) + i}
                      file={f}
                      isCover={coverFileKey === fileKey(f)}
                      canCover={!!canCover}
                      stagedRoom={stagedRooms[f.name] ?? null}
                      canStage={!!canStaging}
                      manualLabel={roomLabels[f.name] ?? null}
                      autoLabelHint={!!canAutoRooms && autoDetectRooms}
                      canManualLabel={!!canManualRooms}
                      onRemove={() => removeFile(i)}
                      onCover={() => setCover(f)}
                      onStage={(r) => toggleStaging(f, r)}
                      onLabel={(l) => setRoomLabel(f, l)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tile-level hints for paired mode */}
          {isPaired && afterFile && (canCover || canStaging || canManualRooms) && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {canCover && (
                <div className="border border-line bg-panel/30 p-3">
                  <p className="text-xs text-muted">
                    The After image is automatically the cover for paired packs.
                  </p>
                </div>
              )}
              {(canStaging || canManualRooms) && (
                <div className="space-y-2 border border-line bg-panel/30 p-3">
                  {canManualRooms && (
                    <label className="block text-xs">
                      Room label
                      <select
                        className="input mt-1"
                        value={roomLabels[afterFile.name] ?? ''}
                        onChange={e => setRoomLabel(afterFile, e.target.value as RoomLabel | '')}
                      >
                        <option value="">{canAutoRooms && autoDetectRooms ? 'Auto-detect' : 'None'}</option>
                        {ROOM_LABELS.map(l => <option key={l} value={l}>{l}</option>)}
                      </select>
                    </label>
                  )}
                  {canStaging && (
                    <label className="block text-xs">
                      Virtual staging (5 credits)
                      <select
                        className="input mt-1"
                        value={stagedRooms[afterFile.name] ?? ''}
                        onChange={e => toggleStaging(afterFile, e.target.value as StageableRoom | '')}
                      >
                        <option value="">Off</option>
                        {STAGEABLE_ROOMS.map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </label>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* ── Step 3 — Brand settings (collapsible) ────────────────── */}
        <DisclosureSection
          n={3}
          title="Brand settings"
          subtitle="Watermark, business name, prefix, and logo"
          open={showBrandKit}
          onToggle={() => setShowBrandKit(s => !s)}
        >
          <Field label="Business name">
            <input className="input" value={businessName} onChange={e => setBusinessName(e.target.value)} placeholder="Apex Realty" />
          </Field>

          <div className="grid gap-4 md:grid-cols-2">
            {canWatermark ? (
              <Field label="Watermark text" hint="Burned onto the watermarked output files.">
                <input className="input" value={watermarkText} onChange={e => setWatermarkText(e.target.value)} placeholder="@apexrealty" />
              </Field>
            ) : (
              <LockedField label="Watermark text" reason="Custom watermarking requires Starter or higher." />
            )}

            {canCustomPrefix ? (
              <Field label="Filename prefix" hint="Prefix added to every output filename.">
                <input className="input" value={filenamePrefix} onChange={e => setFilenamePrefix(e.target.value)} placeholder="apex-main-st" />
              </Field>
            ) : (
              <LockedField label="Filename prefix" reason="Custom filename prefixes require Business or Pro." />
            )}
          </div>

          {/* Logo watermark toggle */}
          {canCustomLogo ? (
            brandKit?.logo_path ? (
              <label className="flex cursor-pointer items-start gap-3 border border-line bg-panel/30 p-3">
                <input type="checkbox" checked={useLogoWatermark} onChange={e => setUseLogoWatermark(e.target.checked)} className="mt-1" />
                <div className="text-sm">
                  <p className="font-bold">Use my brand logo on watermarked outputs</p>
                  <p className="text-muted">Replaces the text watermark with the logo from your <Link href="/app/brand-kit" className="underline">Brand Kit</Link>.</p>
                </div>
              </label>
            ) : (
              <div className="border border-line bg-panel/30 p-3 text-sm">
                <p className="font-bold">Logo watermarking</p>
                <p className="mt-1 text-muted">
                  Upload a logo in your <Link href="/app/brand-kit" className="underline">Brand Kit</Link> to stamp it on every watermarked output.
                </p>
              </div>
            )
          ) : (
            <LockedField label="Brand logo watermark" reason="Logo watermarking is available on Business and Pro." />
          )}
        </DisclosureSection>

        {/* ── Step 4 — Pro options (collapsible) ─────────────────────── */}
        <DisclosureSection
          n={4}
          title="Pro options"
          subtitle="Photo enhancement and virtual staging"
          open={showPro}
          onToggle={() => setShowPro(s => !s)}
        >
          {canEnhance ? (
            <label className="flex cursor-pointer items-start gap-3 border border-line bg-panel/30 p-3">
              <input type="checkbox" checked={enhance} onChange={e => setEnhance(e.target.checked)} className="mt-1" />
              <div className="text-sm">
                <p className="font-bold">Photo enhancement</p>
                <p className="text-muted">Automatically improves brightness, contrast, and sharpness on every output. Recommended for phone photos.</p>
              </div>
            </label>
          ) : (
            <LockedField label="Photo enhancement" reason="Auto brightness/contrast/sharpen — available on Pro." />
          )}

          {canAutoRooms ? (
            <label className="flex cursor-pointer items-start gap-3 border border-line bg-panel/30 p-3">
              <input type="checkbox" checked={autoDetectRooms} onChange={e => setAutoDetectRooms(e.target.checked)} className="mt-1" />
              <div className="text-sm">
                <p className="font-bold">Auto-detect rooms</p>
                <p className="text-muted">When a photo has no manual label, we use AI vision to guess the room and use it as the filename prefix (e.g. <code>kitchen-1-listing.jpg</code>).</p>
              </div>
            </label>
          ) : (
            <LockedField label="Auto room detection" reason="AI room detection — available on Pro." />
          )}

          {canStaging ? (
            <div className="border border-line bg-panel/30 p-3 text-sm">
              <p className="font-bold">Virtual staging</p>
              <p className="text-muted">Each photo with a "Stage this room" type costs <strong>5 credits</strong> instead of 1. Use the dropdown on each photo tile above.</p>
              {stagedCount > 0 && <p className="mt-2 text-amber-700">{stagedCount} photo{stagedCount === 1 ? '' : 's'} marked for staging — adds {stagedCount * STAGING_EXTRA_CREDITS} credits.</p>}
            </div>
          ) : (
            <LockedField label="Virtual staging" reason="AI virtual staging (~5 credits/photo) — available on Pro." />
          )}
        </DisclosureSection>

        {/* ── Step 5 — Email when ready ──────────────────────────────── */}
        <DisclosureSection
          n={5}
          title="Email when ready"
          subtitle={notifyMe ? `On — sends to your account email${maxNotify > 0 ? ` (+${maxNotify} more)` : ''}` : 'Off'}
          open={showEmail}
          onToggle={() => setShowEmail(s => !s)}
        >
          <label className="flex cursor-pointer items-start gap-3 border border-line bg-panel/30 p-3">
            <input type="checkbox" checked={notifyMe} onChange={e => setNotifyMe(e.target.checked)} className="mt-1" />
            <div className="text-sm">
              <p className="font-bold">Email me when the ZIP is ready</p>
              <p className="text-muted">A download link is sent to your account email. Link is valid for 7 days.</p>
            </div>
          </label>
          {maxNotify > 0 ? (
            <Field label={`Also email to (max ${maxNotify})`} hint="Comma-separated. Useful for assistants, partners, or VAs.">
              <input
                className="input"
                value={notifyExtra}
                onChange={e => setNotifyExtra(e.target.value)}
                placeholder="assistant@apexrealty.com, partner@example.com"
              />
            </Field>
          ) : (
            <LockedField label="Also email to (additional recipients)" reason="Available on Business and Pro." />
          )}
        </DisclosureSection>

        {/* ── Notices ────────────────────────────────────────────────── */}
        {hasFreeWatermark && (
          <div className="border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-700">
            Free plan: outputs include a &ldquo;Con-vrt&rdquo; watermark. <Link href="/app/billing" className="underline">Upgrade to remove it →</Link>
          </div>
        )}
        {message && (
          <div className={`px-4 py-3 text-sm border ${isLimitError ? 'border-amber-500/30 bg-amber-500/10 text-amber-700' : 'border-red-500/30 bg-red-500/10 text-red-700'}`}>
            {message}
            {isLimitError && <> <Link href="/app/billing" className="font-bold underline">Upgrade your plan →</Link></>}
          </div>
        )}

        {/* ── Submit ─────────────────────────────────────────────────── */}
        <div className="space-y-3 border-t border-line pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <span className="text-muted">
              {baseCredits === 0
                ? 'Add at least one image to continue.'
                : (
                  <>
                    You&rsquo;ll get <strong className="text-paper">{outputCount} output file{outputCount !== 1 ? 's' : ''}</strong> · {' '}
                    {stagedCount > 0
                      ? <>{baseCredits - stagedCount} × 1 credit + {stagedCount} × 5 credits (staged) = <strong className="text-paper">{totalCredits}</strong> credits</>
                      : <><strong className="text-paper">{totalCredits}</strong> credit{totalCredits !== 1 ? 's' : ''} used</>
                    }
                  </>
                )
              }
            </span>
          </div>
          <button className="btn w-full py-5 text-base disabled:cursor-not-allowed" disabled={loading || !ready}>
            {loading
              ? uploadPct === null ? 'Uploading…'
                : uploadPct < 100   ? `Uploading… ${uploadPct}%`
                                     : 'Queuing…'
              : !ready              ? 'Upload an image to continue'
                                    : `Generate ${outputCount} files →`}
          </button>
          {loading && uploadPct !== null && uploadPct < 100 && (
            <div className="h-1 w-full overflow-hidden bg-line">
              <div className="h-full bg-paper transition-[width] duration-200" style={{ width: `${uploadPct}%` }} />
            </div>
          )}
        </div>
      </form>

      {/* ── Sidebar ──────────────────────────────────────────────────── */}
      <aside className="space-y-4">
        <StatusCard job={job} onReset={() => { clearActiveJob(); setJob(null); }} />

        <div className="card text-sm">
          <p className="text-xs font-bold uppercase tracking-widest text-muted">Credits</p>
          <p className="mt-2 text-muted leading-6">
            1 credit per source image. Output files in the ZIP are free.
            {' '}For paired packs, the Before image is free — only the After image counts.
            {canStaging && <> Virtually-staged photos cost 5 credits each.</>}
          </p>
          <p className="mt-3"><Link href="/app/jobs" className="underline hover:text-paper text-muted">View full history →</Link></p>
        </div>

        <div className="card text-sm">
          <p className="text-xs font-bold uppercase tracking-widest text-muted">Files</p>
          <ul className="mt-2 space-y-1 text-muted">
            <li>· JPG, PNG, WebP, HEIC (iPhone)</li>
            <li>· Max 25 MB per file</li>
            <li>· At least 1080 px wide recommended</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}

// ── Subcomponents ───────────────────────────────────────────────────────────

function StepLabel({ n, title }: { n: number; title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-paper text-sm font-black">{n}</span>
      <h2 className="text-xl font-black tracking-[-0.03em]">{title}</h2>
    </div>
  );
}

function DisclosureSection({
  n, title, subtitle, open, onToggle, children,
}: { n: number; title: string; subtitle: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <section>
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between border border-line bg-panel/40 px-4 py-3 text-left transition-colors hover:bg-panel"
      >
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-muted">Step {n}</p>
          <p className="mt-0.5 text-sm font-bold">{title} <span className="font-normal text-muted">· {subtitle}</span></p>
        </div>
        <span className={`text-muted transition-transform ${open ? 'rotate-180' : ''}`}>▾</span>
      </button>
      {open && <div className="mt-3 space-y-4 border border-t-0 border-line bg-panel/20 p-5">{children}</div>}
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm">{label}</span>
      {children}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </label>
  );
}

function LockedField({ label, reason }: { label: string; reason: string }) {
  return (
    <div>
      <span className="mb-2 block text-sm">{label}</span>
      <div className="input flex cursor-not-allowed items-center justify-between opacity-60">
        <span className="text-sm text-muted">Locked</span>
        <span className="text-xs text-muted">🔒</span>
      </div>
      <p className="mt-1 text-xs text-muted">{reason} <Link href="/app/billing" className="underline hover:text-paper">Upgrade →</Link></p>
    </div>
  );
}

function LockedInline({ reason }: { reason: string }) {
  return (
    <div>
      <div className="input flex cursor-not-allowed items-center justify-between opacity-60">
        <span className="text-sm text-muted">Locked</span>
        <span className="text-xs text-muted">🔒</span>
      </div>
      <p className="mt-1 text-xs text-muted">{reason} <Link href="/app/billing" className="underline hover:text-paper">Upgrade →</Link></p>
    </div>
  );
}

function Dropzone({ onDrop }: { onDrop: (files: FileList | File[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={e => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={e => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) onDrop(e.dataTransfer.files); }}
      onClick={() => inputRef.current?.click()}
      className={`flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed px-6 py-12 text-center transition-colors ${
        over ? 'border-paper bg-paper/10' : 'border-line bg-panel/30 hover:border-paper/50 hover:bg-panel/50'
      }`}
    >
      <span className="text-3xl">⬆</span>
      <p className="text-base font-bold">Drop photos here, or <span className="underline">click to browse</span></p>
      <p className="text-xs text-muted">JPG, PNG, WebP, HEIC (iPhone) · up to 25 MB each · multiple files OK</p>
      <input ref={inputRef} type="file" multiple accept={ACCEPT_TYPES} className="hidden" onChange={e => { if (e.target.files) onDrop(e.target.files); }} />
    </div>
  );
}

function FileTile({
  file, isCover, canCover, stagedRoom, canStage,
  manualLabel, autoLabelHint, canManualLabel,
  onRemove, onCover, onStage, onLabel,
}: {
  file: File;
  isCover: boolean;
  canCover: boolean;
  stagedRoom: StageableRoom | null;
  canStage: boolean;
  manualLabel: RoomLabel | null;
  autoLabelHint: boolean;
  canManualLabel: boolean;
  onRemove: () => void;
  onCover: () => void;
  onStage: (r: StageableRoom | '') => void;
  onLabel: (l: RoomLabel | '') => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  return (
    <div className="group relative overflow-hidden border border-line bg-panel/40">
      <div className="relative aspect-square">
        {url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={file.name} className="h-full w-full object-cover" />
        )}

        {/* Cover star */}
        <button
          type="button"
          onClick={onCover}
          disabled={!canCover}
          aria-label={canCover ? (isCover ? 'Unmark cover' : 'Mark as cover') : 'Cover photo selection — Business+'}
          title={canCover ? (isCover ? 'Cover photo' : 'Mark as cover') : 'Cover photo selection · Business+'}
          className={`absolute left-1 top-1 flex h-7 w-7 items-center justify-center rounded-full text-sm transition-colors ${
            isCover ? 'bg-amber-500 text-ink' : 'bg-black/65 text-paper hover:bg-black'
          } ${canCover ? '' : 'cursor-not-allowed opacity-50'}`}
        >
          {isCover ? '★' : '☆'}
        </button>

        {/* Cover badge */}
        {isCover && (
          <span className="pointer-events-none absolute left-9 top-1.5 bg-amber-500 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-ink">
            Cover
          </span>
        )}

        {/* Stage badge */}
        {stagedRoom && (
          <span className="pointer-events-none absolute right-1 top-1 bg-purple-600 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-paper">
            staged · {stagedRoom}
          </span>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2 py-1.5">
          <p className="truncate text-[11px] text-paper">{file.name}</p>
          <p className="text-[10px] text-muted">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
        </div>

        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${file.name}`}
          className="absolute right-1 bottom-12 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-paper opacity-0 transition-opacity hover:bg-red-500 group-hover:opacity-100"
        >
          ×
        </button>
      </div>

      {/* Per-tile selectors (only show when there's something to gate ON) */}
      {(canManualLabel || canStage) && (
        <div className="space-y-1 border-t border-line bg-panel/40 p-2 text-[11px]">
          {canManualLabel && (
            <select
              className="input w-full !py-1 !text-[11px]"
              value={manualLabel ?? ''}
              onChange={e => onLabel(e.target.value as RoomLabel | '')}
              aria-label={`Room label for ${file.name}`}
            >
              <option value="">{autoLabelHint ? 'Room: auto' : 'Room: none'}</option>
              {ROOM_LABELS.map(l => <option key={l} value={l}>{l}</option>)}
            </select>
          )}
          {canStage && (
            <select
              className="input w-full !py-1 !text-[11px]"
              value={stagedRoom ?? ''}
              onChange={e => onStage(e.target.value as StageableRoom | '')}
              aria-label={`Virtual staging for ${file.name}`}
            >
              <option value="">Stage: off</option>
              {STAGEABLE_ROOMS.map(r => <option key={r} value={r}>Stage as {r} (+4 credits)</option>)}
            </select>
          )}
        </div>
      )}
    </div>
  );
}

function PairedSlot({
  role, required, file, onChange, helper,
}: {
  role: 'before' | 'after';
  required?: boolean;
  file: File | null;
  onChange: (f: File | null) => void;
  helper: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl]   = useState<string | null>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    if (!file) { setUrl(null); return; }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const isAfter = role === 'after';

  return (
    <div>
      <p className="mb-2 text-sm font-bold">
        {isAfter ? 'After' : 'Before'} image
        {required && <span className="ml-1 text-red-500">*</span>}
        {!required && <span className="ml-1 text-xs font-normal text-muted">(optional)</span>}
      </p>
      <div
        onDragOver={e => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) onChange(f); }}
        onClick={() => inputRef.current?.click()}
        className={`relative flex aspect-[4/3] cursor-pointer flex-col items-center justify-center overflow-hidden border-2 border-dashed text-center transition-colors ${
          over ? 'border-paper bg-paper/10' : file ? 'border-paper/60' : 'border-line bg-panel/30 hover:border-paper/50 hover:bg-panel/50'
        }`}
      >
        {url ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={role} className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onChange(null); }}
              aria-label="Remove image"
              className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-paper hover:bg-red-500"
            >×</button>
          </>
        ) : (
          <>
            <span className="text-2xl">⬆</span>
            <p className="mt-1 text-sm font-bold">Drop or click</p>
            <p className="mt-0.5 text-[11px] text-muted">JPG, PNG, WebP, HEIC</p>
          </>
        )}
        <input ref={inputRef} type="file" accept={ACCEPT_TYPES} className="hidden" onChange={e => onChange(e.target.files?.[0] ?? null)} />
      </div>
      <p className="mt-1.5 text-xs text-muted">{helper}</p>
    </div>
  );
}

function StatusCard({ job, onReset }: { job: JobStatus | null; onReset: () => void }) {
  if (!job) {
    return (
      <div className="card">
        <p className="text-xs font-bold uppercase tracking-widest text-muted">Your ZIP</p>
        <div className="mt-4 flex flex-col items-center gap-2 border border-dashed border-line py-8 text-center">
          <p className="text-3xl">📦</p>
          <p className="text-sm font-bold">Nothing queued yet</p>
          <p className="px-4 text-xs text-muted">Pick a pack and upload at least one image to get started.</p>
        </div>
      </div>
    );
  }

  const isCompleted = job.status === 'completed';
  const isFailed    = job.status === 'failed';

  return (
    <div className="card">
      <p className="text-xs font-bold uppercase tracking-widest text-muted">Your ZIP</p>
      <div className={`mt-4 flex items-center gap-3 border px-4 py-3 ${
        isCompleted ? 'border-emerald-500/40 bg-emerald-500/10' :
        isFailed    ? 'border-red-500/40 bg-red-500/10' :
                      'border-line bg-panel/40'
      }`}>
        <StatusDot status={job.status} />
        <div>
          <p className="text-sm font-bold capitalize">{job.status}</p>
          <p className="text-xs text-muted">Job {job.id.slice(0, 8)}…</p>
        </div>
      </div>

      {job.status === 'queued' && <p className="mt-3 text-sm text-muted">In the queue — processing starts shortly.</p>}
      {job.status === 'processing' && <p className="mt-3 text-sm text-muted animate-pulse">Building folders, compressing the ZIP…</p>}
      {job.error_message && <div className="mt-3 border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700">{job.error_message}</div>}
      {isCompleted && job.zip_signed_url && (
        <a className="btn mt-4 w-full text-center" href={job.zip_signed_url} download>↓ Download ZIP</a>
      )}
      {isFailed && (
        <button type="button" onClick={onReset} className="btn-secondary mt-4 w-full">Try again</button>
      )}
    </div>
  );
}

function StatusDot({ status }: { status: string }) {
  const colors: Record<string, string> = {
    queued:     'bg-slate-500',
    processing: 'bg-blue-500 animate-pulse',
    completed:  'bg-emerald-500',
    failed:     'bg-red-500',
    cancelled:  'bg-slate-600',
  };
  return <span className={`inline-block h-2.5 w-2.5 rounded-full ${colors[status] ?? 'bg-slate-500'}`} />;
}
