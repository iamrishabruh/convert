import { NextRequest, NextResponse } from 'next/server';
import { isStripeConfigured, stripe } from '@/lib/stripe';
import { getBearerUser } from '@/lib/auth';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { normalizePlan } from '@/lib/plans';

const priceForPlan: Record<string, string | undefined> = {
  starter: process.env.STRIPE_PRICE_STARTER,
  business: process.env.STRIPE_PRICE_BUSINESS,
  pro: process.env.STRIPE_PRICE_PRO
};

export async function POST(req: NextRequest) {
  if (!isStripeConfigured()) return NextResponse.json({ error: 'Stripe is not configured' }, { status: 500 });
  const { user, error } = await getBearerUser(req);
  if (!user) return NextResponse.json({ error }, { status: 401 });
  const { plan: requestedPlan } = await req.json();
  const plan = normalizePlan(requestedPlan);
  if (plan === 'free') return NextResponse.json({ error: 'Choose a paid plan for checkout' }, { status: 400 });
  const price = priceForPlan[plan];
  if (!price) return NextResponse.json({ error: 'Invalid plan' }, { status: 400 });
  const supabase = createSupabaseAdmin();
  let { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  let customerId = profile?.stripe_customer_id as string | null | undefined;
  if (!customerId) {
    const customer = await stripe.customers.create({ email: user.email || undefined, metadata: { supabase_user_id: user.id } });
    customerId = customer.id;
    await supabase.from('profiles').upsert({ id: user.id, email: user.email, stripe_customer_id: customerId });
  }
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL!;
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    line_items: [{ price, quantity: 1 }],
    success_url: `${siteUrl}/app/billing?checkout=success`,
    cancel_url: `${siteUrl}/pricing?checkout=cancelled`,
    subscription_data: { metadata: { supabase_user_id: user.id, plan } },
    metadata: { supabase_user_id: user.id, plan }
  });
  return NextResponse.json({ url: session.url });
}
