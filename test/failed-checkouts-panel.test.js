import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Only the cell's markup: nothing is sent to a backend.
vi.mock('convex/react', () => ({ useMutation: () => async () => ({}), useQuery: () => undefined }));
const { RecoveryCell } = await import('../src/panel/FailedCheckoutsPage.jsx');

const now = Date.UTC(2026, 11, 6, 12);
const cell = recovery => renderToStaticMarkup(createElement(RecoveryCell, { storeId: 's1', row: { email: 'ana@example.com', recovery }, canSend: true, now }));

describe('recovery cell in «Checkouts fallidos»', () => {
  it('follows the send step by step instead of the button', () => {
    const writing = cell({ status: 'pending', phase: 'writing', withAi: true, sentAt: now });
    expect(writing).toContain('Claude está escribiendo el email…');
    expect(writing).toContain('role="status"');
    expect(writing).toMatch(/aria-current="step"[^]*Redactar/);
    expect(writing).not.toContain('Reenviar email');
    const sending = cell({ status: 'pending', phase: 'sending', withAi: true, sentAt: now });
    expect(sending).toContain('Enviando el email…');
    expect(sending).toContain('Redactar<span class="sr-only"> (listo)</span>');
    // Without Claude there is a single step, so no step list.
    expect(cell({ status: 'pending', phase: 'sending', withAi: false, sentAt: now })).not.toContain('Pasos del envío');
    expect(cell({ status: 'pending', phase: 'retrying', withAi: false, sentAt: now })).toContain('Reintentando el envío…');
  });

  it('says how long ago the last email went out, and how many', () => {
    const sent = cell({ status: 'sent', sentAt: now - 3 * 86_400_000, lastSentAt: now - 3 * 86_400_000, sentCount: 2, personalized: true });
    expect(sent).toContain('Email enviado');
    expect(sent).toContain('Último envío <time');
    expect(sent).toContain('hace 3 días');
    expect(sent).toContain('Escrito con IA · 2 emails enviados');
    expect(sent).toContain('Reenviar email');
    expect(cell(null)).toContain('Enviar email');
  });
});
