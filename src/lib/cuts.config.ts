/**
 * Optional surface cuts & textures — upon request, quoted separately.
 * Not part of per-tooth silver pricing.
 */
export const CUT_TEXTURES = [
  { id: 'diamond', label: 'Diamond cut' },
  { id: 'trillion', label: 'Trillion cut' },
  { id: 'starburst', label: 'Starburst' },
  { id: 'stardust', label: 'Star dust' },
] as const;

export type CutTextureId = (typeof CUT_TEXTURES)[number]['id'];

export const CUTS_GROUP_LABEL = 'Cuts & textures (upon request)';
export const CUTS_GROUP_NOTE = "Tell us what you want, we'll quote it.";
export const CUTS_QUOTE_NOTE = 'cuts & textures quoted separately';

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
