import { useTheme } from "../../theme/ThemeProvider";
import { IconButton } from "./Button";

/** Shows the theme you'd switch to, as the designs do. */
export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const dark = theme === "dark";
  return (
    <IconButton
      icon={dark ? "sun" : "moon"}
      label={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={toggle}
    />
  );
}
