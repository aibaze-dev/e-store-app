// Translating a landing or a quiz changes only the texts a visitor reads. IDs, URLs, colors,
// rule references, enums and numbers stay as they are, so the document keeps its structure
// and the same server validation applies after translating.

export const LANGUAGES = { es: 'Español', en: 'English', pt: 'Português', lt: 'Lietuvių' };
// The variant and the way of addressing the buyer for each language, so a translation matches
// the fixed buyer texts (shared/purchase-copy.js) and the audience of its purchase notices.
export const LANGUAGE_VARIANTS = {
  es: 'español neutro de Latinoamérica, tuteando al lector (tú, nunca vos ni usted)',
  en: 'inglés de Estados Unidos',
  pt: 'portugués de Brasil, tratando al lector de «você»',
  lt: 'lituano, con el trato formal «jūs» habitual en el comercio',
};

// Keys whose string values are structure, not copy.
const SKIP_KEYS = new Set([
  'id', 'type', 'template', 'layout', 'imageLayout', 'mode', 'ref', 'operator', 'op', 'tone', 'display',
  'format', 'timerMode', 'paymentLocale', 'noticeRegion', 'color', 'background', 'textColor', 'accentColor',
  'icon', 'unitIcon', 'exitEmoji', 'supportEmail', 'stepId', 'optionId', 'resultId', 'language',
]);
const STRUCTURAL = /(url|Id|Ids)$/i;
const NOT_COPY = /^(https?:\/\/|mailto:|#[0-9a-f]{3,8}$|[^@\s]+@[^@\s]+\.[^@\s]+$)/i;

// {nombre}, {{answer:minutes}}: filled in when the page renders, so they must survive as written.
const PLACEHOLDER = /\{\{[^{}]+\}\}|\{[^{}]+\}/g;
export const placeholders = text => (text.match(PLACEHOLDER) ?? []).sort();

export function isCopyKey(key, section) {
  if (section === 'postLabels' && key === 'supportEmail') return true;
  return !SKIP_KEYS.has(key) && !STRUCTURAL.test(key);
}

function translatable(key, value, parent, section) {
  if (typeof value !== 'string' || !/\p{L}/u.test(value) || NOT_COPY.test(value.trim())) return false;
  if (key === undefined) return true;
  if (!isCopyKey(key, section)) return false;
  // A rule's value compares against an option ID; it is not shown to the visitor.
  if (key === 'value' && parent && 'operator' in parent) return false;
  return true;
}

// Every translatable text with the path that leads to it.
export function collectTexts(document) {
  const found = [];
  const walk = (value, path, key, parent) => {
    if (Array.isArray(value)) value.forEach((item, index) => walk(item, [...path, index], key, value));
    else if (value && typeof value === 'object') for (const [name, child] of Object.entries(value)) walk(child, [...path, name], name, value);
    else if (translatable(key, value, parent, path[0])) found.push({ path, text: value });
  };
  walk(document, [], undefined, undefined);
  return found;
}

// Puts the translations back. A translation that drops or changes a placeholder keeps the
// original text, so the page never renders a broken variable; `kept` counts those.
export function applyTexts(document, found, translated) {
  const next = structuredClone(document);
  let kept = 0;
  found.forEach(({ path, text }, index) => {
    const candidate = translated[index];
    const valid = typeof candidate === 'string' && candidate.trim() && JSON.stringify(placeholders(candidate)) === JSON.stringify(placeholders(text));
    if (!valid) { kept += 1; return; }
    let target = next;
    for (const step of path.slice(0, -1)) target = target[step];
    target[path.at(-1)] = candidate;
  });
  return { document: next, kept };
}
