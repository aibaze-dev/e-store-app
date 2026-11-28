import { expect, it } from 'vitest';
import { funnelMetrics, toggleLifetimeTotal } from '../src/lib/funnel-metrics.js';

const period = { landingViews: 290, checkoutViews: 34, purchases: 4, revenue: 9600, spend: 25300, singleCurrency: true };

it('derives the funnel and break-even targets from the full-precision period totals', () => {
  const m = funnelMetrics(period);
  expect(m.costPerVisit / 100).toBeCloseTo(0.87);
  expect(m.incomePerVisit / 100).toBeCloseTo(0.33);
  expect(m.checkoutCost / 100).toBeCloseTo(7.44);
  expect(m.checkoutRate * 100).toBeCloseTo(11.7241);
  expect(m.purchaseRate * 100).toBeCloseTo(11.7647);
  expect(m.conversion * 100).toBeCloseTo(1.38);
  expect(m.cpa).toBe(6325);
  expect(m.roas).toBeCloseTo(0.38);
  expect(m.ticket).toBe(2400);
  expect(m.targetConversion * 100).toBeCloseTo(3.64);
  expect(m.requiredSales).toBe(11);
  expect(m.maxVisitCost).toBe(m.incomePerVisit);
});

it('keeps measured zeros distinct from missing spend, visits and orders', () => {
  const m = funnelMetrics({ ...period, purchases: 0, revenue: 0 });
  expect(m.conversion).toBe(0);
  expect(m.roas).toBe(0);
  expect(m.cpa).toBeNull();
  expect(m.requiredSales).toBeNull();
  const empty = funnelMetrics({ ...period, spend: null, landingViews: 0, checkoutViews: 0 });
  for (const key of ['costPerVisit', 'conversion', 'roas', 'cpa', 'purchaseRate', 'requiredSales']) expect(empty[key]).toBeNull();
  expect(empty.ticket).toBe(2400);
});

it('keeps break-even targets unavailable when revenue is only a subtotal in one currency', () => {
  const m = funnelMetrics({ ...period, singleCurrency: false });
  for (const key of ['ticket', 'maxVisitCost', 'targetConversion', 'requiredSales']) expect(m[key]).toBeNull();
});

it('unticking the lifetime total right away restores the period spend that was there', () => {
  const empty = { value: '', total: false };
  const ticked = toggleLifetimeTotal(empty, true, '253.00');
  expect(ticked).toMatchObject({ total: true, value: '253.00' });
  expect(toggleLifetimeTotal(ticked, false, '253.00')).toMatchObject({ total: false, value: '' });
  const typed = toggleLifetimeTotal({ value: '40', total: false }, true, '253.00');
  expect(typed.value).toBe('40');
  expect(toggleLifetimeTotal(typed, false, '253.00').value).toBe('40');
  // An amount edited after ticking stays when unticking.
  const edited = { ...ticked, value: '300', restore: undefined };
  expect(toggleLifetimeTotal(edited, false, '253.00').value).toBe('300');
});
