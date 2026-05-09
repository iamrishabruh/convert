/**
 * Resend wrapper for transactional email.
 *
 * If RESEND_API_KEY is not set, every send returns ok=false with a clear
 * "RESEND_API_KEY missing" error rather than throwing — this keeps the worker
 * from crashing when the optional dep isn't configured.
 *
 * Caller is responsible for catching/logging failures (Promise.allSettled is
 * used in the worker so one bad recipient never blocks the others).
 */

import { Resend } from 'resend';

export type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text?: string;
};

export type SendEmailResult =
  | { ok: true; id: string | null }
  | { ok: false; error: string };

let cached: Resend | null | undefined;

function getResend(): Resend | null {
  if (cached !== undefined) return cached;
  const key = process.env.RESEND_API_KEY;
  if (!key) { cached = null; return null; }
  cached = new Resend(key);
  return cached;
}

function getFromAddress(): string {
  return process.env.RESEND_FROM_EMAIL || 'Con-vrt <noreply@con-vrt.com>';
}

/** Basic RFC 5322-ish email validator. Good enough for form input. */
export function isValidEmail(input: string): boolean {
  const trimmed = input.trim();
  if (trimmed.length < 3 || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const resend = getResend();
  if (!resend) return { ok: false, error: 'RESEND_API_KEY missing' };

  if (!isValidEmail(input.to)) {
    return { ok: false, error: `Invalid recipient: ${input.to}` };
  }

  try {
    const result = await resend.emails.send({
      from: getFromAddress(),
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });
    if (result.error) return { ok: false, error: result.error.message };
    return { ok: true, id: result.data?.id ?? null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, error: msg };
  }
}
