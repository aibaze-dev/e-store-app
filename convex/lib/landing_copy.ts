import type { QueryCtx, Id } from './functions';
import { fail } from './validation';
import { storeProductDescription, storeProductName } from '../../shared/artifact-registry.js';
import { backPopupConfig, landingExitConfig, postLabels } from '../../shared/purchase-copy.js';
import { checkoutConfig } from '../../shared/checkout-copy.js';
import { draftLanguage } from './landing_records';
import type { landingContent } from '../schema';

// Read the source texts together so each translation uses the store’s current product selection.
// Product names and descriptions come from the catalog in the draft's language; the editor may
// send unsaved ones in content.offerProducts, which saveDraft writes back to the products.
export async function readOfferSources(ctx: QueryCtx, { storeId }: { storeId: Id<'stores'> }) {
  const store = await ctx.db.get(storeId);
  if (!store) fail('Tienda no disponible.');
  const ids = [store.offer.mainProductId, ...store.offer.bonuses.map(bonus => bonus.productId)];
  const products = await Promise.all(ids.map(id => ctx.db.get(id)));
  // The language the editor is showing: a translation not published yet, or the store's.
  const language = draftLanguage(store);
  const offerProducts = products.flatMap(product => product ? [{
    productId: product._id, name: storeProductName(product, language),
    ...(product._id === store.offer.mainProductId && { description: storeProductDescription(product, language) }),
  }] : []);
  return { language, downsell: store.downsell, checkout: store.checkout, offerProducts };
}

export function prepareLandingCopy(content: typeof landingContent.type, sources: Awaited<ReturnType<typeof readOfferSources>>) {
  const view = { content, store: { language: sources.language }, downsell: sources.downsell, checkout: sources.checkout };
  const offerProducts = Object.fromEntries(sources.offerProducts.map(({ productId, ...product }) => [
    productId, { ...product, ...content.offerProducts?.[productId] },
  ]));
  return { ...content, checkout: checkoutConfig(view), postLabels: postLabels(content, sources.language),
    landingExit: landingExitConfig(view), backPopup: backPopupConfig(view), offerProducts };
}
