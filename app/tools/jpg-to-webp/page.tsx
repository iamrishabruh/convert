import type { Metadata } from 'next';
import { ToolPageShell } from '@/components/ToolPageShell';

export const metadata: Metadata = {
  title: 'JPG to WebP Converter — Free, No Signup · Con-vrt',
  description: 'Convert JPG photos to WebP for faster-loading websites. Up to 30% smaller files at the same quality. Free, no account needed, processed in your browser.',
  alternates: { canonical: '/tools/jpg-to-webp' },
};

export default function Page() {
  return (
    <ToolPageShell
      slug="jpg-to-webp"
      h1="JPG to WebP Converter"
      intro="Drop a JPG and get a WebP back in seconds. WebP files are typically 25–35% smaller than equivalent JPGs at the same visual quality — your site loads faster and your Lighthouse score goes up. Free, no signup, no watermark."
      bestFor={[
        'Website owners optimising Core Web Vitals',
        'Real-estate agents replacing JPGs on listings',
        'Bloggers shrinking hero images for faster page loads',
        'E-commerce stores serving smaller product photos',
      ]}
      steps={[
        'Drag your JPG file into the upload area, or click to browse.',
        'Click "Convert & Download" — we keep the original dimensions.',
        'Upload the new .webp file to your site or CMS.',
      ]}
      faqs={[
        { q: 'Will WebP look the same as my JPG?',
          a: 'Yes. We use quality 88 by default which is visually indistinguishable from the JPG source for almost all photos. The file is just smaller because WebP uses better compression.' },
        { q: 'Is WebP supported by all browsers?',
          a: 'Every major browser (Chrome, Edge, Safari, Firefox, Opera) has supported WebP since 2020. Search engines also fully index WebP images.' },
        { q: 'Does this strip my image metadata?',
          a: 'Yes — EXIF, location, and camera data are stripped during conversion, which is good for privacy and shaves a few more KB off the file size.' },
        { q: 'Are my photos uploaded to your servers?',
          a: 'Files are sent to our server, converted, and the result returned to you. We do not save them — they live in memory for the duration of one request and are then discarded.' },
        { q: 'How big a file can I convert?',
          a: 'Up to 20 MB per file in this free tool. For batch conversion of many photos, sign up for a Con-vrt account and use a pack workflow.' },
      ]}
      upsell={{
        href:  '/signup',
        title: 'Need to convert dozens of photos at once?',
        body:  'Con-vrt processes batches of photos into platform-ready packs (real estate, contractors, beauty) — including WebP versions for your website — in a single ZIP.',
      }}
      cfg={{ outputFormat: 'webp', quality: 88, fileSuffix: 'webp' }}
    />
  );
}
