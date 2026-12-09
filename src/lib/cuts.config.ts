/**
 * Optional surface cuts and textures.
 * Added on the plain price: $5 a tooth, capped at $40.
 */
export const CUT_TEXTURES = [
  { id: 'diamond', label: 'Diamond cut' },
  { id: 'trillion', label: 'Trillion cut' },
  { id: 'starburst', label: 'Starburst' },
  { id: 'stardust', label: 'Star dust' },
] as const;

export type CutTextureId = (typeof CUT_TEXTURES)[number]['id'];

export const CUTS_GROUP_LABEL = 'Cuts & textures';
export const CUTS_GROUP_NOTE = 'Adds $5 a tooth, up to $40.';
export const CUTS_QUOTE_NOTE = 'adds $5 a tooth, up to $40';

export function isCutTextureId(value: unknown): value is CutTextureId {
  return (
    value === 'diamond' ||
    value === 'trillion' ||
    value === 'starburst' ||
    value === 'stardust'
  );
}

export function parseCutTextureIds(raw: unknown): CutTextureId[] {
  if (!Array.isArray(raw)) return [];
  const out: CutTextureId[] = [];
  for (const item of raw) {
    if (isCutTextureId(item) && !out.includes(item)) out.push(item);
  }
  return out;
}

export function cutTextureLabel(id: CutTextureId): string {
  return CUT_TEXTURES.find((c) => c.id === id)?.label ?? id;
}

export function formatCutsList(ids: CutTextureId[]): string {
  if (ids.length === 0) return '';
  return ids.map(cutTextureLabel).join(', ');
}

export function toggleCutTexture(
  current: readonly CutTextureId[],
  id: CutTextureId,
): CutTextureId[] {
  return current.includes(id)
    ? current.filter((c) => c !== id)
    : [...current, id];
}
