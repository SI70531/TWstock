/* 3D 看板: the data cards under the scene and the live tags floating on it. board3d.js hands over plain numbers; this draws them.
   Cards are built once, when there is something to show; later updates glide (bars), count on (numbers) or slide left (the line).
   A card that scrolls out of view and back draws again. */
(() => {
  "use strict";
  const { esc } = TWU;
  const DUR = 1500, calm = () => !!(window.TWSet && TWSet.calm());
  const N = 24;
  let io = null;

  const num = (el, to, dec, from) => {
    cancelAnimationFrame(el._raf);
    const a = from != null ? from : el._v || 0, t0 = performance.now(); el._to = to; el._dec = dec;
    const put = v => { el._v = v; el.textContent = (el.dataset.sign && v > 0 ? "+" : "") + v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + (el.dataset.unit || ""); };
    if (calm() || a === to) return put(to);
    const step = now => { const k = Math.min(1, (now - t0) / DUR), e = 1 - Math.pow(1 - k, 3); put(a + (to - a) * e); if (k < 1) el._raf = requestAnimationFrame(step); };
    el._raf = requestAnimationFrame(step);
  };
  function draw(card) {
    card.querySelectorAll("[data-h]").forEach(x => { x.style.height = x.dataset.h + "%"; });
    card.querySelectorAll("[data-w]").forEach(x => { x.style.width = x.dataset.w + "%"; });
    card.querySelectorAll("[data-d]").forEach(x => { x.style.strokeDasharray = x.dataset.d + " 100"; });
    card.classList.add("on");
  }
  function undraw(card) {
    card.classList.add("cut"); card.classList.remove("on");
    card.querySelectorAll("[data-h]").forEach(x => { x.style.height = "0%"; });
    card.querySelectorAll("[data-w]").forEach(x => { x.style.width = "0%"; });
    card.querySelectorAll("[data-d]").forEach(x => { x.style.strokeDasharray = "0 100"; });
    card.querySelectorAll("[data-n]").forEach(x => { cancelAnimationFrame(x._raf); x._v = 0; });
    void card.offsetWidth; card.classList.remove("cut");
  }
  const show = card => { draw(card); card.querySelectorAll("[data-n]").forEach(x => num(x, x._to, x._dec, 0)); };
  function watch(card) {
    undraw(card);
    if (!window.IntersectionObserver) return show(card);
    if (!io) io = new IntersectionObserver(es => es.forEach(e => { const c = e.target; if (e.isIntersecting) { if (!c._in) { c._in = true; show(c); } } else if (c._in) { c._in = false; undraw(c); } }), { threshold: .15 });
    io.observe(card);
  }

  /* a card is { id, title, big: {v, dec, unit, sign}, note, viz: {type, ...} } */
  const linePts = v => { const mx = Math.max(1, ...v), step = 200 / (N - 1), off = (N - v.length) * step; return v.map((y, i) => (off + i * step).toFixed(1) + "," + (56 - y / mx * 50).toFixed(1)).join(" "); };
  const vizHtml = z => {
    if (z.type === "line") return `<svg class="b3line" viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true"><g><polyline pathLength="100" points="${linePts(z.v)}"/></g></svg>`;
    if (z.type === "bars") return `<div class="b3bars">${z.v.map(b => `<div title="${esc(b.tip)}"><span><i class="${b.cls || ""}" data-h="0"></i></span><em>${esc(b.label)}</em></div>`).join("")}</div>`;
    if (z.type === "ring") return `<svg class="b3ring" viewBox="0 0 40 40" aria-hidden="true"><circle class="bg" cx="20" cy="20" r="16"/><circle class="fg" cx="20" cy="20" r="16" pathLength="100" data-d="0"/></svg>`;
    return `<ul class="b3rank">${z.v.map(r => `<li><em>${esc(r.label)}</em><span><i class="${r.cls || ""}" data-w="0"></i></span><b>${esc(r.text)}</b></li>`).join("")}</ul>`;
  };
  const shape = c => c.id;   /* only a new card rebuilds; rows that change place are rewritten where they are */
  function values(card, c) {
    const z = c.viz;
    if (z.type === "bars") { const mx = Math.max(1e-9, ...z.v.map(b => b.v)); card.querySelectorAll(".b3bars i").forEach((x, i) => { x.dataset.h = String(Math.round(z.v[i].v / mx * 100)); x.className = z.v[i].cls || ""; x.parentNode.parentNode.title = z.v[i].tip; }); }
    if (z.type === "rank") { const mx = Math.max(1e-9, ...z.v.map(b => b.v)), ul = card.querySelector(".b3rank");
      while (ul.children.length < z.v.length) ul.appendChild(ul.lastElementChild.cloneNode(true));
      while (ul.children.length > z.v.length) TWDom.removeChild(ul, ul.lastElementChild);
      card.querySelectorAll(".b3rank li").forEach((li, i) => { li.querySelector("em").textContent = z.v[i].label; li.querySelector("i").dataset.w = String(Math.round(z.v[i].v / mx * 100)); li.querySelector("i").className = z.v[i].cls || ""; li.querySelector("b").textContent = z.v[i].text; }); }
    if (z.type === "ring") card.querySelector(".fg").dataset.d = String(Math.round(z.v));
  }
  function cards(el, list) {
    if (!el) return;
    const key = list ? list.map(shape).join("|") : "";
    if (!list) { if (el._key !== "") { el._key = ""; TWDom.html(el, `<p class="sub b3wait">讀取中…</p>`); } return; }
    if (el._key !== key) {
      el._key = key; if (io) io.disconnect();
      TWDom.html(el, list.map(c => `<div class="dcard b3c4" data-c="${c.id}"><span class="k">${esc(c.title)}</span><b class="b3num" data-n data-unit="${esc(c.big.unit || "")}" data-sign="${c.big.sign ? 1 : ""}"></b><span class="sub b3cn">${esc(c.note || "")}</span>${vizHtml(c.viz)}</div>`).join(""));
      list.forEach(c => { const card = el.querySelector(`[data-c="${c.id}"]`), n = card.querySelector("[data-n]"); n._to = c.big.v; n._dec = c.big.dec || 0; values(card, c); card._seq = c.viz.seq; card._in = false; watch(card); });
      return;
    }
    list.forEach(c => {
      const card = el.querySelector(`[data-c="${c.id}"]`), n = card.querySelector("[data-n]");
      card.querySelector(".b3cn").textContent = c.note || "";
      values(card, c);
      if (!card._in) { n._to = c.big.v; }
      else { if (n._to !== c.big.v) num(n, c.big.v, c.big.dec || 0); draw(card); }
      if (c.viz.type === "line" && card._seq !== c.viz.seq) {
        const added = Math.min(N - 1, c.viz.seq - (card._seq || 0)), g = card.querySelector(".b3line g"); card._seq = c.viz.seq;
        card.querySelector("polyline").setAttribute("points", linePts(c.viz.v));
        if (card._in && !calm()) { g.style.transition = "none"; g.style.transform = `translateX(${added * 200 / (N - 1)}px)`; void card.offsetWidth; g.style.transition = ""; g.style.transform = "translateX(0)"; }
      }
    });
  }
  /* the tags floating on the map */
  function tags(el, list) {
    if (!el) return;
    const key = list.map(t => t.id).join("|");
    if (el._key !== key) { el._key = key; TWDom.html(el, list.map(t => `<span class="b3tag" data-t="${t.id}"><i></i><span></span></span>`).join("")); }
    list.forEach(t => { const x = el.querySelector(`[data-t="${t.id}"]`); x.className = "b3tag " + (t.cls || ""); const s = x.lastElementChild; if (s.textContent !== t.text) s.textContent = t.text; });
  }
  window.TWB3Cards = { cards, tags };
})();
