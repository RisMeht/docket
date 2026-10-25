/** Accept a Canvas address or any link from Canvas, never credentials or a path as a host. */
export function canvasHost(raw: string): string {
  const value = raw.trim();
  if (!value || /\s/.test(value)) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return "";
    const host = url.hostname.toLowerCase();
    if (!host.includes(".") || !/^[a-z0-9.-]+$/.test(host) || /^\d+(\.\d+){3}$/.test(host)) return "";
    if (host.split(".").some((part) => !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(part))) return "";
    if (/\.(local|internal|localhost|lan|home|test|invalid)$/.test(host)) return "";
    return host;
  } catch {
    return "";
  }
}
