import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { planFromStripePrice, PLAN_LIMITS } from '@/lib/plans';

export const runtime = 'nodejs';

async function updateSubscription(subscription: Stripe.Subscription) {
  const supabase = createSupabaseAdmin();
  const userId = subscription.metadata.supabase_user_id;
  const customerId = typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id;
  const priceId = subscription.items.data[0]?.price.id;
  const plan = subscription.status === 'active' || subscription.status === 'trialing' ? planFromStripePrice(priceId) : 'free';
  if (!userId) {
    const { data: profile } = await supabase.from('profiles').select('id').eq('stripe_customer_id', customerId).single();
    if (!profile) return;
    await supabase.from('profiles').update({ plan, monthly_image_limit: PLAN_LIMITS[plan].monthlyImages, stripe_subscription_id: subscription.id, subscription_status: subscription.status }).eq('id', profile.id);
    return;
  }
  await supabase.from('profiles').update({
    stripe_customer_id: customerId,
    stripe_subscription_id: subscription.id,
    subscription_status: subscription.status,
    plan,
    monthly_image_limit: PLAN_LIMITS[plan].monthlyImages
  }).eq('id', userId);
}

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get('stripe-signature');
  if (!signature) return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    return NextResponse.json({ error: `Webhook signature verification failed: ${(err as Error).message}` }, { status: 400 });
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.subscription) {
      const subscription = await stripe.subscriptions.retrieve(session.subscription as string);
      await updateSubscription(subscription);
    }
  }
  if (event.type === 'customer.subscription.created' || event.type === 'customer.subscription.updated') {
    await updateSubscription(event.data.object as Stripe.Subscription);
  }
  if (event.type === 'customer.subscription.deleted') {
    const sub = event.data.object as Stripe.Subscription;
    const supabase = createSupabaseAdmin();
    const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
    await supabase.from('profiles').update({ plan: 'free', monthly_image_limit: PLAN_LIMITS.free.monthlyImages, subscription_status: sub.status }).eq('stripe_customer_id', customerId);
  }
  return NextResponse.json({ received: true });
}
