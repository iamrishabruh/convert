/**
 * Single source of truth for every free tool under /tools/*.
 *
 * Used by:
 *   - app/tools/page.tsx              (index page)
 *   - app/sitemap.ts                  (sitemap entries)
 *   - components/Footer.tsx           ("More free tools" link)
 *   - components/ToolPageShell.tsx    (related-tools sidebar)
 *
 * To add a new tool: append an entry below AND create app/tools/<slug>/page.tsx.
 */
export type FreeTool = {
  slug:  string;
  name:  string;
  short: string; // 6-10 word description for cards / sidebar
};

export const ALL_FREE_TOOLS: FreeTool[] = [
  { slug: 'resize',                          name: 'Image Resizer',                  short: 'Resize to any dimensions, with platform presets' },
  { slug: 'jpg-to-webp',                     name: 'JPG to WebP Converter',          short: 'Shrink JPGs by ~30% for faster websites' },
  { slug: 'heic-to-jpg',                     name: 'HEIC to JPG Converter',          short: 'iPhone HEIC photos → universal JPG' },
  { slug: 'instagram-square-cropper',        name: 'Instagram Square Cropper',       short: 'Auto-crop any photo to 1080×1080 for IG' },
  { slug: 'google-business-photo-resizer',   name: 'Google Business Photo Resizer',  short: '720×720 photos ready for GBP profiles' },
  { slug: 'facebook-cover-resizer',          name: 'Facebook Cover Resizer',         short: '820×312 covers and 1200×630 link previews' },
];
