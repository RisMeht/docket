// HTTPS in front of the local production server (port 3009) so Safari in the
// simulator keeps Docket's Secure session cookie. Recording only.
// node scripts/https-proxy.mjs <cert-dir>   -> https://localhost:3443
import https from "node:https";
import http from "node:http";
import { readFileSync } from "node:fs";
import path from "node:path";
const dir = process.argv[2];
https.createServer({ key: readFileSync(path.join(dir, "leaf.key")), cert: readFileSync(path.join(dir, "leaf.crt")) }, (req, res) => {
  const up = http.request({ host: "127.0.0.1", port: 3009, path: req.url, method: req.method, headers: { ...req.headers, "x-forwarded-proto": "https" } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  up.on("error", () => { res.writeHead(502); res.end(); });
  req.pipe(up);
}).listen(3443, () => console.log("https://localhost:3443"));
