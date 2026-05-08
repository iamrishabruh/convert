import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESETS } from '@/lib/presets';

test('required Convert presets are present', () => {
  assert.ok(PRESETS.real_estate);
  assert.ok(PRESETS.contractors);
  assert.ok(PRESETS.beauty);
});

test('preset output definitions are valid', () => {
  for (const preset of Object.values(PRESETS)) {
    assert.equal(preset.key.length > 0, true);
    assert.equal(preset.name.length > 0, true);
    assert.equal(preset.outputs.length > 0, true);
    for (const output of preset.outputs) {
      assert.match(output.folder, /^[a-z0-9._-]+/i);
      assert.match(output.suffix, /^[a-z0-9._-]+$/i);
      assert.ok(['jpeg', 'png', 'webp'].includes(output.format));
      assert.ok(output.width > 0);
      assert.ok(output.height > 0);
      assert.ok(['cover', 'contain', 'inside'].includes(output.fit));
      assert.ok(output.quality >= 1 && output.quality <= 100);
    }
  }
});
