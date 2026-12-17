/* 自選股大樓 on the same night/day map: each watchlist stock is a tower in a city block near downtown.
   Height = traded value, roof light = today's move (red up / green down). All towers rise together (1.5 s); later changes glide. */
import { Group, Mesh, Vector3, BoxGeometry, MeshStandardMaterial, MeshBasicMaterial, Color } from "three";
import { stage, pointer, label, relabel, tok, mix, ease, rng } from "./kit.js";
import { city as base, courier, lpath, COLS, ROWS } from "./map.js";

/* block centres, nearest downtown first; four towers per block */
const BLOCKS = []; [-25, -15, -5, 5, 15, 25].forEach(x => [[-14], [7], [15]].forEach(([z]) => BLOCKS.push([x, z])));
BLOCKS.sort((a, b) => Math.hypot(a[0], a[1] - 9) - Math.hypot(b[0], b[1] - 9));
const SPOT = []; BLOCKS.forEach(([x, z]) => [[-2.2, -1.8], [2.2, -1.8], [-2.2, 1.8], [2.2, 1.8]].forEach(([a, b]) => SPOT.push([x + a, z + b])));

export function city(host, o) {
  const S = stage(host, o), L = S.look, K = () => (o.speed ? o.speed() : 1), RISE = () => 1.5 * K();
  let cineOn = false; S.ctl.autoRotate = false; S.cineFar = .9; S.cineEl = .5;
  const root = new Group(); S.scene.add(root);
  const C = () => ({ up: tok("--color-up", 0xff5a4e), down: tok("--color-down", 0x3fc47d), flat: tok("--color-muted", 0x8a929b), cool: tok("--color-cool", 0x6fa8ff) });
  let M = null, nKey = -1; const blocks = new Map(), traffic = [], R = rng(3);
  function map(n) {
    if (M) { root.remove(M.root); M.root.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) (Array.isArray(x.material) ? x.material : [x.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); }
    M = base(root, L, { seed: 5, clear: SPOT.slice(0, Math.max(1, n)).map(([x, z]) => [x, z, 1.45]), tall: (x, z) => 1.2 + 1.2 * Math.exp(-(x * x + (z - 9) * (z - 9)) / 300) }); M.grow(1);
    const used = SPOT.slice(0, Math.max(1, n)), xs = used.map(p => p[0]), zs = used.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    S.view = [cx, cz, (Math.max(...xs) - Math.min(...xs)) / 2 + 9, (Math.max(...zs) - Math.min(...zs)) / 2 + 8];
    if (!S.touched && !cineOn) { S.fit(S.view[2], S.view[3], .55, .62); S.cam.position.x += cx; S.cam.position.z += cz; S.ctl.target.set(cx, 1.8, cz); }
  }
  S.onCine = on => { cineOn = on; };
  S.onSize = () => { if (S.view && !S.touched && !cineOn) { const [cx, cz, hx, hz] = S.view; S.fit(hx, hz, .55, .62); S.cam.position.x += cx; S.cam.position.z += cz; S.ctl.target.set(cx, 1.8, cz); } };
  /* a little traffic on the avenues */
  const I = []; COLS.forEach(x => ROWS.forEach(z => I.push([x, z])));
  const trip = c => { const a = c.to || I[Math.floor(R() * I.length)], b = I[Math.floor(R() * I.length)]; c.to = b; return lpath(a, b); };
  for (let i = 0; i < 9; i++) { const t = { to: null }; t.c = courier(root, L, i % 3 ? (L.dark ? 0x9fb3c8 : 0x7d8a98) : C().cool, trip(t)); traffic.push(t); }

  function set(rows) {
    const col = C(), n = rows.length;
    if (n !== nKey) { nKey = n; map(n); }
    const vmax = Math.max(1, ...rows.map(r => r.val || 0)), seen = new Set();
    rows.forEach((r, i) => {
      seen.add(r.code); let b = blocks.get(r.code); const sp = SPOT[i % SPOT.length];
      const tone = !r.ok ? col.flat : r.pct > 0 ? col.up : r.pct < 0 ? col.down : col.flat, hgt = r.ok ? .8 + 8 * Math.sqrt((r.val || 0) / vmax) : .35;
      if (!b) {
        const g = new Group(), body = new Mesh(new BoxGeometry(1.9, 1, 1.9), new MeshStandardMaterial({ color: mix(L.block[1], L.dark ? 0xffffff : 0x000000, L.dark ? .08 : .04), roughness: .55, metalness: .25 }));
        const band = new Mesh(new BoxGeometry(1.96, .14, 1.96), new MeshBasicMaterial({ color: 0xffffff, toneMapped: false })), cap = new Mesh(new BoxGeometry(1.7, .08, 1.7), new MeshStandardMaterial({ color: L.top, roughness: .7 }));
        const foot = new Mesh(new BoxGeometry(2.4, .06, 2.4), new MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: L.dark ? .35 : .5 }));
        [body, cap].forEach(m => { m.castShadow = true; m.receiveShadow = true; }); g.add(body, band, cap, foot); foot.position.y = .03;
        const lab = label(["", ""], { size: 28, scale: .024 }); root.add(g, lab); body.userData.code = r.code;
        b = { g, body, band, cap, foot, lab, h: 0, to: hgt, key: "", born: performance.now() }; blocks.set(r.code, b);
      }
      b.to = hgt; b.row = r; b.g.position.set(sp[0], 0, sp[1]);
      const glow = new Color(tone).multiplyScalar(L.dark ? 2.0 : 1); b.band.material.color.copy(glow); b.foot.material.color.setHex(tone);
      const k = [r.code, r.name, r.price, r.pct, r.ok, tone].join("|");
      if (b.key !== k) { b.key = k; relabel(b.lab, [r.code + " " + r.name, r.ok ? (r.price > 0 ? r.price : "—") + "  " + (r.pct > 0 ? "+" : r.pct < 0 ? "−" : "") + Math.abs(r.pct || 0).toFixed(2) + "%" : "讀不到"], { dot: tone, fill: L.pill, edge: L.edge, colors: [L.ink, "#" + tone.toString(16).padStart(6, "0")], size: 28, scale: .024 }); }
    });
    blocks.forEach((b, c) => { if (!seen.has(c)) { root.remove(b.g, b.lab); blocks.delete(c); } });
  }
  S.tick.push(dt => {
    const now = performance.now();
    blocks.forEach(b => {
      const k = S.calm() ? 1 : Math.min(1, (now - b.born) / (RISE() * 1000)), tg = b.to * (k < 1 ? ease(k) : 1);
      b.h = k < 1 ? tg : b.h + (b.to - b.h) * Math.min(1, dt * 5); if (k >= 1 && Math.abs(b.h - b.to) < .001) b.h = b.to;
      const h = Math.max(.05, b.h); b.body.scale.y = h; b.body.position.y = h / 2; b.band.position.y = h - .07; b.cap.position.y = h + .04;
      b.lab.position.set(b.g.position.x, h + 1.3, b.g.position.z);
    });
    const v = S.calm() ? 0 : 6; traffic.forEach(t => { t.c.tick(dt, v); if (t.c.done) t.c.go(trip(t)); });
  });
  pointer(S, host, ray => { const h = ray.intersectObjects([...blocks.values()].map(b => b.body), false)[0]; return h ? h.object.userData.code : null; },
    (c, e) => o.hover && o.hover(c ? blocks.get(c).row : null, e), c => o.pick && o.pick(c));
  const cine = on => S.cine(on, () => (S.view ? { x: S.view[0], z: S.view[1] } : null));
  return { set, cine, pause: S.pause, resume: S.resume, resize: S.resize, dispose: S.dispose, replay: () => { const now = performance.now(); blocks.forEach(b => { b.born = now; b.h = 0; }); } };
}
