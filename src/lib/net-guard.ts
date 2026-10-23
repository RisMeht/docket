import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Docket's server fetches a few addresses that students type in: their
 * school's Canvas address and calendar (.ics) links. Without a check, an
 * address like http://169.254.169.254 or http://localhost would make the
 * server read its own internal network (SSRF). Everything a student
 * supplies goes through here first.
 */

export class UnsafeUrlError extends Error {
  status = 422;
  constructor(message = "That address isn't allowed. Use your school's public web address.") {
    super(message);
  }
}

const BLOCKED_HOSTS = /(^|\.)(localhost|local|internal|intranet|lan|home|corp|localdomain)$/i;

function privateV4(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function privateIp(ip: string): boolean {
  if (isIP(ip) === 4) return privateV4(ip);
  const v6 = ip.toLowerCase();
  if (v6.startsWith("::ffff:")) return privateIp(v6.slice(7));
  return v6 === "::" || v6 === "::1" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80") || v6.startsWith("ff");
}

/** Cheap checks that need no network: scheme, port and host name. */
export function assertPublicUrlShape(raw: string | URL, { allowHttp = false } = {}): URL {
  let url: URL;
  try {
    url = typeof raw === "string" ? new URL(raw) : raw;
  } catch {
    throw new UnsafeUrlError("That doesn't look like a web address.");
  }
  if (url.protocol !== "https:" && !(allowHttp && url.protocol === "http:")) throw new UnsafeUrlError("Use an https:// address.");
  if (url.username || url.password) throw new UnsafeUrlError();
  if (url.port && !["443", "80"].includes(url.port)) throw new UnsafeUrlError();
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!host.includes(".") && !isIP(host)) throw new UnsafeUrlError();
  if (BLOCKED_HOSTS.test(host)) throw new UnsafeUrlError();
  if (isIP(host) && privateIp(host)) throw new UnsafeUrlError();
  return url;
}

/** The full check: the shape, then every address the name resolves to. */
export async function assertPublicUrl(raw: string | URL, opts: { allowHttp?: boolean } = {}): Promise<URL> {
  const url = assertPublicUrlShape(raw, opts);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) return url;
  let addrs: { address: string }[];
  try {
    addrs = await lookup(host, { all: true });
  } catch {
    throw new UnsafeUrlError("We couldn't find that address. Check it for typos.");
  }
  if (!addrs.length || addrs.some((a) => privateIp(a.address))) throw new UnsafeUrlError();
  return url;
}
