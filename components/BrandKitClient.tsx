'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { createBrowserSupabase } from '@/lib/supabase-browser';

type BrandKitData = {
  business_name?: string | null;
  watermark_text?: string | null;
  filename_prefix?: string | null;
  logo_path?: string | null;
  logo_position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | null;
  logo_opacity?: number | null;
  logo_scale?: 'small' | 'medium' | 'large' | null;
  logo_signed_url?: string | null;
  updated_at?: string | null;
};

type PlanFeatures = {
  savedBrandKits: boolean;
  customFilenamePrefix: boolean;
  customWatermarkLogo: boolean;
};

type LogoPos    = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
type LogoScale  = 'small' | 'medium' | 'large';

const POS_OPTIONS: Array<{ value: LogoPos; label: string }> = [
  { value: 'top-left',     label: '↖ Top-left' },
  { value: 'top-right',    label: '↗ Top-right' },
  { value: 'bottom-left',  label: '↙ Bottom-left' },
  { value: 'bottom-right', label: '↘ Bottom-right' },
];

const SCALE_OPTIONS: Array<{ value: LogoScale; label: string; hint: string }> = [
  { value: 'small',  label: 'Small',  hint: '~8 % of width' },
  { value: 'medium', label: 'Medium', hint: '~12 % of width' },
  { value: 'large',  label: 'Large',  hint: '~18 % of width' },
];

export function BrandKitClient() {
  const [businessName,   setBusinessName]   = useState('');
  const [watermarkText,  setWatermarkText]  = useState('');
  const [filenamePrefix, setFilenamePrefix] = useState('convert');
  const [logoUrl,        setLogoUrl]        = useState<string | null>(null);
  const [logoPath,       setLogoPath]       = useState<string | null>(null);
  const [logoPosition,   setLogoPosition]   = useState<LogoPos>('bottom-right');
  const [logoOpacity,    setLogoOpacity]    = useState<number>(0.85);
  const [logoScale,      setLogoScale]      = useState<LogoScale>('medium');

  const [features, setFeatures] = useState<PlanFeatures>({ savedBrandKits: false, customFilenamePrefix: false, customWatermarkLogo: false });
  const [message,  setMessage]  = useState('');
  const [loading,  setLoading]  = useState(true);
  const [logoBusy, setLogoBusy] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);

  async function authHeaders() {
    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      window.location.href = '/login';
      return null;
    }
    return { authorization: `Bearer ${data.session.access_token}` };
  }

  function applyBrandKit(kit: BrandKitData | null) {
    setBusinessName(kit?.business_name || '');
    setWatermarkText(kit?.watermark_text || '');
    setFilenamePrefix(kit?.filename_prefix || 'convert');
    setLogoPath(kit?.logo_path ?? null);
    setLogoUrl(kit?.logo_signed_url ?? null);
    setLogoPosition((kit?.logo_position as LogoPos) || 'bottom-right');
    setLogoOpacity(kit?.logo_opacity ?? 0.85);
    setLogoScale((kit?.logo_scale as LogoScale) || 'medium');
  }

  useEffect(() => {
    async function load() {
      const headers = await authHeaders();
      if (!headers) return;
      const res = await fetch('/api/brand-kit', { headers });
      const json = await res.json();
      if (res.ok) {
        applyBrandKit((json.brandKit || null) as BrandKitData | null);
        setFeatures({
          savedBrandKits:       Boolean(json.plan?.features?.savedBrandKits),
          customFilenamePrefix: Boolean(json.plan?.features?.customFilenamePrefix),
          customWatermarkLogo:  Boolean(json.plan?.features?.customWatermarkLogo),
        });
      } else {
        setMessage(json.error || 'Unable to load brand kit');
      }
      setLoading(false);
    }
    load();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage('Saving…');
    const headers = await authHeaders();
    if (!headers) return;
    const res = await fetch('/api/brand-kit', {
      method: 'PUT',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({
        businessName,
        watermarkText,
        filenamePrefix,
        ...(features.customWatermarkLogo ? { logoPosition, logoOpacity, logoScale } : {}),
      }),
    });
    const json = await res.json();
    setMessage(res.ok ? 'Brand kit saved.' : json.error || 'Unable to save brand kit');
  }

  async function uploadLogo(file: File) {
    setLogoBusy(true);
    setMessage('Uploading logo…');
    const headers = await authHeaders();
    if (!headers) { setLogoBusy(false); return; }
    const fd = new FormData();
    fd.append('logo', file);
    const res = await fetch('/api/brand-kit/logo', { method: 'POST', headers, body: fd });
    const json = await res.json();
    if (res.ok && json.logo) {
      setLogoPath(json.logo.path);
      setLogoUrl(json.logo.signed_url || null);
      setMessage('Logo uploaded.');
    } else {
      setMessage(json.error || 'Logo upload failed.');
    }
    setLogoBusy(false);
  }

  async function removeLogo() {
    if (!logoPath) return;
    setLogoBusy(true);
    setMessage('Removing logo…');
    const headers = await authHeaders();
    if (!headers) { setLogoBusy(false); return; }
    const res = await fetch('/api/brand-kit/logo', { method: 'DELETE', headers });
    const json = await res.json();
    if (res.ok) {
      setLogoPath(null);
      setLogoUrl(null);
      setMessage('Logo removed.');
    } else {
      setMessage(json.error || 'Logo removal failed.');
    }
    setLogoBusy(false);
  }

  return (
    <form onSubmit={save} className="card mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-glow">Business and Pro</p>
        <h1 className="mt-2 text-3xl font-black">Brand Kit</h1>
        <p className="mt-3 text-muted">
          Save reusable business name, watermark text, filename prefix, and a logo to stamp on your watermarked outputs.
        </p>
      </div>

      {loading ? (
        <p className="text-muted">Loading…</p>
      ) : (
        <>
          {!features.savedBrandKits && (
            <div className="border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-700">
              Saved brand kits are included on Business and Pro plans. You can still enter these fields manually per upload.{' '}
              <Link href="/app/billing" className="font-bold underline">Upgrade →</Link>
            </div>
          )}

          <label className="block">
            <span className="mb-2 block text-sm">Business name</span>
            <input className="input" value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Apex Realty" />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm">Watermark text</span>
            <input className="input" value={watermarkText} onChange={(e) => setWatermarkText(e.target.value)} placeholder="@apexrealty" />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm">Filename prefix</span>
            <input className="input" value={filenamePrefix} onChange={(e) => setFilenamePrefix(e.target.value)} placeholder="apex-main-st" />
          </label>

          {/* ── Logo watermarking (Business + Pro) ───────────────────────── */}
          {features.customWatermarkLogo ? (
            <div className="space-y-4 border-t border-line pt-5">
              <div>
                <p className="text-sm font-bold">Watermark logo</p>
                <p className="mt-1 text-xs text-muted">
                  PNG, WebP, or SVG · max 2 MB · stamped on every watermarked output.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
                <div className="flex aspect-square items-center justify-center overflow-hidden border border-dashed border-line bg-panel/40">
                  {logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logoUrl} alt="Brand logo" className="h-full w-full object-contain p-3" />
                  ) : (
                    <span className="text-xs text-muted">No logo yet</span>
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadLogo(f); }}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={logoBusy}
                    className="btn btn-sm w-full sm:w-auto"
                  >
                    {logoUrl ? 'Replace logo' : 'Upload logo'}
                  </button>
                  {logoUrl && (
                    <button
                      type="button"
                      onClick={removeLogo}
                      disabled={logoBusy}
                      className="btn-secondary btn-sm w-full sm:w-auto"
                    >
                      Remove logo
                    </button>
                  )}
                  <p className="text-xs text-muted">
                    Saved to a private bucket. Only your jobs can use it.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <label className="block">
                  <span className="mb-2 block text-sm">Position</span>
                  <select
                    className="input"
                    value={logoPosition}
                    onChange={(e) => setLogoPosition(e.target.value as LogoPos)}
                  >
                    {POS_OPTIONS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm">Opacity · {Math.round(logoOpacity * 100)}%</span>
                  <input
                    type="range"
                    min={0.30}
                    max={1.00}
                    step={0.05}
                    value={logoOpacity}
                    onChange={(e) => setLogoOpacity(Number(e.target.value))}
                    className="w-full"
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm">Size</span>
                  <select
                    className="input"
                    value={logoScale}
                    onChange={(e) => setLogoScale(e.target.value as LogoScale)}
                  >
                    {SCALE_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label} — {s.hint}</option>)}
                  </select>
                </label>
              </div>
            </div>
          ) : (
            <div className="border border-line bg-panel/40 p-4 text-sm">
              <p className="font-bold">Watermark logo · Business+</p>
              <p className="mt-1 text-muted">
                Upload your brokerage or business logo and we&rsquo;ll stamp it on every watermarked output.{' '}
                <Link href="/app/billing" className="font-bold underline">Upgrade →</Link>
              </p>
            </div>
          )}

          <button className="btn" disabled={!features.savedBrandKits}>Save brand kit</button>
        </>
      )}
      {message && <p className="text-sm text-muted">{message}</p>}
    </form>
  );
}
