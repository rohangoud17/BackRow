import { loadTheme, saveTheme, themeClass } from "./theme";

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("theme preference", () => {
  test("defaults to dark, and anything unexpected is dark", () => {
    const s = memory();
    expect(loadTheme("k", s)).toBe("dark");
    s.setItem("k", "purple");
    expect(loadTheme("k", s)).toBe("dark");
    expect(loadTheme("k", undefined)).toBe("dark");
  });

  test("round-trips light", () => {
    const s = memory();
    saveTheme("k", "light", s);
    expect(loadTheme("k", s)).toBe("light");
  });

  test("blocked storage doesn't throw", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(loadTheme("k", blocked)).toBe("dark");
    expect(() => saveTheme("k", "light", blocked)).not.toThrow();
  });

  test("maps to the token classes", () => {
    expect(themeClass("dark")).toBe("br-dark");
    expect(themeClass("light")).toBe("br-light");
  });
});
