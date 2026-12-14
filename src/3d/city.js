/* 自選股大樓: the watchlist as a small city. One block per stock: height = traded value, roof = today's move (red up / green down in Taiwan),
   streets, trees, lamps, drifting clouds and a few cars. All blocks rise together (1.5 s); later changes glide instead of redrawing. */
import { Group, Mesh, Vector3, BoxGeometry, MeshStandardMaterial } from "three";
import { stage, pointer, PAL, mat, B, Pl, windows, label, relabel, tree, lamp, cloud, car, tok, css, mix, rng, ease } from "./kit.js";

export function city(host, o) {
  const S = stage(host, o), K = () => (o.speed ? o.speed() : 1), RISE = () => 1.5 * K(), GAP = 4.2;
  S.ctl.autoRotate = !S.calm(); S.ctl.autoRotateSpeed = .35;
  const root = new Group(); S.scene.add(root); const Rn = rng(5), blocks = new Map(); const decor = new Group(), cars = [], clouds = [];
  root.add(decor); let t0 = null, slab = null, nKey = "";
  const cols = () => ({ up: tok("--color-up", 0xff6a5a), down: tok("--color-down", 0x4fc88a), flat: tok("--color-muted", 0x9aa0a6), ink: css(tok("--color-ink", 0x2b3139)) });
  const lay = n => { const c = Math.max(1, Math.ceil(Math.sqrt(n * 1.4))), r = Math.ceil(n / c); return { c, r, at: i => new Vector3((i % c - (c - 1) / 2) * GAP, 0, (Math.floor(i / c) - (r - 1) / 2) * GAP) }; };
  const bucket = h => Math.max(2, Math.round(h * 1.6));
  function ground(n) {
    const L = lay(n), W = L.c * GAP + 5, D = L.r * GAP + 5;
    while (decor.children.length) { const c = decor.children.pop(); c.traverse(x => { if (x.geometry) x.geometry.dispose(); }); }
    cars.length = 0; clouds.length = 0;
    B(decor, W, .5, D, 0xe2ddd0, 0, -.27, 0); Pl(decor, W - .4, D - .4, PAL.cream, 0, .002, 0);
    for (let i = 0; i <= L.c; i++) Pl(decor, 1.1, D - .4, PAL.road, (i - L.c / 2) * GAP, .02, 0);
    for (let j = 0; j <= L.r; j++) Pl(decor, W - .4, 1.1, PAL.road, 0, .02, (j - L.r / 2) * GAP);
    for (let i = 0; i < L.c; i++) for (let j = 0; j < L.r; j++) { Pl(decor, GAP - 1.3, GAP - 1.3, 0xdcead6, (i - (L.c - 1) / 2) * GAP, .008, (j - (L.r - 1) / 2) * GAP); }
    for (let i = 0; i <= L.c; i++) for (let j = 0; j <= L.r; j++) { const x = (i - L.c / 2) * GAP, z = (j - L.r / 2) * GAP; if ((i + j) % 2) lamp(decor, x + .8, z + .8, 1.2); }
    for (let i = 0; i < L.c; i++) for (let j = 0; j < L.r; j++) { const cx = (i - (L.c - 1) / 2) * GAP, cz = (j - (L.r - 1) / 2) * GAP; tree(decor, cx - 1.5, cz + 1.5, .75, Rn); if (Rn() < .6) tree(decor, cx + 1.5, cz - 1.5, .65, Rn); }
    const cc = [PAL.sky, PAL.coral, PAL.butter, PAL.mint, PAL.lav]; for (let i = 0; i < Math.min(10, L.c * L.r + 2); i++) { const v = car(decor, cc[i % 5]), horiz = i % 2 === 0, lane = Math.floor(Rn() * (horiz ? L.r + 1 : L.c + 1)); cars.push({ v, horiz, fix: ((horiz ? lane - L.r / 2 : lane - L.c / 2)) * GAP + (horiz ? .25 : -.25), p: (Rn() - .5) * (horiz ? W : D), sp: (horiz ? 1 : -1) * (1.2 + Rn()), lim: (horiz ? W : D) / 2 - .6 }); }
    for (let i = 0; i < 4; i++) clouds.push(cloud(decor, (Rn() - .5) * W * 1.3, 17 + Rn() * 3, (Rn() - .5) * D, 1.3 + Rn() * .5));
    return L;
  }
  function set(rows) {
    const C = cols(), n = rows.length, key = String(n);
    if (key !== nKey) { nKey = key; const L = ground(Math.max(1, n)); S.layout = L; if (!S.touched) { S.fit(L.c * GAP / 2 + 5, L.r * GAP / 2 + 4.5); S.ctl.target.set(0, 1.5, 0); } }
    const L = S.layout || lay(n), vmax = Math.max(1, ...rows.map(r => r.val || 0)), seen = new Set();
    rows.forEach((r, i) => {
      seen.add(r.code); let b = blocks.get(r.code);
      const tone = !r.ok ? C.flat : r.pct > 0 ? C.up : r.pct < 0 ? C.down : C.flat, hgt = r.ok ? .6 + 6.4 * Math.sqrt((r.val || 0) / vmax) : .3, wall = mix(tone, 0xffffff, .72);
      if (!b) {
        const g = new Group(), body = new Mesh(new BoxGeometry(2.3, 1, 2.3), [0, 1, 2, 3, 4, 5].map(() => mat(0xffffff))), roof = new Mesh(new BoxGeometry(2.5, .22, 2.5), mat(tone)), cap = new Mesh(new BoxGeometry(.9, .5, .9), mat(mix(tone, 0x000000, .12)));
        [body, roof, cap].forEach(m => { m.castShadow = true; m.receiveShadow = true; }); g.add(body, roof, cap);
        const lab = label(["", ""], { size: 28, scale: .0135 }); root.add(g, lab); body.userData.code = r.code;
        b = { g, body, roof, cap, lab, h: 0, to: hgt, key: "", bk: 0, born: performance.now() }; blocks.set(r.code, b);
      }
      b.to = hgt; b.row = r; const p = L.at(i); b.g.position.set(p.x, 0, p.z); b.lab.userData.at = p;
      b.roof.material.color.setHex(tone); b.cap.material.color.setHex(mix(tone, 0x000000, .12));
      const bk = bucket(hgt) + "|" + wall; if (b.bk !== bk) { b.bk = bk; const side = mat(0xffffff, { map: windows(4, bucket(hgt), wall, .5, i + 3) }), top = mat(wall); b.body.material = [side, side, top, top, side, side]; }
      const k = [r.code, r.name, r.price, r.pct, r.ok, tone].join("|");
      if (b.key !== k) { b.key = k; relabel(b.lab, [r.code + " " + r.name, r.ok ? (r.price > 0 ? r.price : "—") + "  " + (r.pct > 0 ? "+" : r.pct < 0 ? "−" : "") + Math.abs(r.pct || 0).toFixed(2) + "%" : "讀不到"], { dot: tone, colors: [C.ink, "#" + tone.toString(16).padStart(6, "0")], size: 28, scale: .0135 }); }
    });
    blocks.forEach((b, c) => { if (!seen.has(c)) { root.remove(b.g, b.lab); blocks.delete(c); } });
    if (o.stats) { let up = 0, dn = 0, sum = 0, m = 0; rows.forEach(r => { if (!r.ok) return; m++; sum += r.pct; if (r.pct > 0) up++; else if (r.pct < 0) dn++; }); o.stats({ n, up, dn, avg: m ? sum / m : 0 }); }
  }
  S.tick.push(dt => {
    const now = performance.now();
    blocks.forEach(b => {
      const k = S.calm() ? 1 : Math.min(1, (now - b.born) / (RISE() * 1000)), e = ease(k), tg = b.to * (k < 1 ? e : 1);
      b.h = k < 1 ? tg : b.h + (b.to - b.h) * Math.min(1, dt * 5); if (k >= 1 && Math.abs(b.h - b.to) < .001) b.h = b.to;
      const h = Math.max(.05, b.h); b.body.scale.y = h; b.body.position.y = h / 2; b.roof.position.y = h + .11; b.cap.position.y = h + .47; b.cap.visible = h > 1.2;
      b.lab.position.set(b.g.position.x, h + 1.5, b.g.position.z);
    });
    if (!S.calm()) { cars.forEach(c => { c.p += c.sp * dt; if (Math.abs(c.p) > c.lim) c.sp = -c.sp; c.v.position.set(c.horiz ? c.p : c.fix, 0, c.horiz ? c.fix : c.p); c.v.rotation.y = c.horiz ? (c.sp > 0 ? 0 : Math.PI) : (c.sp > 0 ? Math.PI / 2 : -Math.PI / 2); }); clouds.forEach(c => { c.position.x += dt * .3; if (c.position.x > 30) c.position.x = -30; }); }
  });
  pointer(S, host, ray => { const h = ray.intersectObjects([...blocks.values()].map(b => b.body), false)[0]; return h ? h.object.userData.code : null; },
    (c, e) => o.hover && o.hover(c ? blocks.get(c).row : null, e), c => o.pick && o.pick(c));
  return { set, pause: S.pause, resume: S.resume, resize: S.resize, dispose: S.dispose, replay: () => { const now = performance.now(); blocks.forEach(b => { b.born = now; b.h = 0; }); } };
}
