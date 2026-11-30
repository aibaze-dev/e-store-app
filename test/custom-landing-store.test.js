import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { api } from './api';
import { backend, signedIn, product, content, mockStripe, WEBHOOK_SECRET } from './helpers';
import { createQuizTemplate } from '../shared/quiz.js';

vi.mock('../convex/lib/analytics_ip', async original => ({ ...await original(), requestIp: vi.fn(async () => '192.0.2.1') }));
const ADMIN = 'owner@example.com';
const BIBLIA = readFileSync(new URL('../shared/custom-landing-reference.html', import.meta.url), 'utf8');
beforeEach(() => { vi.stubEnv('ADMIN_EMAILS', ADMIN); vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_only'); vi.stubEnv('STRIPE_WEBHOOK_SECRET', WEBHOOK_SECRET); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

async function fixture(store = {}, main = {}) {
  const t = backend(), admin = await signedIn(t, ADMIN);
  const mainProductId = await admin.mutation(api.products.create, { ...product('Guía', 'guide'), ...main });
  const storeId = await admin.mutation(api.stores.create, { language: 'es', name: 'Tienda', subdomain: 'guide', status: 'active', currency: 'usd', offer: { mainProductId, price: 1700, bonuses: [], upsells: [] }, postPurchase: { enabled: false, price: 0 }, tracking: { metaPixelIds: [] }, ...store });
  return { t, admin, storeId, mainProductId };
}
const saveCustom = (f, html = BIBLIA) => f.admin.mutation(api.custom_landings.save, { storeId: f.storeId, html });
const publishCustom = f => f.admin.mutation(api.custom_landings.publish, { storeId: f.storeId });
const publishClassic = f => f.admin.mutation(api.landings.publish, { storeId: f.storeId });
const publishQuiz = async f => {
  await f.admin.mutation(api.quizzes.save, { storeId: f.storeId, quiz: createQuizTemplate('Guía') });
  await f.admin.mutation(api.quizzes.publish, { storeId: f.storeId });
};
const unpublish = (f, type) => f.admin.mutation(api.landings.unpublish, { storeId: f.storeId, type });
const home = async f => (await f.t.query(api.storefront.getCheckout, { subdomain: 'guide' }))?.home ?? null;
const live = async f => ({
  classic: Boolean(await f.t.query(api.storefront.getLanding, { subdomain: 'guide' })),
  custom: Boolean(await f.t.query(api.storefront.getCustom, { subdomain: 'guide' })),
  quiz: Boolean(await f.t.query(api.quizzes.publicConfig, { subdomain: 'guide' })),
});
const buy = (f, origin) => f.t.action(api.checkout.start, { subdomain: 'guide', upsellProductIds: [], attemptId: crypto.randomUUID(), via: 'path', ...(origin ? { origin } : {}) });

describe('the custom landing', () => {
  it('saves only a valid HTML and publishes it with the store prices of today', async () => {
    const f = await fixture({}, { referencePrices: [{ currency: 'USD', value: 4700 }] });
    await expect(saveCustom(f, '<div>{{originalPrice}}<a href="/checkout">x</a></div>')).rejects.toThrow('{{originalPrice}}');
    await expect(saveCustom(f, '<div>{{price}}</div>')).rejects.toThrow('/checkout');
    await saveCustom(f);
    expect(await f.t.query(api.storefront.getCustom, { subdomain: 'guide' })).toBeNull();
    await publishCustom(f);
    expect(await f.t.query(api.storefront.getCustom, { subdomain: 'guide' })).toMatchObject({ html: BIBLIA, price: 1700, compareAtPrice: 4700, productName: 'Guía', store: { currency: 'USD', language: 'es' } });
    // A new price shows without publishing again; a draft does not.
    await f.t.run(async ctx => { const store = await ctx.db.get(f.storeId); await ctx.db.patch(f.storeId, { offer: { ...store.offer, price: 2500 } }); });
    await saveCustom(f, '<a href="/checkout">{{price}}</a>');
    expect(await f.t.query(api.storefront.getCustom, { subdomain: 'guide' })).toMatchObject({ html: BIBLIA, price: 2500 });
    // Without a regular price above the price there is no compare-at price to show.
    await f.t.run(async ctx => { const store = await ctx.db.get(f.storeId); await ctx.db.patch(f.storeId, { offer: { ...store.offer, price: 5000 } }); });
    expect((await f.t.query(api.storefront.getCustom, { subdomain: 'guide' })).compareAtPrice).toBeNull();
    const editor = await f.admin.query(api.custom_landings.get, { storeId: f.storeId });
    expect(editor).toMatchObject({ subdomain: 'guide', productName: 'Guía', price: 5000, compareAtPrice: null, html: '<a href="/checkout">{{price}}</a>', live: true, pending: true, language: 'es', htmlLanguage: 'es' });
    // The list of landings carries no HTML, and publishing leaves a single document behind.
    expect(JSON.stringify(await f.admin.query(api.landings.list, { storeId: f.storeId }))).not.toContain('{{price}}');
    await publishCustom(f);
    expect(await f.admin.query(api.custom_landings.get, { storeId: f.storeId })).toMatchObject({ live: true, pending: false });
    expect(await f.t.run(ctx => ctx.db.query('customLandingHtml').collect())).toHaveLength(1);
    // Pasting again what is live leaves nothing to publish; an answer in a code fence is saved clean.
    await saveCustom(f, BIBLIA);
    await saveCustom(f, '```html\n<a href="/checkout">{{price}}</a>\n```');
    expect(await f.admin.query(api.custom_landings.get, { storeId: f.storeId })).toMatchObject({ html: '<a href="/checkout">{{price}}</a>', pending: false });
    expect(await f.t.run(ctx => ctx.db.query('customLandingHtml').collect())).toHaveLength(1);
    // Unpublishing keeps the draft.
    await saveCustom(f, BIBLIA);
    await unpublish(f, 'custom');
    expect(await f.admin.query(api.custom_landings.get, { storeId: f.storeId })).toMatchObject({ html: BIBLIA, live: false, pending: false });
    expect(await f.t.run(ctx => ctx.db.query('customLandingHtml').collect())).toHaveLength(1);
  });

  it('is only for admins', async () => {
    const f = await fixture();
    const visitor = await signedIn(f.t, 'visitor@example.com');
    await expect(visitor.mutation(api.custom_landings.save, { storeId: f.storeId, html: BIBLIA })).rejects.toThrow();
    await expect(visitor.query(api.custom_landings.get, { storeId: f.storeId })).rejects.toThrow();
  });

  it('lives next to the classic landing and the quiz: each publishes on its own, home goes classic → custom → quiz → checkout', async () => {
    const f = await fixture();
    // The checkout on its own needs a row for its orders: the classic draft, not published yet.
    await f.admin.mutation(api.landings.saveDraft, { storeId: f.storeId, template: 'classic', draft: content });
    await f.t.run(ctx => ctx.db.patch(f.storeId, { directCheckout: true }));
    expect(await home(f)).toBe('checkout');
    await publishQuiz(f);
    expect(await home(f)).toBe('quiz');
    await saveCustom(f);
    await publishCustom(f);
    expect(await home(f)).toBe('custom');
    await publishClassic(f);
    expect(await home(f)).toBe('landing');
    expect(await live(f)).toEqual({ classic: true, custom: true, quiz: true });
    expect(await f.admin.query(api.landings.list, { storeId: f.storeId })).toHaveLength(3);
    for (const type of ['classic', 'custom', 'quiz']) {
      await unpublish(f, type);
      expect(await live(f)).toEqual({ classic: true, custom: true, quiz: true, [type]: false });
      await (type === 'classic' ? f.admin.mutation(api.landings.publish, { storeId: f.storeId }) : type === 'custom' ? publishCustom(f) : f.admin.mutation(api.quizzes.publish, { storeId: f.storeId }));
    }
    await unpublish(f, 'classic');
    expect(await home(f)).toBe('custom');
    await unpublish(f, 'custom');
    expect(await home(f)).toBe('quiz');
    // The classic editor keeps reading its own row, not the custom one.
    expect((await f.admin.query(api.landings.getForStore, { storeId: f.storeId })).template).toBe('classic');
    expect(await f.admin.query(api.landings.cloneSources, { storeId: f.storeId })).toEqual([]);
  });

  it('takes the checkout texts live with it while no classic landing is published', async () => {
    const f = await fixture();
    await saveCustom(f);
    await publishCustom(f);
    expect(await f.t.query(api.storefront.getCheckout, { subdomain: 'guide' })).toMatchObject({ home: 'custom', offer: { main: { price: 1700 } } });
  });

  it('leaves a pending translation alone when it publishes', async () => {
    const f = await fixture();
    await f.t.run(ctx => ctx.db.patch(f.storeId, { draftLanguage: 'pt' }));
    await saveCustom(f);
    await publishCustom(f);
    const store = await f.t.run(ctx => ctx.db.get(f.storeId));
    expect(store).toMatchObject({ language: 'es', draftLanguage: 'pt' });
    expect(await f.t.query(api.storefront.getCustom, { subdomain: 'guide' })).toMatchObject({ store: { language: 'es' } });
    expect(await home(f)).toBe('custom');
  });

  it('counts as published in the store list and never takes the orders of the checkout on its own', async () => {
    const f = await fixture();
    await saveCustom(f);
    expect((await f.admin.query(api.stores.list, {}))[0].published).toBe(false);
    // Opening the checkout on its own gives the store a classic draft row for its orders.
    await f.admin.mutation(api.stores.setDirectCheckout, { id: f.storeId, enabled: true });
    expect(await home(f)).toBe('checkout');
    mockStripe();
    await buy(f);
    const rows = await f.admin.query(api.landings.list, { storeId: f.storeId });
    const [order] = await f.t.run(ctx => ctx.db.query('orders').collect());
    expect(rows.find(row => row._id === order.landingId).template).toBe('classic');
    await f.admin.mutation(api.stores.setDirectCheckout, { id: f.storeId, enabled: false });
    await publishCustom(f);
    expect((await f.admin.query(api.stores.list, {}))[0]).toMatchObject({ published: true, subdomain: 'guide' });
    // A store whose only row is the custom draft keeps its checkout closed.
    await f.t.run(async ctx => {
      for (const row of await ctx.db.query('landings').collect()) if (row.template !== 'custom') await ctx.db.delete(row._id);
      await ctx.db.patch(f.storeId, { directCheckout: true });
    });
    await unpublish(f, 'custom');
    expect(await home(f)).toBeNull();
  });

  it('sells with origin custom only while it is published', async () => {
    const f = await fixture();
    mockStripe();
    await saveCustom(f);
    await expect(buy(f, 'custom')).rejects.toThrow();
    await publishCustom(f);
    await buy(f, 'custom');
    const custom = (await f.admin.query(api.landings.list, { storeId: f.storeId })).find(row => row.template === 'custom');
    const orders = await f.t.run(ctx => ctx.db.query('orders').collect());
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({ origin: 'custom', landingId: custom._id, total: 1700 });
    await unpublish(f, 'custom');
    await expect(buy(f, 'custom')).rejects.toThrow();
  });

  it('counts its visits as custom', async () => {
    const f = await fixture();
    const view = { subdomain: 'guide', page: 'landing', origin: 'custom', eventId: crypto.randomUUID() };
    expect(await f.t.mutation(api.analytics.recordView, view)).toBeNull();
    await saveCustom(f);
    await publishCustom(f);
    expect(await f.t.mutation(api.analytics.recordView, { ...view, eventId: crypto.randomUUID() })).toMatchObject({ status: 'recorded' });
    const views = await f.t.run(ctx => ctx.db.query('pageViews').collect());
    expect(views.map(row => row.origin)).toEqual(['custom']);
  });
});
