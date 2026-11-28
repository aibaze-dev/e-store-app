import type { Doc, Id, MutationCtx } from './functions';
import { cleanText, fail } from './validation';
import { storeProductDescription, storeProductName } from '../../shared/artifact-registry.js';
import { STORE_LANGUAGE_CODES } from '../../shared/languages.js';
import type { offerProductTexts, productTexts } from '../schema';

type Language = typeof STORE_LANGUAGE_CODES[number];
type Texts = typeof productTexts.type;

// Catalog form: keeps only the written texts of each store language.
export function cleanProductTexts(texts: Texts) {
  const result: Record<string, { name?: string; description?: string }> = {};
  for (const [code, text] of Object.entries(texts)) {
    if (!(STORE_LANGUAGE_CODES as readonly string[]).includes(code)) fail('Textos por idioma: idioma no disponible.');
    const name = cleanText(text?.name ?? '', 'Nombre por idioma', 120);
    const description = cleanText(text?.description ?? '', 'Descripción por idioma', 2000);
    if (name || description) result[code] = { ...(name && { name }), ...(description && { description }) };
  }
  return result as Texts;
}

// The landing editor shows the main product and the bonuses with the texts of one language.
// Saving writes them to those products. A text equal to what the product shows without
// it is not stored, so later catalog changes keep reaching that language.
export async function saveOfferProductTexts(ctx: MutationCtx, store: Doc<'stores'>, language: Language, items: typeof offerProductTexts.type) {
  const offer = new Set<string>([store.offer.mainProductId, ...store.offer.bonuses.map(bonus => bonus.productId)]);
  for (const [id, patch] of Object.entries(items) as [Id<'products'>, { name?: string; description?: string }][]) {
    // A product removed from the offer since the editor loaded keeps its texts.
    if (!offer.has(id)) continue;
    const product = await ctx.db.get(id);
    if (!product) continue;
    const { [language]: current, ...others } = product.texts ?? {};
    const fallback = { ...product, texts: others };
    const next = { ...current };
    if (patch.name !== undefined) {
      const name = cleanText(patch.name, `Nombre de «${storeProductName(product, language)}»`, 120, true);
      if (name === storeProductName(fallback, language)) delete next.name;
      else next.name = name;
    }
    if (patch.description !== undefined && id === store.offer.mainProductId) {
      const description = cleanText(patch.description, 'Descripción del producto principal', 2000);
      if (!description || description === storeProductDescription(fallback, language)) delete next.description;
      else next.description = description;
    }
    if (JSON.stringify(next) === JSON.stringify(current ?? {})) continue;
    const texts = { ...others, ...(Object.keys(next).length ? { [language]: next } : {}) };
    await ctx.db.patch(id, { texts: Object.keys(texts).length ? texts : undefined });
  }
}
