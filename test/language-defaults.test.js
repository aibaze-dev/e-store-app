import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { backend, signedIn, product, content } from './helpers';
import { checkoutConfig, checkoutDefaults, paymentLocale } from '../shared/checkout-copy.js';
import { backPopupConfig, landingExitConfig, postLabels } from '../shared/purchase-copy.js';
import { postPurchaseContent } from '../shared/post-purchase.js';
import { STORE_LANGUAGE_CODES, stripeLanguage } from '../shared/languages.js';
import { ENGLISH, LOCALES, TEXT_PARTS, defaultTexts, editedTexts, isDefaultText, moveContent, tieContent, tieTexts } from '../shared/locales/index.js';
import { EMPTY_CONTENT, normalizeContent } from '../src/templates/content.js';
import { deliveryEmail } from '../convex/emails';

const ADMIN = 'owner@example.com';
beforeEach(() => { vi.stubEnv('ADMIN_EMAILS', ADMIN); });
afterEach(() => { vi.unstubAllEnvs(); });
const view = (language, saved = {}) => ({ store: { language }, content: saved });

describe('the texts a store starts with', () => {
  it('exist in every language for every part of its content', () => {
    expect(TEXT_PARTS).toEqual(expect.arrayContaining(['checkout', 'landingExit', 'backPopup', 'postLabels', 'labels', 'hero', 'benefits', 'promotion', 'activity', 'postPurchase']));
    for (const code of STORE_LANGUAGE_CODES) for (const part of TEXT_PARTS) {
      expect(Object.keys(defaultTexts(part, code)), `${code}.${part}`).toEqual(Object.keys(defaultTexts(part, 'en')));
    }
    // The checkout carries the purchase notice, and the landing's exit pop-up starts from the checkout's.
    expect(defaultTexts('checkout', 'pl').purchaseText).toBe(LOCALES.pl.notice.purchaseText);
    expect(defaultTexts('landingExit', 'es')).toMatchObject({ exitTitle: LOCALES.es.landingExit.exitTitle, exitAccess: LOCALES.es.checkout.exitAccess });
    expect(defaultTexts('backPopup', 'lt').finalDiscountText).toBe(LOCALES.lt.finalDiscount);
    // The English ones are what content without a store shows.
    expect(EMPTY_CONTENT.hero.ctaText).toBe(ENGLISH.sections.hero.ctaText);
    expect(EMPTY_CONTENT.checkout).toEqual({});
    expect(defaultTexts('checkout', undefined)).toBe(defaultTexts('checkout', 'en'));
    expect(defaultTexts('checkout', 'xx')).toBe(defaultTexts('checkout', 'en'));
  });
});

describe('a text nobody rewrote follows the store’s language', () => {
  it('is shown in the language of the store, whatever was saved', () => {
    const polish = defaultTexts('checkout', 'pl');
    // Nothing saved, the English default saved (what every draft holds) or the Polish one.
    for (const saved of [{}, { checkout: { secure: 'Secure checkout' } }, { checkout: { secure: polish.secure } }]) {
      expect(checkoutConfig(view('pl', saved)).secure, JSON.stringify(saved)).toBe(polish.secure);
    }
    expect(checkoutConfig(view('pl'))).toMatchObject({ pay: polish.pay, exitTitle: polish.exitTitle, noticeAge: polish.noticeAge, showTimer: true });
    expect(postLabels({ postLabels: { paidTitle: 'Thank you for your purchase!' } }, 'lt').paidTitle).toBe(LOCALES.lt.post.paidTitle);
    expect(backPopupConfig(view('pt')).modalTitle).toBe(LOCALES.pt.backPopup.modalTitle);
    // Legacy store settings saved with the English defaults follow it too.
    expect(backPopupConfig({ ...view('es'), downsell: { modalTitle: ENGLISH.backPopup.modalTitle, acceptText: 'Ver mi regalo' } }))
      .toMatchObject({ modalTitle: LOCALES.es.backPopup.modalTitle, acceptText: 'Ver mi regalo' });
    expect(postPurchaseContent({ postPurchase: { ctaText: ENGLISH.sections.postPurchase.ctaText } }, 'pl').postPurchase)
      .toMatchObject({ ctaText: LOCALES.pl.sections.postPurchase.ctaText, finalTitle: LOCALES.pl.sections.postPurchase.finalTitle });
  });

  it('keeps what the seller wrote, including a text that is the default of another language', () => {
    const copy = checkoutConfig(view('pl', { checkout: { secure: 'Kup bez obaw', title: 'Completa tu compra', emailHint: '' } }));
    expect(copy.secure).toBe('Kup bez obaw');
    // Written or translated that way: only English and the store's own language count as untouched.
    expect(copy.title).toBe('Completa tu compra');
    expect(copy.emailHint).toBe('');
    expect(isDefaultText('checkout', 'title', 'Completa tu compra', 'pl')).toBe(false);
    expect(isDefaultText('checkout', 'title', 'Completa tu compra', 'es')).toBe(true);
    expect(isDefaultText('checkout', 'title', ' Complete your purchase ', 'pl')).toBe(true);
    expect(isDefaultText('checkout', 'noticeAge', 'hace {minutos} min', 'en')).toBe(true);
    expect(isDefaultText('checkout', 'unknown', 'x', 'en')).toBe(false);
    expect(isDefaultText('offerProducts', 'name', 'x', 'en')).toBe(false);
  });

  it('leaves a store without a language in English, as it was', () => {
    for (const language of [undefined, 'xx']) {
      expect(checkoutConfig(view(language)).secure).toBe('Secure checkout');
      expect(postLabels({}, language).paidTitle).toBe('Thank you for your purchase!');
      expect(normalizeContent({}, language)).toEqual(normalizeContent({}));
    }
    // Its purchase notices keep coming from the USA and Europe; an English store's, from where English is spoken.
    expect(normalizeContent({}).activity.noticeRegion).toBe('intl');
    expect(normalizeContent({}, 'en')).toEqual({ ...normalizeContent({}), activity: { ...normalizeContent({}).activity, noticeRegion: 'en' } });
    // Texts a seller typed in Spanish stay, even where they match the Spanish defaults.
    expect(checkoutConfig(view(undefined, { checkout: { nameLabel: 'Nombre *', secure: 'Pago seguro' } }))).toMatchObject({ nameLabel: 'Nombre *', secure: 'Pago seguro' });
  });

  it('ties every section of the landing, its labels and the notices', () => {
    const spanish = normalizeContent({ ...content, benefits: { title: 'Qué vas a aprender', eyebrow: ENGLISH.sections.benefits.eyebrow }, labels: { free: 'Free', total: 'Total a pagar' } }, 'es');
    expect(spanish.benefits).toMatchObject({ title: 'Qué vas a aprender', eyebrow: LOCALES.es.sections.benefits.eyebrow, subtitle: LOCALES.es.sections.benefits.subtitle });
    expect(spanish.labels).toMatchObject({ free: LOCALES.es.landingLabels.free, total: 'Total a pagar', verified: LOCALES.es.landingLabels.verified });
    expect(spanish.promotion).toMatchObject({ message: LOCALES.es.sections.promotion.message, timerLabel: LOCALES.es.sections.promotion.timerLabel });
    expect(spanish.activity).toMatchObject({ purchaseText: LOCALES.es.notice.purchaseText, viewersText: LOCALES.es.sections.activity.viewersText, noticeRegion: 'es' });
    // A region the seller saved stays, whatever the language.
    expect(normalizeContent({ activity: { noticeRegion: 'intl' } }, 'pl').activity.noticeRegion).toBe('intl');
    expect(normalizeContent({}, 'pt').activity.noticeRegion).toBe('br');
    expect(spanish.hero.title).toBe(content.hero.title);
    expect(spanish.combo.ctaText).toBe(LOCALES.es.sections.combo.ctaText);
    // A notice saved while its default was the old Spanish one.
    expect(normalizeContent({ activity: { purchaseText: '{nombre} compró el e-book' } }, 'pt').activity.purchaseText).toBe(LOCALES.pt.notice.purchaseText);
  });

  it('builds the landing’s exit pop-up from its own defaults and the landing’s button', () => {
    expect(landingExitConfig(view('pl'))).toMatchObject({ exitTitle: LOCALES.pl.landingExit.exitTitle, exitButton: LOCALES.pl.landingExit.exitButton, exitAccess: LOCALES.pl.checkout.exitAccess });
    // The button repeats the landing's: its default in the store's language, or what the seller wrote.
    expect(landingExitConfig(view('pl', { hero: { ctaText: ENGLISH.sections.hero.ctaText } })).exitButton).toBe(LOCALES.pl.sections.hero.ctaText);
    expect(landingExitConfig(view('pl', { hero: { ctaText: 'Kupuję' } })).exitButton).toBe('Kupuję');
    // Saved while this pop-up used the title of the checkout's.
    expect(landingExitConfig(view('es', { landingExit: { exitTitle: 'Before you go', exitClose: 'Listo' } }))).toMatchObject({ exitTitle: LOCALES.es.landingExit.exitTitle, exitClose: 'Listo' });
    // The guarantee line of the checkout saved with the landing's guarantee title.
    expect(checkoutConfig(view('pt', { checkout: { guaranteeFallback: ENGLISH.sections.guarantee.title } })).guaranteeFallback).toBe(LOCALES.pt.sections.guarantee.title);
  });
});

describe('moving a content between languages', () => {
  it('ties, moves and filters whole contents part by part', () => {
    const saved = { checkout: { secure: 'Pago seguro', pay: 'Paga {importe} ya', showTimer: false }, hero: { title: 'Mi título', ctaText: 'Quiero mi copia' }, faq: { items: [{ question: '¿?' }] }, offerProducts: { a: { name: 'x' } } };
    // From Spanish to Polish: what was a Spanish default becomes the Polish one; the rest waits for the translation.
    expect(moveContent(saved, 'es', 'pl')).toEqual({ ...saved, checkout: { ...saved.checkout, secure: LOCALES.pl.checkout.secure }, hero: { title: 'Mi título', ctaText: LOCALES.pl.sections.hero.ctaText } });
    // Saved content keeps unedited texts in English.
    expect(moveContent(saved, 'es', 'en').checkout.secure).toBe('Secure checkout');
    expect(tieContent(moveContent(saved, 'es', 'en'), 'lt').checkout).toEqual({ secure: LOCALES.lt.checkout.secure, pay: 'Paga {importe} ya', showTimer: false });
    expect(editedTexts('checkout', saved.checkout, 'es')).toEqual({ pay: 'Paga {importe} ya', showTimer: false });
    expect(tieTexts('offerProducts', saved.offerProducts, 'pl')).toBe(saved.offerProducts);
    expect(tieContent(undefined, 'pl')).toEqual({});
  });
});

describe('Stripe’s payment form', () => {
  it('follows the store’s language unless the seller leaves it to the browser', () => {
    expect(paymentLocale('en', 'pl')).toBe('pl');
    expect(paymentLocale(undefined, 'lt')).toBe('lt');
    expect(paymentLocale('auto', 'pl')).toBe('auto');
    // A store saved before languages existed keeps the language chosen for the form.
    expect(paymentLocale('pt', undefined)).toBe('pt');
    expect(paymentLocale(undefined, undefined)).toBe('en');
    expect(paymentLocale('zz', 'yy')).toBe('en');
    // Saved before a store had one language: a form language picked on purpose stays.
    expect(paymentLocale('pt', 'en')).toBe('pt');
    expect(paymentLocale('pl', 'pl')).toBe('pl');
    expect(checkoutConfig(view('pl', { checkout: { paymentLocale: 'en' } })).paymentLocale).toBe('pl');
    expect(checkoutDefaults('es').paymentLocale).toBe('es');
  });
});

describe('one store, one language', () => {
  async function fixture(language) {
    const t = backend();
    const admin = await signedIn(t, ADMIN);
    const main = await admin.mutation(api.products.create, product('Ebook', 'main'));
    const storeId = await admin.mutation(api.stores.create, { name: 'Tienda', status: 'active', currency: 'usd', ...(language ? { language } : {}), offer: { mainProductId: main, price: 2700, bonuses: [], upsells: [] }, postPurchase: { enabled: false, price: 0 }, tracking: { metaPixelIds: [] } });
    return { t, admin, storeId, store: () => t.run(ctx => ctx.db.get(storeId)), live: () => t.query(api.storefront.getCheckout, { subdomain: 'tienda' }) };
  }

  it.each(STORE_LANGUAGE_CODES)('saves and publishes localized defaults for %s', async code => {
    const f = await fixture(code);
    const form = normalizeContent({ ...content, checkout: checkoutConfig(view(code)), postLabels: postLabels({}, code) }, code);
    await f.admin.mutation(api.landings.saveDraft, { storeId: f.storeId, subdomain: 'tienda', template: 'classic', draft: form });
    await f.admin.mutation(api.landings.publish, { storeId: f.storeId });
    const published = await f.live();
    expect(published.store.language).toBe(code);
    expect(checkoutConfig(published)).toMatchObject({ secure: LOCALES[code].checkout.secure, paymentLocale: stripeLanguage(code) });
    expect(postLabels(published.content, code).paidTitle).toBe(LOCALES[code].post.paidTitle);
  });

  it('saves unedited texts in English whatever language the editor showed them in', async () => {
    const f = await fixture('es');
    // What the editor sends for a Spanish store: every default in Spanish, plus what the seller wrote.
    const form = normalizeContent({ ...content, checkout: { ...checkoutConfig(view('es')), pay: 'Comprar por {importe}' } }, 'es');
    expect(form.checkout.secure).toBe(LOCALES.es.checkout.secure);
    await f.admin.mutation(api.landings.saveDraft, { storeId: f.storeId, subdomain: 'tienda', template: 'classic', draft: form });
    const { draft } = await f.admin.query(api.landings.getForStore, { storeId: f.storeId });
    expect(draft.checkout).toMatchObject({ secure: 'Secure checkout', pay: 'Comprar por {importe}' });
    expect(draft.labels.free).toBe('Free');
    expect(draft.combo.ctaText).toBe(ENGLISH.sections.combo.ctaText);
    expect(draft.hero.title).toBe(content.hero.title);
    expect((await f.store()).draftLanguage).toBeUndefined();
    // So changing the store's language later takes those texts with it.
    await f.t.run(async ctx => ctx.db.patch(f.storeId, { language: 'pl' }));
    await f.admin.mutation(api.landings.publish, { storeId: f.storeId });
    const published = await f.live();
    expect(published.store.language).toBe('pl');
    expect(checkoutConfig(published)).toMatchObject({ secure: LOCALES.pl.checkout.secure, pay: 'Comprar por {importe}', paymentLocale: 'pl' });
    expect(normalizeContent(published.content, 'pl').combo.ctaText).toBe(LOCALES.pl.sections.combo.ctaText);
  });

  it('moves the store to the language of a translated draft when it is published, not before', async () => {
    const f = await fixture('es');
    await f.admin.mutation(api.landings.saveDraft, { storeId: f.storeId, subdomain: 'tienda', template: 'classic', draft: normalizeContent(content, 'es') });
    await f.admin.mutation(api.landings.publish, { storeId: f.storeId });
    const before = await f.live();
    expect(checkoutConfig(before).secure).toBe(LOCALES.es.checkout.secure);
    // A draft written in Polish (translated or imported) says so when it is saved.
    await f.admin.mutation(api.landings.saveDraft, { storeId: f.storeId, template: 'classic', draft: normalizeContent({ ...content, hero: { ...content.hero, title: 'Naucz się inwestować' } }, 'pl'), productLanguage: 'pl' });
    expect(await f.store()).toMatchObject({ language: 'es', draftLanguage: 'pl' });
    expect(await f.live()).toEqual(before);
    const preview = await f.admin.query(api.landings.preview, { storeId: f.storeId });
    expect(preview.store.language).toBe('pl');
    expect(checkoutConfig(preview).secure).toBe(LOCALES.pl.checkout.secure);
    await f.admin.mutation(api.landings.publish, { storeId: f.storeId });
    expect(await f.store()).toMatchObject({ language: 'pl' });
    expect((await f.store()).draftLanguage).toBeUndefined();
    const after = await f.live();
    expect(after.content.hero.title).toBe('Naucz się inwestować');
    expect(checkoutConfig(after)).toMatchObject({ secure: LOCALES.pl.checkout.secure, paymentLocale: 'pl' });
    // Saving again in the store's language leaves nothing pending.
    await f.admin.mutation(api.landings.saveDraft, { storeId: f.storeId, template: 'classic', draft: normalizeContent(content, 'pl'), productLanguage: 'pl' });
    expect((await f.store()).draftLanguage).toBeUndefined();
  });

  it('publishes the checkout texts of a store without a landing in the draft’s language too', async () => {
    const f = await fixture('en');
    await f.admin.mutation(api.landings.saveDraft, { storeId: f.storeId, subdomain: 'tienda', template: 'classic', draft: normalizeContent({}, 'lt'), productLanguage: 'lt' });
    expect(await f.store()).toMatchObject({ language: 'en', draftLanguage: 'lt' });
    await f.admin.mutation(api.stores.publishCheckoutTexts, { id: f.storeId });
    expect(await f.store()).toMatchObject({ language: 'lt' });
    expect((await f.store()).draftLanguage).toBeUndefined();
  });
});

describe('a store is born in its language', () => {
  const order = {
    status: 'paid', email: { status: 'pending', attempts: 0 }, storeName: 'Tienda', buyer: { email: 'a@example.com', name: 'Ana' },
    currency: 'USD', total: 2700, charged: null, reviewReason: 'amount', paymentIntentId: '',
    items: [{ name: 'Ebook', role: 'main', price: 2700 }],
    deliveries: [{ productName: 'Ebook', title: 'PDF', url: 'https://files.example.com/book.pdf', kind: 'file', role: 'main' }],
  };
  async function create(language) {
    const t = backend();
    const admin = await signedIn(t, ADMIN);
    const main = await admin.mutation(api.products.create, product('Ebook', 'main'));
    const args = { name: 'Tienda', subdomain: 'tienda', status: 'active', currency: 'usd', offer: { mainProductId: main, price: 2700, bonuses: [], upsells: [] }, postPurchase: { enabled: false, price: 0 }, tracking: { metaPixelIds: [] } };
    return { t, admin, args, storeId: language === null ? null : await admin.mutation(api.stores.create, { ...args, language }) };
  }

  it('cannot be created without one', async () => {
    const { admin, args } = await create(null);
    await expect(admin.mutation(api.stores.create, args)).rejects.toThrow('Idioma');
    await expect(admin.mutation(api.stores.create, { ...args, language: 'xx' })).rejects.toThrow();
  });

  it.each(STORE_LANGUAGE_CODES)('%s: checkout, pop-ups, /oferta, /gracias, the purchase email, Stripe and the notices, without translating', async code => {
    const { t, admin, storeId } = await create(code);
    // The seller only opens the checkout: no landing was written, nothing was translated.
    await admin.mutation(api.stores.setDirectCheckout, { id: storeId, enabled: true });
    const live = await t.query(api.storefront.getCheckout, { subdomain: 'tienda' });
    expect(live.store.language).toBe(code);
    const locale = LOCALES[code];
    expect(checkoutConfig(live)).toMatchObject({ title: locale.checkout.title, pay: locale.checkout.pay, exitTitle: locale.checkout.exitTitle, noticeAge: locale.notice.noticeAge, paymentLocale: stripeLanguage(code) });
    expect(landingExitConfig(live)).toMatchObject({ exitTitle: locale.landingExit.exitTitle, exitButton: locale.sections.hero.ctaText });
    expect(backPopupConfig(live)).toMatchObject({ modalTitle: locale.backPopup.modalTitle, finalDiscountText: locale.finalDiscount });
    expect(postLabels(live.content, live.store.language)).toMatchObject({ paidTitle: locale.post.paidTitle, supportTitle: locale.post.supportTitle });
    const page = normalizeContent(live.content, live.store.language);
    expect(page.activity.noticeRegion).toBe(locale.meta.noticeRegion.code);
    expect(page.labels.free).toBe(locale.landingLabels.free);
    expect(page.benefits.title).toBe(locale.sections.benefits.title);
    const { html, subject } = deliveryEmail({ ...order, presentation: { postLabels: live.content.postLabels ?? {}, language: live.store.language } });
    expect(html).toContain(`<html lang="${code}">`);
    expect(html).toContain(locale.post.paidTitle.replace(/'/g, '&#39;'));
    expect(subject).toBe(locale.post.emailSubject.replace('{tienda}', 'Tienda'));
  });

  it('lets an admin, and nobody else, open /gracias with a test purchase of the store', async () => {
    const { t, admin, storeId } = await create('pl');
    const sample = await admin.query(api.storefront.previewDelivery, { subdomain: 'tienda' });
    expect(sample).toMatchObject({ status: 'paid', storeName: 'Tienda', total: 2700, postPurchaseOffer: null, metaPixelIds: [], presentation: { language: 'pl' } });
    expect(sample.items).toEqual([{ name: 'Ebook', role: 'main', price: 2700 }]);
    expect(sample.deliveries).toEqual([{ title: 'PDF', url: 'https://files.example.com/main.pdf', productName: 'Ebook', role: 'main' }]);
    expect(postLabels(sample.presentation).paidTitle).toBe(LOCALES.pl.post.paidTitle);
    await expect(t.query(api.storefront.previewDelivery, { subdomain: 'tienda' })).rejects.toThrow();
    expect(await admin.query(api.storefront.previewDelivery, { subdomain: 'no-existe' })).toBeNull();
    // It is not a purchase: no order or transaction is created, and the public query does not know it.
    expect(await t.run(ctx => ctx.db.query('orders').collect())).toHaveLength(0);
    expect(await t.query(api.storefront.getDelivery, { sessionId: 'preview' })).toBeNull();
    expect(storeId).toBeTruthy();
  });

  it('keeps showing in English a store saved before every store had a language', async () => {
    const { t, admin, storeId } = await create('pl');
    await t.run(ctx => ctx.db.patch(storeId, { language: undefined }));
    await admin.mutation(api.stores.setDirectCheckout, { id: storeId, enabled: true });
    const live = await t.query(api.storefront.getCheckout, { subdomain: 'tienda' });
    expect(checkoutConfig(live)).toMatchObject({ title: ENGLISH.checkout.title, paymentLocale: 'en' });
    expect(postLabels(live.content, live.store.language).paidTitle).toBe(ENGLISH.post.paidTitle);
    expect(normalizeContent(live.content, live.store.language).activity.noticeRegion).toBe('intl');
  });
});
