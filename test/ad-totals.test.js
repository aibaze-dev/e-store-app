import { expect, it } from 'vitest';
import { adCount, adDraftFrom, emptyAdDraft, parseAdDraft, sameAsSaved } from '../src/lib/ad-totals.js';

it('reads Meta counts only as whole numbers without separators', () => {
  expect(adCount('12000')).toBe(12000);
  expect(adCount(' 7 ')).toBe(7);
  for (const raw of ['12.000', '-1', '1e3', '', '3,5']) expect(adCount(raw)).toBeNull();
  expect(adCount(String(Number.MAX_SAFE_INTEGER) + '0')).toBeNull();
});

it('turns the form into save values and points at the fields that are not valid', () => {
  const draft = { spend: '253.10', impressions: '12000', clicks: '', landingPageViews: '80' };
  expect(parseAdDraft(draft, 'USD')).toEqual({ invalid: [], values: { spend: { amount: 25310, currency: 'USD' }, impressions: 12000, clicks: null, landingPageViews: 80 } });
  expect(parseAdDraft({ ...draft, spend: '1.999,90', clicks: '1.200' }, 'USD').invalid).toEqual(['spend', 'clicks']);
  expect(parseAdDraft(emptyAdDraft(), 'USD').values).toEqual({ spend: null, impressions: null, clicks: null, landingPageViews: null });
});

it('fills the form from a saved row and tells when nothing changed', () => {
  const row = { campaign: '', spend: { amount: 0, currency: 'USD' }, clicks: 340, updatedAt: 1 };
  const draft = adDraftFrom(row);
  expect(draft).toEqual({ spend: '0', impressions: '', clicks: '340', landingPageViews: '' });
  expect(sameAsSaved(parseAdDraft(draft, 'USD').values, row)).toBe(true);
  expect(sameAsSaved(parseAdDraft({ ...draft, clicks: '341' }, 'USD').values, row)).toBe(false);
  expect(sameAsSaved(parseAdDraft(draft, 'EUR').values, row)).toBe(false);
  expect(sameAsSaved(parseAdDraft(emptyAdDraft(), 'USD').values, null)).toBe(true);
});
