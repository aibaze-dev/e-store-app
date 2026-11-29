import { expect, it } from 'vitest';
import { groupStoresByLanguage, groupStoresByName } from '../src/lib/store-groups.js';

const store = (_id, name) => ({ _id, name });

it('groups market variants with the base store while preserving their identities and order', () => {
  const us = store('1', 'Master Claude - US');
  const other = store('2', 'Master Cocina - US');
  const br = store('3', 'MÁSTER   CLAUDE–br');
  const base = store('4', 'Master Claude');
  const mx = store('5', 'Master Claude MX');
  expect(groupStoresByName([us, other, br, base, mx])).toMatchObject([
    { label: 'Master Claude', stores: [us, br, base, mx] },
    { label: 'Master Cocina', stores: [other] },
  ]);
});

it('assigns distinct group colors consistently across capitalization and menu order', () => {
  const names = ['Arte', 'Artes', 'Cocina', 'Arte Moderno', 'Arte Nuevo', 'Claude'];
  function colors(names) {
    const shops = names.flatMap(name => ['US', 'BR'].map(region => store(name + region, name + ' - ' + region)));
    return Object.fromEntries(groupStoresByName(shops).map(group => [group.label.toLowerCase(), group.hue]));
  }
  const hues = colors(names);
  expect(new Set(Object.values(hues)).size).toBe(names.length);
  expect(colors(names.map(name => name.toUpperCase()).reverse())).toEqual(hues);
});

it('groups duplicate names and explicit variants while keeping distinct names separate', () => {
  const shops = ['Arte', 'Artesanía', 'Arte', 'Arte - Digital', 'Arte Moderno'].map((name, i) => store(String(i), name));
  expect(groupStoresByName(shops).map(group => group.stores)).toEqual([
    [shops[0], shops[2], shops[3]], [shops[1]], [shops[4]],
  ]);
  expect(groupStoresByName([])).toEqual([]);
});

it('groups stores by language in the store language order, leaving stores without one last', () => {
  const shops = [
    { _id: '1', name: 'A', language: 'pt' }, { _id: '2', name: 'B' }, { _id: '3', name: 'C', language: 'es' },
    { _id: '4', name: 'D', language: 'pt' }, { _id: '5', name: 'E', language: 'en' },
  ];
  const groups = groupStoresByLanguage(shops);
  expect(groups.map(group => [group.key, group.label, group.stores.map(store => store._id)])).toEqual([
    ['es', 'Español', ['3']], ['en', 'Inglés', ['5']], ['pt', 'Portugués', ['1', '4']], ['', 'Sin idioma', ['2']],
  ]);
  expect(new Set(groups.map(group => group.hue)).size).toBe(4);
});

it('colors single-store name groups only when asked', () => {
  const shops = [store('1', 'Arte - US'), store('2', 'Arte - BR'), store('3', 'Cocina')];
  expect(groupStoresByName(shops).map(group => group.hue)).toEqual([expect.any(Number), undefined]);
  const hues = groupStoresByName(shops, { colorAll: true }).map(group => group.hue);
  expect(hues.every(Number.isInteger)).toBe(true);
  expect(new Set(hues).size).toBe(2);
});
