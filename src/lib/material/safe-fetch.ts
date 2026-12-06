import http from "node:http";
import https from "node:https";
import zlib from "node:zlib";
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import type { LookupFunction } from "node:net";
import type { Readable } from "node:stream";
import { assertPublicUrlShape, privateIp, UnsafeUrlError } from "@/lib/net-guard";
import { MAX_REDIRECTS, SOURCE_TIMEOUT_MS, MAX_FILE_BYTES } from "@/lib/material/limits";

/*
 * Server-only. Fetches a link a teacher or student put in front of Docket
 * without letting it reach Docket's own network (SSRF):
 *  - only http and https, ports 80 and 443, no user:pass@ in the address
 *  - the host name is checked before connecting, and every address it
 *    resolves to is checked AT CONNECT TIME (a custom DNS lookup), so a name
 *    that resolves to a public address for the check and a private one for
 *    the connection (DNS rebinding) is refused too
 *  - redirects are followed by hand, each hop checked again, at most 3
 *  - one deadline for the whole fetch, and a byte cap counted while reading
 *  - an Authorization header only ever goes to the origin it was meant for
 * Bodies are returned to the caller and never logged or stored.
 */

export type FetchFailure = "blocked" | "timeout" | "too_big" | "http" | "redirects" | "network";

export class MaterialFetchError extends Error {
  constructor(public reason: FetchFailure, message?: string, public status?: number) {
    super(message ?? reason);
    this.name = "MaterialFetchError";
  }
}

export type TransportResponse = {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: AsyncIterable<Uint8Array> & { destroy?: (err?: Error) => void };
};
/** Opens one request (no redirects). Swappable so tests need no network. */
export type Transport = (url: URL, headers: Record<string, string>, signal: AbortSignal) => Promise<TransportResponse>;

type Resolver = (host: string, cb: (err: NodeJS.ErrnoException | null, addresses: LookupAddress[]) => void) => void;
const systemResolver: Resolver = (host, cb) => dnsLookup(host, { all: true, verbatim: true }, cb);

/** A DNS lookup for http(s).request that refuses private addresses. */
export function makeGuardedLookup(resolve: Resolver = systemResolver): LookupFunction {
  return ((hostname: string, options: { all?: boolean; family?: number }, callback: (...args: unknown[]) => void) => {
    resolve(hostname, (err, addresses) => {
      if (err) return callback(err);
      const wanted = options?.family === 4 || options?.family === 6 ? addresses.filter((a) => a.family === options.family) : addresses;
      if (!wanted.length || wanted.some((a) => privateIp(a.address))) return callback(new UnsafeUrlError());
      if (options?.all) return callback(null, wanted);
      callback(null, wanted[0].address, wanted[0].family);
    });
  }) as LookupFunction;
}

const guardedLookup = makeGuardedLookup();

const nodeTransport: Transport = (url, headers, signal) =>
  new Promise((resolve, reject) => {
    const mod = url.protocol === "https:" ? https : http;
    const req = mod.request(url, { method: "GET", headers, lookup: guardedLookup, signal, agent: false }, (res) => {
      resolve({ status: res.statusCode ?? 0, headers: res.headers, body: res });
    });
    req.on("error", reject);
    req.end();
  });

const header = (h: TransportResponse["headers"], name: string): string => {
  const v = h[name];
  return Array.isArray(v) ? v[0] ?? "" : v ?? "";
};

function decoded(res: TransportResponse): AsyncIterable<Uint8Array> {
  const enc = header(res.headers, "content-encoding").toLowerCase().trim();
  const body = res.body as unknown as Readable;
  if (enc === "gzip" || enc === "x-gzip") return body.pipe(zlib.createGunzip());
  if (enc === "deflate") return body.pipe(zlib.createInflate());
  if (enc === "br") return body.pipe(zlib.createBrotliDecompress());
  return res.body;
}

export type FetchedBody = { url: string; status: number; contentType: string; bytes: Buffer; disposition: string };

export type SafeFetchOptions = {
  /** Sent only while the request stays on this origin. */
  auth?: { origin: string; value: string };
  accept?: string;
  maxBytes?: number;
  timeoutMs?: number;
  maxRedirects?: number;
  /** An outer deadline (the whole request's), on top of this one's own. */
  signal?: AbortSignal;
  transport?: Transport;
};

const REDIRECT = new Set([301, 302, 303, 307, 308]);

/** Fetches `raw` with every SSRF check, following up to 3 redirects. */
export async function safeFetch(raw: string | URL, opts: SafeFetchOptions = {}): Promise<FetchedBody> {
  const transport = opts.transport ?? nodeTransport;
  const maxBytes = opts.maxBytes ?? MAX_FILE_BYTES;
  const maxRedirects = opts.maxRedirects ?? MAX_REDIRECTS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new MaterialFetchError("timeout")), opts.timeoutMs ?? SOURCE_TIMEOUT_MS);
  const onOuterAbort = () => controller.abort(new MaterialFetchError("timeout"));
  if (opts.signal?.aborted) onOuterAbort();
  opts.signal?.addEventListener("abort", onOuterAbort, { once: true });
  const aborted = () => new Promise<never>((_, reject) => {
    if (controller.signal.aborted) reject(new MaterialFetchError("timeout"));
    controller.signal.addEventListener("abort", () => reject(new MaterialFetchError("timeout")), { once: true });
  });
  try {
    let url: URL;
    try {
      url = assertPublicUrlShape(raw, { allowHttp: true });
    } catch {
      throw new MaterialFetchError("blocked");
    }
    for (let hop = 0; ; hop++) {
      const headers: Record<string, string> = {
        "User-Agent": "DocketBot/1.0 (+https://docketplanner.me; reads assignment material on a student's request)",
        Accept: opts.accept ?? "*/*",
        "Accept-Encoding": "gzip, deflate, br",
      };
      if (opts.auth && url.origin === opts.auth.origin) headers.Authorization = opts.auth.value;
      let res: TransportResponse;
      try {
        res = await Promise.race([transport(url, headers, controller.signal), aborted()]);
      } catch (err) {
        if (err instanceof MaterialFetchError) throw err;
        if (err instanceof UnsafeUrlError || (err as { cause?: unknown })?.cause instanceof UnsafeUrlError) throw new MaterialFetchError("blocked");
        if (controller.signal.aborted) throw new MaterialFetchError("timeout");
        throw new MaterialFetchError("network");
      }
      if (REDIRECT.has(res.status)) {
        res.body.destroy?.();
        const location = header(res.headers, "location");
        if (!location) throw new MaterialFetchError("http", "Redirect without a location", res.status);
        if (hop >= maxRedirects) throw new MaterialFetchError("redirects");
        try {
          url = assertPublicUrlShape(new URL(location, url), { allowHttp: true });
        } catch {
          throw new MaterialFetchError("blocked");
        }
        continue;
      }
      if (res.status < 200 || res.status >= 300) {
        res.body.destroy?.();
        throw new MaterialFetchError("http", `HTTP ${res.status}`, res.status);
      }
      const declared = Number(header(res.headers, "content-length"));
      if (Number.isFinite(declared) && declared > maxBytes) {
        res.body.destroy?.();
        throw new MaterialFetchError("too_big");
      }
      const chunks: Buffer[] = [];
      let size = 0;
      const read = (async () => {
        for await (const chunk of decoded(res)) {
          size += chunk.byteLength;
          if (size > maxBytes) {
            res.body.destroy?.();
            throw new MaterialFetchError("too_big");
          }
          chunks.push(Buffer.from(chunk));
        }
      })();
      try {
        await Promise.race([read, aborted()]);
      } catch (err) {
        res.body.destroy?.();
        read.catch(() => {});
        if (err instanceof MaterialFetchError) throw err;
        throw new MaterialFetchError(controller.signal.aborted ? "timeout" : "network");
      }
      return {
        url: url.toString(),
        status: res.status,
        contentType: header(res.headers, "content-type").split(";")[0].trim().toLowerCase(),
        disposition: header(res.headers, "content-disposition"),
        bytes: Buffer.concat(chunks),
      };
    }
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", onOuterAbort);
  }
}
