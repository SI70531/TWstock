/* TWstock 3D kit: colours, small builders (boxes, trees, lamps, people, clouds, signs) and the stage every scene runs on.
   The look is a clean miniature: cream ground, pastel buildings, soft shadows, seen from a distance so it reads as isometric. */
import { WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BoxGeometry, SphereGeometry, CylinderGeometry, ConeGeometry, CapsuleGeometry, PlaneGeometry,
  MeshStandardMaterial, MeshBasicMaterial, AmbientLight, HemisphereLight, DirectionalLight, Vector3, Vector2, Raycaster, CanvasTexture, Sprite, SpriteMaterial,
  SRGBColorSpace, PCFSoftShadowMap, RepeatWrapping, NeutralToneMapping, PMREMGenerator, FogExp2, Color, WebGLRenderTarget, HalfFloatType, Vector2 as V2, LinearFilter } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
export { Vector3, Group, Mesh, Scene };

const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const cv1 = document.createElement("canvas"); cv1.width = cv1.height = 1;
const cx1 = cv1.getContext("2d", { willReadFrequently: true });
/* a CSS colour (oklch too) as 0xRRGGBB, through a 1-pixel canvas */
export function hex(css, fallback) {
  try { cx1.clearRect(0, 0, 1, 1); cx1.fillStyle = "#808080"; cx1.fillStyle = css; cx1.fillRect(0, 0, 1, 1); const d = cx1.getImageData(0, 0, 1, 1).data; return (d[0] << 16) | (d[1] << 8) | d[2]; }
  catch (e) { return fallback || 0x808080; }
}
export const tok = (name, fb) => hex(cssVar(name), fb);
export const css = h => "#" + h.toString(16).padStart(6, "0");
export const ease = t => 1 - Math.pow(1 - t, 3);
export const mix = (a, b, k) => { const r = (a >> 16 & 255) * (1 - k) + (b >> 16 & 255) * k, g = (a >> 8 & 255) * (1 - k) + (b >> 8 & 255) * k, bl = (a & 255) * (1 - k) + (b & 255) * k; return (r << 16) | (g << 8) | bl | 0; };
export const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export const PAL = { mint: 0x9fd8c2, mint2: 0x7cc9b0, lav: 0xb9b3ee, lav2: 0x9a93de, peach: 0xf5b69a, sky: 0x9cc8f0, sky2: 0x7fb4e6, butter: 0xf6dc8a, coral: 0xf2958f, cream: 0xf4f1ea, sand: 0xe6e2d8, road: 0x8e949c, glass: 0xc9e6f2, white: 0xffffff, dark: 0x3a3f47, leaf: 0x8fd0a0, leaf2: 0x6fbf8a, trunk: 0xb89a7a, water: 0xa9e0e6, grey: 0xc9ced4 };

export const mat = (c, o) => new MeshStandardMaterial(Object.assign({ color: c, roughness: .6, metalness: .04, envMapIntensity: .55 }, o || {}));
const RB = {}; const rbox = (w, h, d) => { const k = [w, h, d].map(v => v.toFixed(2)).join(); return RB[k] || (RB[k] = new RoundedBoxGeometry(w, h, d, 3, Math.max(.008, Math.min(.07, Math.min(w, h, d) * .3)))); };
export function B(par, w, h, d, c, x, y, z, m) { const o = new Mesh(rbox(w, h, d), m || mat(c)); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; par.add(o); return o; }
export function Cy(par, rt, rb, h, c, x, y, z, seg, m) { const o = new Mesh(new CylinderGeometry(rt, rb, h, seg || 20), m || mat(c)); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; par.add(o); return o; }
export function Sp(par, r, c, x, y, z, m) { const o = new Mesh(new SphereGeometry(r, 18, 12), m || mat(c)); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; }
export function Co(par, r, h, c, x, y, z, seg) { const o = new Mesh(new ConeGeometry(r, h, seg || 16), mat(c)); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; }
export function Pl(par, w, d, c, x, y, z, m) { const o = new Mesh(new PlaneGeometry(w, d), m || mat(c)); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true; par.add(o); return o; }

/* a window texture: rows × cols of panes, some lit */
const WT = {};
export function windows(cols, rows, wall, lit, seed) {
  const key = [cols, rows, wall, lit, seed].join("|"); if (WT[key]) return WT[key];
  const c = document.createElement("canvas"), g = c.getContext("2d"), cw = 24, ch = 24; c.width = cols * cw; c.height = rows * ch;
  g.fillStyle = css(wall); g.fillRect(0, 0, c.width, c.height); const r = rng(seed || 7);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const on = r() < lit; g.fillStyle = on ? "#fff3c4" : "#9fc4d6"; g.fillRect(x * cw + 5, y * ch + 5, cw - 10, ch - 9); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return (WT[key] = t);
}
/* a tall box whose four sides have windows and whose top is plain */
export function tower(par, w, h, d, wall, x, y, z, rows, lit, seed) {
  const cols = Math.max(2, Math.round(w * 2.2)), side = mat(0xffffff, { map: windows(cols, rows, wall, lit == null ? .55 : lit, seed) }), top = mat(mix(wall, 0xffffff, .35));
  const m = new Mesh(new BoxGeometry(w, h, d), [side, side, top, top, side, side]); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; par.add(m); return m;
}

/* a text sign that always faces the camera: a white pill with a coloured dot (o.dot) and one or two lines */
export function label(lines, o) {
  o = o || {};
  const ff = getComputedStyle(document.body).fontFamily || "sans-serif", dpr = 2, size = o.size || 28;
  const c = document.createElement("canvas"), g = c.getContext("2d"), font = (b, s) => (b ? "600 " : "400 ") + s + "px " + ff;
  const sizes = lines.map((l, i) => (i === 0 ? size : size * .74)), pad = size * .5, dot = o.dot != null ? size * .5 : 0;
  const tw = Math.max(...lines.map((l, i) => { g.font = font(i === 0, sizes[i]); return g.measureText(l).width; }));
  const w = Math.ceil(tw + pad * 2 + dot), h = Math.ceil(sizes.reduce((a, s) => a + s * 1.25, 0) + pad * .9);
  c.width = w * dpr; c.height = h * dpr; g.scale(dpr, dpr); g.textBaseline = "middle";
  if (o.bg !== false) { g.shadowColor = "rgba(40,50,60,.22)"; g.shadowBlur = 6; g.shadowOffsetY = 2; g.fillStyle = o.fill || "rgba(255,255,255,.96)"; const r = Math.min(h / 2, size * .6); g.beginPath(); g.moveTo(r + 3, 3); g.arcTo(w - 3, 3, w - 3, h - 3, r); g.arcTo(w - 3, h - 3, 3, h - 3, r); g.arcTo(3, h - 3, 3, 3, r); g.arcTo(3, 3, w - 3, 3, r); g.closePath(); g.fill(); g.shadowColor = "transparent"; if (o.edge) { g.strokeStyle = o.edge; g.lineWidth = 1.5; g.stroke(); } }
  if (dot) { g.fillStyle = css(o.dot); g.beginPath(); g.arc(pad + dot * .3, h / 2, size * .22, 0, 6.283); g.fill(); }
  g.textAlign = "left"; let y = pad * .45;
  lines.forEach((l, i) => { g.font = font(i === 0, sizes[i]); g.fillStyle = (o.colors && o.colors[i]) || (i === 0 ? "#2b3139" : "#6b7480"); y += sizes[i] * .62; g.fillText(l, pad + dot, y); y += sizes[i] * .63; });
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  const s = new Sprite(new SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })), k = o.scale || .017; s.scale.set(w * k, h * k, 1); s.renderOrder = 5; return s;
}
export function relabel(s, lines, o) { const n = label(lines, o); s.material.map.dispose(); s.material.map = n.material.map; s.scale.copy(n.scale); n.material.dispose(); }

/* a speech bubble that rises and fades: `bubbles` holds the live ones, the stage's tick moves them */
export function bubble(par, list, pos, text, color, ttl) {
  const s = label([text], { size: 30, dot: color, scale: .02 }); s.position.copy(pos); par.add(s); list.push({ s, t: 0, ttl: ttl || 3, y0: pos.y }); return s;
}
export function tickBubbles(list, dt, par) { for (let i = list.length - 1; i >= 0; i--) { const b = list[i]; b.t += dt; const k = b.t / b.ttl; b.s.position.y = b.y0 + Math.min(1, k * 3) * .5 + k * .3; b.s.material.opacity = k < .75 ? 1 : Math.max(0, 1 - (k - .75) * 4); if (k >= 1) { par.remove(b.s); b.s.material.map.dispose(); b.s.material.dispose(); list.splice(i, 1); } } }

/* little things that make the miniature feel lived in */
export function tree(par, x, z, s, r) {
  s = s || 1; const g = new Group(); g.position.set(x, 0, z); const pick = r ? r() : .5;
  Cy(g, .07 * s, .1 * s, .5 * s, PAL.trunk, 0, .25 * s, 0, 8);
  if (pick < .45) { Sp(g, .46 * s, PAL.leaf, 0, .85 * s, 0); Sp(g, .3 * s, PAL.leaf2, .14 * s, 1.15 * s, .05 * s); }
  else if (pick < .8) { Co(g, .42 * s, .8 * s, PAL.leaf2, 0, .85 * s, 0); Co(g, .32 * s, .6 * s, PAL.leaf, 0, 1.22 * s, 0); }
  else { Sp(g, .36 * s, PAL.peach, 0, .85 * s, 0); Sp(g, .24 * s, PAL.coral, .15 * s, 1.08 * s, 0); }
  par.add(g); return g;
}
export function lamp(par, x, z, h) { h = h || 1.5; const g = new Group(); g.position.set(x, 0, z); Cy(g, .03, .04, h, PAL.dark, 0, h / 2, 0, 6); const l = new Mesh(new SphereGeometry(.07, 10, 8), new MeshBasicMaterial({ color: 0xfff1b8, toneMapped: false })); l.position.set(0, h + .02, 0); g.add(l); par.add(g); return g; }
export function person(par, c, skin) { const g = new Group(); const b = new Mesh(new CapsuleGeometry(.07, .16, 4, 8), mat(c)); b.position.y = .2; b.castShadow = true; const h = new Mesh(new SphereGeometry(.06, 10, 8), mat(skin || 0xf1c9a5)); h.position.y = .42; g.add(b, h); par.add(g); return g; }
export function cloud(par, x, y, z, s) { const g = new Group(), m = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .92 }); [[0, 0, 0, 1.2], [1.1, -.1, .2, .9], [-1.0, -.12, -.1, .85], [.4, .3, -.2, .8]].forEach(([a, b, c, r]) => { const o = new Mesh(new SphereGeometry(r * s, 14, 10), m); o.position.set(a * s, b * s, c * s); o.scale.y = .55; g.add(o); }); g.position.set(x, y, z); par.add(g); return g; }
export function car(par, color) { const g = new Group(); B(g, .9, .22, .46, color, 0, .2, 0); B(g, .46, .2, .4, PAL.glass, -.04, .4, 0); [[-.3, -.24], [.3, -.24], [-.3, .24], [.3, .24]].forEach(([x, z]) => Cy(g, .09, .09, .08, PAL.dark, x, .1, z, 10).rotation.x = Math.PI / 2); par.add(g); return g; }

/* the stage: renderer with soft shadows, a far camera (so it reads as isometric), orbit controls, a loop that only runs while the page is shown */
/* the two map looks: colours for ground, roads, river, blocks, labels, and how the light and glow are set */
export function S_look(dark) {
  return dark
    ? { dark: 1, bg: 0x0a0c0f, fog: .0042, ground: 0x161a1f, road: 0x0d1014, line: 0x252b33, river: 0x0c1a28, riverHi: 0x2a4f70, block: [0x2a3039, 0x434b56], top: 0x4a525d, plaza: 0x1b2026,
        sky: 0x8ea4bf, gnd: 0x0a0c0f, hemi: .9, amb: .08, sunC: 0xdfe8ff, sun: 1.9, exp: 1.0, bloom: [1.1, .5, 1.0], ink: "#e8edf2", sub: "#8b95a1", pill: "rgba(14,17,21,.88)", edge: "rgba(255,255,255,.08)" }
    : { dark: 0, bg: 0xe9edf1, fog: .0032, ground: 0xdfe4e9, road: 0xf2f4f6, line: 0xe8ebee, river: 0xbfd3e0, riverHi: 0xd3e2ec, block: [0xc6cdd5, 0xdde2e7], top: 0xeef1f4, plaza: 0xe8ecf0,
        sky: 0xffffff, gnd: 0xc9d0d8, hemi: .85, amb: .1, sunC: 0xfff4e4, sun: 2.0, exp: .95, bloom: null, ink: "#1e242c", sub: "#6b7480", pill: "rgba(255,255,255,.94)", edge: "rgba(20,30,40,.10)" };
}
export function stage(host, o) {
  const calm = o.calm || (() => false);
  const r = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: "low-power" });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.setClearColor(0x000000, 1); r.shadowMap.enabled = true; r.shadowMap.type = PCFSoftShadowMap; r.toneMapping = NeutralToneMapping; r.toneMappingExposure = .9; r.outputColorSpace = SRGBColorSpace;
  host.appendChild(r.domElement); r.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline:none";
  const scene = new Scene(), cam = new PerspectiveCamera(24, 1, 1, 400);
  { const pm = new PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .3; pm.dispose(); }
  /* the look follows the site theme: a night map (dark) or a hazy day map (light) */
  const L = S_look(o.dark); scene.background = new Color(L.bg); scene.fog = new FogExp2(L.bg, L.fog);
  scene.add(new HemisphereLight(L.sky, L.gnd, L.hemi)); scene.add(new AmbientLight(0xffffff, L.amb));
  const sun = new DirectionalLight(L.sunC, L.sun); sun.position.set(-22, 34, 16); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 30, bottom: -30, near: 1, far: 110 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(sun);
  r.toneMappingExposure = L.exp;
  const comp = new EffectComposer(r, new WebGLRenderTarget(2, 2, { type: HalfFloatType, samples: 4 }));
  comp.addPass(new RenderPass(scene, cam)); if (L.bloom) comp.addPass(new UnrealBloomPass(new V2(256, 256), L.bloom[0], L.bloom[1], L.bloom[2])); comp.addPass(new OutputPass());
  const ctl = new OrbitControls(cam, r.domElement); ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.maxPolarAngle = Math.PI * .44; ctl.minPolarAngle = Math.PI * .12; ctl.minDistance = 14; ctl.maxDistance = 140; ctl.enablePan = false;
  const S = { look: L, r, scene, cam, ctl, tick: [], running: false, raf: 0, last: 0, disposed: false, calm, w: 0, h: 0 };
  const size = () => { const w = Math.max(120, host.clientWidth), h = Math.max(160, host.clientHeight); r.setSize(w, h, false); comp.setPixelRatio(r.getPixelRatio()); comp.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); S.w = w; S.h = h; if (S.onSize) S.onSize(); };
  const loop = now => { if (!S.running || S.disposed) return; S.raf = requestAnimationFrame(loop); const dt = Math.min(0.1, (now - (S.last || now)) / 1000); S.last = now; S.tick.slice().forEach(f => f(dt, now)); ctl.update(); comp.render(); };
  S.resume = () => { if (S.running || S.disposed) return; S.running = true; S.last = 0; size(); S.raf = requestAnimationFrame(loop); };
  S.pause = () => { S.running = false; cancelAnimationFrame(S.raf); };
  S.resize = size;
  /* the view: an angle from the south-east, far enough that all of it fits the stage whatever its shape */
  S.fit = (hx, hz, az, el) => { const t = Math.tan(cam.fov * Math.PI / 360), d = Math.max(hx * 1.0 / (t * cam.aspect), hz * 1.35 / t) * 1.04; az = az == null ? .62 : az; el = el == null ? .66 : el; cam.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); ctl.target.set(0, 0, 0); ctl.maxDistance = d * 1.7; ctl.minDistance = d * .35; };
  r.domElement.addEventListener("pointerdown", () => { S.touched = true; S.cine(false); });
  r.domElement.addEventListener("wheel", () => { S.cine(false); }, { passive: true });
  /* 斜角運鏡: a low camera that circles slowly and leans toward what `focus` returns (a moving courier), until the user takes over */
  const C = { on: false, az: .55, at: null };
  S.cine = (on, focus) => {
    if (focus) C.focus = focus;
    on = !!on && !calm(); if (on === C.on) return C.on;
    C.on = on; ctl.autoRotate = false;
    if (on) { C.az = Math.atan2(cam.position.x - ctl.target.x, cam.position.z - ctl.target.z); C.at = ctl.target.clone(); }
    else if (!S.touched && S.onSize) S.onSize();
    if (S.onCine) S.onCine(on);
    return C.on;
  };
  S.tick.push(dt => {
    if (!C.on || calm()) return;
    const f = (C.focus && C.focus()) || { x: 0, z: 0 }, d = ctl.maxDistance / 1.7 * (S.cineFar || .56), el = S.cineEl || .36, k = Math.min(1, dt * 1.1);
    C.az += dt * .09; C.at.x += (f.x * .7 - C.at.x) * k; C.at.z += (f.z * .7 - C.at.z) * k; C.at.y += (1 - C.at.y) * k;
    const want = cam.position.clone().set(C.at.x + Math.sin(C.az) * Math.cos(el) * d, C.at.y + Math.sin(el) * d, C.at.z + Math.cos(C.az) * Math.cos(el) * d);
    ctl.target.lerp(C.at, Math.min(1, dt * 2)); cam.position.lerp(want, Math.min(1, dt * 1.6));
  });
  let rq = 0; const ro = window.ResizeObserver ? new ResizeObserver(() => { if (rq) return; rq = requestAnimationFrame(() => { rq = 0; if (S.running && !S.disposed && (Math.abs(host.clientWidth - S.w) > 1 || Math.abs(host.clientHeight - S.h) > 1)) size(); }); }) : null; if (ro) ro.observe(host);
  S.dispose = () => { S.disposed = true; S.pause(); if (ro) ro.disconnect(); ctl.dispose(); scene.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) (Array.isArray(x.material) ? x.material : [x.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); comp.dispose(); if (scene.environment) scene.environment.dispose(); r.dispose(); if (r.domElement.parentNode) r.domElement.parentNode.removeChild(r.domElement); };
  size();
  return S;
}

export function pointer(S, host, pick, hover, click) {
  const ray = new Raycaster(), m = new Vector2(); let down = null;
  const at = e => { const b = S.r.domElement.getBoundingClientRect(); m.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(m, S.cam); return pick(ray); };
  const el = S.r.domElement;
  el.addEventListener("pointermove", e => { if (e.buttons) return; const h = at(e); el.style.cursor = h ? "pointer" : "grab"; hover(h, e); });
  el.addEventListener("pointerleave", () => hover(null));
  el.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; S.ctl.autoRotate = false; });
  el.addEventListener("pointerup", e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) { const h = at(e); if (h) click(h, e); } down = null; });
}
/* an invisible box over a building so it can be hovered and clicked */
export function hit(par, w, h, d, x, y, z, key) { const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); m.position.set(x, y, z); m.userData.key = key; par.add(m); return m; }
