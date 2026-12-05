/**
 * Theme preference: dark by default (the "mission control" look), light on
 * request. Saved in localStorage; it's a display preference, not a secret.
 * The projector keeps its own value, since it's usually a different screen.
 */
export type Theme = "dark" | "light";

export const THEME_KEY = "backrow.theme";
export const PROJECTOR_THEME_KEY = "backrow.theme.projector";

export const themeClass = (t: Theme): string => (t === "dark" ? "br-dark" : "br-light");

export function loadTheme(key: string, storage: Pick<Storage, "getItem"> | undefined): Theme {
  try {
    return storage?.getItem(key) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function saveTheme(key: string, theme: Theme, storage: Pick<Storage, "setItem"> | undefined): void {
  try {
    storage?.setItem(key, theme);
  } catch {
    // Storage blocked: the choice lasts until reload.
  }
}
