import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { api } from './api';
import { createAdvancedQuizTemplate, newStep } from '../shared/quiz.js';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import QuizResult from '../src/storefront/QuizResult.jsx';
import { quizCopy } from '../shared/quiz-copy.js';
import { storefrontMoney } from '../src/lib/storefront-money.js';
import { contextFor, quizReferencePrice } from '../shared/quiz.js';
import { collectTexts } from '../shared/translate.js';
import { backend, signedIn, product } from './helpers';

vi.mock('../convex/lib/analytics_ip', async original => ({ ...await original(), requestIp: vi.fn(async () => '192.0.2.1') }));
const ADMIN = 'owner@example.com';
beforeEach(() => { vi.stubEnv('ADMIN_EMAILS', ADMIN); });
afterEach(() => { vi.unstubAllEnvs(); });

function quiz(name) {
  const value = createAdvancedQuizTemplate('Guía');
  value.identity = { ...value.identity, name, logoUrl: `https://cdn.example.com/${name}.png`, color: '#123456' };
  value.steps = [newStep('single', 'choice'), { ...newStep('contact', 'contact'), required: true }];
  value.calculations = [];
  value.results = [{ id: 'general', default: true, title: `Resultado de ${name}`, blocks: [{ id: 'offer', type: 'offer' }] }];
  return value;
}

async function fixture() {
  const t = backend();
  const admin = await signedIn(t, ADMIN);
  const main = await admin.mutation(api.products.create, product('Ebook', 'main'));
  const store = name => admin.mutation(api.stores.create, { language: 'en', name, status: 'active', currency: 'usd', offer: { mainProductId: main, price: 2700, bonuses: [], upsells: [] }, postPurchase: { enabled: false, price: 0 }, tracking: { metaPixelIds: [] } });
  const source = await store('Origen'), draftOnly = await store('Solo borrador'), target = await store('Nueva');
  await admin.mutation(api.quizzes.save, { storeId: source, subdomain: 'origen', quiz: quiz('Origen') });
  await admin.mutation(api.quizzes.publish, { storeId: source });
  await admin.mutation(api.quizzes.save, { storeId: draftOnly, subdomain: 'borrador', quiz: quiz('Borrador') });
  return { t, admin, source, draftOnly, target };
}

describe('starting a quiz from another store', () => {
  it.each(['result', 'offer'])('only displays a matching currency in the %s price and savings', location => {
    const q = quiz('Origen');
    const result = q.results[0];
    if (location === 'result') result.blocks = [];
    const config = location === 'result' ? result : result.blocks[0];
    config.compareAtPrice = 8000;
    config.compareAtCurrency = 'USD';
    const main = { name: 'Ebook', price: 3000 };
    const render = () => renderToStaticMarkup(createElement(QuizResult, {
      result, context: contextFor(q), copy: quizCopy(q, 'en'), preview: true,
      view: { offer: { main }, store: { currency: 'JPY' } },
    }));
    expect(render()).not.toContain('quiz-offer-was');
    expect(render()).not.toContain('quiz-offer-save');
    main.compareAtPrice = 5000;
    expect(render()).toContain(storefrontMoney(5000, 'JPY'));
    expect(render()).toContain('−40%');
    config.compareAtCurrency = 'JPY';
    expect(render()).toContain(storefrontMoney(8000, 'JPY'));
    expect(render()).toContain('−63%');
  });

  it('ties quiz overrides to their currency in drafts, published versions, resumed sessions and copies', async () => {
    const { t, admin, source, target } = await fixture();
    const original = quiz('Origen');
    original.results[0].compareAtPrice = 7000;
    original.results[0].blocks[0].compareAtPrice = 8000;
    original.steps[0].blocks = [{ id: 'card', type: 'offer', compareAtPrice: 9000 }];
    // Simulate a publication and draft saved before prices had a currency.
    const { landing } = await admin.query(api.quizzes.get, { storeId: source });
    await t.run(async ctx => {
      await ctx.db.patch(landing._id, { quizDraft: original });
      await ctx.db.patch(landing.publicationId, { content: original });
      await ctx.db.insert('stripeCurrencies', { country: 'US', codes: ['JPY'], checkedAt: Date.now() });
    });
    const token = crypto.randomUUID() + crypto.randomUUID();
    const session = await t.mutation(api.quizzes.start, { subdomain: 'origen', token });
    const prices = (q, currency) => [q.results[0], q.results[0].blocks[0], q.steps[0].blocks[0]]
      .map(config => quizReferencePrice(config, currency));
    const change = async (id, currency) => {
      const { name, offer, status, language, postPurchase } = await admin.query(api.stores.get, { id });
      await admin.mutation(api.stores.update, { id, name, offer, status, language, currency, postPurchase, tracking: { metaPixelIds: [] } });
    };
    expect(prices(session.quiz, 'USD')).toEqual([7000, 8000, 9000]);
    await change(source, 'JPY');
    const draft = (await admin.query(api.quizzes.get, { storeId: source })).quiz;
    const live = await t.query(api.quizzes.publicConfig, { subdomain: 'origen' });
    const resumed = await t.query(api.quizzes.recover, { token });
    for (const version of [session.quiz, draft, live, resumed.quiz]) {
      expect(prices(version, 'JPY')).toEqual([undefined, undefined, undefined]);
      expect(prices(version, 'usd')).toEqual([7000, 8000, 9000]);
    }
    expect(collectTexts(draft).some(item => item.text === 'USD')).toBe(false);
    draft.results[0].blocks[0] = { ...draft.results[0].blocks[0], compareAtCurrency: 'JPY', compareAtPrice: 4990 };
    await admin.mutation(api.quizzes.save, { storeId: source, quiz: draft });
    await admin.mutation(api.quizzes.publish, { storeId: source });
    const copy = await admin.query(api.quizzes.cloneProposal, { sourceStoreId: source, storeId: target });
    expect(prices(copy, 'JPY')).toEqual([undefined, 4990, undefined]);
    expect(prices(copy, 'USD')).toEqual([7000, undefined, 9000]);
    await change(source, 'EUR');
    expect(prices((await t.query(api.quizzes.recover, { token })).quiz, 'EUR')).toEqual([undefined, undefined, undefined]);
  });

  it('lists only other stores with a published quiz', async () => {
    const { admin, source, target } = await fixture();
    const list = await admin.query(api.quizzes.cloneSources, { storeId: target });
    expect(list).toEqual([expect.objectContaining({ storeId: source, name: 'Origen', subdomain: 'origen', steps: 2 })]);
    expect(await admin.query(api.quizzes.cloneSources, { storeId: source })).toEqual([]);
  });

  it('copies the published version with this store\'s name and logo, without saving anything', async () => {
    const { t, admin, source, target } = await fixture();
    // A later draft edit in the source must not leak into the copy.
    await admin.mutation(api.quizzes.save, { storeId: source, quiz: { ...quiz('Origen'), results: [{ ...quiz('Origen').results[0], title: 'Sin publicar' }] } });
    const copy = await admin.query(api.quizzes.cloneProposal, { storeId: target, sourceStoreId: source });
    expect(copy.results[0].title).toBe('Resultado de Origen');
    // This store has no logo yet: the copy keeps the one of the quiz it comes from instead of losing it.
    expect(copy.identity).toMatchObject({ name: 'Tu guía', logoUrl: 'https://cdn.example.com/Origen.png', color: '#123456' });
    expect(await t.run(ctx => ctx.db.query('landings').collect())).toHaveLength(2);

    await admin.mutation(api.quizzes.save, { storeId: target, subdomain: 'nueva', quiz: copy });
    const saved = await admin.query(api.quizzes.get, { storeId: target });
    expect(saved.quiz.results[0].title).toBe('Resultado de Origen');
    expect(saved.landing.publicationId).toBeUndefined();
  });

  it('keeps this store\'s own logo when it already has one, and lists every quiz logo to reuse', async () => {
    const { t, admin, source, draftOnly, target } = await fixture();
    await admin.mutation(api.quizzes.save, { storeId: target, subdomain: 'nueva', quiz: quiz('Nueva') });
    const copy = await admin.query(api.quizzes.cloneProposal, { storeId: target, sourceStoreId: source });
    expect(copy.identity).toMatchObject({ name: 'Nueva', logoUrl: 'https://cdn.example.com/Nueva.png', color: '#123456' });
    // «Cargar de librería» in the quiz design: the logos of every store's quiz, draft or published.
    const library = await admin.query(api.media.logoLibrary, {});
    expect(library).toEqual(expect.arrayContaining([
      { storeId: source, name: 'Origen', items: [{ url: 'https://cdn.example.com/Origen.png', label: 'Logo del quiz publicado' }] },
      { storeId: draftOnly, name: 'Solo borrador', items: [{ url: 'https://cdn.example.com/Borrador.png', label: 'Logo del borrador del quiz' }] },
      { storeId: target, name: 'Nueva', items: [{ url: 'https://cdn.example.com/Nueva.png', label: 'Logo del borrador del quiz' }] },
    ]));
    expect(library).toHaveLength(3);
    for (const client of [t, await signedIn(t, 'stranger@example.com')]) await expect(client.query(api.media.logoLibrary, {})).rejects.toThrow();
  });

  it('refuses stores without a published quiz, the same store and non-admins', async () => {
    const { t, admin, source, draftOnly, target } = await fixture();
    await expect(admin.query(api.quizzes.cloneProposal, { storeId: target, sourceStoreId: draftOnly })).rejects.toThrow(/no tiene un quiz publicado/);
    await expect(admin.query(api.quizzes.cloneProposal, { storeId: source, sourceStoreId: source })).rejects.toThrow(/otra tienda/);
    const stranger = await signedIn(t, 'stranger@example.com');
    await expect(stranger.query(api.quizzes.cloneSources, { storeId: target })).rejects.toThrow();
    await expect(stranger.query(api.quizzes.cloneProposal, { storeId: target, sourceStoreId: source })).rejects.toThrow();
  });
});
