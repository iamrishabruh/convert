/**
 * Programmatic-SEO data tables. Each entry corresponds to one statically-generated
 * landing page. Adding a new entry here automatically:
 *   - generates the page at build time (via generateStaticParams)
 *   - adds it to the sitemap
 *
 * Keep entries focused on real, distinct, high-intent search queries.
 * Thin/duplicate content is bad for SEO — quality over quantity.
 */

// ─── /for/[slug] — vertical + city landing pages ────────────────────────────
export type ForPage = {
  slug:        string;     // url segment, e.g. "realtors-in-austin"
  vertical:    'realtors' | 'contractors' | 'salons';
  city:        string;     // "Austin"
  state:       string;     // "TX"
  packHref:    string;     // /presets/...
  packName:    string;
  packIcon:    string;
};

const REALTOR_CITIES = [
  ['austin',     'Austin',     'TX'],
  ['dallas',     'Dallas',     'TX'],
  ['houston',    'Houston',    'TX'],
  ['phoenix',    'Phoenix',    'AZ'],
  ['denver',     'Denver',     'CO'],
  ['seattle',    'Seattle',    'WA'],
  ['miami',      'Miami',      'FL'],
  ['tampa',      'Tampa',      'FL'],
  ['orlando',    'Orlando',    'FL'],
  ['chicago',    'Chicago',    'IL'],
  ['atlanta',    'Atlanta',    'GA'],
  ['nashville',  'Nashville',  'TN'],
  ['charlotte',  'Charlotte',  'NC'],
  ['raleigh',    'Raleigh',    'NC'],
  ['las-vegas',  'Las Vegas',  'NV'],
];

const CONTRACTOR_CITIES = [
  ['austin',    'Austin',    'TX'],
  ['phoenix',   'Phoenix',   'AZ'],
  ['denver',    'Denver',    'CO'],
  ['atlanta',   'Atlanta',   'GA'],
  ['tampa',     'Tampa',     'FL'],
  ['las-vegas', 'Las Vegas', 'NV'],
];

const SALON_CITIES = [
  ['miami',    'Miami',    'FL'],
  ['austin',   'Austin',   'TX'],
  ['atlanta',  'Atlanta',  'GA'],
  ['dallas',   'Dallas',   'TX'],
  ['phoenix',  'Phoenix',  'AZ'],
];

export const FOR_PAGES: ForPage[] = [
  ...REALTOR_CITIES.map(([slug, city, state]) => ({
    slug:     `realtors-in-${slug}`,
    vertical: 'realtors' as const,
    city, state,
    packHref: '/presets/real-estate',
    packName: 'Real Estate Listing Pack',
    packIcon: '🏠',
  })),
  ...CONTRACTOR_CITIES.map(([slug, city, state]) => ({
    slug:     `contractors-in-${slug}`,
    vertical: 'contractors' as const,
    city, state,
    packHref: '/presets/contractors',
    packName: 'Before / After Proof Pack',
    packIcon: '🛠️',
  })),
  ...SALON_CITIES.map(([slug, city, state]) => ({
    slug:     `salons-in-${slug}`,
    vertical: 'salons' as const,
    city, state,
    packHref: '/presets/beauty',
    packName: 'Beauty Content Pack',
    packIcon: '💅',
  })),
];

// ─── /use-cases/[slug] — image-size cheatsheet pages ────────────────────────
export type SizeRow = { label: string; size: string; note?: string };
export type UseCasePage = {
  slug:        string;
  platform:    string;
  intro:       string;
  sizes:       SizeRow[];
  toolHref:    string; // primary free tool to recommend
  toolLabel:   string;
};

export const USE_CASE_PAGES: UseCasePage[] = [
  {
    slug:      'instagram-image-sizes-2026',
    platform:  'Instagram',
    intro:     'Instagram updates its display sizes more often than most platforms. Use this cheatsheet for the dimensions that actually display crisp on Instagram in 2026.',
    sizes: [
      { label: 'Feed — Square',     size: '1080 × 1080', note: 'Most reliable. Always crops to square in grid view.' },
      { label: 'Feed — Portrait',   size: '1080 × 1350', note: 'Best for engagement; takes more screen real estate.' },
      { label: 'Feed — Landscape',  size: '1080 × 566' },
      { label: 'Story / Reel',      size: '1080 × 1920', note: 'Keep important content within the safe zone (top/bottom 250px get covered by UI).' },
      { label: 'Profile picture',   size: '320 × 320',   note: 'Displays as a circle.' },
      { label: 'Carousel',          size: '1080 × 1080', note: 'All slides should match aspect ratio.' },
    ],
    toolHref:  '/tools/instagram-square-cropper',
    toolLabel: 'Instagram Square Cropper',
  },
  {
    slug:      'facebook-image-sizes-2026',
    platform:  'Facebook',
    intro:     'Facebook displays the same image very differently depending on placement (cover, post, link preview, profile). Use the right size for each.',
    sizes: [
      { label: 'Page cover',          size: '820 × 312',   note: 'Crops to ~640×360 on mobile — keep important content centered.' },
      { label: 'Shared link / og:image', size: '1200 × 630', note: 'The Open Graph default. Use this for SEO meta tags too.' },
      { label: 'Feed post',           size: '1200 × 630',   note: 'Same as link preview.' },
      { label: 'Story',               size: '1080 × 1920' },
      { label: 'Event cover',         size: '1920 × 1080' },
      { label: 'Profile picture',     size: '170 × 170',    note: 'Displays as a circle.' },
    ],
    toolHref:  '/tools/facebook-cover-resizer',
    toolLabel: 'Facebook Cover Resizer',
  },
  {
    slug:      'google-business-photo-sizes-2026',
    platform:  'Google Business',
    intro:     'Photos are one of the highest-engagement features of a Google Business Profile. Properly sized photos look sharper in search and on Maps.',
    sizes: [
      { label: 'Cover photo',     size: '1080 × 608',   note: 'Crops differently on desktop vs mobile — keep subject centered.' },
      { label: 'Profile / logo',  size: '720 × 720',    note: 'Square. Used as your icon in search and Maps.' },
      { label: 'Post photo',      size: '720 × 720',    note: 'Square works best in search results.' },
      { label: 'Product photo',   size: '720 × 720' },
      { label: 'Min size',        size: '250 × 250',    note: 'Anything smaller will look blurry. Always upload larger if possible.' },
    ],
    toolHref:  '/tools/google-business-photo-resizer',
    toolLabel: 'Google Business Photo Resizer',
  },
  {
    slug:      'real-estate-mls-image-sizes',
    platform:  'MLS / Real Estate',
    intro:     'Most US MLS systems and listing portals (Zillow, Realtor.com, Redfin) recommend the same approximate image dimensions. These sizes look great everywhere.',
    sizes: [
      { label: 'MLS listing photo',  size: '2048 × 1536', note: 'Standard for most regional MLS systems. 4:3 landscape.' },
      { label: 'Zillow / Realtor.com', size: '1024 × 768',  note: 'Auto-resized from 2048 — upload bigger for best quality.' },
      { label: 'Email blast / flyer', size: '1200 × 900',   note: 'Keeps file small for email deliverability.' },
      { label: 'Social media share', size: '1080 × 1080',   note: 'Square version for Instagram and Facebook posts.' },
      { label: 'Website hero',       size: '1920 × 1080',   note: 'Full HD landscape.' },
    ],
    toolHref:  '/tools/resize',
    toolLabel: 'Image Resizer (with MLS preset)',
  },
];

// ─── /compare/[slug] — comparison vs competitors ────────────────────────────
export type ComparePage = {
  slug:    string;
  them:    string;          // competitor name
  intro:   string;
  rows:    { feature: string; us: string; them: string }[];
  whyUs:   string[];        // 3-4 sentence-length reasons
};

export const COMPARE_PAGES: ComparePage[] = [
  {
    slug:  'canva-vs-convrt',
    them:  'Canva',
    intro: 'Canva is the go-to for designing graphics from scratch. Con-vrt is built for one specific job: turning your existing photos into every platform-ready size in one click. Here is how they compare for businesses with lots of photos to publish.',
    rows: [
      { feature: 'Made for',                     us: 'Bulk photo automation',          them: 'Custom graphic design' },
      { feature: 'Time per photo',               us: '~10 seconds (one click)',        them: '~5 minutes (manual resizing)' },
      { feature: 'Multi-platform output',        us: '6–7 sizes per upload, in a ZIP', them: 'One canvas at a time' },
      { feature: 'Watermarking',                 us: 'Automatic, on every output',     them: 'Manual per design' },
      { feature: 'Before/after collages',        us: 'Built-in for paired uploads',    them: 'Manual layout' },
      { feature: 'Free tier',                    us: '20 credits/month',               them: 'Unlimited basic, paid Pro' },
      { feature: 'Best when you need',           us: 'Many photos, posted often',      them: 'A one-off custom design' },
    ],
    whyUs: [
      'You upload a photo once and get every platform size automatically — no template to design.',
      'Workflows are pre-built for verticals (realtors, contractors, salons), so the dimensions and folder names match how those businesses actually work.',
      'Output is a single organized ZIP — drop it into Dropbox or hand it to a VA without any post-processing.',
    ],
  },
  {
    slug:  'photoshop-vs-convrt',
    them:  'Photoshop',
    intro: 'Photoshop is the gold standard for image editing. Con-vrt is a focused alternative for the specific repetitive task of producing platform-sized exports — without owning Photoshop, learning batch actions, or paying $20/month.',
    rows: [
      { feature: 'Made for',           us: 'Bulk platform-ready exports',      them: 'Pixel-level photo editing' },
      { feature: 'Setup',              us: 'Open browser. Done.',              them: 'Install + learn batch actions' },
      { feature: 'Cost',               us: 'Free up to 20 photos/month',       them: '$22.99/month' },
      { feature: 'Multi-size export',  us: 'Built-in (one click → 7 sizes)',   them: 'Possible via batch actions / scripts' },
      { feature: 'Watermark every image', us: 'Built-in for free users',       them: 'Manual or scripted' },
      { feature: 'Best when you need', us: 'Quickly publishing photos as-is', them: 'Editing photos before publishing' },
    ],
    whyUs: [
      'No installation, no actions to script — just drop a photo and download a ZIP.',
      'Built specifically for businesses (real estate, contractors, beauty) instead of being a general-purpose editor.',
      'Costs $0 to start; Photoshop costs $20/month before you generate a single image.',
    ],
  },
  {
    slug:  'bulk-resize-photos-vs-convrt',
    them:  'Bulk Resize Photos',
    intro: 'Bulk Resize Photos is a popular free batch resizer. Con-vrt does that and more — every output also comes pre-cropped to platform-specific dimensions, in a folder structure matched to your business workflow.',
    rows: [
      { feature: 'Resize photos',           us: 'Yes',                              them: 'Yes' },
      { feature: 'Platform-specific output', us: 'Yes (IG, FB, Google, MLS, …)',   them: 'Generic dimensions only' },
      { feature: 'Folder structure',         us: 'Pre-named for your platforms',   them: 'Single folder' },
      { feature: 'Watermarking',             us: 'Built-in',                         them: 'Not included' },
      { feature: 'Before/after collages',    us: 'Built-in',                         them: 'Not included' },
      { feature: 'Account required',         us: 'No (signup unlocks more credits)', them: 'No' },
    ],
    whyUs: [
      'You get one ZIP organized into folders like "01-listing-jpg", "03-instagram-square", etc. — not a single dump of resized files.',
      'Each output uses the exact dimensions and crop the target platform expects.',
      'Watermark gets stamped on every output for free users — no need to do it manually.',
    ],
  },
];

// ─── /templates/[slug] — pre-built workflow guides ──────────────────────────
export type TemplatePage = {
  slug:      string;
  title:     string;
  intro:     string;
  workflow:  string[];   // ordered steps
  toolHref:  string;
  packHref:  string;
};

export const TEMPLATE_PAGES: TemplatePage[] = [
  {
    slug:     'before-after-collage-instagram',
    title:    'Before / After Collage for Instagram',
    intro:    'A side-by-side before/after is one of the highest-engagement post types for contractors, salons, and home service businesses. Here is the no-design-skills way to make one in under 60 seconds.',
    workflow: [
      'Take two photos of the same subject — one before, one after — from roughly the same angle.',
      'Sign up for a free Con-vrt account (20 credits/month, no card needed).',
      'Pick the Before/After Proof Pack (or Beauty Content Pack for spa results).',
      'Upload the After image as required, then drag the Before image into the optional slot.',
      'Click Generate — Con-vrt builds the side-by-side collage automatically (no extra credit).',
      'Download the ZIP — collage is in the 00-before-after-collages/ folder, plus 6 standalone post sizes.',
    ],
    toolHref: '/tools/instagram-square-cropper',
    packHref: '/presets/contractors',
  },
  {
    slug:     'realtor-listing-photos-checklist',
    title:    'Realtor Listing Photo Checklist (MLS-ready)',
    intro:    'A complete checklist of every image size and format a Realtor needs to publish a single listing — across MLS, social, Google Business, and email — without paying a graphic designer.',
    workflow: [
      'Capture 10–25 high-resolution photos of the property (at least 2048px wide).',
      'Sign up for Con-vrt (free 20 credits/month) and pick the Real Estate Listing Pack.',
      'Upload all photos at once.',
      'For every uploaded photo you get back: 2048×1536 MLS, 1600×1200 website WebP, 1080×1080 Instagram, 1080×1920 story, 720×720 Google Business, 1200×900 email, 1600×1200 watermarked.',
      'Drop the ZIP into your MLS / Dropbox / shared folder. Done.',
    ],
    toolHref: '/tools/heic-to-jpg',
    packHref: '/presets/real-estate',
  },
  {
    slug:     'contractor-google-business-post',
    title:    'Contractor Google Business Post (weekly template)',
    intro:    'Google Business Profiles that get fresh photos every week show up more in local "near me" searches. This is the fastest weekly workflow for contractors who want consistent updates without designing anything.',
    workflow: [
      'Take one before and one after photo of this week\'s job.',
      'Open the Before/After Proof Pack on Con-vrt.',
      'Upload the After image (and Before in the optional slot for a free collage).',
      'Generate — you get Google Business 720×720, Facebook 1200×630, Instagram square + story, website gallery, watermarked.',
      'Post the 720×720 to Google Business this week, drop the rest into your scheduling tool.',
    ],
    toolHref: '/tools/google-business-photo-resizer',
    packHref: '/presets/contractors',
  },
  {
    slug:     'salon-treatment-result-post',
    title:    'Salon / Med-spa Treatment Result Post',
    intro:    'Beauty businesses live and die by their results photos. Use this template to turn one treatment into a complete social campaign without any design work.',
    workflow: [
      'Take a clear before photo and a flattering after photo, same lighting and angle.',
      'Open the Beauty Content Pack on Con-vrt (free trial).',
      'Upload the After image, then add the Before for the optional collage.',
      'Generate the pack — you get Instagram feed, story, website, Google Business, watermarked, AND a disclaimer-overlay version (for compliance).',
      'Schedule the IG square + story for the next 24 hours; post the disclaimer version on platforms that require it.',
    ],
    toolHref: '/tools/instagram-square-cropper',
    packHref: '/presets/beauty',
  },
];
