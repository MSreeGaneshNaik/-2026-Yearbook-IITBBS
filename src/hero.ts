// The landing hero: a photoreal leather yearbook rising out of a glowing mist (three.js).
// Scroll reveals it 1:1 with the page; a click opens the cover and hands over to the HTML reader.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { PAGE_ASPECT, type Reader, type Where } from "./reader";
import { bake, coverMask, endpaper, firstPage, pageLines, spineMask, stripes } from "./textures";

const BW = 3.0, BH = 4.0, T = 0.62, BT = 0.075; // board width/height, text block thickness, board thickness
const PW = BW - 0.17, PH = BH - 0.12; // text block face
const OPEN_S = 1.45; // seconds for the cover to swing open
const TAN = Math.tan(THREE.MathUtils.degToRad(15));
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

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

export interface Hero { open(where: Where): void }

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
  renderer.shadowMap.autoUpdate = false; // the book only moves while it opens: re-render shadows only then
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environmentIntensity = 0.6;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  // ---------- book ----------
  const book = new THREE.Group(), hinge = new THREE.Group();
  scene.add(book);
  const sheen = { sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color("#6d6760"), clearcoat: 0.25, clearcoatRoughness: 0.5 };
  async function build() {
    await Promise.all(["300 100px Unbounded", "400 100px Unbounded", '500 40px "Inter Variable"', '600 40px "Inter Variable"', "400 100px Anton", "500 40px Oswald"].map((f) => document.fonts.load(f))).catch(() => {});
    const cm = await coverMask(await emblemSvg), sm = spineMask();
    const [cover, spine, tile, endTex, p1Tex] = await Promise.all([
      bake(cm.w, cm.h, cm.mask, 46), bake(sm.w, sm.h, sm.mask), bake(512, 512, null),
      endpaper((BW - 0.12) / (BH - 0.12)), firstPage(PW / PH),
    ]);
    for (const s of [cover, spine, tile]) for (const t of [s.map, s.orm, s.normal]) t.anisotropy = aniso;
    for (const t of [tile.map, tile.orm, tile.normal]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 4); }
    const leather = (s: typeof cover, metal: boolean, side: THREE.Side = THREE.FrontSide) => new THREE.MeshPhysicalMaterial({
      map: s.map, roughnessMap: s.orm, metalnessMap: metal ? s.orm : null, normalMap: s.normal, roughness: 1, metalness: metal ? 1 : 0, side, ...sheen,
    });
    const gilt = (v: boolean) => { const t = pageLines(v); return new THREE.MeshStandardMaterial({ color: "#d9bd86", map: t, bumpMap: t, bumpScale: 1.2, metalness: 0.85, roughness: 0.38 }); };
    const paper = new THREE.MeshStandardMaterial({ color: "#efe9de", roughness: 0.9 });
    const gTop = gilt(false), gSide = gilt(true);
    // printed pages are unlit and untoned so they match the HTML reader pixel for pixel at hand-off
    const flat = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, toneMapped: false });

    const front = new THREE.Mesh(new RoundedBoxGeometry(BW, BH, BT, 6, 0.032), leather(cover, true));
    front.position.x = BW / 2 - 0.02;
    const inside = new THREE.Mesh(new THREE.PlaneGeometry(BW - 0.12, BH - 0.12), flat(endTex));
    inside.rotation.y = Math.PI; inside.position.z = -BT / 2 - 0.002;
    front.add(inside);
    hinge.position.set(-BW / 2 + 0.02, 0, T / 2 + BT / 2);
    hinge.add(front);
    const back = new THREE.Mesh(new RoundedBoxGeometry(BW, BH, BT, 6, 0.032), leather(tile, false, THREE.DoubleSide));
    back.position.z = -(T / 2 + BT / 2);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(PW, PH, T), [gSide, paper, gTop, gTop, flat(p1Tex), paper]);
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
    const ribbon = new THREE.Mesh(rg, new THREE.MeshPhysicalMaterial({ color: "#b8925a", roughness: 0.35, metalness: 0.1, sheen: 1, sheenColor: new THREE.Color("#f3dcae"), sheenRoughness: 0.3, side: THREE.DoubleSide }));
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
  let vw = 1, vh = 1, dpr = Math.min(devicePixelRatio || 1, 2), viewH = 4, f0 = 0, span = 1, scrollY0 = 0, scrollZ = 10;
  function resize() {
    vw = innerWidth; vh = stage.clientHeight;
    renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh; camera.updateProjectionMatrix();
    viewH = Math.max(3.9, (BW * 1.1) / camera.aspect); f0 = Math.max(0.06, 0.5 - 2 / viewH);
    span = Math.max(1, (2 + 0.42 - f0 * viewH) * (vh / viewH) + 28); // scroll until the whole book and ribbon show
    hero.style.height = vh + span + "px";
    scrollZ = viewH / 2 / TAN;
    stage.style.setProperty("--top", Math.min(82, (f0 + 2.05 / viewH) * 100).toFixed(2));
    dirty = true;
  }
  let lastY = -1, mistA = 1;
  /** Scroll position -> camera height, title, symbol parallax and mist. */
  function follow() {
    const y = Math.min(span, Math.max(0, scrollY - hero.offsetTop));
    if (y === lastY) return;
    lastY = y; dirty = true;
    const p = y / span;
    scrollY0 = (0.5 - f0) * viewH - (y * viewH) / vh;
    title.style.transform = `translate3d(0,${-y}px,0)`;
    syms.style.setProperty("--sy", y.toFixed(1));
    stage.style.setProperty("--fog", (1 - smooth(0, 0.7, p)).toFixed(3));
    mistA = 1 - smooth(0, 0.8, p);
    go.classList.toggle("on", p > 0.55);
  }

  // ---------- open / close ----------
  let openT = 0, dir = 0, where: Where = "first";
  const camOpen = new THREE.Vector3();
  let shift = 0;
  function open(to: Where) {
    if (dir || reader.isOpen) return;
    if (!built || !visible) { reader.open(to); return; } // not on screen: skip the cover animation
    where = to;
    const t = reader.target(), r = canvas.getBoundingClientRect();
    const ppu = t.pw / PW, view = vh / ppu; // px per world unit on the page plane
    shift = t.spread ? BW / 2 : 0;
    const wx = t.spread ? 0 : 0.025; // world x of the gutter (spread) or the page centre (single)
    // line up the page tops: page 1 is laid out from the top, so a taller phone page only adds photo at the bottom
    const top = t.cy - t.ph / 2 - r.top;
    camOpen.set(wx - (t.cx - r.left - vw / 2) / ppu, PH / 2 + (top - vh / 2) / ppu, T / 2 + view / 2 / TAN);
    root.classList.add("booking");
    dir = 1;
    if (reduce) openT = 0.999;
    kick();
  }
  reader.onClose = () => { if (!built || openT === 0) return; dir = -1; if (reduce) openT = 0.001; kick(); };

  // ---------- pointer: the book is the button ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hit = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return built && ray.intersectObject(book, true).length > 0;
  };
  canvas.addEventListener("click", (e) => { if (!dir && openT === 0 && hit(e)) open("first"); });
  let hov = 0;
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || hov) return;
    hov = requestAnimationFrame(() => { hov = 0; canvas.style.cursor = openT === 0 && hit(e) ? "pointer" : ""; });
  });

  // ---------- loop: renders only when something changed, steps quality down to hold 60fps ----------
  let built = false, visible = true, running = false, dirty = true, last = 0, time = 0, slow = 0, frames = 0, acc = 0;
  function kick() { if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (dir) {
      openT = Math.min(1, Math.max(0, openT + (dir * dt) / OPEN_S));
      renderer.shadowMap.needsUpdate = dirty = true;
      if (openT >= 1 && dir > 0) { dir = 0; openT = 1; reader.open(where); }
      if (openT <= 0 && dir < 0) { dir = 0; openT = 0; root.classList.remove("booking"); lastY = -1; }
    }
    follow();
    const e = ease(openT);
    hinge.rotation.y = -Math.PI * ease(smooth(0.06, 0.86, openT));
    book.position.x = shift * e;
    camera.position.set(lerp(0, camOpen.x, e), lerp(scrollY0, camOpen.y, e), lerp(scrollZ, camOpen.z, e));
    const a = mistA * (1 - e), mist = a > 0.005 && !reduce;
    if (mist) time += dt;
    for (const s of smokes) { s.material.uniforms.uTime.value = time; s.material.uniforms.uOpacity.value = a; s.visible = a > 0.005; }
    if (dirty || mist) { renderer.render(scene, camera); dirty = false; }
    // adaptive resolution: frames over budget step the pixel ratio down, never below 1
    acc += dt; frames++;
    if (frames === 30) { if (acc / frames > 0.0185 && dpr > 1) { slow++; if (slow > 1) { dpr = Math.max(1, dpr - 0.25); resize(); slow = 0; } } else slow = 0; acc = 0; frames = 0; }
    // keep ticking only while something moves; scroll, resize and clicks wake the loop again
    if ((mist || dir !== 0) && visible && !document.hidden) requestAnimationFrame(tick);
    else running = false;
  }
  addEventListener("scroll", kick, { passive: true });
  addEventListener("resize", () => { resize(); kick(); });
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; kick(); }).observe(stage);
  document.addEventListener("visibilitychange", kick);

  resize(); follow();
  await build();
  renderer.shadowMap.needsUpdate = true;
  renderer.compile(scene, camera);
  built = true; dirty = true;
  canvas.classList.add("on"); $("load").style.opacity = "0";
  kick();
  return { open };
}
