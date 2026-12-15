/*
 * Yearbook 2026 live data loader.
 * Reads the two published CSV tabs (Public_Students, Public_Testimonials) from Google Sheets
 * and returns the same shape as students.json. Falls back to the bundled snapshot if Google is down.
 *
 * Usage in the site:
 *   <script src="yearbook-live.js"></script>
 *   YearbookLive.load().then(students => render(students));
 */
(function (root) {
  const CONFIG = {
    // Paste the "Publish to web" CSV links here (File > Share > Publish to web > tab > CSV).
    studentsCsv: "PASTE_PUBLIC_STUDENTS_CSV_URL",
    testimonialsCsv: "PASTE_PUBLIC_TESTIMONIALS_CSV_URL",
    snapshot: "data/students.json", // committed fallback, refreshed with sheet_to_json.py or a save of this output
  };

  const QUESTIONS = ["will_miss", "precious_memory", "life_lesson", "best_about_batch",
    "funny_moment", "personality_change", "confession"];
  const ROLL = /^\d{2}[A-Z]{2}\d{5}$/;

  // RFC 4180 CSV parser: handles quotes, commas and newlines inside answers.
  function parseCsv(text) {
    const rows = []; let row = [], field = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
        else field += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field); rows.push(row); row = []; field = "";
      } else field += c;
    }
    if (field || row.length) { row.push(field); rows.push(row); }
    const [head, ...body] = rows;
    const keys = head.map(h => h.trim());
    return body.filter(r => r.some(v => v.trim()))
      .map(r => Object.fromEntries(keys.map((k, i) => [k, (r[i] || "").trim()])));
  }

  // Google Form uploads arrive as https://drive.google.com/open?id=FILE_ID
  function photoUrl(link, roll) {
    const m = (link || "").match(/[?&]id=([\w-]+)|\/d\/([\w-]+)/);
    if (!m) return `photos/${roll.toLowerCase()}.jpg`;
    return `https://drive.google.com/thumbnail?id=${m[1] || m[2]}&sz=w1000`;
  }

  // Accept "@handle", "handle" or a full link; always return a full profile URL.
  const SOCIAL = {
    instagram: h => `https://instagram.com/${h}`,
    snapchat: h => `https://snapchat.com/add/${h}`,
    x: h => `https://x.com/${h}`,
    linkedin: h => `https://linkedin.com/in/${h}`,
    github: h => `https://github.com/${h}`,
  };
  function socials(s) {
    const out = {};
    for (const [k, make] of Object.entries(SOCIAL)) {
      const v = (s[k] || "").trim();
      if (!v) continue;
      if (/^https?:\/\//i.test(v)) out[k] = v;
      else if (/^[\w.\-]+\.(com|in)\//i.test(v)) out[k] = "https://" + v;
      else out[k] = make(v.replace(/^@/, "").replace(/\/+$/, ""));
    }
    return out;
  }

  // Sheets timestamps look like 15/12/2026 10:30:00 (locale dependent); compare as sortable text.
  function stamp(t) {
    const m = (t || "").match(/(\d+)\/(\d+)\/(\d{4})\s+(\d+):(\d+):(\d+)/);
    return m ? `${m[3]}${m[2].padStart(2, "0")}${m[1].padStart(2, "0")}${m[4].padStart(2, "0")}${m[5]}${m[6]}` : t;
  }

  function build(studentRows, testimonialRows) {
    const byRoll = {};
    for (const s of studentRows) {
      const roll = (s.roll || "").toUpperCase().replace(/\s/g, "");
      if (!ROLL.test(roll)) continue;
      // Re-submissions: latest timestamp wins, so students can fix typos by resubmitting.
      if (byRoll[roll] && stamp(byRoll[roll]._t) > stamp(s.timestamp)) continue;
      const answers = {};
      for (const k of QUESTIONS) if (s[k]) answers[k] = s[k];
      byRoll[roll] = {
        _t: s.timestamp, roll, name: (s.name || "").toUpperCase(), nickname: s.nickname || "",
        program: s.program,
        branch: (s.branch || "").startsWith("Other") ? s.branch_other : s.branch,
        photo: photoUrl(s.photo, roll),
        gallery: ["group_photo", "favorite_photo", "optional_photo"]
          .filter(k => s[k]).map(k => ({ kind: k, url: photoUrl(s[k], roll) })),
        socials: socials(s), answers,
        partners_in_crime: (s.partners_in_crime || "").split(",").map(x => x.trim()).filter(Boolean),
        testimonials: [],
      };
    }
    for (const t of testimonialRows) {
      const to = (t.to_roll || "").toUpperCase().replace(/\s/g, "");
      if (byRoll[to] && t.text) byRoll[to].testimonials.push({ from: t.from_name, text: t.text });
    }
    return Object.values(byRoll).map(({ _t, ...s }) => s)
      .sort((a, b) => (a.program + a.branch + a.name).localeCompare(b.program + b.branch + b.name));
  }

  async function getCsv(url) {
    const r = await fetch(url + (url.includes("?") ? "&" : "?") + "cb=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw new Error(`CSV ${r.status}`);
    return parseCsv(await r.text());
  }

  async function load() {
    try {
      const [s, t] = await Promise.all([getCsv(CONFIG.studentsCsv), getCsv(CONFIG.testimonialsCsv).catch(() => [])]);
      return build(s, t);
    } catch (e) {
      console.warn("[yearbook] live sheet unavailable, using snapshot", e);
      return (await fetch(CONFIG.snapshot)).json();
    }
  }

  const api = { CONFIG, load, build, parseCsv };
  if (typeof module !== "undefined") module.exports = api; else root.YearbookLive = api;
})(this);
