import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { backend, signedIn, content, product, mockResend } from './helpers';
import { RECOVERY_COPY, SUPPORT_REPLY_COPY } from '../shared/purchase-copy.js';

const ADMIN = 'failed-owner@example.com';
beforeEach(() => { vi.stubEnv('ADMIN_EMAILS', ADMIN); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });

async function store(admin, subdomain) {
  const productId = await admin.mutation(api.products.create, product('Libro principal', subdomain));
  const storeId = await admin.mutation(api.stores.create, { name: subdomain, status: 'active', currency: 'USD', offer: { mainProductId: productId, price: 1000, bonuses: [], upsells: [] }, postPurchase: { enabled: false, price: 0 }, tracking: { metaPixelIds: [] } });
  await admin.mutation(api.landings.saveDraft, { storeId, subdomain, template: 'classic', draft: content });
  await admin.mutation(api.landings.publish, { storeId });
  return { storeId, productId };
}

// An order of `storeId` with the given status and buyer, as the checkout and webhook leave it.
const order = (t, { storeId, productId }, status, buyer, extra = {}) => t.run(async ctx => {
  const landing = await ctx.db.query('landings').withIndex('by_store', q => q.eq('storeId', storeId)).first();
  return ctx.db.insert('orders', {
    storeId, landingId: landing._id, attemptId: crypto.randomUUID(), status, currency: 'USD', total: 1000,
    items: [{ productId, name: 'Libro principal', role: 'main', price: 1000 }],
    ...(buyer ? { buyer, buyerEmailKey: buyer.email.trim().toLowerCase() } : {}), ...extra,
  });
});

describe('failed checkouts', () => {
  it('lists one row per email with a failed checkout and no purchase in the same store', async () => {
    const t = backend();
    const admin = await signedIn(t, ADMIN);
    const mine = await store(admin, 'fallidos');
    const other = await store(admin, 'otra');
    await order(t, mine, 'expired', { email: 'ana@example.com', name: 'Ana' });
    await order(t, mine, 'failed', { email: ' ANA@example.com', name: '' });
    await order(t, mine, 'expired', { email: 'luis@example.com', name: 'Luis' });
    await order(t, mine, 'paid', { email: 'luis@example.com', name: 'Luis' });
    await order(t, mine, 'expired', { email: 'eva@example.com', name: 'Eva' });
    await order(t, other, 'paid', { email: 'eva@example.com', name: 'Eva' });
    await order(t, mine, 'expired', null);
    await order(t, mine, 'pending', { email: 'pendiente@example.com', name: '' });
    const parentId = await order(t, mine, 'paid', { email: 'post@example.com', name: '' });
    await order(t, mine, 'expired', { email: 'post2@example.com', name: '' }, { parentOrderId: parentId });

    const rows = await admin.query(api.recovery.failedCheckouts, { storeId: mine.storeId });
    expect(rows.map(row => row.email).sort()).toEqual([' ANA@example.com', 'eva@example.com']);
    const ana = rows.find(row => row.email.includes('ANA'));
    expect(ana).toMatchObject({ attempts: 2, name: 'Ana', status: 'failed', recovery: null });
  });

  it('counts the people not emailed yet in every store for the global notifications', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test_only'); vi.stubEnv('EMAIL_FROM', 'Tienda <ventas@example.com>'); vi.stubEnv('SITE_URL', 'https://shop.example.com');
    const t = backend();
    const admin = await signedIn(t, ADMIN);
    const mine = await store(admin, 'avisos');
    const other = await store(admin, 'avisos2');
    const empty = await store(admin, 'avisos3');
    await order(t, mine, 'expired', { email: 'ana@example.com', name: 'Ana' });
    await order(t, mine, 'failed', { email: 'ANA@example.com', name: '' });
    await order(t, mine, 'expired', { email: 'luis@example.com', name: 'Luis' });
    await order(t, mine, 'expired', { email: 'eva@example.com', name: 'Eva' });
    await order(t, mine, 'paid', { email: 'eva@example.com', name: 'Eva' });
    await order(t, other, 'failed', { email: 'sol@example.com', name: 'Sol' });
    await order(t, empty, 'paid', { email: 'sol@example.com', name: 'Sol' });

    const counts = async () => Object.fromEntries((await admin.query(api.recovery.unsentByStore, {})).stores.map(row => [row.name, row.unsent]));
    expect(await counts()).toEqual({ avisos: 2, avisos2: 1 });
    expect((await admin.query(api.recovery.unsentByStore, {})).limit).toBe(100);

    vi.useFakeTimers();
    mockResend();
    await admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'luis@example.com' });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await counts()).toEqual({ avisos: 1, avisos2: 1 });
    await order(t, other, 'paid', { email: 'sol@example.com', name: 'Sol' });
    expect(await counts()).toEqual({ avisos: 1 });
  });

  it('is admin-only', async () => {
    const t = backend();
    const admin = await signedIn(t, ADMIN);
    const mine = await store(admin, 'privada');
    const stranger = await signedIn(t, 'stranger@example.com');
    await expect(stranger.query(api.recovery.failedCheckouts, { storeId: mine.storeId })).rejects.toThrow();
    await expect(stranger.query(api.recovery.unsentByStore, {})).rejects.toThrow();
    await expect(stranger.mutation(api.recovery.send, { storeId: mine.storeId, email: 'ana@example.com' })).rejects.toThrow();
  });

  it('emails a recovery link to the checkout in the store language', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test_only'); vi.stubEnv('EMAIL_FROM', 'Tienda <ventas@example.com>'); vi.stubEnv('SITE_URL', 'https://shop.example.com');
    const t = backend();
    const admin = await signedIn(t, ADMIN);
    const mine = await store(admin, 'recupero');
    await t.run(ctx => ctx.db.patch(mine.storeId, { language: 'pt' }));
    await order(t, mine, 'expired', { email: 'ana@example.com', name: 'Ana' });
    vi.useFakeTimers();
    const resend = mockResend();
    await admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'ana@example.com' });
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    expect(resend.emails).toHaveLength(1);
    const { body } = resend.emails[0];
    expect(body.to).toEqual(['ana@example.com']);
    expect(body.subject).toContain('Sua compra');
    expect(body.html).toContain('<html lang="pt">');
    expect(body.html).toContain('https://shop.example.com/l/recupero/checkout?utm_source=email&amp;utm_medium=recovery');
    expect(body.html).toContain('Libro principal');
    expect(body.text).toContain('Olá Ana,');
    const [row] = await admin.query(api.recovery.failedCheckouts, { storeId: mine.storeId });
    expect(row.recovery).toMatchObject({ status: 'sent' });
  });

  it('refuses people who already bought and skips the email if they bought meanwhile', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test_only'); vi.stubEnv('EMAIL_FROM', 'Tienda <ventas@example.com>'); vi.stubEnv('SITE_URL', 'https://shop.example.com');
    const t = backend();
    const admin = await signedIn(t, ADMIN);
    const mine = await store(admin, 'compro');
    await order(t, mine, 'expired', { email: 'luis@example.com', name: 'Luis' });
    await order(t, mine, 'paid', { email: 'luis@example.com', name: 'Luis' });
    await expect(admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'luis@example.com' })).rejects.toThrow('ya compró');
    await expect(admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'nadie@example.com' })).rejects.toThrow('checkout fallido');

    await order(t, mine, 'expired', { email: 'eva@example.com', name: 'Eva' });
    vi.useFakeTimers();
    const resend = mockResend();
    const recoveryId = await admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'eva@example.com' });
    await expect(admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'eva@example.com' })).rejects.toThrow('todavía se está enviando');
    await order(t, mine, 'paid', { email: 'eva@example.com', name: 'Eva' });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(resend.emails).toHaveLength(0);
    expect((await t.run(ctx => ctx.db.get(recoveryId))).delivery).toMatchObject({ status: 'skipped', error: 'status_changed' });
  });

  it('has the same texts in every language', () => {
    for (const code of Object.keys(SUPPORT_REPLY_COPY)) expect(Object.keys(RECOVERY_COPY[code]).sort()).toEqual(Object.keys(RECOVERY_COPY.en).sort());
  });
});
