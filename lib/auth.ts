import { NextRequest } from 'next/server';
import { createSupabaseAnon } from '@/lib/supabase-admin';

export async function getBearerUser(req: NextRequest) {
  const auth = req.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return { user: null, token: null, error: 'Missing bearer token' };
  const supabase = createSupabaseAnon();
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return { user: null, token, error: error?.message || 'Invalid token' };
  return { user: data.user, token, error: null };
}
