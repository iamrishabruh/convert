'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';

/**
 * Shared lightweight conversion tool used by every page under /tools/*.
 *
 * Two operating modes:
 *   1. **Fixed-dimension** — caller provides width/height; output is cropped/fit
 *      to those exact dimensions (e.g. Instagram Square 1080×1080).
 *   2. **Format-only** — caller leaves width/height undefined; we read the file's
 *      natural dimensions client-side and just change the format / quality
 *      (e.g. JPG → WebP, HEIC → JPG).
 *
 * All tools hit the existing /api/tools/resize endpoint so no new server code is
 * needed. Rate-limiting and HEIC handling are inherited automatically.
 */
export type SimpleToolConfig = {
  outputFormat: 'jpeg' | 'webp' | 'png';
  width?:   number;
  height?:  number;
  fit?:     'inside' | 'cover' | 'fill';
  quality?: number;
  fileSuffix: string;
  /** Plain-language explainer shown above the upload area */
  helper?: string;
  acceptHint?: string;
};

// iOS-safe accept attribute. Narrow MIME lists cause iOS Safari to hide HEIC
// photos from the picker; image/* + explicit HEIC extensions makes every
// camera-roll photo selectable.
const ACCEPT = 'image/*,.heic,.heif,.HEIC,.HEIF';
const MAX_BYTES = 20 * 1024 * 1024;

function fmtBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(2)} MB`;
}

function readImageDims(file: File): Promise<{ w: number; h: number } | null> {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload  = () => { resolve({ w: img.naturalWidth, h: img.naturalHeight }); URL.revokeObjectURL(url); };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
}

export function SimpleTool({ cfg }: { cfg: SimpleToolConfig }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file,    setFile]    = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dims,    setDims]    = useState<{ w: number; h: number } | null>(null);
  const [busy,    setBusy]    = useState(false);
  const [err,     setErr]     = useState('');
  const [out,     setOut]     = useState<{ name: string; size: string } | null>(null);
  const [over,    setOver]    = useState(false);

  const isFixed = !!(cfg.width && cfg.height);

  function reset() {
    setErr(''); setOut(null);
  }

  async function pickFile(f: File | null) {
    reset();
    if (!f) return;
    if (f.size > MAX_BYTES) { setErr(`File is ${(f.size / 1024 / 1024).toFixed(1)} MB — max 20 MB.`); return; }
    setFile(f);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(f));
    setDims(await readImageDims(f));
  }

  async function convert() {
    if (!file) return;
    reset(); setBusy(true);
    try {
      // Derive the dimensions we'll send to /api/tools/resize.
      // Fixed mode: use the configured w/h. Format mode: use the file's natural dimensions.
      const w = isFixed ? cfg.width!  : dims?.w;
      const h = isFixed ? cfg.height! : dims?.h;
      if (!w || !h) {
        setErr('Could not read image dimensions. Try a different file.');
        setBusy(false);
        return;
      }
      const fd = new FormData();
      fd.append('image',   file);
      fd.append('width',   String(w));
      fd.append('height',  String(h));
      fd.append('format',  cfg.outputFormat);
      fd.append('quality', String(cfg.quality ?? 88));
      fd.append('fit',     cfg.fit ?? (isFixed ? 'cover' : 'inside'));

      const res = await fetch('/api/tools/resize', { method: 'POST', body: fd });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setErr(j.error || `Conversion failed (HTTP ${res.status}).`);
        setBusy(false);
        return;
      }
      const blob = await res.blob();
      const ext  = cfg.outputFormat === 'jpeg' ? 'jpg' : cfg.outputFormat;
      const base = file.name.replace(/\.[^.]+$/, '') || 'image';
      const name = `${base}-${cfg.fileSuffix}.${ext}`;
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href = url; a.download = name; a.click();
      URL.revokeObjectURL(url);
      setOut({ name, size: fmtBytes(blob.size) });
    } catch {
      setErr('Network error. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Drop zone */}
      <div
        role="button"
        tabIndex={0}
        onDragOver={e => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); pickFile(e.dataTransfer.files?.[0] ?? null); }}
        onClick={() => fileRef.current?.click()}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') fileRef.current?.click(); }}
        className={`flex min-h-56 cursor-pointer flex-col items-center justify-center gap-3 border-2 border-dashed p-8 text-center transition-colors ${
          over ? 'border-paper bg-paper/10' : 'border-line bg-panel/30 hover:border-paper/50'
        }`}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="max-h-44 max-w-full object-contain" />
        ) : (
          <>
            <span className="text-3xl">⬆</span>
            <p className="text-base font-bold">Drop an image here, or <span className="underline">click to browse</span></p>
            <p className="text-xs text-muted">{cfg.acceptHint || 'JPG, PNG, WebP, HEIC · up to 20 MB'}</p>
          </>
        )}
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={e => pickFile(e.target.files?.[0] ?? null)}
        />
      </div>

      {file && (
        <p className="text-xs text-muted">
          <strong className="text-paper">{file.name}</strong>
          {dims && ` · ${dims.w} × ${dims.h}px`} · {fmtBytes(file.size)}
        </p>
      )}

      {cfg.helper && (
        <p className="text-xs text-muted">{cfg.helper}</p>
      )}

      <button type="button" onClick={convert} disabled={!file || busy} className="btn w-full py-4 text-base">
        {busy ? 'Converting…' : `Convert & Download${isFixed ? ` (${cfg.width}×${cfg.height})` : ''}`}
      </button>

      {err && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">{err}</div>
      )}
      {out && (
        <div className="border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          ✓ Downloaded <strong>{out.name}</strong> · {out.size}
        </div>
      )}

      {/* Free-plan / upsell footer — same on every tool, light touch */}
      <div className="border-t border-line pt-5 text-xs text-muted">
        Free, no account needed · 30 conversions/hour per IP. Need to process many photos at once? <Link href="/signup" className="font-bold text-paper underline hover:no-underline">Try Con-vrt free →</Link>
      </div>
    </div>
  );
}
