import type { Doc, QueryCtx } from './functions';

// An already open payment in the previous currency can still be confirmed in
// another tab. Wait for its outcome or expiry before offering a replacement.
export async function hasPreviousCurrencySession(ctx: QueryCtx, children: Doc<'orders'>[], currency: string) {
  for (const child of children) {
    if (child.status !== 'pending' || child.currency.toUpperCase() === currency.toUpperCase()) continue;
    const transaction = await ctx.db.query('transactions').withIndex('by_order', q => q.eq('orderId', child._id)).first();
    if (transaction?.stripeSessionExpiresAt && transaction.stripeSessionExpiresAt > Date.now()) return true;
  }
  return false;
}
