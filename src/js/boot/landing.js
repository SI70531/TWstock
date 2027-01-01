/* TWstock front page: what someone without a login sees first. Everything with a number on it is today's real market, read the same way
   the site reads it; when it cannot be read it says so. The functions are listed by the hour of a trading day they belong to. */
(function () {
  "use strict";
  /* the mark: a T drawn as a candlestick. The crossbar is the T's arm, the stem is the body, and the wick runs out below it */
  const MARK = '<svg class="twm" viewBox="0 0 64 64" aria-hidden="true"><g fill="currentColor"><rect x="11" y="13" width="42" height="9" rx="2"/><rect x="25" y="13" width="14" height="31" rx="2"/><rect x="30" y="40" width="4" height="15" rx="2"/></g></svg>';
  window.twMark = MARK;

  const DAY = [
    ["05:30", "盤前分析", "整理夜盤、美股和新聞，列出今天開盤與收盤的方向判斷。", 330, 540],
    ["09:00", "即時行情", "指數、自選股和持股損益跟著市場更新，到價會提醒。", 540, 780],
    ["13:00", "盤中分析", "用當天的盤勢，判斷下一個交易日的開盤方向。", 780, 930],
    ["15:30", "收盤摘要", "法人買賣超、強弱產業和當天的成交重點。", 930, 1770],
    ["週六", "週回顧", "把一週的走勢和法人動向整理成一頁。", -1, -1],
  ];
  const TOOLS = [
    ["K 線與指標", "均線、布林通道、KD、MACD、RSI，可以畫趨勢線，也可以在圖上拉到價提醒。"],
    ["持股與損益", "輸入股數和總成本，直接算出扣掉手續費和證交稅後的損益。"],
    ["籌碼", "法人、融資融券、當沖、借券和外資持股的排行。"],
    ["產業", "產業熱力圖、輪動和估值比較，看得出資金往哪裡走。"],
    ["模擬交易", "用虛擬部位下單，損益的算法和真的持股一樣。"],
    ["市場日曆", "除權息、股東會、營收公布期限和休市日。"],
  ];
  const calm = () => !!(window.TWSet && window.TWSet.calm && window.TWSet.calm());
  const tpe = (d = new Date()) => { const t = new Date(d.getTime() + 288e5); return { min: t.getUTCHours() * 60 + t.getUTCMinutes(), day: t.getUTCDay(), md: (t.getUTCMonth() + 1) + "/" + t.getUTCDate() }; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const num = (v, d = 2) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const tone = v => v > 0 ? "up" : v < 0 ? "down" : "";
  const sgn = (v, d = 2) => (v > 0 ? "+" : v < 0 ? "−" : "") + num(Math.abs(v), d);

  function open(host, done) {
    const el = document.createElement("div"); el.className = "lp"; el.tabIndex = -1;
    TWDom.html(el, `
      <header class="lp-top"><span class="lp-brand">${MARK}<b translate="no">TWstock</b></span><button type="button" class="btn" data-go="login">登入</button></header>
      <section class="lp-hero">
        <div class="lp-say"><h1>盤前到收盤，<br>台股的一天都在這裡</h1><p>大盤、個股、籌碼、產業和你的持股損益放在同一個網站，手機、平板和電腦登入後都一樣。</p>
          <div class="lp-cta"><button type="button" class="aigo" data-go="register">註冊</button><button type="button" class="btn" data-go="login">登入</button></div></div>
        <div class="lp-ix" role="status"><span>加權指數</span><b class="lp-z">讀取中…</b><em class="lp-c"></em><i class="lp-d"></i></div>
      </section>
      <figure class="lp-fig" aria-label="加權指數當日走勢"><p>讀取中…</p></figure>
      <section class="lp-day"><h2>從早到晚，每個時段看什麼</h2><ol>${DAY.map(r => `<li data-a="${r[3]}" data-b="${r[4]}"><time>${r[0]}</time><div><h3>${r[1]}</h3><p>${r[2]}</p></div></li>`).join("")}</ol></section>
      <section class="lp-mk" hidden><h2>今天的市場</h2><div class="lp-two"><div class="lp-br"></div><div class="lp-vol"></div></div></section>
      <section class="lp-tools"><h2>登入後可以用的</h2><dl>${TOOLS.map(t => `<div><dt>${t[0]}</dt><dd>${t[1]}</dd></div>`).join("")}</dl></section>
      <footer class="lp-end"><span class="lp-brand">${MARK}<b translate="no">TWstock</b></span><p>資料來源：證交所、櫃買中心、期交所、Yahoo 股市、鉅亨網</p><button type="button" class="aigo" data-go="register">註冊</button></footer>`);
    host.appendChild(el); host.dataset.still = "1"; el.focus({ preventScroll: true });
    if (!calm()) TWDom.animate(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
    const q = s => el.querySelector(s);
    let live = true, drawn = false, sig = "", z0 = 0, raf = 0, mk = "";

    /* the row of the day the clock is in */
    const nowRow = () => { const t = tpe(), m = t.min < 330 ? t.min + 1440 : t.min, wk = t.day >= 1 && t.day <= 5; el.querySelectorAll(".lp-day li").forEach((li, i) => { const on = i === 4 ? t.day === 6 && t.min >= 540 : wk && m >= +li.dataset.a && m < +li.dataset.b; li.toggleAttribute("data-now", on); }); };

    /* today's index, drawn over the full width of the session: above yesterday's close in the up colour, below it in the down colour */
    function chart(c) {
      const pts = (c.pts || []).map(p => [+p[0], +p[1]]).filter(p => p[1] > 0).map(p => [tpe(new Date(p[0] * 1000)).min, p[1], p[0]]).filter(p => p[0] >= 540 && p[0] <= 815);
      if (pts.length < 3) return false;
      const fig = q(".lp-fig"), W = Math.max(320, fig.clientWidth), H = fig.clientHeight || 260, prev = +c.prev > 0 ? +c.prev : pts[0][1];
      const s = pts.length + ":" + pts[pts.length - 1][1] + ":" + W; if (s === sig) return true; sig = s;
      const vs = pts.map(p => p[1]).concat(prev), hi = Math.max(...vs), lo = Math.min(...vs), pad = (hi - lo || 1) * .14, PB = 30;
      const x = m => 24 + (m - 540) / 270 * (W - 48), y = v => 8 + (hi + pad - v) / (hi - lo + pad * 2) * (H - PB - 8), yb = y(prev);
      const line = pts.map((p, i) => (i ? "L" : "M") + x(p[0]).toFixed(1) + " " + y(p[1]).toFixed(1)).join(""), L = pts[pts.length - 1];
      const area = line + `L${x(L[0]).toFixed(1)} ${yb.toFixed(1)}L${x(pts[0][0]).toFixed(1)} ${yb.toFixed(1)}Z`;
      const half = (id, a, b) => `<clipPath id="${id}"><rect x="0" y="${a.toFixed(1)}" width="${W}" height="${Math.max(0, b - a).toFixed(1)}"/></clipPath>`;
      TWDom.html(fig, `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><defs>${half("lpU", 0, yb)}${half("lpD", yb, H)}<clipPath id="lpR"><rect class="lp-rv" x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>
        <line class="lp-base" x1="24" x2="${W - 24}" y1="${yb.toFixed(1)}" y2="${yb.toFixed(1)}"/><text class="lp-bt" x="${W - 24}" y="${(yb + (yb > H * .7 ? -7 : 15)).toFixed(1)}" text-anchor="end">昨收 ${num(prev)}</text>
        <g clip-path="url(#lpR)"><g clip-path="url(#lpU)" class="up"><path class="a" d="${area}"/><path class="l" d="${line}"/></g><g clip-path="url(#lpD)" class="down"><path class="a" d="${area}"/><path class="l" d="${line}"/></g></g>
        <circle class="lp-dot ${tone(L[1] - prev)}" cx="${x(L[0]).toFixed(1)}" cy="${y(L[1]).toFixed(1)}" r="4.5"/>
        ${[540, 600, 660, 720, 780, 810].map((m, i, a) => `<text x="${x(m).toFixed(1)}" y="${H - 8}" text-anchor="${i === 0 ? "start" : i === a.length - 1 ? "end" : "middle"}"${m === 780 && W < 700 ? " hidden" : ""}>${String(m / 60 | 0).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}</text>`).join("")}</svg>`);
      if (!drawn && !calm()) { const r = q(".lp-rv"), d = q(".lp-dot"); TWDom.animate(r, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 1500, easing: "cubic-bezier(.4,0,.2,1)" }); TWDom.animate(d, [{ opacity: 0 }, { opacity: 0, offset: .96 }, { opacity: 1 }], { duration: 1500 }); }
      q(".lp-d").textContent = (t => t.md === tpe().md ? "" : t.md + " 收盤")(tpe(new Date(L[2] * 1000)));
      return true;
    }
    function price(z, y) {
      const Z = q(".lp-z"), C = q(".lp-c"), d = z - y, put = (v, dd) => { Z.textContent = num(v); if (y > 0) { C.className = "lp-c " + tone(d); C.textContent = `${sgn(dd)} (${sgn(dd / y * 100)}%)`; } };
      cancelAnimationFrame(raf);
      if (z0 || calm()) { put(z, d); z0 = z; return; }
      z0 = z; const t0 = performance.now();   /* the number counts up together with the line */
      (function step(n) { const k = Math.min(1, Math.max(0, (n - t0) / 1500)), e = 1 - Math.pow(1 - k, 3); put(z * e, d * e); if (k < 1 && live) raf = requestAnimationFrame(step); })(t0);
    }
    function market(A) {
      const l = A.DB.list.filter(s => /^\d{4}$/.test(s.code) && s.price > 0); if (!A.DB.live || l.length < 50) return;
      const n = [0, 0, 0]; l.forEach(s => { n[s.pct > 0 ? 0 : s.pct < 0 ? 1 : 2]++; });
      const top = l.slice().sort((a, b) => b.vol - a.vol).slice(0, 5), s = n.join() + top.map(t => t.code + t.price).join(); if (s === mk) return; mk = s;
      const sum = n[0] + n[1] + n[2], ud = ["up", "down", ""];
      TWDom.html(q(".lp-br"), `<h3>漲跌家數</h3><div class="lp-bar">${n.map((v, i) => `<i class="${ud[i]}" style="flex:${v || .001}"></i>`).join("")}</div><ul>${["上漲", "下跌", "平盤"].map((t, i) => `<li><b class="${ud[i]}">${num(n[i], 0)}</b><span>${t} ${(n[i] / sum * 100).toFixed(0)}%</span></li>`).join("")}</ul>`);
      TWDom.html(q(".lp-vol"), `<h3>成交量前 5</h3><table><tbody>${top.map(t => `<tr><th scope="row">${esc(t.name)}<small>${esc(t.code)}</small></th><td>${num(t.price, t.price < 1000 ? 2 : 0)}</td><td class="${tone(t.pct)}">${sgn(t.pct)}%</td><td>${num(t.vol, 0)} 張</td></tr>`).join("")}</tbody></table>`);
      const dd = String(A.DB.date || "").replace(/\D/g, "").slice(-4), md = dd.length === 4 ? +dd.slice(0, 2) + "/" + +dd.slice(2) : "";
      q(".lp-mk h2").textContent = !md || md === tpe().md ? "今天的市場" : md + " 的市場";
      TWDom.hide(q(".lp-mk"), false);
    }
    const T0 = Date.now();
    async function tick() {
      if (!live) return;
      nowRow();
      const A = window.TWDash && window.TWDash.api;
      if (A) {
        try { market(A); } catch (e) {}
        let c = A.tick("t00"); if (!c) { try { c = await A.J(`${A.worker}/tw/chart?k=t00&r=tick`); } catch (e) {} }
        if (!live) return;
        const it = A.IDX.find(i => i.k === "t00") || {}, ok = c && chart(c), last = ok ? +c.pts[c.pts.length - 1][1] : 0;
        const z = it.z > 0 ? it.z : last, y = it.y > 0 ? it.y : ok ? +c.prev : 0;
        if (z > 0) { price(z, y); if (ok) drawn = true; }
        if (Date.now() - T0 > 12000) {
          if (!(z > 0)) q(".lp-z").textContent = "讀不到";
          if (!ok && !drawn) TWDom.html(q(".lp-fig"), '<p>讀不到今天的走勢，資料來源沒有回應。</p>');
        }
      }
      setTimeout(tick, drawn ? 5000 : 800);
    }
    const rs = () => { const A = window.TWDash && window.TWDash.api, c = A && A.tick("t00"); if (c && drawn) chart(c); };
    addEventListener("resize", rs); tick();
    el.addEventListener("click", e => {
      const b = e.target.closest("[data-go]"); if (!b) return;
      window.twLogin.open(host, r => { live = false; removeEventListener("resize", rs); delete host.dataset.still; TWDom.remove(el); done(r); }, b.dataset.go, () => b.focus());
    });
  }
  window.twLanding = { open };
})();
