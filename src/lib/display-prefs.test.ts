import { describe, expect, it } from 'vitest';
import { DEFAULT_DISPLAY, parseDisplay } from './display-prefs';
import { sceneAsset, ATELIER_SCENES } from './theme-scenes';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { THEME_INIT_SCRIPT } from '../components/theme-provider';
describe('saved display preferences',()=>{
 it('recovers safely from missing, invalid and obsolete values',()=>{for(const raw of [null,'bad','null','[]','{"density":"tiny","panels":"clear","corners":"pointy","background":"0"}'])expect(parseDisplay(raw)).toEqual(DEFAULT_DISPLAY)});
 it('keeps supported choices and constrains background strength',()=>{expect(parseDisplay('{"density":"spacious","panels":"frosted","corners":"soft","background":45}')).toEqual({density:'spacious',panels:'frosted',corners:'soft',background:45});expect(parseDisplay('{"background":0}').background).toBe(30);expect(parseDisplay('{"background":1000}').background).toBe(100)});
 it('provides self-contained light and dark artwork for every Atelier theme',()=>{for(const id of ATELIER_SCENES)for(const mode of ['light','dark'] as const){const asset=sceneAsset(id,mode,'-bg');expect(asset).toBe(sceneAsset(id,mode,'-tall'));const art=readFileSync(`public${asset}`,'utf8');expect(art).toContain('<svg');expect(art).not.toMatch(/(?:href|src)=["']https?:/) }});
 it('keeps existing background asset paths compatible',()=>{expect(sceneAsset('forest','dark','-bg')).toBe('/scenes/forest-dark-bg.webp')});
 it('restores the theme before paint even when saved display settings are corrupt', () => {
   const attributes: Record<string, string> = {};
   const properties: Record<string, string> = {};
   const links: { href?: string }[] = [];
   const root = {
     dataset: {} as Record<string, string>,
     style: { setProperty: (key: string, value: string) => { properties[key] = value; } },
     setAttribute: (key: string, value: string) => { attributes[key] = value; },
   };
   runInNewContext(THEME_INIT_SCRIPT, {
     navigator: { hardwareConcurrency: 8 }, location: { pathname: '/today' },
     localStorage: { getItem: (key: string) => ({ 'docket-theme': 'dark', 'docket-scene': 'moonrise', 'docket-display': '{broken' })[key] ?? null },
     document: { documentElement: root, createElement: () => ({ setAttribute() {} }), head: { appendChild: (link: { href?: string }) => links.push(link) } },
   });
   expect(attributes['data-theme']).toBe('dark');
   expect(attributes['data-scene']).toBe('moonrise');
   expect(root.dataset.density).toBe('comfortable');
   expect(properties['--scene-strength']).toBe('1');
   expect(links[0]?.href).toBe('/scenes/moonrise-dark.svg');
 });
});
