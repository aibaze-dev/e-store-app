import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { keepOldAssets } from '../scripts/keep-old-assets.mjs';
import { verifyDeployment } from '../scripts/verify-deploy.mjs';
import { reloadOnStaleBuild } from '../src/lib/stale-build.js';

const DAY = 24 * 60 * 60 * 1000;
const directories = [];
afterEach(async () => { await Promise.all(directories.splice(0).map(path => rm(path, { recursive: true, force: true }))); });

async function build(root, files) {
  const distDir = join(root, 'dist');
  await rm(distDir, { recursive: true, force: true });
  await mkdir(join(distDir, 'assets'), { recursive: true });
  await writeFile(join(distDir, 'index.html'), `<html>${files.join(',')}</html>`);
  await Promise.all(files.map(name => writeFile(join(distDir, 'assets', name), name)));
  return distDir;
}

describe('assets of earlier builds', () => {
  it('carries recent files into the next build and drops expired ones', async () => {
    const root = await mkdtemp(join(tmpdir(), 'keep-assets-'));
    directories.push(root);
    const archiveDir = join(root, '.asset-archive');
    let distDir = await build(root, ['index-old.css', 'Quiz-old.js', 'font-same.woff2']);
    expect(await keepOldAssets({ distDir, archiveDir, now: 0 })).toEqual({ current: 3, carried: 0, expired: 0 });

    // A few hours later both the old CSS and the old JS are carried.
    distDir = await build(root, ['index-new.css', 'Quiz-new.js', 'font-same.woff2']);
    expect(await keepOldAssets({ distDir, archiveDir, now: DAY / 4 })).toEqual({ current: 3, carried: 2, expired: 0 });
    expect((await readdir(join(distDir, 'assets'))).sort()).toEqual(['Quiz-new.js', 'Quiz-old.js', 'font-same.woff2', 'index-new.css', 'index-old.css']);

    // After a day the old JS expires; the old CSS stays for Clarity.
    distDir = await build(root, ['index-new.css', 'Quiz-new.js', 'font-same.woff2']);
    expect(await keepOldAssets({ distDir, archiveDir, now: 1.5 * DAY })).toEqual({ current: 3, carried: 1, expired: 1 });
    expect((await readdir(join(distDir, 'assets'))).sort()).toEqual(['Quiz-new.js', 'font-same.woff2', 'index-new.css', 'index-old.css']);

    // 3 days after it stopped being live, the old CSS is past the 2-day window.
    distDir = await build(root, ['index-new.css', 'Quiz-new.js', 'font-same.woff2']);
    expect(await keepOldAssets({ distDir, archiveDir, now: 3 * DAY })).toEqual({ current: 3, carried: 0, expired: 1 });
    expect(await readdir(join(archiveDir, 'assets'))).not.toContain('index-old.css');
  });

  it('verifies only the files of the current build', async () => {
    const root = await mkdtemp(join(tmpdir(), 'keep-assets-'));
    directories.push(root);
    const distDir = await build(root, ['main.js', 'old.js']);
    const published = new Map([['/', '<html>main.js,old.js</html>'], ['/assets/main.js', 'main.js']]);
    const fetchImpl = async url => {
      const path = new URL(url).pathname;
      return new Response(published.get(path) ?? 'Not found', { status: published.has(path) ? 200 : 404 });
    };
    const siteUrl = 'https://example.convex.site';
    await expect(verifyDeployment({ siteUrl, distDir, fetchImpl })).rejects.toThrow('HTTP 404');
    expect(await verifyDeployment({ siteUrl, distDir, fetchImpl, skip: ['assets/old.js'] })).toMatchObject({ assets: 1 });
  });
});

describe('page opened before a deploy', () => {
  function fakeWindow() {
    const listeners = {};
    const storage = new Map();
    return {
      addEventListener: (type, listener) => { listeners[type] = listener; },
      sessionStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
      location: { reload: vi.fn() },
      fire() { const event = { preventDefault: vi.fn() }; listeners['vite:preloadError'](event); return event; },
    };
  }

  it('reloads once when a chunk is missing, then lets the error through', () => {
    const win = fakeWindow();
    reloadOnStaleBuild(win);
    expect(win.fire().preventDefault).toHaveBeenCalled();
    expect(win.location.reload).toHaveBeenCalledTimes(1);
    expect(win.fire().preventDefault).not.toHaveBeenCalled();
    expect(win.location.reload).toHaveBeenCalledTimes(1);
  });
});
