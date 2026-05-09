import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://con-vrt.com').replace(/\/$/, '');
  return {
    rules: [
      {
        userAgent: '*',
        allow:     '/',
        // Don't index authenticated app routes or API endpoints
        disallow:  ['/app/', '/api/', '/admin'],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
