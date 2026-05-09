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

  // ── Feature-expansion gates (added 2026-05) ─────────────────────────────
  // Each feature MUST be checked via this flag, never via `plan === 'pro'`.

  /** Upload a brokerage / business logo and stamp it on watermarked outputs. */
  customWatermarkLogo: boolean;
  /** Mark one source photo as the listing cover; gets `00-cover-` prefix. */
  coverPhotoSelection: boolean;
  /** Wrap every output folder in a `<listing-label>/` parent inside the ZIP. */
  perListingFolder: boolean;
  /** Auto brightness/contrast/sharpen pass on every output. */
  photoEnhancement: boolean;
  /**
   * AI virtual staging via Replicate — empty room → furnished room.
   * Each staged photo costs additional credits (see VIRTUAL_STAGING_EXTRA_CREDITS).
   */
  virtualStaging: boolean;
  /** Manually tag each photo with a room and use it as the filename prefix. */
  manualRoomLabels: boolean;
  /** Auto-detect the room from the image content via OpenAI Vision. */
  autoRoomDetection: boolean;
  /** Max additional email recipients (excluding the requester) for ZIP delivery. */
  maxNotifyRecipients: number;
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
      monthlyResizes: -1,
      customWatermarkLogo: false,
      coverPhotoSelection: false,
      perListingFolder: false,
      photoEnhancement: false,
      virtualStaging: false,
      manualRoomLabels: false,
      autoRoomDetection: false,
      maxNotifyRecipients: 0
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
      monthlyResizes: 500,
      customWatermarkLogo: false,
      coverPhotoSelection: false,
      perListingFolder: false,
      photoEnhancement: false,
      virtualStaging: false,
      manualRoomLabels: false,
      autoRoomDetection: false,
      maxNotifyRecipients: 0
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
      monthlyResizes: 2000,
      customWatermarkLogo: true,
      coverPhotoSelection: true,
      perListingFolder: true,
      photoEnhancement: false,
      virtualStaging: false,
      manualRoomLabels: true,
      autoRoomDetection: false,
      maxNotifyRecipients: 5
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
      monthlyResizes: 5000,
      customWatermarkLogo: true,
      coverPhotoSelection: true,
      perListingFolder: true,
      photoEnhancement: true,
      virtualStaging: true,
      manualRoomLabels: true,
      autoRoomDetection: true,
      maxNotifyRecipients: 5
    }
  }
};

// ── Feature-pricing constants ───────────────────────────────────────────────
//
// Virtual staging is a real-cost API call (~$0.04-$0.10/photo via Replicate).
// We charge users 5 credits per staged photo (1 base + 4 extra) so the
// per-image margin stays positive even on the lowest plan that has it (Pro).
// If you change the underlying staging model price, update this constant.
export const VIRTUAL_STAGING_EXTRA_CREDITS = 4;

/** Allowed room labels — kept in one place so UI, API, and worker stay in sync. */
export const ROOM_LABELS = [
  'exterior',
  'living-room',
  'kitchen',
  'dining-room',
  'bedroom',
  'bathroom',
  'office',
  'garage',
  'backyard',
  'other'
] as const;
export type RoomLabel = typeof ROOM_LABELS[number];

/** Subset of rooms allowed as virtual-staging targets (per the spec). */
export const STAGEABLE_ROOMS = ['living-room', 'bedroom', 'dining-room', 'office', 'kitchen'] as const;
export type StageableRoom = typeof STAGEABLE_ROOMS[number];

export const LOGO_POSITIONS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
export type LogoPosition = typeof LOGO_POSITIONS[number];

export const LOGO_SCALES = ['small', 'medium', 'large'] as const;
export type LogoScale = typeof LOGO_SCALES[number];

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
