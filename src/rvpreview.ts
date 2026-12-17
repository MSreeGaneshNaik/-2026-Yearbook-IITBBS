// Preview build only (VITE_RV_PREVIEW=1): a small bar to switch between the reveal samples and replay them.
import { replay } from "./reveal";
import "./styles/rvpreview.css";

const LOOKS = [["1", "Rise"], ["2", "Settle"], ["3", "Spine"], ["4", "Curtain"], ["5", "Focus"]] as const;
const html = document.documentElement;
// open straight at a profile with Moments photos, so every sample and the photo zoom can be tried at once
if (!location.hash) location.hash = "#m-sree-ganesh";
html.dataset.rv = new URLSearchParams(location.search).get("rv") ?? "1";

const bar = document.createElement("div");
bar.className = "rvp";
bar.innerHTML = `${LOOKS.map(([k, n]) => `<button type="button" data-rv="${k}"><b>${k}</b>${n}</button>`).join("")}
<i></i><button type="button" data-x="replay">Replay</button>`;
document.documentElement.append(bar); // outside body: the intro transforms body, which would pin a fixed bar to it

const sync = () => { for (const b of bar.querySelectorAll<HTMLElement>("[data-rv]")) b.setAttribute("aria-pressed", String(b.dataset.rv === html.dataset.rv)); };
const again = () => { for (const s of document.querySelectorAll(".reader .slot")) replay(s); };
sync();
bar.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("button");
  if (!b) return;
  if (b.dataset.rv) { html.dataset.rv = b.dataset.rv; sync(); again(); }
  else if (b.dataset.x === "replay") again();
});
