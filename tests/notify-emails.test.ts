import assert from 'node:assert/strict';
import test from 'node:test';
import { isValidEmail } from '@/lib/email';

/**
 * Mirror of the buildNotifyList helper in app/api/jobs/create/route.ts.
 * Kept inline so tests don't have to import the full Next.js handler.
 */
function buildNotifyList(
  rawEmails: string,
  notifyMe: boolean,
  requesterEmail: string | undefined,
  maxAdditional: number,
): { ok: true; emails: string[] } | { ok: false; error: string } {
  const additional = rawEmails.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  for (const e of additional) if (!isValidEmail(e)) return { ok: false, error: `Invalid email: ${e}` };
  const dedupAdditional = Array.from(new Set(additional));
  if (dedupAdditional.length > maxAdditional) {
    return { ok: false, error: `Too many extra recipients — max ${maxAdditional} on this plan.` };
  }
  const out = new Set<string>(dedupAdditional);
  if (notifyMe && requesterEmail) out.add(requesterEmail.toLowerCase());
  return { ok: true, emails: Array.from(out) };
}

test('isValidEmail accepts and rejects realistic samples', () => {
  assert.equal(isValidEmail('foo@bar.com'), true);
  assert.equal(isValidEmail('a.b+c@d.io'), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidEmail('a@b'), false);
  assert.equal(isValidEmail(''), false);
  assert.equal(isValidEmail('  '), false);
});

test('free plan (max 0): notifyMe only sends to requester', () => {
  const r = buildNotifyList('', true, 'me@example.com', 0);
  assert.deepEqual(r, { ok: true, emails: ['me@example.com'] });
});

test('free plan: extra recipients rejected with 402-style error', () => {
  const r = buildNotifyList('extra@example.com', true, 'me@example.com', 0);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /max 0/);
});

test('business plan (max 5): merges and dedupes case-insensitively', () => {
  const r = buildNotifyList(
    'Assistant@Apex.com, partner@example.com, ASSISTANT@apex.com',
    true,
    'Owner@Apex.com',
    5,
  );
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.deepEqual(
      [...r.emails].sort(),
      ['assistant@apex.com', 'owner@apex.com', 'partner@example.com'].sort(),
    );
  }
});

test('notifyMe=false: requester is NOT auto-added', () => {
  const r = buildNotifyList('partner@example.com', false, 'me@example.com', 5);
  assert.deepEqual(r, { ok: true, emails: ['partner@example.com'] });
});

test('rejects malformed email entries', () => {
  const r = buildNotifyList('bad email, nope@@x', true, 'me@example.com', 5);
  assert.equal(r.ok, false);
});

test('exceeding plan max returns specific error mentioning the limit', () => {
  const r = buildNotifyList('a@x.com,b@x.com,c@x.com,d@x.com,e@x.com,f@x.com', true, 'me@example.com', 5);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /max 5/);
});

test('notifyMe=true with no requester email: silently drops the auto-add', () => {
  const r = buildNotifyList('partner@example.com', true, undefined, 5);
  assert.deepEqual(r, { ok: true, emails: ['partner@example.com'] });
});
