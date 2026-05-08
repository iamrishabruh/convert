import sharp from 'sharp';
import { OutputSpec } from '@/lib/presets';

export function extForFormat(format: OutputSpec['format']) {
  if (format === 'jpeg') return 'jpg';
  return format;
}

function watermarkSvg(text: string, width: number, height: number) {
  const safe = text.replace(/[<>&]/g, '');
  const fontSize = Math.max(28, Math.floor(width / 32));
  return Buffer.from(`
  <svg width="${width}" height="${height}">
    <rect x="${Math.floor(width * 0.55)}" y="${height - fontSize * 2.3}" width="${Math.floor(width * 0.42)}" height="${fontSize * 1.6}" rx="18" fill="rgba(0,0,0,0.45)"/>
    <text x="${Math.floor(width * 0.76)}" y="${height - fontSize * 1.15}" text-anchor="middle" font-family="Arial, sans-serif" font-size="${fontSize}" fill="white" font-weight="700">${safe}</text>
  </svg>`);
}

export async function transformImage(input: Buffer, spec: OutputSpec, watermarkText?: string) {
  let img = sharp(input, { failOn: 'none' }).rotate().resize({ width: spec.width, height: spec.height, fit: spec.fit, withoutEnlargement: false }).withMetadata({ orientation: 1 });
  if (spec.watermark && watermarkText) {
    img = img.composite([{ input: watermarkSvg(watermarkText, spec.width, spec.height), gravity: 'southeast' }]);
  }
  if (spec.format === 'jpeg') return img.jpeg({ quality: spec.quality, mozjpeg: true }).toBuffer();
  if (spec.format === 'png') return img.png({ quality: spec.quality }).toBuffer();
  return img.webp({ quality: spec.quality }).toBuffer();
}

export async function createSideBySide(before: Buffer, after: Buffer, label = 'Before / After', watermarkText?: string) {
  const w = 1080; const h = 1080;
  const left = await sharp(before, { failOn: 'none' }).rotate().resize({ width: 540, height: 940, fit: 'cover' }).jpeg({ quality: 88 }).toBuffer();
  const right = await sharp(after, { failOn: 'none' }).rotate().resize({ width: 540, height: 940, fit: 'cover' }).jpeg({ quality: 88 }).toBuffer();
  const overlay = Buffer.from(`<svg width="${w}" height="${h}">
    <rect width="${w}" height="${h}" fill="#0b0f1d"/>
    <text x="270" y="55" text-anchor="middle" font-family="Arial" font-size="34" fill="white" font-weight="800">BEFORE</text>
    <text x="810" y="55" text-anchor="middle" font-family="Arial" font-size="34" fill="white" font-weight="800">AFTER</text>
    <text x="540" y="1040" text-anchor="middle" font-family="Arial" font-size="28" fill="white" font-weight="700">${label.replace(/[<>&]/g,'')}</text>
    ${watermarkText ? `<text x="1040" y="1038" text-anchor="end" font-family="Arial" font-size="22" fill="rgba(255,255,255,.7)">${watermarkText.replace(/[<>&]/g,'')}</text>` : ''}
  </svg>`);
  return sharp({ create: { width: w, height: h, channels: 4, background: '#0b0f1d' } })
    .composite([{ input: overlay, left: 0, top: 0 }, { input: left, left: 0, top: 80 }, { input: right, left: 540, top: 80 }])
    .jpeg({ quality: 90, mozjpeg: true }).toBuffer();
}
