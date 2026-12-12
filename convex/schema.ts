import { POST_LABEL_FIELDS, POST_OPTION_FIELDS, LANDING_EXIT_FIELDS, BACK_POPUP_FIELDS, POPUP_OPTION_FIELDS } from '../shared/purchase-copy.js';
import { CHECKOUT_BOOST_COLORS, CHECKOUT_BOOST_FLAGS, CHECKOUT_BOOST_NUMBERS, CHECKOUT_FIELDS, CHECKOUT_FLAGS } from '../shared/checkout-copy.js';
import { LANDING_LABEL_DEFAULTS, NOTICE_REGION_CODES } from '../shared/landing-copy.js';
import { ATTRIBUTION_FIELDS } from '../shared/attribution.js';
import { PAYMENT_LOCALES, STORE_LANGUAGE_CODES } from '../shared/languages.js';
import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export const deviceType = v.optional(v.union(v.literal('desktop'), v.literal('tablet'), v.literal('mobile')));

// Where a visit or a sale started: classic landing, quiz, custom landing or the checkout alone.
export const saleOrigin = v.union(v.literal('classic'), v.literal('quiz'), v.literal('custom'), v.literal('direct'));
export const presencePage = v.union(v.literal('landing'), v.literal('checkout'), v.literal('offer'), v.literal('thanks'));

// Campaign parameters of the ad link (UTM and Meta IDs). Always stored through cleanAttribution.
export const attribution = v.object(Object.fromEntries(ATTRIBUTION_FIELDS.map(field => [field, v.optional(v.string())])));

export const deliverable = v.object({ title: v.string(), url: v.string(), kind: v.optional(v.union(v.literal('file'), v.literal('link'))) });

// Every section may carry its own label, button text and note under the button.
const sectionFields = { enabled: v.optional(v.boolean()), subtitle: v.optional(v.string()), eyebrow: v.optional(v.string()), ctaText: v.optional(v.string()), note: v.optional(v.string()) };
const feature = v.object({ title: v.string(), description: v.string(), icon: v.string() });
const storyFields = { ...sectionFields, eyebrow: v.optional(v.string()), title: v.string() };
// Sections that only take what their form edits, so a save keeps every field.
const headingFields = { enabled: v.optional(v.boolean()), eyebrow: v.optional(v.string()), title: v.string(), subtitle: v.optional(v.string()) };
const actionFields = { ctaText: v.optional(v.string()), note: v.optional(v.string()) };
const storyImage = { imageUrl: v.optional(v.string()), imageAlt: v.optional(v.string()) };

const optionalTexts = (fields: Record<string, unknown>) => v.optional(v.object(Object.fromEntries(Object.keys(fields).map(key => [key, v.optional(v.string())]))));
const optionalFlags = (fields: Record<string, unknown>) => v.optional(v.object(Object.fromEntries(Object.keys(fields).map(key => [key, v.optional(v.boolean())]))));
export const storeLanguage = v.union(...STORE_LANGUAGE_CODES.map(code => v.literal(code)));
// Titles for the languages the catalog translates; the product name is the base title.
export const artifactTitles = v.object({ es: v.optional(v.string()), pt: v.optional(v.string()) });
// Purchase texts of a product per store language. They belong to the product, so every store
// selling it in that language shows them. description replaces the text shown at purchase.
const productText = v.object({ name: v.optional(v.string()), description: v.optional(v.string()) });
const perStoreLanguage = <T>(value: T) => Object.fromEntries(STORE_LANGUAGE_CODES.map(code => [code, value])) as Record<(typeof STORE_LANGUAGE_CODES)[number], T>;
export const productTexts = v.object(perStoreLanguage(v.optional(productText)));
// The editor sends the product texts it shows; saveDraft writes them to the products and
// never stores them in the landing.
export const offerProductTexts = v.record(v.id('products'), productText);
export const paymentLocale = v.union(...PAYMENT_LOCALES.map(code => v.literal(code)));
// Support-reply texts were editable in one published version (commit 7f53990). A landing saved
// then may still hold them; accepting them keeps that document valid. Saves drop them
// (landings.ts only keeps POST_LABEL_FIELDS) and the reply email no longer reads them.
const RETIRED_POST_LABELS = { supportReplySubject: 1, supportReplyQuote: 1, supportReplyTitle: 1, supportReplyNote: 1, supportReplyButton: 1 };
export const purchaseFields = {
  postLabels: optionalTexts({ ...POST_LABEL_FIELDS, ...RETIRED_POST_LABELS }), postOptions: optionalFlags(POST_OPTION_FIELDS),
  backPopup: optionalTexts(BACK_POPUP_FIELDS), popupOptions: optionalFlags(POPUP_OPTION_FIELDS),
  checkout: v.optional(v.object({
    ...Object.fromEntries(Object.keys(CHECKOUT_FIELDS).map(key => [key, v.optional(v.string())])),
    ...Object.fromEntries(Object.keys({ ...CHECKOUT_FLAGS, ...CHECKOUT_BOOST_FLAGS }).map(key => [key, v.optional(v.boolean())])),
    ...Object.fromEntries(Object.keys(CHECKOUT_BOOST_NUMBERS).map(key => [key, v.optional(v.number())])),
    ...Object.fromEntries(Object.keys(CHECKOUT_BOOST_COLORS).map(key => [key, v.optional(v.string())])),
    paymentLocale: v.optional(paymentLocale),
  })),
  postPurchase: v.optional(v.object({
    eyebrow: v.string(), title: v.string(), subtitle: v.string(), description: v.string(),
    ctaText: v.string(), declineText: v.string(), downsellTitle: v.string(), downsellText: v.string(), downsellCtaText: v.string(),
    // Last discount step of the post-purchase modal. Older documents do not have them.
    finalTitle: v.optional(v.string()), finalText: v.optional(v.string()), finalCtaText: v.optional(v.string()),
  })),
  postPurchaseBenefits: v.optional(v.object({ ...sectionFields, title: v.string(), items: v.array(feature) })),
  // The checkout's own color. Empty: it follows the published landing, or the quiz without one.
  purchaseStyle: v.optional(v.object({ accentColor: v.optional(v.string()) })),
  postPurchaseVideo: v.optional(v.object({
    enabled: v.boolean(), title: v.string(), url: v.string(),
    format: v.optional(v.union(v.literal('auto'), v.literal('reel'), v.literal('landscape'))),
  })),
};

export const landingContent = v.object({
  ...purchaseFields,
  offerProducts: v.optional(offerProductTexts),
  landingExit: optionalTexts(LANDING_EXIT_FIELDS),
  labels: v.optional(v.object(Object.fromEntries(Object.keys(LANDING_LABEL_DEFAULTS).map(key => [key, v.optional(v.string())])))),
  hero: v.object({ ctaColor: v.optional(v.string()), chips: v.optional(v.array(v.object({ value: v.string(), label: v.string() }))), title: v.string(), titleAccent: v.optional(v.string()), subtitle: v.string(), imageUrl: v.string(), ctaText: v.string(), eyebrow: v.optional(v.string()), secondaryImageUrl: v.optional(v.string()), note: v.optional(v.string()), headerCtaText: v.optional(v.string()), ratingText: v.optional(v.string()), trustText: v.optional(v.string()), noteTitle: v.optional(v.string()), footnote: v.optional(v.string()) }),
  introduction: v.optional(v.object({ ...storyFields, text: v.string(), badge: v.optional(v.string()) })),
  transformation: v.optional(v.object({ ...storyFields, ...storyImage })),
  about: v.optional(v.object({ ...storyFields, ...storyImage, text: v.string(), signature: v.optional(v.string()) })),
  showcase: v.optional(v.object({ ...storyFields, ...storyImage, videoUrl: v.optional(v.string()) })),
  comparison: v.optional(v.object({ ...storyFields, badge: v.optional(v.string()), items: v.array(v.object({ title: v.string(), description: v.string(), highlighted: v.boolean() })) })),
  combo: v.optional(v.object({ ...storyFields, upsellText: v.string(), allText: v.string() })),
  highlights: v.optional(v.object({ ...headingFields, items: v.array(v.object({ title: v.string(), description: v.string(), icon: v.string(), fact: v.optional(v.string()) })) })),
  offerTimer: v.optional(v.object({ ...headingFields, ...actionFields, badge: v.optional(v.string()), priceNote: v.optional(v.string()), text: v.optional(v.string()) })),
  bonusCards: v.optional(v.object({ ...headingFields, ...actionFields })),
  valueStack: v.optional(v.object({ ...headingFields, ...actionFields, items: v.array(v.object({ title: v.string(), description: v.string() })) })),
  riskFree: v.optional(v.object({ enabled: v.optional(v.boolean()), title: v.string(), text: v.string(), imageUrl: v.optional(v.string()), imageAlt: v.optional(v.string()) })),
  benefits: v.object({ ...sectionFields, ...storyImage, videoUrl: v.optional(v.string()), title: v.string(), items: v.array(v.union(v.string(), feature)) }),
  painPoints: v.optional(v.object({ closingText: v.optional(v.string()), ...sectionFields, title: v.string(), items: v.array(v.union(v.string(), feature)) })),
  socialProof: v.optional(v.object({ eyebrow: v.optional(v.string()), rating: v.optional(v.number()), customers: v.optional(v.number()), satisfaction: v.optional(v.number()), ...sectionFields, title: v.string(), items: v.array(v.object({ name: v.string(), quote: v.string(), imageUrl: v.optional(v.string()), photoUrl: v.optional(v.string()), verified: v.optional(v.boolean()), format: v.optional(v.union(v.literal('quote'), v.literal('chat'))), openingMessage: v.optional(v.string()), closingMessage: v.optional(v.string()), isExample: v.optional(v.boolean()) })) })),
  bonuses: v.object({ ...sectionFields, title: v.string(), chips: v.optional(v.array(v.string())) }),
  faq: v.object({ ...sectionFields, title: v.string(), items: v.array(v.object({ question: v.string(), answer: v.string() })) }),
  guarantee: v.object({ ...sectionFields, title: v.string(), text: v.string(), days: v.optional(v.number()) }),
  style: v.object({ accentColor: v.string(), buttonColor: v.optional(v.string()) }),
  promotion: v.optional(v.object({ barColor: v.optional(v.string()), title: v.optional(v.string()), timerLabel: v.optional(v.string()), spotsText: v.optional(v.string()), enabled: v.boolean(), message: v.string(), timerMode: v.optional(v.union(v.literal('session'), v.literal('date'))), remainingSpots: v.optional(v.number()), endsAt: v.optional(v.number()) })),
  steps: v.optional(v.object({ ...sectionFields, title: v.string(), items: v.array(feature) })),
  summary: v.optional(v.object({ ...sectionFields, title: v.string() })),
  closing: v.optional(v.object({ enabled: v.boolean(), title: v.string(), ctaText: v.string(), stickyEnabled: v.boolean(), text: v.optional(v.string()), note: v.optional(v.string()) })),
  footer: v.optional(v.object({ brandName: v.string(), termsUrl: v.string(), privacyUrl: v.string() })),
  // Sales counts come from paid orders; labels are editable presentation text.
  activity: v.optional(v.object({ viewersText: v.optional(v.string()), salesText: v.optional(v.string()), purchaseText: v.optional(v.string()), purchaseLocationText: v.optional(v.string()), viewers: v.optional(v.boolean()), notifications: v.boolean(), salesCount: v.boolean(), noticeRegion: v.optional(v.union(...NOTICE_REGION_CODES.map(code => v.literal(code)))) })),
});

export const storeOffer = v.object({
  mainProductId: v.id('products'),
  // Prices are integers in the currency's minor unit (cents for USD).
  price: v.number(),
  compareAtPrice: v.optional(v.number()),
  bonuses: v.array(v.object({ productId: v.id('products'), referenceValue: v.optional(v.number()) })),
  upsells: v.array(v.object({ productId: v.id('products'), price: v.number(), displayOrder: v.number() })),
});

export const storePostPurchase = v.object({
  enabled: v.boolean(),
  productId: v.optional(v.id('products')),
  price: v.number(),
  // Discount offered when the buyer declines this offer. Absent or 0: no downsell.
  downsellPercent: v.optional(v.number()),
});

// The main product with its bonuses and without extras, at a discount, offered when the
// visitor tries to go back. Texts are the popup and the offer page.
export const storeDownsell = v.object({
  enabled: v.boolean(),
  percent: v.number(),
  modalTitle: v.string(),
  modalSubtitle: v.string(),
  acceptText: v.string(),
  declineText: v.string(),
  pageTitle: v.string(),
  pageSubtitle: v.string(),
  // Optional VSL on the offer page. Empty or absent: no video.
  videoUrl: v.optional(v.string()),
});

// Presentation of the public checkout. Reference prices are informative and never charged.
export const storeCheckout = v.object({
  notifications: v.boolean(),
  // Live count of visitors on the checkout page, from their own heartbeats.
  liveVisitors: v.optional(v.boolean()),
  upsellTitle: v.string(),
  upsellReferences: v.array(v.object({ productId: v.id('products'), value: v.number() })),
});

// failed: a delayed payment method (ACH, SEPA…) was declined after checkout.
// needs_review: Stripe charged an amount or currency that differs from the order.
export const paymentStatus = v.union(
  v.literal('pending'), v.literal('paid'), v.literal('expired'), v.literal('refunded'),
  v.literal('failed'), v.literal('needs_review'),
);

export const recoveryCopy = v.object({ subject: v.string(), title: v.string(), intro: v.string(), focusTitle: v.string(), focus: v.array(v.string()), ps: v.string() });

export const emailStatus = v.union(v.literal('pending'), v.literal('sent'), v.literal('failed'), v.literal('skipped'));

export const itemRole = v.union(
  v.literal('main'), v.literal('bonus'), v.literal('upsell'), v.literal('post_purchase'),
);

export default defineSchema({
  // One Stripe account for this installation, never a key or raw account response.
  stripeCurrencies: defineTable({ country: v.string(), codes: v.array(v.string()), checkedAt: v.number() }),
  // Minimal view history. _creationTime is the server timestamp; no UA.
  // `attribution` is the campaign of the ad link, when the visit came from one.
  // `ip` is the visitor's address as Convex saw it, kept to look up city/region later.
  // `ipHash` stays the store-scoped identity used for unique counts and rate limits.
  pageViews: defineTable({
    deviceType,
    storeId: v.id('stores'),
    page: v.union(v.literal('landing'), v.literal('checkout')),
    origin: v.optional(saleOrigin),
    day: v.string(),
    ipHash: v.optional(v.string()),
    ip: v.optional(v.string()),
    eventId: v.string(),
    attribution: v.optional(attribution),
  }).index('by_store', ['storeId']).index('by_store_day', ['storeId', 'day'])
    .index('by_store_event', ['storeId', 'eventId'])
    .index('by_store_ip', ['storeId', 'ipHash']),

  // Shared catalogue: the same resource can be a main product, a bonus or an upsell.
  products: defineTable({
    // Optional for existing records; product mutations always persist this value.
    // 'app': a web app hosted elsewhere; its only deliverable is the link to it, and the app
    // checks access itself through POST /api/orders/paid-exists.
    type: v.optional(v.union(v.literal('e-book'), v.literal('artifact'), v.literal('app'))),
    artifactSlug: v.optional(v.string()),
    artifactTitles: v.optional(artifactTitles),
    texts: v.optional(productTexts),
    shortDescription: v.optional(v.string()),
    featured: v.optional(v.boolean()),
    // Language code from shared/languages.js; absent when not specified.
    language: v.optional(v.string()),
    // Regular price per currency. `referencePrice` is the first one, kept for older clients.
    referencePrices: v.optional(v.array(v.object({ currency: v.string(), value: v.number() }))),
    referencePrice: v.optional(v.union(v.null(), v.object({ currency: v.string(), value: v.number() }))),
    name: v.string(),
    description: v.string(),
    coverUrl: v.string(),
    status: v.union(v.literal('active'), v.literal('archived')),
    deliverables: v.array(deliverable),
  }).index('by_artifact_slug', ['artifactSlug']),

  // Meta Ads totals since the store started, typed by an admin from Ads Manager. One row for the
  // whole store (campaign '') and one per campaign, keyed like groupSources(rows, 'campaign').
  // Only "Todo el historial" uses them. Spend is in the minor unit of its currency.
  adTotals: defineTable({
    storeId: v.id('stores'),
    campaign: v.string(),
    spend: v.optional(v.object({ amount: v.number(), currency: v.string() })),
    impressions: v.optional(v.number()),
    clicks: v.optional(v.number()),
    // Legacy: typed by hand in the first version. Not read; a save drops it.
    landingPageViews: v.optional(v.number()),
    updatedAt: v.number(),
  }).index('by_store_campaign', ['storeId', 'campaign']),

  // A store is one campaign selling one main resource; the commercial offer lives here.
  stores: defineTable({
    // Legacy: first version of the store-wide spend. ad_totals reads it until a save replaces it.
    lifetimeAdSpend: v.optional(v.object({ amount: v.number(), currency: v.string(), updatedAt: v.number() })),
    language: v.optional(storeLanguage),
    // Language of the saved drafts when it is not the store's yet: a translation waiting to be
    // published. Publishing moves the store to it, so what is live is never in two languages.
    draftLanguage: v.optional(storeLanguage),
    name: v.string(),
    status: v.union(v.literal('draft'), v.literal('active')),
    currency: v.string(),
    // Original units of untagged prices in old quiz drafts and immutable publications.
    legacyQuizCurrency: v.optional(v.string()),
    offer: storeOffer,
    postPurchase: storePostPurchase,
    downsell: v.optional(storeDownsell),
    // `metaPixelIds` is the list in use. `metaPixelId` is all that stores saved before the list have; newer saves mirror the first pixel there.
    tracking: v.object({ metaPixelId: v.optional(v.string()), metaPixelIds: v.optional(v.array(v.string())) }),
    checkout: v.optional(storeCheckout),
    subdomain: v.optional(v.string()),
    purchaseDraft: v.optional(landingContent),
    purchasePublished: v.optional(landingContent),
    // Keeps /checkout open while neither the landing nor the quiz is published.
    directCheckout: v.optional(v.boolean()),
  }).index('by_subdomain', ['subdomain']),

  landings: defineTable({
    storeId: v.id('stores'),
    subdomain: v.string(),
    template: v.string(),
    draft: landingContent,
    published: v.optional(landingContent),
    publishedAt: v.optional(v.number()),
    quizDraft: v.optional(v.any()),
    publicationId: v.optional(v.id('quizPublications')),
    // Custom landing (template 'custom'): the pasted HTML lives in customLandingHtml, so reading a
    // store's rows never loads it. One document serves both while the draft is what is live.
    customDraftId: v.optional(v.id('customLandingHtml')),
    customPublicationId: v.optional(v.id('customLandingHtml')),
  }).index('by_store', ['storeId']).index('by_subdomain', ['subdomain']),

  // Items are a copy of what was sold; never rebuild a purchase from the current store.
  orders: defineTable({
    deviceType,
    storeLanguage: v.optional(storeLanguage),
    storeId: v.id('stores'),
    landingId: v.id('landings'),
    parentOrderId: v.optional(v.id('orders')),
    attemptId: v.string(),
    origin: v.optional(saleOrigin),
    quizSessionId: v.optional(v.id('quizSessions')),
    // Campaign that brought the buyer, copied when the order is created. A post-purchase
    // order repeats its parent's.
    attribution: v.optional(attribution),
    // Sold at the store's downsell discount; the items hold the price actually charged.
    downsell: v.optional(v.boolean()),
    // Post-purchase only: the last, fixed extra discount offered after the downsell. Also has `downsell`.
    finalDownsell: v.optional(v.boolean()),
    buyer: v.optional(v.object({ email: v.string(), name: v.string() })),
    // Normalized `buyer.email` (see lib/buyer_email.ts), always written together with `buyer`.
    buyerEmailKey: v.optional(v.string()),
    // Address of the browser that opened the checkout, kept to look up city/region later.
    // A post-purchase order repeats its parent's.
    ip: v.optional(v.string()),
    // When this failed checkout started the person's automatic recovery emails (recovery.ts).
    recoveryStartedAt: v.optional(v.number()),
    status: paymentStatus,
    currency: v.string(),
    total: v.number(),
    items: v.array(v.object({ productId: v.id('products'), name: v.string(), role: itemRole, price: v.number() })),
  }).index('by_attempt', ['attemptId']).index('by_parent', ['parentOrderId']).index('by_store', ['storeId']).index('by_quiz', ['quizSessionId'])
    .index('by_store_status_email', ['storeId', 'status', 'buyerEmailKey']).index('by_store_recovery', ['storeId', 'recoveryStartedAt']),

  // Shown in the panel as "Cobros y entregas". Deliveries are only exposed once paid.
  transactions: defineTable({
    orderId: v.id('orders'),
    status: paymentStatus,
    amount: v.number(),
    currency: v.string(),
    stripeCheckoutSessionId: v.optional(v.string()),
    // When Stripe closes that session (ms). Missing on sessions created before it was set (24 h).
    stripeSessionExpiresAt: v.optional(v.number()),
    stripePaymentIntentId: v.optional(v.string()),
    paidAt: v.optional(v.number()),
    // What Stripe actually charged when it did not match the order (status needs_review).
    charged: v.optional(v.object({ amount: v.number(), currency: v.string() })),
    // Why the charge is held: wrong amount, a second purchase of the same post-purchase
    // offer, or a payment reported for an order that had already expired or failed.
    reviewReason: v.optional(v.union(v.literal('amount'), v.literal('duplicate'), v.literal('late'))),
    // Bumped when a retry needs a new Stripe idempotency key (Stripe caches failures too).
    sessionAttempt: v.optional(v.number()),
    paymentLocale: v.optional(paymentLocale),
    // Delivery email to the buyer, or the review alert to the admins, sent through Resend.
    email: v.optional(v.object({ status: emailStatus, attempts: v.number(), updatedAt: v.number(), error: v.optional(v.string()) })),
    deliveries: v.array(v.object({ productName: v.string(), title: v.string(), url: v.string() })),
  }).index('by_order', ['orderId'])
    .index('by_status_paid_at', ['status', 'paidAt'])
    .index('by_session', ['stripeCheckoutSessionId'])
    .index('by_payment_intent', ['stripePaymentIntentId']),

  // One row per storefront session. Rows from older clients represent checkout visits.
  checkoutPresence: defineTable({ storeId: v.id('stores'), sessionId: v.string(), seenAt: v.number(), page: v.optional(presencePage) })
    .index('by_store_session', ['storeId', 'sessionId'])
    .index('by_store_seen', ['storeId', 'seenAt'])
    .index('by_seen', ['seenAt']),

  // `language`: the one the store's drafts were in when this HTML was saved.
  customLandingHtml: defineTable({ storeId: v.id('stores'), landingId: v.id('landings'), html: v.string(), language: v.optional(storeLanguage) }).index('by_store', ['storeId']),
  quizPublications: defineTable({ storeId: v.id('stores'), landingId: v.id('landings'), content: v.any() }).index('by_store', ['storeId']),
  quizSessions: defineTable({
    storeId: v.id('stores'), landingId: v.id('landings'), publicationId: v.id('quizPublications'),
    ipHash:v.optional(v.string()), ip:v.optional(v.string()), attribution: v.optional(attribution), tokenHash: v.string(), revision: v.number(), lastCommand: v.string(), currentStep: v.union(v.string(), v.null()),
    stepEvents: v.optional(v.array(v.object({stepId:v.string(),at:v.number()}))), firstCompletedAt:v.optional(v.number()), contactCapturedAt:v.optional(v.number()),
    history: v.array(v.string()), answers: v.any(), calculations: v.any(), resultId: v.optional(v.string()),
    resultViewedAt: v.optional(v.union(v.number(), v.null())),
    contact: v.optional(v.any()), consent: v.optional(v.any()), completedAt: v.optional(v.number()), checkoutAt: v.optional(v.number()), updatedAt: v.number(),
  }).index('by_token', ['tokenHash']).index('by_store', ['storeId']).index('by_store_ip',['storeId','ipHash']),
  // Public support form (/soporte, linked from the purchase email). The email is what the
  // buyer typed, not verified: it is a way to find their order and reply, never a login.
  contactRequests: defineTable({
    storeId: v.id('stores'),
    email: v.string(),
    message: v.string(),
    status: v.union(v.literal('open'), v.literal('closed')),
    closedAt: v.optional(v.number()),
    // A paid order of this store bought with the same email, when there is one.
    orderId: v.optional(v.id('orders')),
    ipHash: v.optional(v.string()),
  }).index('by_store', ['storeId'])
    .index('by_store_status', ['storeId', 'status'])
    .index('by_store_email', ['storeId', 'email'])
    .index('by_store_ip', ['storeId', 'ipHash']),
  // The support chat after its first message (contactRequests.message): answers an admin writes
  // in the panel, also emailed to the buyer, and the buyer's own follow-ups from /soporte.
  contactReplies: defineTable({
    requestId: v.id('contactRequests'),
    storeId: v.id('stores'),
    message: v.string(),
    // Absent on the store's answers (every row written before the chat existed is one).
    from: v.optional(v.literal('buyer')),
    // The admin who answered, shown in the inbox. Never sent to the buyer. Absent on buyer rows.
    authorEmail: v.optional(v.string()),
    // The request is marked as resolved once this email is accepted by the provider.
    closeOnSent: v.optional(v.boolean()),
    // Delivery of a store answer by email. Absent on buyer rows. `round` counts the admin's
    // manual retries, so each one gets its own idempotency key on Resend.
    email: v.optional(v.object({ status: emailStatus, attempts: v.number(), updatedAt: v.number(), error: v.optional(v.string()), round: v.optional(v.number()) })),
  }).index('by_request', ['requestId']),
  // Recovery emails sent from "Checkouts fallidos" to someone who typed their email in the
  // checkout and did not buy. `emailKey` is lib/buyer_email.ts's; `orderId` is the failed
  // order the email described. `round` gives each manual resend its own idempotency key.
  recoveryEmails: defineTable({
    storeId: v.id('stores'),
    emailKey: v.string(),
    to: v.string(),
    orderId: v.id('orders'),
    // Admin who sent it by hand, when the panel allowed it; absent on automatic emails.
    authorEmail: v.optional(v.string()),
    // Automatic emails: the order that started them (`orders.recoveryStartedAt`) and whether this
    // is the first or the second. Also saved when it was left out, with the reason in `delivery`.
    sequence: v.optional(v.object({ orderId: v.id('orders'), step: v.union(v.literal(1), v.literal(2)) })),
    delivery: v.object({ status: emailStatus, attempts: v.number(), updatedAt: v.number(), error: v.optional(v.string()) }),
    // Personal texts Claude wrote for this email (lib/recovery_ai.ts), saved before the first
    // attempt so retries send the same email. `fixed`: Claude was not available or its text did
    // not pass validation, and the store's fixed texts went out. Absent on emails sent before.
    copy: v.optional(v.union(v.literal('fixed'), recoveryCopy)),
  }).index('by_store_email', ['storeId', 'emailKey']).index('by_store_delivery', ['storeId', 'delivery.status']),
  webhookEvents: defineTable({
    stripeEventId: v.string(),
    type: v.string(),
    // deferred: a refund that arrived before its payment; it is applied when the payment does.
    status: v.union(v.literal('processed'), v.literal('ignored'), v.literal('rejected'), v.literal('deferred')),
    paymentIntentId: v.optional(v.string()),
  }).index('by_event', ['stripeEventId']).index('by_payment_intent', ['paymentIntentId']),
});
