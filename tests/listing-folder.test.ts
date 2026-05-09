import assert from 'node:assert/strict';
import test from 'node:test';

/**
 * Listing-folder rule: when conversion_jobs.listing_label is set, every output
 * path is prefixed with `<label>/`. When empty, paths are unchanged (legacy
 * layout). This test mirrors the worker's `folderPrefix` derivation.
 */

function folderPrefixFor(listingLabel: string | null): string {
  return listingLabel ? `${listingLabel}/` : '';
}

function applyPrefix(folderPrefix: string, internalPath: string): string {
  return `${folderPrefix}${internalPath}`;
}

test('listing label wraps every output folder', () => {
  const prefix = folderPrefixFor('123-main-st');
  assert.equal(prefix, '123-main-st/');
  assert.equal(applyPrefix(prefix, 'originals/photo.jpg'),                '123-main-st/originals/photo.jpg');
  assert.equal(applyPrefix(prefix, '01-listing-ready-jpg/photo.jpg'),     '123-main-st/01-listing-ready-jpg/photo.jpg');
  assert.equal(applyPrefix(prefix, 'summary.txt'),                        '123-main-st/summary.txt');
});

test('no listing label means legacy layout (no parent folder)', () => {
  const prefix = folderPrefixFor(null);
  assert.equal(prefix, '');
  assert.equal(applyPrefix(prefix, 'originals/photo.jpg'),                'originals/photo.jpg');
  assert.equal(applyPrefix(prefix, '01-listing-ready-jpg/photo.jpg'),     '01-listing-ready-jpg/photo.jpg');
  assert.equal(applyPrefix(prefix, 'summary.txt'),                        'summary.txt');
});

test('empty string listing label is treated as no label', () => {
  const prefix = folderPrefixFor('');
  assert.equal(prefix, '');
});
