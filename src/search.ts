// Instant search over names, nicknames, branches and every answer. 200 entries score in well under 1ms.
import { h } from "./dom";
import { asset } from "./dom";
import { SHORT, type AnswerKey, type Student } from "./types";

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

interface Row { s: Student; name: string; nick: string; meta: string; answers: [AnswerKey, string, string][] }

export function createSearch(list: Student[], onPick: (s: Student) => void) {
  let rows: Row[] = [];
  const reindex = (l: Student[]) => {
    rows = l.map((s) => ({
      s, name: norm(s.name), nick: norm(s.nickname || ""), meta: norm(`${s.program} ${s.branch} ${s.dept ?? ""} ${s.page ? "page " + s.page : ""}`),
      answers: (Object.entries(s.answers) as [AnswerKey, string][]).filter(([k]) => k !== "personality_change").map(([k, v]) => [k, v, norm(v)]),
    }));
  };
  reindex(list);

  function score(r: Row, terms: string[]): { n: number; hit?: [AnswerKey, string] } {
    let total = 0; let hit: [AnswerKey, string] | undefined;
    for (const t of terms) {
      let best = 0;
      if (r.name.startsWith(t)) best = 100; else if (r.name.includes(" " + t)) best = 80; else if (r.name.includes(t)) best = 50;
      if (r.nick.startsWith(t)) best = Math.max(best, 90); else if (r.nick.includes(t)) best = Math.max(best, 45);
      if (r.meta.includes(t)) best = Math.max(best, 30);
      if (best < 30) for (const [k, raw, n] of r.answers) if (n.includes(t)) { best = Math.max(best, 12); hit ??= [k, raw]; break; }
      if (!best) return { n: 0 };
      total += best;
    }
    return { n: total, hit };
  }
  function find(q: string, limit = 200) {
    const terms = norm(q).split(" ").filter(Boolean);
    if (!terms.length) return [];
    const out: { r: Row; n: number; hit?: [AnswerKey, string] }[] = [];
    for (const r of rows) { const sc = score(r, terms); if (sc.n) out.push({ r, ...sc }); }
    return out.sort((a, b) => b.n - a.n || a.r.s.name.localeCompare(b.r.s.name)).slice(0, limit);
  }

  // ---- the palette ----
  const input = h("input", { type: "search", placeholder: "Search a name, a nickname, a branch or any answer", "aria-label": "Search the yearbook", autocomplete: "off", spellcheck: "false", role: "combobox", "aria-expanded": "true", "aria-controls": "sr-list" });
  const listEl = h("ul", { id: "sr-list", role: "listbox", class: "sr-list" });
  const empty = h("p", { class: "sr-empty" }, "Try “batman”, “hostel” or “civil”.");
  const panel = h("div", { class: "sr-panel", role: "dialog", "aria-modal": "true", "aria-label": "Search" }, h("div", { class: "sr-field" }, input, h("kbd", {}, "esc")), listEl, empty);
  const scrim = h("div", { class: "sr", hidden: true }, panel);
  document.body.append(scrim);
  let sel = 0, results: ReturnType<typeof find> = [];

  const snippet = (text: string, q: string) => {
    const i = text.toLowerCase().indexOf(norm(q).split(" ")[0]);
    const start = Math.max(0, i - 30);
    return (start ? "…" : "") + text.slice(start, start + 90) + (text.length > start + 90 ? "…" : "");
  };
  const render = () => {
    results = find(input.value, 30);
    listEl.replaceChildren(...results.map(({ r, hit }, i) => {
      const s = r.s;
      const li = h("li", { role: "option", id: `sr-${i}`, "aria-selected": String(i === sel), class: "sr-item" },
        s.photo ? h("img", { src: asset(s.photo), alt: "", width: "48", height: "48", loading: "lazy" }) : h("span", { class: "sr-dot" }, s.name[0]),
        h("div", {},
          h("strong", {}, s.name, s.nickname ? h("span", { class: "nick" }, ` “${s.nickname}”`) : ""),
          h("span", { class: "sr-meta" }, `${s.program} · ${s.branch}`),
          hit ? h("span", { class: "sr-hit" }, `${SHORT[hit[0]]}: ${snippet(hit[1], input.value)}`) : ""),
      );
      li.addEventListener("click", () => choose(i));
      li.addEventListener("pointermove", () => { if (sel !== i) { sel = i; mark(); } });
      return li;
    }));
    empty.hidden = !!results.length;
    empty.textContent = input.value ? "Nobody yet. Maybe they haven't added their page." : "Try “batman”, “hostel” or “civil”.";
    input.setAttribute("aria-activedescendant", results.length ? `sr-${sel}` : "");
  };
  const mark = () => { [...listEl.children].forEach((c, i) => c.setAttribute("aria-selected", String(i === sel))); listEl.children[sel]?.scrollIntoView({ block: "nearest" }); input.setAttribute("aria-activedescendant", `sr-${sel}`); };
  const choose = (i: number) => { const r = results[i]; if (r) onPick(r.r.s); };
  input.addEventListener("input", () => { sel = 0; render(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(results.length - 1, sel + 1); mark(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, sel - 1); mark(); }
    else if (e.key === "Enter") { e.preventDefault(); choose(sel); }
  });
  scrim.addEventListener("click", (e) => { if (e.target === scrim) history.back(); });
  scrim.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); location.hash = "#top"; } });

  return {
    reindex,
    ids: (q: string) => { const f = find(q); return f.length || norm(q) ? new Set(f.map((x) => x.r.s.id)) : null; },
    open() { if (!scrim.hidden) return; scrim.hidden = false; document.body.classList.add("lock"); render(); requestAnimationFrame(() => { scrim.classList.add("on"); input.focus(); input.select(); }); },
    close() { if (scrim.hidden) return; scrim.classList.remove("on"); document.body.classList.remove("lock"); scrim.hidden = true; },
  };
}
