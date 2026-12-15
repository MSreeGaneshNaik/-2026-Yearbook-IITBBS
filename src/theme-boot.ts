// Runs before first paint so the page never flashes the wrong theme.
import { readTheme } from "./core/theme";
document.documentElement.dataset.theme = readTheme({
  storage: (() => { try { return localStorage; } catch { return null; } })(),
  prefersDark: () => matchMedia("(prefers-color-scheme: dark)").matches,
});

// Pages cannot send a frame-ancestors header, so refuse to render inside another site's frame (clickjacking).
// The claude.ai preview build sets VITE_EMBED=1; the Pages build never does.
if (import.meta.env.VITE_EMBED !== "1" && window.top !== window.self) {
  document.documentElement.setAttribute("data-framed", "");
  try { window.top!.location.href = window.location.href; } catch { /* cross-origin top: stay hidden */ }
}
