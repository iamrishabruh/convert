import sharp from 'sharp';
import { OutputSpec } from '@/lib/presets';
import { LogoPosition, LogoScale } from '@/lib/plans';

export function extForFormat(format: OutputSpec['format']) {
  if (format === 'jpeg') return 'jpg';
  return format;
}

/** Throws a descriptive error if the buffer cannot be decoded by Sharp. */
export async function validateImageBuffer(buffer: Buffer, filename: string): Promise<void> {
  try {
    const meta = await sharp(buffer, { failOn: 'error' }).metadata();
    if (!meta.width || !meta.height) throw new Error('No dimensions found');
    if (meta.width < 100 || meta.height < 100) {
      throw new Error(`Image is too small (${meta.width}×${meta.height}px). Minimum is 100×100px.`);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('HEIC') || msg.includes('heif') || msg.includes('heic')) {
      throw new Error(`"${filename}": HEIC/HEIF decoding is not available in this runtime. Export as JPG, PNG, or WebP from Photos or your camera app and re-upload.`);
    }
    if (msg.includes('Input file is missing') || msg.includes('Input file contains unsupported image format')) {
      throw new Error(`"${filename}": Unreadable image file. Re-export as JPG or PNG and try again.`);
    }
    throw new Error(`"${filename}": Cannot decode image — ${msg}`);
  }
}

/**
 * Returns the Con-vrt logo as a small inline SVG badge sized relative to the
 * reference image width. Acts as a soft viral-loop element on every free-tier
 * output: brand wordmark on top, domain URL underneath.
 *
 * Layout:
 *   ┌──────────────────────────┐
 *   │  ⌐ Con-vrt  ¬             │  ← wordmark + bracket corners
 *   │      con-vrt.com          │  ← domain (smaller)
 *   └──────────────────────────┘
 *
 * Sizing: scales with image width but clamped so it never dominates.
 * Color:  dark translucent pill so it reads on both light and dark photos.
 */
function convertLogoBadge(refWidth: number): Buffer {
  // Badge is wide enough to fit the longer "con-vrt.com" line
  const h  = Math.max(46, Math.min(110, Math.floor(refWidth * 0.085)));
  const w  = Math.round(h * 3.2);
  const s  = Math.round(h * 0.22); // bracket stroke weight
  const b  = Math.round(h * 0.22); // bracket arm length
  const p  = Math.round(h * 0.16); // inner padding
  const fs1 = Math.round(h * 0.30); // wordmark font size
  const fs2 = Math.round(h * 0.18); // domain font size
  // Domain — read from env so it tracks any future rebrand. Strip protocol/path.
  const rawDomain = (process.env.NEXT_PUBLIC_SITE_URL || 'con-vrt.com')
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');

  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<rect width="${w}" height="${h}" rx="${Math.round(h * 0.12)}" fill="rgba(20,20,20,0.78)"/>` +
    // bottom-left bracket
    `<polyline points="${p + b},${h - p} ${p},${h - p} ${p},${h - p - b}" ` +
      `stroke="#F0EEE8" stroke-width="${s}" stroke-linecap="square" fill="none"/>` +
    // top-right bracket
    `<polyline points="${w - p - b},${p} ${w - p},${p} ${w - p},${p + b}" ` +
      `stroke="#F0EEE8" stroke-width="${s}" stroke-linecap="square" fill="none"/>` +
    // wordmark — slightly higher to make room for the URL line
    `<text x="${w / 2}" y="${h * 0.52}" text-anchor="middle" ` +
      `font-family="Arial,Helvetica,sans-serif" font-size="${fs1}" font-weight="800" ` +
      `letter-spacing="-0.5" fill="#F0EEE8">Con-vrt</text>` +
    // domain — smaller, slightly muted
    `<text x="${w / 2}" y="${h * 0.78}" text-anchor="middle" ` +
      `font-family="Arial,Helvetica,sans-serif" font-size="${fs2}" font-weight="500" ` +
      `letter-spacing="0.5" fill="rgba(240,238,232,0.78)">${rawDomain}</text>` +
    `</svg>`
  );
}

/**
 * Returns a small rectangular text badge SVG for paid custom watermarks.
 */
function textWatermarkBadge(text: string, refWidth: number): Buffer {
  const safe = text.replace(/[<>&"']/g, '').slice(0, 60);
  const fontSize = Math.max(16, Math.min(40, Math.floor(refWidth / 30)));
  const padX = Math.ceil(fontSize * 0.7);
  const padY = Math.ceil(fontSize * 0.45);
  const badgeW = Math.ceil(safe.length * fontSize * 0.58 + padX * 2);
  const badgeH = Math.ceil(fontSize + padY * 2);
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${badgeW}" height="${badgeH}">` +
    `<rect width="${badgeW}" height="${badgeH}" rx="${Math.floor(badgeH / 3)}" fill="rgba(0,0,0,0.55)"/>` +
    `<text x="${badgeW / 2}" y="${padY + fontSize * 0.82}" text-anchor="middle" ` +
    `font-family="Arial,Helvetica,sans-serif" font-size="${fontSize}" font-weight="700" fill="white">${safe}</text>` +
    `</svg>`
  );
}

/**
 * Watermark options passed to transformImage.
 *
 * - `logo`         : Convert logo badge stamped on EVERY output (free plan).
 * - `logo-custom`  : User's brand logo on outputs where spec.watermark === true (Business+/Pro).
 * - `text`         : Custom text badge on outputs where spec.watermark === true (paid plan).
 * - undefined      : No watermark at all (paid plan, no custom watermark set).
 */
export type WatermarkOptions =
  | { type: 'logo' }
  | {
      type: 'logo-custom';
      buffer: Buffer;
      position: LogoPosition;
      opacity: number;   // 0.30 – 1.00
      scale: LogoScale;
    }
  | { type: 'text'; text: string }
  | undefined;

/**
 * Resizes a user-uploaded brand logo so it sits ~`scale` of the reference width
 * and applies a uniform opacity multiplier on the alpha channel. Always returns
 * a PNG buffer with an alpha channel preserved.
 *
 * Scale → fraction of refWidth:
 *   small  = 8 %
 *   medium = 12 %
 *   large  = 18 %
 *
 * Implementation: we go straight to raw RGBA pixels and walk the alpha bytes.
 * Earlier revisions tried `extractChannel(3) → linear → joinChannel`, but
 * Sharp's `joinChannel` APPENDS a channel rather than replacing the existing
 * alpha — that produced 5-channel buffers and corrupted output. Direct pixel
 * manipulation is short, deterministic, and respects pre-existing transparency.
 */
export async function customLogoBadge(
  logoBuffer: Buffer,
  refWidth: number,
  opacity: number,
  scale: LogoScale,
): Promise<Buffer> {
  const fraction = scale === 'small' ? 0.08 : scale === 'large' ? 0.18 : 0.12;
  const targetWidth = Math.max(60, Math.min(Math.floor(refWidth * fraction), 800));
  const clamped = Math.max(0.30, Math.min(1.00, opacity));

  const sized = await sharp(logoBuffer, { failOn: 'none' })
    .resize({ width: targetWidth, withoutEnlargement: false })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = sized.info;
  if (channels !== 4) {
    // Defensive — `ensureAlpha()` should always give us 4 channels. If for
    // some reason it didn't (e.g. a future Sharp version), just return the
    // resized PNG without an opacity adjustment so we never crash a job.
    return sharp(logoBuffer, { failOn: 'none' })
      .resize({ width: targetWidth, withoutEnlargement: false })
      .png()
      .toBuffer();
  }

  // Copy out of Sharp's internal buffer before mutating; otherwise we'd
  // be poking bytes that Sharp may still be reading.
  const data = Buffer.from(sized.data);

  if (clamped < 0.999) {
    for (let i = 3; i < data.length; i += 4) {
      data[i] = Math.round(data[i] * clamped);
    }
  }

  return sharp(data, { raw: { width, height, channels: 4 } })
    .png()
    .toBuffer();
}

/**
 * Computes [left, top] for placing a `bw × bh` badge at the given corner of
 * an `actualW × actualH` canvas with `pad` pixels of margin from the edges.
 */
export function cornerCoords(
  position: LogoPosition,
  actualW: number,
  actualH: number,
  bw: number,
  bh: number,
  pad: number,
): { left: number; top: number } {
  const right  = Math.max(0, actualW - bw - pad);
  const bottom = Math.max(0, actualH - bh - pad);
  switch (position) {
    case 'top-left':     return { left: pad,   top: pad };
    case 'top-right':    return { left: right, top: pad };
    case 'bottom-left':  return { left: pad,   top: bottom };
    case 'bottom-right':
    default:             return { left: right, top: bottom };
  }
}

/**
 * Auto-enhance pipeline (Pro feature). Adds gentle brightness/contrast
 * normalisation and a light sharpen. Order matters: normalize first so
 * the brightness modulation doesn't blow out highlights.
 */
export function enhancePipeline(pipeline: sharp.Sharp): sharp.Sharp {
  return pipeline
    .normalize()
    .modulate({ brightness: 1.04 })
    .sharpen({ sigma: 0.8 });
}

/**
 * Optional knobs for transformImage that don't relate to watermarking.
 * Kept as a discrete options bag so future flags can be added without
 * adding more positional arguments. Existing callers passing only
 * (input, spec, watermark) keep working — every field is optional.
 */
export type TransformOptions = {
  /** Pro auto-enhance pass. Skipped automatically for `originals/`. */
  enhance?: boolean;
};

/**
 * Transforms a single image according to an OutputSpec and optional watermark.
 *
 * Watermark placement:
 *   - WatermarkOptions.type === 'logo'         → Convert logo on EVERY output
 *   - WatermarkOptions.type === 'logo-custom'  → user logo only when spec.watermark === true
 *   - WatermarkOptions.type === 'text'         → text badge only when spec.watermark === true
 *   - undefined                                 → no watermark
 *
 * Auto-enhance is applied AFTER .rotate() and BEFORE the resize step so that
 * histogram normalisation operates on the full source dynamic range, not on
 * a downscaled / cropped variant.
 */
export async function transformImage(
  input: Buffer,
  spec: OutputSpec,
  watermark?: WatermarkOptions,
  options?: TransformOptions,
): Promise<Buffer> {
  let pipeline = sharp(input, { failOn: 'none' }).rotate();
  if (options?.enhance) pipeline = enhancePipeline(pipeline);
  pipeline = pipeline
    .resize({ width: spec.width, height: spec.height, fit: spec.fit, withoutEnlargement: false })
    .withMetadata({ orientation: 1 });

  const shouldWatermark =
    watermark?.type === 'logo' ||
    ((watermark?.type === 'text' || watermark?.type === 'logo-custom') && spec.watermark === true);

  if (shouldWatermark && watermark) {
    // Resize first so we know the actual pixel dimensions before compositing.
    // This prevents "composite must have same dimensions or smaller" with fit:'inside'.
    const resizedBuf = await pipeline.png().toBuffer();
    const meta       = await sharp(resizedBuf).metadata();
    const actualW    = meta.width  ?? spec.width;
    const actualH    = meta.height ?? spec.height;

    let badge: Buffer;
    let position: LogoPosition = 'bottom-right';

    if (watermark.type === 'logo') {
      badge = convertLogoBadge(actualW);
    } else if (watermark.type === 'logo-custom') {
      badge = await customLogoBadge(watermark.buffer, actualW, watermark.opacity, watermark.scale);
      position = watermark.position;
    } else {
      badge = textWatermarkBadge(watermark.text, actualW);
    }

    const badgeMeta = await sharp(badge).metadata();
    const bw = badgeMeta.width  ?? 100;
    const bh = badgeMeta.height ?? 100;
    const pad = Math.max(12, Math.floor(actualW * 0.025)); // ~2.5% of width, min 12px
    const { left, top } = cornerCoords(position, actualW, actualH, bw, bh, pad);

    const composited = sharp(resizedBuf).composite([{ input: badge, left, top }]);

    if (spec.format === 'jpeg') return composited.jpeg({ quality: spec.quality, mozjpeg: true }).toBuffer();
    if (spec.format === 'png')  return composited.png({ quality: spec.quality }).toBuffer();
    return composited.webp({ quality: spec.quality }).toBuffer();
  }

  if (spec.format === 'jpeg') return pipeline.jpeg({ quality: spec.quality, mozjpeg: true }).toBuffer();
  if (spec.format === 'png')  return pipeline.png({ quality: spec.quality }).toBuffer();
  return pipeline.webp({ quality: spec.quality }).toBuffer();
}

/**
 * Composites the Convert logo badge onto an already-rendered image buffer.
 * Used to brand collage outputs for free-plan users where the standard
 * transformImage pipeline is not called.
 */
export async function applyLogoBadge(imageBuffer: Buffer): Promise<Buffer> {
  const meta   = await sharp(imageBuffer).metadata();
  const actualW = meta.width  ?? 1080;
  const actualH = meta.height ?? 1080;
  const badge   = convertLogoBadge(actualW);
  const badgeMeta = await sharp(badge).metadata();
  const bw  = badgeMeta.width  ?? 100;
  const bh  = badgeMeta.height ?? 100;
  const pad = Math.max(12, Math.floor(actualW * 0.025));
  return sharp(imageBuffer)
    .composite([{
      input: badge,
      left:  Math.max(0, actualW - bw - pad),
      top:   Math.max(0, actualH - bh - pad),
    }])
    .jpeg({ quality: 90, mozjpeg: true })
    .toBuffer();
}

/**
 * Creates a 1080×1080 side-by-side before/after collage.
 * Optionally stamps a text watermark in the bottom-right corner.
 */
export async function createSideBySide(
  before: Buffer,
  after: Buffer,
  label = 'Before / After',
  watermarkText?: string,
): Promise<Buffer> {
  const w = 1080; const h = 1080;
  const left  = await sharp(before, { failOn: 'none' }).rotate().resize({ width: 540, height: 940, fit: 'cover' }).jpeg({ quality: 88 }).toBuffer();
  const right = await sharp(after,  { failOn: 'none' }).rotate().resize({ width: 540, height: 940, fit: 'cover' }).jpeg({ quality: 88 }).toBuffer();
  const safeLabel = label.replace(/[<>&"']/g, '');
  const safeWm    = (watermarkText || '').replace(/[<>&"']/g, '');
  const overlay   = Buffer.from(
    `<svg width="${w}" height="${h}">` +
    `<rect width="${w}" height="${h}" fill="#0b0f1d"/>` +
    `<text x="270" y="55" text-anchor="middle" font-family="Arial" font-size="34" fill="white" font-weight="800">BEFORE</text>` +
    `<text x="810" y="55" text-anchor="middle" font-family="Arial" font-size="34" fill="white" font-weight="800">AFTER</text>` +
    `<text x="540" y="1052" text-anchor="middle" font-family="Arial" font-size="28" fill="white" font-weight="700">${safeLabel}</text>` +
    (safeWm ? `<text x="1050" y="1052" text-anchor="end" font-family="Arial" font-size="22" fill="rgba(255,255,255,.7)">${safeWm}</text>` : '') +
    `</svg>`
  );
  return sharp({ create: { width: w, height: h, channels: 4, background: '#0b0f1d' } })
    .composite([
      { input: overlay, left: 0, top: 0 },
      { input: left,    left: 0,   top: 80 },
      { input: right,   left: 540, top: 80 },
    ])
    .jpeg({ quality: 90, mozjpeg: true })
    .toBuffer();
}
