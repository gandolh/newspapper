export type Appearance = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const APPEARANCE_KEY = "newspapper-appearance";
export const DARK_QUERY = "(prefers-color-scheme: dark)";

export const THEME_COLOR: Record<ResolvedTheme, string> = { light: "#e9e8e3", dark: "#121315" };

function isAppearance(value: unknown): value is Appearance {
  return value === "light" || value === "dark" || value === "system";
}

export function readAppearance(): Appearance {
  try {
    const stored = window.localStorage.getItem(APPEARANCE_KEY);
    return isAppearance(stored) ? stored : "light";
  } catch {
    return "light";
  }
}

export function resolveAppearance(choice: Appearance): ResolvedTheme {
  if (choice !== "system") return choice;
  try {
    return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

function paint(theme: ResolvedTheme): void {
  document.documentElement.dataset["theme"] = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme]);
}

let stopFollowing: (() => void) | null = null;

export function applyAppearance(choice: Appearance, options: { store?: boolean } = {}): void {
  stopFollowing?.();
  stopFollowing = null;
  paint(resolveAppearance(choice));
  if (options.store ?? true) {
    try {
      window.localStorage.setItem(APPEARANCE_KEY, choice);
    } catch {
      // Blocked storage: the choice lasts until the page closes.
    }
  }
  if (choice !== "system") return;
  try {
    const query = window.matchMedia(DARK_QUERY);
    const onChange = (): void => paint(resolveAppearance("system"));
    query.addEventListener("change", onChange);
    stopFollowing = () => query.removeEventListener("change", onChange);
  } catch {
    // No matchMedia: System stays as resolved.
  }
}

export function initAppearance(): void {
  applyAppearance(readAppearance(), { store: false });
}
