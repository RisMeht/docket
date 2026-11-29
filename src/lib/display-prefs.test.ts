import { describe, expect, it } from 'vitest';
import { DEFAULT_DISPLAY, parseDisplay } from './display-prefs';
import { DISPLAY_INIT_SCRIPT, MATERIAL_PRESETS, writeDisplay } from './display-settings';
import { sceneAsset, ATELIER_SCENES } from './theme-scenes';
import { existsSync, readFileSync } from 'node:fs';
import { THEMES } from './theme-catalog';
import { runInNewContext } from 'node:vm';
import { THEME_INIT_SCRIPT } from '../components/theme-provider';
describe('saved display preferences',()=>{
 it('recovers safely from missing, invalid and obsolete values',()=>{for(const raw of [null,'bad','null','[]','{"density":"tiny","panels":"clear","corners":"pointy","background":"0"}'])expect(parseDisplay(raw)).toEqual(DEFAULT_DISPLAY)});
 it('keeps supported choices and constrains background strength',()=>{expect(parseDisplay('{"density":"spacious","panels":"frosted","corners":"soft","background":45}')).toEqual({...DEFAULT_DISPLAY,density:'spacious',panels:'frosted',corners:'soft',background:45});expect(parseDisplay('{"background":0}').background).toBe(30);expect(parseDisplay('{"background":1000}').background).toBe(100)});
 it('provides self-contained light and dark artwork for every Atelier theme',()=>{for(const id of ATELIER_SCENES)for(const mode of ['light','dark'] as const){const asset=sceneAsset(id,mode,'-bg');expect(asset).toBe(sceneAsset(id,mode,'-tall'));const art=readFileSync(`public${asset.split('?')[0]}`,'utf8');expect(art).toContain('<svg');expect(art).not.toMatch(/(?:href|src)=["']https?:/) }});
 it('keeps earlier background asset paths compatible',()=>{expect(sceneAsset('city','dark','-bg')).toBe('/scenes/city-dark-bg.webp')});
 it('serves the wallpaper collection from public/themes',()=>{for(const t of THEMES)for(const mode of ['light','dark'] as const){expect(sceneAsset(t.id,mode,'-bg')).toBe(`/themes/${t.id}-${mode}.webp`);expect(existsSync(`public/themes/${t.id}-${mode}.webp`)).toBe(true);expect(existsSync(`public/themes/${t.id}-${mode}-thumb.webp`)).toBe(true)}});
 it('moves a retired free scene to its new theme before paint',()=>{
   const attributes: Record<string, string> = {};
   const saved: Record<string, string> = { 'docket-theme': 'light', 'docket-scene': 'forest' };
   const root = { dataset: {} as Record<string, string>, style: { setProperty() {} }, setAttribute: (k: string, v: string) => { attributes[k] = v; } };
   runInNewContext(THEME_INIT_SCRIPT, {
     navigator: { hardwareConcurrency: 8 }, location: { pathname: '/today' },
     localStorage: { getItem: (k: string) => saved[k] ?? null, setItem: (k: string, v: string) => { saved[k] = v; } },
     document: { documentElement: root, createElement: () => ({ setAttribute() {} }), head: { appendChild() {} } },
   });
   expect(attributes['data-scene']).toBe('meadow');
   expect(saved['docket-scene']).toBe('meadow');
 });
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


describe('custom glass settings', () => {
  it('migrates older saved settings without changing their layout choices', () => {
    const saved = parseDisplay('{"density":"compact","corners":"soft","panels":"frosted","background":65}');
    expect(saved).toEqual({ ...DEFAULT_DISPLAY, density: 'compact', corners: 'soft', panels: 'frosted', background: 65 });
  });
  it('bounds extreme material values and rejects unsafe CSS input', () => {
    const saved = parseDisplay(JSON.stringify({ glassOpacity: -1, glassBlur: 999, glassTint: 'url(https://untrusted.test)', glassTintStrength: 200, glassReflections: -100, glassDepth: 12.7 }));
    expect(saved).toMatchObject({ glassOpacity: 55, glassBlur: 28, glassTint: 'neutral', glassTintStrength: 18, glassReflections: 0, glassDepth: 13 });
    for (const invalid of ['18', null, {}, []]) expect(parseDisplay(JSON.stringify({ glassBlur: invalid })).glassBlur).toBe(DEFAULT_DISPLAY.glassBlur);
  });
  it('keeps custom colors and every preset consistent through save and reload', () => {
    expect(parseDisplay('{"glassTint":"#A4B2C9"}').glassTint).toBe('#a4b2c9');
    for (const preset of MATERIAL_PRESETS) expect(parseDisplay(JSON.stringify({ ...DEFAULT_DISPLAY, ...preset.settings }))).toMatchObject(preset.settings);
  });
  it('uses the same normalized settings before paint and after hydration', () => {
    const raw = JSON.stringify({ density: 'spacious', glassOpacity: 71, glassBlur: 27, glassTint: '#347286', glassTintStrength: 8, glassReflections: 75, glassDepth: 32 });
    const makeRoot = () => {
      const properties: Record<string, string> = {};
      return { properties, root: { dataset: {} as Record<string, string>, style: { setProperty: (key: string, value: string) => { properties[key] = value; } } } };
    };
    const initial = makeRoot(), hydrated = makeRoot();
    runInNewContext(DISPLAY_INIT_SCRIPT, { document: { documentElement: initial.root }, localStorage: { getItem: () => raw } });
    writeDisplay(hydrated.root, parseDisplay(raw));
    expect(initial.root.dataset).toEqual(hydrated.root.dataset);
    expect(initial.properties).toEqual(hydrated.properties);
    expect(initial.properties['--material-tint']).toBe('#347286');
    expect(initial.properties['--material-opacity']).toBe('0.71');
    expect(initial.properties['--material-blur']).toBe('27px');
  });
});
