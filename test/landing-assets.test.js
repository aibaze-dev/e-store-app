import { afterEach, expect, it, vi } from 'vitest';
import { backend, origin } from './helpers';

const token = 'test-upload-token';
const path = '/api/landings/assets';
afterEach(() => vi.unstubAllEnvs());

it('only gives upload access to a signed-in panel admin and reads the current deployment token', async () => {
  const t = backend();
  vi.stubEnv('ADMIN_EMAILS', 'admin@example.com');
  vi.stubEnv('UPLOAD_TOKEN', token);
  const access = headers => t.fetch('/api/auth/landings/upload-access', { headers });
  const session = async email => {
    const signup = await t.fetch('/api/auth/sign-up/email', {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', 'Better-Auth-Cookie': '' },
      body: JSON.stringify({ email, password: 'Test-Password123!', name: 'Tester' }),
    });
    expect(signup.status).toBe(200);
    const [, name, value] = signup.headers.get('set-better-auth-cookie').match(/(?:^|,\s*)([^=;,]*session_token)=([^;]+)/);
    return { Origin: origin, 'Better-Auth-Cookie': `${name}=${decodeURIComponent(value)}` };
  };
  expect((await access({})).status).toBe(401);
  expect((await access(await session('member@example.com'))).status).toBe(403);
  const admin = await session('admin@example.com');
  const response = await access(admin);
  expect(response.status).toBe(200);
  expect(response.headers.get('Cache-Control')).toContain('no-store');
  const upload = await response.json();
  expect(upload).toEqual({ url: origin + path, token });
  expect((await t.fetch(new URL(upload.url).pathname, {
    method: 'POST', headers: { Authorization: `Bearer ${upload.token}` }, body: 'asset',
  })).status).toBe(200);
  vi.stubEnv('UPLOAD_TOKEN', 'rotated-test-token');
  expect((await (await access(admin)).json()).token).toBe('rotated-test-token');
  vi.stubEnv('UPLOAD_TOKEN', '');
  expect((await access(admin)).status).toBe(503);
});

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
