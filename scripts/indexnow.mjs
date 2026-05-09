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

// Load env from .env.local first (matches worker/worker.ts behavior). Inline
// `SITE_URL=…` env var still wins because dotenv won't override existing keys.
import { config } from 'dotenv';
config({ path: '.env.local' });

const KEY  = '5d3f8a2c4b1e6d9f7a8c2b5e4d1f9a3c';
const SITE = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');

if (!SITE) {
  console.error('✗ Set NEXT_PUBLIC_SITE_URL (or SITE_URL) in your environment first.');
  console.error('  Quick fix:   SITE_URL=https://your-domain.com npm run indexnow');
  process.exit(1);
}

// IndexNow rejects non-public URLs — Bing/Yandex/etc. can't reach localhost.
// Bail early with a clear message instead of letting the API return a confusing 422.
if (/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|::1)(:|\/|$)/i.test(SITE)) {
  console.error(`✗ Configured site URL is "${SITE}", which is not publicly reachable.`);
  console.error('  IndexNow requires a real, publicly-resolvable domain.');
  console.error('  Override for this run:   SITE_URL=https://your-domain.com npm run indexnow');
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
const payload = JSON.stringify({
  host,
  key:         KEY,
  keyLocation: `${SITE}/${KEY}.txt`,
  urlList:     urls,
});

// Try the generic endpoint first; if it fails (network or 5xx) fall through
// to Bing's direct endpoint. Both speak the same protocol — Bing redistributes
// to other IndexNow participants too. Some networks/ISPs flake on api.indexnow.org;
// having a fallback turns a fatal crash into a usable submission.
const ENDPOINTS = [
  'https://api.indexnow.org/IndexNow',
  'https://www.bing.com/indexnow',
];

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/** POST to one endpoint with retries on network or 5xx errors. */
async function submit(endpoint, attempt = 1) {
  const MAX_ATTEMPTS = 3;
  try {
    const res = await fetch(endpoint, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body:    payload,
    });
    const text = await res.text().catch(() => '');
    if (res.ok) return { ok: true, status: res.status, body: text, endpoint };
    // 4xx is a real rejection, no point retrying
    if (res.status < 500) return { ok: false, status: res.status, body: text, endpoint };
    // 5xx — transient, retry with backoff
    if (attempt < MAX_ATTEMPTS) {
      const delay = 500 * 2 ** attempt;
      console.log(`  · ${endpoint} returned ${res.status}, retrying in ${delay}ms (attempt ${attempt + 1}/${MAX_ATTEMPTS})`);
      await sleep(delay);
      return submit(endpoint, attempt + 1);
    }
    return { ok: false, status: res.status, body: text, endpoint };
  } catch (err) {
    // Network error (ECONNRESET, ETIMEDOUT, DNS, TLS handshake, etc.)
    const msg = err?.cause?.code || err?.code || err?.message || 'unknown network error';
    if (attempt < MAX_ATTEMPTS) {
      const delay = 500 * 2 ** attempt;
      console.log(`  · ${endpoint} network error (${msg}), retrying in ${delay}ms (attempt ${attempt + 1}/${MAX_ATTEMPTS})`);
      await sleep(delay);
      return submit(endpoint, attempt + 1);
    }
    return { ok: false, status: 0, body: msg, endpoint, networkError: true };
  }
}

let result = null;
for (const endpoint of ENDPOINTS) {
  console.log(`→ Trying ${endpoint}`);
  result = await submit(endpoint);
  if (result.ok) break;
  if (!result.networkError && result.status < 500) break; // don't fall through on 4xx — same payload would fail elsewhere too
  console.log(`  · ${endpoint} unavailable, falling back…`);
}

if (result?.ok) {
  console.log(`✓ Submitted ${urls.length} URLs via ${result.endpoint} (HTTP ${result.status}). Bing, Yandex, DuckDuckGo will start crawling within minutes.`);
  process.exit(0);
}

console.error(`\n✗ IndexNow submission failed.`);
console.error(`  Final attempt: ${result?.endpoint || '?'} → ${result?.networkError ? `network error: ${result.body}` : `HTTP ${result?.status}: ${result?.body || '(empty body)'}`}`);
console.error('\n  Common causes:');
console.error(`  - Key file at ${SITE}/${KEY}.txt is unreachable (403 from IndexNow)`);
console.error(`  - URLs in sitemap point to a different host than ${host} (422)`);
console.error(`  - Corporate firewall / VPN blocking outbound HTTPS to api.indexnow.org or www.bing.com`);
console.error(`  - Transient network blip — wait 1-2 min and retry`);
process.exit(1);
