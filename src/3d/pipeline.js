/* 資料管線 as a live dispatch map. Every data source is a hub in its own district; the Worker is the hub downtown; your browser is a hub too.
   A request is a courier (a glowing dot): browser → Worker → one courier to each source the route reads → back to the Worker → back to you.
   Couriers wait at a source until the real answer arrives; they come back green (read) or red (讀不到). Routes light up on the avenues while in use. */
import { Group, Vector3 } from "three";
import { stage, pointer, hit, label, relabel, bubble, tickBubbles, tok } from "./kit.js";
import { city, hub, courier, lpath, routeLine, ground, riverZ } from "./map.js";

/* where each hub stands: on avenue intersections, so couriers always drive on avenues */
const AT = { wk: [0, 3], br: [20, 11], kv: [-10, 11], twse: [-20, -10], tpex: [-10, -18], taifex: [10, -18], tdcc: [20, -10], yatw: [0, -10], yaf: [-20, 19], gnews: [-30, 3], gemini: [10, 19], github: [30, 3] };
const TAG = { wk: "WORKER", br: "YOU", kv: "CACHE", twse: "TWSE", tpex: "TPEX", taifex: "TAIFEX", tdcc: "TDCC", yatw: "YAHOO TW", yaf: "YAHOO FIN", gnews: "NEWS", gemini: "GEMINI", github: "GITHUB" };

export function pipeline(host, o) {
  const S = stage(host, o), L = S.look, K = () => (o.speed ? o.speed() : 1);
  let cineOn = false; S.onSize = () => { if (!S.touched && !cineOn) S.fit(31, 21, .5, .72); }; S.onSize();
  const C = { acc: tok("--color-accent", 0xc6f24e), ok: tok("--color-ok", 0x5fd38a), bad: tok("--color-bad", 0xff6b5e), cool: tok("--color-cool", 0x6fa8ff) };
  const root = new Group(); S.scene.add(root);
  const clear = Object.values(AT).map(([x, z]) => [x, z, 3.2]);
  const M = city(root, L, { seed: 11, clear, tall: (x, z) => { const d = Math.hypot(x - AT.wk[0], z - AT.wk[1]); return 1.1 + 4.6 * Math.exp(-d * d / 260); } });
  const layer = { buildings: [M.inst].concat(M.glint ? [M.glint] : []), labels: [], routes: new Group(), demand: [] }; root.add(layer.routes);
  /* district lettering on the ground, beside each hub, and one on the river */
  const words = new Group(); root.add(words); layer.labels.push(words);
  const wc = L.dark ? "rgba(200,210,222,.30)" : "rgba(40,52,66,.28)";
  Object.entries(AT).forEach(([k, [x, z]]) => ground(words, TAG[k], x + 3.6, z + 2.6, .75, wc));
  ground(words, "DATA RIVER", -14, riverZ(-14) + .1, .8, L.dark ? "rgba(120,160,200,.35)" : "rgba(60,100,140,.35)", .08);

  /* hubs */
  const nodes = {}, bubbles = [];
  const pick = [];
  const node = (d) => {
    const [x, z] = AT[d.key] || [0, 0], color = d.kind === "wk" ? C.acc : d.kind === "br" ? C.cool : (L.dark ? 0xb9c4d0 : 0x55606c);
    const H = hub(root, L, x, z, color, d.kind === "wk" ? 2.7 : 2.0); H.d = d; H.bad = 0; H.ms = 0; H.log = []; H.pos = new Vector3(x, 0, z);
    H.lab = label([d.name, d.sub || ""], { size: 30, scale: .028, dot: color, fill: L.pill, edge: L.edge, colors: [L.ink, L.sub] }); H.lab.position.set(x, 3.6, z); root.add(H.lab); layer.labels.push(H.lab);
    layer.demand.push(H.heat); pick.push(hit(root, 4.4, 3, 4.4, x, 1.5, z, d.key));
    nodes[d.key] = H;
  };
  o.nodes.forEach(node);
  if (!nodes.wk) node({ key: "wk", name: "Worker", sub: "Cloudflare", kind: "wk" });
  if (!nodes.br) node({ key: "br", name: "你的瀏覽器", sub: "TWstock", kind: "br" });

  /* requests */
  const live = new Map(), cs = [], lines = [], stat = { tot: 0, ok: 0, ms: 0, hist: [] };
  const P = k => AT[k] || AT.wk, SP = () => (S.calm() ? 1e4 : 16 / K());
  const spawn = (from, to, color) => { const pts = lpath(P(from), P(to)), c = courier(root, L, color, pts); cs.push(c); const r = routeLine(layer.routes, pts, color, L); r.c = c; lines.push(r); c.line = r; return c; };
  const send = (c, from, to, color) => { const pts = lpath(P(from), P(to)); c.go(pts, color); const r = routeLine(layer.routes, pts, color, L); r.c = c; lines.push(r); if (c.line) c.line.fade = 1; c.line = r; };
  const phase = (id, p, extra) => o.phase && o.phase(id, p, extra);
  function start(ev) {
    const home = ev.direct || "wk"; if (!nodes[home]) return;
    const rec = { ev, home, kids: [], step: "out" }; live.set(ev.id, rec);
    rec.c = spawn("br", home, C.acc); nodes[home].busy++; nodes.br.busy++; nodes[home].n++;
    phase(ev.id, "out", { to: home });
    if (cs.length > 90) { const old = cs.splice(0, cs.length - 90); old.forEach(c => c.free()); }
  }
  function end(ev) {
    const rec = live.get(ev.id); if (!rec) return; rec.ended = ev;
    const n = nodes[rec.home]; n.ms = n.ms ? n.ms * .7 + ev.ms * .3 : ev.ms; if (!ev.ok) n.bad++;
    const lg = { id: ev.id, route: ev.route, ms: ev.ms, ok: ev.ok, err: ev.err, at: Date.now() };
    new Set([rec.home, "br"].concat(ev.sources || [])).forEach(k => { const x = nodes[k]; if (!x) return; x.log.unshift(lg); if (x.log.length > 12) x.log.pop(); });
    stat.tot++; if (ev.ok) stat.ok++; stat.ms = stat.ms ? stat.ms * .8 + ev.ms * .2 : ev.ms; stat.hist.push({ ms: ev.ms, ok: ev.ok }); if (stat.hist.length > 40) stat.hist.shift();
  }
  const done = c => { const i = cs.indexOf(c); if (i >= 0) cs.splice(i, 1); if (c.line) c.line.fade = 1; c.free(); };
  S.tick.push(dt => {
    const v = SP(); cs.forEach(c => c.tick(dt, v));
    live.forEach((rec, id) => {
      const ev = rec.ev, col = rec.ended ? (rec.ended.ok ? C.ok : C.bad) : C.acc;
      if (rec.step === "out" && rec.c.done) {
        if (ev.direct) { rec.step = "wait"; phase(id, "wait", { at: ev.direct }); }
        else { rec.step = "fetch"; (ev.sources || []).forEach(k => { if (!nodes[k]) return; nodes[k].n++; nodes[k].busy++; rec.kids.push({ k, c: spawn("wk", k, C.acc) }); }); phase(id, "fetch", { to: (ev.sources || []).slice() }); }
      }
      if (rec.step === "fetch" && rec.kids.every(q => q.c.done)) { rec.step = "wait"; phase(id, "wait", { at: (ev.sources || []).slice() }); }
      if (rec.step === "wait" && rec.ended) {
        rec.step = "back"; phase(id, rec.ended.ok ? "back" : "backbad");
        rec.kids.forEach(q => { send(q.c, q.k, "wk", col); nodes[q.k].busy = Math.max(0, nodes[q.k].busy - 1); });
        if (ev.direct || !rec.kids.length) { send(rec.c, rec.home, "br", col); rec.homeSent = 1; }
        if (!rec.ended.ok && bubbles.length < 8) (ev.sources && ev.sources.length ? ev.sources : [rec.home]).slice(0, 3).forEach(k => { const n = nodes[k]; if (n) bubble(root, bubbles, new Vector3(n.x, 4.6, n.z), "讀不到", C.bad, 4); });
      }
      if (rec.step === "back" && !rec.homeSent && rec.kids.every(q => q.c.done)) { rec.kids.forEach(q => done(q.c)); rec.kids = []; send(rec.c, rec.home, "br", col); rec.homeSent = 1; }
      if (rec.step === "back" && rec.homeSent && rec.c.done && !rec.kids.length) {
        nodes[rec.home].busy = Math.max(0, nodes[rec.home].busy - 1); nodes.br.busy = Math.max(0, nodes.br.busy - 1);
        if (rec.ended.ok && bubbles.length < 8) bubble(root, bubbles, new Vector3(nodes.br.x, 4.6, nodes.br.z), "✓ " + rec.ended.ms + " ms", C.ok, 2.4);
        done(rec.c); live.delete(id); phase(id, rec.ended.ok ? "done" : "bad", { ms: rec.ended.ms });
      }
      if (rec.step === "back" && rec.homeSent && ev.direct && rec.kids.length) rec.kids = [];
    });
    for (let i = lines.length - 1; i >= 0; i--) { const r = lines[i]; if (r.fade) { r.m.opacity -= dt * .8; if (r.m.opacity <= 0) { layer.routes.remove(r.l); r.l.geometry.dispose(); r.m.dispose(); lines.splice(i, 1); } } }
    tickBubbles(bubbles, dt, root);
    const calm = S.calm(); Object.values(nodes).forEach(n => { n.tick(dt, calm); const want = layer.on.demand ? Math.min(.55, Math.sqrt(n.n) * .08) : 0, sz = 1.5 + Math.sqrt(n.n) * 1.1; n.heatM.opacity += (want - n.heatM.opacity) * Math.min(1, dt * 4); n.heat.scale.setScalar(sz); });
  });
  /* labels refresh once a second with the counts */
  S.tick.push(((a) => dt => { a.t += dt; if (a.t < 1) return; a.t = 0; Object.values(nodes).forEach(n => { const sub = n.n ? n.n + " 次" + (n.ms ? " · " + Math.round(n.ms) + " ms" : "") + (n.bad ? " · 失敗 " + n.bad : "") : (n.d.sub || ""); const k = sub + n.bad; if (n._k === k) return; n._k = k; relabel(n.lab, [n.d.name, sub], { size: 30, scale: .028, dot: n.color, fill: L.pill, edge: L.edge, colors: [L.ink, n.bad ? css(C.bad) : L.sub] }); }); })({ t: 1 }));
  /* the city rises: all blocks together, 1.5 s */
  { const t0 = performance.now(), dur = () => 1500 * K(); const f = () => { const k = S.calm() ? 1 : (performance.now() - t0) / dur(); M.grow(k); if (k >= 1) S.tick.splice(S.tick.indexOf(f), 1); }; S.tick.push(f); }
  /* layers: 建築 / 路線 / 標籤 / 熱度 */
  layer.on = { buildings: true, routes: true, labels: true, demand: false };
  const setLayer = (k, on) => { layer.on[k] = on; if (k === "buildings") layer.buildings.forEach(m => { m.visible = on; }); if (k === "routes") { layer.routes.visible = on; cs.forEach(c => { c.trail.visible = on; }); } if (k === "labels") layer.labels.forEach(m => { m.visible = on; }); };
  pointer(S, host, ray => { const h = ray.intersectObjects(pick, false)[0]; return h ? h.object.userData.key : null; }, (k, e) => o.hover && o.hover(k, e), k => o.pick && o.pick(k));
  S.onCine = on => { cineOn = on; };
  /* the camera follows the newest courier still on the road */
  const cine = on => S.cine(on, () => { for (let i = cs.length - 1; i >= 0; i--) if (!cs[i].done) return cs[i].dot.position; return null; });
  return { nodes, start, end, setLayer, cine, layers: () => Object.assign({}, layer.on), total: () => stat, pause: S.pause, resume: S.resume, resize: S.resize, dispose: S.dispose, log: k => (nodes[k] ? nodes[k].log : []), stat: k => nodes[k] };
}
const css = h => "#" + h.toString(16).padStart(6, "0");
