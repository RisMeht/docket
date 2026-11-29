import { isThemeId, themeAsset } from './theme-catalog';
/** Scene assets shared by the gallery, shop and compositor background. */
export const ATELIER_SCENES = ['lagoon', 'moonrise', 'cedar', 'cove', 'observatory', 'terrace'] as const;
/** Scenes no longer offered: only their owners still see them. */
export const RETIRED_SCENES = new Set(['cedar', 'cove', 'observatory', 'terrace', 'lagoon', 'moonrise', 'racing', 'city', 'synthwave', 'dragon', 'space', 'dino']);
/** Bump when a picture is redrawn, so browsers and the service worker fetch
 * the new one instead of a cached copy. */
const SCENE_VERSION: Record<string, string> = {};
export function sceneAsset(id: string, mode: 'light' | 'dark', variant: '' | '-bg' | '-tall' = '') {
  // The wallpaper collection and the Christmas Eve picture: one full picture
  // and one small one.
  if (isThemeId(id) || id === 'village') return themeAsset(id, mode, variant === '-bg' ? 'full' : 'thumb');
  return (ATELIER_SCENES as readonly string[]).includes(id)
    ? `/scenes/${id}-${mode}.svg${SCENE_VERSION[id] ? `?v=${SCENE_VERSION[id]}` : ''}`
    : `/scenes/${id}-${mode}${variant}.webp`;
}
