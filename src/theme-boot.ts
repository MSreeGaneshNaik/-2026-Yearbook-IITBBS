// Runs before first paint so the page never flashes the wrong theme.
try {
  const t = localStorage.getItem("yb-theme");
  document.documentElement.dataset.theme = t === "dark" || t === "light" ? t : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
} catch { /* storage blocked */ }

// Pages cannot send a frame-ancestors header, so refuse to render inside another site's frame (clickjacking).
// The claude.ai preview build sets VITE_EMBED=1; the Pages build never does.
if (import.meta.env.VITE_EMBED !== "1" && window.top !== window.self) {
  document.documentElement.setAttribute("data-framed", "");
  try { window.top!.location.href = window.location.href; } catch { /* cross-origin top: stay hidden */ }
}
