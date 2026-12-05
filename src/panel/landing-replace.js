// The classic and the custom landing share the store's address: at most one is published, and
// publishing one replaces the other. The panel names the replacement before the seller clicks.
const SHARED_ADDRESS = { classic: 'custom', custom: 'classic' };
const typeOf = row => row.template === 'quiz' || row.template === 'custom' ? row.template : 'classic';
const isLive = row => Boolean(typeOf(row) === 'custom' ? row.customPublicationId : row.published);

// The type publishing `type` would replace, or null.
export function replacedBy(rows, type) {
  const other = SHARED_ADDRESS[type];
  return other && rows.some(row => typeOf(row) === other && isLive(row)) ? other : null;
}
export const landingName = type => type === 'classic' ? 'clásica' : 'custom';
export const replaceLabel = other => `Publicar y reemplazar la ${landingName(other)}`;
