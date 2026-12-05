import { afterEach, expect, it, vi } from 'vitest';
import { backend } from './helpers';

const token = 'test-upload-token';
const path = '/api/landings/assets';
afterEach(() => vi.unstubAllEnvs());

it.each(['image/webp', 'video/mp4'])('stores the binary file and returns its public URL for %s', async type => {
  vi.stubEnv('UPLOAD_TOKEN', token);
  const t = backend();
  const bytes = new Uint8Array([0, 128, 255]);
  const response = await t.fetch(path, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': type }, body: bytes,
  });
  expect(response.status).toBe(200);
  const { storageId, url } = await response.json();
  expect(url).toMatch(/^https?:\/\//);
  await t.run(async ctx => {
    expect(await ctx.storage.getUrl(storageId)).toBe(url);
    const stored = await ctx.storage.get(storageId);
    expect(stored.type).toBe(type);
    expect(new Uint8Array(await stored.arrayBuffer())).toEqual(bytes);
  });
});

it.each([
  [undefined, `Bearer ${token}`],
  [token, ''],
  [token, 'Bearer wrong-token'],
  [token, token],
])('requires a matching bearer token before storing files', async (expected, authorization) => {
  vi.stubEnv('UPLOAD_TOKEN', expected);
  const t = backend();
  const response = await t.fetch(path, { method: 'POST', headers: { authorization }, body: 'file' });
  expect(response.status).toBe(401);
  expect(await t.run(ctx => ctx.db.system.query('_storage').collect())).toHaveLength(0);
});

it('rejects an empty upload', async () => {
  vi.stubEnv('UPLOAD_TOKEN', token);
  const response = await backend().fetch(path, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  expect(response.status).toBe(400);
});
