import assert from 'node:assert/strict';
import test from 'node:test';
import { currentMonthKey, getPlanDefinition, planFromStripePrice, PLANS } from '@/lib/plans';

test('currentMonthKey uses UTC year and month', () => {
  assert.equal(currentMonthKey(new Date('2026-05-08T09:31:00Z')), '2026-05');
  assert.equal(currentMonthKey(new Date('2026-12-31T23:59:59Z')), '2026-12');
});

test('planFromStripePrice maps configured Stripe price ids', () => {
  process.env.STRIPE_PRICE_STARTER = 'price_starter';
  process.env.STRIPE_PRICE_BUSINESS = 'price_business';
  process.env.STRIPE_PRICE_PRO = 'price_pro';

  assert.equal(planFromStripePrice('price_starter'), 'starter');
  assert.equal(planFromStripePrice('price_business'), 'business');
  assert.equal(planFromStripePrice('price_pro'), 'pro');
  assert.equal(planFromStripePrice('price_unknown'), 'free');
  assert.equal(planFromStripePrice(null), 'free');
});

test('plan limits match product requirements', () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(PLANS).map(([key, plan]) => [key, [plan.monthlyImages, plan.maxImagesPerJob]])),
    {
      free: [20, 10],
      starter: [250, 50],
      business: [1500, 100],
      pro: [7500, 250]
    }
  );
});

test('paid feature gates are explicit', () => {
  assert.equal(getPlanDefinition('free').features.convertWatermarkRequired, true);
  assert.equal(getPlanDefinition('starter').features.watermarking, true);
  assert.equal(getPlanDefinition('business').features.savedBrandKits, true);
  assert.equal(getPlanDefinition('pro').features.priorityQueue, true);
});

test('feature-expansion gates: Business+ vs Pro-only flags', () => {
  // Business + Pro
  for (const key of ['business', 'pro'] as const) {
    const f = getPlanDefinition(key).features;
    assert.equal(f.customWatermarkLogo, true,  `${key} should have customWatermarkLogo`);
    assert.equal(f.coverPhotoSelection, true,  `${key} should have coverPhotoSelection`);
    assert.equal(f.perListingFolder,    true,  `${key} should have perListingFolder`);
    assert.equal(f.manualRoomLabels,    true,  `${key} should have manualRoomLabels`);
    assert.equal(f.maxNotifyRecipients, 5,     `${key} should allow 5 extra recipients`);
  }

  // Pro-only
  assert.equal(getPlanDefinition('pro').features.photoEnhancement,    true);
  assert.equal(getPlanDefinition('pro').features.virtualStaging,      true);
  assert.equal(getPlanDefinition('pro').features.autoRoomDetection,   true);
  assert.equal(getPlanDefinition('business').features.photoEnhancement,    false);
  assert.equal(getPlanDefinition('business').features.virtualStaging,      false);
  assert.equal(getPlanDefinition('business').features.autoRoomDetection,   false);

  // Free + Starter — none of the new features
  for (const key of ['free', 'starter'] as const) {
    const f = getPlanDefinition(key).features;
    assert.equal(f.customWatermarkLogo, false, `${key} should NOT have customWatermarkLogo`);
    assert.equal(f.coverPhotoSelection, false, `${key} should NOT have coverPhotoSelection`);
    assert.equal(f.perListingFolder,    false, `${key} should NOT have perListingFolder`);
    assert.equal(f.photoEnhancement,    false, `${key} should NOT have photoEnhancement`);
    assert.equal(f.virtualStaging,      false, `${key} should NOT have virtualStaging`);
    assert.equal(f.manualRoomLabels,    false, `${key} should NOT have manualRoomLabels`);
    assert.equal(f.autoRoomDetection,   false, `${key} should NOT have autoRoomDetection`);
    assert.equal(f.maxNotifyRecipients, 0,     `${key} should NOT allow extra recipients`);
  }
});
