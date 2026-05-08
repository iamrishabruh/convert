import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabaseServer';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { stripe } from '@/lib/stripe';
export const runtime = 'nodejs';
export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  const { data: profile } = await supabaseAdmin.from('profiles').select('stripe_customer_id').eq('id', user.id).single();
  if (!profile?.stripe_customer_id) return NextResponse.json({ error: 'No Stripe customer found.' }, { status: 400 });
  const session = await stripe.billingPortal.sessions.create({ customer: profile.stripe_customer_id, return_url: `${process.env.NEXT_PUBLIC_SITE_URL}/app/billing` });
  return NextResponse.json({ url: session.url });
}
