import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { api } from './api';
import { normalizeContent } from '../src/templates/content.js';
import { backend, signedIn, product, content } from './helpers';

const ADMIN = 'owner@example.com';
beforeEach(() => { vi.stubEnv('ADMIN_EMAILS', ADMIN); });
afterEach(() => { vi.unstubAllEnvs(); });

const landing = title => normalizeContent({ ...content, hero: { ...content.hero, title, imageUrl: 'https://cdn.example.com/hero.png' }, style: { accentColor: '#123456' } });

async function fixture() {
  const t = backend();
  const admin = await signedIn(t, ADMIN);
  const main = await admin.mutation(api.products.create, product('Ebook', 'main'));
  const store = name => admin.mutation(api.stores.create, { language: 'en', name, status: 'active', currency: 'usd', offer: { mainProductId: main, price: 2700, bonuses: [], upsells: [] }, postPurchase: { enabled: false, price: 0 }, tracking: { metaPixelIds: [] } });
  const source = await store('Origen'), draftOnly = await store('Solo borrador'), target = await store('Nueva');
  const save = (storeId, subdomain, title) => admin.mutation(api.landings.saveDraft, { storeId, subdomain, template: 'classic', draft: landing(title) });
  await save(source, 'origen', 'Landing publicada');
  await admin.mutation(api.landings.publish, { storeId: source });
  await save(draftOnly, 'borrador', 'Sin publicar');
  return { t, admin, save, source, draftOnly, target };
}

describe('starting a landing from another store', () => {
  it('lists only other stores with a published landing', async () => {
    const { admin, source, target } = await fixture();
    expect(await admin.query(api.landings.cloneSources, { storeId: target })).toEqual([expect.objectContaining({ storeId: source, name: 'Origen', subdomain: 'origen', title: 'Landing publicada' })]);
    expect(await admin.query(api.landings.cloneSources, { storeId: source })).toEqual([]);
  });

  it('copies the published landing as a draft together with everything the store sells', async () => {
    const { t, admin, save, source, target } = await fixture();
    const extra = await admin.mutation(api.products.create, product('Extra', 'extra'));
    const bonus = await admin.mutation(api.products.create, product('Bono', 'bonus'));
    const post = await admin.mutation(api.products.create, product('Post', 'post'));
    const sourceStore = await t.run(ctx => ctx.db.get(source));
    await t.run(ctx => ctx.db.patch(source, {
      currency: 'eur', language: 'lt',
      offer: { ...sourceStore.offer, price: 4900, compareAtPrice: 9900, bonuses: [{ productId: bonus, referenceValue: 1500 }], upsells: [{ productId: extra, price: 900, displayOrder: 0 }] },
      postPurchase: { enabled: true, productId: post, price: 1900, downsellPercent: 30 },
      downsell: { enabled: true, percent: 20, modalTitle: 'Esperá', modalSubtitle: 'Oferta', acceptText: 'Sí', declineText: 'No', pageTitle: 'Solo hoy', pageSubtitle: 'Último precio' },
      checkout: { notifications: true, liveVisitors: true, upsellTitle: 'Sumá esto', upsellReferences: [{ productId: extra, value: 2000 }] },
      tracking: { metaPixelIds: ['123456789'] },
    }));
    await save(source, 'origen', 'Cambio sin publicar');
    const published = (await admin.query(api.landings.getForStore, { storeId: source })).published;

    // A new store: its address set in Configuración, no landing yet, and a different name.
    await expect(admin.mutation(api.landings.cloneFrom, { storeId: target, sourceStoreId: source })).rejects.toThrow(/subdominio/);
    await admin.mutation(api.stores.setSubdomain, { id: target, subdomain: 'nueva' });
    const draft = await admin.mutation(api.landings.cloneFrom, { storeId: target, sourceStoreId: source });
    expect(draft).toEqual(published);
    expect(draft.hero.title).toBe('Landing publicada');
    const saved = await admin.query(api.landings.getForStore, { storeId: target });
    expect(saved).toMatchObject({ subdomain: 'nueva', draft: published });
    expect(saved.published).toBeUndefined();

    const [from, to] = await t.run(async ctx => [await ctx.db.get(source), await ctx.db.get(target)]);
    for (const key of ['currency', 'language', 'offer', 'postPurchase', 'downsell', 'checkout']) expect(to[key], key).toEqual(from[key]);
    expect(to.purchaseDraft).toEqual(published);
    expect(to).toMatchObject({ name: 'Nueva', subdomain: 'nueva', tracking: { metaPixelIds: [] } });
    expect(to.purchasePublished).toBeUndefined();

    await t.run(ctx => ctx.db.insert('stripeCurrencies', { country: 'US', codes: ['JPY'], checkedAt: Date.now() }));
    await admin.mutation(api.stores.update, {
      id: target, name: to.name, status: to.status, language: 'ja', currency: 'JPY', tracking: { metaPixelIds: to.tracking.metaPixelIds },
      offer: { ...to.offer, price: 2990, compareAtPrice: 4990, bonuses: [{ productId: bonus, referenceValue: 500 }],
        upsells: [{ productId: extra, price: 790, displayOrder: 0 }] },
      postPurchase: { ...to.postPurchase, price: 1400 },
    });
    expect(await t.run(ctx => ctx.db.get(target))).toMatchObject({
      language: 'ja', currency: 'JPY', offer: { price: 2990, upsells: [{ price: 790 }] },
      postPurchase: { price: 1400 }, checkout: { upsellReferences: [] },
    });
    expect(await t.run(ctx => ctx.db.get(source))).toEqual(from);
  });

  it('copies the whole published buyer journey, including inherited copy and store-specific product text', async () => {
    const { t, admin, source, target, save } = await fixture();
    const { offer } = await t.run(ctx => ctx.db.get(source));
    const bonus = await admin.mutation(api.products.create, product('Bono', 'bonus'));
    await t.run(async ctx => {
      await ctx.db.patch(source, {
        language: 'pt', offer: { ...offer, bonuses: [{ productId: bonus }] },
        checkout: { notifications: false, liveVisitors: true, upsellTitle: 'Extras de origem', upsellReferences: [] },
        postPurchase: { enabled: true, productId: bonus, price: 1200, downsellPercent: 15 },
      });
      await ctx.db.patch(target, { language: 'lt', checkout: { notifications: true, upsellTitle: 'Destino', upsellReferences: [] } });
    });
    const full = landing('Oferta publicada');
    full.landingExit = { exitTitle: 'Antes de sair' };
    full.backPopup = { finalDiscountText: '{producto} com {porcentajeFinal}%', pageDecline: 'Agora não', promoApplied: 'Cupom {codigo}' };
    full.offerProducts = { [offer.mainProductId]: { name: 'Guia', description: 'Texto principal' }, [bonus]: { name: 'Bônus' } };
    full.popupOptions = { postOnExit: false };
    full.postOptions = { showPaymentNote: false };
    full.checkout = { paymentLocale: 'auto', emailHint: '' };
    full.postLabels = { paidTitle: 'Obrigado', paymentNote: '' };
    full.postPurchase.finalText = 'Última oportunidade';
    full.postPurchaseVideo = { enabled: true, title: 'Apresentação', url: 'https://cdn.example.com/post.mp4', format: 'reel' };
    // The landing and the checkout's texts are saved and published apart.
    await admin.mutation(api.landings.saveDraft, { storeId: source, draft: full });
    await admin.mutation(api.landings.savePurchaseDraft, { storeId: source, content: full });
    await admin.mutation(api.landings.publish, { storeId: source });
    await admin.mutation(api.stores.publishCheckoutTexts, { id: source });
    await save(target, 'destino', 'Publicación anterior');
    await admin.mutation(api.landings.publish, { storeId: target });
    const olderPublication = await t.query(api.storefront.getLanding, { subdomain: 'destino' });
    // Purchase copy has its own public snapshot, and the source has newer unpublished edits.
    await t.run(async ctx => {
      const published = (await ctx.db.get(source)).purchasePublished;
      await ctx.db.patch(source, { purchasePublished: { ...published, postLabels: { ...published.postLabels, paidTitle: 'Obrigado pela compra' } } });
    });
    await save(source, 'origen', 'Borrador privado');
    const sourceSale = await t.query(api.storefront.getCheckout, { subdomain: 'origen' });
    const copied = await admin.mutation(api.landings.cloneFrom, { storeId: target, sourceStoreId: source });
    expect(copied).toEqual(sourceSale.content);
    expect((await t.query(api.storefront.getLanding, { subdomain: 'destino' })).content).toEqual(olderPublication.content);
    const preview = await admin.query(api.landings.preview, { storeId: target });
    expect(preview).toMatchObject({ content: copied, checkout: sourceSale.checkout, offer: sourceSale.offer,
      postPurchaseOffer: { content: { language: 'pt', postPurchaseVideo: full.postPurchaseVideo, postLabels: copied.postLabels } } });
    await admin.mutation(api.landings.publish, { storeId: target });
    await admin.mutation(api.stores.publishCheckoutTexts, { id: target });
    const sale = await t.query(api.storefront.getCheckout, { subdomain: 'destino' });
    expect(sale).toMatchObject({ content: sourceSale.content, offer: sourceSale.offer, store: { name: 'Nueva', language: 'pt' } });
    // Product texts live on the products, so the copied offer brings them along.
    expect(sale.offer.main.name).toBe('Guia');
    expect(sale.offer.bonuses[0].name).toBe('Bônus');
    expect((await admin.query(api.landings.getForStore, { storeId: source })).draft.hero.title).toBe('Borrador privado');
  });

  it('copies legacy stores that use the landing publication and have no explicit store language', async () => {
    const { t, admin, source, target } = await fixture();
    const { published } = await admin.query(api.landings.getForStore, { storeId: source });
    await t.run(async ctx => {
      await ctx.db.patch(source, { purchasePublished: undefined, language: undefined });
      await ctx.db.patch(target, { language: 'es' });
    });
    await admin.mutation(api.stores.setSubdomain, { id: target, subdomain: 'nueva' });
    expect(await admin.mutation(api.landings.cloneFrom, { storeId: target, sourceStoreId: source })).toEqual(published);
    expect((await t.run(ctx => ctx.db.get(target))).language).toBeUndefined();
  });

  it('refuses stores without a published landing, the same store and non-admins', async () => {
    const { t, admin, source, draftOnly, target } = await fixture();
    await admin.mutation(api.stores.setSubdomain, { id: target, subdomain: 'nueva' });
    await expect(admin.mutation(api.landings.cloneFrom, { storeId: target, sourceStoreId: draftOnly })).rejects.toThrow(/no tiene una landing publicada/);
    // An active store never ends up selling a product with nothing to deliver.
    const empty = await admin.mutation(api.products.create, { ...product('Vacío', 'empty'), deliverables: [] });
    await t.run(async ctx => ctx.db.patch(source, { offer: { ...(await ctx.db.get(source)).offer, mainProductId: empty } }));
    await expect(admin.mutation(api.landings.cloneFrom, { storeId: target, sourceStoreId: source })).rejects.toThrow(/entregables/);
    expect((await t.run(ctx => ctx.db.get(target))).offer.mainProductId).not.toBe(empty);
    await expect(admin.mutation(api.landings.cloneFrom, { storeId: source, sourceStoreId: source })).rejects.toThrow(/otra tienda/);
    const stranger = await signedIn(t, 'stranger@example.com');
    await expect(stranger.query(api.landings.cloneSources, { storeId: target })).rejects.toThrow();
    await expect(stranger.mutation(api.landings.cloneFrom, { storeId: target, sourceStoreId: source })).rejects.toThrow();
  });
});
