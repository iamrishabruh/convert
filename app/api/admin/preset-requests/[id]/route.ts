import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { z } from 'zod';

const StatusSchema = z.object({
  status: z.enum(['new', 'reviewing', 'planned', 'completed', 'rejected'])
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { isAdmin, error } = await requireAdminUser(req);
  if (!isAdmin) return NextResponse.json({ error }, { status: error === 'Missing bearer token' ? 401 : 403 });

  const body = await req.json();
  const parsed = StatusSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid preset request status' }, { status: 400 });

  const { id } = await params;
  const { data, error: updateError } = await createSupabaseAdmin()
    .from('preset_requests')
    .update({ status: parsed.data.status })
    .eq('id', id)
    .select('id,status')
    .single();

  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });
  return NextResponse.json({ presetRequest: data });
}
