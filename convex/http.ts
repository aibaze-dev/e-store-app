import { httpRouter } from 'convex/server';
import Stripe from 'stripe';
import { registerStaticRoutes } from '@convex-dev/static-hosting';
import { components, internal } from './_generated/api';
import { authComponent, createAuth } from './auth';
import { httpAction } from './lib/functions';
import { timingSafeEqual } from './lib/stripe';

const http = httpRouter();
authComponent.registerRoutes(http, createAuth, { cors: true });

http.route({
  path: '/api/landings/assets',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    const expected = process.env.UPLOAD_TOKEN;
    const token = /^Bearer (.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
    if (!expected || !token || !timingSafeEqual(token, expected)) {
      return json({ error: 'unauthorized' }, 401);
    }
    const file = await request.blob();
    if (!file.size) return json({ error: 'empty_file' }, 400);
    const storageId = await ctx.storage.store(file);
    const url = await ctx.storage.getUrl(storageId);
    if (!url) return json({ error: 'url_unavailable' }, 500);
    return json({ storageId, url });
  }),
});

// Verify the original body before processing payments or accepting a dispute.
http.route({
  path: '/api/stripe/webhook',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) return new Response('Webhook not configured', { status: 503 });
    const payload = await request.text();
    const signature = request.headers.get('stripe-signature');
    if (!signature) return new Response('Missing signature', { status: 400 });
    let event: Stripe.Event;
    try {
      // Convex uses asynchronous Web Crypto for HMAC.
      event = await Stripe.webhooks.constructEventAsync(payload, signature, secret, undefined, Stripe.createSubtleCryptoProvider());
    } catch {
      return new Response('Invalid signature or payload', { status: 400 });
    }
    if (typeof event?.id !== 'string' || typeof event?.type !== 'string' || !event.data?.object) {
      return new Response('Invalid payload', { status: 400 });
    }
    if (event.type === 'charge.dispute.created') {
      const { id: disputeId, status } = event.data.object;
      if (!disputeId || !status) return new Response('Invalid dispute', { status: 400 });
      if (status !== 'needs_response') {
        console.info('Skipping Stripe dispute', { eventId: event.id, disputeId, status });
        return new Response(null, { status: 200 });
      }
      const key = process.env.STRIPE_SECRET_KEY;
      if (!key) {
        console.error('Missing STRIPE_SECRET_KEY for dispute', { eventId: event.id, disputeId });
        return new Response('Dispute handling not configured', { status: 503 });
      }
      try {
        const stripe = new Stripe(key, { httpClient: Stripe.createFetchHttpClient() });
        // Stripe may redeliver this snapshot days after the dispute was resolved.
        const current = await stripe.disputes.retrieve(disputeId);
        if (current.status === 'needs_response') {
          const closed = await stripe.disputes.close(disputeId, {}, { idempotencyKey: `accept-dispute-${disputeId}` });
          console.info('Accepted Stripe dispute', { eventId: event.id, disputeId, status: closed.status });
        } else {
          console.info('Stripe dispute already handled', { eventId: event.id, disputeId, status: current.status });
        }
      } catch (error) {
        console.error('Failed to accept Stripe dispute', {
          eventId: event.id, disputeId, message: error instanceof Error ? error.message : String(error),
        });
        return new Response('Dispute processing failed', { status: 502 });
      }
      return new Response(null, { status: 200 });
    }
    const text = (value: unknown) => (typeof value === 'string' ? value : undefined);
    const session = event.type.startsWith('checkout.session.') ? event.data.object as Stripe.Checkout.Session : undefined;
    const charge = event.type === 'charge.refunded' ? event.data.object : undefined;
    await ctx.runMutation(internal.checkout.handleStripeEvent, {
      eventId: event.id,
      type: event.type,
      sessionId: text(session?.id),
      orderId: text(session?.client_reference_id),
      paymentStatus: text(session?.payment_status),
      paymentIntentId: text(session?.payment_intent ?? charge?.payment_intent),
      amountTotal: typeof session?.amount_total === 'number' ? session.amount_total : undefined,
      currency: text(session?.currency ?? charge?.currency),
      email: text(session?.customer_details?.email),
      name: text(session?.customer_details?.name),
      refunded: charge ? charge.refunded === true : undefined,
    });
    return new Response(null, { status: 200 });
  }),
});

// Server-to-server check: does this store have a paid order for this buyer email? Answers only
// { exists: boolean }. It reveals whether an address is a customer, so it needs the shared key
// (ORDER_LOOKUP_API_KEY) as a bearer token; the email travels in the body, never in the URL.
http.route({
  path: '/api/orders/paid-exists',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    const key = process.env.ORDER_LOOKUP_API_KEY;
    if (!key) return json({ error: 'not_configured' }, 503);
    const token = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';
    if (!timingSafeEqual(token, key)) return json({ error: 'unauthorized' }, 401);
    let body: { storeId?: unknown; email?: unknown } | null;
    try { body = await request.json(); } catch { body = null; }
    const { storeId, email } = body ?? {};
    if (typeof storeId !== 'string' || typeof email !== 'string' || !storeId || !email || email.length > 320) {
      return json({ error: 'invalid_request' }, 400);
    }
    return json({ exists: await ctx.runQuery(internal.orders.hasPaidOrder, { storeId, email }) });
  }),
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}

// Register additional HTTP actions explicitly under /api before this catch-all.
registerStaticRoutes(http, components.staticHosting);
export default http;
