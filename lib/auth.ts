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

export async function requireAdminUser(req: NextRequest) {
  const result = await getBearerUser(req);
  if (!result.user) return { ...result, isAdmin: false };

  const adminEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  const email = result.user.email?.toLowerCase();

  if (!email || !adminEmails.includes(email)) {
    return { ...result, isAdmin: false, error: 'Admin access required' };
  }

  return { ...result, isAdmin: true, error: null };
}
