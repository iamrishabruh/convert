/**
 * Auto room detection via OpenAI Vision (gpt-4o-mini).
 *
 * Cost note: ~$0.001 per image at the time of writing (May 2026). Cheap enough
 * to run on every photo for Pro users. Caller decides whether to invoke this.
 *
 * Failure mode: returns 'other' on any error (missing key, network, parse,
 * invalid model response). Never throws — the worker should not fail a job
 * just because the optional auto-detect step couldn't reach OpenAI.
 */

import sharp from 'sharp';
import { ROOM_LABELS, RoomLabel } from '@/lib/plans';

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';
const MODEL = 'gpt-4o-mini';
const THUMB_PX = 512;

export async function detectRoom(buffer: Buffer): Promise<RoomLabel> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return 'other';

  let dataUrl: string;
  try {
    const thumb = await sharp(buffer, { failOn: 'none' })
      .rotate()
      .resize({ width: THUMB_PX, withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer();
    dataUrl = `data:image/jpeg;base64,${thumb.toString('base64')}`;
  } catch {
    return 'other';
  }

  const allowed = ROOM_LABELS.join(', ');
  const prompt =
    `What room or area of a property is shown in this photo? ` +
    `Answer with EXACTLY ONE of these labels and nothing else: ${allowed}. ` +
    `If the photo doesn't fit any, answer "other".`;

  try {
    const res = await fetch(OPENAI_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 12,
        temperature: 0,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: dataUrl, detail: 'low' } },
            ],
          },
        ],
      }),
    });
    if (!res.ok) return 'other';
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const raw = json.choices?.[0]?.message?.content?.trim().toLowerCase() ?? '';
    return normaliseRoomLabel(raw);
  } catch {
    return 'other';
  }
}

/**
 * Maps a free-form model response to one of our allowed room labels.
 * Tolerates extra punctuation, "the kitchen.", "Kitchen!", etc.
 */
export function normaliseRoomLabel(raw: string): RoomLabel {
  const cleaned = raw
    .toLowerCase()
    .replace(/^the\s+/, '')
    .replace(/[^a-z\- ]/g, '')
    .replace(/\s+/g, '-')
    .trim();
  if ((ROOM_LABELS as readonly string[]).includes(cleaned)) return cleaned as RoomLabel;
  // Common aliases the model might emit
  const aliases: Record<string, RoomLabel> = {
    'lounge': 'living-room',
    'living': 'living-room',
    'family-room': 'living-room',
    'master-bedroom': 'bedroom',
    'guest-bedroom': 'bedroom',
    'half-bath': 'bathroom',
    'powder-room': 'bathroom',
    'study': 'office',
    'home-office': 'office',
    'workshop': 'garage',
    'yard': 'backyard',
    'garden': 'backyard',
    'patio': 'backyard',
    'front-yard': 'exterior',
    'house-front': 'exterior',
    'driveway': 'exterior',
    'eat-in-kitchen': 'kitchen',
  };
  return aliases[cleaned] ?? 'other';
}
