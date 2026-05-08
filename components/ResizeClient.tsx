'use client';
import { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import { createBrowserSupabase } from '@/lib/supabase-browser';

const PRESETS = [
  { group: 'Social',        label: 'Instagram Square',    w: 1080, h: 1080 },
  { group: 'Social',        label: 'Instagram Story',      w: 1080, h: 1920 },
  { group: 'Social',        label: 'Instagram Landscape',  w: 1080, h: 566  },
  { group: 'Social',        label: 'Facebook Post',        w: 1200, h: 630  },
  { group: 'Social',        label: 'Facebook Cover',       w: 820,  h: 312  },
  { group: 'Social',        label: 'Google Business',      w: 720,  h: 720  },
  { group: 'Social',        label: 'X / Twitter Post',     w: 1200, h: 675  },
  { group: 'Real Estate',   label: 'MLS Listing',          w: 2048, h: 1536 },
  { group: 'Real Estate',   label: 'Email Header',         w: 1200, h: 900  },
  { group: 'Web',           label: 'Full HD',              w: 1920, h: 1080 },
  { group: 'Web',           label: 'HD',                   w: 1280, h: 720  },
  { group: 'Web',           label: 'Web Banner',           w: 1600, h: 900  },
];

const GROUPS = Array.from(new Set(PRESETS.map(p => p.group)));

function readImageDims(file: File): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { resolve({ w: img.naturalWidth, h: img.naturalHeight }); URL.revokeObjectURL(url); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read image dimensions')); };
    img.src = url;
  });
}

function fmtBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(2)} MB`;
}

type UserQuota = {
  plan: string;
  limitType: 'monthly' | 'hourly';
  limit: number;
  accessToken: string | null;
};

export function ResizeClient() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [origDims, setOrigDims] = useState<{ w: number; h: number } | null>(null);
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [lockAspect, setLockAspect] = useState(true);
  const [format, setFormat] = useState<'jpeg' | 'webp' | 'png'>('jpeg');
  const [quality, setQuality] = useState(85);
  const [fit, setFit] = useState<'inside' | 'cover' | 'fill'>('inside');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [limitType, setLimitType] = useState<'monthly' | 'hourly'>('hourly');
  const [lastOutput, setLastOutput] = useState<{ name: string; size: string } | null>(null);
  const [quota, setQuota] = useState<UserQuota | null>(null);

  useEffect(() => {
    async function loadQuota() {
      const supabase = createBrowserSupabase();
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      const { data: profile } = await supabase.from('profiles').select('plan').single();
      const plan = profile?.plan || 'free';
      // Determine limit type and value — mirrors logic in /api/tools/resize/route.ts
      const MONTHLY_LIMITS: Record<string, number> = { starter: 500, business: 2000, pro: 5000 };
      const monthly = MONTHLY_LIMITS[plan];
      setQuota({
        plan,
        limitType: monthly ? 'monthly' : 'hourly',
        limit: monthly ?? 30,
        accessToken: data.session.access_token
      });
    }
    loadQuota();
  }, []);

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setError('');
    setLastOutput(null);
    const url = URL.createObjectURL(f);
    setPreview(url);
    try {
      const dims = await readImageDims(f);
      setOrigDims(dims);
      setWidth(String(dims.w));
      setHeight(String(dims.h));
    } catch {
      setOrigDims(null);
      setWidth('');
      setHeight('');
    }
  }

  function onWidthChange(v: string) {
    setWidth(v);
    if (lockAspect && origDims && v && !isNaN(Number(v))) {
      const ratio = origDims.h / origDims.w;
      setHeight(String(Math.round(Number(v) * ratio)));
    }
  }

  function onHeightChange(v: string) {
    setHeight(v);
    if (lockAspect && origDims && v && !isNaN(Number(v))) {
      const ratio = origDims.w / origDims.h;
      setWidth(String(Math.round(Number(v) * ratio)));
    }
  }

  function applyPreset(w: number, h: number) {
    setWidth(String(w));
    if (lockAspect && origDims) {
      const ratio = origDims.h / origDims.w;
      setHeight(String(Math.round(w * ratio)));
    } else {
      setHeight(String(h));
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setLoading(true); setError(''); setLastOutput(null);

    const form = new FormData();
    form.append('image', file);
    form.append('width', width);
    form.append('height', height);
    form.append('format', format);
    form.append('quality', String(quality));
    form.append('fit', fit);

    const reqHeaders: Record<string, string> = {};
    if (quota?.accessToken) reqHeaders['authorization'] = `Bearer ${quota.accessToken}`;

    try {
      const res = await fetch('/api/tools/resize', { method: 'POST', headers: reqHeaders, body: form });
      const rem  = res.headers.get('X-RateLimit-Remaining');
      const type = res.headers.get('X-RateLimit-Type') as 'monthly' | 'hourly' | null;
      if (rem !== null) setRemaining(Number(rem));
      if (type) setLimitType(type);

      if (!res.ok) {
        const json = await res.json();
        setError(json.error || 'Resize failed.');
        return;
      }

      const blob = await res.blob();
      const ext = format === 'jpeg' ? 'jpg' : format;
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
      const filename = `${baseName}-${width}x${height}.${ext}`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename; a.click();
      URL.revokeObjectURL(url);
      setLastOutput({ name: filename, size: fmtBytes(blob.size) });
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-16 space-y-10">
      {/* Hero */}
      <div className="text-center space-y-3">
        <div className="badge mx-auto w-fit">Free tool · no account needed</div>
        <h1 className="text-4xl font-black md:text-5xl">Image Resizer</h1>
        <p className="text-slate-300 max-w-xl mx-auto">
          Resize any image to exact pixel dimensions or pick a platform preset. JPG, PNG, WebP, HEIC supported. {PRESETS.length} presets included. Up to 30 resizes/hour, free.
        </p>
      </div>

      <form onSubmit={onSubmit} className="grid gap-8 lg:grid-cols-[1fr_340px]">
        {/* Left column */}
        <div className="space-y-6">
          {/* Drop zone */}
          <div
            className="card flex min-h-48 cursor-pointer flex-col items-center justify-center gap-3 border-2 border-dashed text-center transition-colors hover:border-paper/40"
            onClick={() => fileRef.current?.click()}
          >
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="preview" className="max-h-48 max-w-full rounded object-contain" />
            ) : (
              <>
                <span className="text-3xl">🖼️</span>
                <p className="font-semibold">Click or drop an image here</p>
                <p className="text-xs text-slate-500">JPG · PNG · WebP · HEIC · GIF · TIFF · max 20MB</p>
              </>
            )}
            <input ref={fileRef} type="file" className="hidden" accept="image/*" onChange={onFileChange} />
          </div>

          {file && origDims && (
            <p className="text-xs text-slate-400">
              <b className="text-slate-200">{file.name}</b> · {origDims.w} × {origDims.h}px · {fmtBytes(file.size)}
            </p>
          )}

          {/* Dimensions */}
          <div className="space-y-3">
            <div className="flex items-center gap-4">
              <label className="flex-1">
                <span className="mb-1 block text-sm text-slate-300">Width (px)</span>
                <input className="input" type="number" min={1} max={8000} value={width} onChange={e => onWidthChange(e.target.value)} placeholder="e.g. 1080" required />
              </label>
              <button
                type="button"
                className={`mt-6 flex h-10 w-10 items-center justify-center rounded-lg border text-lg transition-colors ${lockAspect ? 'border-paper/40 bg-panel text-paper' : 'border-line text-slate-500'}`}
                onClick={() => setLockAspect(l => !l)}
                title={lockAspect ? 'Aspect ratio locked' : 'Aspect ratio unlocked'}
              >
                {lockAspect ? '🔒' : '🔓'}
              </button>
              <label className="flex-1">
                <span className="mb-1 block text-sm text-slate-300">Height (px)</span>
                <input className="input" type="number" min={1} max={8000} value={height} onChange={e => onHeightChange(e.target.value)} placeholder="e.g. 1080" required />
              </label>
            </div>
            <p className="text-xs text-slate-500">{lockAspect ? 'Aspect ratio locked — changing one dimension updates the other.' : 'Aspect ratio unlocked — set width and height independently.'}</p>
          </div>

          {/* Fit mode */}
          <div>
            <span className="mb-2 block text-sm text-slate-300">Resize mode</span>
            <div className="grid grid-cols-3 gap-2">
              {([
                ['inside', 'Fit inside', 'Shrinks to fit, no crop, no distortion'],
                ['cover',  'Crop to fill', 'Crops to exact dimensions'],
                ['fill',   'Stretch',      'Stretches to exact dimensions'],
              ] as const).map(([val, label, desc]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setFit(val)}
                  className={`rounded-xl border p-3 text-left text-xs transition-colors ${fit === val ? 'border-paper/40 bg-panel' : 'border-line text-slate-400 hover:border-paper/20'}`}
                >
                  <p className="font-semibold">{label}</p>
                  <p className="mt-0.5 text-slate-500">{desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Format + quality */}
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <span className="mb-2 block text-sm text-slate-300">Output format</span>
              <select className="input" value={format} onChange={e => setFormat(e.target.value as typeof format)}>
                <option value="jpeg">JPEG — smaller file, photos</option>
                <option value="webp">WebP — best compression</option>
                <option value="png">PNG — lossless, transparency</option>
              </select>
            </div>
            {format !== 'png' && (
              <div>
                <span className="mb-2 block text-sm text-slate-300">Quality — {quality}%</span>
                <input type="range" min={1} max={100} value={quality} onChange={e => setQuality(Number(e.target.value))} className="w-full accent-emerald-400" />
                <div className="mt-1 flex justify-between text-xs text-slate-500"><span>Smaller file</span><span>Higher quality</span></div>
              </div>
            )}
          </div>
        </div>

        {/* Right column — presets + action */}
        <div className="space-y-6">
          <div className="card space-y-4">
            <p className="text-sm font-bold">Platform presets</p>
            {GROUPS.map(group => (
              <div key={group}>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-widest text-slate-500">{group}</p>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.filter(p => p.group === group).map(p => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => applyPreset(p.w, p.h)}
                      className="rounded-lg border border-line px-2.5 py-1 text-xs text-slate-300 hover:border-paper/40 hover:text-paper transition-colors"
                    >
                      {p.label}
                      <span className="ml-1.5 text-slate-500">{p.w}×{p.h}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <button
              type="submit"
              className="btn w-full"
              disabled={loading || !file}
            >
              {loading ? 'Resizing…' : 'Resize & Download'}
            </button>

            {remaining !== null && (
              <p className="text-center text-xs text-slate-500">
                {remaining} {limitType === 'monthly' ? 'resizes remaining this month' : 'free resizes remaining this hour'}
              </p>
            )}
            {quota && quota.limitType === 'hourly' && (
              <p className="text-center text-xs text-slate-600">
                Free plan: {quota.limit}/hour.{' '}
                <Link href="/app/billing" className="text-emerald-400 underline">Upgrade for monthly quota.</Link>
              </p>
            )}

            {error && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}

            {lastOutput && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
                ✓ Downloaded <b>{lastOutput.name}</b> · {lastOutput.size}
              </div>
            )}
          </div>

          {/* Upsell */}
          <div className="card space-y-2 text-sm">
            <p className="font-semibold">Need more than resizing?</p>
            <p className="text-slate-400">Convert generates complete platform-ready image packs — social, listings, watermarked, Google Business — all from one upload.</p>
            <Link href="/signup" className="btn-secondary mt-2 block w-full text-center text-xs">Try Convert free →</Link>
          </div>
        </div>
      </form>
    </div>
  );
}
