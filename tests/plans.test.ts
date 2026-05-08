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
