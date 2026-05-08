export type PlanKey = 'free' | 'starter' | 'business' | 'pro';

export const PLAN_LIMITS: Record<PlanKey, { monthlyImages: number; maxImagesPerJob: number }> = {
  free: { monthlyImages: 20, maxImagesPerJob: 10 },
  starter: { monthlyImages: 250, maxImagesPerJob: 50 },
  business: { monthlyImages: 1500, maxImagesPerJob: 100 },
  pro: { monthlyImages: 7500, maxImagesPerJob: 250 }
};

export function planFromStripePrice(priceId?: string | null): PlanKey {
  if (!priceId) return 'free';
  if (priceId === process.env.STRIPE_PRICE_STARTER) return 'starter';
  if (priceId === process.env.STRIPE_PRICE_BUSINESS) return 'business';
  if (priceId === process.env.STRIPE_PRICE_PRO) return 'pro';
  return 'free';
}

export function currentMonthKey(date = new Date()) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}
