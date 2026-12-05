import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LandingsView } from '../src/panel/LandingsPage.jsx';
import { CustomLandingEditor } from '../src/panel/CustomLandingPage.jsx';
import { StoreDashboardView } from '../src/panel/StoreDashboardPage.jsx';
import { replacedBy } from '../src/panel/landing-replace.js';

const HTML = '<div class="x"><p>{{price}}</p><a href="/checkout">Comprar</a></div>';
const inRouter = element => renderToStaticMarkup(createElement(MemoryRouter, null, element));
const row = { _id: 'c', template: 'custom', subdomain: 'guide', draft: {}, customDraftId: 'h1' };
const listing = rows => inRouter(createElement(LandingsView, { storeId: 's', rows, quiz: null, onPublish: async () => {}, onUnpublish: async () => {} }));

describe('the custom landing in the panel', () => {
  it('is the third landing type, with its own state, on the store address', () => {
    expect(listing([])).toContain('Landing custom');
    expect(listing([])).toContain('Ninguna publicada todavía');
    expect(listing([row])).toContain('Borrador');
    const live = listing([{ ...row, customPublicationId: 'h1', publishedAt: 1 }]);
    expect(live).toContain('1 de 3 publicada');
    expect(live).toContain('/l/guide"');
    expect(live).not.toContain('/guide/custom');
    expect(live).not.toContain('con cambios');
    expect(listing([{ ...row, customPublicationId: 'h0' }])).toContain('Publicada · con cambios');
  });

  it('shows the published custom landing on the store home', () => {
    const store = { _id: 's', name: 'Tienda', status: 'active', subdomain: 'guide', currency: 'USD', offer: { mainProductId: 'p', price: 1700, bonuses: [], upsells: [] }, postPurchase: { enabled: false, price: 0 }, tracking: { metaPixelIds: [] } };
    const page = inRouter(createElement(StoreDashboardView, { store, summary: null, landing: null, custom: { ...row, customPublicationId: 'h1' }, quiz: null, orders: [], products: [] }));
    expect(page).toContain('Tu landing custom ya está publicada.');
    // One link for the store's landing, whichever is live; no separate /custom link.
    expect(page).not.toContain('/guide/custom');
    expect(page.match(/Landing de la tienda/g)).toHaveLength(1);
    expect(page).toContain('Muestra tu landing custom. Si publicás la otra, la reemplaza en este mismo link.');
    expect(page).not.toContain('Abrir landing custom');
    expect(page).toContain('Tienda disponible');
  });

  it('warns when the store has no regular price and shows the validation errors', () => {
    const data = { landing: row, html: '<p>{{originalPrice}}</p>', live: false, pending: false, language: 'es', htmlLanguage: 'es', subdomain: 'guide', store: { language: 'es', currency: 'USD' }, productName: 'Guía', bonuses: [], price: 1700, compareAtPrice: null };
    const page = inRouter(createElement(CustomLandingEditor, { data, base: '/panel/tiendas/s', onSave: async () => {}, onPublish: async () => {} }));
    expect(page).toContain('Copiar prompt');
    expect(page).toContain('no tiene un precio normal');
    expect(page).toContain('{{originalPrice}}');
    expect(page).toContain('/checkout');
    const discounted = inRouter(createElement(CustomLandingEditor, { data: { ...data, compareAtPrice: 4700, html: HTML }, base: '/panel/tiendas/s', onSave: async () => {}, onPublish: async () => {} }));
    expect(discounted).not.toContain('no tiene un precio normal');
    expect(discounted).toContain('<iframe');
    expect(discounted).toContain('sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"');
    expect(discounted).not.toContain('Traducir la tienda no traduce');
    // The store moved to another language after this HTML was saved.
    const moved = inRouter(createElement(CustomLandingEditor, { data: { ...data, html: HTML, language: 'pt' }, base: '/panel/tiendas/s', onSave: async () => {}, onPublish: async () => {} }));
    expect(moved).toContain('Traducir la tienda no traduce');
  });

  it('names the landing a publication replaces before the click, both ways', () => {
    const classicLive = { _id: 'k', template: 'classic', subdomain: 'guide', draft: {}, published: {}, publishedAt: 1 };
    const customLive = { ...row, customPublicationId: 'h1', publishedAt: 1 };
    expect(replacedBy([classicLive, row], 'custom')).toBe('classic');
    expect(replacedBy([{ ...classicLive, published: undefined }, customLive], 'classic')).toBe('custom');
    expect(replacedBy([classicLive, customLive], 'quiz')).toBeNull();
    expect(replacedBy([row], 'classic')).toBeNull();
    // On the list of landings: the draft's card says what publishing it does.
    const classicToCustom = listing([classicLive, row]);
    expect(classicToCustom).toContain('Publicar y reemplazar la clásica');
    expect(classicToCustom).toContain('El link de la tienda muestra ahora la landing clásica.');
    const customToClassic = listing([{ ...classicLive, published: undefined }, customLive]);
    expect(customToClassic).toContain('Publicar y reemplazar la custom');
    expect(customToClassic).not.toContain('Publicar y reemplazar la clásica');
    // In the custom editor, while the classic one is live.
    const data = { landing: row, html: HTML, live: false, classicLive: true, pending: false, language: 'es', htmlLanguage: 'es', subdomain: 'guide', store: { language: 'es', currency: 'USD' }, productName: 'Guía', bonuses: [], price: 1700, compareAtPrice: null };
    const editor = props => inRouter(createElement(CustomLandingEditor, { data: { ...data, ...props }, base: '/panel/tiendas/s', onSave: async () => {}, onPublish: async () => {} }));
    expect(editor()).toContain('Publicar y reemplazar la clásica');
    expect(editor()).toContain('Guardar no cambia lo que ven tus compradores.');
    expect(editor({ classicLive: false })).not.toContain('reemplazar');
    // Once the custom is the live one, it only publishes its changes.
    expect(editor({ live: true, classicLive: false, pending: true })).toContain('Publicar cambios');
  });
});
