import { describe, expect, it } from "vitest";
import { Readable } from "node:stream";
import { assertPublicUrlShape, privateIp, UnsafeUrlError } from "@/lib/net-guard";
import { makeGuardedLookup, safeFetch, MaterialFetchError, type Transport, type TransportResponse } from "@/lib/material/safe-fetch";

const body = (text: string | Buffer) => Readable.from([Buffer.from(text)]);
const ok = (text: string, headers: Record<string, string> = {}): TransportResponse => ({ status: 200, headers: { "content-type": "text/plain", ...headers }, body: body(text) });
const redirect = (location: string, status = 302): TransportResponse => ({ status, headers: { location }, body: body("") });

/** A fake network: answers by URL and records what was asked. */
function fakeNet(routes: Record<string, () => TransportResponse | Promise<TransportResponse>>) {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const transport: Transport = async (url, headers) => {
    calls.push({ url: url.toString(), headers });
    const route = routes[url.toString()];
    if (!route) throw new Error(`no route for ${url}`);
    return route();
  };
  return { transport, calls };
}

describe("SSRF: addresses", () => {
  it("blocks loopback, private, link-local, metadata and reserved addresses", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.100.100.200", "0.0.0.0", "224.0.0.1", "::1", "::", "fd00:ec2::254", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:a9fe:a9fe", "64:ff9b::a9fe:a9fe", "2002:7f00:1::", "not-an-ip"]) {
      expect(privateIp(ip), ip).toBe(true);
    }
  });
  it("allows ordinary public addresses", () => {
    for (const ip of ["8.8.8.8", "142.250.80.46", "2607:f8b0:4005:80b::200e", "2001:4860:4860::8888"]) expect(privateIp(ip), ip).toBe(false);
  });
  it("refuses bad URLs before any network", () => {
    const bad = [
      "http://localhost/x", "http://127.0.0.1/", "http://[::1]/", "http://169.254.169.254/latest/meta-data/", "http://metadata.google.internal/",
      "http://2130706433/", "http://0x7f.1/", "http://intranet/", "ftp://example.com/file", "file:///etc/passwd", "gopher://example.com",
      "http://user:pass@example.com/", "http://example.com:8080/", "http://[::ffff:7f00:1]/",
    ];
    for (const url of bad) expect(() => assertPublicUrlShape(url, { allowHttp: true }), url).toThrow(UnsafeUrlError);
    expect(assertPublicUrlShape("https://example.com/page", { allowHttp: true }).hostname).toBe("example.com");
    expect(assertPublicUrlShape("http://example.com/page", { allowHttp: true }).protocol).toBe("http:");
  });
});

describe("SSRF: DNS checked at connect time", () => {
  const lookupWith = (addresses: { address: string; family: number }[]) =>
    makeGuardedLookup((_host, cb) => cb(null, addresses));
  const run = (lookup: ReturnType<typeof lookupWith>, all: boolean) =>
    new Promise<{ err: unknown; value: unknown }>((resolve) => (lookup as unknown as (h: string, o: object, cb: (e: unknown, v?: unknown) => void) => void)("evil.example", { all }, (err, value) => resolve({ err, value })));

  it("refuses a name that resolves to a private address (DNS rebinding)", async () => {
    const { err } = await run(lookupWith([{ address: "127.0.0.1", family: 4 }]), true);
    expect(err).toBeInstanceOf(UnsafeUrlError);
  });
  it("refuses when any one of several addresses is private", async () => {
    const { err } = await run(lookupWith([{ address: "93.184.216.34", family: 4 }, { address: "10.0.0.5", family: 4 }]), false);
    expect(err).toBeInstanceOf(UnsafeUrlError);
  });
  it("passes public addresses through", async () => {
    const { err, value } = await run(lookupWith([{ address: "93.184.216.34", family: 4 }]), true);
    expect(err).toBeNull();
    expect(value).toEqual([{ address: "93.184.216.34", family: 4 }]);
  });
});

describe("safeFetch", () => {
  it("follows up to 3 redirects and returns the final body", async () => {
    const net = fakeNet({
      "https://a.example/1": () => redirect("https://a.example/2"),
      "https://a.example/2": () => redirect("/3", 301),
      "https://a.example/3": () => redirect("https://b.example/4", 307),
      "https://b.example/4": () => ok("hello"),
    });
    const res = await safeFetch("https://a.example/1", { transport: net.transport });
    expect(res.bytes.toString()).toBe("hello");
    expect(res.url).toBe("https://b.example/4");
  });
  it("stops after 3 redirects", async () => {
    const net = fakeNet({
      "https://a.example/1": () => redirect("https://a.example/2"),
      "https://a.example/2": () => redirect("https://a.example/3"),
      "https://a.example/3": () => redirect("https://a.example/4"),
      "https://a.example/4": () => redirect("https://a.example/5"),
      "https://a.example/5": () => ok("too far"),
    });
    await expect(safeFetch("https://a.example/1", { transport: net.transport })).rejects.toMatchObject({ reason: "redirects" });
    expect(net.calls).toHaveLength(4);
  });
  it("checks every redirect: a hop to a private or metadata address is blocked", async () => {
    for (const target of ["http://169.254.169.254/latest/meta-data/", "http://127.0.0.1:80/admin", "http://localhost/", "file:///etc/passwd"]) {
      const net = fakeNet({ "https://a.example/go": () => redirect(target) });
      await expect(safeFetch("https://a.example/go", { transport: net.transport })).rejects.toMatchObject({ reason: "blocked" });
      expect(net.calls).toHaveLength(1);
    }
  });
  it("refuses a blocked address without touching the network", async () => {
    const net = fakeNet({});
    await expect(safeFetch("http://10.0.0.1/", { transport: net.transport })).rejects.toBeInstanceOf(MaterialFetchError);
    expect(net.calls).toHaveLength(0);
  });
  it("sends the Canvas token only to Canvas, never to where it redirects", async () => {
    const net = fakeNet({
      "https://school.instructure.com/files/1/download": () => redirect("https://files.example-cdn.com/abc"),
      "https://files.example-cdn.com/abc": () => ok("file"),
    });
    await safeFetch("https://school.instructure.com/files/1/download", { transport: net.transport, auth: { origin: "https://school.instructure.com", value: "Bearer secret" } });
    expect(net.calls[0].headers.Authorization).toBe("Bearer secret");
    expect(net.calls[1].headers.Authorization).toBeUndefined();
  });
  it("refuses a file whose declared size is over the cap", async () => {
    const net = fakeNet({ "https://a.example/big": () => ({ status: 200, headers: { "content-length": String(11 * 1024 * 1024) }, body: body("x") }) });
    await expect(safeFetch("https://a.example/big", { transport: net.transport, maxBytes: 10 * 1024 * 1024 })).rejects.toMatchObject({ reason: "too_big" });
  });
  it("stops reading once a body without a size passes the cap", async () => {
    const chunk = Buffer.alloc(64 * 1024, 1);
    const net = fakeNet({ "https://a.example/stream": () => ({ status: 200, headers: {}, body: Readable.from(Array.from({ length: 40 }, () => chunk)) }) });
    await expect(safeFetch("https://a.example/stream", { transport: net.transport, maxBytes: 1024 * 1024 })).rejects.toMatchObject({ reason: "too_big" });
  });
  it("times out a server that never answers", async () => {
    const net = fakeNet({ "https://a.example/slow": () => new Promise<TransportResponse>(() => {}) });
    const started = Date.now();
    await expect(safeFetch("https://a.example/slow", { transport: net.transport, timeoutMs: 80 })).rejects.toMatchObject({ reason: "timeout" });
    expect(Date.now() - started).toBeLessThan(2000);
  });
  it("times out a body that trickles forever", async () => {
    async function* trickle() {
      yield Buffer.from("a");
      await new Promise(() => {});
    }
    const net = fakeNet({ "https://a.example/trickle": () => ({ status: 200, headers: {}, body: Readable.from(trickle()) }) });
    await expect(safeFetch("https://a.example/trickle", { transport: net.transport, timeoutMs: 80 })).rejects.toMatchObject({ reason: "timeout" });
  });
  it("honours an outer deadline", async () => {
    const net = fakeNet({ "https://a.example/slow": () => new Promise<TransportResponse>(() => {}) });
    const outer = new AbortController();
    setTimeout(() => outer.abort(), 50);
    await expect(safeFetch("https://a.example/slow", { transport: net.transport, timeoutMs: 5000, signal: outer.signal })).rejects.toMatchObject({ reason: "timeout" });
  });
  it("reports HTTP errors with their status", async () => {
    const net = fakeNet({ "https://a.example/private": () => ({ status: 403, headers: {}, body: body("no") }) });
    await expect(safeFetch("https://a.example/private", { transport: net.transport })).rejects.toMatchObject({ reason: "http", status: 403 });
  });
});
