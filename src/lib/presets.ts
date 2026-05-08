export type FitMode = 'cover' | 'contain' | 'inside';
export type PresetKey = 'real-estate' | 'contractor' | 'beauty';

export type PresetOutput = {
  folder: string;
  label: string;
  format: 'jpeg' | 'png' | 'webp';
  width: number;
  height: number;
  fit: FitMode;
  quality: number;
  watermark?: boolean;
};

export type Preset = {
  key: PresetKey;
  name: string;
  niche: string;
  description: string;
  outputs: PresetOutput[];
};

export const PRESETS: Record<PresetKey, Preset> = {
  'real-estate': {
    key: 'real-estate',
    name: 'Real Estate Listing Pack',
    niche: 'Realtors, Airbnb hosts, property managers',
    description: 'Listing, website, social, Google Business, email, and watermarked photo sets.',
    outputs: [
      { folder: '01-listing-ready-jpg', label: 'Listing JPG', format: 'jpeg', width: 2048, height: 1536, fit: 'inside', quality: 86 },
      { folder: '02-website-webp', label: 'Website WebP', format: 'webp', width: 1600, height: 1200, fit: 'inside', quality: 80 },
      { folder: '03-instagram-square', label: 'Instagram Square', format: 'jpeg', width: 1080, height: 1080, fit: 'cover', quality: 86 },
      { folder: '04-instagram-story', label: 'Instagram Story', format: 'jpeg', width: 1080, height: 1920, fit: 'cover', quality: 86 },
      { folder: '05-google-business', label: 'Google Business', format: 'jpeg', width: 720, height: 720, fit: 'cover', quality: 86 },
      { folder: '06-email-compressed', label: 'Email Compressed', format: 'jpeg', width: 1200, height: 900, fit: 'inside', quality: 72 },
      { folder: '07-watermarked', label: 'Watermarked', format: 'jpeg', width: 1600, height: 1200, fit: 'inside', quality: 86, watermark: true }
    ]
  },
  contractor: {
    key: 'contractor',
    name: 'Before/After Proof Pack',
    niche: 'Contractors, cleaners, landscapers, pressure washing',
    description: 'Proof-of-work photos for Google, Facebook, Instagram, website galleries, and estimates.',
    outputs: [
      { folder: '01-website-gallery', label: 'Website Gallery', format: 'webp', width: 1600, height: 1200, fit: 'inside', quality: 80 },
      { folder: '02-google-business-posts', label: 'Google Business', format: 'jpeg', width: 720, height: 720, fit: 'cover', quality: 86 },
      { folder: '03-facebook-posts', label: 'Facebook Post', format: 'jpeg', width: 1200, height: 630, fit: 'cover', quality: 86 },
      { folder: '04-instagram-feed', label: 'Instagram Feed', format: 'jpeg', width: 1080, height: 1080, fit: 'cover', quality: 86 },
      { folder: '05-instagram-story', label: 'Instagram Story', format: 'jpeg', width: 1080, height: 1920, fit: 'cover', quality: 86 },
      { folder: '06-estimate-attachments', label: 'Estimate Attachment', format: 'jpeg', width: 1400, height: 1050, fit: 'inside', quality: 78 },
      { folder: '07-watermarked', label: 'Watermarked', format: 'jpeg', width: 1600, height: 1200, fit: 'inside', quality: 86, watermark: true }
    ]
  },
  beauty: {
    key: 'beauty',
    name: 'Beauty Content Pack',
    niche: 'Med spas, salons, aestheticians, beauty clinics',
    description: 'Polished before/after and social-ready image sets with watermark and disclaimer options.',
    outputs: [
      { folder: '01-instagram-feed', label: 'Instagram Feed', format: 'jpeg', width: 1080, height: 1080, fit: 'cover', quality: 88 },
      { folder: '02-instagram-story', label: 'Instagram Story', format: 'jpeg', width: 1080, height: 1920, fit: 'cover', quality: 88 },
      { folder: '03-website-gallery', label: 'Website Gallery', format: 'webp', width: 1400, height: 1400, fit: 'inside', quality: 82 },
      { folder: '04-google-business', label: 'Google Business', format: 'jpeg', width: 720, height: 720, fit: 'cover', quality: 86 },
      { folder: '05-watermarked', label: 'Watermarked', format: 'jpeg', width: 1400, height: 1400, fit: 'inside', quality: 88, watermark: true },
      { folder: '06-disclaimer-version', label: 'Disclaimer Version', format: 'jpeg', width: 1080, height: 1080, fit: 'cover', quality: 88, watermark: true }
    ]
  }
};

export function getPreset(key: string): Preset {
  const preset = PRESETS[key as PresetKey];
  if (!preset) throw new Error('Unknown preset');
  return preset;
}
