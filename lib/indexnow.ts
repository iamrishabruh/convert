/**
 * IndexNow — tells Bing (and Yandex, DuckDuckGo, etc.) about new or updated
 * URLs *immediately* instead of waiting for them to crawl naturally.
 *
 * Protocol overview:
 *   1. We host a verification key at /<KEY>.txt (lives in public/).
 *   2. We POST a list of URLs + the key to api.indexnow.org.
 *   3. The search engine fetches /<KEY>.txt to verify ownership.
 *   4. If the fetched content matches the submitted key, the URLs are queued.
 *
 * Spec:           https://www.indexnow.org/documentation
 * Currently used by: Bing, Yandex, Seznam, Naver, Yep
 *                    (Google does NOT participate — for Google use Search Console)
 */

export const INDEXNOW_KEY = '5d3f8a2c4b1e6d9f7a8c2b5e4d1f9a3c';

export type IndexNowResult = {
  ok:         boolean;
  status:     number;
  submitted:  number;
  message:    string;
};

/**
 * Pings IndexNow with the given list of absolute URLs.
 * Returns a structured result; never throws on a non-2xx status.
 *
 * Limits per IndexNow spec:
 *   - Max 10,000 URLs per request → we batch.
 *   - All URLs must share the same `host` as configured.
 */
export async function pingIndexNow(siteUrl: string, urls: string[]): Promise<IndexNowResult> {
  if (!urls.length) {
    return { ok: true, status: 200, submitted: 0, message: 'No URLs to submit.' };
  }

  const base = siteUrl.replace(/\/$/, '');
  const host = new URL(base).hostname;

  // Filter out any URL that doesn't belong to this host (IndexNow rejects mixed hosts)
  const filtered = urls.filter(u => {
    try { return new URL(u).hostname === host; } catch { return false; }
  });
  if (!filtered.length) {
    return { ok: false, status: 400, submitted: 0, message: 'No URLs match the configured host.' };
  }

  // Batch in chunks of 10,000 (the spec max). Realistically you'll never hit this.
  const BATCH_SIZE = 10_000;
  let totalSubmitted = 0;
  let lastStatus = 0;
  let lastBody = '';

  for (let i = 0; i < filtered.length; i += BATCH_SIZE) {
    const batch = filtered.slice(i, i + BATCH_SIZE);
    const res = await fetch('https://api.indexnow.org/IndexNow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host,
        key:         INDEXNOW_KEY,
        keyLocation: `${base}/${INDEXNOW_KEY}.txt`,
        urlList:     batch,
      }),
    });
    lastStatus = res.status;
    lastBody = await res.text().catch(() => '');
    if (res.ok) totalSubmitted += batch.length;
    else break;
  }

  // IndexNow returns 200 (accepted) or 202 (accepted, processing). Both are OK.
  // 400 = bad URLs / wrong host. 403 = key file unreachable. 422 = URLs do not match host.
  return {
    ok:        lastStatus >= 200 && lastStatus < 300,
    status:    lastStatus,
    submitted: totalSubmitted,
    message:   lastBody || (lastStatus < 300 ? 'Accepted' : 'Failed'),
  };
}
