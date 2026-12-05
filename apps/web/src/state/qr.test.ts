import jsQR from "jsqr";
import { joinLink } from "./presenterFlow";
import { QUIET_ZONE, qrMatrix, qrPath } from "./qr";

/**
 * Paint the SVG path back into pixels, the way the projector draws it: dark
 * runs on a white field. Decoding that proves the rendered code (not just
 * uqr's matrix) scans back to the link.
 */
function rasterize(path: string, size: number, scale = 6) {
  const w = size * scale;
  const px = new Uint8ClampedArray(w * w * 4).fill(255);
  for (const m of path.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
    const [x0, y0, len] = [Number(m[1]), Number(m[2]), Number(m[3])];
    for (let y = y0 * scale; y < (y0 + 1) * scale; y++) {
      for (let x = x0 * scale; x < (x0 + len) * scale; x++) {
        const i = (y * w + x) * 4;
        px[i] = px[i + 1] = px[i + 2] = 0;
      }
    }
  }
  return { px, w };
}

describe("projector QR code", () => {
  test.each([
    joinLink("https://backrow.example.pages.dev", "F4JQJM"),
    joinLink("http://localhost:4173", "ABC234"),
  ])("decodes back to the join link: %s", (url) => {
    const m = qrMatrix(url);
    const { px, w } = rasterize(qrPath(m), m.size);
    const read = jsQR(px, w, w);
    expect(read?.data).toBe(url);
  });

  test("keeps a white quiet zone of at least four modules", () => {
    const m = qrMatrix(joinLink("https://backrow.example.pages.dev", "F4JQJM"));
    expect(QUIET_ZONE).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < QUIET_ZONE; i++) {
      for (let j = 0; j < m.size; j++) {
        expect(m.data[i][j]).toBe(false);
        expect(m.data[m.size - 1 - i][j]).toBe(false);
        expect(m.data[j][i]).toBe(false);
        expect(m.data[j][m.size - 1 - i]).toBe(false);
      }
    }
  });

  test("the path only draws whole modules inside the grid", () => {
    const m = qrMatrix("https://backrow.example.pages.dev/join/F4JQJM");
    const runs = [...qrPath(m).matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)];
    expect(runs.length).toBeGreaterThan(0);
    const dark = runs.reduce((n, r) => n + Number(r[3]), 0);
    expect(dark).toBe(m.data.flat().filter(Boolean).length);
    for (const r of runs) {
      expect(r[3]).toBe(r[4]);
      expect(Number(r[1]) + Number(r[3])).toBeLessThanOrEqual(m.size);
    }
  });
});
