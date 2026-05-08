// TODO: ADDING A NEW PRESET — checklist for every file you must update:
//   1. Add the preset definition to PRESETS below (key, name, description, outputs, supportsPairing)
//   2. Add the preset to presetOptions in components/UploadClient.tsx
//   3. Add the preset to PRESET_INFO in components/UploadClient.tsx (output breakdown + recommendations)
//   4. Create a new page at app/presets/<slug>/page.tsx
//   5. Add the preset link to the Navbar dropdown in components/Navbar.tsx
//   6. Add the preset to PRESET_LABELS in components/JobsClient.tsx
//   7. If the preset uses supportsPairing, verify the before/after collage logic in worker/worker.ts
//   8. No DB schema changes are needed — presets are stored as plain text keys in conversion_jobs.preset

export type FitMode = 'cover' | 'contain' | 'inside';

export type OutputSpec = {
  folder: string;
  suffix: string;
  format: 'jpeg' | 'png' | 'webp';
  width: number;
  height: number;
  fit: FitMode;
  quality: number;
  watermark?: boolean;
};

export type Preset = {
  key: string;
  name: string;
  description: string;
  outputs: OutputSpec[];
  /** When true, pairs of uploaded images generate a side-by-side before/after collage. */
  supportsPairing?: boolean;
};

export const PRESETS: Record<string, Preset> = {
  // TODO: add new presets below, following the same structure.
  // Each preset key must be unique, URL-safe, and match the value stored in conversion_jobs.preset.

  real_estate: {
    key: 'real_estate',
    name: 'Real Estate Listing Pack',
    description: 'Listing, website, social, Google Business, email, and watermarked image folders from one upload.',
    outputs: [
      // fit:'inside' = preserves aspect ratio, fits within dimensions (variable output size)
      // fit:'cover'  = crops to exact dimensions
      { folder: '01-listing-ready-jpg', suffix: 'listing',     format: 'jpeg', width: 2048, height: 1536, fit: 'inside', quality: 86 },
      { folder: '02-website-webp',       suffix: 'website',     format: 'webp', width: 1600, height: 1200, fit: 'inside', quality: 82 },
      { folder: '03-instagram-square',   suffix: 'ig-square',   format: 'jpeg', width: 1080, height: 1080, fit: 'cover',  quality: 88 },
      { folder: '04-instagram-story',    suffix: 'ig-story',    format: 'jpeg', width: 1080, height: 1920, fit: 'cover',  quality: 88 },
      { folder: '05-google-business',    suffix: 'google',      format: 'jpeg', width: 720,  height: 720,  fit: 'cover',  quality: 88 },
      { folder: '06-email-compressed',   suffix: 'email',       format: 'jpeg', width: 1200, height: 900,  fit: 'inside', quality: 72 },
      { folder: '07-watermarked',        suffix: 'watermarked', format: 'jpeg', width: 1600, height: 1200, fit: 'inside', quality: 86, watermark: true }
    ]
  },

  contractors: {
    key: 'contractors',
    name: 'Before/After Proof Pack',
    description: 'Proof content for contractors, cleaners, landscapers, remodelers, and pressure washing businesses.',
    supportsPairing: true,
    outputs: [
      { folder: '01-google-business-posts', suffix: 'google',      format: 'jpeg', width: 720,  height: 720,  fit: 'cover',  quality: 88 },
      { folder: '02-facebook-posts',        suffix: 'facebook',    format: 'jpeg', width: 1200, height: 630,  fit: 'cover',  quality: 88 },
      { folder: '03-instagram-feed',        suffix: 'ig-feed',     format: 'jpeg', width: 1080, height: 1080, fit: 'cover',  quality: 88 },
      { folder: '04-instagram-story',       suffix: 'ig-story',    format: 'jpeg', width: 1080, height: 1920, fit: 'cover',  quality: 88 },
      { folder: '05-website-gallery',       suffix: 'gallery',     format: 'webp', width: 1400, height: 1000, fit: 'inside', quality: 82 },
      { folder: '06-watermarked',           suffix: 'watermarked', format: 'jpeg', width: 1400, height: 1000, fit: 'inside', quality: 86, watermark: true }
    ]
  },

  beauty: {
    key: 'beauty',
    name: 'Beauty Content Pack',
    description: 'Before/after layouts, social assets, website galleries, Google Business images, watermarking, and disclaimer overlays.',
    supportsPairing: true,
    outputs: [
      { folder: '01-instagram-feed',     suffix: 'ig-feed',     format: 'jpeg', width: 1080, height: 1080, fit: 'cover',  quality: 90 },
      { folder: '02-instagram-story',    suffix: 'ig-story',    format: 'jpeg', width: 1080, height: 1920, fit: 'cover',  quality: 90 },
      { folder: '03-website-gallery',    suffix: 'website',     format: 'webp', width: 1400, height: 1000, fit: 'inside', quality: 84 },
      { folder: '04-google-business',    suffix: 'google',      format: 'jpeg', width: 720,  height: 720,  fit: 'cover',  quality: 88 },
      { folder: '05-watermarked',        suffix: 'watermarked', format: 'jpeg', width: 1400, height: 1000, fit: 'inside', quality: 88, watermark: true },
      { folder: '06-disclaimer-version', suffix: 'disclaimer',  format: 'jpeg', width: 1080, height: 1080, fit: 'cover',  quality: 88, watermark: true }
    ]
  }

  // TODO: add new presets here ↑
};

export function getPreset(key: string) {
  return PRESETS[key];
}

/** Returns all preset keys. Used to validate incoming job preset values. */
export function getAllPresetKeys(): string[] {
  return Object.keys(PRESETS);
}
