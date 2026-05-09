import type { Metadata } from 'next';
import { ToolPageShell } from '@/components/ToolPageShell';

export const metadata: Metadata = {
  title: 'Google Business Profile Photo Resizer (720×720) — Free · Con-vrt',
  description: 'Resize any photo to 720×720 — Google Business Profile\'s preferred square — in seconds. Free, no signup, no watermark. Boost your local SEO with properly-sized cover and post photos.',
  alternates: { canonical: '/tools/google-business-photo-resizer' },
};

export default function Page() {
  return (
    <ToolPageShell
      slug="google-business-photo-resizer"
      h1="Google Business Photo Resizer"
      intro="Drop a photo and get back a 720×720 JPG — Google Business Profile's optimal square size. GBP photos at the right dimensions display sharper in search results and on Maps. Free, no signup."
      bestFor={[
        'Local businesses optimising their GBP listing',
        'Realtors and contractors posting weekly job updates to GBP',
        'Restaurants, salons, and clinics keeping their photo gallery fresh',
        'Anyone whose GBP photos look blurry or weirdly cropped in search',
      ]}
      steps={[
        'Drop a JPG, PNG, WebP, or HEIC (max 20 MB).',
        'Click "Convert & Download" — output is exactly 720×720 JPG.',
        'Upload via business.google.com → Photos.',
      ]}
      faqs={[
        { q: 'What size does Google Business Profile actually want?',
          a: 'Google recommends 720×720 minimum (square) for cover, profile, and post photos. Larger square photos work too, but 720×720 strikes the best size/quality balance — small enough to upload fast, large enough to look sharp.' },
        { q: 'What about cover photos and post photos?',
          a: 'Both work well at 720×720 square. Google crops cover photos to a banner shape automatically. For posts, square format is what GBP displays in search results.' },
        { q: 'Why do my GBP photos look blurry?',
          a: 'Usually because the source was uploaded too small (under 250×250) and Google scaled it up. Always upload at the full 720×720 (or larger) for crisp display.' },
        { q: 'Can I add my logo or watermark?',
          a: 'Not with this free tool — Con-vrt\'s paid plans include a watermarked output for every pack. Sign up for the free trial to try it.' },
        { q: 'Will this help my local SEO?',
          a: 'Properly-sized photos do not directly rank you higher, but they make your listing look more professional, which lifts click-through rate from search results. Google has stated that frequently-updated GBP photos correlate with engagement.' },
      ]}
      upsell={{
        href:  '/signup',
        title: 'Posting to Google AND Instagram AND Facebook?',
        body:  'Con-vrt generates a Google Business 720×720, Instagram 1080×1080, Facebook 1200×630, and 4 more sizes — all from the same upload, in one ZIP.',
      }}
      cfg={{ outputFormat: 'jpeg', width: 720, height: 720, fit: 'cover', quality: 88, fileSuffix: 'google-business' }}
    />
  );
}
