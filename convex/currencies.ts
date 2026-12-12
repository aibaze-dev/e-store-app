import { makeFunctionReference } from 'convex/server';
import { v } from 'convex/values';
import { action, internalMutation, query } from './lib/functions';
import { requireAdmin } from './lib/permissions';
import { readStripeCurrencies } from './lib/stripe';
import { fail } from './lib/validation';

export const status = query({
  args: {},
  handler: async ctx => {
    await requireAdmin(ctx);
    return ctx.db.query('stripeCurrencies').unique();
  },
});

export const save = internalMutation({
  args: { country: v.string(), codes: v.array(v.string()) },
  handler: async (ctx, data) => {
    const previous = await ctx.db.query('stripeCurrencies').unique();
    const value = { ...data, checkedAt: Date.now() };
    if (previous) await ctx.db.replace(previous._id, value);
    else await ctx.db.insert('stripeCurrencies', value);
  },
});

// Read-only requests to Stripe. A network or permissions error keeps the previous list.
export const refresh = action({
  args: {},
  handler: async ctx => {
    await requireAdmin(ctx);
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) fail('Falta configurar Stripe en Convex.');
    const supported = await readStripeCurrencies(key).catch(() => fail('No se pudo consultar la cuenta de Stripe. Revisá sus permisos y volvé a intentar.'));
    await ctx.runMutation(makeFunctionReference<'mutation'>('currencies:save'), supported);
  },
});
