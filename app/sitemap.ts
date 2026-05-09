import type { MetadataRoute } from 'next';
import { ALL_FREE_TOOLS } from '@/lib/free-tools';
import { FOR_PAGES, USE_CASE_PAGES, COMPARE_PAGES, TEMPLATE_PAGES } from '@/lib/seo-data';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://con-vrt.com').replace(/\/$/, '');
  const now  = new Date();

  // Static high-priority pages
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${base}/`,                    lastModified: now, changeFrequency: 'weekly',  priority: 1.0 },
    { url: `${base}/pricing`,             lastModified: now, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${base}/signup`,              lastModified: now, changeFrequency: 'yearly',  priority: 0.7 },
    { url: `${base}/login`,               lastModified: now, changeFrequency: 'yearly',  priority: 0.3 },
    { url: `${base}/tools`,               lastModified: now, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${base}/presets/real-estate`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/presets/contractors`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/presets/beauty`,      lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/legal/terms`,         lastModified: now, changeFrequency: 'yearly',  priority: 0.2 },
    { url: `${base}/legal/privacy`,       lastModified: now, changeFrequency: 'yearly',  priority: 0.2 },
  ];

  const toolPages: MetadataRoute.Sitemap = ALL_FREE_TOOLS.map(t => ({
    url:             `${base}/tools/${t.slug}`,
    lastModified:    now,
    changeFrequency: 'monthly',
    priority:        0.8,
  }));

  const forPages: MetadataRoute.Sitemap = FOR_PAGES.map(p => ({
    url:             `${base}/for/${p.slug}`,
    lastModified:    now,
    changeFrequency: 'monthly',
    priority:        0.6,
  }));

  const useCasePages: MetadataRoute.Sitemap = USE_CASE_PAGES.map(p => ({
    url:             `${base}/use-cases/${p.slug}`,
    lastModified:    now,
    changeFrequency: 'monthly',
    priority:        0.7,
  }));

  const comparePages: MetadataRoute.Sitemap = COMPARE_PAGES.map(p => ({
    url:             `${base}/compare/${p.slug}`,
    lastModified:    now,
    changeFrequency: 'monthly',
    priority:        0.6,
  }));

  const templatePages: MetadataRoute.Sitemap = TEMPLATE_PAGES.map(p => ({
    url:             `${base}/templates/${p.slug}`,
    lastModified:    now,
    changeFrequency: 'monthly',
    priority:        0.6,
  }));

  return [
    ...staticPages,
    ...toolPages,
    ...forPages,
    ...useCasePages,
    ...comparePages,
    ...templatePages,
  ];
}
