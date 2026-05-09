#!/usr/bin/env node
/**
 * Pings IndexNow with every URL currently in your live sitemap.
 *
 * Usage:
 *   npm run indexnow              # uses NEXT_PUBLIC_SITE_URL from env
 *   SITE_URL=https://con-vrt.com npm run indexnow
 *
 * When to run:
 *   - After adding new SEO pages (cities, comparisons, templates).
 *   - After significant content rewrites you want indexed quickly.
 *   - You DON'T need to run this on every deploy — IndexNow dedupes, but
 *     it's still polite to only ping when something actually changed.
 *
 * Why fetch the sitemap instead of importing seo-data.ts directly:
 *   The sitemap is the single source of truth for what's publicly indexable.
 *   If new pages get added later (anywhere — not just to seo-data.ts), they
 *   automatically get pinged here too. No need to update this script.
 */

import 'dotenv/config';

const KEY = '5d3f8a2c4b1e6d9f7a8c2b5e4d1f9a3c';
const SITE = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');

if (!SITE) {
  console.error('✗ Set NEXT_PUBLIC_SITE_URL (or SITE_URL) in your environment first.');
  process.exit(1);
}

console.log(`→ Fetching sitemap from ${SITE}/sitemap.xml`);

const sitemapRes = await fetch(`${SITE}/sitemap.xml`);
if (!sitemapRes.ok) {
  console.error(`✗ Sitemap fetch failed: HTTP ${sitemapRes.status}. Is the site deployed and reachable?`);
  process.exit(1);
}

const xml  = await sitemapRes.text();
const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1].trim());

if (!urls.length) {
  console.error('✗ Sitemap returned 0 URLs — something is wrong with /sitemap.xml.');
  process.exit(1);
}

console.log(`→ Found ${urls.length} URLs. Submitting to IndexNow…`);

const host = new URL(SITE).hostname;
const res = await fetch('https://api.indexnow.org/IndexNow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({
    host,
    key:         KEY,
    keyLocation: `${SITE}/${KEY}.txt`,
    urlList:     urls,
  }),
});

const body = await res.text().catch(() => '');

if (res.ok) {
  console.log(`✓ Submitted ${urls.length} URLs to IndexNow (HTTP ${res.status}). Bing, Yandex, DuckDuckGo will start crawling within minutes.`);
} else {
  console.error(`✗ IndexNow rejected the submission: HTTP ${res.status} — ${body}`);
  console.error('  Common causes:');
  console.error('  - Key file at ' + SITE + '/' + KEY + '.txt is unreachable (403)');
  console.error('  - URLs in sitemap point to a different host (422)');
  process.exit(1);
}
