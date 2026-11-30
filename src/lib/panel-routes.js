export const productsPath = '/panel/productos';
export const storePath = storeId => `/panel/tiendas/${storeId}`;

// Switching campaigns keeps the section, but leaves resource-specific editors.
export function storeSwitchPath(pathname, nextStoreId) {
  const match = pathname.match(/^\/panel\/tiendas\/[^/]+\/(analiticas|configuracion|landings|quiz|custom|contactos|landing|checkout|cobros|fallidos|productos|bonos|upsells|post-compra|downsell)(?:\/|$)/);
  return `${storePath(nextStoreId)}${match ? `/${match[1]}` : ''}`;
}
