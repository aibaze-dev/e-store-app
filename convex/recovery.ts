import { v } from 'convex/values';
import { internal } from './_generated/api';
import { internalAction, internalMutation, internalQuery, mutation, query } from './lib/functions';
import type { Doc, Id, QueryCtx } from './lib/functions';
import { requireAdmin } from './lib/permissions';
import { fail } from './lib/validation';
import { emailKey } from './lib/buyer_email';
import { purchaseContent } from './lib/landing_records';
import { resendSettings, sendEmail } from './lib/resend';
import { checkoutUrl, recoveryEmail, type Recovery } from './emails';
import { emailStatus, recoveryCopy } from './schema';
import { landingProfile, plain, quizProfile, type RecoveryProfile } from './lib/recovery_profile';
import { personalizeRecovery, type RecoveryInput } from './lib/recovery_ai';

// "Checkouts fallidos" in the panel: people who typed their email in the checkout and never
// bought, and the recovery email an admin can send them. One person per email (ignoring case
// and spaces) with an expired or rejected order and no paid, held or refunded one in the same
// store. Post-purchase offers are left out: whoever saw one had already paid.
const FAILED_STATUSES = ['expired', 'failed'] as const;
const BOUGHT_STATUSES = ['paid', 'needs_review', 'refunded'] as const;
const LIST_LIMIT = 200;
// The panel's notifications show "100+" past this many people waiting in one store.
const COUNT_LIMIT = 100;
const MAX_ATTEMPTS = 5;
const RETRY_BASE_MS = 60_000;

async function hasBought(ctx: QueryCtx, storeId: Id<'stores'>, key: string) {
  const found = await Promise.all(BOUGHT_STATUSES.map(status => ctx.db.query('orders')
    .withIndex('by_store_status_email', q => q.eq('storeId', storeId).eq('status', status).eq('buyerEmailKey', key)).first()));
  return found.some(Boolean);
}

// Failed checkout orders of one email (or every email when `key` is absent), newest first.
async function failedOrders(ctx: QueryCtx, storeId: Id<'stores'>, key?: string) {
  const orders = await Promise.all(FAILED_STATUSES.map(status => ctx.db.query('orders')
    .withIndex('by_store_status_email', q => key ? q.eq('storeId', storeId).eq('status', status).eq('buyerEmailKey', key) : q.eq('storeId', storeId).eq('status', status).gt('buyerEmailKey', ''))
    .take(2000)));
  return orders.flat().filter(order => !order.parentOrderId && order.buyer?.email).sort((a, b) => b._creationTime - a._creationTime);
}

const latestRecovery = (ctx: QueryCtx, storeId: Id<'stores'>, key: string) => ctx.db.query('recoveryEmails')
  .withIndex('by_store_email', q => q.eq('storeId', storeId).eq('emailKey', key)).order('desc').first();

// Failed orders grouped by email. Map keeps insertion order, so the people with the most
// recent attempt come first.
async function failedByEmail(ctx: QueryCtx, storeId: Id<'stores'>) {
  const byEmail = new Map<string, Doc<'orders'>[]>();
  for (const order of await failedOrders(ctx, storeId)) {
    const key = order.buyerEmailKey!;
    byEmail.set(key, [...(byEmail.get(key) ?? []), order]);
  }
  return byEmail;
}

// Where a send in flight is, for the panel's progress: Claude writing the texts (only when it is
// configured and they are not saved yet), sending, or retrying after a temporary Resend failure.
// `withAi`: the email has (or is getting) texts written by Claude, so the panel shows that step.
function progress(row: Doc<'recoveryEmails'>) {
  const withAi = row.copy === undefined ? Boolean(process.env.ANTHROPIC_API_KEY) : row.copy !== 'fixed';
  if (row.delivery.status !== 'pending') return { withAi };
  const phase = row.delivery.attempts > 0 ? 'retrying' : row.copy === undefined && withAi ? 'writing' : 'sending';
  return { withAi, phase };
}

export const failedCheckouts = query({
  args: { storeId: v.id('stores') },
  handler: async (ctx, { storeId }) => {
    await requireAdmin(ctx);
    const byEmail = await failedByEmail(ctx, storeId);
    const rows = [];
    for (const [key, orders] of byEmail) {
      if (rows.length >= LIST_LIMIT) break;
      if (await hasBought(ctx, storeId, key)) continue;
      const last = orders[0];
      // Every recovery email of this person, newest first: the latest one's state and when the
      // last one actually went out ("Enviados" shows how long ago).
      const emails = await ctx.db.query('recoveryEmails').withIndex('by_store_email', q => q.eq('storeId', storeId).eq('emailKey', key)).order('desc').take(50);
      const recovery = emails[0];
      const delivered = emails.filter(email => email.delivery.status === 'sent');
      rows.push({
        email: last.buyer!.email,
        name: orders.find(order => order.buyer?.name)?.buyer?.name ?? '',
        lastAttemptAt: last._creationTime,
        firstAttemptAt: orders[orders.length - 1]._creationTime,
        attempts: orders.length,
        status: last.status,
        currency: last.currency,
        total: last.total,
        items: last.items.map(item => ({ name: item.name, role: item.role })),
        attribution: last.attribution ?? null,
        recovery: recovery ? { sentAt: recovery._creationTime, status: recovery.delivery.status, error: recovery.delivery.error ?? '', personalized: Boolean(recovery.copy && recovery.copy !== 'fixed'), ...progress(recovery), sentCount: delivered.length, lastSentAt: delivered[0]?.delivery.updatedAt ?? null } : null,
      });
    }
    return rows;
  },
});

// People of the "Sin enviar" tab in every store, for the panel's global notifications: a
// failed checkout, no purchase and no recovery email yet. Only stores with someone waiting.
export const unsentByStore = query({
  args: {},
  handler: async ctx => {
    await requireAdmin(ctx);
    const stores = await ctx.db.query('stores').order('desc').collect();
    const rows = await Promise.all(stores.map(async store => {
      let unsent = 0;
      for (const key of (await failedByEmail(ctx, store._id)).keys()) {
        if (unsent > COUNT_LIMIT) break;
        if (await hasBought(ctx, store._id, key) || await latestRecovery(ctx, store._id, key)) continue;
        unsent += 1;
      }
      return { storeId: store._id, name: store.name, unsent };
    }));
    // A count of COUNT_LIMIT + 1 means "more than COUNT_LIMIT"; the panel shows it as such.
    return { stores: rows.filter(row => row.unsent > 0), limit: COUNT_LIMIT };
  },
});

// Queues the recovery email for one person of the list. Checked again on the server: the
// person must still have a failed checkout and no purchase, and a send must not be in flight.
export const send = mutation({
  args: { storeId: v.id('stores'), email: v.string() },
  handler: async (ctx, { storeId, email }) => {
    const user = await requireAdmin(ctx);
    const key = emailKey(email);
    if (!key) fail('Falta el email.');
    if (!resendSettings()) fail('El envío de emails no está configurado (RESEND_API_KEY y EMAIL_FROM en Convex).');
    const [last] = await failedOrders(ctx, storeId, key);
    if (!last) fail('Esta persona ya no tiene un checkout fallido en esta tienda.');
    if (await hasBought(ctx, storeId, key)) fail('Esta persona ya compró en esta tienda.');
    const previous = await latestRecovery(ctx, storeId, key);
    if (previous?.delivery.status === 'pending') fail('El email anterior todavía se está enviando. Esperá unos segundos.');
    const recoveryId = await ctx.db.insert('recoveryEmails', {
      storeId, emailKey: key, to: last.buyer!.email, orderId: last._id, authorEmail: user.email.trim().toLowerCase(),
      delivery: { status: 'pending', attempts: 0, updatedAt: Date.now() },
    });
    await ctx.scheduler.runAfter(0, internal.recovery.deliver, { recoveryId });
    return recoveryId;
  },
});

type RecoveryContext = Recovery & { delivery: { status: string; attempts: number }; bought: boolean; personal: RecoveryInput; copySaved?: boolean };

// What the email needs about one failed order: the template's data and, for Claude, what the
// person told us (their quiz answers) or the pitch they saw (the classic landing).
async function buildContext(ctx: QueryCtx, storeId: Id<'stores'>, key: string, order: Doc<'orders'>): Promise<Omit<RecoveryContext, 'delivery'> | null> {
  const store = await ctx.db.get(storeId);
  if (!store) return null;
  const landing = await ctx.db.get(order.landingId);
  // The same color, brand and legal links as the purchase email.
  const content = await purchaseContent(ctx, store);
  const language = store.language ?? '';
  const products = await Promise.all(order.items.map(item => ctx.db.get(item.productId)));
  const items = order.items.map((item, index) => ({ name: item.name, role: item.role, ...(products[index]?.coverUrl ? { coverUrl: products[index]!.coverUrl } : {}) }));
  const mainIndex = Math.max(0, order.items.findIndex(item => item.role === 'main'));
  const main = products[mainIndex];
  const description = plain((language && main?.texts?.[language as keyof NonNullable<typeof main.texts>]?.description) || main?.shortDescription || main?.description, 600);
  return {
    // Bought in the meantime: the email is not sent.
    bought: await hasBought(ctx, storeId, key),
    to: order.buyer?.email ?? '', name: order.buyer?.name ?? '',
    storeName: store.name, language,
    checkoutUrl: checkoutUrl(landing?.subdomain || store.subdomain || ''),
    items,
    presentation: {
      postLabels: content?.postLabels ?? {}, language,
      accentColor: content?.style?.accentColor ?? '',
      brandName: content?.footer?.brandName ?? '',
      termsUrl: content?.footer?.termsUrl ?? '',
      privacyUrl: content?.footer?.privacyUrl ?? '',
    },
    personal: {
      language, name: (order.buyer?.name ?? '').trim().slice(0, 100),
      status: order.status === 'failed' ? 'failed' : 'expired',
      attempts: (await failedOrders(ctx, storeId, key)).length,
      product: { name: order.items[mainIndex]?.name ?? '', description },
      extras: order.items.filter((_, index) => index !== mainIndex).map(item => item.name),
      profile: await personalProfile(ctx, order, landing),
    },
  };
}

async function personalProfile(ctx: QueryCtx, order: Doc<'orders'>, landing: Doc<'landings'> | null): Promise<RecoveryProfile> {
  if (order.origin === 'quiz' && order.quizSessionId) {
    // The session may have been deleted from the panel; then only the product is known.
    const session = await ctx.db.get(order.quizSessionId);
    const publication = session && await ctx.db.get(session.publicationId);
    const profile = session && publication ? quizProfile(publication.content, session) : null;
    if (profile) return profile;
  }
  if (order.origin === 'classic' && landing) return landingProfile(landing.published) ?? { kind: 'product' };
  return { kind: 'product' };
}

export const context = internalQuery({
  args: { recoveryId: v.id('recoveryEmails') },
  handler: async (ctx, { recoveryId }): Promise<RecoveryContext | null> => {
    const row = await ctx.db.get(recoveryId);
    const order = row && await ctx.db.get(row.orderId);
    if (!row || !order) return null;
    const data = await buildContext(ctx, row.storeId, row.emailKey, order);
    if (!data) return null;
    return { ...data, to: row.to, delivery: row.delivery, ...(row.copy && row.copy !== 'fixed' ? { copy: row.copy } : {}), ...(row.copy ? { copySaved: true } : {}) };
  },
});

// Saves the personal texts once, before the first attempt; a retry finds them and reuses them.
export const saveCopy = internalMutation({
  args: { recoveryId: v.id('recoveryEmails'), copy: v.union(v.literal('fixed'), recoveryCopy) },
  handler: async (ctx, { recoveryId, copy }) => {
    const row = await ctx.db.get(recoveryId);
    if (row && row.copy === undefined) await ctx.db.patch(recoveryId, { copy });
  },
});

// Claude's texts for this email, or null for the fixed ones (no key, provider error, invalid text).
async function writeCopy(personal: RecoveryInput) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  return apiKey ? await personalizeRecovery(apiKey, personal) : null;
}

export const record = internalMutation({
  args: { recoveryId: v.id('recoveryEmails'), status: emailStatus, attempts: v.number(), error: v.optional(v.string()), retryInMs: v.optional(v.number()) },
  handler: async (ctx, { recoveryId, status, attempts, error, retryInMs }) => {
    await ctx.db.patch(recoveryId, { delivery: { status, attempts, updatedAt: Date.now(), ...(error ? { error } : {}) } });
    if (retryInMs !== undefined) await ctx.scheduler.runAfter(retryInMs, internal.recovery.deliver, { recoveryId });
  },
});

// Same delivery rules as the purchase email: one idempotency key per send, temporary failures
// (429/5xx/network) retried with a growing wait, permanent ones shown in the list.
export const deliver = internalAction({
  args: { recoveryId: v.id('recoveryEmails') },
  handler: async (ctx, { recoveryId }) => {
    const data: RecoveryContext | null = await ctx.runQuery(internal.recovery.context, { recoveryId });
    if (!data || data.delivery.status !== 'pending') return;
    const attempts = data.delivery.attempts + 1;
    const done = (status: 'sent' | 'failed' | 'skipped', error?: string) =>
      ctx.runMutation(internal.recovery.record, { recoveryId, status, attempts, error });
    const settings = resendSettings();
    if (!settings) return await done('skipped', 'not_configured');
    if (data.bought) return await done('skipped', 'status_changed');
    if (!data.to) return await done('skipped', 'no_recipient');
    let copy = data.copy;
    if (!data.copySaved) {
      copy = await writeCopy(data.personal) ?? undefined;
      await ctx.runMutation(internal.recovery.saveCopy, { recoveryId, copy: copy ?? 'fixed' });
    }
    const message = recoveryEmail({ ...data, copy });
    const result = await sendEmail(settings.apiKey, { ...message, from: settings.from, replyTo: settings.replyTo }, `recovery-${recoveryId}`);
    if (result.ok) return await done('sent');
    console.error('Resend recovery email failed', result.error, attempts);
    if (result.retryable && attempts < MAX_ATTEMPTS) {
      return await ctx.runMutation(internal.recovery.record, { recoveryId, status: 'pending', attempts, error: result.error, retryInMs: RETRY_BASE_MS * 2 ** (attempts - 1) });
    }
    return await done('failed', result.error);
  },
});

// The email one person of the list would get, without sending it or saving anything: for trying
// the personal texts on real data (`npx convex run recovery:preview '{"storeId":…,"email":…}'`).
// Each run asks Claude again, so the texts can change between runs.
export const previewContext = internalQuery({
  args: { storeId: v.id('stores'), email: v.string() },
  handler: async (ctx, { storeId, email }) => {
    const key = emailKey(email);
    const [last] = key ? await failedOrders(ctx, storeId, key) : [];
    return last ? await buildContext(ctx, storeId, key!, last) : null;
  },
});

export const preview = internalAction({
  args: { storeId: v.id('stores'), email: v.string() },
  handler: async (ctx, args) => {
    const data: Omit<RecoveryContext, 'delivery'> | null = await ctx.runQuery(internal.recovery.previewContext, args);
    if (!data) return { error: 'Esta persona no tiene un checkout fallido en esta tienda.' };
    const copy = await writeCopy(data.personal);
    const message = recoveryEmail({ ...data, ...(copy ? { copy } : {}) });
    return { personalized: Boolean(copy), sentToClaude: data.personal, subject: message.subject, text: message.text, html: message.html };
  },
});
