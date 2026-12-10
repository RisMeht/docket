// Copies OpenCV.js (Apache-2.0, @techstark/opencv-js) into public/vendor so
// the homework scanner can load it with a <script> tag only when it opens.
// Bundling it is not an option: it's ~11 MB and references Node's fs.
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
const require = createRequire(import.meta.url);
const src = require.resolve("@techstark/opencv-js/dist/opencv.js");
const version = require("@techstark/opencv-js/package.json").version;
const outDir = path.join(process.cwd(), "public", "vendor");
mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, `opencv-${version}.js`);
if (!existsSync(out)) copyFileSync(src, out);
console.log(`OpenCV.js ${version} -> public/vendor/opencv-${version}.js`);
