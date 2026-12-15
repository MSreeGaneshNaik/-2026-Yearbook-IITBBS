// Light/dark state. The pre-paint boot script (theme-boot.ts) applies the stored choice before first paint;
// this module owns changes after that and tells subscribers (the UI, the physics pile) about them.
export type Theme = "light" | "dark";
export const THEME_KEY = "yb-theme";

export interface ThemeEnv { storage?: Pick<Storage, "getItem" | "setItem"> | null; prefersDark?: () => boolean; apply?: (t: Theme) => void }

export function readTheme(env: ThemeEnv): Theme {
  let t: string | null = null;
  try { t = env.storage?.getItem(THEME_KEY) ?? null; } catch { /* storage blocked */ }
  return t === "dark" || t === "light" ? t : env.prefersDark?.() ? "dark" : "light";
}

export function createTheme(env: ThemeEnv) {
  let current = readTheme(env);
  const subs = new Set<(t: Theme) => void>();
  env.apply?.(current);
  const set = (t: Theme) => {
    if (t !== "light" && t !== "dark") return;
    current = t;
    try { env.storage?.setItem(THEME_KEY, t); } catch { /* private mode */ }
    env.apply?.(t);
    for (const f of subs) f(t);
  };
  return {
    get: () => current,
    set,
    toggle: () => set(current === "dark" ? "light" : "dark"),
    subscribe(f: (t: Theme) => void) { subs.add(f); return () => { subs.delete(f); }; },
  };
}
export type ThemeStore = ReturnType<typeof createTheme>;

/** Browser wiring: data-theme on <html> plus the theme-color meta. */
export function browserTheme(colors: Record<Theme, string> = { light: "#e7e5e1", dark: "#0b0b0b" }) {
  return createTheme({
    storage: (() => { try { return localStorage; } catch { return null; } })(),
    prefersDark: () => matchMedia("(prefers-color-scheme: dark)").matches,
    apply: (t) => {
      document.documentElement.dataset.theme = t;
      document.querySelector("meta[name=theme-color]")?.setAttribute("content", colors[t]);
    },
  });
}
