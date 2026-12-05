import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { loadTheme, saveTheme, themeClass, THEME_KEY, type Theme } from "./theme";

interface ThemeValue {
  theme: Theme;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeValue>({ theme: "dark", toggle: () => {} });

const storage = (): Storage | undefined => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
};

/**
 * Puts the theme class on <html>, so the page background, scrollbars and
 * form controls (color-scheme) follow it, and keeps the browser's
 * theme-color in step.
 */
export function ThemeProvider({ storageKey = THEME_KEY, children }: { storageKey?: string; children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => loadTheme(storageKey, storage()));

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("br-dark", "br-light");
    root.classList.add(themeClass(theme));
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#000000" : "#ffffff");
  }, [theme]);

  const toggle = useCallback(() => {
    setTheme((t) => {
      const next = t === "dark" ? "light" : "dark";
      saveTheme(storageKey, next, storage());
      return next;
    });
  }, [storageKey]);

  const value = useMemo(() => ({ theme, toggle }), [theme, toggle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = (): ThemeValue => useContext(ThemeContext);
