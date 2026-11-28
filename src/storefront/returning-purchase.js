// The last paid purchase of a store in this browser, saved by /gracias so the landing can
// offer to reopen it. Only the Stripe session id is stored: the server checks it again on
// every visit, and the links stay behind /gracias. Storage may be blocked: then nothing is shown.
const key = subdomain => `purchase-session:${String(subdomain).toLowerCase()}`;
const dismissedKey = subdomain => `purchase-reminder-closed:${String(subdomain).toLowerCase()}`;
const VALID = /^cs_[A-Za-z0-9_]{1,250}$/;

export function savePurchaseSession(subdomain, sessionId) {
  if (!subdomain || !VALID.test(sessionId)) return;
  try { window.localStorage.setItem(key(subdomain), sessionId); } catch { /* blocked */ }
}

export function readPurchaseSession(subdomain) {
  try {
    const value = window.localStorage.getItem(key(subdomain)) || '';
    return VALID.test(value) ? value : '';
  } catch { return ''; }
}

// A purchase the server no longer confirms (refunded, another store) is forgotten.
export function forgetPurchaseSession(subdomain, sessionId) {
  try { if (window.localStorage.getItem(key(subdomain)) === sessionId) window.localStorage.removeItem(key(subdomain)); } catch { /* blocked */ }
}

// Closing the reminder hides it for the rest of this visit (the tab's session).
export function reminderDismissed(subdomain) {
  try { return window.sessionStorage.getItem(dismissedKey(subdomain)) === '1'; } catch { return false; }
}
export function dismissReminder(subdomain) {
  try { window.sessionStorage.setItem(dismissedKey(subdomain), '1'); } catch { /* it may show again */ }
}
