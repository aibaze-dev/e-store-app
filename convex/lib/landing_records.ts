import type { QueryCtx, MutationCtx, Id, Doc } from './functions';
import { cleanSubdomain, fail } from './validation';
import { EMPTY_CONTENT } from '../../src/templates/content.js';
import { createQuizTemplate } from '../../shared/quiz.js';
import { purchaseAccent, withPurchase } from '../../shared/purchase-content.js';
export type LandingType = 'classic' | 'quiz' | 'custom';
// A store has up to one row of each type. Any template that is neither quiz nor custom is the classic landing.
export const landingType = (row: Pick<Doc<'landings'>, 'template'>): LandingType => row.template === 'quiz' || row.template === 'custom' ? row.template : 'classic';
export const isClassic = (row: Pick<Doc<'landings'>, 'template'>) => landingType(row) === 'classic';
export async function forStore(ctx: QueryCtx, storeId: Id<'stores'>, type: LandingType = 'classic') {
  return (await ctx.db.query('landings').withIndex('by_store', q => q.eq('storeId', storeId)).collect()).find(row => landingType(row) === type) ?? null;
}
// The classic and the custom landing share the store's address: at most one of them is live.
export type SalesType = 'classic' | 'custom';
export const isLiveSales = (row: Doc<'landings'>) => landingType(row) === 'custom' ? Boolean(row.customPublicationId) : isClassic(row) && Boolean(row.published);
// Takes a classic or custom landing off the address and keeps its draft. A custom landing's
// live HTML goes with it unless it is also the draft; the quiz's publication is never touched.
export async function takeDownSales(ctx: MutationCtx, row: Doc<'landings'>) {
  if (landingType(row) === 'custom') {
    if (row.customPublicationId && row.customPublicationId !== row.customDraftId) await ctx.db.delete(row.customPublicationId);
    await ctx.db.patch(row._id, { customPublicationId: undefined, publishedAt: undefined });
  } else await ctx.db.patch(row._id, { published: undefined, publishedAt: undefined });
}
// Publishing one sales landing takes the other down in the same mutation: if the publication
// fails, nothing is written and the landing already live stays. Says whether there was one to replace.
export async function replaceOtherSales(ctx: MutationCtx, storeId: Id<'stores'>, publishing: SalesType) {
  const other = await forStore(ctx, storeId, publishing === 'classic' ? 'custom' : 'classic');
  if (!other || !isLiveSales(other)) return false;
  await takeDownSales(ctx, other);
  return true;
}
export async function publicStore(ctx: QueryCtx, subdomain: string) {
  const address = subdomain.toLowerCase();
  const store = await ctx.db.query('stores').withIndex('by_subdomain', q => q.eq('subdomain', address)).first();
  if (store) return store;
  const legacy = await ctx.db.query('landings').withIndex('by_subdomain', q => q.eq('subdomain', address)).first();
  const fallback = legacy && await ctx.db.get(legacy.storeId);
  return fallback && (!fallback.subdomain || fallback.subdomain === address) ? fallback : null;
}
// An active store sells through its published landing (classic or custom: only one is live),
// its published quiz or, with none, a checkout the seller opened on its own. `home` is what the
// store's address shows, in that order. The classic goes first only for a store that still has
// both published from before they shared the address: publishing either one again resolves it.
export async function checkoutRecord(ctx: QueryCtx, subdomain: string) {
  const store = await publicStore(ctx, subdomain);
  if (!store || store.status !== 'active') return null;
  const rows = await ctx.db.query('landings').withIndex('by_store', q => q.eq('storeId', store._id)).collect();
  const classic = rows.find(row => isClassic(row) && row.published);
  if (classic) return { store, landing: classic, home: 'landing' as const };
  const custom = rows.find(row => landingType(row) === 'custom' && row.customPublicationId);
  if (custom) return { store, landing: custom, home: 'custom' as const };
  const quiz = rows.find(row => landingType(row) === 'quiz' && row.publicationId);
  if (quiz) return { store, landing: quiz, home: 'quiz' as const };
  // Orders keep a landing ID: the checkout on its own uses the store's classic or quiz row, never
  // the custom one (stores.setDirectCheckout creates a classic draft row when there is none).
  const draft = store.directCheckout ? rows.find(isClassic) ?? rows.find(row => landingType(row) === 'quiz') : undefined;
  return draft ? { store, landing: draft, home: 'checkout' as const } : null;
}
// The purchase texts as saved, with the color of the landing draft they were copied from.
export async function storedPurchase(ctx: QueryCtx, store: Doc<'stores'>, draft = false) {
  const saved = draft ? store.purchaseDraft : store.purchasePublished;
  const classic = saved ? null : await forStore(ctx, store._id);
  // No region for the purchase notices: until one is saved it follows the store's language.
  const { noticeRegion: _region, ...activity } = EMPTY_CONTENT.activity;
  return saved ?? (draft ? classic?.draft : classic?.published) ?? { ...EMPTY_CONTENT, activity, promotion: { ...EMPTY_CONTENT.promotion, enabled: false }, guarantee: { ...EMPTY_CONTENT.guarantee, enabled: false } };
}
// Without a published landing the quiz is what sells: checkout, popups, /gracias and emails
// take its main color instead of the one of a landing nobody sees.
async function quizAccent(ctx: QueryCtx, store: Doc<'stores'>, draft: boolean) {
  const rows = await ctx.db.query('landings').withIndex('by_store', q => q.eq('storeId', store._id)).collect();
  if (rows.some(row => isClassic(row) && row.published)) return null;
  const quiz = rows.find(row => landingType(row) === 'quiz');
  const live = quiz?.publicationId ? (await ctx.db.get(quiz.publicationId))?.content : null;
  const shown = draft ? quiz?.quizDraft ?? live : live;
  if (!shown) return null;
  const color = shown.identity?.color;
  return typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color : createQuizTemplate('').identity.color;
}
// What the purchase pages show: the saved texts, painted with the checkout's color (its own,
// the quiz's without a published landing, or the landing's).
export async function purchaseContent(ctx: QueryCtx, store: Doc<'stores'>, draft = false) {
  const content = await storedPurchase(ctx, store, draft);
  const { accentColor, source } = purchaseAccent({ own: content.purchaseStyle?.accentColor, quizColor: await quizAccent(ctx, store, draft), landingAccent: content.style.accentColor });
  // The landing's own button color goes with its accent: it does not follow another one.
  return source === 'landing' ? content : { ...content, style: { ...content.style, accentColor, buttonColor: '' } };
}
// The checkout, /oferta and /gracias show the texts published here, whichever experience leads to them.
export async function publishPurchase(ctx: MutationCtx, store: Doc<'stores'>) {
  const classic = await forStore(ctx, store._id);
  // With nothing saved to publish, the texts already live stay: the defaults never replace them.
  const saved = store.purchaseDraft ?? classic?.draft;
  if (!saved && store.purchasePublished) return;
  const draft = saved ?? await storedPurchase(ctx, store, true);
  // What belongs to the landing stays as the landing published it: its draft does not go live from here.
  await ctx.db.patch(store._id, { purchasePublished: classic?.published ? withPurchase(classic.published, draft) : draft, ...publishedLanguage(store) });
}
// The language the store's drafts are written in: a translation not published yet, or the store's.
export const draftLanguage = (store: Doc<'stores'>) => store.draftLanguage ?? store.language;
// One store, one language: publishing a draft translated to another language moves the store
// to it in the same write, so emails, support, Stripe and every default text follow together.
export const publishedLanguage = (store: Doc<'stores'>) => store.draftLanguage ? { language: store.draftLanguage, draftLanguage: undefined } : {};
export async function setAddress(ctx: MutationCtx, storeId: Id<'stores'>, address: string) {
  const subdomain = cleanSubdomain(address);
  const taken = await publicStore(ctx, subdomain);
  if (taken && taken._id !== storeId) fail('Subdominio: ya lo usa otra tienda.');
  await ctx.db.patch(storeId, { subdomain });
  for (const row of await ctx.db.query('landings').withIndex('by_store', q => q.eq('storeId', storeId)).collect()) await ctx.db.patch(row._id, { subdomain });
  return subdomain;
}

// The address is edited only from the store settings (`stores.setSubdomain`). Landing and quiz saves reuse it:
// a different value is rejected, and only a store that still has no address may be given one here.
export async function resolveAddress(ctx: MutationCtx, storeId: Id<'stores'>, requested?: string) {
  const store = await ctx.db.get(storeId);
  if (!store) fail('Tienda no disponible.');
  const current = store.subdomain ?? (await forStore(ctx, storeId))?.subdomain ?? (await forStore(ctx, storeId, 'quiz'))?.subdomain;
  if (!current) {
    if (!requested?.trim()) fail('Definí el subdominio en Configuración antes de guardar.');
    return await setAddress(ctx, storeId, requested);
  }
  if (requested !== undefined && requested.trim() && cleanSubdomain(requested) !== current) fail('El subdominio solo se puede cambiar desde Configuración.');
  return current;
}
