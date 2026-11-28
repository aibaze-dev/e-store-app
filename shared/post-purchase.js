export const POST_PURCHASE_CONTENT = {
  postPurchase: {
    eyebrow: 'A special offer for you', title: '', subtitle: '', description: '',
    ctaText: 'Yes, add it to my order', declineText: 'No thanks',
    // Second step: same product, lower price. The discount badge and prices are shown apart.
    downsellTitle: 'Get the same offer for less',
    downsellText: 'Your purchase unlocks a discount on this product. Get the same content and instant access for less. This price is available only here.',
    downsellCtaText: 'Get this price',
    // Last step: the lowest price of the whole offer. After a "No" the modal never comes back.
    finalTitle: 'Last chance to get our lowest price',
    finalText: 'This is our final price for this product. Add it to your order for instant access. The offer ends when you close this window.',
    finalCtaText: 'Get the final offer',
  },
  postPurchaseBenefits: { enabled: true, title: 'What this offer includes', subtitle: '', items: [] },
  postPurchaseVideo: { enabled: false, title: 'Explore this offer', url: '' },
};

// Last post-purchase discount: 10 more points than the store's downsell, or 10% without
// one, never above 90%. The server charges it with this same rule.
export const FINAL_EXTRA_PERCENT = 10;
export function finalDiscountPercent(percent) {
  return Math.min(percent + FINAL_EXTRA_PERCENT, 90);
}
export function discountedPrice(price, percent) {
  return Math.max(1, Math.round(price * (100 - percent) / 100));
}
export function mainDiscountPrices(price, percent) {
  const finalPercent = finalDiscountPercent(percent);
  return { price: discountedPrice(price, percent), finalPercent, finalPrice: discountedPrice(price, finalPercent) };
}
export function finalPostPurchasePercent(postPurchase = {}) {
  return finalDiscountPercent(postPurchase.downsellPercent ?? 0);
}

// Pages of the post-purchase preview and the modal step each one shows.
export const POST_PURCHASE_PREVIEW_STAGES = { post: 'offer', 'post-downsell': 'downsell', 'post-final': 'final' };

// Texts saved while these were the defaults follow the current defaults instead.
const LEGACY_DEFAULTS = {
  downsellTitle: 'Una oportunidad más',
  downsellText: 'Sumá este producto con un descuento especial.',
  downsellCtaText: 'Sí, lo quiero con descuento',
};

export function postPurchaseContent(content = {}) {
  const merged = Object.fromEntries(Object.entries(POST_PURCHASE_CONTENT).map(([key, defaults]) => [key, { ...defaults, ...content[key] }]));
  for (const [field, legacy] of Object.entries(LEGACY_DEFAULTS)) {
    if (merged.postPurchase[field] === legacy) merged.postPurchase[field] = POST_PURCHASE_CONTENT.postPurchase[field];
  }
  for (const field of ['finalTitle', 'finalText', 'finalCtaText']) {
    if (typeof merged.postPurchase[field] !== 'string') merged.postPurchase[field] = POST_PURCHASE_CONTENT.postPurchase[field];
  }
  return merged;
}

// Never embed arbitrary HTML/iframes. Accept known video players or direct video files.
// `autoPlay` asks the player to start on its own; `muted` starts it silent, which browsers
// always allow (with sound they may block it until the visitor interacts with the page).
export function videoSource(value, { autoPlay = false, muted = false } = {}) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    const host = url.hostname.toLowerCase();
    const parts = url.pathname.split('/').filter(Boolean);
    if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com', 'youtu.be'].includes(host)) {
      const id = host === 'youtu.be' ? parts[0] : parts[0] === 'watch' ? url.searchParams.get('v') : ['embed', 'shorts', 'live'].includes(parts[0]) ? parts[1] : '';
      return /^[a-zA-Z0-9_-]{11}$/.test(id || '') ? {
        kind: 'embed', src: `https://www.youtube-nocookie.com/embed/${id}${autoPlay ? `?autoplay=1&mute=${muted ? 1 : 0}&playsinline=1` : ''}`,
        ...(parts[0] === 'shorts' && { format: 'reel' }),
      } : null;
    }
    if (['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(host)) {
      const id = host === 'player.vimeo.com' && parts[0] === 'video' ? parts[1] : parts[0];
      const hash = url.searchParams.get('h') || (host !== 'player.vimeo.com' ? parts[1] : '');
      if (!/^\d+$/.test(id || '') || (hash && !/^[a-zA-Z0-9]+$/.test(hash))) return null;
      const player = new URL(`https://player.vimeo.com/video/${id}`);
      if (hash) player.searchParams.set('h', hash);
      if (autoPlay) {
        player.searchParams.set('autoplay', '1');
        player.searchParams.set('muted', muted ? '1' : '0');
      }
      return { kind: 'embed', src: player.href };
    }
    const stored = /^[a-z0-9-]+\.convex\.cloud$/.test(host) && /^\/api\/storage\/[a-zA-Z0-9-]+$/.test(url.pathname);
    return stored || /\.(mp4|webm|ogv)$/i.test(url.pathname) ? { kind: 'video', src: url.href } : null;
  } catch { return null; }
}
