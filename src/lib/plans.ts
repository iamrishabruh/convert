export type PlanKey = 'free' | 'starter' | 'business' | 'pro';

export const PLANS: Record<PlanKey, { name: string; price: string; limit: number; stripePriceEnv?: string; features: string[] }> = {
  free: { name: 'Free', price: '$0', limit: 20, features: ['20 images/month', 'Try core presets', 'ZIP download'] },
  starter: { name: 'Starter', price: '$9/mo', limit: 250, stripePriceEnv: 'STRIPE_PRICE_STARTER', features: ['250 images/month', 'All presets', 'No Convert watermark'] },
  business: { name: 'Business', price: '$29/mo', limit: 1500, stripePriceEnv: 'STRIPE_PRICE_BUSINESS', features: ['1,500 images/month', 'Brand kit', 'Watermarking', 'Job history'] },
  pro: { name: 'Pro', price: '$79/mo', limit: 7500, stripePriceEnv: 'STRIPE_PRICE_PRO', features: ['7,500 images/month', 'Custom preset workflow', 'Priority processing'] },
};

export function planFromPriceId(priceId?: string | null): PlanKey {
  if (!priceId) return 'free';
  if (priceId === process.env.STRIPE_PRICE_STARTER) return 'starter';
  if (priceId === process.env.STRIPE_PRICE_BUSINESS) return 'business';
  if (priceId === process.env.STRIPE_PRICE_PRO) return 'pro';
  return 'free';
}
