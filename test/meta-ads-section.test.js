import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import MetaAdsSection from '../src/panel/MetaAdsSection.jsx';
import { formatMoney } from '../src/lib/format.js';

vi.mock('convex/react', () => ({
  useMutation: () => vi.fn(),
  useQuery: () => [{ campaign: '', spend: { amount: 5000, currency: 'USD' }, clicks: 20, impressions: 200, updatedAt: 1 }],
}));

const render = data => renderToStaticMarkup(createElement(MetaAdsSection, {
  store: { _id: 'store', currency: 'USD' }, history: { data },
}));

it('shows saved totals, save action and historical costs together without a period selection', () => {
  const html = render({ sources: [], total: { landingViews: 100, checkoutViews: 20, checkoutPurchases: 2, revenue: { USD: 15000 } } });
  expect(html.match(/<section\b/g)).toHaveLength(1);
  expect(html).not.toContain('<details');
  expect(html).toContain('value="50.00"');
  expect(html).toContain('>Guardar</button>');
  expect(html).toContain(formatMoney(50, 'USD'));
  expect(html).toContain(formatMoney(2500, 'USD'));
  expect(html).toContain('3×');
});

it('keeps saved inputs and CTR visible while historical orders and visits load', () => {
  const html = render(null);
  expect(html).toContain('value="50.00"');
  expect(html).toContain('CTR del enlace');
  expect(html).not.toContain('Costo por compra (CPA)');
  expect(html).not.toContain('ROAS estimado');
});
