import { useEffect } from 'react';
import { classicTheme } from '../../shared/classic-design.js';
import { findLanguage } from '../../shared/languages.js';

// Browser tab icon of a store's public pages: the flag of the store's language over a band
// with its currency code (BRL, ARS, USD), so a seller with several stores open tells their
// tabs apart. The band takes the store's accent from classicTheme(); a store without a
// language shows only the band. The flag of each language is the one shared/languages.js
// gives it (es → Spain, en → United States, pt → Brazil, lt → Lithuania).

// National colors, drawn on a 64×40 field. They belong to the flag, not to the brand.
const FLAGS = {
  ES: '<rect width="64" height="40" fill="#AA151B"/><rect y="10" width="64" height="20" fill="#F1BF00"/>',
  LT: '<rect width="64" height="40" fill="#C1272D"/><rect width="64" height="26.67" fill="#006A44"/><rect width="64" height="13.33" fill="#FDB913"/>',
  BR: '<rect width="64" height="40" fill="#009739"/><path d="M6 20 32 3.5 58 20 32 36.5z" fill="#FEDD00"/><circle cx="32" cy="20" r="10" fill="#012169"/>'
    + '<path d="M22.6 17.2c6.4-1.4 13.2.2 18.6 4.4" fill="none" stroke="#fff" stroke-width="2"/>',
  US: `<rect width="64" height="40" fill="#fff"/>${Array.from({ length: 7 }, (_, i) => `<rect y="${(i * 80 / 13).toFixed(2)}" width="64" height="${(40 / 13).toFixed(2)}" fill="#B31942"/>`).join('')}`
    + '<rect width="28" height="21.54" fill="#0A3161"/>',
};

// '🇧🇷' → 'BR'
const countryOf = flag => [...(flag || '')].map(char => String.fromCharCode(char.codePointAt(0) - 0x1f1e6 + 65)).join('');

export function flagCountry(language) {
  const country = countryOf(findLanguage(language)?.flag);
  return FLAGS[country] ? country : null;
}

export function storeFaviconSvg({ language, currency, accentColor } = {}) {
  const theme = classicTheme(accentColor);
  const fill = theme['--sales-accent'];
  const ink = theme['--sales-on-accent'];
  const code = String(currency || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
  const country = flagCountry(language);
  const text = (y, size) => code
    ? `<text x="32" y="${y}" text-anchor="middle" dominant-baseline="central" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="${size}" textLength="${code.length > 2 ? 50 : 34}" lengthAdjust="spacingAndGlyphs" fill="${ink}">${code}</text>`
    : '';
  const body = country
    ? `<g clip-path="url(#f)">${FLAGS[country]}<rect y="40" width="64" height="24" fill="${fill}"/>${text(52.5, 20)}</g>`
    : `<rect width="64" height="64" rx="12" fill="${fill}"/>${text(33, 28)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><clipPath id="f"><rect width="64" height="64" rx="12"/></clipPath></defs>${body}</svg>`;
}

export const storeFaviconUrl = store => `data:image/svg+xml,${encodeURIComponent(storeFaviconSvg(store))}`;

// While mounted, the store's icon replaces the site's; leaving the store puts the site's back.
// The <link> is replaced rather than edited because some browsers ignore a changed href.
export function useStoreFavicon(store) {
  const href = store ? storeFaviconUrl(store) : null;
  useEffect(() => {
    if (!href || typeof document === 'undefined') return undefined;
    const originals = [...document.head.querySelectorAll('link[rel~="icon"]')];
    originals.forEach(link => link.remove());
    const link = Object.assign(document.createElement('link'), { rel: 'icon', type: 'image/svg+xml', href });
    link.setAttribute('sizes', 'any');
    document.head.append(link);
    return () => { link.remove(); document.head.append(...originals); };
  }, [href]);
}
