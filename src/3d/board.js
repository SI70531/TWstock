/* TWstock 3D 看板: the three.js part (bundled by tools/build.py into assets/board3d.js, loaded only when the 3D page is opened).
   It knows nothing about the site: the page (src/js/pages/board3d.js) gives it requests and stock rows and gets clicks back.
     TWB3.pipeline(host, o) -> { start(ev), end(ev), nodes, pause(), resume(), resize(), dispose() }   the data pipeline
     TWB3.city(host, o)     -> { set(rows), pause(), resume(), resize(), dispose() }                  the watchlist as buildings */
import { WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BoxGeometry, SphereGeometry, CylinderGeometry, RingGeometry, PlaneGeometry,
  MeshStandardMaterial, MeshBasicMaterial, AmbientLight, DirectionalLight, Vector3, Vector2, Raycaster, CanvasTexture, Sprite, SpriteMaterial,
  BufferGeometry, Line, LineBasicMaterial, QuadraticBezierCurve3, SRGBColorSpace, DoubleSide } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const cv1 = document.createElement("canvas"); cv1.width = cv1.height = 1;
const cx1 = cv1.getContext("2d", { willReadFrequently: true });
/* a CSS colour (oklch too) as 0xRRGGBB, through a 1-pixel canvas */
function hex(css, fallback) {
  try { cx1.clearRect(0, 0, 1, 1); cx1.fillStyle = "#808080"; cx1.fillStyle = css; cx1.fillRect(0, 0, 1, 1); const d = cx1.getImageData(0, 0, 1, 1).data; return (d[0] << 16) | (d[1] << 8) | d[2]; }
  catch (e) { return fallback || 0x808080; }
}
const tok = (name, fb) => hex(cssVar(name), fb);
const css = h => "#" + h.toString(16).padStart(6, "0");
const ease = t => 1 - Math.pow(1 - t, 3);

/* a text label that always faces the camera */
function label(lines, o) {
  o = o || {};
  const ff = getComputedStyle(document.body).fontFamily || "sans-serif", dpr = 2, size = o.size || 28;
  const c = document.createElement("canvas"), g = c.getContext("2d");
  const font = (b, s) => (b ? "600 " : "400 ") + s + "px " + ff;
  g.font = font(1, size); const w = Math.ceil(Math.max(...lines.map((l, i) => { g.font = font(i === 0, i === 0 ? size : size * .78); return g.measureText(l).width; }))) + 24, h = Math.ceil(lines.length * size * 1.25) + 14;
  c.width = w * dpr; c.height = h * dpr; g.scale(dpr, dpr); g.textAlign = "center"; g.textBaseline = "middle";
  lines.forEach((l, i) => { g.font = font(i === 0, i === 0 ? size : size * .78); g.fillStyle = (o.colors && o.colors[i]) || o.color || "#fff"; g.fillText(l, w / 2, 8 + size * .65 + i * size * 1.2); });
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  const s = new Sprite(new SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  const k = (o.scale || 0.016); s.scale.set(w * k, h * k, 1); s.userData.dim = [w, h];
  return s;
}
function relabel(s, lines, o) { const n = label(lines, o); s.material.map.dispose(); s.material.map = n.material.map; s.scale.copy(n.scale); n.material.dispose(); }

/* the shared stage: renderer, camera, orbit controls, resize, a loop that only runs while the page is shown */
function stage(host, o) {
  const calm = o.calm || (() => false);
  const r = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.setClearColor(0x000000, 0);
  host.appendChild(r.domElement); r.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline:none";
  const scene = new Scene(), cam = new PerspectiveCamera(42, 1, 0.1, 200);
  scene.add(new AmbientLight(0xffffff, 1.25)); const sun = new DirectionalLight(0xffffff, 2.1); sun.position.set(-8, 16, 10); scene.add(sun);
  const ctl = new OrbitControls(cam, r.domElement); ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.maxPolarAngle = Math.PI * .47; ctl.minDistance = 6; ctl.maxDistance = 60; ctl.enablePan = false;
  const S = { r, scene, cam, ctl, tick: [], running: false, raf: 0, last: 0, disposed: false };
  const size = () => { const w = Math.max(120, host.clientWidth), h = Math.max(160, host.clientHeight); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); S.w = w; S.h = h; if (S.onSize) S.onSize(); };
  const loop = now => {
    if (!S.running || S.disposed) return;
    S.raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - (S.last || now)) / 1000); S.last = now;
    S.tick.slice().forEach(f => f(dt, now)); ctl.update(); r.render(scene, cam);
  };
  S.resume = () => { if (S.running || S.disposed) return; S.running = true; S.last = 0; size(); S.raf = requestAnimationFrame(loop); };
  S.pause = () => { S.running = false; cancelAnimationFrame(S.raf); };
  S.resize = size;
  S.calm = calm;
  let rq = 0; const ro = window.ResizeObserver ? new ResizeObserver(() => { if (rq) return; rq = requestAnimationFrame(() => { rq = 0; if (S.running && !S.disposed && (Math.abs(host.clientWidth - S.w) > 1 || Math.abs(host.clientHeight - S.h) > 1)) size(); }); }) : null; if (ro) ro.observe(host);
  S.dispose = () => { S.disposed = true; S.pause(); if (ro) ro.disconnect(); ctl.dispose(); scene.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) { (Array.isArray(x.material) ? x.material : [x.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); } }); r.dispose(); if (r.domElement.parentNode) r.domElement.parentNode.removeChild(r.domElement); };
  size();
  return S;
}

function pointer(S, host, pick, hover, click) {
  const ray = new Raycaster(), m = new Vector2(); let down = null;
  const at = e => { const b = S.r.domElement.getBoundingClientRect(); m.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(m, S.cam); return pick(ray); };
  const el = S.r.domElement;
  el.addEventListener("pointermove", e => { if (e.buttons) return; const h = at(e); el.style.cursor = h ? "pointer" : "grab"; hover(h, e); });
  el.addEventListener("pointerleave", () => hover(null));
  el.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; S.ctl.autoRotate = false; });
  el.addEventListener("pointerup", e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) { const h = at(e); if (h) click(h, e); } down = null; });
}

/* ---------------------------------------------------------------- 資料管線: a freight company at work
   sources = warehouses · Worker = the distribution centre · your browser = the shop that ordered
   a request = a van that drives to the centre; the centre sends one truck to each warehouse the route reads from;
   the trucks wait at the dock until the real answer arrives, then come back loaded (green crate = read, red = 讀不到) */
function pipeline(host, o) {
  const S = stage(host, o), K = () => (o.speed ? o.speed() : 1), SPEED = () => 13 / K();
  S.ctl.target.set(0, 0, 0); S.ctl.autoRotate = false;
  const fit = () => { const t = Math.tan(S.cam.fov * Math.PI / 360), d = Math.max(14.5 / (t * S.cam.aspect), 13.6 / t); S.cam.position.set(0, d * .9, d * .5); S.ctl.maxDistance = d * 1.8; };
  S.onSize = () => { if (!S.touched) fit(); }; S.r.domElement.addEventListener("pointerdown", () => { S.touched = true; }); S.onSize();
  const C = { src: tok("--color-cool", 0x66c8d8), wk: tok("--color-accent", 0x6aa6ff), br: tok("--color-ink-2", 0xdddddd), ok: tok("--color-ok", 0x6fd08c), bad: tok("--color-bad", 0xff7a6a), ink: css(tok("--color-ink", 0xffffff)), muted: css(tok("--color-muted", 0xaaaaaa)), ground: tok("--color-paper-2", 0xe8ecef), slab: tok("--color-paper-3", 0xcfd5da), road: 0x4a4f57, line: 0xe9e9e9, amber: 0xffc24a };
  const M = (c, o2) => new MeshStandardMaterial(Object.assign({ color: c, roughness: .6, metalness: .05 }, o2 || {}));
  const box = (w, h, d, c, x, y, z, par) => { const m = new Mesh(new BoxGeometry(w, h, d), M(c)); m.position.set(x, y, z); (par || group).add(m); return m; };
  const group = new Group(); S.scene.add(group);
  /* the diorama: a slab, the ground and the roads */
  box(46, .5, 38, C.slab, 0, -.55, 0); box(45, .1, 37, C.ground, 0, -.27, 0);
  const defs = o.nodes, srcs = defs.filter(d => d.kind === "src"), ZS = i => (i - (srcs.length - 1) / 2) * 2.35, XS = -9.2, XT = -5.6, XH = 0, XB = 9.6;
  const zmax = ZS(srcs.length - 1), ZB = zmax + 1.7;   /* the bypass lane for requests that go straight to a source */
  const road = (x1, z1, x2, z2, w) => { const horiz = Math.abs(z2 - z1) < 1e-6, len = Math.hypot(x2 - x1, z2 - z1); box(horiz ? len : w, .06, horiz ? w : len, C.road, (x1 + x2) / 2, -.2, (z1 + z2) / 2);
    const n = Math.floor(len / 1.1); for (let i = 0; i < n; i++) { const u = (i + .5) / n; box(horiz ? .5 : .06, .02, horiz ? .06 : .5, C.line, x1 + (x2 - x1) * u, -.16, z1 + (z2 - z1) * u); } };
  road(XB - 1.6, 0, 2.6, 0, 1.3); road(-2.6, 0, XT, 0, 1.3); road(XT, -zmax, XT, zmax, 1.3);
  srcs.forEach((d, i) => road(XS + 1.3, ZS(i), XT, ZS(i), 1.0));
  road(XB - .4, 0, XB - .4, ZB, 1.0); road(XB - .4, ZB, XT, ZB, 1.0); road(XT, zmax, XT, ZB, 1.0);
  /* the buildings */
  const nodes = {};
  const sign = (d, pos, big, dx, dz) => { const lab = label([d.name, d.sub || ""], { color: C.ink, colors: [C.ink, C.muted], size: big ? 32 : 26, scale: .02 }); lab.position.set(pos.x + dx, 1.2, pos.z + dz); group.add(lab); return lab; };
  const ringOf = (pos, r, c) => { const ring = new Mesh(new RingGeometry(r, r + .22, 44), new MeshBasicMaterial({ color: c, transparent: true, opacity: 0, side: DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(pos.x, -.1, pos.z); group.add(ring); return ring; };
  defs.forEach(d => {
    const i = srcs.indexOf(d); let pos, dock, base, lamp;
    if (d.kind === "src") {
      pos = new Vector3(XS, 0, ZS(i)); dock = new Vector3(XS + 1.35, 0, pos.z);
      base = box(2.2, 1.05, 1.7, C.src, pos.x, .27, pos.z); box(2.3, .14, 1.8, 0x2f6f7a, pos.x, .87, pos.z); box(.08, .55, .9, 0x23282e, pos.x + 1.12, .2, pos.z);
      lamp = new Mesh(new SphereGeometry(.14, 12, 8), new MeshBasicMaterial({ color: 0x59606a })); lamp.position.set(pos.x + 1.13, .72, pos.z); group.add(lamp);
    } else if (d.kind === "wk") {
      pos = new Vector3(XH, 0, 0); dock = pos.clone();
      base = box(5.2, 1.5, 4.3, C.wk, 0, .5, 0); box(5.4, .16, 4.5, 0x2f56a3, 0, 1.33, 0);
      for (let k = -1; k <= 1; k++) { box(.9, .7, .08, 0x23282e, k * 1.5, .1, 2.17); box(.9, .7, .08, 0x23282e, k * 1.5, .1, -2.17); }
      const tw = new Mesh(new CylinderGeometry(.22, .3, 1.2, 12), M(0x2f56a3)); tw.position.set(1.9, 2.05, 1.4); group.add(tw);
      lamp = new Mesh(new SphereGeometry(.26, 14, 10), new MeshBasicMaterial({ color: 0x59606a })); lamp.position.set(1.9, 2.8, 1.4); group.add(lamp);
    } else {
      pos = new Vector3(XB, 0, 0); dock = new Vector3(XB - 1.7, 0, 0);
      base = box(2.9, 1.25, 2.6, C.br, XB, .37, 0); box(3.1, .14, 2.8, 0x3b4048, XB, 1.05, 0); box(.1, .6, 1.3, 0x23282e, XB - 1.46, .2, 0);
      lamp = new Mesh(new SphereGeometry(.16, 12, 8), new MeshBasicMaterial({ color: 0x59606a })); lamp.position.set(XB - 1.47, .9, 0); group.add(lamp);
    }
    base.userData.key = d.key;
    const big = d.kind !== "src", lab = sign(d, pos, big, d.kind === "src" ? -1.3 : 0, d.kind === "src" ? 0 : -3.0);
    nodes[d.key] = { d, pos, dock, base, lamp, lab, ring: ringOf(pos, d.kind === "wk" ? 3.1 : d.kind === "br" ? 2.2 : 1.5, C.amber), busy: 0, n: 0, bad: 0, ms: 0, last: null, log: [], pulse: 0 };
  });
  const place = n => { if (n.d.kind === "src") n.lab.position.set(n.pos.x - 1.25 - n.lab.scale.x / 2, 1.2, n.pos.z); };
  Object.values(nodes).forEach(place);
  const wk = defs.find(d => d.kind === "wk").key, br = defs.find(d => d.kind === "br").key;

  /* a route is a list of points on the roads; a truck drives it in its own lane (right-hand traffic) */
  const lane = .27;
  function route(pts) {
    const P = pts.map(p => new Vector3(p[0], 0, p[1])), dir = [], out = [];
    for (let i = 0; i < P.length - 1; i++) dir.push(P[i + 1].clone().sub(P[i]).setY(0).normalize());
    P.forEach((p, i) => { const a = dir[i - 1] || dir[i], b = dir[i] || dir[i - 1], n1 = new Vector3(a.z, 0, -a.x), n2 = new Vector3(b.z, 0, -b.x), m = n1.clone().add(n2), k = 1 + n1.dot(n2);
      out.push(p.clone().add(m.multiplyScalar(lane / Math.max(.5, k)))); });
    const cum = [0]; for (let i = 1; i < out.length; i++) cum.push(cum[i - 1] + out[i].distanceTo(out[i - 1]));
    return { out, cum, total: cum[cum.length - 1] };
  }
  const at = (r, d) => { d = Math.max(0, Math.min(r.total, d)); let i = 1; while (i < r.cum.length - 1 && r.cum[i] < d) i++; const a = r.out[i - 1], b = r.out[i], u = (d - r.cum[i - 1]) / Math.max(1e-6, r.cum[i] - r.cum[i - 1]); return { p: a.clone().lerp(b, u), h: Math.atan2(b.x - a.x, b.z - a.z) }; };
  const rev = pts => pts.slice().reverse();
  const toHub = [[XB - 1.9, 0], [2.7, 0], [.6, 0]];                                   /* shop → centre */
  const hubOut = i => [[-.6, 0], [-2.7, 0], [XT, 0], [XT, ZS(i)], [XS + 1.5, ZS(i)]]; /* centre → warehouse i */
  const direct = i => [[XB - 1.9, 0], [XB - .4, 0], [XB - .4, ZB], [XT, ZB], [XT, ZS(i)], [XS + 1.5, ZS(i)]];

  /* a truck: a cab, a bed and (when loaded) a crate */
  const trucks = [];
  function truck(pts, color, o2) {
    o2 = o2 || {}; const g = new Group(), L = o2.van ? 1.0 : 1.35;
    const bed = new Mesh(new BoxGeometry(.5, .32, L), M(color)); bed.position.set(0, .26, -.1); const cab = new Mesh(new BoxGeometry(.5, .42, .4), M(0x2a2f36)); cab.position.set(0, .31, L / 2 + .06);
    const wl = new Mesh(new BoxGeometry(.56, .14, L + .3), M(0x23282e)); wl.position.set(0, .07, .05); const crate = new Mesh(new BoxGeometry(.4, .3, L * .7), M(C.ok, { emissive: C.ok, emissiveIntensity: .25 })); crate.position.set(0, .6, -.1); crate.visible = false;
    g.add(bed, cab, wl, crate); g.scale.setScalar(1.6); group.add(g);
    const t = { g, crate, r: route(pts), d: 0, go: true, hold: 0, done: false, wait: false }; trucks.push(t); place2(t); return t;
  }
  function place2(t) { const a = at(t.r, t.d); t.g.position.copy(a.p); t.g.position.y = 0; t.g.rotation.y = a.h; }
  const drive = (t, pts, color) => { t.r = route(pts); t.d = 0; t.done = false; if (color != null) t.crate.visible = true, t.crate.material.color.setHex(color), t.crate.material.emissive.setHex(color); };

  const live = new Map();
  function start(ev) {
    const via = ev.direct, dstOf = k => srcs.findIndex(s => s.key === k);
    const van = truck(via ? direct(dstOf(via)) : toHub, 0xf6f6f6, { van: true });
    const rec = { ev, van, kids: [], phase: "out", via }; live.set(ev.id, rec);
    const home = via || wk; nodes[home].busy++; nodes[br].busy++; nodes[home].n++; if (via) nodes[br].n++; rec.at = home;
    rec.spawn = () => { rec.phase = "wait"; (ev.sources || []).forEach(k => { const i = dstOf(k); if (i < 0) return; nodes[k].n++; nodes[k].busy++; const t = truck(hubOut(i), 0x4f8cff); rec.kids.push(t); }); };
    if (trucks.length > 70) trucks.splice(0, trucks.length - 70).forEach(t => group.remove(t.g));
  }
  function end(ev) {
    const rec = live.get(ev.id); if (!rec) return; rec.ended = ev;
    const n = nodes[rec.at]; n.ms = n.ms ? n.ms * .7 + ev.ms * .3 : ev.ms; if (!ev.ok) { n.bad++; nodes[br].bad++; }
    const lg = { id: ev.id, route: ev.route, ms: ev.ms, ok: ev.ok, err: ev.err, at: Date.now() };
    [rec.at, br].forEach(k => { const x = nodes[k]; x.log.unshift(lg); if (x.log.length > 12) x.log.pop(); x.last = lg; });
    (ev.sources || []).forEach(k => { const x = nodes[k]; if (x) { x.log.unshift(lg); if (x.log.length > 12) x.log.pop(); x.last = lg; } });
  }
  const free = (t, rec) => { group.remove(t.g); const i = trucks.indexOf(t); if (i >= 0) trucks.splice(i, 1); };
  S.tick.push(dt => {
    trucks.forEach(t => { if (t.done || t.wait) return; const sp = S.calm() ? 1e3 : SPEED(); t.d += sp * dt; if (t.d >= t.r.total) { t.d = t.r.total; t.done = true; } place2(t); });
    live.forEach((rec, id) => {
      const srcIdx = k => srcs.findIndex(s => s.key === k), kidsAt = () => rec.kids.every(t => t.done);
      if (rec.phase === "out" && rec.van.done) { if (rec.via) rec.phase = "wait"; else rec.spawn(); }
      if (rec.phase === "wait" && rec.ended && kidsAt()) {
        const c = rec.ended.ok ? C.ok : C.bad; rec.phase = "back";
        rec.kids.forEach((t, i) => { const k = (rec.ev.sources || [])[i]; drive(t, rev(hubOut(srcIdx(k))), c); nodes[k].busy = Math.max(0, nodes[k].busy - 1); });
        if (rec.via) drive(rec.van, rev(direct(srcIdx(rec.via))), c);
      }
      if (rec.phase === "back" && rec.kids.every(t => t.done) && !rec.vanBack && !rec.via) { rec.vanBack = 1; drive(rec.van, rev(toHub), rec.ended.ok ? C.ok : C.bad); }
      if (rec.phase === "back" && rec.van.done && (rec.via || rec.vanBack) && rec.kids.every(t => t.done)) {
        nodes[rec.at].busy = Math.max(0, nodes[rec.at].busy - 1); nodes[br].busy = Math.max(0, nodes[br].busy - 1);
        [rec.van, ...rec.kids].forEach(t => free(t)); live.delete(id);
      }
    });
    Object.values(nodes).forEach(n => {
      n.pulse += dt; const on = n.busy > 0, k = on ? .5 + .5 * Math.sin(n.pulse * 8) : 0;
      n.lamp.material.color.setHex(on ? C.amber : 0x59606a); n.lamp.scale.setScalar(on ? 1 + .35 * k : 1);
      n.ring.material.opacity += ((on ? .25 + .45 * k : 0) - n.ring.material.opacity) * Math.min(1, dt * 8);
    });
  });
  S.tick.push(((acc) => (dt) => { acc.t += dt; if (acc.t < 1) return; acc.t = 0; Object.values(nodes).forEach(n => { const sub = n.n ? n.n + " 次" + (n.ms ? "・" + Math.round(n.ms) + " ms" : "") + (n.bad ? "・失敗 " + n.bad : "") : (n.d.sub || ""); const key = n.d.name + "|" + sub; if (n._k === key) return; n._k = key; relabel(n.lab, [n.d.name, sub], { colors: [C.ink, n.bad ? css(C.bad) : C.muted], size: n.d.kind === "src" ? 26 : 32, scale: .02 }); place(n); }); })({ t: 1 }));
  pointer(S, host, ray => { const h = ray.intersectObjects(Object.values(nodes).map(n => n.base), false)[0]; return h ? h.object.userData.key : null; },
    (k, e) => o.hover && o.hover(k, e), k => o.pick && o.pick(k));
  return { nodes, start, end, pause: S.pause, resume: S.resume, resize: S.resize, dispose: S.dispose, log: k => (nodes[k] ? nodes[k].log : []), stat: k => nodes[k] };
}

/* ---------------------------------------------------------------- 自選股大樓 */
function city(host, o) {
  const S = stage(host, o), K = () => (o.speed ? o.speed() : 1), RISE = () => 1.5 * K();
  S.cam.position.set(14, 15, 18); S.ctl.autoRotate = !S.calm(); S.ctl.autoRotateSpeed = .4; S.r.domElement.addEventListener("pointerdown", () => { S.touched = true; });
  const grp = new Group(); S.scene.add(grp);
  const B = new Map(); let t0 = null, order = [];
  const colors = () => ({ up: tok("--color-up", 0xff6a5a), down: tok("--color-down", 0x4fc88a), flat: tok("--color-muted", 0x999999), ink: css(tok("--color-ink", 0xffffff)), muted: css(tok("--color-muted", 0xaaaaaa)) });
  function layout(n) { const cols = Math.max(1, Math.ceil(Math.sqrt(n))), gap = 3.4; return i => new Vector3((i % cols - (cols - 1) / 2) * gap, 0, (Math.floor(i / cols) - (Math.ceil(n / cols) - 1) / 2) * gap); }
  function set(rows) {
    const C = colors(), at = layout(rows.length), vmax = Math.max(1, ...rows.map(r => r.val || 0)), seen = new Set();
    rows.forEach((r, i) => {
      seen.add(r.code); let b = B.get(r.code);
      const tone = !r.ok ? C.flat : r.pct > 0 ? C.up : r.pct < 0 ? C.down : C.flat, hgt = r.ok ? .5 + 6.5 * Math.sqrt((r.val || 0) / vmax) : .25;
      if (!b) { const m = new Mesh(new BoxGeometry(2, 1, 2), new MeshStandardMaterial({ color: tone, roughness: .4, metalness: .15, emissive: tone, emissiveIntensity: .12 })); m.userData.code = r.code; m.scale.y = .001;
        const lab = label(["", ""], { size: 26 }); b = { m, lab, h: 0, to: hgt, key: "" }; grp.add(m, lab); B.set(r.code, b); b.born = performance.now(); }
      b.to = hgt; b.m.position.x = at(i).x; b.m.position.z = at(i).z; b.m.material.color.setHex(tone); b.m.material.emissive.setHex(tone); b.row = r;
      const k = r.code + "|" + r.name + "|" + r.price + "|" + r.pct + "|" + r.ok + "|" + tone;
      if (b.key !== k) { b.key = k; relabel(b.lab, [r.code + " " + r.name, r.ok ? (r.price > 0 ? r.price : "—") + "  " + (r.pct > 0 ? "+" : r.pct < 0 ? "−" : "") + Math.abs(r.pct || 0).toFixed(2) + "%" : "讀不到"], { colors: [C.ink, "#" + tone.toString(16).padStart(6, "0")], size: 26, scale: .013 }); }
      b.lab.position.set(at(i).x, 0, at(i).z);
    });
    B.forEach((b, c) => { if (!seen.has(c)) { grp.remove(b.m, b.lab); B.delete(c); } });
    order = rows.map(r => r.code);
    const n = rows.length, span = Math.max(8, Math.ceil(Math.sqrt(n)) * 3.4); S.ctl.target.set(0, 1.5, 0);
    if (!S.touched && (!set.framed || set.n !== n)) { set.framed = 1; set.n = n; const t = Math.tan(S.cam.fov * Math.PI / 360), d = Math.max(span * .62 / (t * S.cam.aspect), span * .5 / t) + 5; S.cam.position.set(d * .55, d * .62, d * .78); S.ctl.maxDistance = d * 2; }
  }
  /* all buildings start and end rising together (1.5 s); after that a new height is reached smoothly instead of redrawing */
  S.tick.push(dt => {
    const now = performance.now();
    B.forEach(b => {
      const k = S.calm() ? 1 : Math.min(1, (now - b.born) / (RISE() * 1000)), e = ease(k);
      const target = b.to * (k < 1 ? e : 1); b.h = k < 1 ? target : b.h + (b.to - b.h) * Math.min(1, dt * 5);
      if (k >= 1 && Math.abs(b.h - b.to) < .001) b.h = b.to;
      const h = Math.max(.02, b.h); b.m.scale.y = h; b.m.position.y = h / 2; b.lab.position.y = h + 1.1;
    });
  });
  pointer(S, host, ray => { const h = ray.intersectObjects([...B.values()].map(b => b.m), false)[0]; return h ? h.object.userData.code : null; },
    (c, e) => o.hover && o.hover(c ? B.get(c).row : null, e), c => o.pick && o.pick(c));
  return { set, pause: S.pause, resume: S.resume, resize: S.resize, dispose: S.dispose, replay: () => { const now = performance.now(); B.forEach(b => { b.born = now; b.h = 0; }); } };
}

window.TWB3 = { pipeline, city };
