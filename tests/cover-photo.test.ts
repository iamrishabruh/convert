import assert from 'node:assert/strict';
import test from 'node:test';

/**
 * Worker filename strategy for cover photos: every output gets the literal
 * "00-cover" prefix, regardless of room labels or filename_prefix. Other
 * photos use the configured prefix.
 *
 * This test mirrors the buildBaseName() shape in worker/worker.ts. It's an
 * inline copy because that function lives in a `tsx` runtime module that
 * also imports BullMQ + ioredis, which we don't want to load just to test
 * a string formatter.
 */
function slug(input: string) {
  return input.replace(/\.[^.]+$/, '').replace(/[^a-z0-9-_]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'image';
}
function buildBaseName(args: {
  filenamePrefix: string;
  originalFilename: string;
  isCover: boolean;
  roomLabel: string | null;
  roomCounter: number;
}): string {
  const { filenamePrefix, originalFilename, isCover, roomLabel, roomCounter } = args;
  const sluggedOriginal = slug(originalFilename);
  const labelPart       = roomLabel ? `${roomLabel}-${roomCounter}` : sluggedOriginal;
  const prefix          = isCover ? '00-cover' : filenamePrefix || 'convert';
  return `${prefix}-${labelPart}`;
}

test('cover photo: prefix becomes "00-cover" regardless of filename_prefix', () => {
  const base = buildBaseName({
    filenamePrefix: 'apex-realty', originalFilename: 'IMG_2453.HEIC', isCover: true, roomLabel: null, roomCounter: 0,
  });
  assert.equal(base, '00-cover-img_2453');
});

test('non-cover photos use the configured prefix', () => {
  const base = buildBaseName({
    filenamePrefix: 'apex-realty', originalFilename: 'IMG_9999.JPG', isCover: false, roomLabel: null, roomCounter: 0,
  });
  assert.equal(base, 'apex-realty-img_9999');
});

test('cover photo + room label still wins with 00-cover prefix', () => {
  const base = buildBaseName({
    filenamePrefix: 'apex-realty', originalFilename: 'kitchen.jpg', isCover: true, roomLabel: 'kitchen', roomCounter: 1,
  });
  assert.equal(base, '00-cover-kitchen-1');
});

test('alphabetical sort: cover prefixed file sorts before any other', () => {
  const filenames = [
    buildBaseName({ filenamePrefix: 'apex', originalFilename: 'aardvark.jpg', isCover: false, roomLabel: null, roomCounter: 0 }),
    buildBaseName({ filenamePrefix: 'apex', originalFilename: 'zebra.jpg',    isCover: true,  roomLabel: null, roomCounter: 0 }),
    buildBaseName({ filenamePrefix: 'apex', originalFilename: 'monkey.jpg',   isCover: false, roomLabel: null, roomCounter: 0 }),
  ];
  const sorted = [...filenames].sort();
  assert.equal(sorted[0], '00-cover-zebra', `first sorted entry should be the cover, got ${sorted[0]}`);
});
