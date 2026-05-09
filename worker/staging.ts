/**
 * Virtual staging via Replicate.
 *
 * Why Replicate? It's the only API that exposes purpose-trained interior /
 * empty-room → furnished-room models behind a stable HTTP endpoint with
 * pay-per-call pricing. The underlying model can be swapped via env without
 * code changes.
 *
 * Default model: `adirik/interior-design`
 *   - SDXL-derived, prompt-conditioned interior generation
 *   - Accepts an input image + prompt, returns a furnished variant
 *   - Costs ~$0.04–$0.10 per call (we charge 4 extra credits per staged photo)
 *
 * Override with `REPLICATE_STAGING_MODEL` if you find a better model. Format
 * is either `"owner/model"` (uses the latest version) or
 * `"owner/model:VERSION_HASH"` for pinning.
 *
 * Failure mode: throws on any network / API / decoding error. The worker
 * catches and falls back to the unstaged source for that file (and refunds
 * the extra credits via `refund_usage`).
 */

import sharp from 'sharp';
import { StageableRoom } from '@/lib/plans';

const REPLICATE_BASE = 'https://api.replicate.com/v1';
const POLL_INTERVAL_MS = 1500;
const MAX_POLL_ATTEMPTS = 80; // ~2 min cap

const ROOM_PROMPT: Record<StageableRoom, string> = {
  'living-room': 'a tastefully furnished modern living room with sofa, coffee table, area rug, plants, and warm natural light, photorealistic interior photo',
  'bedroom':     'a cozy modern bedroom with a queen bed, bedside tables, soft lighting, and minimal decor, photorealistic interior photo',
  'dining-room': 'a modern dining room with a wood dining table, six chairs, pendant light overhead, and warm natural light, photorealistic interior photo',
  'office':      'a modern home office with a wood desk, ergonomic chair, bookshelves, and natural light from a window, photorealistic interior photo',
  'kitchen':     'a modern kitchen with stainless steel appliances, marble countertops, bar stools, and pendant lights, photorealistic interior photo',
};

type StartResponse = {
  id: string;
  status: string;
  urls?: { get?: string };
  error?: string | null;
};

type PollResponse = {
  id: string;
  status: 'starting' | 'processing' | 'succeeded' | 'failed' | 'canceled';
  output?: string | string[] | null;
  error?: string | null;
};

function getModelRef(): string {
  return process.env.REPLICATE_STAGING_MODEL || 'adirik/interior-design';
}

async function fetchJson<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const text = await res.text();
  let body: unknown;
  try { body = text ? JSON.parse(text) : {}; } catch { body = { _raw: text }; }
  if (!res.ok) {
    const msg = (body as { detail?: string; error?: string })?.detail
             ?? (body as { detail?: string; error?: string })?.error
             ?? `HTTP ${res.status}`;
    throw new Error(`Replicate ${res.status}: ${msg}`);
  }
  return body as T;
}

/**
 * Sends one inpaint/staging job to Replicate, waits for it to finish, and
 * downloads the resulting image as a Buffer.
 *
 * Throws on:
 *   - missing REPLICATE_API_TOKEN
 *   - HTTP error from Replicate
 *   - prediction status === 'failed' or 'canceled'
 *   - poll timeout
 *   - empty / un-downloadable output URL
 */
export async function virtualStageImage(buffer: Buffer, roomType: StageableRoom): Promise<Buffer> {
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) throw new Error('REPLICATE_API_TOKEN is not set — cannot virtually stage.');

  const ref   = getModelRef();
  const slug  = ref.includes(':') ? null : ref;          // "owner/model"
  const ver   = ref.includes(':') ? ref.split(':')[1] : null;
  const start = slug
    ? `${REPLICATE_BASE}/models/${slug}/predictions`     // latest-version endpoint
    : `${REPLICATE_BASE}/predictions`;

  // Normalize to a moderately-sized JPEG before base64-encoding. The source
  // could be PNG, WebP, or HEIC — the data URL needs to honestly describe
  // its payload, and most staging models also cap input dimensions, so a
  // long-edge resize keeps payloads under ~3 MB and avoids 413 errors.
  let normalized: Buffer;
  try {
    normalized = await sharp(buffer, { failOn: 'none' })
      .rotate()
      .resize({ width: 1536, height: 1536, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 88 })
      .toBuffer();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Could not prepare image for staging: ${msg}`);
  }
  const dataUrl = `data:image/jpeg;base64,${normalized.toString('base64')}`;
  const inputBody = ver ? { version: ver, input: buildInput(dataUrl, roomType) }
                        : { input: buildInput(dataUrl, roomType) };

  const created = await fetchJson<StartResponse>(start, {
    method: 'POST',
    headers: {
      Authorization: `Token ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'wait=5', // try sync-ish path; falls back to polling below
    },
    body: JSON.stringify(inputBody),
  });

  if (created.status === 'failed' || created.status === 'canceled') {
    throw new Error(`Replicate prediction failed at start: ${created.error || created.status}`);
  }

  // Poll until terminal
  const pollUrl = created.urls?.get || `${REPLICATE_BASE}/predictions/${created.id}`;
  let attempts = 0;
  let final: PollResponse = created as PollResponse;
  while (final.status !== 'succeeded' && final.status !== 'failed' && final.status !== 'canceled') {
    if (attempts++ >= MAX_POLL_ATTEMPTS) throw new Error('Replicate timed out (>2min)');
    await new Promise(r => setTimeout(r, POLL_INTERVAL_MS));
    final = await fetchJson<PollResponse>(pollUrl, {
      method: 'GET',
      headers: { Authorization: `Token ${token}` },
    });
  }
  if (final.status !== 'succeeded') {
    throw new Error(`Replicate prediction ${final.status}: ${final.error || 'no error message'}`);
  }

  const outputUrl = Array.isArray(final.output) ? final.output[0] : final.output;
  if (!outputUrl || typeof outputUrl !== 'string') {
    throw new Error('Replicate succeeded but returned no output URL.');
  }

  const dlRes = await fetch(outputUrl);
  if (!dlRes.ok) throw new Error(`Failed to download staged image: HTTP ${dlRes.status}`);
  return Buffer.from(await dlRes.arrayBuffer());
}

function buildInput(dataUrl: string, roomType: StageableRoom): Record<string, unknown> {
  // adirik/interior-design's published schema uses `image` + `prompt` +
  // `guidance_scale` + `num_inference_steps`. Other staging models follow a
  // similar shape; if you swap models, adjust here.
  return {
    image: dataUrl,
    prompt: ROOM_PROMPT[roomType],
    negative_prompt: 'lowres, blurry, distorted, watermark, people, text, low quality',
    guidance_scale: 15,
    num_inference_steps: 50,
    prompt_strength: 0.8,
  };
}
