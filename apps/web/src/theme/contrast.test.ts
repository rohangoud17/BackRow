import { readFileSync } from "node:fs";
import { join } from "node:path";
import { composite, contrastRatio, parseColor, readTokens, type Rgba } from "./contrast";

const css = readFileSync(join(__dirname, "../styles/tokens.css"), "utf8");

/**
 * Every foreground/background pairing the screens use. Text needs 4.5:1 (all
 * of it is under 24px or under 18.66px bold, so none qualifies as "large").
 * Borders that identify a control, focus rings, status dots and icons need
 * 3:1 (WCAG 1.4.11). Translucent backgrounds sit on --surface unless noted.
 */
type Pair = [fg: string, bg: string, over?: string];

const TEXT: Pair[] = [
  ...["ink", "t2", "t3", "t4"].flatMap((t): Pair[] => [
    [t, "bg"],
    [t, "surface"],
    [t, "nsoft"],
  ]),
  ["atext", "surface"],
  ["atext", "bg"],
  ["atext2", "asoft"],
  ["atext2", "asoft", "bg"],
  ["gtext", "surface"],
  ["gtext", "gsoft"],
  ["otext", "surface"],
  ["otext", "osoft"],
  ["otext2", "osoft"],
  ["otext2", "surface"],
  ["t2", "asoft"],
  ["onprimary", "primary"],
  ["onstrong", "strong"],
  ["ondanger", "danger"],
  ["black", "warn"],
];

const NON_TEXT: Pair[] = [
  ["line3", "surface"],
  ["line3", "bg"],
  ["focus", "bg"],
  ["focus", "surface"],
  ["live", "bg"],
  ["live", "surface"],
  ["warn", "bg"],
  ["warn", "surface"],
  ...["got", "love", "funny", "interesting", "nice", "confused"].flatMap((r): Pair[] => [
    [`react-${r}`, "nsoft2"],
    [`react-${r}`, "surface"],
    [`react-${r}`, "bg"],
  ]),
];

describe.each(["br-dark", "br-light"])("%s tokens", (theme) => {
  const tokens = readTokens(css, `.${theme}`);
  const color = (name: string): Rgba => {
    if (name === "black") return parseColor("#000000");
    const v = tokens[name];
    if (!v) throw new Error(`missing --${name} in .${theme}`);
    return parseColor(v);
  };
  const ratio = ([fg, bg, over = "surface"]: Pair) => {
    const base = composite(color(over), parseColor("#ffffff"));
    const back = composite(color(bg), base);
    return contrastRatio(composite(color(fg), back), back);
  };

  test.each(TEXT)("text --%s on --%s meets 4.5:1", (...pair) => {
    expect(ratio(pair as Pair)).toBeGreaterThanOrEqual(4.5);
  });

  test.each(NON_TEXT)("non-text --%s on --%s meets 3:1", (...pair) => {
    expect(ratio(pair as Pair)).toBeGreaterThanOrEqual(3);
  });
});

describe("contrast math", () => {
  test("black on white is 21:1", () => {
    expect(contrastRatio(parseColor("#000"), parseColor("#fff"))).toBeCloseTo(21, 5);
  });
  test("translucent colors are composited first", () => {
    const grey = composite(parseColor("rgba(0, 0, 0, 0.5)"), parseColor("#ffffff"));
    expect(Math.round(grey.r)).toBe(128);
  });
  test("reads only the requested block", () => {
    expect(readTokens(".a { --x: #fff; } .b { --x: #000; }", ".b")).toEqual({ x: "#000" });
  });
});
