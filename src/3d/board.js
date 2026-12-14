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

/* ---------------------------------------------------------------- 資料管線 */
function pipeline(host, o) {
  const S = stage(host, o), K = () => (o.speed ? o.speed() : 1), LEG = () => 750 * K() / 1000;
  S.ctl.target.set(0, 0, 0); S.ctl.autoRotate = false;
  /* the whole row (sources, Worker, browser) fits the width of the stage, whatever its shape */
  const fit = () => { const t = Math.tan(S.cam.fov * Math.PI / 360), d = Math.max(12.5 / (t * S.cam.aspect), 9.5 / t); S.cam.position.set(0, d * .93, d * .42); S.ctl.maxDistance = d * 1.8; };
  S.onSize = () => { if (!S.touched) fit(); }; S.r.domElement.addEventListener("pointerdown", () => { S.touched = true; }); S.onSize();
  const C = { src: tok("--color-cool", 0x66c8d8), wk: tok("--color-accent", 0x6aa6ff), br: tok("--color-ink-2", 0xdddddd), ok: tok("--color-ok", 0x6fd08c), bad: tok("--color-bad", 0xff7a6a), ink: css(tok("--color-ink", 0xffffff)), muted: css(tok("--color-muted", 0xaaaaaa)), floor: tok("--color-paper-3", 0x202428) };
  
  const nodes = {}, group = new Group(); S.scene.add(group);
  /* the layout: sources on the left, the Worker in the middle, the browser on the right */
  const defs = o.nodes;   /* [{key, name, sub, kind:"src"|"wk"|"br"}] */
  const srcs = defs.filter(d => d.kind === "src");
  defs.forEach(d => {
    const i = srcs.indexOf(d);
    const pos = d.kind === "src" ? new Vector3(-8.5, 0, (i - (srcs.length - 1) / 2) * 2.35) : d.kind === "wk" ? new Vector3(0, 0, 0) : new Vector3(8.5, 0, 0);
    const big = d.kind !== "src", rad = d.kind === "wk" ? 1.9 : d.kind === "br" ? 1.5 : .95;
    const col = d.kind === "src" ? C.src : d.kind === "wk" ? C.wk : C.br;
    const base = new Mesh(new CylinderGeometry(rad, rad * 1.08, big ? .9 : .6, d.kind === "wk" ? 6 : 28), new MeshStandardMaterial({ color: col, roughness: .45, metalness: .1 }));
    base.position.copy(pos).setY(big ? .15 : 0); base.userData.key = d.key;
    const ring = new Mesh(new RingGeometry(rad * 1.15, rad * 1.3, 40), new MeshBasicMaterial({ color: col, transparent: true, opacity: 0, side: DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.copy(pos).setY(.02);
    const lab = label([d.name, d.sub || ""], { color: C.ink, colors: [C.ink, C.muted], size: big ? 32 : 26, scale: .02 }); lab.position.copy(pos).add(big ? new Vector3(0, .8, -3.0) : new Vector3(0, 1.6, 0));
    group.add(base, ring, lab);
    nodes[d.key] = { d, pos, base, ring, lab, busy: 0, n: 0, bad: 0, ms: 0, last: null, log: [], pulse: 0 };
  });
  const place = n => { if (n.d.kind !== "src") return; n.lab.position.set(n.pos.x + 1.15 + n.lab.scale.x / 2, .6, n.pos.z); };
  Object.values(nodes).forEach(place);
  /* the lines between them */
  const line = (a, b, curve) => {
    const pts = curve ? new QuadraticBezierCurve3(a, new Vector3((a.x + b.x) / 2, 7, (a.z + b.z) / 2), b).getPoints(40) : [a, b];
    const l = new Line(new BufferGeometry().setFromPoints(pts), new LineBasicMaterial({ color: C.muted, transparent: true, opacity: .32 })); l.position.y = .5; group.add(l); return pts;
  };
  const wk = defs.find(d => d.kind === "wk").key, br = defs.find(d => d.kind === "br").key;
  line(nodes[wk].pos, nodes[br].pos);
  srcs.forEach(d => line(nodes[d.key].pos, nodes[wk].pos));
  /* packets: one travels with each request; it waits where the request waits and comes back with the answer */
  const live = new Map(), packs = [];
  const orb = (c, r) => new Mesh(new SphereGeometry(r, 16, 12), new MeshBasicMaterial({ color: c }));
  const P = (path, color, r) => { const m = orb(color, r || .34); m.position.copy(path[0]).setY(.9); group.add(m); const p = { m, path, seg: 0, t: 0, done: false }; packs.push(p); return p; };
  const fly = (p, dt) => { const a = p.path[p.seg], b = p.path[p.seg + 1]; if (!b) { p.done = true; return; } p.t += dt / LEG(); const k = S.calm() ? 1 : Math.min(1, p.t); const e = ease(k); p.m.position.set(a.x + (b.x - a.x) * e, .9 + Math.sin(e * Math.PI) * .5, a.z + (b.z - a.z) * e); if (k >= 1) { p.seg++; p.t = 0; if (!p.path[p.seg + 1]) p.done = true; } };
  const keysOf = ev => ev.sources || [];
  function start(ev) {
    const to = keysOf(ev), direct = ev.direct;
    const main = P(direct ? [nodes[br].pos, nodes[direct].pos] : [nodes[br].pos, nodes[wk].pos], C.br);
    const rec = { ev, main, kids: [], phase: "out", back: [] }; live.set(ev.id, rec);
    nodes[br].busy++; nodes[direct || wk].busy++;
    nodes[direct || wk].n++; if (direct) nodes[br].n++;
    rec.at = direct || wk;
    rec.spawn = () => { if (direct) return; to.forEach(k => { if (!nodes[k]) return; nodes[k].n++; nodes[k].busy++; rec.kids.push(P([nodes[wk].pos, nodes[k].pos], C.wk, .26)); }); };
    if (packs.length > 60) packs.splice(0, packs.length - 60).forEach(p => { group.remove(p.m); });
  }
  function end(ev) {
    const rec = live.get(ev.id); if (!rec) return; rec.ended = ev; rec.endAt = performance.now();
    const n = nodes[rec.at]; n.ms = n.ms ? n.ms * .7 + ev.ms * .3 : ev.ms; if (!ev.ok) { n.bad++; nodes[br].bad++; }
    const lg = { id: ev.id, route: ev.route, ms: ev.ms, ok: ev.ok, err: ev.err, at: Date.now() }; [rec.at, br].forEach(k => { const x = nodes[k]; x.log.unshift(lg); if (x.log.length > 12) x.log.pop(); x.last = lg; });
    rec.kids.forEach((p, i) => { const k = keysOf(ev)[i]; if (k && nodes[k]) { nodes[k].log.unshift(lg); if (nodes[k].log.length > 12) nodes[k].log.pop(); nodes[k].last = lg; } });
  }
  const col = ev => (ev.ok ? C.ok : C.bad);
  S.tick.push(dt => {
    packs.slice().forEach(p => { if (!p.done) fly(p, dt); });
    live.forEach((rec, id) => {
      if (rec.phase === "out" && rec.main.done) { rec.phase = "wait"; rec.spawn(); }
      if (rec.phase === "wait" && rec.ended && rec.kids.every(p => p.done)) {
        rec.phase = "back"; const c = col(rec.ended);
        rec.main.m.material.color.setHex(c); rec.kids.forEach(p => { p.m.material.color.setHex(c); const a = p.path[1], b = p.path[0]; p.path = [a, b]; p.seg = 0; p.t = 0; p.done = false; });
        rec.kids.forEach((p, i) => { const k = keysOf(rec.ended)[i]; if (k && nodes[k]) nodes[k].busy = Math.max(0, nodes[k].busy - 1); });
        const m = rec.main; m.path = rec.main.path.slice().reverse(); m.seg = 0; m.t = 0; m.done = false;
        if (!rec.kids.length) { nodes[rec.at].busy = Math.max(0, nodes[rec.at].busy - 1); nodes[br].busy = Math.max(0, nodes[br].busy - 1); }
      }
      if (rec.phase === "back" && rec.main.done && rec.kids.every(p => p.done)) {
        if (rec.kids.length) { nodes[rec.at].busy = Math.max(0, nodes[rec.at].busy - 1); nodes[br].busy = Math.max(0, nodes[br].busy - 1); }
        [rec.main, ...rec.kids].forEach(p => { group.remove(p.m); const i = packs.indexOf(p); if (i >= 0) packs.splice(i, 1); }); live.delete(id);
      }
    });
    /* nodes that are waiting breathe; the label under each node shows the count and the speed */
    Object.values(nodes).forEach(n => {
      n.pulse += dt; const on = n.busy > 0; n.ring.material.opacity += ((on ? .7 + .3 * Math.sin(n.pulse * 7) : 0) - n.ring.material.opacity) * Math.min(1, dt * 8);
      const s = 1 + (on ? .06 * Math.sin(n.pulse * 7) : 0); n.base.scale.set(s, 1, s);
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
