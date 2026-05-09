import { ImageResponse } from 'next/og';

/**
 * Dynamic Open Graph image for the homepage and any page that doesn't override it.
 *
 * What this controls:
 *   When someone shares any con-vrt.com URL on Twitter / LinkedIn / Slack / iMessage /
 *   Facebook / Discord, the social platform fetches this image and uses it as the
 *   preview card. Without an OG image, you get an awkward generic / blank preview.
 *
 * How it works:
 *   Next.js renders this React component into a 1200×630 PNG at request time using
 *   Satori under the hood. Cached by both Vercel's edge network AND the social
 *   platform that fetches it, so it's effectively free at runtime.
 *
 * To override per-page later (e.g. a different OG image for /pricing or /tools):
 *   add another opengraph-image.tsx alongside that page's page.tsx.
 */

export const runtime = 'edge';
export const alt = 'Con-vrt — Business image packs in one click';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
          backgroundColor: '#F5F2EA',
          // Subtle warm gradient to match the live site's vibe
          backgroundImage:
            'radial-gradient(circle at 12% 10%, rgba(255, 170, 120, 0.55), transparent 38%),' +
            'radial-gradient(circle at 88% 8%,  rgba(255, 140, 170, 0.45), transparent 36%),' +
            'radial-gradient(circle at 50% 92%, rgba(255, 200, 100, 0.40), transparent 42%)',
        }}
      >
        {/* Top — eyebrow + wordmark */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              display: 'flex',
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: 4,
              color: '#6E6960',
              textTransform: 'uppercase',
            }}
          >
            Business Image Packs
          </div>

          {/* Wordmark with bracket corners — matches the watermark badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              marginTop: 28,
              fontSize: 168,
              fontWeight: 900,
              letterSpacing: -8,
              color: '#1F1F1E',
              lineHeight: 1,
            }}
          >
            Con-vrt
          </div>

          <div
            style={{
              display: 'flex',
              marginTop: 28,
              fontSize: 36,
              fontWeight: 500,
              color: '#1F1F1E',
              lineHeight: 1.2,
              maxWidth: 920,
            }}
          >
            Upload once. Get every platform-ready image — Instagram, Facebook,
            Google Business, MLS — in a single ZIP.
          </div>
        </div>

        {/* Bottom — domain + value props */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
          }}
        >
          <div style={{ display: 'flex', gap: 32 }}>
            {[
              ['7', 'platform sizes'],
              ['20', 'free credits/mo'],
              ['$0', 'to start'],
            ].map(([n, l]) => (
              <div key={l} style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ fontSize: 56, fontWeight: 900, color: '#1F1F1E', lineHeight: 1 }}>{n}</div>
                <div style={{ fontSize: 18, fontWeight: 600, color: '#6E6960', marginTop: 6, textTransform: 'uppercase', letterSpacing: 2 }}>
                  {l}
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              padding: '14px 24px',
              backgroundColor: '#1F1F1E',
              color: '#F5F2EA',
              fontSize: 24,
              fontWeight: 700,
              letterSpacing: 2,
              textTransform: 'uppercase',
            }}
          >
            con-vrt.com
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
