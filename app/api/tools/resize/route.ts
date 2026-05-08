import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import IORedis from 'ioredis';

export const runtime = 'nodejs';
export const maxDuration = 30;

const RATE_LIMIT = 30;        // requests
const RATE_WINDOW = 60 * 60;  // per hour (seconds)
const MAX_INPUT_BYTES = 20 * 1024 * 1024; // 20MB
const ACCEPTED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/gif', 'image/tiff']);

function getIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'anonymous'
  );
}

async function checkRateLimit(ip: string): Promise<{ allowed: boolean; remaining: number; resetIn: number }> {
  let redis: IORedis | null = null;
  try {
    redis = new IORedis(process.env.REDIS_URL!, { maxRetriesPerRequest: 1, enableReadyCheck: false, connectTimeout: 3000, lazyConnect: false });
    const key = `resize:rl:${ip}`;
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, RATE_WINDOW);
    const ttl = await redis.ttl(key);
    return {
      allowed: count <= RATE_LIMIT,
      remaining: Math.max(0, RATE_LIMIT - count),
      resetIn: ttl
    };
  } catch {
    // Redis unavailable — allow the request rather than blocking users
    return { allowed: true, remaining: RATE_LIMIT, resetIn: RATE_WINDOW };
  } finally {
    redis?.disconnect();
  }
}

export async function POST(req: NextRequest) {
  const ip = getIp(req);
  const rl = await checkRateLimit(ip);

  const headers = {
    'X-RateLimit-Limit': String(RATE_LIMIT),
    'X-RateLimit-Remaining': String(rl.remaining),
    'X-RateLimit-Reset': String(rl.resetIn),
  };

  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. You can resize ${RATE_LIMIT} images per hour. Resets in ${Math.ceil(rl.resetIn / 60)} min.` },
      { status: 429, headers }
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Invalid form data.' }, { status: 400 });
  }

  const file = form.get('image');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'No image uploaded.' }, { status: 400 });
  }

  if (!ACCEPTED.has(file.type)) {
    return NextResponse.json({ error: `Unsupported format: ${file.type || 'unknown'}. Use JPG, PNG, WebP, HEIC, GIF, or TIFF.` }, { status: 400 });
  }

  if (file.size > MAX_INPUT_BYTES) {
    return NextResponse.json({ error: `File is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum is 20MB.` }, { status: 400 });
  }

  const rawW = Number(form.get('width'));
  const rawH = Number(form.get('height'));
  const format = String(form.get('format') || 'jpeg') as 'jpeg' | 'webp' | 'png';
  const quality = Math.min(100, Math.max(1, Number(form.get('quality') || 85)));
  const fit = String(form.get('fit') || 'inside') as 'inside' | 'cover' | 'fill';

  if ((!rawW && !rawH) || rawW < 1 || rawH < 1 || rawW > 8000 || rawH > 8000) {
    return NextResponse.json({ error: 'Width and height must each be between 1 and 8000 pixels.' }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  let resized: Buffer;
  try {
    let pipeline = sharp(buffer, { failOn: 'error' })
      .rotate()
      .resize({ width: rawW, height: rawH, fit, withoutEnlargement: false });

    if (format === 'jpeg') resized = await pipeline.jpeg({ quality, mozjpeg: true }).toBuffer();
    else if (format === 'png') resized = await pipeline.png({ quality }).toBuffer();
    else resized = await pipeline.webp({ quality }).toBuffer();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('heic') || msg.toLowerCase().includes('heif')) {
      return NextResponse.json({ error: 'HEIC decoding is not available in this runtime. Export as JPG or PNG first.' }, { status: 422 });
    }
    return NextResponse.json({ error: `Image processing failed: ${msg}` }, { status: 422 });
  }

  const ext = format === 'jpeg' ? 'jpg' : format;
  const originalName = file.name.replace(/\.[^.]+$/, '') || 'image';
  const filename = `${originalName}-${rawW}x${rawH}.${ext}`;
  const contentType = format === 'jpeg' ? 'image/jpeg' : format === 'png' ? 'image/png' : 'image/webp';

  return new NextResponse(resized, {
    status: 200,
    headers: {
      ...headers,
      'content-type': contentType,
      'content-disposition': `attachment; filename="${filename}"`,
      'content-length': String(resized.length),
      'cache-control': 'no-store',
    }
  });
}
