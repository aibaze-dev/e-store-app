import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { DownsellOfferView } from '../src/storefront/CheckoutPages.jsx';
import { api } from './api';
import { normalizeContent, EMPTY_CONTENT } from '../src/templates/content.js';
import { checkoutConfig } from '../shared/checkout-copy.js';
import { BACK_POPUP_FIELDS, DOWNSELL_DEFAULTS, backPopupConfig, offerProductText, postLabels, purchaseText } from '../shared/purchase-copy.js';
import { createAdvancedQuizTemplate, validateQuiz } from '../shared/quiz.js';
import { applyTexts, collectTexts } from '../shared/translate.js';
import { STORE_LANGUAGE_CODES } from '../shared/languages.js';
import { defaultTexts, isDefaultText, tieContent } from '../shared/locales/index.js';
import { NOTICE_REGION_BY_LANGUAGE } from '../shared/landing-copy.js';
import { backend, signedIn, product, content, claudeReply } from './helpers';

const ADMIN = 'owner@example.com';
beforeEach(() => { vi.stubEnv('ADMIN_EMAILS', ADMIN); vi.stubEnv('ANTHROPIC_API_KEY', 'test-only'); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

// A fake translator: prefixes every text and keeps its placeholders, like the model is told to.
function mockClaude({ translate = text => `EN ${text}`, broken = false } = {}) {
  const calls = [];
  vi.stubGlobal('fetch', async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body);
    const items = JSON.parse(body.messages[0].content).map(({ index, text }) => ({ index, text: translate(text) }));
    return claudeReply(broken ? 'not json' : JSON.stringify({ items }));
  });
  return calls;
}

async function fixture() {
  const t = backend();
  const admin = await signedIn(t, ADMIN);
  const main = await admin.mutation(api.products.create, product('Ebook', 'main'));
  const storeId = await admin.mutation(api.stores.create, { language: 'en', name: 'Tienda', status: 'active', currency: 'usd', offer: { mainProductId: main, price: 2700, bonuses: [], upsells: [] }, postPurchase: { enabled: false, price: 0 }, tracking: { metaPixelIds: [] } });
  return { t, admin, storeId, main };
}

describe('which texts are translated', () => {
  it('leaves IDs, URLs, colors, rules and enums alone and keeps placeholders', () => {
    const quiz = createAdvancedQuizTemplate('Guía');
    quiz.identity.logoUrl = 'https://cdn.example.com/logo.png';
    const paths = collectTexts(quiz).map(item => item.path.join('.'));
    expect(paths).toContain('identity.backText');
    expect(paths.some(path => /\.(id|type|ref|operator|op|mode|tone|layout|imageLayout|color|background|textColor|logoUrl|icon)$/.test(path))).toBe(false);
    expect(paths.some(path => /conditions\.\d+\.value$/.test(path))).toBe(false);

    const found = [{ path: ['a'], text: '{nombre} compró' }, { path: ['b'], text: 'Hola' }];
    const { document, kept } = applyTexts({ a: '{nombre} compró', b: 'Hola' }, found, ['{name} bought', 'Hello']);
    expect(document).toEqual({ a: '{nombre} compró', b: 'Hello' });
    expect(kept).toBe(1);
  });
});

describe('translating a landing', () => {
  it('returns every visible text translated, with the structure intact, and saves nothing', async () => {
    const { admin, storeId } = await fixture();
    const calls = mockClaude();
    const form = normalizeContent({ ...EMPTY_CONTENT, ...content, hero: { ...content.hero, imageUrl: 'https://cdn.example.com/hero.png' }, checkout: checkoutConfig({ content: {}, checkout: undefined }) });
    const { content: translated, kept } = await admin.action(api.translations.landing, { storeId, language: 'en', content: form });
    expect(kept).toBe(0);
    expect(translated.hero.title).toBe('EN Aprendé a invertir');
    // Texts nobody rewrote never reach the translator: they are the defaults of the new language.
    expect(translated.backPopup.finalDiscountText).toBe(backPopupConfig().finalDiscountText);
    expect(translated.checkout.secure).toBe('Secure checkout');
    expect(translated.summary.title).toBe('What your order includes');
    expect(JSON.stringify(calls.map(call => call.messages))).not.toMatch(/Secure checkout|What your order includes/);
    expect(translated.faq.items[0]).toEqual({ question: 'EN ¿Es digital?', answer: 'EN Sí.' });
    expect(translated.hero.imageUrl).toBe('https://cdn.example.com/hero.png');
    expect(translated.style.accentColor).toBe('#c15f3c');
    // The purchase notices move to names and cities of English-speaking countries.
    expect(translated.activity.noticeRegion).toBe('en');
    expect(calls[0].system).toContain('inglés de Estados Unidos');
    // Translations run on Opus; the writing assistants' ANTHROPIC_MODEL doesn't change it.
    expect(calls[0].model).toBe('claude-opus-5-5');
    expect(calls[0].output_config.effort).toBe('medium');
    expect(await admin.query(api.landings.getForStore, { storeId })).toBeNull();
    // The translated landing saves through the usual draft path.
    await admin.mutation(api.landings.saveDraft, { storeId, subdomain: 'tienda', template: 'classic', draft: translated });
  });

  it('saves translated custom final discount copy and fills it with the current offer values', async () => {
    const { admin, storeId } = await fixture();
    const original = '{producto}: save {porcentajeFinal}% instead of {porcentaje}%.';
    const spanish = 'Antes {porcentaje}%, ahora {porcentajeFinal}% en {producto}.';
    mockClaude({ translate: text => text === original ? spanish : text });
    const form = normalizeContent({ ...content, backPopup: { finalDiscountText: original } });
    const { content: draft } = await admin.action(api.translations.landing, { storeId, language: 'es', content: form });
    await admin.mutation(api.landings.saveDraft, { storeId, subdomain: 'tienda', template: 'classic', draft });
    const landing = await admin.query(api.landings.getForStore, { storeId });
    const copy = backPopupConfig({ content: landing.draft });
    expect(purchaseText(copy, 'finalDiscountText', { porcentaje: 20, porcentajeFinal: 30, producto: 'Guía' }))
      .toBe('Antes 20%, ahora 30% en Guía.');
  });

  it('publishes editable offer defaults and inherited store copy, and saves product texts to the products', async () => {
    const { t, admin, storeId, main } = await fixture();
    const bonus = await admin.mutation(api.products.create, product('Cuaderno de ejercicios', 'cuaderno'));
    await t.run(async ctx => {
      const store = await ctx.db.get(storeId);
      await ctx.db.patch(storeId, {
        language: 'pt', offer: { ...store.offer, bonuses: [{ productId: bonus }] },
        downsell: { ...DOWNSELL_DEFAULTS, enabled: true, percent: 20, pageTitle: 'Oferta de la tienda' },
      });
    });
    const input = normalizeContent({
      ...content, backPopup: { pageDecline: 'Seguir sin el descuento', pageSubtitle: '' },
      offerProducts: { [main]: { name: 'Título exclusivo de la oferta' } },
    });
    const calls = mockClaude({ translate: text => `PT ${text}` });
    const { content: draft } = await admin.action(api.translations.landing, { storeId, language: 'pt', content: input });
    await admin.mutation(api.landings.saveDraft, { storeId, subdomain: 'tienda', draft, productLanguage: 'pt' });
    expect(await t.query(api.storefront.getCheckout, { subdomain: 'tienda' })).toBeNull();
    // The texts belong to the products, in the language they were written in.
    expect((await t.run(ctx => ctx.db.get(main))).texts).toEqual({ pt: { name: 'PT Título exclusivo de la oferta', description: 'PT Descripción de Ebook' } });
    expect((await t.run(ctx => ctx.db.get(bonus))).texts).toEqual({ pt: { name: 'PT Cuaderno de ejercicios' } });
    await admin.mutation(api.landings.publish, { storeId });
    const view = await t.query(api.storefront.getCheckout, { subdomain: 'tienda' });
    const copy = backPopupConfig(view);
    expect(copy.pageTitle).toBe('PT Oferta de la tienda');
    expect(copy.pageDecline).toBe('PT Seguir sin el descuento');
    expect(copy.pageSubtitle).toBe('');
    // The rest was never rewritten: it is not translated, it is the Portuguese of the store.
    const portuguese = defaultTexts('backPopup', 'pt');
    for (const key of Object.keys(BACK_POPUP_FIELDS).filter(key => !['pageSubtitle', 'pageTitle', 'pageDecline'].includes(key))) {
      expect(copy[key], key).toBe(portuguese[key]);
    }
    expect(JSON.stringify(calls.map(call => call.messages))).not.toContain(BACK_POPUP_FIELDS.modalTitle.value);
    expect(purchaseText(copy, 'promoApplied', { codigo: 'ATENEO_DISC' })).toBe('Código promocional aplicado · ATENEO_DISC');
    expect(offerProductText(view.offer.main, view.content)).toEqual({
      name: 'PT Título exclusivo de la oferta', description: 'PT Descripción de Ebook',
    });
    expect(offerProductText(view.offer.bonuses[0], view.content).name).toBe('PT Cuaderno de ejercicios');
    const html = renderToStaticMarkup(createElement(MemoryRouter, null,
      createElement(DownsellOfferView, { view, preview: true, previewFinal: true })));
    for (const text of [copy.pageTitle, copy.pageDecline, copy.finalTitle, copy.finalAccept, copy.finalDecline,
      'PT Título exclusivo de la oferta', 'PT Descripción de Ebook', 'PT Cuaderno de ejercicios']) {
      expect(html).toContain(text);
    }
    expect(view.offer.main.name).toBe('PT Título exclusivo de la oferta');
    expect(view.content).not.toHaveProperty('offerProducts');
    expect(view.offer.main.price).toBe(2700);
    // Saved in its English form; /gracias shows it in the Portuguese of the store.
    expect(postLabels(view.content, view.store.language).videoError).toBe(defaultTexts('postLabels', 'pt').videoError);
    const sent = calls.flatMap(call => JSON.parse(call.messages[0].content));
    expect(sent.filter(item => item.productTitle).map(item => item.text).sort())
      .toEqual(['Cuaderno de ejercicios', 'Título exclusivo de la oferta']);
    // Swapping the product shows the new product's own texts; another language keeps the base ones.
    const other = await admin.mutation(api.products.create, product('Otra guía', 'otra'));
    await t.run(async ctx => { const store = await ctx.db.get(storeId); await ctx.db.patch(storeId, { offer: { ...store.offer, mainProductId: other } }); });
    expect((await t.query(api.storefront.getCheckout, { subdomain: 'tienda' })).offer.main.name).toBe('Otra guía');
    await t.run(async ctx => { const store = await ctx.db.get(storeId); await ctx.db.patch(storeId, { language: 'es', offer: { ...store.offer, mainProductId: main } }); });
    expect((await t.query(api.storefront.getCheckout, { subdomain: 'tienda' })).offer.main.name).toBe('Ebook');
  });

  it('stores only texts that differ from what the product already shows', async () => {
    const { t, admin, storeId, main } = await fixture();
    const save = offerProducts => admin.mutation(api.landings.saveDraft, { storeId, subdomain: 'tienda', productLanguage: 'es', draft: normalizeContent({ ...content, offerProducts }) });
    await save({ [main]: { name: 'Guía', description: 'Texto' } });
    expect((await t.run(ctx => ctx.db.get(main))).texts).toEqual({ es: { name: 'Guía', description: 'Texto' } });
    await save({ [main]: { name: 'Ebook', description: '' } });
    expect((await t.run(ctx => ctx.db.get(main))).texts).toBeUndefined();
    await expect(save({ [main]: { name: ' ' } })).rejects.toThrow('completá este campo');
  });

  it('fails without changing anything when the provider fails, and refuses non-admins', async () => {
    const { t, admin, storeId } = await fixture();
    const form = normalizeContent({ ...EMPTY_CONTENT, ...content, checkout: checkoutConfig({ content: {}, checkout: undefined }) });
    mockClaude({ broken: true });
    await expect(admin.action(api.translations.landing, { storeId, language: 'pt', content: form })).rejects.toThrow(/No se pudo traducir/);
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    await expect(admin.action(api.translations.landing, { storeId, language: 'pt', content: form })).rejects.toThrow(/ANTHROPIC_API_KEY/);
    const stranger = await signedIn(t, 'stranger@example.com');
    await expect(stranger.action(api.translations.landing, { storeId, language: 'en', content: form })).rejects.toThrow();
  });

  it('adds the rule of the target language to the prompt, only for that language', async () => {
    const { admin, storeId } = await fixture();
    const calls = mockClaude({ translate: text => `PL ${text}` });
    const form = normalizeContent({ ...EMPTY_CONTENT, ...content, checkout: checkoutConfig({ content: {}, checkout: undefined }) });
    const { content: translated } = await admin.action(api.translations.landing, { storeId, language: 'pl', content: form });
    expect(translated.checkout.paymentLocale).toBe('pl');
    expect(translated.activity.noticeRegion).toBe('pl');
    expect(calls[0].system).toContain('polaco');
    expect(calls[0].system).toContain('«{nombre} kupuje e-booka»');
    calls.length = 0;
    await admin.action(api.translations.landing, { storeId, language: 'pt', content: form });
    expect(calls[0].system).not.toContain('kupuje');
  });

  it('translates to Lithuanian and moves the Stripe form to Lithuanian too', async () => {
    const { admin, storeId } = await fixture();
    vi.stubEnv('ANTHROPIC_MODEL', 'claude-sonnet-5-5');
    const calls = mockClaude({ translate: text => `LT ${text}` });
    const form = normalizeContent({ ...EMPTY_CONTENT, ...content, checkout: { ...checkoutConfig({ content: {}, checkout: undefined }), paymentLocale: 'es' } });
    const { content: translated } = await admin.action(api.translations.landing, { storeId, language: 'lt', content: form });
    expect(translated.hero.title).toBe('LT Aprendé a invertir');
    expect(translated.checkout.paymentLocale).toBe('lt');
    expect(translated.activity.noticeRegion).toBe('lt');
    expect(calls[0].system).toContain('lituano');
    expect(calls[0].system).toContain('nominativo');
    expect(calls.every(call => call.model === 'claude-opus-5-5')).toBe(true);
    vi.stubEnv('ANTHROPIC_TRANSLATION_MODEL', 'claude-fable-5-2');
    const again = mockClaude();
    await admin.action(api.translations.landing, { storeId, language: 'en', content: form });
    expect(again[0].model).toBe('claude-fable-5-2');
  });
});

describe('the external JSON prompt and import', () => {
  it('round-trips every AI-translatable path through draft and publication, including manual reviews and product copy', async () => {
    const { t, admin, storeId, main } = await fixture();
    const base = normalizeContent({
      ...content, hero: { ...content.hero, imageUrl: 'https://cdn.example.com/cover.png' },
      checkout: { paymentLocale: 'auto', showTimer: false },
      socialProof: { items: [{ name: 'Ana', quote: 'Mi opinión real', verified: true, photoUrl: 'https://cdn.example.com/ana.png' }] },
      backPopup: { pageTitle: 'Título de oferta sin guardar' },
      offerProducts: { [main]: { name: 'Título del catálogo para esta oferta' } },
    });
    await admin.mutation(api.landings.saveDraft, { storeId, subdomain: 'tienda', draft: content });
    await admin.mutation(api.landings.publish, { storeId });
    const published = await t.query(api.storefront.getCheckout, { subdomain: 'tienda' });
    const prompt = await admin.query(api.landing_wizard.importPrompt, { storeId, content: base });
    const template = JSON.parse(prompt.slice(prompt.lastIndexOf('\n{\n') + 1));
    expect(template.backPopup.pageTitle).toBe(base.backPopup.pageTitle);
    expect(template.checkout).not.toHaveProperty('paymentLocale');
    expect(template.hero).not.toHaveProperty('imageUrl');
    // The fixed texts of the purchase screens are not in the prompt while nobody rewrote them.
    expect(template).not.toHaveProperty('postLabels');
    expect(template.checkout ?? {}).not.toHaveProperty('secure');
    expect(template.summary.title).toBe('What your order includes');
    const translate = text => `LT ${text}`;
    const { language, ...fields } = template;
    const paths = collectTexts(fields);
    const raw = applyTexts(fields, paths, paths.map(({ text }) => translate(text))).document;
    // Calls from the UI pass the same current form, including changes the seller hasn't saved.
    const { importedContent, language: productLanguage } = await admin.action(api.landing_wizard.importJson, {
      storeId, content: base, json: JSON.stringify({ ...raw, language: 'lt', style: { accentColor: '#ffffff' } }),
    });
    expect(productLanguage).toBe('lt');
    mockClaude({ translate });
    const automatic = await admin.action(api.translations.landing, { storeId, language: 'lt', content: base });
    // Both ways leave the same landing. The headings of a section are the one difference: the
    // translator leaves an unedited one to the language, the chat writes its own.
    for (const { path, text } of collectTexts(automatic.content)) {
      if (path.length === 2 && isDefaultText(path[0], path[1], text, 'lt') && Object.hasOwn(template[path[0]] ?? {}, path[1])) continue;
      expect(path.reduce((value, key) => value[key], importedContent), path.join('.')).toBe(text);
    }
    expect(importedContent.checkout.secure).toBe(defaultTexts('checkout', 'lt').secure);
    expect(importedContent.socialProof.items).toHaveLength(1);
    expect(importedContent.socialProof.items[0]).toMatchObject({ verified: true, photoUrl: 'https://cdn.example.com/ana.png' });
    expect(importedContent.style.accentColor).toBe(base.style.accentColor);
    expect(importedContent.hero.imageUrl).toBe(base.hero.imageUrl);
    expect(importedContent.checkout).toMatchObject({ paymentLocale: 'auto', showTimer: false });
    expect(importedContent.activity.noticeRegion).toBe('lt');
    // An import carries the checkout's texts too, as the editor saves it.
    await admin.mutation(api.landings.saveDraft, { storeId, draft: importedContent, productLanguage, withPurchase: true });
    // Until it is published the store keeps selling as it was, in its language.
    expect(await t.query(api.storefront.getCheckout, { subdomain: 'tienda' })).toEqual(published);
    expect((await t.run(ctx => ctx.db.get(storeId)))).toMatchObject({ draftLanguage: 'lt' });
    expect((await admin.query(api.landings.preview, { storeId })).store.language).toBe('lt');
    await admin.mutation(api.landings.publish, { storeId });
    const live = await t.query(api.storefront.getCheckout, { subdomain: 'tienda' });
    const { offerProducts, ...landingCopy } = importedContent;
    // Saved content keeps unedited texts in English; every screen shows them in the store's language.
    expect(tieContent(live.content, 'lt')).toEqual(landingCopy);
    // Publishing a landing written in another language moves the store to it, product texts included.
    expect(live.store.language).toBe('lt');
    expect((await t.run(ctx => ctx.db.get(storeId))).draftLanguage).toBeUndefined();
    expect((await t.run(ctx => ctx.db.get(main))).texts.lt).toEqual(offerProducts[main]);
    expect(live.offer.main.name).toBe(offerProducts[main].name);
  });

  it('creates a landing from the full template and rejects invalid placeholders and unknown product references', async () => {
    const { admin, storeId } = await fixture();
    const prompt = await admin.query(api.landing_wizard.importPrompt, { storeId });
    const raw = JSON.parse(prompt.slice(prompt.lastIndexOf('\n{\n') + 1));
    const paste = value => admin.action(api.landing_wizard.importJson, { storeId, json: JSON.stringify(value) });
    raw.hero.title = 'Guía práctica';
    raw.language = 'pt';
    raw.socialProof.items = [{ name: 'Paula', quote: 'Un ejemplo', verified: true }];
    raw.comparison.items = [{ title: 'Guía', description: 'Incluye ejercicios', highlighted: true }];
    const { importedContent } = await paste(raw);
    expect(importedContent.comparison).toMatchObject({ items: raw.comparison.items });
    expect(importedContent.socialProof.items[0]).toMatchObject({ isExample: true, format: 'chat' });
    expect(importedContent.socialProof.items[0].verified).toBeUndefined();
    expect(importedContent.checkout.paymentLocale).toBe('pt');
    await expect(paste({ ...raw, promotion: { spotsText: 'Restam {OUTRO} vagas' } })).rejects.toThrow('promotion.spotsText');
    // A fixed text of the purchase screens is not part of the prompt: it follows the store's language.
    expect((await paste({ ...raw, backPopup: { promoApplied: 'Cupom {OUTRO}' } })).importedContent.backPopup.promoApplied ?? defaultTexts('backPopup', 'pt').promoApplied).toBe(defaultTexts('backPopup', 'pt').promoApplied);
    await expect(paste({ ...raw, offerProducts: { desconocido: { name: 'Otro' } } })).rejects.toThrow('desconocido');
  });
});

describe('purchase notices follow the translation language', () => {
  it('has a region for every language the translator offers', () => {
    expect(Object.keys(NOTICE_REGION_BY_LANGUAGE).sort()).toEqual([...STORE_LANGUAGE_CODES].sort());
    expect(NOTICE_REGION_BY_LANGUAGE).toMatchObject({ en: 'en', es: 'es', pt: 'br', lt: 'lt' });
  });

  it('switches the region when translating, whatever the seller had picked', async () => {
    const { admin, storeId } = await fixture();
    mockClaude();
    const form = normalizeContent({ ...EMPTY_CONTENT, ...content, checkout: checkoutConfig({ content: {}, checkout: undefined }) });
    form.activity.noticeRegion = 'br';
    for (const [language, region] of [['es', 'es'], ['pt', 'br'], ['en', 'en']]) {
      const { content: translated } = await admin.action(api.translations.landing, { storeId, language, content: form });
      expect(translated.activity.noticeRegion, language).toBe(region);
    }
  });
});

describe('translating a quiz', () => {
  it('returns a valid quiz with the same steps, options and rules', async () => {
    const { admin, storeId } = await fixture();
    mockClaude({ translate: text => `PT ${text}` });
    const quiz = createAdvancedQuizTemplate('Guía');
    const { quiz: translated, kept } = await admin.action(api.translations.quiz, { storeId, language: 'pt', quiz });
    expect(kept).toBe(0);
    expect(validateQuiz(translated)).toEqual([]);
    expect(translated.steps.map(s => [s.id, s.type, s.options?.map(o => o.id)])).toEqual(quiz.steps.map(s => [s.id, s.type, s.options?.map(o => o.id)]));
    expect(translated.steps[0].title).toBe(`PT ${quiz.steps[0].title}`);
    expect(translated.identity.color).toBe(quiz.identity.color);
    expect(translated.calculations.map(c => [c.id, c.expression])).toEqual(quiz.calculations.map(c => [c.id, c.expression]));
  });
});
