import { STORE_LANGUAGES, findLanguage } from '../../shared/languages.js';

// A spaced dash introduces a variant label. Market codes also occur without a spaced dash.
const variantSuffix = /(?:\s+[-–—]\s+[^–—-]+|\s*[-–—]\s*[a-z]{2}|\s+(?:us|uk|br|mx|ar|es|pt|en))$/iu;

// Colors the groups that show a header: by default those with more than one store.
function assignGroupHues(groups, colored = group => group.stores.length > 1) {
  const keys = [...groups.keys()].filter(key => colored(groups.get(key))).sort();
  const used = [];
  const spacing = Math.min(35, Math.floor(180 / keys.length));
  for (const key of keys) {
    let hash = 0;
    for (const char of key) hash = (Math.imul(hash, 31) + char.codePointAt(0)) >>> 0;
    let hue = hash % 360;
    // Step around the color wheel when two names would get similar colors.
    while (used.some(other => Math.min(Math.abs(hue - other), 360 - Math.abs(hue - other)) < spacing)) {
      hue = (hue + 137) % 360;
    }
    groups.get(key).hue = hue;
    used.push(hue);
  }
}

// `colorAll` also colors single-store groups, for lists that show every group with a header.
export function groupStoresByName(stores, { colorAll = false } = {}) {
  const groups = new Map();
  for (const store of stores) {
    const name = store.name.trim();
    const label = name.replace(variantSuffix, '').trim() || name;
    const key = label.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || label;
    if (!groups.has(key)) groups.set(key, { key, label, stores: [] });
    groups.get(key).stores.push(store);
  }
  assignGroupHues(groups, colorAll ? () => true : undefined);
  return [...groups.values()];
}

// One group per store language, in the order of STORE_LANGUAGES; stores without a language go last.
export function groupStoresByLanguage(stores) {
  const groups = new Map();
  for (const store of stores) {
    const language = findLanguage(store.language);
    const key = language?.code ?? '';
    if (!groups.has(key)) groups.set(key, { key, label: language?.name ?? 'Sin idioma', flag: language?.flag ?? '', stores: [] });
    groups.get(key).stores.push(store);
  }
  assignGroupHues(groups, () => true);
  const order = code => {
    const index = STORE_LANGUAGES.findIndex(language => language.code === code);
    return code === '' ? Infinity : index === -1 ? STORE_LANGUAGES.length : index;
  };
  return [...groups.values()].sort((a, b) => order(a.key) - order(b.key));
}
