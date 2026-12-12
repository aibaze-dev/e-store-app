import { expect, it } from 'vitest';
import { funnelMetrics } from '../src/lib/funnel-metrics.js';

const period = { landingPeople: 290, checkoutPeople: 34, purchases: 4, revenue: 9600, spend: 25300, singleCurrency: true };

it('derives the funnel and break-even targets from the full-precision period totals', () => {
  const m = funnelMetrics(period);
  expect(m.costPerPerson / 100).toBeCloseTo(0.87);
  expect(m.incomePerPerson / 100).toBeCloseTo(0.33);
  expect(m.checkoutCost / 100).toBeCloseTo(7.44);
  expect(m.checkoutRate * 100).toBeCloseTo(11.7241);
  expect(m.purchaseRate * 100).toBeCloseTo(11.7647);
  expect(m.conversion * 100).toBeCloseTo(1.38);
  expect(m.cpa).toBe(6325);
  expect(m.roas).toBeCloseTo(0.38);
  expect(m.ticket).toBe(2400);
  expect(m.targetConversion * 100).toBeCloseTo(3.64);
  expect(m.requiredSales).toBe(11);
  expect(m.maxPersonCost).toBe(m.incomePerPerson);
});

it('keeps measured zeros distinct from missing spend, visits and orders', () => {
  const m = funnelMetrics({ ...period, purchases: 0, revenue: 0 });
  expect(m.conversion).toBe(0);
  expect(m.roas).toBe(0);
  expect(m.cpa).toBeNull();
  expect(m.requiredSales).toBeNull();
  const empty = funnelMetrics({ ...period, spend: null, landingPeople: 0, checkoutPeople: 0 });
  for (const key of ['costPerPerson', 'conversion', 'roas', 'cpa', 'purchaseRate', 'requiredSales']) expect(empty[key]).toBeNull();
  expect(empty.ticket).toBe(2400);
});

it('keeps break-even targets unavailable when revenue is only a subtotal in one currency', () => {
  const m = funnelMetrics({ ...period, singleCurrency: false });
  for (const key of ['ticket', 'maxPersonCost', 'targetConversion', 'requiredSales']) expect(m[key]).toBeNull();
});
