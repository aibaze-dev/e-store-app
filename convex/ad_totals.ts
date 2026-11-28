import { v } from 'convex/values';
import { mutation, query } from './lib/functions';
import { requireAdmin } from './lib/permissions';
import { cleanCurrency, fail } from './lib/validation';

// Meta Ads totals since each store started: spend, impressions, link clicks and landing page
// views, copied by an admin from Ads Manager. campaign '' is the whole store; any other value
// is the key groupSources(rows, 'campaign') gives that campaign (JSON of its ID or name).
const MAX_CAMPAIGN_KEY = 400;
const count = v.union(v.null(), v.number());
const COUNT_FIELDS = ['impressions', 'clicks', 'landingPageViews'] as const;

// The first version kept only the store-wide spend on the store. It still counts as the store
// row until a save replaces it.
async function current(ctx: any, storeId: any, campaign: string) {
  const row = await ctx.db.query('adTotals').withIndex('by_store_campaign', (q: any) => q.eq('storeId', storeId).eq('campaign', campaign)).unique();
  if (row || campaign !== '') return row;
  const legacy = (await ctx.db.get(storeId))?.lifetimeAdSpend;
  return legacy ? { campaign: '', spend: { amount: legacy.amount, currency: legacy.currency }, updatedAt: legacy.updatedAt } : null;
}

export const list = query({
  args: { storeId: v.id('stores') },
  handler: async (ctx, { storeId }) => {
    await requireAdmin(ctx);
    const rows = await ctx.db.query('adTotals').withIndex('by_store_campaign', q => q.eq('storeId', storeId)).collect();
    const all = rows.some(row => row.campaign === '') ? rows : [await current(ctx, storeId, ''), ...rows].filter(Boolean);
    return all.map(({ campaign, spend, impressions, clicks, landingPageViews, updatedAt }: any) => ({ campaign, spend, impressions, clicks, landingPageViews, updatedAt }));
  },
});

// Saves every field of one row at once; null leaves that field empty. A row left with nothing
// is removed. expectedUpdatedAt is the updatedAt the form started from (null: no row), so a
// total saved meanwhile in another session is never overwritten without being seen.
export const save = mutation({
  args: {
    storeId: v.id('stores'), campaign: v.string(),
    spend: v.union(v.null(), v.object({ amount: v.number(), currency: v.string() })),
    impressions: count, clicks: count, landingPageViews: count,
    expectedUpdatedAt: v.union(v.null(), v.number()),
  },
  handler: async (ctx, { storeId, campaign, spend, expectedUpdatedAt, ...counts }) => {
    await requireAdmin(ctx);
    const store = await ctx.db.get(storeId);
    if (!store) fail('La tienda ya no existe.');
    if (campaign.length > MAX_CAMPAIGN_KEY) fail('La campaña no es válida.');
    const valid = (value: number) => Number.isSafeInteger(value) && value >= 0;
    if (spend && !valid(spend.amount)) fail('Ingresá un gasto válido.');
    for (const field of COUNT_FIELDS) if (counts[field] !== null && !valid(counts[field]!)) fail('Usá números enteros, sin signos ni separadores.');
    const saved = await current(ctx, storeId, campaign);
    if ((saved?.updatedAt ?? null) !== expectedUpdatedAt) {
      fail('Los datos guardados cambiaron mientras los editabas. Descartá los cambios para ver los últimos datos y volvé a cargarlos.');
    }
    const values = {
      ...(spend ? { spend: { amount: spend.amount, currency: cleanCurrency(spend.currency) } } : {}),
      ...Object.fromEntries(COUNT_FIELDS.filter(field => counts[field] !== null).map(field => [field, counts[field]])),
    };
    const updatedAt = Math.max(Date.now(), (expectedUpdatedAt ?? 0) + 1);
    const row = await ctx.db.query('adTotals').withIndex('by_store_campaign', q => q.eq('storeId', storeId).eq('campaign', campaign)).unique();
    if (campaign === '' && store.lifetimeAdSpend) await ctx.db.patch(storeId, { lifetimeAdSpend: undefined });
    if (!Object.keys(values).length) {
      if (row) await ctx.db.delete(row._id);
      return null;
    }
    if (row) await ctx.db.replace(row._id, { storeId, campaign, ...values, updatedAt });
    else await ctx.db.insert('adTotals', { storeId, campaign, ...values, updatedAt });
    return updatedAt;
  },
});
