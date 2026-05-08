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
    // Map common Sharp/libvips error strings to friendly messages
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
 * Creates a small badge-sized SVG — never a full-image overlay.
 * Compositing a small SVG onto any image is always safe regardless of fit mode.
 */
function watermarkBadge(text: string, refWidth: number): Buffer {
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
    `font-family="Arial, Helvetica, sans-serif" font-size="${fontSize}" font-weight="700" fill="white">${safe}</text>` +
    `</svg>`
  );
}

export async function transformImage(input: Buffer, spec: OutputSpec, watermarkText?: string): Promise<Buffer> {
  const pipeline = sharp(input, { failOn: 'none' })
    .rotate()
    .resize({ width: spec.width, height: spec.height, fit: spec.fit, withoutEnlargement: false })
    .withMetadata({ orientation: 1 });

  if (spec.watermark && watermarkText) {
    // Resize first to a raw buffer, then query actual pixel dimensions before compositing.
    // This avoids the "composite must have same dimensions or smaller" error that occurs
    // when fit:'inside' produces output smaller than the spec dimensions.
    const resizedBuf = await pipeline.png().toBuffer();
    const meta = await sharp(resizedBuf).metadata();
    const actualW = meta.width ?? spec.width;

    const watermarked = sharp(resizedBuf)
      .composite([{ input: watermarkBadge(watermarkText, actualW), gravity: 'southeast' }]);

    if (spec.format === 'jpeg') return watermarked.jpeg({ quality: spec.quality, mozjpeg: true }).toBuffer();
    if (spec.format === 'png') return watermarked.png({ quality: spec.quality }).toBuffer();
    return watermarked.webp({ quality: spec.quality }).toBuffer();
  }

  if (spec.format === 'jpeg') return pipeline.jpeg({ quality: spec.quality, mozjpeg: true }).toBuffer();
  if (spec.format === 'png') return pipeline.png({ quality: spec.quality }).toBuffer();
  return pipeline.webp({ quality: spec.quality }).toBuffer();
}

export async function createSideBySide(
  before: Buffer, after: Buffer, label = 'Before / After', watermarkText?: string
): Promise<Buffer> {
  const w = 1080; const h = 1080;
  const left  = await sharp(before, { failOn: 'none' }).rotate().resize({ width: 540, height: 940, fit: 'cover' }).jpeg({ quality: 88 }).toBuffer();
  const right = await sharp(after,  { failOn: 'none' }).rotate().resize({ width: 540, height: 940, fit: 'cover' }).jpeg({ quality: 88 }).toBuffer();
  const safeLabel = label.replace(/[<>&"']/g, '');
  const safeWm = (watermarkText || '').replace(/[<>&"']/g, '');
  const overlay = Buffer.from(
    `<svg width="${w}" height="${h}">` +
    `<rect width="${w}" height="${h}" fill="#0b0f1d"/>` +
    `<text x="270" y="55" text-anchor="middle" font-family="Arial" font-size="34" fill="white" font-weight="800">BEFORE</text>` +
    `<text x="810" y="55" text-anchor="middle" font-family="Arial" font-size="34" fill="white" font-weight="800">AFTER</text>` +
    `<text x="540" y="1040" text-anchor="middle" font-family="Arial" font-size="28" fill="white" font-weight="700">${safeLabel}</text>` +
    (safeWm ? `<text x="1040" y="1038" text-anchor="end" font-family="Arial" font-size="22" fill="rgba(255,255,255,.7)">${safeWm}</text>` : '') +
    `</svg>`
  );
  return sharp({ create: { width: w, height: h, channels: 4, background: '#0b0f1d' } })
    .composite([{ input: overlay, left: 0, top: 0 }, { input: left, left: 0, top: 80 }, { input: right, left: 540, top: 80 }])
    .jpeg({ quality: 90, mozjpeg: true }).toBuffer();
}
