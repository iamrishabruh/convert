import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import { customLogoBadge } from '@/worker/image';

/**
 * Builds an opaque 200x80 red PNG that doubles as a stand-in for a brand
 * logo. Opaque-input is the case that originally exposed the
 * `extractChannel(3) → joinChannel` bug — `joinChannel` *appended* the
 * alpha channel rather than replacing it, producing 5-channel buffers.
 */
async function opaqueRedLogo(): Promise<Buffer> {
  return sharp({
    create: { width: 200, height: 80, channels: 3, background: { r: 200, g: 30, b: 30 } },
  })
    .png()
    .toBuffer();
}

/** Same dimensions, but already has a partial-alpha channel. */
async function semiTransparentLogo(): Promise<Buffer> {
  const data = Buffer.alloc(200 * 80 * 4);
  for (let i = 0; i < 200 * 80; i++) {
    data[i * 4 + 0] = 30;
    data[i * 4 + 1] = 30;
    data[i * 4 + 2] = 220;
    data[i * 4 + 3] = 180; // ~70% alpha
  }
  return sharp(data, { raw: { width: 200, height: 80, channels: 4 } }).png().toBuffer();
}

test('customLogoBadge emits a 4-channel RGBA PNG (regression: not 5 channels)', async () => {
  const logo = await opaqueRedLogo();
  const badge = await customLogoBadge(logo, 1080, 0.85, 'medium');
  const meta  = await sharp(badge).metadata();
  assert.equal(meta.channels, 4, 'expected RGBA output, not RGBA+extra-alpha');
  assert.equal(meta.format, 'png', 'badge must be a PNG so transparency survives compositing');
});

test('customLogoBadge produces different alpha at different opacity values', async () => {
  const logo = await opaqueRedLogo();
  const badgeFull = await customLogoBadge(logo, 1080, 1.0, 'medium');
  const badgeHalf = await customLogoBadge(logo, 1080, 0.5, 'medium');

  const fullPx = await sharp(badgeFull).raw().toBuffer({ resolveWithObject: true });
  const halfPx = await sharp(badgeHalf).raw().toBuffer({ resolveWithObject: true });

  assert.equal(fullPx.info.channels, 4);
  assert.equal(halfPx.info.channels, 4);
  assert.equal(fullPx.info.width, halfPx.info.width);

  // At opacity 1.0 a fully-opaque source pixel should still be alpha=255.
  assert.equal(fullPx.data[3], 255);
  // At opacity 0.5 the same source pixel should be ~127 (255 * 0.5 rounded).
  assert.ok(halfPx.data[3] >= 126 && halfPx.data[3] <= 128, `expected alpha ≈ 127 at 50% opacity, got ${halfPx.data[3]}`);
});

test('customLogoBadge clamps opacity to the [0.30, 1.00] range', async () => {
  const logo = await opaqueRedLogo();
  // 0.10 should clamp UP to 0.30
  const lowClamped = await customLogoBadge(logo, 1080, 0.10, 'medium');
  // 0.30 directly
  const at30       = await customLogoBadge(logo, 1080, 0.30, 'medium');
  // 0.99 / 1.5 should clamp DOWN to 1.00
  const above1     = await customLogoBadge(logo, 1080, 1.5,  'medium');

  const a = (await sharp(lowClamped).raw().toBuffer())[3];
  const b = (await sharp(at30).raw().toBuffer())[3];
  const c = (await sharp(above1).raw().toBuffer())[3];

  assert.equal(a, b, '0.10 should clamp to 0.30 and produce identical alpha');
  assert.equal(c, 255, '> 1.00 should clamp to 1.00 (alpha = 255)');
});

test('customLogoBadge respects pre-existing transparency (multiplies, never inflates)', async () => {
  const logo = await semiTransparentLogo();
  const badge = await customLogoBadge(logo, 1080, 1.0, 'medium');
  const px = (await sharp(badge).raw().toBuffer())[3];
  // Source had alpha=180. At opacity 1.0 we should preserve it (≈180), NOT
  // bump it to 255.
  assert.ok(px > 150 && px < 200, `expected alpha ≈ 180, got ${px}`);
});

test('customLogoBadge scale option changes the output width predictably', async () => {
  const logo = await opaqueRedLogo();
  const small  = await customLogoBadge(logo, 2000, 0.85, 'small');   //  8% of 2000 = 160px
  const medium = await customLogoBadge(logo, 2000, 0.85, 'medium');  // 12% of 2000 = 240px
  const large  = await customLogoBadge(logo, 2000, 0.85, 'large');   // 18% of 2000 = 360px

  const sw = (await sharp(small).metadata()).width!;
  const mw = (await sharp(medium).metadata()).width!;
  const lw = (await sharp(large).metadata()).width!;

  assert.ok(sw < mw && mw < lw, `expected small < medium < large, got ${sw}/${mw}/${lw}`);
  assert.ok(Math.abs(sw - 160) <= 4, `small width ≈ 160, got ${sw}`);
  assert.ok(Math.abs(mw - 240) <= 4, `medium width ≈ 240, got ${mw}`);
  assert.ok(Math.abs(lw - 360) <= 4, `large width ≈ 360, got ${lw}`);
});
