import { afterEach, describe, expect, it, vi } from 'vitest';
import { tokenHash } from '../convex/quizzes';
import { ensureQuizToken, quizTokenKey, readQuizToken } from '../src/storefront/quiz-session.js';

afterEach(() => vi.unstubAllGlobals());

function storage(initial = {}) {
  const items = new Map(Object.entries(initial));
  return { getItem: key => items.get(key) ?? null, setItem: (key, value) => { items.set(key, String(value)); } };
}

describe('quiz session token in the browser', () => {
  it('keeps the token when the storage accepts the write and returns nothing', async () => {
    vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => {} });
    const token = ensureQuizToken('forgetful');
    await expect(tokenHash(token)).resolves.toEqual(expect.any(String));
    expect(readQuizToken('forgetful')).toBe(token);
    expect(ensureQuizToken('forgetful')).toBe(token);
  });
  it('works when the storage is blocked', () => {
    const blocked = () => { throw new Error('blocked'); };
    vi.stubGlobal('sessionStorage', { getItem: blocked, setItem: blocked });
    const token = ensureQuizToken('blocked');
    expect(readQuizToken('blocked')).toBe(token);
  });
  it('resumes the token saved in the tab and saves a new one', () => {
    const saved = 'a'.repeat(72);
    const tab = storage({ [quizTokenKey('resumed')]: saved });
    vi.stubGlobal('sessionStorage', tab);
    expect(readQuizToken('resumed')).toBe(saved);
    expect(ensureQuizToken('resumed')).toBe(saved);
    expect(readQuizToken('fresh')).toBeNull();
    const token = ensureQuizToken('fresh');
    expect(tab.getItem(quizTokenKey('fresh'))).toBe(token);
  });
});
