import { describe, expect, it } from 'vitest';
import { storeSwitchPath } from '../src/lib/panel-routes.js';

describe('switching campaign context', () => {
  it.each(['analiticas', 'productos', 'bonos', 'upsells', 'post-compra', 'downsell', 'landing', 'custom', 'checkout', 'cobros', 'fallidos', 'configuracion'])("keeps the %s section in the selected store", section => {
    expect(storeSwitchPath(`/panel/tiendas/first/${section}`, 'second')).toBe(`/panel/tiendas/second/${section}`);
  });
  it.each(['/panel/global', '/panel/tiendas', '/panel/tiendas/nueva', '/panel/productos', '/panel/artefactos', '/panel/tiendas/first/catalogo/product123', '/panel/tiendas/first'])('opens the store home from %s', path => {
    expect(storeSwitchPath(path, 'second')).toBe('/panel/tiendas/second');
  });
});
