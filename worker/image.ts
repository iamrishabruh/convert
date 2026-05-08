import sharp from 'sharp';
import { OutputSpec } from '@/lib/presets';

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
 * Returns the Convert logo as a small inline SVG badge sized to ~11% of the reference width.
 * Uses the same logo geometry as public/convert-logo.svg.
 * Always much smaller than any output image — safe to composite regardless of fit mode.
 */
function convertLogoBadge(refWidth: number): Buffer {
  const size = Math.max(56, Math.min(140, Math.floor(refWidth * 0.11)));
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 500 500">` +
    `<rect width="500" height="500" fill="rgba(0,0,0,0.32)"/>` +
    `<path d="M58 217V341H181" stroke="#F0EEE8" stroke-width="18" stroke-linecap="square" fill="none"/>` +
    `<path d="M316 159H439V283" stroke="#F0EEE8" stroke-width="18" stroke-linecap="square" fill="none"/>` +
    `<text x="250" y="270" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" ` +
    `font-size="78" font-weight="900" letter-spacing="-6" fill="#F0EEE8">Convert</text>` +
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
 * - `logo`  : Convert logo badge stamped on EVERY output (free plan, force: true always).
 * - `text`  : Custom text badge stamped only on outputs where spec.watermark === true (paid plan).
 * - undefined: No watermark at all (paid plan, no custom text set).
 */
export type WatermarkOptions =
  | { type: 'logo' }               // Convert logo forced on all outputs
  | { type: 'text'; text: string } // custom text, only on spec.watermark outputs
  | undefined;

/**
 * Transforms a single image according to an OutputSpec and optional watermark.
 *
 * Watermark placement:
 *   - WatermarkOptions.type === 'logo'  → logo badge on EVERY output regardless of spec.watermark
 *   - WatermarkOptions.type === 'text'  → text badge only when spec.watermark === true
 *   - undefined                         → no watermark
 */
export async function transformImage(
  input: Buffer,
  spec: OutputSpec,
  watermark?: WatermarkOptions,
): Promise<Buffer> {
  const pipeline = sharp(input, { failOn: 'none' })
    .rotate()
    .resize({ width: spec.width, height: spec.height, fit: spec.fit, withoutEnlargement: false })
    .withMetadata({ orientation: 1 });

  const shouldWatermark =
    watermark?.type === 'logo' ||                           // always force logo
    (watermark?.type === 'text' && spec.watermark === true); // text only on flagged outputs

  if (shouldWatermark) {
    // Resize first so we know the actual pixel dimensions before compositing.
    // This prevents "composite must have same dimensions or smaller" with fit:'inside'.
    const resizedBuf = await pipeline.png().toBuffer();
    const meta       = await sharp(resizedBuf).metadata();
    const actualW    = meta.width  ?? spec.width;
    const actualH    = meta.height ?? spec.height;

    const badge =
      watermark!.type === 'logo'
        ? convertLogoBadge(actualW)
        : textWatermarkBadge((watermark as { type: 'text'; text: string }).text, actualW);

    // Read badge dimensions so we can place it with explicit padding from the corner
    const badgeMeta = await sharp(badge).metadata();
    const bw = badgeMeta.width  ?? 100;
    const bh = badgeMeta.height ?? 100;
    const pad = Math.max(12, Math.floor(actualW * 0.025)); // ~2.5% of width, min 12px

    const composited = sharp(resizedBuf)
      .composite([{
        input: badge,
        left: Math.max(0, actualW  - bw - pad),
        top:  Math.max(0, actualH  - bh - pad),
      }]);

    if (spec.format === 'jpeg') return composited.jpeg({ quality: spec.quality, mozjpeg: true }).toBuffer();
    if (spec.format === 'png')  return composited.png({ quality: spec.quality }).toBuffer();
    return composited.webp({ quality: spec.quality }).toBuffer();
  }

  if (spec.format === 'jpeg') return pipeline.jpeg({ quality: spec.quality, mozjpeg: true }).toBuffer();
  if (spec.format === 'png')  return pipeline.png({ quality: spec.quality }).toBuffer();
  return pipeline.webp({ quality: spec.quality }).toBuffer();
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
