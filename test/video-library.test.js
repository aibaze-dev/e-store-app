import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { backend, signedIn, content, product } from './helpers';
import { DOWNSELL_DEFAULTS } from '../src/storefront/downsell.js';

const ADMIN = 'library@example.com';
beforeEach(() => vi.stubEnv('ADMIN_EMAILS', ADMIN));
afterEach(() => vi.unstubAllEnvs());

async function storeWith(admin, name, mainProductId, downsellVideo) {
  return admin.mutation(api.stores.create, { language: 'en',
    name, status: 'active', currency: 'usd',
    offer: { mainProductId, price: 2700, bonuses: [], upsells: [] },
    postPurchase: { enabled: false, productId: mainProductId, price: 4700, downsellPercent: 30 },
    downsell: { enabled: true, percent: 20, ...DOWNSELL_DEFAULTS, ...(downsellVideo ? { videoUrl: downsellVideo } : {}) },
    tracking: { metaPixelIds: [] },
  });
}

describe('video library', () => {
  it('lists each store with the videos it already uses and lets another store reuse the same file', async () => {
    const t = backend(), admin = await signedIn(t, ADMIN), stranger = await signedIn(t, 'visitor@example.com');
    const mainProductId = await admin.mutation(api.products.create, product('Ebook', 'ebook'));
    const vsl = 'https://example-123.convex.cloud/api/storage/4e364f57-c5e6-4e8f-a3cb-0d97e097b5dc';
    const kit = 'https://example-123.convex.cloud/api/storage/8b0f2a51-6c1d-4f2e-9a7b-3d5e6f708192';
    const quiz = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

    const source = await storeWith(admin, 'Tienda con videos', mainProductId, vsl);
    // The kit video is used twice; the library shows it once.
    await admin.mutation(api.landings.saveDraft, { storeId: source, subdomain: 'fuente', template: 'classic', draft: { ...content, benefits: { ...content.benefits, videoUrl: kit } } });
    await t.run(async ctx => {
      const landing = await ctx.db.query('landings').withIndex('by_store', q => q.eq('storeId', source)).unique();
      await ctx.db.patch(landing._id, { draft: { ...landing.draft, postPurchaseVideo: { enabled: true, title: 'VSL', url: kit } } });
      // Quiz drafts are free-form: videos nested in steps are found too; empty fields are skipped.
      await ctx.db.insert('landings', { storeId: source, subdomain: 'fuente-quiz', template: 'quiz', draft: content, quizDraft: { steps: [{ id: 'a', videoUrl: '' }, { id: 'b', videoUrl: quiz }] } });
    });
    const target = await storeWith(admin, 'Tienda nueva', mainProductId);

    for (const client of [t, stranger]) await expect(client.query(api.media.videoLibrary, {})).rejects.toThrow();

    expect(await admin.query(api.media.videoLibrary, {})).toEqual([{
      storeId: source, name: 'Tienda con videos',
      videos: [{ url: vsl, label: 'VSL del downsell' }, { url: kit, label: 'Landing · Video del kit' }, { url: quiz, label: 'Quiz · Video' }],
    }]);

    // Reusing keeps the same storage URL: both stores point to one stored file.
    const saved = await admin.query(api.stores.get, { id: target });
    await t.run(ctx => ctx.db.patch(target, { downsell: { ...saved.downsell, videoUrl: vsl } }));
    const library = await admin.query(api.media.videoLibrary, {});
    expect(library.map(store => store.name)).toEqual(['Tienda nueva', 'Tienda con videos']);
    expect(library[0].videos).toEqual([{ url: vsl, label: 'VSL del downsell' }]);
  });
});
