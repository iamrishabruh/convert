import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { isStripeConfigured, stripe } from '@/lib/stripe';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { normalizePlan, planFromStripePrice, PLAN_LIMITS } from '@/lib/plans';

export const runtime = 'nodejs';

const PAID_STATUSES = new Set(['active', 'trialing']);

async function updateSubscription(subscription: Stripe.Subscription) {
  const supabase = createSupabaseAdmin();
  const userId = subscription.metadata.supabase_user_id;
  const customerId = typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id;
  const priceId = subscription.items.data[0]?.price.id;
  const mappedPlan = planFromStripePrice(priceId);
  if (PAID_STATUSES.has(subscription.status) && mappedPlan === 'free') {
    console.warn('[stripe.webhook] active subscription has unknown price id', { subscriptionId: subscription.id, priceId });
  }
  const plan = PAID_STATUSES.has(subscription.status) ? mappedPlan : 'free';
  const update = {
    stripe_customer_id: customerId,
    stripe_subscription_id: subscription.id,
    subscription_status: subscription.status,
    plan,
    monthly_image_limit: PLAN_LIMITS[plan].monthlyImages
  };
  if (!userId) {
    const { data: profile } = await supabase.from('profiles').select('id').eq('stripe_customer_id', customerId).single();
    if (!profile) {
      console.warn('[stripe.webhook] no profile found for subscription customer', { subscriptionId: subscription.id, customerId });
      return;
    }
    await supabase.from('profiles').update(update).eq('id', profile.id);
    return;
  }
  await supabase.from('profiles').update(update).eq('id', userId);
}

async function recordStripeEvent(event: Stripe.Event) {
  const supabase = createSupabaseAdmin();
  const { error } = await supabase.from('stripe_events').insert({ event_id: event.id, type: event.type });
  if (!error) return { duplicate: false };
  if (error.code === '23505') return { duplicate: true };
  throw new Error(error.message);
}

async function forgetStripeEvent(eventId: string) {
  await createSupabaseAdmin().from('stripe_events').delete().eq('event_id', eventId);
}

async function handlePaymentFailed(invoice: Stripe.Invoice) {
  const invoiceWithSubscription = invoice as Stripe.Invoice & { subscription?: string | { id: string } | null };
  const subscriptionId = typeof invoiceWithSubscription.subscription === 'string'
    ? invoiceWithSubscription.subscription
    : invoiceWithSubscription.subscription?.id;
  if (subscriptionId) {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    await updateSubscription(subscription);
    return;
  }
  const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;
  if (!customerId) return;
  await createSupabaseAdmin()
    .from('profiles')
    .update({ subscription_status: 'payment_failed', plan: 'free', monthly_image_limit: PLAN_LIMITS.free.monthlyImages })
    .eq('stripe_customer_id', customerId);
}

export async function POST(req: NextRequest) {
  if (!isStripeConfigured() || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Stripe webhook is not configured' }, { status: 500 });
  }
  const body = await req.text();
  const signature = req.headers.get('stripe-signature');
  if (!signature) return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    return NextResponse.json({ error: `Webhook signature verification failed: ${(err as Error).message}` }, { status: 400 });
  }

  try {
    const recorded = await recordStripeEvent(event);
    if (recorded.duplicate) return NextResponse.json({ received: true, duplicate: true });

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const requestedPlan = normalizePlan(typeof session.metadata?.plan === 'string' ? session.metadata.plan : null);
      if (requestedPlan === 'free') console.warn('[stripe.webhook] checkout session missing paid plan metadata', { eventId: event.id });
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
      await updateSubscription(sub);
    }
    if (event.type === 'invoice.payment_failed') {
      await handlePaymentFailed(event.data.object as Stripe.Invoice);
    }
  } catch (err) {
    await forgetStripeEvent(event.id);
    const message = err instanceof Error ? err.message : 'Webhook processing failed';
    console.error('[stripe.webhook] processing failed', { eventId: event.id, type: event.type, error: message });
    return NextResponse.json({ error: message, received: false }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
