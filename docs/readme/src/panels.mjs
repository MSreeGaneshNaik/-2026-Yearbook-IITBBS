// README panels in the site's H (light) and J (dark) styles. Each panel is plain HTML rendered by render.mjs.
const T = {
  light: { bg: "#e7e5e1", card: "#f4f3f0", ink: "#161616", mute: "#6a665f", deep: "#1d1d1b", deepInk: "#ece8e0", gold: "#8a7550", pill: "#dcd9d3", line: "rgba(22,22,22,.08)", k: "l" },
  dark: { bg: "#121211", card: "#1d1d1b", ink: "#ece8e0", mute: "#8f8a80", deep: "#c9b99a", deepInk: "#161616", gold: "#c9b99a", pill: "#2a2927", line: "rgba(236,232,224,.08)", k: "d" },
};
const ORANGE = "#e8562a";

const page = (t, w, h, body) => {
  const p = T[t];
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:M;src:url(font.woff2);font-weight:200 800}
*{box-sizing:border-box;margin:0;corner-shape:squircle}
html,body{width:${w}px;height:${h}px;overflow:hidden}
body{font-family:M,system-ui,sans-serif;background:${p.bg};color:${p.ink};-webkit-font-smoothing:antialiased}
.cap{font-size:15px;letter-spacing:.2em;text-transform:uppercase;font-weight:600;color:${p.mute}}
.wide{font-weight:250;letter-spacing:.04em;text-transform:uppercase;line-height:.92}
.lede{font-size:23px;line-height:1.5;color:${p.mute};max-width:560px}
.pill{display:inline-flex;align-items:center;gap:10px;height:50px;padding:0 24px;border-radius:999px;background:${p.pill};font-size:14px;letter-spacing:.16em;text-transform:uppercase;font-weight:600;white-space:nowrap}
.dot{width:10px;height:10px;border-radius:50%;corner-shape:round;background:${ORANGE};display:inline-block}
.card{background:${p.card};border-radius:52px;position:relative;overflow:hidden}
.deep{background:${p.deep};color:${p.deepInk}}
.deep .cap{color:inherit;opacity:.65}
.ball{corner-shape:round;position:absolute;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff,#d9d6d0 28%,#8d8a84 66%,#3d3b38 92%,#bdbab4);box-shadow:0 30px 50px rgba(0,0,0,.28),inset 0 -6px 14px rgba(255,255,255,.35);display:flex;align-items:center;justify-content:center;font-weight:250;color:#2b2a28}
.frame{position:absolute;border-radius:30px;overflow:hidden;background:${p.bg};box-shadow:0 40px 80px rgba(0,0,0,${t === "dark" ? ".55" : ".2"}),0 0 0 1px ${p.line}}
.frame img{display:block;width:100%}
.bar{height:44px;display:flex;align-items:center;gap:8px;padding:0 20px;background:${p.card}}
.bar i{width:12px;height:12px;border-radius:50%;corner-shape:round;background:${p.pill}}
.bar span{margin-left:16px;flex:1;height:26px;border-radius:999px;background:${p.pill};font-size:12px;color:${p.mute};display:flex;align-items:center;padding-left:16px;letter-spacing:.02em}
.phone{position:absolute;border-radius:56px;padding:12px;background:${t === "dark" ? "#2a2927" : "#1b1b1a"};box-shadow:0 40px 70px rgba(0,0,0,.3)}
.phone img{display:block;width:100%;border-radius:44px}
</style></head><body>${body}</body></html>`;
};
const browser = (src, css, url = "msreeganeshnaik.github.io/-2026-Yearbook-IITBBS") =>
  `<div class="frame" style="${css}"><div class="bar"><i></i><i></i><i></i><span>${url}</span></div><img src="${src}"></div>`;
const phone = (src, css) => `<div class="phone" style="${css}"><img src="${src}"></div>`;

export const panels = {
  hero: { w: 1600, h: 820, html: (t) => { const p = T[t]; return page(t, 1600, 820, `
<div style="position:absolute;inset:36px;display:grid;grid-template-columns:820px 1fr;gap:20px">
  <div class="card" style="padding:64px 68px;display:flex;flex-direction:column;justify-content:space-between">
    <p class="cap"><span class="dot"></span>&nbsp;&nbsp;IIT Bhubaneswar · The yearbook</p>
    <div>
      <h1 class="wide" style="font-size:132px">Class of<br>2026</h1>
      <p class="lede" style="margin-top:34px">Every page of the batch, opened as a 3D book. Throw a classmate&#39;s photo across the screen. Find anyone in one keystroke.</p>
    </div>
    <div style="display:flex;gap:12px"><span class="pill">199 pages</span><span class="pill">11 branches</span><span class="pill">4 programs</span></div>
  </div>
  <div class="card" style="background:radial-gradient(120% 100% at 50% 0%,${p.card},${p.bg})">
    ${browser(`shots/land-${p.k}.png`, "left:40px;top:64px;width:780px;transform:rotate(-2deg)")}
    <div class="ball" style="width:118px;height:118px;left:600px;top:540px;font-size:62px">2</div>
    <div class="ball" style="width:86px;height:86px;left:28px;top:610px;font-size:44px">6</div>
  </div>
</div>`); } },

  book: { w: 1600, h: 760, html: (t) => { const p = T[t]; return page(t, 1600, 760, `
<div style="position:absolute;inset:36px;display:grid;grid-template-columns:1fr 470px;gap:20px">
  <div class="card">${browser(`shots/book-${p.k}.png`, "left:50px;top:50px;width:980px")}</div>
  <div class="card deep" style="padding:52px 50px;display:flex;flex-direction:column;justify-content:space-between">
    <p class="cap">The book</p>
    <div><p class="wide" style="font-size:64px">Tap.<br>It opens.</p>
    <p style="font-size:21px;line-height:1.5;margin-top:26px;opacity:.75">A real 3D yearbook on springs. The cover swings open to the introduction, the rules of the book and the contents. It leans toward your cursor.</p></div>
    <span class="pill" style="align-self:flex-start;background:rgba(127,127,127,.18);color:inherit">CSS 3D · spring physics</span>
  </div>
</div>`); } },

  profiles: { w: 1600, h: 980, html: (t) => { const p = T[t]; return page(t, 1600, 980, `
<div style="position:absolute;inset:36px;display:grid;grid-template-columns:470px 1fr;gap:20px">
  <div class="card" style="padding:52px 50px;display:flex;flex-direction:column;justify-content:space-between">
    <p class="cap">Profiles on a phone</p>
    <div><p class="wide" style="font-size:64px">Mist,<br>then<br>graphite.</p>
    <p class="lede" style="font-size:21px;margin-top:26px">Each student opens as a misty portrait card. Tap <b style="color:${p.ink};font-weight:600">Read the page</b> and it morphs into the graphite and champagne reading view.</p></div>
    <div style="display:flex;gap:10px"><span class="pill">Design H</span><span class="pill" style="background:#1d1d1b;color:#c9b99a">Design J</span></div>
  </div>
  <div class="card" style="background:radial-gradient(90% 90% at 50% 20%,${p.card},${p.bg})">
    ${phone("shots/ph-home.png", "left:44px;top:70px;width:300px;transform:rotate(-4deg)")}
    ${phone("shots/ph-h.png", "left:370px;top:46px;width:310px")}
    <div style="position:absolute;left:692px;top:400px;width:60px;height:60px;border-radius:50%;corner-shape:round;background:${ORANGE};color:#fff;display:flex;align-items:center;justify-content:center;font-size:30px">→</div>
    ${phone("shots/ph-j.png", "left:766px;top:70px;width:300px;transform:rotate(3deg)")}
  </div>
</div>`); } },

  desktop: { w: 1600, h: 900, html: (t) => { const p = T[t]; return page(t, 1600, 900, `
<div style="position:absolute;inset:36px" class="card">
  ${browser(`shots/desk-${p.k}.png`, "left:56px;top:56px;width:1100px")}
  <div class="card deep" style="position:absolute;right:46px;bottom:46px;width:430px;padding:44px 42px;border-radius:44px">
    <p class="cap">Profiles on a desktop</p>
    <p class="wide" style="font-size:52px;margin-top:22px">All of it,<br>at once.</p>
    <p style="font-size:19px;line-height:1.5;margin-top:20px;opacity:.75">No read button on a big screen. The portrait sits left; every answer, the branch object and the printed page fill a bento grid on the right.</p>
  </div>
</div>`); } },

  search: { w: 1600, h: 720, html: (t) => { const p = T[t]; return page(t, 1600, 720, `
<div style="position:absolute;inset:36px;display:grid;grid-template-columns:470px 1fr;gap:20px">
  <div class="card" style="padding:52px 50px;display:flex;flex-direction:column;justify-content:space-between">
    <p class="cap">Search</p>
    <div><p class="wide" style="font-size:64px">Press<br><span style="display:inline-flex;width:84px;height:84px;border-radius:24px;background:${p.pill};align-items:center;justify-content:center;font-size:48px;font-weight:400;vertical-align:middle">/</span></p>
    <p class="lede" style="font-size:21px;margin-top:26px">Names, nicknames, branches and every word of every answer, ranked as you type. Searching “batman” finds the right person.</p></div>
    <span class="pill" style="align-self:flex-start">Under 1 ms · offline</span>
  </div>
  <div class="card">${browser(`shots/search-${p.k}.png`, "left:50px;top:50px;width:1000px")}</div>
</div>`); } },

  live: { w: 1600, h: 600, html: (t) => { const p = T[t];
    const node = (n, title, sub, deep) => `<div class="card${deep ? " deep" : ""}" style="padding:36px 34px;border-radius:40px;display:flex;flex-direction:column;justify-content:space-between;height:260px"><p class="cap">${n}</p><div><p style="font-size:30px;font-weight:400;line-height:1.15">${title}</p><p style="font-size:17px;margin-top:10px;${deep ? "opacity:.7" : `color:${p.mute}`}">${sub}</p></div></div>`;
    const arrow = `<div style="align-self:center;width:46px;height:46px;border-radius:50%;corner-shape:round;background:${ORANGE};color:#fff;display:flex;align-items:center;justify-content:center;font-size:24px">→</div>`;
    return page(t, 1600, 600, `
<div style="position:absolute;inset:36px;display:flex;flex-direction:column;gap:20px">
  <div class="card" style="padding:40px 50px;display:flex;justify-content:space-between;align-items:flex-end"><p class="wide" style="font-size:58px">Add a page.<br>See it live.</p><p class="lede" style="font-size:20px;text-align:right">No GitHub, no app. Students fill one form;<br>approved pages reach the site in about five minutes.</p></div>
  <div style="display:grid;grid-template-columns:1fr auto 1fr auto 1fr auto 1fr;gap:16px">
    ${node("Step 1", "Google Form", "Signed in with the institute email")}${arrow}
    ${node("Step 2", "Response sheet", "The owner types yes to approve")}${arrow}
    ${node("Step 3", "Public tab", "Phone and Gmail never leave the sheet")}${arrow}
    ${node("Step 4", "The yearbook", "Fetched, cleaned, shown", true)}
  </div>
</div>`); } },

  stack: { w: 1600, h: 560, html: (t) => { const p = T[t];
    const cell = (cap, big, sub, extra = "") => `<div class="card" style="padding:38px 38px;border-radius:44px;display:flex;flex-direction:column;justify-content:space-between;${extra}"><p class="cap">${cap}</p><div><p class="wide" style="font-size:54px">${big}</p><p style="font-size:17px;line-height:1.45;margin-top:12px;color:${p.mute}">${sub}</p></div></div>`;
    return page(t, 1600, 560, `
<div style="position:absolute;inset:36px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:1fr 1fr;gap:20px">
  <div class="card deep" style="grid-row:span 2;padding:44px 42px;border-radius:44px;display:flex;flex-direction:column;justify-content:space-between"><p class="cap">Locked down</p><div><p class="wide" style="font-size:46px">One owner.<br>No backend.</p><p style="font-size:18px;line-height:1.5;margin-top:18px;opacity:.75">Static files only. Strict content policy, text-only rendering, pinned actions, CODEOWNERS on every file.</p></div></div>
  ${cell("Physics", "44 KB", "Rust compiled to WebAssembly, no dependencies")}
  ${cell("Frame rate", "90 fps", "Adaptive quality keeps it above 60")}
  ${cell("Front end", "0 deps", "TypeScript and Vite, no framework")}
  ${cell("Order", "B.Tech → M.Sc", "Then branch, then name", "grid-column:span 2")}
  ${cell("Themes", "Two moods", "Animated switch, both designed")}
</div>`); } },

  footer: { w: 1600, h: 380, html: (t) => { const p = T[t]; return page(t, 1600, 380, `
<div class="card" style="position:absolute;inset:36px;padding:0 70px;display:flex;align-items:center;justify-content:space-between">
  <p class="wide" style="font-size:96px">Four years.<br>One batch.</p>
  <div style="text-align:right"><p class="cap"><span class="dot"></span>&nbsp;&nbsp;Class of 2026</p><p style="font-size:22px;color:${p.mute};margin-top:14px">IIT Bhubaneswar · Argul</p></div>
  <div class="ball" style="width:120px;height:120px;left:880px;top:84px;font-size:62px">0</div>
</div>`); } },
};
