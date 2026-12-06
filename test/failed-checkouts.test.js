import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { backend, signedIn, content, product, mockResend, claudeReply } from './helpers';
import { quizProfile } from '../convex/lib/recovery_profile';
import { checkRecoveryCopy } from '../convex/lib/recovery_ai';

const ADMIN = 'failed-owner@example.com';
beforeEach(() => { vi.stubEnv('ADMIN_EMAILS', ADMIN); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });

async function store(admin, subdomain) {
  const productId = await admin.mutation(api.products.create, product('Libro principal', subdomain));
  const storeId = await admin.mutation(api.stores.create, { language: 'en', name: subdomain, status: 'active', currency: 'USD', offer: { mainProductId: productId, price: 1000, bonuses: [], upsells: [] }, postPurchase: { enabled: false, price: 0 }, tracking: { metaPixelIds: [] } });
  await admin.mutation(api.landings.saveDraft, { storeId, subdomain, template: 'classic', draft: content });
  await admin.mutation(api.landings.publish, { storeId });
  return { storeId, productId };
}

// An order of `storeId` with the given status and buyer, as the checkout and webhook leave it.
const order = (t, { storeId, productId }, status, buyer, extra = {}) => t.run(async ctx => {
  const landing = await ctx.db.query('landings').withIndex('by_store', q => q.eq('storeId', storeId)).first();
  return ctx.db.insert('orders', {
    storeId, landingId: landing._id, attemptId: crypto.randomUUID(), status, currency: 'USD', total: 1000,
    items: [{ productId, name: 'Libro principal', role: 'main', price: 1000 }],
    ...(buyer ? { buyer, buyerEmailKey: buyer.email.trim().toLowerCase() } : {}), ...extra,
  });
});

describe('failed checkouts', () => {
  it('lists one row per email with a failed checkout and no purchase in the same store', async () => {
    const t = backend();
    const admin = await signedIn(t, ADMIN);
    const mine = await store(admin, 'fallidos');
    const other = await store(admin, 'otra');
    await order(t, mine, 'expired', { email: 'ana@example.com', name: 'Ana' });
    await order(t, mine, 'failed', { email: ' ANA@example.com', name: '' });
    await order(t, mine, 'expired', { email: 'luis@example.com', name: 'Luis' });
    await order(t, mine, 'paid', { email: 'luis@example.com', name: 'Luis' });
    await order(t, mine, 'expired', { email: 'eva@example.com', name: 'Eva' });
    await order(t, other, 'paid', { email: 'eva@example.com', name: 'Eva' });
    await order(t, mine, 'expired', null);
    await order(t, mine, 'pending', { email: 'pendiente@example.com', name: '' });
    const parentId = await order(t, mine, 'paid', { email: 'post@example.com', name: '' });
    await order(t, mine, 'expired', { email: 'post2@example.com', name: '' }, { parentOrderId: parentId });

    const rows = await admin.query(api.recovery.failedCheckouts, { storeId: mine.storeId });
    expect(rows.map(row => row.email).sort()).toEqual([' ANA@example.com', 'eva@example.com']);
    const ana = rows.find(row => row.email.includes('ANA'));
    expect(ana).toMatchObject({ attempts: 2, name: 'Ana', status: 'failed', recovery: null });
  });

  it('counts the people not emailed yet in every store for the global notifications', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test_only'); vi.stubEnv('EMAIL_FROM', 'Tienda <ventas@example.com>'); vi.stubEnv('SITE_URL', 'https://shop.example.com');
    const t = backend();
    const admin = await signedIn(t, ADMIN);
    const mine = await store(admin, 'avisos');
    const other = await store(admin, 'avisos2');
    const empty = await store(admin, 'avisos3');
    await order(t, mine, 'expired', { email: 'ana@example.com', name: 'Ana' });
    await order(t, mine, 'failed', { email: 'ANA@example.com', name: '' });
    await order(t, mine, 'expired', { email: 'luis@example.com', name: 'Luis' });
    await order(t, mine, 'expired', { email: 'eva@example.com', name: 'Eva' });
    await order(t, mine, 'paid', { email: 'eva@example.com', name: 'Eva' });
    await order(t, other, 'failed', { email: 'sol@example.com', name: 'Sol' });
    await order(t, empty, 'paid', { email: 'sol@example.com', name: 'Sol' });

    const counts = async () => Object.fromEntries((await admin.query(api.recovery.unsentByStore, {})).stores.map(row => [row.name, row.unsent]));
    expect(await counts()).toEqual({ avisos: 2, avisos2: 1 });
    expect((await admin.query(api.recovery.unsentByStore, {})).limit).toBe(100);

    vi.useFakeTimers();
    mockResend();
    await admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'luis@example.com' });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await counts()).toEqual({ avisos: 1, avisos2: 1 });
    await order(t, other, 'paid', { email: 'sol@example.com', name: 'Sol' });
    expect(await counts()).toEqual({ avisos: 1 });
  });

  it('is admin-only', async () => {
    const t = backend();
    const admin = await signedIn(t, ADMIN);
    const mine = await store(admin, 'privada');
    const stranger = await signedIn(t, 'stranger@example.com');
    await expect(stranger.query(api.recovery.failedCheckouts, { storeId: mine.storeId })).rejects.toThrow();
    await expect(stranger.query(api.recovery.unsentByStore, {})).rejects.toThrow();
    await expect(stranger.mutation(api.recovery.send, { storeId: mine.storeId, email: 'ana@example.com' })).rejects.toThrow();
  });

  it('emails a recovery link to the checkout in the store language', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test_only'); vi.stubEnv('EMAIL_FROM', 'Tienda <ventas@example.com>'); vi.stubEnv('SITE_URL', 'https://shop.example.com');
    const t = backend();
    const admin = await signedIn(t, ADMIN);
    const mine = await store(admin, 'recupero');
    await t.run(ctx => ctx.db.patch(mine.storeId, { language: 'pt' }));
    await order(t, mine, 'expired', { email: 'ana@example.com', name: 'Ana' });
    vi.useFakeTimers();
    const resend = mockResend();
    await admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'ana@example.com' });
    // Without Claude there is no writing step: the panel goes straight to sending.
    expect((await admin.query(api.recovery.failedCheckouts, { storeId: mine.storeId }))[0].recovery).toMatchObject({ status: 'pending', phase: 'sending', withAi: false });
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    expect(resend.emails).toHaveLength(1);
    const { body } = resend.emails[0];
    expect(body.to).toEqual(['ana@example.com']);
    expect(body.subject).toContain('Sua compra');
    expect(body.html).toContain('<html lang="pt">');
    expect(body.html).toContain('https://shop.example.com/l/recupero/checkout?utm_source=email&amp;utm_medium=recovery');
    expect(body.html).toContain('Libro principal');
    expect(body.text).toContain('Olá Ana,');
    const [row] = await admin.query(api.recovery.failedCheckouts, { storeId: mine.storeId });
    expect(row.recovery).toMatchObject({ status: 'sent' });
  });

  it('refuses people who already bought and skips the email if they bought meanwhile', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test_only'); vi.stubEnv('EMAIL_FROM', 'Tienda <ventas@example.com>'); vi.stubEnv('SITE_URL', 'https://shop.example.com');
    const t = backend();
    const admin = await signedIn(t, ADMIN);
    const mine = await store(admin, 'compro');
    await order(t, mine, 'expired', { email: 'luis@example.com', name: 'Luis' });
    await order(t, mine, 'paid', { email: 'luis@example.com', name: 'Luis' });
    await expect(admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'luis@example.com' })).rejects.toThrow('ya compró');
    await expect(admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'nadie@example.com' })).rejects.toThrow('checkout fallido');

    await order(t, mine, 'expired', { email: 'eva@example.com', name: 'Eva' });
    vi.useFakeTimers();
    const resend = mockResend();
    const recoveryId = await admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'eva@example.com' });
    await expect(admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'eva@example.com' })).rejects.toThrow('todavía se está enviando');
    await order(t, mine, 'paid', { email: 'eva@example.com', name: 'Eva' });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(resend.emails).toHaveLength(0);
    expect((await t.run(ctx => ctx.db.get(recoveryId))).delivery).toMatchObject({ status: 'skipped', error: 'status_changed' });
  });

  describe('personal texts written by Claude', () => {
    const copy = { subject: 'Ana, tu plan te espera', title: 'Te falta un paso', intro: 'Hola Ana,\nNos contaste que querés bajar de 80 a 70 kg y tener más energía.', focusTitle: 'Lo que querés lograr', focus: ['Bajar de peso', 'Más energía'], ps: 'P.D.: volvé cuando quieras.' };
    function mockClaude(reply = () => claudeReply(JSON.stringify(copy))) {
      const realFetch = globalThis.fetch;
      const requests = [];
      vi.stubGlobal('fetch', async (url, init) => {
        if (!String(url).startsWith('https://api.anthropic.com/')) return realFetch(url, init);
        requests.push(JSON.parse(init.body));
        return reply();
      });
      return requests;
    }
    // A failed order that came from a finished quiz, with the publication the person saw.
    async function quizOrder(t, mine, buyer) {
      const quiz = {
        steps: [
          { id: 'goal', type: 'single', title: '¿Cuál es tu <b>objetivo</b>?', options: [{ id: 'o1', label: 'Bajar de peso' }, { id: 'o2', label: 'Ganar fuerza' }] },
          { id: 'tip', type: 'info', title: 'Dato útil' },
          { id: 'weight', type: 'number', title: '¿Cuánto pesás?', suffix: 'kg' },
          { id: 'contact', type: 'contact', title: 'Tus datos' },
        ],
        calculations: [], results: [{ id: 'general', default: true, title: 'Tu plan está listo' }],
      };
      return t.run(async ctx => {
        const landing = await ctx.db.query('landings').withIndex('by_store', q => q.eq('storeId', mine.storeId)).first();
        const publicationId = await ctx.db.insert('quizPublications', { storeId: mine.storeId, landingId: landing._id, content: quiz });
        const sessionId = await ctx.db.insert('quizSessions', {
          storeId: mine.storeId, landingId: landing._id, publicationId, tokenHash: 'hash', revision: 4, lastCommand: 'c', currentStep: null,
          history: ['goal', 'tip', 'weight', 'contact'], answers: { goal: 'o1', weight: 80, contact: { name: buyer.name, email: buyer.email, consent: true } },
          calculations: {}, resultId: 'general', completedAt: Date.now(), updatedAt: Date.now(),
        });
        return ctx.db.insert('orders', {
          storeId: mine.storeId, landingId: landing._id, attemptId: crypto.randomUUID(), status: 'expired', currency: 'USD', total: 1000, origin: 'quiz', quizSessionId: sessionId,
          items: [{ productId: mine.productId, name: 'Libro principal', role: 'main', price: 1000 }], buyer, buyerEmailKey: buyer.email,
        });
      });
    }
    beforeEach(() => {
      vi.stubEnv('RESEND_API_KEY', 're_test_only'); vi.stubEnv('EMAIL_FROM', 'Tienda <ventas@example.com>'); vi.stubEnv('SITE_URL', 'https://shop.example.com');
      vi.stubEnv('ANTHROPIC_API_KEY', 'sk-ant-test-only');
    });

    it('writes the email from the quiz answers, without the buyer email, and keeps the fixed layout', async () => {
      const t = backend();
      const admin = await signedIn(t, ADMIN);
      const mine = await store(admin, 'quizrecupero');
      await t.run(ctx => ctx.db.patch(mine.storeId, { language: 'es' }));
      await quizOrder(t, mine, { email: 'ana@example.com', name: 'Ana' });
      vi.useFakeTimers();
      const requests = mockClaude();
      const resend = mockResend();
      await admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'ana@example.com' });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      expect(requests).toHaveLength(1);
      const sent = JSON.parse(requests[0].messages[0].content);
      expect(sent.profile).toEqual({ kind: 'quiz', result: 'Tu plan está listo', answers: [{ question: '¿Cuál es tu objetivo?', answer: 'Bajar de peso' }, { question: '¿Cuánto pesás?', answer: '80 kg' }] });
      expect(sent).toMatchObject({ name: 'Ana', status: 'expired', language: 'es', product: { name: 'Libro principal' } });
      expect(JSON.stringify(requests[0])).not.toContain('ana@example.com');
      expect(requests[0].system).toContain('Español');

      const { body } = resend.emails[0];
      expect(body.subject).toBe(copy.subject);
      expect(body.html).toContain('Te falta un paso');
      expect(body.html).toContain('Nos contaste que querés bajar de 80 a 70 kg');
      expect(body.html).toMatch(/font-weight:800[^>]*>Hola Ana,<\/p>/);
      expect(body.text).toContain('Hola Ana,\n\nNos contaste');
      expect(body.html).toContain('Más energía');
      expect(body.html).toContain('P.D.: volvé cuando quieras.');
      expect(body.html).toContain('https://shop.example.com/l/quizrecupero/checkout?utm_source=email&amp;utm_medium=recovery');
      expect(body.text).toContain('LO QUE QUERÉS LOGRAR');
      const [row] = await admin.query(api.recovery.failedCheckouts, { storeId: mine.storeId });
      expect(row.recovery).toMatchObject({ status: 'sent', personalized: true, sentCount: 1 });
      expect(row.recovery.lastSentAt).toEqual(expect.any(Number));
    });

    it('sends the fixed texts when Claude fails or writes something the template must not show', async () => {
      const t = backend();
      const admin = await signedIn(t, ADMIN);
      const mine = await store(admin, 'fijo');
      await order(t, mine, 'expired', { email: 'ana@example.com', name: 'Ana' });
      await order(t, mine, 'failed', { email: 'leo@example.com', name: 'Leo' });
      vi.useFakeTimers();
      const replies = [() => claudeReply(JSON.stringify({ ...copy, intro: 'Mirá https://otra.example y volvé.' })), () => { throw new Error('offline'); }];
      const requests = mockClaude(() => replies.shift()());
      const resend = mockResend();
      await admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'ana@example.com' });
      await t.finishAllScheduledFunctions(vi.runAllTimers);
      await admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'leo@example.com' });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      // The SDK retries a network error itself, so the second email may ask more than once.
      expect([...new Set(requests.map(request => JSON.parse(request.messages[0].content).status))]).toEqual(['expired', 'failed']);
      expect(resend.emails).toHaveLength(2);
      for (const { body } of resend.emails) {
        expect(body.html).not.toContain('otra.example');
        expect(body.text).toContain('Finish my purchase');
      }
      const rows = await admin.query(api.recovery.failedCheckouts, { storeId: mine.storeId });
      expect(rows.map(row => row.recovery.personalized)).toEqual([false, false]);
      const saved = await t.run(ctx => ctx.db.query('recoveryEmails').collect());
      expect(saved.map(row => row.copy)).toEqual(['fixed', 'fixed']);
    });

    it('asks Claude once: a Resend retry sends the same texts', async () => {
      const t = backend();
      const admin = await signedIn(t, ADMIN);
      const mine = await store(admin, 'reintento');
      await order(t, mine, 'expired', { email: 'ana@example.com', name: 'Ana' }, { origin: 'classic' });
      vi.useFakeTimers();
      const requests = mockClaude();
      const resend = mockResend([500, 200]);
      await admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'ana@example.com' });
      // The panel shows Claude writing until the texts are saved.
      expect((await admin.query(api.recovery.failedCheckouts, { storeId: mine.storeId }))[0].recovery).toMatchObject({ status: 'pending', phase: 'writing', withAi: true });
      await t.finishAllScheduledFunctions(vi.runAllTimers);
      expect((await admin.query(api.recovery.failedCheckouts, { storeId: mine.storeId }))[0].recovery).toMatchObject({ status: 'sent', withAi: true, personalized: true });
      expect(requests).toHaveLength(1);
      expect(resend.emails).toHaveLength(2);
      expect(resend.emails.map(email => email.body.subject)).toEqual([copy.subject, copy.subject]);
      // The classic landing sends its pitch instead of answers.
      expect(JSON.parse(requests[0].messages[0].content).profile.kind).toBe('landing');
    });

    it('checks the generated texts and reads quiz answers as text', () => {
      expect(checkRecoveryCopy(copy)).toEqual(copy);
      for (const bad of [{ intro: 'Ahora a 49,90 zł' }, { title: '50% menos' }, { ps: 'Escribinos a hola@tienda.com' }, { subject: '' }, { intro: '<b>Hola</b>' }]) expect(checkRecoveryCopy({ ...copy, ...bad })).toBeNull();
      expect(checkRecoveryCopy({ ...copy, intro: 'No te enojes: bajar de 73 a 63 kg lleva su tiempo.' })).not.toBeNull();
      expect(checkRecoveryCopy({ ...copy, focusTitle: '' })).toMatchObject({ focusTitle: '', focus: [] });
      const content = { steps: [{ id: 'areas', type: 'multiple', title: 'Zonas', options: [{ id: 'a', label: 'Brazos' }, { id: 'b', label: 'Piernas' }] }, { id: 'c', type: 'contact', title: 'Datos' }], calculations: [], results: [{ id: 'r', default: true, title: 'Perfil' }] };
      expect(quizProfile(content, { history: ['areas', 'c'], answers: { areas: ['a', 'b'], c: { email: 'x@example.com' } }, resultId: 'r' })).toEqual({ kind: 'quiz', result: 'Perfil', answers: [{ question: 'Zonas', answer: 'Brazos, Piernas' }] });
    });
  });
});

describe('last send, as the panel shows it', () => {
  it('reads how long ago in Spanish', async () => {
    const { formatRelative } = await import('../src/lib/format.js');
    const now = Date.UTC(2026, 11, 6, 12);
    expect(formatRelative(now - 20_000, now)).toBe('hace un momento');
    expect(formatRelative(now - 5 * 60_000, now)).toBe('hace 5 minutos');
    expect(formatRelative(now - 3 * 86_400_000, now)).toBe('hace 3 días');
  });

  it('counts every email sent to the person and keeps the last delivered one', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test_only'); vi.stubEnv('EMAIL_FROM', 'Tienda <ventas@example.com>'); vi.stubEnv('SITE_URL', 'https://shop.example.com');
    const t = backend();
    const admin = await signedIn(t, ADMIN);
    const mine = await store(admin, 'doble');
    await order(t, mine, 'expired', { email: 'ana@example.com', name: 'Ana' });
    vi.useFakeTimers();
    mockResend([200, 422]);
    await admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'ana@example.com' });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const [first] = await admin.query(api.recovery.failedCheckouts, { storeId: mine.storeId });
    // A resend from «Enviados» that fails permanently keeps the earlier delivery as the last one.
    await admin.mutation(api.recovery.send, { storeId: mine.storeId, email: 'ana@example.com' });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const [row] = await admin.query(api.recovery.failedCheckouts, { storeId: mine.storeId });
    expect(row.recovery).toMatchObject({ status: 'failed', sentCount: 1, lastSentAt: first.recovery.lastSentAt });
  });
});
