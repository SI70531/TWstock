/* 資料管線: a small freight town.
   sources = warehouses along the supplier road · Worker = the distribution centre · your browser = the TWstock office tower
   a request = a van from the tower to the centre; the centre sends one truck to each warehouse the route reads from;
   the trucks wait at the dock (lamp lit) until the real answer arrives, then come back with a green crate (read) or a red one (讀不到).
   Coloured arcs between the buildings show who is talking to whom right now; bubbles say what came back. */
import { Group, Mesh, Vector3, BoxGeometry, SphereGeometry, RingGeometry, MeshBasicMaterial, BufferGeometry, Line, LineBasicMaterial, QuadraticBezierCurve3, CanvasTexture, PlaneGeometry, MeshStandardMaterial, SRGBColorSpace, DoubleSide } from "three";
import { stage, pointer, hit, PAL, mat, B, Cy, Sp, Co, Pl, tower, label, relabel, bubble, tickBubbles, tree, lamp, person, cloud, car, tok, css, mix, rng } from "./kit.js";

const ROW_Z = 11.8, ROAD_Z = 8.2, DOCK_Z = 9.85, HUB = { x: 0, z: -1 }, SHOP = { x: 14.2, z: -1 }, KV = { x: -12.8, z: -1 };

/* ---- the warehouses: each is a small building facing north (toward the road) ---- */
const BUILD = {
  twse(g) { B(g, 3, .16, 2.6, PAL.sand, 0, .08, 0); B(g, 2.5, 1.0, 2.0, PAL.butter, 0, .66, .1); for (let i = 0; i < 5; i++) Cy(g, .09, .09, 1.0, PAL.white, -1.0 + i * .5, .66, -1.0, 12); B(g, 2.8, .12, .5, PAL.butter, 0, 1.22, -1.0);
    const p = new Mesh(new (Cy(g, 0, 0, 0, 0, 0, 0, 0, 3).geometry.constructor)(1.45, 1.45, 2.9, 3), mat(PAL.cream)); p.rotation.set(-Math.PI / 2, 0, Math.PI / 2); p.scale.set(1, 1, .5); p.position.set(0, 1.45, -1.0); p.castShadow = true; g.add(p); return 2.0; },
  tpex(g) { B(g, 3, .14, 2.6, PAL.sand, 0, .07, 0); B(g, 2.6, .95, 2.2, PAL.mint, 0, .62, 0); B(g, 2.64, .3, 2.24, PAL.glass, 0, .78, 0); B(g, 2.8, .12, 2.4, PAL.mint2, 0, 1.15, 0); B(g, .7, .5, .5, PAL.mint2, .8, 1.45, .3); return 1.9; },
  taifex(g) { B(g, 3, .14, 2.6, PAL.sand, 0, .07, 0); tower(g, 1.5, 2.6, 1.5, PAL.lav, 0, 1.4, .1, 8, .5, 3); B(g, 1.1, .45, 1.1, PAL.lav2, 0, 2.9, .1); Cy(g, .03, .04, .9, PAL.dark, 0, 3.55, .1, 6); return 4.3; },
  tdcc(g) { B(g, 3, .14, 2.6, PAL.sand, 0, .07, 0); B(g, 2.5, 1.1, 2.1, PAL.peach, 0, .69, 0); B(g, 2.7, .12, 2.3, PAL.coral, 0, 1.3, 0); const d = Cy(g, .5, .5, .1, PAL.grey, 0, .7, -1.08, 24); d.rotation.x = Math.PI / 2; const r = Cy(g, .3, .3, .12, PAL.dark, 0, .7, -1.1, 24); r.rotation.x = Math.PI / 2; return 1.9; },
  yatw(g) { B(g, 3, .14, 2.6, PAL.sand, 0, .07, 0); B(g, 2.5, 1.2, 2.1, PAL.lav, 0, .74, 0); B(g, 2.7, .12, 2.3, PAL.lav2, 0, 1.4, 0); B(g, .08, .7, .08, PAL.dark, -.9, 1.8, 0); B(g, .08, .7, .08, PAL.dark, .9, 1.8, 0); B(g, 2.2, .75, .1, PAL.white, 0, 2.05, 0); B(g, 1.9, .5, .12, PAL.lav2, 0, 2.05, -.02); return 2.7; },
  yaf(g) { B(g, 3, .14, 2.6, PAL.sand, 0, .07, 0); B(g, 2.5, 1.0, 2.1, PAL.sky, 0, .64, 0); B(g, 2.7, .12, 2.3, PAL.sky2, 0, 1.2, 0); Cy(g, .1, .14, .3, PAL.dark, 0, 1.4, 0, 10); Sp(g, .5, PAL.sky2, 0, 1.95, 0); B(g, 1.05, .05, .05, PAL.white, 0, 1.95, -.5); return 2.6; },
  gnews(g) { B(g, 3, .14, 2.6, PAL.sand, 0, .07, 0); B(g, 2.5, 1.0, 2.1, PAL.coral, 0, .64, .1); B(g, 2.7, .12, 2.3, 0xe07b75, 0, 1.2, .1); for (let i = 0; i < 6; i++) { const a = B(g, .4, .08, .5, i % 2 ? PAL.white : PAL.coral, -1.0 + i * .4, .95, -1.1); a.rotation.x = .35; } Cy(g, .02, .02, .8, PAL.dark, .9, 1.7, .3, 6); const dish = Co(g, .3, .25, PAL.grey, .9, 2.15, .3); dish.rotation.x = Math.PI; return 2.5; },
  gemini(g) { B(g, 3, .14, 2.6, PAL.sand, 0, .07, 0); B(g, 2.5, .95, 2.1, PAL.mint2, 0, .62, 0); B(g, 2.7, .12, 2.3, PAL.mint, 0, 1.15, 0); const d = Sp(g, .85, PAL.glass, 0, 1.2, 0, mat(PAL.glass, { transparent: true, opacity: .55, roughness: .15 })); d.scale.y = .8; Sp(g, .25, PAL.lav2, 0, 1.45, 0); return 2.2; },
  github(g) { B(g, 3, .14, 2.6, PAL.sand, 0, .07, 0); [[-.7, 0, PAL.butter], [.7, 0, PAL.sky], [-.7, 1, PAL.coral], [.7, 1, PAL.mint2]].forEach(([x, l, c], i) => { B(g, 1.25, .5, .72, c, x, .39 + l * .52, i % 2 ? .4 : -.3); B(g, 1.27, .04, .74, PAL.white, x, .66 + l * .52, i % 2 ? .4 : -.3); }); B(g, 1.0, .5, .7, PAL.lav, 0, .39, .75); return 1.7; },
  kv(g) { B(g, 3.2, .14, 3.0, PAL.sand, 0, .07, 0); [-.8, .1, .95].forEach((x, i) => { Cy(g, .42, .42, 1.5 + i * .15, PAL.sky, x, .85 + i * .07, .35, 24); Sp(g, .42, PAL.sky2, x, 1.62 + i * .15, .35).scale.y = .5; }); B(g, 1.3, .7, 1.0, PAL.butter, .1, .5, -.8); B(g, 1.4, .1, 1.1, PAL.coral, .1, .9, -.8); return 2.2; },
};

export function pipeline(host, o) {
  const S = stage(host, o), K = () => (o.speed ? o.speed() : 1), SPEED = () => 11 / K();
  S.onSize = () => { if (!S.touched) S.fit(21, 12.5); }; S.onSize();
  const C = { ok: tok("--color-ok", 0x6fd08c), bad: tok("--color-bad", 0xff7a6a), amber: 0xffc24a, up: tok("--color-up", 0xff6a5a) };
  const R = rng(11), root = new Group(); S.scene.add(root);
  const defs = o.nodes, srcs = defs.filter(d => d.kind === "src" && d.key !== "kv"), XS = i => (i - (srcs.length - 1) / 2) * 3.7;

  /* ---- the ground, the river and the roads ---- */
  B(root, 47, .6, 37, 0xe2ddd0, 0, -.3, 0); const ground = Pl(root, 46, 36, PAL.cream, 0, .002, 0);
  Pl(root, 46, 3.6, PAL.water, 0, .012, -14.4); Pl(root, 46, .5, 0xd9efe9, 0, .014, -12.4); Pl(root, 46, .5, 0xd9efe9, 0, .014, -16.4);
  const strip = (x1, z1, x2, z2, w, c, y) => { const hz = Math.abs(z2 - z1) < 1e-6, len = Math.hypot(x2 - x1, z2 - z1); Pl(root, hz ? len : w, hz ? w : len, c, (x1 + x2) / 2, y || .03, (z1 + z2) / 2); return len; };
  const road = (x1, z1, x2, z2, w) => { strip(x1, z1, x2, z2, w + .5, PAL.sand, .02); const len = strip(x1, z1, x2, z2, w, PAL.road, .04), hz = Math.abs(z2 - z1) < 1e-6, n = Math.floor(len / 1.2);
    for (let i = 0; i < n; i++) { const u = (i + .5) / n; Pl(root, hz ? .55 : .07, hz ? .07 : .55, PAL.white, x1 + (x2 - x1) * u, .05, z1 + (z2 - z1) * u); } };
  road(-19.5, ROAD_Z, 19.5, ROAD_Z, 2.2); road(HUB.x, HUB.z + 2.5, 0, ROAD_Z, 1.6); road(HUB.x + 4.2, HUB.z, SHOP.x - 1.7, HUB.z, 1.5); road(10.6, HUB.z, 10.6, ROAD_Z, 1.3); road(KV.x + 1.6, HUB.z, HUB.x - 4.2, HUB.z, 1.5);
  srcs.forEach((d, i) => strip(XS(i), ROAD_Z + 1.1, XS(i), DOCK_Z + .6, 1.1, PAL.road, .04));
  /* the pier, a bridge and a ship on the river */
  B(root, 5, .3, 1.6, PAL.sand, 16.5, .12, -11.4); B(root, .2, 2.2, .2, PAL.coral, 18.5, 1.2, -11.4); B(root, 2.6, .2, .2, PAL.coral, 17.3, 2.3, -11.4); [[15.2, PAL.butter], [16.4, PAL.mint], [17.6, PAL.peach]].forEach(([x, c]) => B(root, 1, .55, .6, c, x, .5, -11.2));
  B(root, 3, .22, 5.6, PAL.sand, -8, .22, -14.4); B(root, 3.1, .3, .12, PAL.white, -8, .5, -11.7); B(root, 3.1, .3, .12, PAL.white, -8, .5, -17.1); [-4.2, -2.1].forEach(z => B(root, .2, .9, .2, PAL.lav2, -8, .3, -14.4 + z * 0 + z));
  const ship = new Group(); B(ship, 4, .45, 1.2, PAL.coral, 0, .22, 0); B(ship, 3.8, .12, 1.1, PAL.white, 0, .5, 0); [[-1.1, PAL.butter], [0, PAL.sky], [1.1, PAL.mint]].forEach(([x, c]) => { B(ship, .95, .5, .6, c, x, .8, 0); B(ship, .95, .5, .6, mix(c, 0xffffff, .3), x, 1.3, 0); }); B(ship, .8, .8, .8, PAL.white, 1.6, .95, 0); ship.position.set(-22, 0, -14.3); root.add(ship);

  /* ---- buildings ---- */
  const nodes = {}, bubbles = [];
  function addNode(d, g, x, z, top, dock, color) {
    g.position.set(x, 0, z); root.add(g);
    const lab = label([d.name, d.sub || ""], { dot: color, size: 30, scale: d.kind === "src" && d.key !== "kv" ? .017 : .02 }); lab.position.set(x, top + .75, z); root.add(lab);
    const lamp = new Mesh(new SphereGeometry(.16, 12, 8), new MeshBasicMaterial({ color: 0x8a919a })); lamp.position.set(dock.x, .95, dock.z); root.add(lamp);
    const ring = new Mesh(new RingGeometry(1.6, 1.85, 48), new MeshBasicMaterial({ color: C.amber, transparent: true, opacity: 0, side: DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, .07, z); ring.scale.setScalar(d.kind === "wk" ? 2.3 : d.kind === "br" ? 1.2 : 1); root.add(ring);
    const base = hit(root, d.kind === "wk" ? 8.4 : 3.2, top, d.kind === "wk" ? 5 : 2.8, x, top / 2, z, d.key);
    nodes[d.key] = { d, pos: new Vector3(x, 0, z), dock: new Vector3(dock.x, 0, dock.z), base, lamp, lab, ring, color, top, busy: 0, n: 0, bad: 0, ms: 0, last: null, log: [], pulse: 0 };
  }
  const dotOf = { twse: PAL.butter, tpex: PAL.mint, taifex: PAL.lav, tdcc: PAL.peach, yatw: PAL.lav2, yaf: PAL.sky, gnews: PAL.coral, gemini: PAL.mint2, github: PAL.butter, kv: PAL.sky2 };
  defs.forEach(d => {
    if (d.kind === "src") {
      const g = new Group(), top = (BUILD[d.key] || BUILD.tpex)(g);
      if (d.key === "kv") { addNode(d, g, KV.x, KV.z, top, { x: KV.x + 1.9, z: KV.z }, dotOf.kv); g.rotation.y = Math.PI / 2; }
      else { const i = srcs.indexOf(d); addNode(d, g, XS(i), ROW_Z, top, { x: XS(i), z: DOCK_Z }, dotOf[d.key] || PAL.mint); }
    }
  });
  /* the distribution centre */
  const hubG = new Group(); { const g = hubG;
    B(g, 8.8, .16, 5.4, PAL.sand, 0, .08, 0); B(g, 8.4, 1.5, 5.0, 0x93a8f2, 0, .9, 0); B(g, 8.6, .12, 5.2, 0x6f87d6, 0, 1.68, 0); B(g, 8.42, .5, 5.02, PAL.glass, 0, 1.0, 0);
    for (let k = 0; k < 4; k++) { const s = B(g, 2.1, .1, 5.0, 0xdde4fb, -3.15 + k * 2.1, 1.95, 0); s.rotation.z = -.28; B(g, .06, .5, 5.0, PAL.glass, -2.1 + k * 2.1 - .05, 1.95, 0); }
    for (let k = -1; k <= 1; k++) { B(g, 1.3, .95, .1, PAL.dark, k * 2.5, .6, 2.52); B(g, 1.5, .12, .5, [PAL.coral, PAL.butter, PAL.mint][k + 1], k * 2.5, 1.12, 2.7); }
    B(g, .1, .95, 1.3, PAL.dark, 4.22, .6, 0); B(g, .1, .95, 1.3, PAL.dark, -4.22, .6, 0);
    Cy(g, .3, .36, 1.6, 0x6f87d6, -3.4, 2.5, -1.5, 14); Cy(g, .22, .22, .5, PAL.white, -3.4, 3.5, -1.5, 14);
    Cy(g, .24, .3, 1.2, PAL.lav2, 3.4, 2.3, -1.4, 14); }
  addNode({ key: "wk", name: "Worker", sub: "Cloudflare 物流中心", kind: "wk" }, hubG, HUB.x, HUB.z, 4.0, { x: HUB.x, z: HUB.z + 2.9 }, 0x6f87d6);
  /* a canopy over the south docks, parked cars, a status board and a sorting belt */
  { const g = new Group(); [[-3.6, 3.9], [3.6, 3.9]].forEach(([x, z]) => B(g, .14, 1.3, .14, PAL.coral, x, .65, z)); B(g, 8.2, .12, 1.6, 0xf7c9b5, 0, 1.35, 3.4); root.add(g); }
  [[PAL.sky, 6.4, 2.4], [PAL.peach, 7.8, 2.4], [PAL.mint, 9.2, 2.4], [PAL.butter, -6.8, 2.6]].forEach(([c, x, z]) => { const v = car(root, c); v.position.set(x, 0, z); v.rotation.y = Math.PI / 2; });
  const belt = new Group(); B(belt, 6.4, .22, .8, PAL.dark, 0, .2, 0); B(belt, 6.5, .06, .9, PAL.grey, 0, .33, 0); root.add(belt); belt.position.set(0, 0, -4.4);
  const crates = []; for (let i = 0; i < 7; i++) { const c = B(belt, .5, .34, .5, [PAL.coral, PAL.butter, PAL.mint, PAL.sky][i % 4], -3 + i * .95, .52, 0); c.userData.u = i / 7; crates.push(c); }
  /* your office tower */
  const shopG = new Group(); { const g = shopG; B(g, 4, .16, 4, PAL.sand, 0, .08, 0); tower(g, 3.1, 5.2, 3.1, 0x6fc9a4, 0, 2.7, 0, 13, .55, 5); B(g, 3.3, .2, 3.3, PAL.mint2, 0, 5.4, 0); B(g, 1.7, .5, 1.7, PAL.white, .3, 5.75, .3); B(g, .1, .7, .1, PAL.dark, -.9, 5.9, -.9); B(g, 1.5, .5, .12, PAL.white, 0, 3.9, -1.58); B(g, 1.3, .32, .13, PAL.butter, 0, 3.9, -1.6); B(g, .1, .9, 1.2, PAL.dark, -1.58, .6, 0); }
  addNode({ key: "br", name: "你的瀏覽器", sub: "TWstock 營運大樓", kind: "br" }, shopG, SHOP.x, SHOP.z, 6.3, { x: SHOP.x - 2.3, z: SHOP.z }, 0x6fc9a4);
  nodes.br.pos.set(SHOP.x, 0, SHOP.z); nodes.wk.pos.set(HUB.x, 0, HUB.z);
  /* a live board next to the road: how many requests, how many read, how fast, and the last ones as bars */
  const board = { c: document.createElement("canvas"), tot: 0, ok: 0, ms: 0, hist: [] }; board.c.width = 512; board.c.height = 320;
  const bt = new CanvasTexture(board.c); bt.colorSpace = SRGBColorSpace;
  { const g = new Group(); B(g, .12, 2.1, .12, PAL.dark, -1.5, 1.05, 0); B(g, .12, 2.1, .12, PAL.dark, 1.5, 1.05, 0); B(g, 3.5, 2.2, .14, 0xffffff, 0, 2.1, 0); const pl = new Mesh(new PlaneGeometry(3.3, 2.0), new MeshBasicMaterial({ map: bt })); pl.position.set(0, 2.1, .08); g.add(pl); g.position.set(6.3, 0, 4.3); g.rotation.y = -.35; root.add(g); }
  function paintBoard() {
    const g = board.c.getContext("2d"), w = 512, h = 320; g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#6b7480"; g.font = "600 22px sans-serif"; g.fillText("即時資料車流", 24, 38);
    const rate = board.tot ? Math.round(board.ok / board.tot * 100) : 0;
    const cells = [["請求", String(board.tot), "#2b3139"], ["讀到", board.tot ? rate + "%" : "—", board.tot && rate < 100 ? "#d9534a" : "#2f8f6b"], ["平均", board.ms ? Math.round(board.ms) + " ms" : "—", "#2b3139"]];
    cells.forEach(([k, v, c], i) => { const x = 24 + i * 160; g.fillStyle = "#8a919a"; g.font = "500 20px sans-serif"; g.fillText(k, x, 80); g.fillStyle = c; g.font = "700 40px sans-serif"; g.fillText(v, x, 124); });
    const H = board.hist.slice(-18), mx = Math.max(200, ...H.map(x => x.ms)); g.fillStyle = "#eceae3"; g.fillRect(24, 150, 464, 140);
    H.forEach((x, i) => { const bh = Math.max(6, x.ms / mx * 120), bx = 34 + i * 25; g.fillStyle = x.ok ? "#6fd08c" : "#ff7a6a"; g.fillRect(bx, 282 - bh, 17, bh); });
    bt.needsUpdate = true;
  }
  paintBoard();

  /* ---- decoration: trees, lamps, people, clouds ---- */
  const keep = [[-19, -10, -6, 6, 1], [-8.8, -5, -6.6, -3.4, 1], [2.6, 12, -9.6, -6.2, 1]];
  const taken = (x, z) => (Math.abs(z - ROAD_Z) < 1.7) || (Math.abs(z - HUB.z) < 1.5 && x > -11 && x < 12) || (x > -4.8 && x < 4.8 && z > -4.8 && z < 4.2) || (x > 11.6 && z > -3.6 && z < 2.6) || (x < -10.4 && x > -15 && z > -3 && z < 1.2) || (z > 10) || (x > 5 && x < 8.4 && z > 2.4 && z < 5.6) || (x > 11.8) && z < 5;
  for (let i = 0; i < 90; i++) { const x = -21 + R() * 42, z = -11.6 + R() * 17.4; if (!taken(x, z)) tree(root, x, z, .85 + R() * .6, R); }
  for (let x = -18; x <= 18; x += 4.6) { lamp(root, x, ROAD_Z - 1.55); tree(root, x + 1.1, ROAD_Z - 2.3, .7, R); }
  [[-3, 4.6], [2.4, 4.6], [10.6, 2], [10.6, 5.6]].forEach(([x, z]) => lamp(root, x, z, 1.3));
  const walkers = []; for (let i = 0; i < 9; i++) { const p = person(root, [PAL.coral, PAL.sky, PAL.butter, PAL.mint, PAL.lav][i % 5]); const z = i < 6 ? ROAD_Z - 1.75 : ROAD_Z + 1.75 + (i % 2) * .2; walkers.push({ g: p, x: -16 + R() * 32, z, v: (R() < .5 ? -1 : 1) * (.35 + R() * .4), lo: -17, hi: 17 }); }
  const clouds = [cloud(root, -14, 13, -4, 1.4), cloud(root, 4, 14, 6, 1.7), cloud(root, 17, 12, -6, 1.2), cloud(root, -2, 15, -12, 1.5)];

  /* ---- requests: vans, trucks and arcs ---- */
  const lane = .27, trucks = [], arcs = [];
  function route(pts) {
    const P = pts.map(p => new Vector3(p[0], 0, p[1])), dir = [], out = [];
    for (let i = 0; i < P.length - 1; i++) dir.push(P[i + 1].clone().sub(P[i]).setY(0).normalize());
    P.forEach((p, i) => { const a = dir[i - 1] || dir[i], b = dir[i] || dir[i - 1], n1 = new Vector3(a.z, 0, -a.x), n2 = new Vector3(b.z, 0, -b.x), m = n1.clone().add(n2), k = 1 + n1.dot(n2); out.push(p.clone().add(m.multiplyScalar(lane / Math.max(.5, k)))); });
    const cum = [0]; for (let i = 1; i < out.length; i++) cum.push(cum[i - 1] + out[i].distanceTo(out[i - 1]));
    return { out, cum, total: cum[cum.length - 1] };
  }
  const at = (r, d) => { d = Math.max(0, Math.min(r.total, d)); let i = 1; while (i < r.cum.length - 1 && r.cum[i] < d) i++; const a = r.out[i - 1], b = r.out[i], u = (d - r.cum[i - 1]) / Math.max(1e-6, r.cum[i] - r.cum[i - 1]); return { p: a.clone().lerp(b, u), h: Math.atan2(b.x - a.x, b.z - a.z) }; };
  const rev = pts => pts.slice().reverse();
  const dockOf = k => nodes[k].dock;
  const toHub = [[SHOP.x - 2.3, HUB.z], [HUB.x + 4.7, HUB.z], [HUB.x + 3.2, HUB.z]];
  const hubOut = k => k === "kv" ? [[HUB.x - 3.2, HUB.z], [HUB.x - 4.7, HUB.z], [dockOf("kv").x, HUB.z]] : [[HUB.x, HUB.z + 2.5], [0, ROAD_Z], [dockOf(k).x, ROAD_Z], [dockOf(k).x, dockOf(k).z]];
  const direct = k => [[SHOP.x - 2.3, HUB.z], [10.6, HUB.z], [10.6, ROAD_Z], [dockOf(k).x, ROAD_Z], [dockOf(k).x, dockOf(k).z]];
  const BODY = [PAL.sky2, PAL.lav2, 0x7fc9b0, PAL.coral];
  function truck(pts, color, van) {
    const g = new Group(), L = van ? .95 : 1.25, lit = new MeshBasicMaterial({ color: 0xfff3c4, toneMapped: false });
    B(g, .52, .08, L + .5, PAL.dark, 0, .14, 0);                                   /* chassis */
    B(g, .5, .36, L, color, 0, .36, -.12); B(g, .52, .05, L + .02, mix(color, 0xffffff, .5), 0, .56, -.12);   /* box and its roof edge */
    B(g, .5, .3, .38, 0xf7f7f2, 0, .34, L / 2 + .08); B(g, .5, .1, .3, mix(color, 0xffffff, .3), 0, .54, L / 2 + .06);   /* cab */
    B(g, .44, .16, .05, PAL.glass, 0, .43, L / 2 + .28, mat(PAL.glass, { roughness: .1, metalness: .3, envMapIntensity: 1.4 }));   /* windscreen */
    [-.15, .15].forEach(x => { const l = new Mesh(new SphereGeometry(.045, 8, 6), lit); l.position.set(x, .26, L / 2 + .32); g.add(l); });   /* headlights */
    B(g, .5, .06, .06, PAL.grey, 0, .2, L / 2 + .33);                               /* bumper */
    [[-.28, -.4], [.28, -.4], [-.28, .42], [.28, .42]].forEach(([x, z]) => { const w = Cy(g, .12, .12, .1, PAL.dark, x, .12, z, 14); w.rotation.z = Math.PI / 2; const h = Cy(g, .05, .05, .11, PAL.grey, x, .12, z, 8); h.rotation.z = Math.PI / 2; });
    const crate = B(g, .4, .3, L * .7, C.ok, 0, .76, -.12); crate.visible = false; g.scale.setScalar(1.45); root.add(g);
    const t = { g, crate, r: route(pts), d: 0, done: false }; trucks.push(t); place2(t); return t;
  }
  function place2(t) { const a = at(t.r, t.d); t.g.position.set(a.p.x, 0, a.p.z); t.g.rotation.y = a.h; }
  const drive = (t, pts, color) => { t.r = route(pts); t.d = 0; t.done = false; if (color != null) { t.crate.visible = true; t.crate.material.color.setHex(color); } };
  function arc(a, b, h) { const m = new LineBasicMaterial({ color: C.amber, transparent: true, opacity: .8 }), pts = new QuadraticBezierCurve3(a, new Vector3((a.x + b.x) / 2, h, (a.z + b.z) / 2), b).getPoints(32), l = new Line(new BufferGeometry().setFromPoints(pts), m); root.add(l); const o2 = { l, m, t: 0, fade: 0 }; arcs.push(o2); return o2; }
  const top = k => new Vector3(nodes[k].pos.x, nodes[k].top + .2, nodes[k].pos.z);

  const live = new Map(), srcKeys = srcs.map(s => s.key).concat("kv");
  function start(ev) {
    const via = ev.direct, van = truck(via ? direct(via) : toHub, 0xfaf8f2, true);
    const rec = { ev, van, kids: [], arcs: [], phase: "out", via }; live.set(ev.id, rec);
    const home = via || "wk"; nodes[home].busy++; nodes.br.busy++; nodes[home].n++; if (via) nodes.br.n++; rec.at = home;
    rec.arcs.push(arc(top("br"), top(via || "wk"), 7));
    rec.spawn = () => { rec.phase = "wait"; (ev.sources || []).forEach((k, i) => { if (!nodes[k]) return; nodes[k].n++; nodes[k].busy++; const t = truck(hubOut(k), BODY[i % BODY.length]); rec.kids.push(t); rec.arcs.push(arc(top("wk"), top(k), 6)); }); };
    if (trucks.length > 70) trucks.splice(0, trucks.length - 70).forEach(t => root.remove(t.g));
  }
  function end(ev) {
    const rec = live.get(ev.id); if (!rec) return; rec.ended = ev;
    const n = nodes[rec.at]; n.ms = n.ms ? n.ms * .7 + ev.ms * .3 : ev.ms; if (!ev.ok) { n.bad++; nodes.br.bad++; }
    const lg = { id: ev.id, route: ev.route, ms: ev.ms, ok: ev.ok, err: ev.err, at: Date.now() };
    [rec.at, "br"].forEach(k => { const x = nodes[k]; x.log.unshift(lg); if (x.log.length > 12) x.log.pop(); x.last = lg; });
    (ev.sources || []).forEach(k => { const x = nodes[k]; if (x) { x.log.unshift(lg); if (x.log.length > 12) x.log.pop(); x.last = lg; } });
    board.tot++; if (ev.ok) board.ok++; board.ms = board.ms ? board.ms * .8 + ev.ms * .2 : ev.ms; board.hist.push({ ms: ev.ms, ok: ev.ok }); if (board.hist.length > 40) board.hist.shift(); paintBoard();
    if (!ev.ok && bubbles.length < 8) (ev.sources && ev.sources.length ? ev.sources : [rec.at]).slice(0, 3).forEach(k => { if (nodes[k]) bubble(root, bubbles, top(k).add(new Vector3(0, .9, 0)), "讀不到", C.bad, 5); });
    rec.arcs.forEach(a => { a.m.color.setHex(ev.ok ? C.ok : C.bad); });
  }
  const free = t => { root.remove(t.g); const i = trucks.indexOf(t); if (i >= 0) trucks.splice(i, 1); };
  S.tick.push(dt => {
    trucks.forEach(t => { if (t.done) return; t.d += (S.calm() ? 1e3 : SPEED()) * dt; if (t.d >= t.r.total) { t.d = t.r.total; t.done = true; } place2(t); });
    live.forEach((rec, id) => {
      const idx = k => srcKeys.indexOf(k), kidsAt = () => rec.kids.every(t => t.done);
      if (rec.phase === "out" && rec.van.done) { if (rec.via) rec.phase = "wait"; else rec.spawn(); }
      if (rec.phase === "wait" && rec.ended && kidsAt()) {
        const col = rec.ended.ok ? C.ok : C.bad; rec.phase = "back";
        rec.kids.forEach((t, i) => { const k = rec.ev.sources[i]; drive(t, rev(hubOut(k)), col); nodes[k].busy = Math.max(0, nodes[k].busy - 1); });
        if (rec.via) drive(rec.van, rev(direct(rec.via)), col);
      }
      if (rec.phase === "back" && rec.kids.every(t => t.done) && !rec.vanBack && !rec.via) { rec.vanBack = 1; drive(rec.van, rev(toHub), rec.ended.ok ? C.ok : C.bad); }
      if (rec.phase === "back" && rec.van.done && (rec.via || rec.vanBack) && rec.kids.every(t => t.done)) {
        nodes[rec.at].busy = Math.max(0, nodes[rec.at].busy - 1); nodes.br.busy = Math.max(0, nodes.br.busy - 1);
        if (rec.ended.ok && bubbles.length < 8) bubble(root, bubbles, top("br").add(new Vector3(0, .9, 0)), "✓ " + rec.ended.ms + " ms", C.ok, 2.6);
        [rec.van, ...rec.kids].forEach(free); rec.arcs.forEach(a => { a.fade = 1; }); live.delete(id);
      }
    });
    for (let i = arcs.length - 1; i >= 0; i--) { const a = arcs[i]; a.t += dt; if (a.fade) { a.m.opacity = Math.max(0, a.m.opacity - dt * .9); if (a.m.opacity <= 0) { root.remove(a.l); a.l.geometry.dispose(); a.m.dispose(); arcs.splice(i, 1); } } else a.m.opacity = .55 + .3 * Math.sin(a.t * 6); }
    tickBubbles(bubbles, dt, root);
    Object.values(nodes).forEach(n => { n.pulse += dt; const on = n.busy > 0, k = on ? .5 + .5 * Math.sin(n.pulse * 8) : 0; n.lamp.material.color.setHex(on ? C.amber : 0x8a919a); n.lamp.scale.setScalar(on ? 1 + .35 * k : 1); n.ring.material.opacity += ((on ? .22 + .4 * k : 0) - n.ring.material.opacity) * Math.min(1, dt * 8); });
    /* the town lives: the belt runs faster while the centre is busy, people walk, the ship sails, clouds drift */
    const bs = (.5 + (nodes.wk.busy > 0 ? 1.2 : 0)) * dt; crates.forEach(c => { c.position.x += bs; if (c.position.x > 3.1) c.position.x -= 6.4; });
    if (!S.calm()) { walkers.forEach(w => { w.x += w.v * dt; if (w.x > w.hi || w.x < w.lo) w.v = -w.v; w.g.position.set(w.x, 0, w.z); w.g.position.y = Math.abs(Math.sin(w.x * 9)) * .02; });
      ship.position.x += dt * 1.1; if (ship.position.x > 24) ship.position.x = -24; clouds.forEach((c, i) => { c.position.x += dt * (.25 + i * .06); if (c.position.x > 28) c.position.x = -28; }); }
  });
  S.tick.push(((acc) => (dt) => { acc.t += dt; if (acc.t < 1) return; acc.t = 0; Object.values(nodes).forEach(n => { const sub = n.n ? n.n + " 次" + (n.ms ? "・" + Math.round(n.ms) + " ms" : "") + (n.bad ? "・失敗 " + n.bad : "") : (n.d.sub || ""); const key = n.d.name + "|" + sub; if (n._k === key) return; n._k = key; relabel(n.lab, [n.d.name, sub], { dot: n.color, size: 30, colors: [null, n.bad ? "#d9534a" : null], scale: n.d.kind === "src" && n.d.key !== "kv" ? .017 : .02 }); }); })({ t: 1 }));
  pointer(S, host, ray => { const h = ray.intersectObjects(Object.values(nodes).map(n => n.base), false)[0]; return h ? h.object.userData.key : null; }, (k, e) => o.hover && o.hover(k, e), k => o.pick && o.pick(k));
  return { nodes, start, end, pause: S.pause, resume: S.resume, resize: S.resize, dispose: S.dispose, log: k => (nodes[k] ? nodes[k].log : []), stat: k => nodes[k], total: () => ({ tot: board.tot, ok: board.ok, ms: board.ms }) };
}
