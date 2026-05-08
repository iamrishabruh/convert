export type PlanKey = 'free' | 'starter' | 'business' | 'pro';

export type PlanFeatures = {
  savedBrandKits: boolean;
  customFilenamePrefix: boolean;
  watermarking: boolean;
  priorityQueue: boolean;
  maxStoredJobs: number;
  requestPreset: boolean;
  multipleBrandKits: boolean;
  convertWatermarkRequired: boolean;
  /**
   * Monthly resize quota for the free image-resize tool (/tools/resize).
   * -1 = falls back to IP-based hourly limit (30/hour) instead of a monthly counter.
   * TODO: when adding new free tools, add a matching quota field here per plan.
   */
  monthlyResizes: number;
};

export type PlanDefinition = {
  key: PlanKey;
  name: string;
  monthlyImages: number;
  maxImagesPerJob: number;
  queuePriority: number;
  features: PlanFeatures;
};

// TODO: when adding a new plan tier, add it here AND update:
//   - PLAN_LIMITS below
//   - planFromStripePrice() below
//   - The Stripe product/price in your Stripe dashboard
//   - STRIPE_PRICE_<PLAN> in .env.local / Vercel env vars
//   - PricingCards component (components/PricingCards.tsx)
//   - supabase/schema.sql handle_new_user() default values (if free plan limits change)
export const PLANS: Record<PlanKey, PlanDefinition> = {
  free: {
    key: 'free',
    name: 'Free',
    monthlyImages: 20,
    maxImagesPerJob: 10,
    queuePriority: 4,
    features: {
      savedBrandKits: false,
      customFilenamePrefix: false,
      watermarking: false,
      priorityQueue: false,
      maxStoredJobs: 10,
      requestPreset: true,
      multipleBrandKits: false,
      convertWatermarkRequired: true,
      monthlyResizes: -1     // uses IP-based 30/hour limit
    }
  },
  starter: {
    key: 'starter',
    name: 'Starter',
    monthlyImages: 250,
    maxImagesPerJob: 50,
    queuePriority: 3,
    features: {
      savedBrandKits: false,
      customFilenamePrefix: false,
      watermarking: true,
      priorityQueue: false,
      maxStoredJobs: 50,
      requestPreset: true,
      multipleBrandKits: false,
      convertWatermarkRequired: false,
      monthlyResizes: 500
    }
  },
  business: {
    key: 'business',
    name: 'Business',
    monthlyImages: 1500,
    maxImagesPerJob: 100,
    queuePriority: 2,
    features: {
      savedBrandKits: true,
      customFilenamePrefix: true,
      watermarking: true,
      priorityQueue: false,
      maxStoredJobs: 250,
      requestPreset: true,
      multipleBrandKits: false,
      convertWatermarkRequired: false,
      monthlyResizes: 2000
    }
  },
  pro: {
    key: 'pro',
    name: 'Pro',
    monthlyImages: 7500,
    maxImagesPerJob: 250,
    queuePriority: 1,
    features: {
      savedBrandKits: true,
      customFilenamePrefix: true,
      watermarking: true,
      priorityQueue: true,
      maxStoredJobs: 1000,
      requestPreset: true,
      multipleBrandKits: true,
      convertWatermarkRequired: false,
      monthlyResizes: 5000
    }
  }
};

export const PLAN_LIMITS: Record<PlanKey, { monthlyImages: number; maxImagesPerJob: number }> = {
  free:     { monthlyImages: PLANS.free.monthlyImages,     maxImagesPerJob: PLANS.free.maxImagesPerJob },
  starter:  { monthlyImages: PLANS.starter.monthlyImages,  maxImagesPerJob: PLANS.starter.maxImagesPerJob },
  business: { monthlyImages: PLANS.business.monthlyImages, maxImagesPerJob: PLANS.business.maxImagesPerJob },
  pro:      { monthlyImages: PLANS.pro.monthlyImages,       maxImagesPerJob: PLANS.pro.maxImagesPerJob }
};

export function normalizePlan(plan?: string | null): PlanKey {
  if (plan === 'starter' || plan === 'business' || plan === 'pro') return plan;
  return 'free';
}

export function getPlanDefinition(plan?: string | null) {
  return PLANS[normalizePlan(plan)];
}

// TODO: when adding a new Stripe price, add its mapping here.
export function planFromStripePrice(priceId?: string | null): PlanKey {
  if (!priceId) return 'free';
  if (priceId === process.env.STRIPE_PRICE_STARTER)  return 'starter';
  if (priceId === process.env.STRIPE_PRICE_BUSINESS) return 'business';
  if (priceId === process.env.STRIPE_PRICE_PRO)      return 'pro';
  return 'free';
}

export function currentMonthKey(date = new Date()) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}
