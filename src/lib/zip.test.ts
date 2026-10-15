import { describe, expect, it } from "vitest";
import { buildZip, crc32, safeZipName } from "./zip";

describe("zip", () => {
  it("computes the standard CRC-32", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
  it("keeps names inside the archive", () => {
    expect(safeZipName("../../etc/passwd")).toBe("_/_/etc/passwd");
    expect(safeZipName('a:b*c?.pdf')).toBe("a_b_c_.pdf");
  });
  it("writes a readable archive", async () => {
    const blob = buildZip([
      { name: "a.txt", data: new TextEncoder().encode("hello") },
      { name: "a.txt", data: new TextEncoder().encode("again") },
    ]);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const dv = new DataView(bytes.buffer);
    expect(dv.getUint32(0, true)).toBe(0x04034b50);
    expect(dv.getUint32(bytes.length - 22, true)).toBe(0x06054b50);
    expect(dv.getUint16(bytes.length - 22 + 10, true)).toBe(2);
    expect(new TextDecoder().decode(bytes)).toContain("a (2).txt");
  });
});
