import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabaseServer';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { PLANS, PlanKey } from '@/lib/plans';
import { stripe } from '@/lib/stripe';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const { plan } = await req.json();
  const planConfig = PLANS[plan as PlanKey];
  if (!planConfig || plan === 'free') return NextResponse.json({ error: 'Invalid plan.' }, { status: 400 });
  const priceId = process.env[planConfig.stripePriceEnv!];
  if (!priceId) return NextResponse.json({ error: 'Stripe price ID is not configured.' }, { status: 500 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  const { data: profile } = await supabaseAdmin.from('profiles').select('stripe_customer_id').eq('id', user.id).single();
  let customerId = profile?.stripe_customer_id;
  if (!customerId) {
    const customer = await stripe.customers.create({ email: user.email, metadata: { supabase_user_id: user.id } });
    customerId = customer.id;
    await supabaseAdmin.from('profiles').update({ stripe_customer_id: customerId }).eq('id', user.id);
  }
  const site = process.env.NEXT_PUBLIC_SITE_URL!;
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription', customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${site}/app/billing?success=true`, cancel_url: `${site}/pricing?canceled=true`,
    metadata: { supabase_user_id: user.id, plan },
    subscription_data: { metadata: { supabase_user_id: user.id, plan } },
    allow_promotion_codes: true,
  });
  return NextResponse.json({ url: session.url });
}
