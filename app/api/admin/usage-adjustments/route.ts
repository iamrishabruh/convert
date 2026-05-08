import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { currentMonthKey } from '@/lib/plans';
import { z } from 'zod';

const AdjustmentSchema = z.object({
  userId: z.string().uuid(),
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  amount: z.number().int().min(-100000).max(100000),
  reason: z.string().min(3).max(240)
});

export async function POST(req: NextRequest) {
  const { isAdmin, error } = await requireAdminUser(req);
  if (!isAdmin) return NextResponse.json({ error }, { status: error === 'Missing bearer token' ? 401 : 403 });

  const parsed = AdjustmentSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid adjustment' }, { status: 400 });
  }

  const { userId, amount, reason } = parsed.data;
  const month = parsed.data.month || currentMonthKey();
  const { data, error: adjustError } = await createSupabaseAdmin().rpc('adjust_usage', {
    p_user_id: userId,
    p_month: month,
    p_amount: amount,
    p_reason: reason
  });

  if (adjustError) return NextResponse.json({ error: adjustError.message }, { status: 500 });
  return NextResponse.json({ imagesUsed: data, month });
}
