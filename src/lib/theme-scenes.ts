/** Scene assets shared by the gallery, shop and compositor background. */
export const ATELIER_SCENES = ['paper', 'dunes', 'lagoon', 'moonrise', 'linen', 'porcelain', 'ridgeline', 'tidal', 'cedar', 'cove', 'observatory', 'terrace', 'village'] as const;
export const RETIRED_SCENES = new Set(['dragon', 'dino', 'racing']);
/** Bump when a picture is redrawn, so browsers and the service worker fetch
 * the new one instead of a cached copy. */
const SCENE_VERSION: Record<string, string> = { village: '2' };
export function sceneAsset(id: string, mode: 'light' | 'dark', variant: '' | '-bg' | '-tall' = '') {
  return (ATELIER_SCENES as readonly string[]).includes(id)
    ? `/scenes/${id}-${mode}.svg${SCENE_VERSION[id] ? `?v=${SCENE_VERSION[id]}` : ''}`
    : `/scenes/${id}-${mode}${variant}.webp`;
}
