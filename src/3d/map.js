/* The shared city map for both 3D scenes: a grid of avenues, a river with bridges, thousands of blocks (one instanced mesh),
   ground lettering for districts, hub markers (dashed rings that spin while busy) and glowing couriers with trails. */
import { Group, Mesh, InstancedMesh, Object3D, Color, Vector3, BoxGeometry, PlaneGeometry, CircleGeometry, RingGeometry, SphereGeometry, CylinderGeometry,
  MeshBasicMaterial, MeshStandardMaterial, BufferGeometry, BufferAttribute, Line, LineBasicMaterial, CanvasTexture, SRGBColorSpace, DoubleSide, AdditiveBlending } from "three";
import { rng, mix, css, ease, label } from "./kit.js";

export const COLS = [-30, -20, -10, 0, 10, 20, 30], ROWS = [-18, -10, 3, 11, 19], EXT = { x: 34, z: 23 };
export const riverZ = x => -3.6 + 1.1 * Math.sin(x * .085 + .6), RIVER_W = 2.5;

/* a flat word painted on the ground, like district names on a map */
export function ground(par, text, x, z, size, color, rot) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), ff = getComputedStyle(document.body).fontFamily || "sans-serif", px = 64;
  g.font = "600 " + px + "px " + ff; const sp = px * .28, w = [...text].reduce((a, ch) => a + g.measureText(ch).width + sp, 0) + 8;
  c.width = Math.ceil(w); c.height = Math.ceil(px * 1.3); g.font = "600 " + px + "px " + ff; g.fillStyle = color; g.textBaseline = "middle";
  let cx = 4; [...text].forEach(ch => { g.fillText(ch, cx, c.height / 2); cx += g.measureText(ch).width + sp; });
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  const m = new Mesh(new PlaneGeometry(c.width / c.height * size, size), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  m.rotation.set(-Math.PI / 2, 0, rot || 0); m.position.set(x, .06, z); m.renderOrder = 2; par.add(m); return m;
}

/* the base map. `clear` lists circles to keep free of blocks (hubs, plazas); `tall(x, z)` gives the height cap at a spot */
export function city(par, L, o) {
  const R = rng(o.seed || 7), root = new Group(); par.add(root);
  const W = EXT.x * 2, D = EXT.z * 2;
  const slab = new Mesh(new BoxGeometry(W + 1, 1, D + 1), new MeshStandardMaterial({ color: mix(L.ground, L.dark ? 0x000000 : 0xffffff, .25), roughness: .95 })); slab.position.y = -.5; slab.receiveShadow = true; root.add(slab);
  const gnd = new Mesh(new PlaneGeometry(W, D), new MeshStandardMaterial({ color: L.ground, roughness: .95 })); gnd.rotation.x = -Math.PI / 2; gnd.receiveShadow = true; root.add(gnd);
  const roadM = new MeshStandardMaterial({ color: L.road, roughness: .9 }), lineM = new MeshBasicMaterial({ color: L.line, fog: true });
  COLS.forEach(x => { const m = new Mesh(new PlaneGeometry(1.7, D), roadM); m.rotation.x = -Math.PI / 2; m.position.set(x, .012, 0); m.receiveShadow = true; root.add(m); const l = new Mesh(new PlaneGeometry(.05, D), lineM); l.rotation.x = -Math.PI / 2; l.position.set(x, .02, 0); root.add(l); });
  ROWS.forEach(z => { const m = new Mesh(new PlaneGeometry(W, 1.7), roadM); m.rotation.x = -Math.PI / 2; m.position.set(0, .014, z); m.receiveShadow = true; root.add(m); const l = new Mesh(new PlaneGeometry(W, .05), lineM); l.rotation.x = -Math.PI / 2; l.position.set(0, .022, z); root.add(l); });
  /* the river: a strip that bends, with a lighter bank line and a bridge at each avenue */
  { const n = 120, pos = [], idx = []; for (let i = 0; i <= n; i++) { const x = -EXT.x + W * i / n, z = riverZ(x); pos.push(x, .03, z - RIVER_W, x, .03, z + RIVER_W); if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const geo = new BufferGeometry(); geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const riv = new Mesh(geo, new MeshStandardMaterial({ color: L.river, roughness: .25, metalness: .2, side: DoubleSide })); riv.receiveShadow = true; root.add(riv);
    [-1, 1].forEach(sg => { const p = []; for (let i = 0; i <= n; i++) { const x = -EXT.x + W * i / n; p.push(new Vector3(x, .045, riverZ(x) + sg * RIVER_W)); } root.add(new Line(new BufferGeometry().setFromPoints(p), new LineBasicMaterial({ color: L.riverHi }))); });
    COLS.forEach(x => { const z = riverZ(x), b = new Mesh(new BoxGeometry(1.9, .22, RIVER_W * 2 + 1.2), new MeshStandardMaterial({ color: L.block[1], roughness: .8 })); b.position.set(x, .11, z); b.castShadow = b.receiveShadow = true; root.add(b); }); }
  /* the blocks: lots on a 2-unit pitch, kept off avenues, the river and the clear circles; some lots split into smaller buildings */
  const lots = [];
  const free = (x, z, r) => !COLS.some(c => Math.abs(x - c) < 1.25 + r) && !ROWS.some(c => Math.abs(z - c) < 1.25 + r) && Math.abs(z - riverZ(x)) > RIVER_W + .7 + r && !(o.clear || []).some(c => Math.hypot(x - c[0], z - c[1]) < c[2] + r) && Math.abs(x) < EXT.x - .8 && Math.abs(z) < EXT.z - .8;
  for (let x = -EXT.x + 1.2; x < EXT.x - 1; x += 2) for (let z = -EXT.z + 1.2; z < EXT.z - 1; z += 2) {
    if (!free(x, z, .75)) continue;
    const cap = o.tall ? o.tall(x, z) : 3, split = R();
    const put = (px, pz, w, d) => { if (!free(px, pz, Math.max(w, d) / 2)) return; const k = R(); lots.push({ x: px, z: pz, w, d, h: .25 + Math.pow(k, 2.4) * cap + R() * .25, c: R() }); };
    if (split < .45) put(x, z, 1.55, 1.55);
    else if (split < .75) { put(x - .42, z, .7, 1.55); put(x + .42, z, .7, 1.55); }
    else { [[-.42, -.42], [.42, -.42], [-.42, .42], [.42, .42]].forEach(([a, b]) => { if (R() < .9) put(x + a, z + b, .7, .7); }); }
  }
  const box = new BoxGeometry(1, 1, 1); box.translate(0, .5, 0);
  const inst = new InstancedMesh(box, new MeshStandardMaterial({ color: 0xffffff, roughness: .82, metalness: .05 }), lots.length);
  inst.castShadow = inst.receiveShadow = true; const tmp = new Object3D(), col = new Color();
  lots.forEach((l, i) => { col.setHex(mix(L.block[0], L.block[1], Math.min(1, l.c * .7 + l.h / 9))); inst.setColorAt(i, col); });
  root.add(inst);
  /* window glints on the taller blocks at night: tiny lit squares, one instanced mesh */
  let glint = null;
  if (L.dark) { const g = []; lots.forEach(l => { if (l.h < 1.6) return; const n = Math.floor(l.h * 1.4); for (let k = 0; k < n; k++) if (R() < .35) g.push({ l, y: .4 + R() * (l.h - .6), side: Math.floor(R() * 4), u: R() - .5 }); });
    glint = new InstancedMesh(new PlaneGeometry(.12, .09), new MeshBasicMaterial({ color: 0xffd98a, toneMapped: false, side: DoubleSide }), g.length); glint.userData.list = g; root.add(glint); }
  /* grow: every block rises together over `dur` seconds (k = 0..1) */
  const grow = k => {
    const e = ease(Math.max(0, Math.min(1, k)));
    lots.forEach((l, i) => { tmp.position.set(l.x, 0, l.z); tmp.rotation.set(0, 0, 0); tmp.scale.set(l.w, Math.max(.001, l.h * e), l.d); tmp.updateMatrix(); inst.setMatrixAt(i, tmp.matrix); });
    inst.instanceMatrix.needsUpdate = true;
    if (glint) { glint.userData.list.forEach((q, i) => { const l = q.l, y = q.y * e, hw = l.w / 2 + .01, hd = l.d / 2 + .01, s = e > .98 ? 1 : 0;
      const p = [[l.x + q.u * l.w * .8, l.z + hd, 0], [l.x + q.u * l.w * .8, l.z - hd, Math.PI], [l.x + hw, l.z + q.u * l.d * .8, Math.PI / 2], [l.x - hw, l.z + q.u * l.d * .8, -Math.PI / 2]][q.side];
      tmp.position.set(p[0], y, p[1]); tmp.rotation.set(0, p[2], 0); tmp.scale.setScalar(s || .0001); tmp.updateMatrix(); glint.setMatrixAt(i, tmp.matrix); }); glint.instanceMatrix.needsUpdate = true; }
  };
  grow(0);
  return { root, inst, glint, grow, lots };
}

/* a hub: a plaza disc, a dashed ring that turns (fast while busy), a centre light, a soft demand glow, and a label */
export function hub(par, L, x, z, color, r) {
  r = r || 2.2; const g = new Group(); g.position.set(x, 0, z); par.add(g);
  const plaza = new Mesh(new CircleGeometry(r + .6, 48), new MeshStandardMaterial({ color: L.plaza, roughness: .9 })); plaza.rotation.x = -Math.PI / 2; plaza.position.y = .03; plaza.receiveShadow = true; g.add(plaza);
  const ringM = new MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: .9, side: DoubleSide, fog: false }), ring = new Group(); ring.position.y = .07; g.add(ring);
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, s = new Mesh(new RingGeometry(r - .07, r + .07, 6, 1, a, Math.PI * 2 / 18 * .55), ringM); s.rotation.x = -Math.PI / 2; ring.add(s); }
  const inner = new Mesh(new RingGeometry(r * .42, r * .42 + .06, 48), ringM); inner.rotation.x = -Math.PI / 2; inner.position.y = .075; g.add(inner);
  const pulseM = new MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0, side: DoubleSide, fog: false }), pulse = new Mesh(new RingGeometry(r * .9, r, 64), pulseM); pulse.rotation.x = -Math.PI / 2; pulse.position.y = .08; g.add(pulse);
  const coreM = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(L.dark ? 2.2 : 1), toneMapped: false }), core = new Mesh(new SphereGeometry(.22, 16, 12), coreM); core.position.y = .35; g.add(core);
  const beam = new Mesh(new CylinderGeometry(.025, .025, 2.2, 6), new MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: L.dark ? .55 : .7, fog: false })); beam.position.y = 1.35; g.add(beam);
  const heatM = new MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: L.dark ? AdditiveBlending : 1, fog: false }), heat = new Mesh(new CircleGeometry(1, 48), heatM); heat.rotation.x = -Math.PI / 2; heat.position.y = .05; g.add(heat);
  const H = { g, ring, pulse, pulseM, core, heat, heatM, color, r, busy: 0, n: 0, t: Math.random() * 6, lab: null, x, z };
  H.tick = (dt, calm) => { H.t += dt; const on = H.busy > 0; if (!calm) ring.rotation.y += dt * (on ? 1.6 : .25);
    const k = (H.t * (on ? 1.1 : .45)) % 1; pulse.scale.setScalar(.6 + k * 1.1); pulseM.opacity = (on ? .55 : .14) * (1 - k);
    core.scale.setScalar(on ? 1 + .3 * Math.sin(H.t * 9) : 1); };
  return H;
}

/* a courier: a glowing dot that follows a path on the avenues and leaves a fading trail */
export function courier(par, L, color, path, speed) {
  const N = 26, c = new Color(color), bg = new Color(L.bg), m = new MeshBasicMaterial({ color: c.clone().multiplyScalar(L.dark ? 2.4 : 1), toneMapped: false });
  const dot = new Mesh(new SphereGeometry(.2, 12, 10), m); par.add(dot);
  const pos = new Float32Array(N * 3), cols = new Float32Array(N * 3), geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3)); geo.setAttribute("color", new BufferAttribute(cols, 3));
  const trail = new Line(geo, new LineBasicMaterial({ vertexColors: true, toneMapped: false, fog: false })); par.add(trail);
  const K = { dot, trail, path: null, cum: null, total: 0, d: 0, done: false, color: c, n: 0 };
  K.go = (pts, col) => { K.path = pts.map(p => new Vector3(p[0], .3, p[1])); K.cum = [0]; for (let i = 1; i < K.path.length; i++) K.cum.push(K.cum[i - 1] + K.path[i].distanceTo(K.path[i - 1])); K.total = K.cum[K.cum.length - 1]; K.d = 0; K.done = false; if (col != null) { K.color.setHex(col); m.color.copy(K.color).multiplyScalar(L.dark ? 2.4 : 1); } };
  K.at = d => { d = Math.max(0, Math.min(K.total, d)); let i = 1; while (i < K.cum.length - 1 && K.cum[i] < d) i++; const a = K.path[i - 1], b = K.path[i]; return a.clone().lerp(b, (d - K.cum[i - 1]) / Math.max(1e-6, K.cum[i] - K.cum[i - 1])); };
  K.tick = (dt, v) => { if (!K.done) { K.d += v * dt; if (K.d >= K.total) { K.d = K.total; K.done = true; } }
    const p = K.at(K.d); dot.position.copy(p);
    for (let i = N - 1; i > 0; i--) { pos[i * 3] = pos[(i - 1) * 3]; pos[i * 3 + 1] = pos[(i - 1) * 3 + 1]; pos[i * 3 + 2] = pos[(i - 1) * 3 + 2]; }
    pos[0] = p.x; pos[1] = .28; pos[2] = p.z; if (K.n < N) { for (let i = K.n; i < N; i++) { pos[i * 3] = p.x; pos[i * 3 + 1] = .28; pos[i * 3 + 2] = p.z; } K.n = N; }
    for (let i = 0; i < N; i++) { const f = 1 - i / N, q = K.color.clone().lerp(bg, 1 - f * f); cols[i * 3] = q.r; cols[i * 3 + 1] = q.g; cols[i * 3 + 2] = q.b; }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; };
  K.free = () => { par.remove(dot, trail); geo.dispose(); m.dispose(); trail.material.dispose(); };
  K.go(path); return K;
}

/* a path on the avenues between two intersections: along the row first, then up the column (bridges carry it over the river) */
export const lpath = (a, b) => (a[0] === b[0] || a[1] === b[1]) ? [a, b] : [a, [b[0], a[1]], b];

/* a route drawn on the ground while it is in use */
export function routeLine(par, pts, color, L) {
  const m = new LineBasicMaterial({ color, transparent: true, opacity: L.dark ? .55 : .7, toneMapped: false, fog: false });
  const l = new Line(new BufferGeometry().setFromPoints(pts.map(p => new Vector3(p[0], .09, p[1]))), m); par.add(l); return { l, m };
}
export { label };
