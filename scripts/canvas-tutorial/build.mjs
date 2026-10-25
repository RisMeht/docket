// macOS build tooling, separate from Docket's runtime dependencies.
// Set PLAYWRIGHT_MODULE to an existing Playwright module if not installed locally.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
mkdirSync(".taste-skill/tutorial", { recursive: true });
const narration = JSON.parse(readFileSync("scripts/canvas-tutorial/narration.json"));
for (let i = 0; i < narration.length; i++) execFileSync("say", ["-v", "Samantha", "-r", "170", "-o", `.taste-skill/tutorial/audio-${i}.aiff`, narration[i]]);
execFileSync("swift", ["scripts/canvas-tutorial/timing.swift"], { stdio: "inherit" });
const browser=await chromium.launch({executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const p=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
await p.goto('file://'+resolve('scripts/canvas-tutorial/storyboard.html'));
const timing=JSON.parse(readFileSync('.taste-skill/tutorial/timing.json'));const words=JSON.parse(readFileSync('scripts/canvas-tutorial/narration.json'));
let captions='WEBVTT\n\n'; const targets=[];
const stamp=t=>new Date(Math.round(t*1000)).toISOString().slice(11,23);
for(let i=0;i<timing.length;i++){
 await p.evaluate(i=>window.render(i),i);
 targets.push(await p.locator(".highlight").first().boundingBox());
 await p.screenshot({path:`.taste-skill/tutorial/frame-${i}.png`});
 captions+=`${i+1}\n${stamp(timing[i].start)} --> ${stamp(timing[i].start+timing[i].duration)}\n${words[i]}\n\n`;
}
await p.evaluate(()=>window.render(1));await p.screenshot({path:'public/help/canvas-token-poster.png'});
writeFileSync('public/help/canvas-token-captions.vtt',captions);writeFileSync('.taste-skill/tutorial/targets.json',JSON.stringify(targets));
await browser.close();console.log('Captured eight tutorial scenes and captions');

execFileSync("swift", ["scripts/canvas-tutorial/render.swift"], { stdio: "inherit" });
