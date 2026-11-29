import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { backend, signedIn, content, product } from './helpers';
import { classicTheme } from '../shared/classic-design.js';
import { STORE_LANGUAGE_CODES } from '../shared/languages.js';
import { flagCountry, storeFaviconSvg, storeFaviconUrl } from '../src/storefront/favicon.js';

describe('store tab icon', () => {
  it('draws a flag for every language a store can sell in', () => {
    expect(Object.fromEntries(STORE_LANGUAGE_CODES.map(code => [code, flagCountry(code)])))
      .toEqual({ es: 'ES', en: 'US', pt: 'BR', lt: 'LT' });
  });

  it('puts the currency code on a band in the store accent', () => {
    const svg = storeFaviconSvg({ language: 'pt', currency: 'brl', accentColor: '#2f6b3a' });
    expect(svg).toContain('#009739');
    expect(svg).toContain('>BRL</text>');
    expect(svg).toContain(`fill="${classicTheme('#2f6b3a')['--sales-accent']}"`);
    expect(svg).toContain(`fill="${classicTheme('#2f6b3a')['--sales-on-accent']}"`);
  });

  it('shows only the currency without a language, and the default accent without one', () => {
    const svg = storeFaviconSvg({ language: null, currency: 'ARS', accentColor: null });
    expect(svg).not.toContain('clip-path');
    expect(svg).toContain('>ARS</text>');
    expect(svg).toContain(`fill="${classicTheme()['--sales-accent']}"`);
  });

  it('never writes markup taken from the currency', () => {
    expect(storeFaviconSvg({ language: 'es', currency: '<b>x' })).toContain('>BX</text>');
    expect(storeFaviconUrl({ language: 'es', currency: 'EUR' })).toMatch(/^data:image\/svg\+xml,%3Csvg/);
  });
});

describe('store tab icon data', () => {
  const ADMIN = 'owner@example.com';
  beforeEach(() => { vi.stubEnv('ADMIN_EMAILS', ADMIN); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it('gives the language, currency and published accent of active stores only', async () => {
    const t = backend();
    const admin = await signedIn(t, ADMIN);
    const mainProductId = await admin.mutation(api.products.create, product('Ebook', 'main'));
    const store = { name: 'Tienda', status: 'active', currency: 'brl', language: 'pt', offer: { mainProductId, price: 1900, bonuses: [], upsells: [] }, postPurchase: { enabled: false, productId: mainProductId, price: 900 }, tracking: { metaPixelIds: [] } };
    const storeId = await admin.mutation(api.stores.create, store);
    await admin.mutation(api.landings.saveDraft, { storeId, subdomain: 'loja', template: 'classic', draft: content });
    await admin.mutation(api.landings.publish, { storeId });

    expect(await t.query(api.storefront.getFavicon, { subdomain: 'LOJA' }))
      .toEqual({ language: 'pt', currency: 'BRL', accentColor: content.style.accentColor });
    expect(await t.query(api.storefront.getFavicon, { subdomain: 'otra' })).toBeNull();

    await admin.mutation(api.stores.update, { id: storeId, ...store, status: 'draft' });
    expect(await t.query(api.storefront.getFavicon, { subdomain: 'loja' })).toBeNull();
  });
});
