import { v } from 'convex/values';
import { mutation, query } from './lib/functions';
import { requireAdmin } from './lib/permissions';
import { fail } from './lib/validation';
import { mediaError } from '../shared/media.js';

// Stored files are referenced by URL, and the video library lets several stores point to the same
// file. Never delete a stored file that is already in use: another store may still show it.
export const uploadUrl = mutation({ args: {}, handler: async ctx => {
  await requireAdmin(ctx);
  return ctx.storage.generateUploadUrl();
} });

export const finalize = mutation({
  args: { storageId: v.id('_storage'), kind: v.union(v.literal('image'), v.literal('loop'), v.literal('video'), v.literal('file')) },
  handler: async (ctx, { storageId, kind }) => {
    await requireAdmin(ctx);
    const file = await ctx.db.system.get(storageId);
    if (!file) fail('No se encontró el archivo subido.');
    const error = mediaError(kind, file!);
    if (error) {
      await ctx.storage.delete(storageId);
      // Return errors so deleting a rejected upload is committed.
      return { error };
    }
    const url = await ctx.storage.getUrl(storageId);
    if (!url) fail('No se pudo obtener el archivo subido.');
    return { url };
  },
});

const SECTION_LABELS: Record<string, string> = {
  showcase: 'Video del contenido',
  benefits: 'Video del kit',
  postPurchaseVideo: 'VSL post-compra',
};

type Found = { url: string; label: string };

// Collects every video URL in a saved document: `videoUrl` fields anywhere and the post-purchase VSL.
function collect(value: unknown, label: (section: string) => string, out: Found[], section = '', key = ''): void {
  if (typeof value === 'string') {
    const url = value.trim();
    if ((key === 'videoUrl' || (section === 'postPurchaseVideo' && key === 'url')) && /^https?:\/\//i.test(url)) out.push({ url, label: label(section) });
    return;
  }
  if (!value || typeof value !== 'object') return;
  for (const [child, inner] of Object.entries(value)) collect(inner, label, out, section || (Array.isArray(value) ? '' : child), child);
}

// Videos already used by each store, so another field can reuse the same stored file without uploading it again.
export const videoLibrary = query({
  args: {},
  handler: async ctx => {
    await requireAdmin(ctx);
    const stores = await ctx.db.query('stores').order('desc').collect();
    const library = await Promise.all(stores.map(async store => {
      const found: Found[] = [];
      collect(store.downsell?.videoUrl ? { videoUrl: store.downsell.videoUrl } : null, () => 'VSL del downsell', found);
      const landings = await ctx.db.query('landings').withIndex('by_store', q => q.eq('storeId', store._id)).collect();
      for (const landing of landings) {
        if (landing.template === 'custom') continue;
        const place = landing.template === 'quiz' ? 'Quiz' : 'Landing';
        const landingLabel = (section: string) => `${place} · ${SECTION_LABELS[section] ?? 'Video'}`;
        collect(landing.draft, landingLabel, found);
        collect(landing.published, landingLabel, found);
        collect(landing.quizDraft, () => 'Quiz · Video', found);
        const publication = landing.publicationId ? await ctx.db.get(landing.publicationId) : null;
        collect(publication?.content, () => 'Quiz · Video', found);
      }
      const purchaseLabel = (section: string) => `Página de compra · ${SECTION_LABELS[section] ?? 'Video'}`;
      collect(store.purchaseDraft, purchaseLabel, found);
      collect(store.purchasePublished, purchaseLabel, found);
      const seen = new Set<string>();
      const videos = found.filter(video => !seen.has(video.url) && seen.add(video.url));
      return { storeId: store._id, name: store.name, videos };
    }));
    return library.filter(store => store.videos.length > 0);
  },
});

// Logos each store's quiz already uses (draft and published), so another quiz can reuse the same
// stored file without uploading it again.
export const logoLibrary = query({
  args: {},
  handler: async ctx => {
    await requireAdmin(ctx);
    const stores = await ctx.db.query('stores').order('desc').collect();
    const library = await Promise.all(stores.map(async store => {
      const items: { url: string; label: string }[] = [];
      const add = (quiz: any, label: string) => {
        const url = typeof quiz?.identity?.logoUrl === 'string' ? quiz.identity.logoUrl.trim() : '';
        if (url && !items.some(item => item.url === url)) items.push({ url, label });
      };
      for (const landing of await ctx.db.query('landings').withIndex('by_store', q => q.eq('storeId', store._id)).collect()) {
        const publication = landing.publicationId ? await ctx.db.get(landing.publicationId) : null;
        add(publication?.content, 'Logo del quiz publicado');
        add(landing.quizDraft, 'Logo del borrador del quiz');
      }
      return { storeId: store._id, name: store.name, items };
    }));
    return library.filter(store => store.items.length > 0);
  },
});
