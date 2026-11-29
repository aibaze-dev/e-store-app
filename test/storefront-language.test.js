import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { useQuery } from 'convex/react';
import { afterEach, expect, it, vi } from 'vitest';
import { api } from '../src/lib/api.js';
import Storefront from '../src/storefront/Storefront.jsx';

vi.mock('convex/react', async original => ({ ...await original(), useQuery: vi.fn() }));
afterEach(() => vi.unstubAllGlobals());

function renderStore({ path = '/', language, landing, checkout }) {
  vi.stubGlobal('window', { location: { search: '' } });
  vi.stubGlobal('navigator', { language: 'es-MX' });
  const results = new Map([
    [api.storefront.getLanguage, language],
    [api.storefront.getLanding, landing],
    [api.storefront.getCheckout, checkout],
  ]);
  useQuery.mockImplementation((query, args) => args === 'skip' ? undefined : results.get(query));
  return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [path] },
    createElement(Storefront, { subdomain: 'guide', via: 'subdomain' })));
}

it('announces loading in the store language as soon as it is known', () => {
  const pending = renderStore({});
  expect(pending).toContain('role="status"');
  expect(pending).not.toMatch(/Cargando|Loading/);
  expect(renderStore({ language: 'lt' })).toContain('aria-label="Įkeliama"');
});

it('localizes an unavailable offer with and without a published checkout', () => {
  const withCheckout = renderStore({ path: '/oferta', checkout: { store: { language: 'pt' } } });
  expect(withCheckout).toContain('Esta página não está disponível');
  expect(withCheckout).toContain('Não encontramos esta oferta');
  const withoutCheckout = renderStore({ language: 'lt', checkout: null, landing: null });
  expect(withoutCheckout).toContain('Šis puslapis nepasiekiamas');
  expect(withoutCheckout).toContain('Šio pasiūlymo nepavyko rasti');
  expect(renderStore({ language: null, checkout: null, landing: null })).toContain('Esta página no está disponible');
});
