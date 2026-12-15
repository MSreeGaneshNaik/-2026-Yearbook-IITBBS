// Branch objects as real 3D models, rendered once with three.js into sprites for the physics pile.
// Studio look: chrome, graphite, copper and gold under a soft room light, one signal orange part,
// and hairline crease edges so each object keeps the drawn, precise feel of the rest of the site.
// Loaded lazily; if WebGL is missing the 2D drawings in objects.ts stay.
import {
  ACESFilmicToneMapping, BoxGeometry, BufferGeometry, CanvasTexture, CylinderGeometry, DirectionalLight, DoubleSide,
  EdgesGeometry, ExtrudeGeometry, Group, LatheGeometry, LineBasicMaterial, LineSegments, Material, Mesh,
  MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, PMREMGenerator,
  Scene, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, WebGLRenderer, Box3, Vector3,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Kind } from "./objects";

const ORANGE = 0xe8562a;
let renderer: WebGLRenderer | null = null;
let scene: Scene;
let camera: PerspectiveCamera;
const disposables: { dispose(): void }[] = [];

const mat = {
  chrome: () => new MeshStandardMaterial({ color: 0xe9e7e3, metalness: 1, roughness: 0.16 }),
  steel: () => new MeshStandardMaterial({ color: 0xb9b6b0, metalness: 0.9, roughness: 0.34 }),
  graphite: () => new MeshStandardMaterial({ color: 0x1f1f1e, metalness: 0.2, roughness: 0.55 }),
  copper: () => new MeshStandardMaterial({ color: 0xd98a55, metalness: 1, roughness: 0.28 }),
  gold: () => new MeshStandardMaterial({ color: 0xd8bf88, metalness: 1, roughness: 0.22 }),
  stone: () => new MeshStandardMaterial({ color: 0xf1efea, metalness: 0, roughness: 0.42 }),
  orange: () => new MeshStandardMaterial({ color: ORANGE, metalness: 0.1, roughness: 0.4 }),
  glass: () => new MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.28, depthWrite: false, side: DoubleSide }),
};

/** Hairline crease edges over a solid. */
function hairline(geo: BufferGeometry, color = 0x161616, opacity = 0.32) {
  const e = new LineSegments(new EdgesGeometry(geo, 28), new LineBasicMaterial({ color, transparent: true, opacity }));
  return e;
}
function solid(geo: BufferGeometry, m: Material, edges = true, edgeColor?: number) {
  const g = new Group(); g.add(new Mesh(geo, m)); if (edges) g.add(hairline(geo, edgeColor)); return g;
}
function decal(text: string, w: number, h: number, color: string, weight = 600, size = 0.62) {
  const c = document.createElement("canvas"); c.width = 512; c.height = Math.round(512 * h / w);
  const x = c.getContext("2d")!;
  x.fillStyle = color; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = `${weight} ${Math.round(c.height * size)}px "Manrope Variable", system-ui, sans-serif`;
  x.fillText(text, c.width / 2, c.height / 2 + c.height * 0.03);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return new Mesh(new PlaneGeometry(w, h), new MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, metalness: 0 }));
}

function gear() {
  const s = new Shape(); const n = 12, ro = 1, ri = 0.8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, d = Math.PI / n;
    const pts = [[a - d * 0.62, ri], [a - d * 0.36, ro], [a + d * 0.36, ro], [a + d * 0.62, ri]];
    pts.forEach(([t, r], j) => (i === 0 && j === 0 ? s.moveTo : s.lineTo).call(s, Math.cos(t) * r, Math.sin(t) * r));
  }
  const hole = new Shape(); hole.absarc(0, 0, 0.22, 0, Math.PI * 2, true); s.holes.push(hole);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, h = new Shape(); h.absarc(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.1, 0, Math.PI * 2, true); s.holes.push(h); }
  const geo = new ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 3, curveSegments: 24 });
  geo.center();
  const g = new Group(); g.add(solid(geo, mat.steel()));
  const key = new Mesh(new BoxGeometry(0.1, 0.12, 0.36), mat.orange()); key.position.set(0, 0.24, 0); g.add(key);
  return g;
}
function chip(label: string) {
  const g = new Group();
  const body = new RoundedBoxGeometry(1.5, 0.22, 1.5, 3, 0.08); g.add(solid(body, mat.graphite(), true, 0x8f8b83));
  const pinGeo = new BoxGeometry(0.09, 0.05, 0.22);
  for (let i = 0; i < 6; i++) {
    const t = -0.6 + i * 0.24;
    for (const [x, z, r] of [[t, 0.84, 0], [t, -0.84, 0], [0.84, t, 1], [-0.84, t, 1]] as const) {
      const p = new Mesh(pinGeo, mat.chrome()); p.position.set(x, -0.06, z); if (r) p.rotation.y = Math.PI / 2; g.add(p);
    }
  }
  const dot = new Mesh(new CylinderGeometry(0.07, 0.07, 0.02, 24), mat.orange()); dot.position.set(-0.52, 0.12, -0.52); g.add(dot);
  const d = decal(label || "IITBBS", 1.1, 0.4, "#d9d6cf", 600, 0.5); d.rotation.x = -Math.PI / 2; d.position.y = 0.115; g.add(d);
  return g;
}
function keycap(label: string) {
  const g = new Group();
  const base = new RoundedBoxGeometry(1.4, 0.5, 1.4, 4, 0.2); g.add(solid(base, mat.stone(), true, 0x9a968e));
  const top = new RoundedBoxGeometry(1.08, 0.12, 1.08, 4, 0.06); const tm = new Mesh(top, mat.stone()); tm.position.y = 0.3; const te = hairline(top, 0x9a968e, 0.25); te.position.y = 0.3; g.add(tm, te);
  const d = decal(label || "{ }", 0.9, 0.6, "#e8562a", 700, 0.7); d.rotation.x = -Math.PI / 2; d.position.y = 0.37; g.add(d);
  return g;
}
function beam() {
  const s = new Shape(); const w = 0.8, h = 0.9, f = 0.14, t = 0.12;
  s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, -h / 2 + f); s.lineTo(t / 2, -h / 2 + f); s.lineTo(t / 2, h / 2 - f);
  s.lineTo(w / 2, h / 2 - f); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.lineTo(-w / 2, h / 2 - f); s.lineTo(-t / 2, h / 2 - f);
  s.lineTo(-t / 2, -h / 2 + f); s.lineTo(-w / 2, -h / 2 + f); s.closePath();
  const geo = new ExtrudeGeometry(s, { depth: 2.1, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 }); geo.center();
  const g = new Group(); g.add(solid(geo, mat.steel()));
  const tag = new Mesh(new BoxGeometry(0.3, 0.02, 0.5), mat.orange()); tag.position.set(0, 0.46, 0.4); g.add(tag);
  g.rotation.y = 0.5; return g;
}
function coil() {
  const g = new Group();
  const core = new CylinderGeometry(0.32, 0.32, 1.6, 32); g.add(solid(core, mat.graphite(), false));
  for (let i = 0; i < 9; i++) { const r = new Mesh(new TorusGeometry(0.42, 0.08, 14, 48), mat.copper()); r.rotation.x = Math.PI / 2; r.position.y = -0.62 + i * 0.155; g.add(r); }
  for (const y of [-0.86, 0.86]) { const cap = new CylinderGeometry(0.62, 0.62, 0.12, 40); const m = solid(cap, mat.graphite(), true, 0x8f8b83); m.position.y = y; g.add(m); }
  const lead = new Mesh(new CylinderGeometry(0.035, 0.035, 0.5, 12), mat.chrome()); lead.position.set(0.3, 1.1, 0); g.add(lead);
  const dot = new Mesh(new SphereGeometry(0.08, 16, 16), mat.orange()); dot.position.set(-0.3, 0.95, 0.3); g.add(dot);
  return g;
}
function ingot(label: string) {
  const g = new Group();
  const geo = new CylinderGeometry(0.62, 0.86, 0.5, 4, 1); geo.rotateY(Math.PI / 4); geo.scale(1.45, 1, 0.8);
  g.add(solid(geo, mat.gold(), true, 0x5a4a30));
  const d = decal(label || "999.9", 0.9, 0.3, "rgba(70,55,30,.85)", 700, 0.6); d.rotation.x = -Math.PI / 2; d.position.y = 0.26; g.add(d);
  return g;
}
function flask() {
  const g = new Group();
  const pts = [[0, -0.9], [0.62, -0.88], [0.7, -0.7], [0.66, -0.3], [0.4, 0.15], [0.22, 0.45], [0.2, 0.95], [0.24, 1.0]].map(([x, y]) => new Vector2(x, y));
  const glass = new LatheGeometry(pts, 48); g.add(new Mesh(glass, mat.glass())); g.add(hairline(glass, 0x161616, 0.15));
  const liq = new LatheGeometry([[0, -0.86], [0.6, -0.84], [0.66, -0.68], [0.62, -0.32], [0.5, -0.12], [0, -0.12]].map(([x, y]) => new Vector2(x, y)), 48);
  g.add(new Mesh(liq, new MeshStandardMaterial({ color: ORANGE, roughness: 0.2, metalness: 0, transparent: true, opacity: 0.92 })));
  const stop = new Mesh(new CylinderGeometry(0.24, 0.2, 0.2, 32), mat.graphite()); stop.position.y = 1.08; g.add(stop);
  return g;
}
function cap() {
  const g = new Group();
  const crown = new CylinderGeometry(0.55, 0.6, 0.5, 40, 1, true); const cm = new Mesh(crown, mat.graphite()); cm.position.y = -0.25; g.add(cm);
  const board = new BoxGeometry(1.7, 0.07, 1.7); const b = solid(board, mat.graphite(), true, 0x6a665f); b.rotation.y = Math.PI / 4; g.add(b);
  const button = new Mesh(new CylinderGeometry(0.08, 0.08, 0.06, 20), mat.orange()); button.position.y = 0.06; g.add(button);
  const cord = new Mesh(new CylinderGeometry(0.025, 0.025, 0.9, 10), mat.orange()); cord.position.set(0.52, -0.38, 0.52); g.add(cord);
  const tassel = new Mesh(new SphereGeometry(0.1, 16, 16), mat.orange()); tassel.position.set(0.52, -0.86, 0.52); g.add(tassel);
  return g;
}
function digit(label: string) {
  const g = new Group();
  g.add(new Mesh(new SphereGeometry(1, 64, 48), mat.chrome()));
  const d = decal(label, 1.3, 1.3, "rgba(22,22,22,.9)", 300, 0.9); d.position.z = 1.01; g.add(d);
  return g;
}

const builders: Record<Kind, (l: string) => Object3D> = { gear, chip, key: keycap, beam, coil, ingot, flask, cap, digit };
const view: Partial<Record<Kind, [number, number]>> = { gear: [0.9, 0.35], chip: [0.95, 0.5], key: [0.85, 0.6], ingot: [0.9, 0.5], digit: [0.15, 0.25], cap: [0.55, 0.6] };

export function init(): boolean {
  if (renderer) return true;
  try {
    const canvas = document.createElement("canvas");
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  } catch { return false; }
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  scene = new Scene();
  const pm = new PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  const key = new DirectionalLight(0xffffff, 1.6); key.position.set(-3, 5, 4); scene.add(key);
  camera = new PerspectiveCamera(24, 1, 0.1, 50);
  return true;
}

/** Renders one object into a square canvas of `px` CSS pixels (times the device ratio). */
export function render(kind: Kind, px: number, label = ""): HTMLCanvasElement | null {
  if (!init() || !renderer) return null;
  const dpr = Math.min(2, devicePixelRatio || 1), size = Math.ceil(px * dpr);
  renderer.setPixelRatio(1); renderer.setSize(size, size, false);
  const obj = builders[kind](label);
  const [tilt, turn] = view[kind] ?? [0.6, 0.5];
  obj.rotation.x += tilt * 0.6; obj.rotation.y += turn;
  scene.add(obj);
  const box = new Box3().setFromObject(obj), c = box.getCenter(new Vector3()), r = box.getSize(new Vector3()).length() / 2;
  obj.position.sub(c);
  const dist = r / Math.sin((camera.fov * Math.PI) / 360) * 0.86;
  camera.position.set(0, 0, dist); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const out = document.createElement("canvas"); out.width = out.height = size;
  out.getContext("2d")!.drawImage(renderer.domElement, 0, 0);
  scene.remove(obj);
  obj.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); const mm = m.material as Material | Material[] | undefined; (Array.isArray(mm) ? mm : mm ? [mm] : []).forEach((x) => { (x as MeshStandardMaterial).map?.dispose(); x.dispose(); }); });
  return out;
}

export function dispose() { disposables.forEach((d) => d.dispose()); renderer?.dispose(); renderer = null; }
