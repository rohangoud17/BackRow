/**
 * The projector's QR code, built in the browser with `uqr`: no network call,
 * no image service, nothing sent anywhere.
 *
 * The matrix includes a 4-module quiet zone (the QR spec's minimum). The SVG
 * paints it white whatever the theme, because phone scanners need dark
 * modules on a light field with a light margin around them.
 */
import { encode } from "uqr";

/** Light margin around the code, in modules. */
export const QUIET_ZONE = 4;

export interface QrMatrix {
  /** Modules per side, quiet zone included. */
  size: number;
  /** `true` is a dark module. Rows of columns. */
  data: boolean[][];
}

/** Medium error correction: survives a smudge or glare on a projected image. */
export function qrMatrix(text: string): QrMatrix {
  const { size, data } = encode(text, { ecc: "M", border: QUIET_ZONE });
  return { size, data };
}

/**
 * One SVG path for every dark module, one rectangle per horizontal run, in
 * module units. A few hundred bytes instead of a node per module.
 */
export function qrPath({ data }: QrMatrix): string {
  let d = "";
  data.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (!row[x]) {
        x++;
        continue;
      }
      const start = x;
      while (x < row.length && row[x]) x++;
      d += `M${start} ${y}h${x - start}v1h-${x - start}z`;
    }
  });
  return d;
}
