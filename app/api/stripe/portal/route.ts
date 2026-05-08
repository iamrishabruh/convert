import { NextRequest, NextResponse } from 'next/server';
import { getBearerUser } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { isStripeConfigured, stripe } from '@/lib/stripe';

export async function POST(req: NextRequest) {
  if (!isStripeConfigured()) return NextResponse.json({ error: 'Stripe is not configured' }, { status: 500 });
  const { user, error } = await getBearerUser(req);
  if (!user) return NextResponse.json({ error }, { status: 401 });
  const supabase = createSupabaseAdmin();
  const { data: profile } = await supabase.from('profiles').select('stripe_customer_id').eq('id', user.id).single();
  if (!profile?.stripe_customer_id) return NextResponse.json({ error: 'No Stripe customer found' }, { status: 400 });
  const session = await stripe.billingPortal.sessions.create({
    customer: profile.stripe_customer_id,
    return_url: `${process.env.NEXT_PUBLIC_SITE_URL}/app/billing`
  });
  return NextResponse.json({ url: session.url });
}
