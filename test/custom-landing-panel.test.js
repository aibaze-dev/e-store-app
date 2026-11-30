import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LandingsView } from '../src/panel/LandingsPage.jsx';
import { CustomLandingEditor } from '../src/panel/CustomLandingPage.jsx';
import { StoreDashboardView } from '../src/panel/StoreDashboardPage.jsx';

const HTML = '<div class="x"><p>{{price}}</p><a href="/checkout">Comprar</a></div>';
const inRouter = element => renderToStaticMarkup(createElement(MemoryRouter, null, element));
const row = { _id: 'c', template: 'custom', subdomain: 'guide', draft: {}, customDraftId: 'h1' };
const listing = rows => inRouter(createElement(LandingsView, { storeId: 's', rows, quiz: null, onPublish: async () => {}, onUnpublish: async () => {} }));

describe('the custom landing in the panel', () => {
  it('is the third landing type, with its own state and link', () => {
    expect(listing([])).toContain('Landing custom');
    expect(listing([])).toContain('Ninguna publicada todavía');
    expect(listing([row])).toContain('Borrador');
    const live = listing([{ ...row, customPublicationId: 'h1', publishedAt: 1 }]);
    expect(live).toContain('1 de 3 publicada');
    expect(live).toContain('/guide/custom');
    expect(live).not.toContain('con cambios');
    expect(listing([{ ...row, customPublicationId: 'h0' }])).toContain('Publicada · con cambios');
  });

  it('shows the published custom landing on the store home', () => {
    const store = { _id: 's', name: 'Tienda', status: 'active', subdomain: 'guide', currency: 'USD', offer: { mainProductId: 'p', price: 1700, bonuses: [], upsells: [] }, postPurchase: { enabled: false, price: 0 }, tracking: { metaPixelIds: [] } };
    const page = inRouter(createElement(StoreDashboardView, { store, summary: null, landing: null, custom: { ...row, customPublicationId: 'h1' }, quiz: null, orders: [], products: [] }));
    expect(page).toContain('Tu landing custom ya está publicada.');
    expect(page).toContain('/guide/custom');
    expect(page).toContain('a la landing custom');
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
});
