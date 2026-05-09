import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import { enhancePipeline, transformImage } from '@/worker/image';

/** Builds a deliberately dark, low-contrast 200x200 grey JPEG. */
async function darkSquareJpeg(): Promise<Buffer> {
  return sharp({
    create: { width: 200, height: 200, channels: 3, background: { r: 50, g: 50, b: 60 } },
  })
    .jpeg({ quality: 90 })
    .toBuffer();
}

test('enhancePipeline returns a Sharp pipeline that produces a different buffer', async () => {
  const src = await darkSquareJpeg();
  const original = await sharp(src).jpeg({ quality: 90 }).toBuffer();
  const enhanced = await enhancePipeline(sharp(src)).jpeg({ quality: 90 }).toBuffer();
  // After normalize + brightness +4% + sharpen, the binary output must differ.
  assert.ok(!original.equals(enhanced), 'enhanced buffer should differ from raw passthrough');
});

test('transformImage with enhance:true and enhance:false produce different bytes', async () => {
  const src = await darkSquareJpeg();
  const spec = { folder: 't', suffix: 's', format: 'jpeg', width: 100, height: 100, fit: 'cover', quality: 90 } as const;
  const off = await transformImage(src, spec, undefined, { enhance: false });
  const on  = await transformImage(src, spec, undefined, { enhance: true });
  assert.ok(!off.equals(on), 'enhance:true must change the output bytes');
});

test('transformImage default (no options arg) matches enhance:false (back-compat)', async () => {
  const src = await darkSquareJpeg();
  const spec = { folder: 't', suffix: 's', format: 'jpeg', width: 100, height: 100, fit: 'cover', quality: 90 } as const;
  const noArg  = await transformImage(src, spec);
  const explicit = await transformImage(src, spec, undefined, { enhance: false });
  assert.ok(noArg.equals(explicit), 'omitting the options arg must equal enhance:false');
});

test('transformImage enhance leaves output dimensions intact', async () => {
  const src = await darkSquareJpeg();
  const spec = { folder: 't', suffix: 's', format: 'jpeg', width: 80, height: 80, fit: 'cover', quality: 90 } as const;
  const out = await transformImage(src, spec, undefined, { enhance: true });
  const meta = await sharp(out).metadata();
  assert.equal(meta.width,  80);
  assert.equal(meta.height, 80);
});
