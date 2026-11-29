// Letters a subdomain cannot carry, as their plain a-z spelling: accents are dropped and the
// letters Unicode does not decompose (ł, ø, ß…) are spelled out.
const SPELLED = { ł: 'l', ø: 'o', đ: 'd', ð: 'd', þ: 'th', ß: 'ss', æ: 'ae', œ: 'oe', ı: 'i', ħ: 'h', ŧ: 't' };
export const plainLetters = text => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[łøđðþßæœıħŧ]/g, letter => SPELLED[letter]);

// What the subdomain field shows while the seller types: spaces become hyphens and anything a
// subdomain cannot carry is left out. A hyphen at the end stays, because the next word follows it.
export const typedSubdomain = text => plainLetters(text).replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-{2,}/g, '-').replace(/^-/, '').slice(0, 63);

// The address that is sent: what was typed, without the hyphen left at the end.
export const sentSubdomain = text => typedSubdomain(text).replace(/-+$/, '');
