import { v } from 'convex/values';
import { mutation, query } from './lib/functions';
import { requireAdmin } from './lib/permissions';
import { draftLanguage, forStore, isLiveSales, publishPurchase, replaceOtherSales, resolveAddress } from './lib/landing_records';
import { mainOffer } from './lib/landing_view';
import { fail } from './lib/validation';
import { EMPTY_CONTENT } from '../src/templates/content.js';
import { storeProductName } from '../shared/artifact-registry.js';
import { cleanCustomHtml, validateCustomHtml } from '../shared/custom-landing.js';

// Custom landing: HTML pasted by the seller (shared/custom-landing.js holds its contract).
// The row keeps template 'custom' and an empty classic `draft`, as the quiz's does. The HTML
// itself lives in customLandingHtml: the row points to its draft and to what is live, and both
// point to the same document while there is nothing new to publish.

// A pasted answer may come inside a Markdown code fence: only the HTML in it is kept.
const checked = (pasted: string) => {
  const html = cleanCustomHtml(pasted);
  const errors = validateCustomHtml(html);
  if (errors.length) fail(errors.join(' '));
  return html;
};

// Everything the editor needs: the row, the address and the store's data for the prompt and the preview.
export const get = query({
  args: { storeId: v.id('stores') },
  handler: async (ctx, { storeId }) => {
    await requireAdmin(ctx);
    const store = await ctx.db.get(storeId);
    if (!store) return null;
    const landing = await forStore(ctx, storeId, 'custom');
    const offer = await mainOffer(ctx, store);
    const bonuses = [];
    // Images the store already has, for the prompt: the agent uses them instead of leaving gaps.
    const images: { label: string; url: string }[] = [];
    if (offer?.product.coverUrl) images.push({ label: `Portada de ${storeProductName(offer.product, store.language) ?? offer.product.name}`, url: offer.product.coverUrl });
    for (const bonus of store.offer.bonuses) {
      const product = await ctx.db.get(bonus.productId);
      if (!product) continue;
      const name = storeProductName(product, store.language) ?? product.name;
      bonuses.push(name);
      if (product.coverUrl) images.push({ label: `Portada del bono ${name}`, url: product.coverUrl });
    }
    const draft = landing?.customDraftId ? await ctx.db.get(landing.customDraftId) : null;
    const classic = await forStore(ctx, storeId);
    return {
      landing,
      html: draft?.html ?? '',
      live: Boolean(landing?.customPublicationId),
      // Publishing here replaces it: the editor says so on the button.
      classicLive: Boolean(classic && isLiveSales(classic)),
      pending: Boolean(landing?.customPublicationId && landing.customPublicationId !== landing.customDraftId),
      // The language the prompt asks for today, and the one the saved HTML was asked in.
      language: draftLanguage(store) ?? 'en',
      htmlLanguage: draft?.language ?? null,
      subdomain: store.subdomain ?? landing?.subdomain ?? classic?.subdomain ?? '',
      store: { id: store._id, name: store.name, language: store.language ?? 'en', currency: store.currency },
      productName: offer ? storeProductName(offer.product, store.language) ?? offer.product.name : '',
      bonuses,
      images,
      price: store.offer.price,
      compareAtPrice: offer?.compareAtPrice ?? null,
    };
  },
});

export const save = mutation({
  args: { storeId: v.id('stores'), html: v.string(), subdomain: v.optional(v.string()) },
  handler: async (ctx, { storeId, html: pasted, subdomain: requested }) => {
    await requireAdmin(ctx);
    const html = checked(pasted);
    const subdomain = await resolveAddress(ctx, storeId, requested);
    const store = (await ctx.db.get(storeId))!;
    const language = draftLanguage(store);
    const landing = await forStore(ctx, storeId, 'custom');
    const landingId = landing?._id ?? await ctx.db.insert('landings', { storeId, subdomain, template: 'custom', draft: EMPTY_CONTENT });
    const draft = landing?.customDraftId ? await ctx.db.get(landing.customDraftId) : null;
    if (draft?.html === html) return landingId;
    const live = landing?.customPublicationId ? await ctx.db.get(landing.customPublicationId) : null;
    const ownDraft = draft && draft._id !== live?._id ? draft : null;
    if (live?.html === html) {
      // Back to what is live: nothing is left to publish.
      if (ownDraft) await ctx.db.delete(ownDraft._id);
      await ctx.db.patch(landingId, { customDraftId: live._id });
    } else if (ownDraft) {
      await ctx.db.patch(ownDraft._id, { html, language });
    } else {
      // The live HTML is never edited in place: a new draft sits next to it until it is published.
      await ctx.db.patch(landingId, { customDraftId: await ctx.db.insert('customLandingHtml', { storeId, landingId, html, language }) });
    }
    return landingId;
  },
});

export const publish = mutation({
  args: { storeId: v.id('stores') },
  handler: async (ctx, { storeId }) => {
    await requireAdmin(ctx);
    const landing = await forStore(ctx, storeId, 'custom');
    const draft = landing?.customDraftId ? await ctx.db.get(landing.customDraftId) : null;
    if (!landing || !draft) fail('Guardá el HTML antes de publicar.');
    checked(draft.html);
    // Same address as the classic landing: publishing here replaces it in this same mutation,
    // and its draft stays to publish again.
    const replacedClassic = await replaceOtherSales(ctx, storeId, 'custom');
    if (landing.customPublicationId && landing.customPublicationId !== draft._id) await ctx.db.delete(landing.customPublicationId);
    await ctx.db.patch(landing._id, { customPublicationId: draft._id, publishedAt: Date.now() });
    const store = (await ctx.db.get(storeId))!;
    // Like the quiz: without a published classic landing this one sells, so the checkout's texts
    // go live with it. Replacing a live classic landing leaves the checkout as buyers see it now:
    // changes saved in Checkout and not published there stay unpublished.
    // A translation still waiting (draftLanguage) is left for its own landing: publishing the
    // checkout texts would move the whole store to that language under this HTML, which keeps its own.
    if (!store.draftLanguage && (!store.purchasePublished || !replacedClassic)) await publishPurchase(ctx, store);
    return landing._id;
  },
});
