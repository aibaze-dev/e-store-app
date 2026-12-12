import { preserveQuizCurrency } from './lib/quiz_records';
import { forStore, setAddress, resolveAddress, storedPurchase, publishPurchase } from './lib/landing_records';
import { v } from 'convex/values';
import { mutation, query, type MutationCtx } from './lib/functions';
import { requireAdmin } from './lib/permissions';
import { checkNewCurrency, cleanAmount, cleanCurrency, cleanPercent, cleanText, fail } from './lib/validation';
import { storeCheckout, storeDownsell, storeLanguage, storeOffer, storePostPurchase } from './schema';
import { storeProductName } from '../shared/artifact-registry.js';
import { videoSource } from '../shared/post-purchase.js';
import { MAX_PIXELS } from '../shared/pixels.js';
import { currencyDigits, stripeAmount } from '../shared/currencies.js';
import { moveContent } from '../shared/locales/index.js';

const DOWNSELL_TEXT_KEYS = ['modalTitle', 'modalSubtitle', 'acceptText', 'declineText', 'pageTitle', 'pageSubtitle'] as const;

// Every new store starts selling this catalog product; the offer and its price are edited afterwards.
export const DEFAULT_MAIN_PRODUCT_ID = 'jn767wae0v4t9kz552xg7gben98k3vf1';

// Optional VSL of the downsell page: only known players or a stored/direct video file.
function cleanVideoUrl(value: string | undefined) {
  const url = (value ?? '').trim();
  if (!url) return undefined;
  if (url.length > 2000 || !videoSource(url)) fail('Video de la oferta: usá un link de YouTube, Vimeo o un video subido.');
  return url;
}

const fields = {
  name: v.string(),
  status: v.union(v.literal('draft'), v.literal('active')),
  currency: v.string(),
  language: v.optional(storeLanguage),
  offer: storeOffer,
  postPurchase: storePostPurchase,
  downsell: v.optional(storeDownsell),
  tracking: v.object({ metaPixelIds: v.array(v.string()) }),
};

async function clean(ctx: MutationCtx, args: {
  name: string; status: 'draft' | 'active'; currency: string; language?: typeof storeLanguage.type;
  offer: typeof storeOffer.type; postPurchase: typeof storePostPurchase.type; downsell?: typeof storeDownsell.type; tracking: { metaPixelIds: string[] };
}, shownLanguage = args.language) {
  const { offer, postPurchase } = args;
  // The form shows the downsell texts nobody rewrote in the store's language (`shownLanguage`, the
  // one it had when the form opened). They are saved as their English defaults, like the rest of
  // the content, so they keep following the store's language.
  const downsell = args.downsell && { ...args.downsell, ...moveContent({ backPopup: Object.fromEntries(DOWNSELL_TEXT_KEYS.map(key => [key, args.downsell![key]])) }, shownLanguage, 'en').backPopup } as typeof storeDownsell.type;
  const compareAtPrice = offer.compareAtPrice === undefined ? undefined : cleanAmount(offer.compareAtPrice, 'Precio de referencia');
  if (compareAtPrice !== undefined && compareAtPrice <= offer.price) fail('El precio de referencia debe ser mayor al precio de venta.');
  const main = await ctx.db.get(offer.mainProductId);
  if (!main) fail('Producto principal: elegí un producto del catálogo.');
  if (offer.bonuses.length > 20 || offer.upsells.length > 10) fail('Usá hasta 20 bonos y 10 extras por tienda.');

  // Check each potential payment independently, including the basket with all extras.
  const currency = cleanCurrency(args.currency);
  const limit = currency === 'IDR' ? 999_999_999_999 : currency === 'COP' ? 9_999_999_999 : currency === 'INR' ? 999_999_999 : 99_999_999;
  const basket = offer.upsells.reduce((sum, item) => sum + item.price, offer.price);
  if (stripeAmount(basket, currency) > limit || (postPurchase.enabled && stripeAmount(postPurchase.price, currency) > limit)) {
    fail('El total con extras o la oferta post-compra supera el máximo de cobro en ' + currency + '.');
  }

  const bonusIds = offer.bonuses.map(bonus => bonus.productId);
  const upsellIds = offer.upsells.map(upsell => upsell.productId);
  if (new Set(bonusIds).size !== bonusIds.length) fail('Bonos: hay un producto repetido.');
  if (new Set(upsellIds).size !== upsellIds.length) fail('Extras: hay un producto repetido.');
  for (const id of [...bonusIds, ...upsellIds]) {
    if (!(await ctx.db.get(id))) fail('Uno de los productos elegidos ya no existe.');
    if (id === offer.mainProductId) fail('El producto principal no puede repetirse como bono o extra.');
  }

  const postProduct = postPurchase.productId && await ctx.db.get(postPurchase.productId);
  if (postPurchase.enabled && !postProduct) fail('Oferta post-compra: elegí un producto del catálogo.');
  if (args.status === 'active' && main.deliverables.length === 0) {
    fail('Para activar la tienda, el producto principal necesita al menos un entregable.');
  }

  const pixels = [...new Set(args.tracking.metaPixelIds.map(id => id.trim()).filter(Boolean))];
  if (pixels.some(id => !/^\d{5,20}$/.test(id))) fail('Meta Pixel: ingresá solo el número de ID de cada pixel.');
  if (pixels.length > MAX_PIXELS) fail(`Meta Pixel: usá hasta ${MAX_PIXELS} pixeles por tienda.`);

  return {
    name: cleanText(args.name, 'Nombre', 120, true),
    status: args.status,
    currency,
    ...(args.language ? { language: args.language } : {}),
    offer: {
      mainProductId: offer.mainProductId,
      price: cleanAmount(offer.price, 'Precio principal'),
      compareAtPrice,
      bonuses: offer.bonuses.map(bonus => ({ productId: bonus.productId, referenceValue: bonus.referenceValue === undefined ? undefined : cleanAmount(bonus.referenceValue, 'Valor del bono', 0) })),
      upsells: offer.upsells.map((upsell, index) => ({
        productId: upsell.productId,
        price: cleanAmount(upsell.price, `Precio del extra ${index + 1}`),
        displayOrder: index,
      })),
    },
    postPurchase: {
      enabled: postPurchase.enabled,
      productId: postProduct?._id,
      price: postPurchase.enabled ? cleanAmount(postPurchase.price, 'Precio post-compra') : cleanAmount(postPurchase.price, 'Precio post-compra', 0),
      ...(postPurchase.downsellPercent ? { downsellPercent: cleanPercent(postPurchase.downsellPercent, 'Descuento del downsell post-compra') } : {}),
    },
    ...(downsell ? { downsell: {
      enabled: downsell.enabled,
      percent: cleanPercent(downsell.percent, 'Descuento del downsell', downsell.enabled ? 1 : 0),
      modalTitle: cleanText(downsell.modalTitle, 'Título del modal', 80),
      modalSubtitle: cleanText(downsell.modalSubtitle, 'Subtítulo del modal', 240),
      acceptText: cleanText(downsell.acceptText, 'Texto del botón principal', 40),
      declineText: cleanText(downsell.declineText, 'Texto del botón secundario', 40),
      pageTitle: cleanText(downsell.pageTitle, 'Título de la oferta', 80),
      pageSubtitle: cleanText(downsell.pageSubtitle, 'Subtítulo de la oferta', 240),
      ...(cleanVideoUrl(downsell.videoUrl) ? { videoUrl: cleanVideoUrl(downsell.videoUrl) } : {}),
    } } : {}),
    // `metaPixelId` mirrors the first pixel so the release before the list can still be deployed over this data.
    tracking: { metaPixelId: pixels[0] ?? '', metaPixelIds: pixels },
  };
}

export const list = query({
  args: {},
  handler: async ctx => {
    await requireAdmin(ctx);
    const stores = await ctx.db.query('stores').order('desc').collect();
    return await Promise.all(stores.map(async store => {
      const main = await ctx.db.get(store.offer.mainProductId);
      const classic = await forStore(ctx, store._id), custom = await forStore(ctx, store._id, 'custom'), quiz = await forStore(ctx, store._id, 'quiz');
      // Same order as the store's address: classic, custom, quiz.
      const landing = classic?.published ? classic : custom?.customPublicationId ? custom : quiz?.publicationId ? quiz : classic ?? quiz;
      const live = Boolean(landing?.published || landing?.customPublicationId || landing?.publicationId);
      return {
        _id: store._id,
        name: store.name,
        status: store.status,
        currency: store.currency,
        language: store.language ?? '',
        price: store.offer.price,
        mainProductName: storeProductName(main, store.language) ?? '',
        subdomain: landing?.subdomain ?? '',
        // A checkout opened on its own counts: the store already has a link that sells.
        published: live || Boolean(store.directCheckout && landing),
      };
    }));
  },
});

export const get = query({
  args: { id: v.id('stores') },
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    const store = await ctx.db.get(id);
    // Older stores keep the address only on their landing.
    return store && { ...store, subdomain: store.subdomain ?? (await forStore(ctx, id))?.subdomain ?? (await forStore(ctx, id, 'quiz'))?.subdomain };
  },
});

// The panel only sends the campaign settings (name, address, status, currency, language): the
// offer starts with DEFAULT_MAIN_PRODUCT_ID at a placeholder price of 10 units of the currency.
export const create = mutation({
  args: {
    ...fields,
    offer: v.optional(storeOffer),
    postPurchase: v.optional(storePostPurchase),
    tracking: v.optional(fields.tracking),
    subdomain: v.optional(v.string()),
  },
  handler: async (ctx, { subdomain, offer, postPurchase, tracking, ...args }) => {
    await requireAdmin(ctx);
    // A store is born in a language: every text it starts with, Stripe's form and its purchase
    // notices follow it. Stores saved before this rule have none and read as English.
    if (!args.language) fail('Idioma: elegí en qué idioma vende la tienda.');
    await checkNewCurrency(ctx, args.currency);
    let defaultOffer = offer;
    if (!defaultOffer) {
      const mainProductId = ctx.db.normalizeId('products', DEFAULT_MAIN_PRODUCT_ID);
      if (!mainProductId || !(await ctx.db.get(mainProductId))) fail('No se encontró el producto principal por defecto de las tiendas nuevas.');
      const price = 10 * 10 ** (currencyDigits(cleanCurrency(args.currency)) ?? 2);
      defaultOffer = { mainProductId, price, bonuses: [], upsells: [] };
    }
    const id = await ctx.db.insert('stores', await clean(ctx, {
      ...args,
      offer: defaultOffer,
      postPurchase: postPurchase ?? { enabled: false, price: 0 },
      tracking: tracking ?? { metaPixelIds: [] },
    }));
    if (subdomain?.trim()) await setAddress(ctx, id, subdomain);
    return id;
  },
});

// The only place the public address changes: landing and quiz editors reuse it.
export const setSubdomain = mutation({
  args: { id: v.id('stores'), subdomain: v.string() },
  handler: async (ctx, { id, subdomain }) => {
    await requireAdmin(ctx);
    if (!(await ctx.db.get(id))) fail('La tienda ya no existe.');
    return await setAddress(ctx, id, subdomain);
  },
});

export const update = mutation({
  args: { id: v.id('stores'), ...fields },
  handler: async (ctx, { id, ...args }) => {
    await requireAdmin(ctx);
    const existing = await ctx.db.get(id);
    if (!existing) fail('La tienda ya no existe.');
    if (existing.currency.toUpperCase() !== args.currency.trim().toUpperCase()) await checkNewCurrency(ctx, args.currency);
    const next = await clean(ctx, args, existing.language);
    // Checkout settings are edited on their own screen; keep them, minus extras that left the offer.
    const checkout = existing.checkout && {
      ...existing.checkout,
      // Old per-store reference prices have no currency tag. The catalog keeps its own per currency.
      upsellReferences: next.currency !== existing.currency.toUpperCase() ? [] : existing.checkout.upsellReferences.filter(reference => next.offer.upsells.some(upsell => upsell.productId === reference.productId)),
    };
    // A patch: the address and the purchase pages are saved by the landing editor and stay as they are,
    // and so does the downsell when the caller does not send it.
    await ctx.db.patch(id, { ...next, ...preserveQuizCurrency(existing, next.currency), ...(checkout ? { checkout } : {}) });
    return id;
  },
});

// The checkout on its own: /checkout stays open while neither the landing nor the quiz is
// published. Orders point to a landing, so a store that never saved one gets its draft row here.
export const setDirectCheckout = mutation({
  args: { id: v.id('stores'), enabled: v.boolean() },
  handler: async (ctx, { id, enabled }) => {
    await requireAdmin(ctx);
    const store = await ctx.db.get(id);
    if (!store) fail('La tienda ya no existe.');
    if (enabled) {
      const rows = await ctx.db.query('landings').withIndex('by_store', q => q.eq('storeId', id)).collect();
      // The custom landing's row never takes the orders of the checkout on its own.
      if (rows.every(row => row.template === 'custom')) await ctx.db.insert('landings', { storeId: id, subdomain: await resolveAddress(ctx, id), template: 'classic', draft: await storedPurchase(ctx, store, true) });
      // The first time, the saved checkout texts go live with it.
      if (!store.purchasePublished) await publishPurchase(ctx, store);
    }
    await ctx.db.patch(id, { directCheckout: enabled });
    return id;
  },
});

// Publishes the saved checkout, /oferta and /gracias texts without publishing a landing.
export const publishCheckoutTexts = mutation({
  args: { id: v.id('stores') },
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    const store = await ctx.db.get(id);
    if (!store) fail('La tienda ya no existe.');
    // One store, one language: next to a published landing, a translation goes live with it.
    if (store.draftLanguage && (await forStore(ctx, id))?.published) fail('Hay una traducción sin publicar. Publicala desde la landing para que la landing y el checkout cambien de idioma juntos.');
    await publishPurchase(ctx, store);
    return id;
  },
});

export const updateCheckout = mutation({
  args: { id: v.id('stores'), checkout: storeCheckout },
  handler: async (ctx, { id, checkout }) => {
    await requireAdmin(ctx);
    const store = await ctx.db.get(id);
    if (!store) fail('La tienda ya no existe.');
    const seen = new Set<string>();
    const upsellReferences = checkout.upsellReferences.map(reference => {
      const upsell = store.offer.upsells.find(item => item.productId === reference.productId);
      if (!upsell || seen.has(reference.productId)) fail('Precio de referencia: elegí un extra de esta tienda, una sola vez.');
      seen.add(reference.productId);
      const value = cleanAmount(reference.value, 'Precio de referencia');
      if (value <= upsell.price) fail('El precio de referencia de un extra debe ser mayor a su precio de venta.');
      return { productId: reference.productId, value };
    });
    await ctx.db.patch(id, { checkout: { notifications: checkout.notifications, liveVisitors: checkout.liveVisitors ?? false, upsellTitle: cleanText(checkout.upsellTitle, 'Título de los extras', 60), upsellReferences } });
    return id;
  },
});
