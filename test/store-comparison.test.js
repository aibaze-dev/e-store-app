import { describe, expect, it } from 'vitest';
import { compareStores, defaultComparedStores, storeDailyPoints, toggleComparedStore } from '../src/lib/store-comparison.js';

const stores = [
  { _id: 'a', name: 'Akira' },
  { _id: 'b', name: 'Botánica' },
  { _id: 'c', name: 'Calma' },
  { _id: 'd', name: 'Directa' },
];
const metrics = [
  { storeId: 'a', views: 3000, uniques: 1000, landingUniques: 800, checkoutUniques: 200, purchases: 10, checkoutPurchases: 8, revenue: { USD: 9000 } },
  { storeId: 'b', views: 4000, uniques: 200, landingUniques: 100, checkoutUniques: 100, purchases: 12, checkoutPurchases: 10, revenue: { USD: 5000, CLP: 2000 } },
  // Sells from the checkout link only: nobody saw a landing to convert.
  { storeId: 'd', views: 50, uniques: 50, landingUniques: 0, checkoutUniques: 50, purchases: 5, checkoutPurchases: 5, revenue: { USD: 100 } },
  { storeId: 'deleted', views: 9999, uniques: 9999, landingUniques: 9999, checkoutUniques: 0, purchases: 99, checkoutPurchases: 99, revenue: {} },
];
const names = rows => rows.map(row => row.store.name);

describe('compareStores', () => {
  it('lists every store, with zeros for the ones without activity', () => {
    const rows = compareStores(stores, metrics);
    expect(rows).toHaveLength(4);
    expect(rows.find(row => row.store._id === 'c')).toMatchObject({ views: 0, people: 0, landingPeople: 0, checkoutPeople: 0, purchases: 0, checkoutPurchases: 0, revenue: {}, conversion: null });
  });

  it('ranks by purchases by default, then by the chosen measure', () => {
    expect(names(compareStores(stores, metrics))).toEqual(['Botánica', 'Akira', 'Directa', 'Calma']);
    // People, not page views: Botánica has more views from fewer people.
    expect(names(compareStores(stores, metrics, 'people'))).toEqual(['Akira', 'Botánica', 'Directa', 'Calma']);
    expect(names(compareStores(stores, metrics, 'unknown'))).toEqual(['Botánica', 'Akira', 'Directa', 'Calma']);
  });

  it('converts main purchases over the people who saw the landing and ranks stores nobody saw last', () => {
    const rows = compareStores(stores, metrics, 'conversion');
    expect(rows.map(row => [row.store.name, row.conversion])).toEqual([['Botánica', 0.1], ['Akira', 0.01], ['Directa', null], ['Calma', null]]);
  });

  it('breaks ties by purchases, people and name', () => {
    const tied = [{ _id: 'z', name: 'Zeta' }, { _id: 'y', name: 'Alfa' }];
    expect(names(compareStores(tied, []))).toEqual(['Alfa', 'Zeta']);
    expect(names(compareStores(tied, [{ storeId: 'z', views: 3, uniques: 3, landingUniques: 3, checkoutUniques: 0, purchases: 0, checkoutPurchases: 0, revenue: {} }]))).toEqual(['Zeta', 'Alfa']);
  });
});

describe('daily store comparison', () => {
  const days = [{ day: '2026-11-28' }, { day: '2026-11-29' }];
  const daily = [
    { storeId: 'a', daily: { people: [10, 20], purchases: [1, 0] } },
    { storeId: 'b', daily: { people: [5, 0], purchases: [0, 2] } },
    { storeId: 'c', daily: { people: [1, 1], purchases: [0, 1] } },
  ];

  it('starts with the leading active stores, up to five', () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ _id: 's' + i, name: 'Tienda ' + i }));
    const rows = compareStores(many, many.map((store, i) => ({ storeId: store._id, views: 10, uniques: 10, landingUniques: 10, checkoutUniques: 0, purchases: i, checkoutPurchases: i, revenue: {} })));
    expect(defaultComparedStores(rows)).toEqual(['s6', 's5', 's4', 's3', 's2']);
    expect(defaultComparedStores(compareStores(stores, metrics))).toEqual(['b', 'a', 'd']);
  });

  it('keeps the color of the stores that stay and fills the first free slot', () => {
    let slots = new Map([['a', 0], ['b', 1], ['c', 2]]);
    slots = toggleComparedStore(slots, 'b');
    expect([...slots]).toEqual([['a', 0], ['c', 2]]);
    slots = toggleComparedStore(slots, 'd');
    expect(slots.get('d')).toBe(1);
    expect(slots.get('c')).toBe(2);
    for (const id of ['e', 'f', 'g']) slots = toggleComparedStore(slots, id);
    expect(slots.size).toBe(5);
    expect(slots.has('g')).toBe(false);
  });

  it('builds one point per day with the compared stores and the rest added together', () => {
    expect(storeDailyPoints(days, daily, ['a'], 'people')).toEqual([
      { day: '2026-11-28', a: 10, others: 6 },
      { day: '2026-11-29', a: 20, others: 1 },
    ]);
    expect(storeDailyPoints(days, daily, ['b', 'z'], 'purchases')).toEqual([
      { day: '2026-11-28', b: 0, z: 0, others: 1 },
      { day: '2026-11-29', b: 2, z: 0, others: 1 },
    ]);
  });
});
