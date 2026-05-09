import type { Metadata } from 'next';
import { ToolPageShell } from '@/components/ToolPageShell';

export const metadata: Metadata = {
  title: 'HEIC to JPG Converter — Free, iPhone-Friendly · Con-vrt',
  description: 'Convert iPhone HEIC photos to JPG online for free. Works with HEIC, HEIF, and Live Photos. No signup, no watermark, processed in seconds.',
  alternates: { canonical: '/tools/heic-to-jpg' },
};

export default function Page() {
  return (
    <ToolPageShell
      slug="heic-to-jpg"
      h1="HEIC to JPG Converter"
      intro="iPhone takes photos in HEIC by default — a great format that almost no website, MLS, or social platform actually accepts. Drop your HEIC file here and get a clean JPG back in seconds. Free, no signup, no watermark."
      bestFor={[
        'Real-estate agents uploading iPhone listing photos to MLS',
        'Anyone whose tools refuse HEIC ("unsupported file type")',
        'Sending iPhone photos to Windows users or Android phones',
        'Embedding iPhone photos in email campaigns and PDFs',
      ]}
      steps={[
        'Drop your .heic or .heif file (max 20 MB) into the upload area.',
        'Click "Convert & Download" — image dimensions stay the same.',
        'Use the JPG anywhere a normal photo file is accepted.',
      ]}
      faqs={[
        { q: 'Why does my iPhone save photos as HEIC?',
          a: 'iOS uses HEIC because it produces files about half the size of JPGs at the same quality. The trade-off is that older software, MLS systems, and some websites do not accept HEIC.' },
        { q: 'Can I make my iPhone take JPGs by default?',
          a: 'Yes — Settings → Camera → Formats → "Most Compatible". That switches the camera to JPG. New photos will be JPG; existing HEIC photos still need converting (with this tool).' },
        { q: 'Will the JPG look as good as the HEIC?',
          a: 'For most photos the JPG is visually identical at our default quality (88). The file size will be roughly 1.5–2× larger, which is the cost of universal compatibility.' },
        { q: 'Are my photos kept on your server?',
          a: 'No. Files are processed in memory and discarded immediately after the JPG is returned to you.' },
        { q: 'I have hundreds of HEIC photos — is there a faster way?',
          a: 'Yes. Sign up for Con-vrt (free) and run a Real Estate Listing Pack — every output is a platform-ready JPG, and you can upload multiple HEIC files at once.' },
      ]}
      upsell={{
        href:  '/signup',
        title: 'Got a folder of iPhone photos to deliver?',
        body:  'Con-vrt converts multiple iPhone HEIC photos into MLS-ready JPGs, watermarked listings, Instagram squares, Google Business and email-sized versions — all in one ZIP per upload.',
      }}
      cfg={{ outputFormat: 'jpeg', quality: 92, fileSuffix: 'jpg', acceptHint: 'HEIC, HEIF, JPG, PNG, WebP · up to 20 MB' }}
    />
  );
}
