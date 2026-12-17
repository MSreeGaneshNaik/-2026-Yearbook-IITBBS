// The landing hero: a photoreal leather yearbook rising out of a glowing mist (three.js).
// After the loader it rises out of the mist, turning once, into its place (intro()).
// Scroll reveals it 1:1 with the page. A click hands over to the HTML reader at once: the open book starts as a
// snapshot of this closed one in the same place and size, and its cover swings open there (reader.ts unfold()).
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { PAGE_ASPECT, type Reader, type Where } from "./reader";
import { bake, coverMask, pageLines, spineMask, stripes } from "./textures";

const BW = 3.0, BH = 4.0, T = 0.62, BT = 0.075; // board width/height, text block thickness, board thickness
const PW = BW - 0.17, PH = BH - 0.12; // text block face
const TAN = Math.tan(THREE.MathUtils.degToRad(15));
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const SMOKE_VS = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }";
const SMOKE_FS = `
uniform float uTime,uOpacity,uSeed,uDense; uniform vec2 uScale; varying vec2 vUv;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<4;i++){v+=a*n(p);p=m*p;a*=.5;}return v;}
void main(){
  vec2 p=vUv*uScale+uSeed; float t=uTime;
  vec2 q=vec2(fbm(p+vec2(0.,-t*.06)),fbm(p+vec2(5.2,1.3)+vec2(t*.03,-t*.05)));
  float f=fbm(p+2.2*q+vec2(t*.02,-t*.09));
  float mask=pow(sin(3.14159*vUv.x),.9)*pow(1.-vUv.y,uDense)*smoothstep(0.,.08,vUv.y);
  float a=min(1.,smoothstep(.28,.85,f)*mask*uOpacity*1.3);
  gl_FragColor=vec4(vec3(.75+.5*f),a);
}`;

export interface Hero { open(where: Where): void; intro(): void }

export async function mountHero(reader: Reader, emblemSvg: Promise<string>): Promise<Hero | null> {
  const $ = (id: string) => document.getElementById(id)!;
  const canvas = $("gl") as HTMLCanvasElement, stage = $("stage"), hero = $("hero"), title = $("title"), syms = $("syms"), go = $("go");
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); }
  catch { $("load").remove(); go.classList.add("on"); return null; }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // soft via shadow.radius
  renderer.shadowMap.autoUpdate = false; // the book only moves during its entrance: shadows render again only then, or when it hides or shows
  const aniso = renderer.capabilities.getMaxAnisotropy();
  // software WebGL (no GPU, e.g. SwiftShader or llvmpipe): every frame costs hundreds of ms of CPU, so draw as few as possible
  const gl = renderer.getContext(), dbg = gl.getExtension("WEBGL_debug_renderer_info");
  const soft = /swiftshader|llvmpipe|software|basic render/i.test(String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ""));
  if (soft) renderer.shadowMap.enabled = false; // the shadow pass and its soft filter double the CPU cost of a frame
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  pmrem.dispose();
  scene.environmentIntensity = 0.6;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  // ---------- book ----------
  const book = new THREE.Group(), hinge = new THREE.Group();
  let ribbon: THREE.Object3D | null = null; // hangs below the book; it stays behind when the HTML book takes over
  scene.add(book);
  const sheen = { sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color("#6d6760"), clearcoat: 0.25, clearcoatRoughness: 0.5 };
  async function build() {
    await Promise.all(["300 100px Unbounded", "400 100px Unbounded", '500 40px "Inter Variable"', '600 40px "Inter Variable"', "400 100px Anton", "500 40px Oswald"].map((f) => document.fonts.load(f))).catch(() => {});
    const cm = await coverMask(await emblemSvg), sm = spineMask();
    const [cover, spine, tile] = await Promise.all([bake(cm.w, cm.h, cm.mask, 46), bake(sm.w, sm.h, sm.mask), bake(512, 512, null)]);
    for (const s of [cover, spine, tile]) for (const t of [s.map, s.orm, s.normal]) t.anisotropy = aniso;
    for (const t of [tile.map, tile.orm, tile.normal]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 4); }
    const leather = (s: typeof cover, metal: boolean, side: THREE.Side = THREE.FrontSide) => new THREE.MeshPhysicalMaterial({
      map: s.map, roughnessMap: s.orm, metalnessMap: metal ? s.orm : null, normalMap: s.normal, roughness: 1, metalness: metal ? 1 : 0, side, ...sheen,
    });
    const gilt = (v: boolean) => { const t = pageLines(v); return new THREE.MeshStandardMaterial({ color: "#d9bd86", map: t, bumpMap: t, bumpScale: 1.2, metalness: 0.85, roughness: 0.38 }); };
    const paper = new THREE.MeshStandardMaterial({ color: "#efe9de", roughness: 0.9 });
    const gTop = gilt(false), gSide = gilt(true);

    const front = new THREE.Mesh(new RoundedBoxGeometry(BW, BH, BT, 6, 0.032), leather(cover, true));
    front.position.x = BW / 2 - 0.02;
    hinge.position.set(-BW / 2 + 0.02, 0, T / 2 + BT / 2);
    hinge.add(front);
    const back = new THREE.Mesh(new RoundedBoxGeometry(BW, BH, BT, 6, 0.032), leather(tile, false, THREE.DoubleSide));
    back.position.z = -(T / 2 + BT / 2);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(PW, PH, T), [gSide, paper, gTop, gTop, paper, paper]);
    pages.position.x = 0.025;
    const R = T / 2 + BT;
    const spineM = new THREE.Mesh(new THREE.CylinderGeometry(R, R, BH, 48, 1, true, Math.PI, Math.PI), leather(spine, true, THREE.DoubleSide));
    spineM.scale.x = 0.36; spineM.position.x = -BW / 2 + 0.03;
    const hbMat = new THREE.MeshStandardMaterial({ map: stripes(), roughness: 0.55 });
    const hbGeo = new THREE.CylinderGeometry(0.034, 0.034, T - 0.03, 20);
    const hbTop = new THREE.Mesh(hbGeo, hbMat), hbBot = new THREE.Mesh(hbGeo, hbMat);
    hbTop.rotation.x = hbBot.rotation.x = Math.PI / 2;
    hbTop.position.set(-BW / 2 + 0.1, BH / 2 - 0.07, 0); hbBot.position.set(-BW / 2 + 0.1, -BH / 2 + 0.07, 0);
    // satin ribbon trailing from the bottom
    const rg = new THREE.PlaneGeometry(0.12, 0.6, 1, 24), rp = rg.attributes.position;
    for (let i = 0; i < rp.count; i++) { const y = rp.getY(i), s = 0.3 - y; rp.setZ(i, 0.16 * Math.sin(s * 2.2) + 0.03 * Math.sin(s * 9)); rp.setX(i, rp.getX(i) + 0.05 * s * s); }
    rg.computeVertexNormals();
    ribbon = new THREE.Mesh(rg, new THREE.MeshPhysicalMaterial({ color: "#b8925a", roughness: 0.35, metalness: 0.1, sheen: 1, sheenColor: new THREE.Color("#f3dcae"), sheenRoughness: 0.3, side: THREE.DoubleSide }));
    ribbon.position.set(0.75, -BH / 2 - 0.22, 0.1);
    for (const m of [front, back, pages, spineM, hbTop, hbBot, ribbon]) m.castShadow = m.receiveShadow = true;
    book.add(hinge, back, pages, spineM, hbTop, hbBot, ribbon);
  }

  // ---------- light ----------
  const key = new THREE.DirectionalLight("#fff6ea", 2.5);
  key.position.set(-4, 6, 7); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 4; key.shadow.normalBias = 0.02; key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -4.2, right: 4.2, top: 3.4, bottom: -3.4, near: 1, far: 20 });
  const rim = new THREE.DirectionalLight("#f0d6a8", 1.6); rim.position.set(5, 3, -5);
  const fill = new THREE.DirectionalLight("#dfe6ff", 0.35); fill.position.set(5, -1, 6);
  scene.add(key, rim, fill);

  // ---------- mist ----------
  const smokes: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  const addSmoke = (w: number, h: number, pos: [number, number, number], scale: [number, number], dense: number, seed: number) => {
    const m = new THREE.ShaderMaterial({
      vertexShader: SMOKE_VS, fragmentShader: SMOKE_FS, transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 }, uSeed: { value: seed }, uDense: { value: dense }, uScale: { value: new THREE.Vector2(...scale) } },
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    mesh.position.set(...pos); mesh.renderOrder = 2; scene.add(mesh); smokes.push(mesh);
  };
  addSmoke(14, 5, [0, -3.0, -1.2], [3.2, 1.6], 1.6, 3.1);
  addSmoke(11, 3.2, [0, -3.1, 1.4], [3.0, 1.4], 2.2, 7.7);
  addSmoke(2.6, 4.4, [-2.55, 0.2, 0.6], [1.4, 2.6], 1.1, 1.9);
  addSmoke(2.6, 4.4, [2.6, 0.0, 0.5], [1.4, 2.6], 1.1, 9.4);

  // ---------- layout: the book is part of the page, fixed size, scrolls 1:1 ----------
  const head = document.querySelector<HTMLElement>(".top");
  let vw = 1, vh = 1, dpr = Math.min(devicePixelRatio || 1, 2), viewH = 4, span = 1, scrollY0 = 0, scrollZ = 10;
  function resize() {
    vw = innerWidth; vh = stage.clientHeight;
    renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh; camera.updateProjectionMatrix();
    // the closed book is drawn at the open reader's page size, so opening it only pans, never zooms
    viewH = (vh * PH) / reader.target().ph;
    const upp = viewH / vh, below = head ? head.offsetTop + head.offsetHeight + 10 : 0; // world units per px; clear of the header
    // camera height: BH/2 puts the cover's top edge mid-screen (the start); the end shows the whole book, centred if it fits under the header
    const yEnd = Math.max(0, below + BH / 2 / upp - vh / 2) * upp;
    span = Math.max(1, (BH / 2 - yEnd) / upp); // scrolls 1:1 with the page
    hero.style.height = vh + span + "px";
    scrollZ = T / 2 + viewH / 2 / TAN; // measured from the page surface, like the open camera
    stage.style.setProperty("--top", (50 + 5 / viewH).toFixed(2)); // the title sits on the cover's top edge
    dirty = true;
  }
  let lastY = -1, mistA = 1;
  /** Scroll position -> camera height, title, symbol parallax and mist. */
  function follow() {
    const y = Math.min(span, Math.max(0, scrollY - hero.offsetTop));
    if (y === lastY) return;
    lastY = y; dirty = true;
    const p = y / span;
    scrollY0 = BH / 2 - (y * viewH) / vh;
    title.style.transform = `translate3d(0,${-y}px,0)`;
    syms.style.setProperty("--sy", y.toFixed(1));
    stage.style.setProperty("--fog", (1 - smooth(0, 0.7, p)).toFixed(3));
    mistA = 1 - smooth(0, 0.8, p);
    go.classList.toggle("on", p > 0.55);
  }

  // ---------- open / close: the HTML book takes over at the click, so there is never a swap between two books ----------
  const box = new THREE.Box3(), v = new THREE.Vector3();
  /** The closed book's rect on the canvas (without its ribbon), for the camera as it stands. */
  function rectOf() {
    box.makeEmpty();
    for (const o of book.children) if (o !== ribbon) box.expandByObject(o);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
      const x = ((v.x + 1) / 2) * vw, y = ((1 - v.y) / 2) * vh;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return new DOMRect(x0, y0, x1 - x0, y1 - y0);
  }
  const show = (on: boolean) => { for (const o of book.children) if (o !== ribbon) o.visible = on; renderer.shadowMap.needsUpdate = dirty = true; };
  let veil = 0; // when the reader's backdrop has covered the hero and the mist can stop
  function open(to: Where) {
    if (reader.isOpen) return;
    if (rise !== -1) settle();
    if (!built || !visible || reduce || to !== "first") { reader.open(to); return; }
    const at = rectOf(), c = canvas.getBoundingClientRect(), y = camera.position.y, was = smokes.map((m) => m.visible);
    // snapshot front-on and centred, so the whole cover is in frame even while it is half below the fold.
    // All in one task: the screen never shows this frame.
    camera.position.y = 0; camera.updateMatrixWorld();
    for (const m of smokes) m.visible = false;
    renderer.render(scene, camera);
    const r = rectOf(), k = canvas.width / vw, cover = document.createElement("canvas");
    cover.width = Math.round(r.width * k); cover.height = Math.round(r.height * k);
    cover.getContext("2d")!.drawImage(canvas, r.x * k, r.y * k, r.width * k, r.height * k, 0, 0, cover.width, cover.height);
    camera.position.y = y; camera.updateMatrixWorld();
    smokes.forEach((m, i) => (m.visible = was[i]));
    show(false);
    renderer.render(scene, camera);
    root.classList.add("booking");
    veil = performance.now() + 700;
    reader.open("first", { cover, at: new DOMRect(at.x + c.left, at.y + c.top, at.width, at.height) });
  }
  reader.onClose = () => { if (!built) return; show(true); root.classList.remove("booking"); lastY = -1; kick(); };

  // ---------- entrance: once the loader hands over, the book rises from below the fold into place, turning once ----------
  const RISE_MS = 1700, TURN_MS = 1900;
  let rise = -2, drop = 0; // rise: -2 waiting for the loader (book hidden), -1 in place, else the start time
  function intro() {
    if (rise !== -2) return;
    if (reduce || still || !visible) { settle(); kick(); return; }
    drop = BH / 2 - scrollY0 + viewH / 2 + 0.5; // the cover's top edge starts just under the bottom of the screen
    rise = performance.now() + 120;
    kick();
  }
  function settle() { rise = -1; book.visible = true; book.position.y = 0; book.rotation.set(0, 0, 0); floatT = 0; renderer.shadowMap.needsUpdate = dirty = true; }

  // ---------- idle float: once in place, the book breathes a few px up and down with a hint of nod. Front-on, 1:1 scroll kept ----------
  const FLOAT_PX = 5, FLOAT_S = 6.5, NOD = 0.006, SWAY = 0.003; // amplitude in screen px, period in seconds, tilts in radians
  const keyY = key.position.y;
  let floatT = 0;
  function float(dt: number) {
    floatT += dt;
    const w = (Math.PI * 2) / FLOAT_S, ease = smooth(0, 1.5, floatT); // fades in, so the landing never jerks
    const y = ease * Math.sin(w * floatT) * FLOAT_PX * (viewH / vh);
    book.position.y = y;
    book.rotation.x = ease * NOD * Math.sin(w * floatT - 0.9);
    book.rotation.z = ease * SWAY * Math.sin(w * 0.5 * floatT);
    // the key light rides along, so the baked self-shadow still lines up without a new shadow pass
    key.position.y = keyY + y; key.target.position.y = y;
    key.updateMatrixWorld(); key.target.updateMatrixWorld(); key.shadow.updateMatrices(key);
    dirty = true;
  }
  function entrance(now: number) {
    if (rise === -2) { book.visible = false; return; }
    const t = now - rise;
    if (t >= TURN_MS) { settle(); return; }
    const p = Math.min(1, Math.max(0, t / RISE_MS)), q = Math.max(0, t / TURN_MS);
    book.visible = true;
    book.position.y = -drop * (1 - p) ** 3; // ease-out: quick out of the mist, gentle landing
    book.rotation.y = -Math.PI * 2 * (1 - q) ** 2.2; // one full turn, slowing to front-on
    renderer.shadowMap.needsUpdate = dirty = true;
  }

  // ---------- pointer: the book is the button ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hit = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return built && rise === -1 && ray.intersectObject(book, true).length > 0;
  };
  canvas.addEventListener("click", (e) => { if (hit(e)) open("first"); });
  let hov = 0;
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || hov) return;
    hov = requestAnimationFrame(() => { hov = 0; canvas.style.cursor = !reader.isOpen && hit(e) ? "pointer" : ""; });
  });

  // ---------- loop: renders only when something changed, steps quality down to hold 60fps ----------
  let built = false, visible = true, running = false, dirty = true, last = 0, time = 0, slow = 0, frames = 0, acc = 0, still = soft;
  function kick() { if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
  function tick(now: number) {
    const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
    follow();
    if (rise !== -1) entrance(now);
    camera.position.set(0, scrollY0, scrollZ);
    const a = reader.isOpen && now > veil ? 0 : mistA, mist = a > 0.005 && !reduce && !still && rise !== -2; // nothing moves behind an open book, or before the loader hands over
    if (mist) time += dt;
    const bob = built && rise === -1 && !reduce && !still && !reader.isOpen && book.children[0]?.visible !== false;
    if (bob) float(dt);
    for (const s of smokes) { s.material.uniforms.uTime.value = time; s.material.uniforms.uOpacity.value = a; s.visible = a > 0.005; }
    if (dirty || mist) { renderer.render(scene, camera); dirty = false; }
    // adaptive resolution: frames over budget step the pixel ratio down, never below 1
    acc += raw; frames++;
    // a machine that can't draw the mist in time even at pixel ratio 1 (no GPU): the mist stays in the picture but stops moving
    if (mist && frames === 8 && dpr <= 1 && acc / frames > 0.05) { still = true; dirty = true; }
    if (frames === 30) { if (acc / frames > 0.0185 && dpr > 1) { slow++; if (slow > 1) { dpr = Math.max(1, dpr - 0.25); resize(); slow = 0; } } else slow = 0; acc = 0; frames = 0; }
    // keep ticking only while something moves; scroll, resize and clicks wake the loop again
    if ((mist || bob || rise >= 0 || dirty) && visible && !document.hidden) requestAnimationFrame(tick);
    else running = false;
  }
  addEventListener("scroll", kick, { passive: true });
  addEventListener("resize", () => { resize(); kick(); });
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; kick(); }).observe(stage);
  document.addEventListener("visibilitychange", kick);

  resize(); follow();
  await build();
  renderer.shadowMap.needsUpdate = true;
  // startup work in small slices instead of one long freeze: one texture upload, then one shader program, per frame
  const yieldFrame = () => new Promise((ok) => requestAnimationFrame(ok));
  const tex = new Set<THREE.Texture>(), meshes: THREE.Mesh[] = [];
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    meshes.push(o);
    for (const m of [o.material].flat()) for (const v of Object.values(m)) if (v instanceof THREE.Texture) tex.add(v);
  });
  for (const t of tex) { renderer.initTexture(t); await yieldFrame(); }
  for (const m of meshes) { await renderer.compileAsync(m, camera, scene); await yieldFrame(); }
  built = true; dirty = true;
  canvas.classList.add("on"); $("load").style.opacity = "0";
  kick();
  return { open, intro };
}
