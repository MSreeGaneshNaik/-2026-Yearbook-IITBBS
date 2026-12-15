// Studio objects, one family per stream, drawn once into sprites and thrown around by the physics.
// Lit from the top left: chrome and graphite with a single signal orange, like products on a grey sweep.
export type Kind = "gear" | "chip" | "key" | "beam" | "coil" | "ingot" | "flask" | "cap" | "digit";

export const ORANGE = "#e8562a";
const TAU = Math.PI * 2;

const metal = (x: CanvasRenderingContext2D, r: number, light = "#ffffff", mid = "#a9a7a2", dark = "#3a3936") => {
  const g = x.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, light); g.addColorStop(0.45, mid); g.addColorStop(0.62, "#d9d7d2"); g.addColorStop(1, dark);
  return g;
};
const shadow = (x: CanvasRenderingContext2D, r: number) => { x.shadowColor = "rgba(20,18,15,.35)"; x.shadowBlur = r * 0.18; x.shadowOffsetY = r * 0.08; };
const noShadow = (x: CanvasRenderingContext2D) => { x.shadowColor = "transparent"; x.shadowBlur = 0; x.shadowOffsetY = 0; };
const rr = (x: CanvasRenderingContext2D, X: number, Y: number, w: number, h: number, r: number) => { x.beginPath(); x.roundRect(X, Y, w, h, r); };

/** Draws one object centred on (0,0), fitting a circle of radius r. */
export function drawObject(x: CanvasRenderingContext2D, kind: Kind, r: number, label = "") {
  x.save();
  switch (kind) {
    case "gear": { // mechanical: a chrome spur gear with a keyed bore
      const teeth = 12, ro = r * 0.95, ri = r * 0.78;
      x.beginPath();
      for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * TAU, w = TAU / teeth;
        x.lineTo(Math.cos(a - w * 0.3) * ri, Math.sin(a - w * 0.3) * ri);
        x.lineTo(Math.cos(a - w * 0.18) * ro, Math.sin(a - w * 0.18) * ro);
        x.lineTo(Math.cos(a + w * 0.18) * ro, Math.sin(a + w * 0.18) * ro);
        x.lineTo(Math.cos(a + w * 0.3) * ri, Math.sin(a + w * 0.3) * ri);
      }
      x.closePath(); shadow(x, r); x.fillStyle = metal(x, r); x.fill(); noShadow(x);
      x.fillStyle = "rgba(255,255,255,.35)"; x.beginPath(); x.arc(0, 0, r * 0.62, 0, TAU); x.fill();
      x.fillStyle = metal(x, r * 0.6, "#efeeeb", "#8d8b86", "#2b2a28"); x.beginPath(); x.arc(0, 0, r * 0.56, 0, TAU); x.fill();
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; x.fillStyle = "#2b2a28"; x.beginPath(); x.arc(Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38, r * 0.07, 0, TAU); x.fill(); }
      x.fillStyle = "#1a1a19"; x.beginPath(); x.arc(0, 0, r * 0.2, 0, TAU); x.fill();
      x.fillStyle = ORANGE; x.fillRect(-r * 0.05, -r * 0.26, r * 0.1, r * 0.1);
      break;
    }
    case "chip": { // electronics: a quad flat pack with legs, an orange die mark and a part number
      const s = r * 1.15;
      x.fillStyle = "#b8b5ae";
      for (let i = 0; i < 6; i++) { const o = -s / 2 + s * (i + 0.75) / 6.5; x.fillRect(o, -s / 2 - r * 0.16, r * 0.08, r * 0.18); x.fillRect(o, s / 2 - r * 0.02, r * 0.08, r * 0.18); x.fillRect(-s / 2 - r * 0.16, o, r * 0.18, r * 0.08); x.fillRect(s / 2 - r * 0.02, o, r * 0.18, r * 0.08); }
      shadow(x, r); rr(x, -s / 2, -s / 2, s, s, r * 0.16); x.fillStyle = "#1d1d1c"; x.fill(); noShadow(x);
      rr(x, -s / 2 + r * 0.06, -s / 2 + r * 0.06, s - r * 0.12, s - r * 0.12, r * 0.12); x.fillStyle = "#2a2a28"; x.fill();
      x.fillStyle = ORANGE; x.beginPath(); x.arc(-s / 2 + r * 0.22, -s / 2 + r * 0.22, r * 0.07, 0, TAU); x.fill();
      x.fillStyle = "#d9d6cf"; x.font = `600 ${r * 0.22}px "Manrope Variable", sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
      x.fillText(label || "YB-26", 0, -r * 0.05); x.fillStyle = "#8f8b83"; x.font = `500 ${r * 0.13}px "Manrope Variable", sans-serif`; x.fillText("IITBBS 2026", 0, r * 0.2);
      break;
    }
    case "key": { // computer science: a chunky keycap, stone grey, orange legend
      const s = r * 1.25;
      shadow(x, r); rr(x, -s / 2, -s / 2, s, s, r * 0.3); x.fillStyle = "#cfccc6"; x.fill(); noShadow(x);
      rr(x, -s / 2 + r * 0.14, -s / 2 + r * 0.08, s - r * 0.28, s - r * 0.36, r * 0.22);
      const g = x.createLinearGradient(0, -s / 2, 0, s / 2); g.addColorStop(0, "#f4f3f0"); g.addColorStop(1, "#dedbd5"); x.fillStyle = g; x.fill();
      x.fillStyle = ORANGE; x.font = `700 ${r * 0.42}px "Manrope Variable", sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(label || "{ }", 0, -r * 0.08);
      break;
    }
    case "beam": { // civil: a steel I-beam in isometric
      const L = r * 1.5, H = r * 0.8, W = r * 0.6, f = r * 0.14, web = r * 0.12;
      x.rotate(-0.35); shadow(x, r);
      const face = (y: number, h: number, c: string) => { x.fillStyle = c; x.fillRect(-L / 2, y, L, h); };
      face(-H / 2, f, "#c9c7c2"); face(H / 2 - f, f, "#9d9b96"); face(-web / 2, web, "#7b7975"); x.fillRect(-L / 2, -H / 2, L, H);
      noShadow(x);
      face(-H / 2, f, "#dedcd7"); face(H / 2 - f, f, "#b3b1ac"); x.fillStyle = "#8d8b86"; x.fillRect(-L / 2, -H / 2 + f, L, H - f * 2);
      // end section, so it reads as an I
      x.translate(L / 2, 0); x.fillStyle = "#56544f";
      x.fillRect(0, -H / 2, W * 0.35, f); x.fillRect(0, H / 2 - f, W * 0.35, f); x.fillRect(W * 0.12, -H / 2, web, H);
      x.fillStyle = ORANGE; x.fillRect(-L * 0.62, -H / 2 + f * 1.6, r * 0.22, r * 0.08);
      break;
    }
    case "coil": { // electrical: a copper-wound bobbin
      const w = r * 1.2, h = r * 1.4;
      shadow(x, r); rr(x, -w / 2, -h / 2, w, r * 0.18, r * 0.08); x.fillStyle = "#1d1d1c"; x.fill(); rr(x, -w / 2, h / 2 - r * 0.18, w, r * 0.18, r * 0.08); x.fill(); noShadow(x);
      for (let i = 0; i < 9; i++) {
        const y = -h / 2 + r * 0.2 + i * ((h - r * 0.4) / 9);
        const g = x.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, "#7a3b1c"); g.addColorStop(0.35, "#e0915f"); g.addColorStop(0.5, "#ffd2b0"); g.addColorStop(1, "#6b3317");
        rr(x, -w / 2 + r * 0.1, y, w - r * 0.2, (h - r * 0.4) / 9 - r * 0.02, r * 0.06); x.fillStyle = g; x.fill();
      }
      x.fillStyle = "#cfccc6"; x.fillRect(-r * 0.04, -h / 2 - r * 0.22, r * 0.08, r * 0.24); x.fillRect(-r * 0.04, h / 2 - r * 0.02, r * 0.08, r * 0.24);
      break;
    }
    case "ingot": { // metallurgy: a poured bar with a stamped mark
      shadow(x, r);
      x.beginPath(); x.moveTo(-r * 0.9, r * 0.35); x.lineTo(r * 0.9, r * 0.35); x.lineTo(r * 0.68, -r * 0.35); x.lineTo(-r * 0.68, -r * 0.35); x.closePath();
      x.fillStyle = metal(x, r, "#fff6e4", "#c9b99a", "#5a4a30"); x.fill(); noShadow(x);
      x.beginPath(); x.moveTo(-r * 0.68, -r * 0.35); x.lineTo(r * 0.68, -r * 0.35); x.lineTo(r * 0.56, -r * 0.55); x.lineTo(-r * 0.56, -r * 0.55); x.closePath(); x.fillStyle = "#efe4cc"; x.fill();
      x.fillStyle = "rgba(60,48,30,.75)"; x.font = `700 ${r * 0.22}px "Manrope Variable", sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(label || "999.9", 0, 0);
      break;
    }
    case "flask": { // sciences: a round-bottom flask with a little orange liquid
      shadow(x, r); x.fillStyle = "rgba(230,232,232,.95)";
      x.beginPath(); x.arc(0, r * 0.25, r * 0.62, 0, TAU); x.fill(); x.fillRect(-r * 0.16, -r * 0.85, r * 0.32, r * 0.7); noShadow(x);
      x.save(); x.beginPath(); x.arc(0, r * 0.25, r * 0.56, 0, TAU); x.clip(); x.fillStyle = ORANGE; x.fillRect(-r, r * 0.3, r * 2, r); x.restore();
      x.strokeStyle = "rgba(255,255,255,.9)"; x.lineWidth = r * 0.06; x.beginPath(); x.arc(-r * 0.1, r * 0.15, r * 0.38, Math.PI * 1.05, Math.PI * 1.45); x.stroke();
      rr(x, -r * 0.22, -r * 0.95, r * 0.44, r * 0.14, r * 0.05); x.fillStyle = "#2a2a28"; x.fill();
      break;
    }
    case "cap": { // graduation cap
      x.fillStyle = "#1a1a19"; shadow(x, r);
      x.beginPath(); x.moveTo(-r * 0.55, 0); x.lineTo(-r * 0.5, r * 0.55); x.quadraticCurveTo(0, r * 0.8, r * 0.5, r * 0.55); x.lineTo(r * 0.55, 0); x.fill(); noShadow(x);
      x.fillStyle = "#2c2c2a"; x.beginPath(); x.moveTo(0, -r * 0.62); x.lineTo(r * 0.98, -r * 0.08); x.lineTo(0, r * 0.38); x.lineTo(-r * 0.98, -r * 0.08); x.closePath(); x.fill();
      x.strokeStyle = ORANGE; x.lineWidth = r * 0.07; x.lineCap = "round"; x.beginPath(); x.moveTo(0, -r * 0.12); x.lineTo(r * 0.62, r * 0.12); x.lineTo(r * 0.66, r * 0.62); x.stroke();
      x.fillStyle = ORANGE; x.beginPath(); x.arc(r * 0.66, r * 0.68, r * 0.1, 0, TAU); x.fill();
      break;
    }
    case "digit": { // a chrome pebble with the year engraved
      shadow(x, r); const g = x.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.05, 0, 0, r);
      g.addColorStop(0, "#ffffff"); g.addColorStop(0.35, "#c9c7c3"); g.addColorStop(0.7, "#5f5d59"); g.addColorStop(1, "#cfcdc8");
      x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, r * 0.98, r * 0.9, 0, 0, TAU); x.fill(); noShadow(x);
      x.font = `300 ${r * 1.2}px "Manrope Variable", sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
      x.fillStyle = "rgba(20,20,19,.85)"; x.fillText(label, 0, r * 0.06);
      break;
    }
  }
  x.restore();
}

/** Which objects stand for a branch. */
export function kindsFor(branch: string): Kind[] {
  if (/Mechanical|Robotics/.test(branch)) return ["gear"];
  if (/Computer/.test(branch)) return ["key", "chip"];
  if (/Electronics/.test(branch)) return ["chip"];
  if (/Electrical/.test(branch)) return ["coil"];
  if (/Civil/.test(branch)) return ["beam"];
  if (/Metallurgy/.test(branch)) return ["ingot"];
  return ["flask"];
}

const cache = new Map<string, string>();
/** A small still of an object as a data URL, for branch headings. */
export function objectIcon(kind: Kind, px = 96, label = ""): string {
  const k = `${kind}:${px}:${label}`;
  if (cache.has(k)) return cache.get(k)!;
  const c = document.createElement("canvas"); const d = Math.min(2, devicePixelRatio || 1);
  c.width = c.height = px * d; const x = c.getContext("2d")!; x.scale(d, d); x.translate(px / 2, px / 2);
  drawObject(x, kind, px * 0.4, label);
  const url = c.toDataURL("image/png"); cache.set(k, url); return url;
}
