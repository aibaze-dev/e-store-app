import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Static hosting deletes every file of the previous deploy. Pages opened before a deploy
// (an open tab, an HTML prefetched by the Meta in-app browser) then ask for CSS/JS that no
// longer exists, and Clarity replays older recordings against those same missing files,
// so they show up without styles. After each build this copies the hashed files of earlier
// builds back into dist/assets, so they are uploaded again and stay reachable while recent.
// Names are content hashes: an old file never collides with a current one.
//
// Clarity only needs CSS (and the fonts it points to), which is small, so it is kept for two
// days. JavaScript is most of each build's weight and only matters to pages opened just
// before a deploy, so it is kept for one. Every deploy uploads all of dist.
//
// The archive lives in .asset-archive/ (ignored by Git) on the machine that deploys.
export const DEFAULT_RETENTION_DAYS = 2;
export const DEFAULT_JS_RETENTION_DAYS = 1;
const DAY_MS = 24 * 60 * 60 * 1000;

async function readJson(path, fallback) {
  try { return JSON.parse(await readFile(path, 'utf8')); } catch { return fallback; }
}

export async function keepOldAssets({ distDir, archiveDir, retentionDays = DEFAULT_RETENTION_DAYS, jsRetentionDays = DEFAULT_JS_RETENTION_DAYS, now = Date.now() }) {
  const distAssets = join(distDir, 'assets');
  const archiveAssets = join(archiveDir, 'assets');
  await mkdir(archiveAssets, { recursive: true });
  const manifestPath = join(archiveDir, 'manifest.json');
  // { "<file name>": <last time a build produced it, ms> }
  const lastLive = (await readJson(manifestPath, {})).files ?? {};
  const current = new Set((await readdir(distAssets, { withFileTypes: true })).filter(entry => entry.isFile()).map(entry => entry.name));
  const archived = new Set(await readdir(archiveAssets));

  for (const name of current) {
    if (!archived.has(name)) await copyFile(join(distAssets, name), join(archiveAssets, name));
    lastLive[name] = now;
  }
  const carried = [];
  let expired = 0;
  for (const [name, time] of Object.entries(lastLive)) {
    if (current.has(name)) continue;
    const days = /\.m?js$/.test(name) ? jsRetentionDays : retentionDays;
    if (now - time > days * DAY_MS || !archived.has(name)) {
      await rm(join(archiveAssets, name), { force: true });
      delete lastLive[name];
      expired++;
      continue;
    }
    await copyFile(join(archiveAssets, name), join(distAssets, name));
    carried.push(name);
  }
  carried.sort();
  await writeFile(manifestPath, JSON.stringify({ retentionDays, jsRetentionDays, files: lastLive }, null, 2));
  // verify-deploy reads this to check only the files of the current build.
  await writeFile(join(archiveDir, 'carried.json'), JSON.stringify(carried.map(name => `assets/${name}`)));
  return { current: current.size, carried: carried.length, expired };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const days = (name, fallback) => {
    const value = Number(process.env[name]);
    return process.env[name] && Number.isFinite(value) && value >= 0 ? value : fallback;
  };
  const result = await keepOldAssets({
    distDir: join(root, 'dist'),
    archiveDir: join(root, '.asset-archive'),
    retentionDays: days('ASSET_RETENTION_DAYS', DEFAULT_RETENTION_DAYS),
    jsRetentionDays: days('JS_ASSET_RETENTION_DAYS', DEFAULT_JS_RETENTION_DAYS),
  });
  console.log(`Assets: ${result.current} del build actual + ${result.carried} de builds anteriores conservados (${result.expired} vencidos).`);
}
