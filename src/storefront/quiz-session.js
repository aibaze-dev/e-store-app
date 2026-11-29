export const quizTokenKey = subdomain => `quiz-token:${subdomain}`;

// The token this page is using, by store. Some browsers accept a write to the tab's storage
// and give nothing back on the next read (in-app browsers, strict privacy modes): the quiz
// must keep working there, so the storage is only what survives a reload.
const memory = new Map();

function stored(subdomain) { try { return sessionStorage.getItem(quizTokenKey(subdomain)); } catch { return null; } }

export function readQuizToken(subdomain) { return memory.get(subdomain) ?? stored(subdomain); }

// The token of this tab's quiz session, created on first use. Never fails because of storage.
export function ensureQuizToken(subdomain) {
  const token = readQuizToken(subdomain) || crypto.randomUUID() + crypto.randomUUID();
  memory.set(subdomain, token);
  try { if (stored(subdomain) !== token) sessionStorage.setItem(quizTokenKey(subdomain), token); } catch { /* memory holds it */ }
  return token;
}
