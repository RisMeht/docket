// macOS build tooling, separate from Docket's runtime dependencies.
// Set PLAYWRIGHT_MODULE to an existing Playwright module if not installed locally.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
mkdirSync(".taste-skill/tutorial", { recursive: true });
const narration = JSON.parse(readFileSync("scripts/canvas-tutorial/narration.json"));
for (let i = 0; i < narration.length; i++) execFileSync("say", ["-v", "Samantha", "-r", "155", "-o", `.taste-skill/tutorial/audio-${i}.aiff`, narration[i]]);
execFileSync("swift", ["scripts/canvas-tutorial/timing.swift"], { stdio: "inherit" });
const browser=await chromium.launch({executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const p=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
await p.goto('file://'+resolve('scripts/canvas-tutorial/storyboard.html'));
const timing=JSON.parse(readFileSync('.taste-skill/tutorial/timing.json'));const words=JSON.parse(readFileSync('scripts/canvas-tutorial/narration.json'));
let captions='WEBVTT\n\n'; const targets=[];
const stamp=t=>new Date(Math.round(t*1000)).toISOString().slice(11,23);
for(let i=0;i<timing.length;i++){
 await p.evaluate(i=>window.render(i),i);
 await p.locator("img").evaluateAll(async imgs=>Promise.all(imgs.map(img=>img.decode())));
 targets.push(await p.locator(".highlight").first().boundingBox());
 await p.screenshot({path:`.taste-skill/tutorial/frame-${i}.png`});
 const chunks=[];let chunk="";
 for(const word of words[i].split(" ")) {if(chunk.length+word.length>68){chunks.push(chunk);chunk="";}chunk+=(chunk?" ":"")+word;}if(chunk)chunks.push(chunk);
 let offset=0;const wordCount=words[i].split(" ").length;
 for(const part of chunks){const n=part.split(" ").length;const begin=timing[i].start+(timing[i].duration-1)*offset/wordCount;offset+=n;const end=timing[i].start+(timing[i].duration-1)*offset/wordCount;captions+=`${stamp(begin)} --> ${stamp(end)}\n${part}\n\n`;}
}
const titles=await p.evaluate(()=>window.sceneTitles);
writeFileSync('src/components/canvas/tutorial-chapters.json',JSON.stringify(timing.map((t,i)=>({title:titles[i],start:t.start})),null,2)+'\n');
await p.evaluate(()=>window.render(1));await p.locator('img').evaluateAll(async imgs=>Promise.all(imgs.map(img=>img.decode())));await p.screenshot({path:'public/help/canvas-token-poster.png'});
writeFileSync('public/help/canvas-token-captions.vtt',captions);writeFileSync('.taste-skill/tutorial/targets.json',JSON.stringify(targets));
await browser.close();console.log('Captured tutorial scenes, chapters and captions');

execFileSync("swift", ["scripts/canvas-tutorial/render.swift"], { stdio: "inherit" });
