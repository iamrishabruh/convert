import type { Metadata } from 'next';
import { ToolPageShell } from '@/components/ToolPageShell';

export const metadata: Metadata = {
  title: 'Instagram Square Cropper — Free 1080×1080 Tool · Con-vrt',
  description: 'Crop any photo to a perfect 1080×1080 Instagram square — for free, in your browser, no signup. Auto-centers the subject, supports JPG, PNG, WebP, HEIC.',
  alternates: { canonical: '/tools/instagram-square-cropper' },
};

export default function Page() {
  return (
    <ToolPageShell
      slug="instagram-square-cropper"
      h1="Instagram Square Cropper"
      intro="Drop any photo and get back a clean 1080×1080 square — Instagram's exact feed size. We center-crop intelligently and re-encode at high quality, so your post stays crisp. Free, no signup, no watermark."
      bestFor={[
        'Realtors posting listing photos to their IG grid',
        'Salons, med-spas, and beauty pros posting before/afters',
        'Contractors sharing job-site photos on the IG feed',
        'Anyone tired of IG cropping their photos badly',
      ]}
      steps={[
        'Drop a JPG, PNG, WebP, or HEIC photo (max 20 MB).',
        'Click "Convert & Download" — output is exactly 1080×1080 JPG.',
        'Upload to Instagram from your phone or laptop.',
      ]}
      faqs={[
        { q: 'What dimensions does Instagram actually use?',
          a: 'Instagram displays square feed posts at 1080×1080 pixels. If you upload something larger, IG silently downsizes it; smaller and it gets stretched and pixelated. 1080×1080 is the sweet spot.' },
        { q: 'Can I get other Instagram sizes (story, reel)?',
          a: 'Yes — for stories (1080×1920) use our free Image Resizer with the Instagram Story preset. For reels and other formats too. Or sign up and use a Beauty / Real-estate / Contractor Pack which includes every IG size in one go.' },
        { q: 'Will faces or important parts get cropped out?',
          a: 'We center-crop, which works for most photos because subjects tend to be centered. If your subject is off-center, use the full Image Resizer with "Fit inside" mode to preserve the entire image (with letterboxing).' },
        { q: 'Does Instagram strip my image quality?',
          a: 'IG re-compresses uploads. Starting from a clean, properly-sized 1080×1080 JPG (like this tool produces) gives you the best result IG will allow.' },
        { q: 'Is there a daily limit?',
          a: '30 free conversions per IP per hour — plenty for typical use. If you want unlimited or batch processing, sign up for a Con-vrt account.' },
      ]}
      upsell={{
        href:  '/signup',
        title: 'Posting more than just IG?',
        body:  'Con-vrt makes Instagram square + story + Facebook + Google Business + website versions of every photo in one upload. Built for businesses that post to multiple platforms.',
      }}
      cfg={{ outputFormat: 'jpeg', width: 1080, height: 1080, fit: 'cover', quality: 90, fileSuffix: 'instagram-square' }}
    />
  );
}
