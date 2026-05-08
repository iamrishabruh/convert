import Stripe from 'stripe';

const stripeSecretKey = process.env.STRIPE_SECRET_KEY || 'sk_test_missing_configured_stripe_secret';

export const stripe = new Stripe(stripeSecretKey);

export function isStripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}
