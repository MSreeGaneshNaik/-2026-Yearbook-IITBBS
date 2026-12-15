// Instant search over names, nicknames, branches and every answer. 200 entries score in well under 1ms.
import { h } from "./dom";
import { asset } from "./dom";
import { normText as norm, SHORT, type SearchIndex, type Student } from "./core";

export function createSearch(initial: SearchIndex, onPick: (s: Student) => void) {
  let index = initial;
  const reindex = (i: SearchIndex) => { index = i; };
  const find = (q: string, limit?: number) => index.find(q, limit);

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
    listEl.replaceChildren(...results.map(({ student: s, answer: hit }, i) => {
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
  const choose = (i: number) => { const r = results[i]; if (r) onPick(r.student); };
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
    open() { if (!scrim.hidden) return; scrim.hidden = false; document.body.classList.add("lock"); render(); requestAnimationFrame(() => { scrim.classList.add("on"); input.focus(); input.select(); }); },
    close() { if (scrim.hidden) return; scrim.classList.remove("on"); document.body.classList.remove("lock"); scrim.hidden = true; },
  };
}
