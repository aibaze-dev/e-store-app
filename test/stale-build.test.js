import { describe, expect, it, vi } from 'vitest';
import { reloadOnStaleBuild } from '../src/lib/stale-build.js';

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
