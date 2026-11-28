// A page opened before a deploy can ask for a lazy chunk (quiz, checkout, panel) or its CSS
// that the new deploy no longer serves. Vite reports it as `vite:preloadError`; reloading
// fetches the current HTML and its files. At most one reload per minute, so a file that
// is really missing shows the error instead of reloading forever.
const KEY = 'stale-build-reload';
const MIN_INTERVAL_MS = 60_000;

export function reloadOnStaleBuild(win = window) {
  win.addEventListener('vite:preloadError', event => {
    let last = 0;
    try { last = Number(win.sessionStorage.getItem(KEY)) || 0; } catch { /* storage blocked */ }
    if (Date.now() - last < MIN_INTERVAL_MS) return;
    try { win.sessionStorage.setItem(KEY, String(Date.now())); } catch { return; }
    event.preventDefault();
    win.location.reload();
  });
}
