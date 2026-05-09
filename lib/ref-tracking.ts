/**
 * Lightweight client-side attribution capture.
 *
 * On every page load we look for tracking params in the URL:
 *   ?ref=…                — generic source tag
 *   ?utm_source=… etc.   — standard UTM params
 *
 * If found, we persist them in localStorage with a 30-day TTL. When the user
 * eventually signs up, the signup page reads `getAttribution()` and submits it
 * with the new account so we can attribute later in analytics / Supabase.
 *
 * Storage shape:
 *   { ref?: string; utm_source?: string; utm_medium?: string; utm_campaign?: string;
 *     landing: string; capturedAt: number }
 *
 * Browser-only — every function is no-op on the server.
 */

const KEY = 'convrt:attribution:v1';
const TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export type Attribution = {
  ref?:          string;
  utm_source?:   string;
  utm_medium?:   string;
  utm_campaign?: string;
  landing:       string;
  capturedAt:    number;
};

function safeStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try { return window.localStorage; } catch { return null; }
}

/**
 * Capture any tracking params present in the current URL.
 * Should be called once on app mount (see components/RefTracker.tsx).
 * First-touch attribution: never overwrites an existing entry within the TTL.
 */
export function captureAttribution(): void {
  const storage = safeStorage();
  if (!storage) return;

  // First-touch: bail if we already have a fresh attribution
  try {
    const raw = storage.getItem(KEY);
    if (raw) {
      const existing: Attribution = JSON.parse(raw);
      if (Date.now() - existing.capturedAt < TTL_MS) return;
    }
  } catch { /* fall through and re-capture */ }

  const params = new URLSearchParams(window.location.search);
  const ref          = params.get('ref')          ?? undefined;
  const utm_source   = params.get('utm_source')   ?? undefined;
  const utm_medium   = params.get('utm_medium')   ?? undefined;
  const utm_campaign = params.get('utm_campaign') ?? undefined;

  // Nothing to capture — don't write empty attribution
  if (!ref && !utm_source && !utm_medium && !utm_campaign) return;

  const entry: Attribution = {
    ref, utm_source, utm_medium, utm_campaign,
    landing:    window.location.pathname,
    capturedAt: Date.now(),
  };

  try { storage.setItem(KEY, JSON.stringify(entry)); }
  catch { /* quota exceeded — silently ignore */ }
}

/** Returns the stored attribution if still within TTL, otherwise null. */
export function getAttribution(): Attribution | null {
  const storage = safeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const entry: Attribution = JSON.parse(raw);
    if (Date.now() - entry.capturedAt > TTL_MS) {
      storage.removeItem(KEY);
      return null;
    }
    return entry;
  } catch {
    return null;
  }
}

/** Clear stored attribution (e.g. after successful signup attribution). */
export function clearAttribution(): void {
  safeStorage()?.removeItem(KEY);
}
