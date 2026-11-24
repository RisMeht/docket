/** Scene assets shared by the gallery, shop and compositor background. */
export const ATELIER_SCENES = ['paper', 'dunes', 'lagoon', 'moonrise', 'linen', 'porcelain', 'ridgeline', 'tidal', 'cedar', 'cove', 'observatory', 'terrace', 'village'] as const;
export const RETIRED_SCENES = new Set(['dragon', 'dino', 'racing']);
export function sceneAsset(id: string, mode: 'light' | 'dark', variant: '' | '-bg' | '-tall' = '') {
  return (ATELIER_SCENES as readonly string[]).includes(id)
    ? `/scenes/${id}-${mode}.svg`
    : `/scenes/${id}-${mode}${variant}.webp`;
}
