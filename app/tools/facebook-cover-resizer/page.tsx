import type { Metadata } from 'next';
import { ToolPageShell } from '@/components/ToolPageShell';

export const metadata: Metadata = {
  title: 'Facebook Cover & Link Image Resizer (1200×630) — Free · Con-vrt',
  description: 'Resize photos to 1200×630 — the size Facebook uses for link previews and shared posts. Free, no signup, instant download. Also handles 820×312 page covers.',
  alternates: { canonical: '/tools/facebook-cover-resizer' },
};

export default function Page() {
  return (
    <ToolPageShell
      slug="facebook-cover-resizer"
      h1="Facebook Cover & Link Image Resizer"
      intro="Drop a photo and get back a 1200×630 JPG — Facebook's recommended size for shared link previews and Open Graph images. Looks crisp on every device, every screen size. Free, no signup."
      bestFor={[
        'Marketers prepping link-preview images for Facebook posts',
        'Bloggers and businesses configuring og:image tags',
        'Local businesses sharing service photos on their FB Page',
        'Anyone whose FB shares look pixelated or weirdly cropped',
      ]}
      steps={[
        'Drop a JPG, PNG, WebP, or HEIC (max 20 MB).',
        'Click "Convert & Download" — output is 1200×630 JPG.',
        'Upload to FB or set as your og:image meta tag.',
      ]}
      faqs={[
        { q: 'What is Facebook\'s recommended image size?',
          a: '1200×630 pixels is the official Facebook recommendation for shared links and Open Graph images. It also works as a high-quality post image. (For Page covers Facebook recommends 820×312 — use our Image Resizer for that one.)' },
        { q: 'Does this work for Open Graph (og:image)?',
          a: 'Yes — 1200×630 is exactly the Open Graph spec recommendation. Set the resulting JPG as your og:image and your shares will look perfect on Facebook, LinkedIn, Slack, and most other platforms.' },
        { q: 'Why does my Facebook post look blurry?',
          a: 'Usually because the image was either too small (under 600px wide) or in a weird aspect ratio that FB then scaled. Properly sizing it to 1200×630 first is the fix.' },
        { q: 'What about Facebook Stories or Reels?',
          a: 'Stories and Reels use 1080×1920 portrait. Use our Image Resizer with the Instagram Story preset (it works for both IG and FB Stories — same dimensions).' },
        { q: 'Will my photo be cropped?',
          a: 'Yes — to fit a 1200×630 frame from a non-matching aspect ratio, we center-crop. Important subjects should be near the middle of your photo. Use the full Image Resizer if you need finer control.' },
      ]}
      upsell={{
        href:  '/signup',
        title: 'Posting to multiple platforms?',
        body:  'Con-vrt makes Facebook + Instagram + Google Business + website versions of every photo in one upload. One source image → seven platform-ready files in a single ZIP.',
      }}
      cfg={{ outputFormat: 'jpeg', width: 1200, height: 630, fit: 'cover', quality: 88, fileSuffix: 'facebook-1200x630' }}
    />
  );
}
