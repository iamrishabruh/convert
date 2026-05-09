import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import IORedis from 'ioredis';
import { getBearerUser } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { getPlanDefinition, currentMonthKey } from '@/lib/plans';

export const runtime = 'nodejs';
export const maxDuration = 30;

// Unauthenticated / free plan: 30 resizes per hour (IP-keyed).
// Paid plans: monthly quota from plan definition (user-keyed per month).
// TODO: if adding more free tools, extract this rate-limit logic into lib/rate-limit.ts.
const ANON_HOURLY_LIMIT = 30;
const ANON_WINDOW_SECS  = 60 * 60;

const MAX_INPUT_BYTES = 20 * 1024 * 1024;
const ACCEPTED = new Set([
  'image/jpeg', 'image/jpg', 'image/png', 'image/webp',
  'image/heic', 'image/heif', 'image/gif', 'image/tiff'
]);
// iOS Safari frequently uploads HEIC photos with file.type === ''.
// Fall back to filename extension in that case rather than rejecting.
const EXT_TO_MIME: Record<string, string> = {
  jpg:  'image/jpeg', jpeg: 'image/jpeg',
  png:  'image/png',
  webp: 'image/webp',
  heic: 'image/heic', heif: 'image/heif',
  gif:  'image/gif',
  tif:  'image/tiff', tiff: 'image/tiff',
};
function isAcceptedFile(f: File): boolean {
  if (f.type && ACCEPTED.has(f.type)) return true;
  const ext = f.name.toLowerCase().split('.').pop() || '';
  return ext in EXT_TO_MIME;
}

function getIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'anonymous'
  );
}

function redisClient() {
  return new IORedis(process.env.REDIS_URL!, {
    maxRetriesPerRequest: 1,
    enableReadyCheck: false,
    connectTimeout: 3000
  });
}

type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetIn: number;
  limitType: 'hourly' | 'monthly';
  limit: number;
};

async function checkLimit(req: NextRequest): Promise<RateLimitResult> {
  let redis: IORedis | null = null;
  try {
    redis = redisClient();

    // Try auth — if valid token present and paid plan, use monthly quota
    const hasAuth = req.headers.get('authorization')?.startsWith('Bearer ');
    if (hasAuth) {
      const { user } = await getBearerUser(req);
      if (user) {
        const supabase = createSupabaseAdmin();
        const { data: profile } = await supabase.from('profiles').select('plan').eq('id', user.id).single();
        const plan = getPlanDefinition(profile?.plan);

        if (plan.features.monthlyResizes > 0) {
          const month  = currentMonthKey();
          const key    = `resize:monthly:${user.id}:${month}`;
          const limit  = plan.features.monthlyResizes;
          const count  = await redis.incr(key);

          if (count === 1) {
            // Expire at start of next month + 1 day buffer
            const now        = new Date();
            const nextMonth  = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
            const secs       = Math.ceil((nextMonth.getTime() - now.getTime()) / 1000) + 86_400;
            await redis.expire(key, secs);
          }

          const ttl = await redis.ttl(key);
          return {
            allowed:   count <= limit,
            remaining: Math.max(0, limit - count),
            resetIn:   ttl,
            limitType: 'monthly',
            limit
          };
        }
        // Paid plan check fell through (e.g. free plan with monthlyResizes = -1) — fall to IP hourly
      }
    }

    // Unauthenticated or free plan: IP-based hourly limit
    const ip    = getIp(req);
    const key   = `resize:rl:${ip}`;
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, ANON_WINDOW_SECS);
    const ttl = await redis.ttl(key);

    return {
      allowed:   count <= ANON_HOURLY_LIMIT,
      remaining: Math.max(0, ANON_HOURLY_LIMIT - count),
      resetIn:   ttl,
      limitType: 'hourly',
      limit:     ANON_HOURLY_LIMIT
    };
  } catch {
    // Redis unreachable — allow through rather than blocking users
    return { allowed: true, remaining: 99, resetIn: 3600, limitType: 'hourly', limit: ANON_HOURLY_LIMIT };
  } finally {
    redis?.disconnect();
  }
}

export async function POST(req: NextRequest) {
  // Validate the request first — invalid inputs should never consume a rate-limit slot.
  let form: FormData;
  try { form = await req.formData(); }
  catch { return NextResponse.json({ error: 'Invalid form data.' }, { status: 400 }); }

  const file = form.get('image');
  if (!(file instanceof File)) return NextResponse.json({ error: 'No image uploaded.' }, { status: 400 });
  if (!isAcceptedFile(file)) return NextResponse.json({ error: `Unsupported format: ${file.type || 'unknown extension'}. Use JPG, PNG, WebP, HEIC, GIF, or TIFF.` }, { status: 400 });
  if (file.size > MAX_INPUT_BYTES) return NextResponse.json({ error: `File too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max 20MB.` }, { status: 400 });

  const rawW   = Number(form.get('width'));
  const rawH   = Number(form.get('height'));
  const format = String(form.get('format') || 'jpeg') as 'jpeg' | 'webp' | 'png';
  const quality = Math.min(100, Math.max(1, Number(form.get('quality') || 85)));
  const fit     = String(form.get('fit') || 'inside') as 'inside' | 'cover' | 'fill';

  if (!rawW || !rawH || rawW < 1 || rawH < 1 || rawW > 8000 || rawH > 8000) {
    return NextResponse.json({ error: 'Width and height must each be between 1 and 8000 pixels.' }, { status: 400 });
  }

  // Only count a resize against the quota once the request is proven valid.
  const rl = await checkLimit(req);

  const headers: Record<string, string> = {
    'X-RateLimit-Limit':     String(rl.limit),
    'X-RateLimit-Remaining': String(rl.remaining),
    'X-RateLimit-Reset':     String(rl.resetIn),
    'X-RateLimit-Type':      rl.limitType,
  };

  if (!rl.allowed) {
    const resetMsg = rl.limitType === 'monthly'
      ? `Resets at the start of next month.`
      : `Resets in ${Math.ceil(rl.resetIn / 60)} min.`;
    return NextResponse.json(
      { error: `Resize limit reached (${rl.limit} per ${rl.limitType}). ${resetMsg} Upgrade for more.` },
      { status: 429, headers }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  let resized: Buffer;
  try {
    const pipeline = sharp(buffer, { failOn: 'error' })
      .rotate()
      .resize({ width: rawW, height: rawH, fit, withoutEnlargement: false });

    if (format === 'jpeg') resized = await pipeline.jpeg({ quality, mozjpeg: true }).toBuffer();
    else if (format === 'png') resized = await pipeline.png({ quality }).toBuffer();
    else resized = await pipeline.webp({ quality }).toBuffer();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('heic') || msg.toLowerCase().includes('heif')) {
      return NextResponse.json({ error: 'HEIC decoding is unavailable in this runtime. Export as JPG or PNG first.' }, { status: 422 });
    }
    return NextResponse.json({ error: `Processing failed: ${msg}` }, { status: 422 });
  }

  const ext      = format === 'jpeg' ? 'jpg' : format;
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
  const filename = `${baseName}-${rawW}x${rawH}.${ext}`;
  const mime     = format === 'jpeg' ? 'image/jpeg' : format === 'png' ? 'image/png' : 'image/webp';

  return new NextResponse(new Uint8Array(resized), {
    status: 200,
    headers: {
      ...headers,
      'content-type':        mime,
      'content-disposition': `attachment; filename="${filename}"`,
      'content-length':      String(resized.length),
      'cache-control':       'no-store',
    }
  });
}
