  /* ================= 走勢疊圖 ================= */
  const COL = [2, 1, 5, 4, 6, 8].map(n => `var(--series-${n})`);
  const CM = { sel: null, span: 60 };
  function cmBuild(dl) {
    const card = document.createElement("div"); card.className = "dcard cm"; card.dataset.sub = "cm"; TWDom.hide(card, true);
    TWDom.html(card, `<div class="aihead"><div><h3>走勢疊圖</h3></div><span class="sub cmn">起點＝0%</span></div>
      <div class="chips cmspan">${[[20, "20 日"], [60, "60 日"], [120, "120 日"]].map(([n, t]) => `<button type="button" class="chip" data-span="${n}">${t}</button>`).join("")}</div>
      <div class="chips cmpick"></div><div class="cmadd"><input class="in cmq" type="text" list="twstocks" autocomplete="off" placeholder="輸入代號或名稱，加入疊圖" aria-label="加入疊圖"></div><div class="cmout"><p class="sub">載入中…</p></div>`);
    dl.appendChild(card);
    $(".cmq", card).addEventListener("change", e => {
      const inp = e.target, v = inp.value.trim(); if (!v) return;
      const by = A.DB.by, tok = v.split(/\s+/)[0].toUpperCase(), hit = by.get(tok) || A.DB.list.find(x => x.name === v || x.code === tok) || A.DB.list.find(x => x.code.toUpperCase().startsWith(tok) || x.name.includes(v)) || (/^\d{4,6}[A-Z]?$/.test(tok) ? { code: tok } : null);
      if (!hit) { inp.classList.add("bad"); TWDom.animate(inp, [{ transform: "translateX(0)" }, { transform: "translateX(-5px)" }, { transform: "translateX(5px)" }, { transform: "none" }], { duration: 260 }); setTimeout(() => inp.classList.remove("bad"), 600); return; }
      inp.value = ""; inp.dispatchEvent(new Event("input", { bubbles: true }));
      if (!CM.sel) CM.sel = [];
      if (CM.sel.includes(hit.code)) return;
      if (CM.sel.length >= 5) CM.sel.shift();
      CM.sel.push(hit.code); A.store.set("twmore-cmsel", CM.sel); cmPaint(true);
    });
    $(".cmq", card).addEventListener("keydown", e => { if (e.key === "Enter" && !e.defaultPrevented) { e.preventDefault(); e.target.dispatchEvent(new Event("change", { bubbles: true })); } });
    card.addEventListener("click", e => {
      const sp = e.target.closest("[data-span]"); if (sp) { CM.span = +sp.dataset.span; A.store.set("twmore-cmspan", CM.span); cmPaint(true); return; }
      const c = e.target.closest("[data-pick]"); if (!c) return;
      const k = c.dataset.pick, i = CM.sel.indexOf(k);
      if (i >= 0) CM.sel.splice(i, 1); else if (CM.sel.length < 5) CM.sel.push(k);
      A.store.set("twmore-cmsel", CM.sel); cmPaint(true);
    });
  }
  async function cmPaint(anim) {
    const card = $("#dpList .cm"); if (!card || TWDom.hidden(card) && !anim) return;
    const W = A.watch().slice(0, 12);
    if (!CM.sel || (!CM.sel.length && A.store.get("twmore-cmsel", null) == null)) CM.sel = (A.store.get("twmore-cmsel", null) || W.slice(0, 4)).filter(c => A.DB.by.get(c));
    CM.span = A.store.get("twmore-cmspan", CM.span);
    $$("[data-span]", card).forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.span === CM.span)));
    TWDom.html($(".cmpick", card), CM.sel.map((c, i) => `<button type="button" class="chip" data-pick="${A.esc(c)}" aria-pressed="true" style="--cmc:${COL[i % COL.length]}" aria-label="移除 ${A.esc((A.DB.by.get(c) || {}).name || c)}">${A.esc((A.DB.by.get(c) || {}).name || c)} <span aria-hidden="true">×</span></button>`).join(""));
    const out = $(".cmout", card);
    if (!CM.sel.length) { TWDom.html(out, `<p class="sub">輸入代號或名稱，加入 2–5 檔。</p>`); return; }
    const sets = await Promise.all(CM.sel.map(async c => { try { const got = await A.loadHist(c), h = A.HIST.get(c); const cs = (Array.isArray(got) ? got : h && h.cs ? h.cs : []).slice(-CM.span); return { c, cs }; } catch (e) { return { c, cs: [] }; } }));
    const ok2 = sets.filter(s => s.cs.length > 5); if (!ok2.length) { TWDom.html(out, `<p class="sub">沒有資料。</p>`); return; }
    const n = Math.max(...ok2.map(s => s.cs.length)), series = ok2.map((s, i) => ({ ...s, i, v: s.cs.map(r => (r[4] / s.cs[0][4] - 1) * 100) }));
    const all = series.flatMap(s => s.v), lo = Math.min(0, ...all), hi = Math.max(0, ...all), sp = hi - lo || 1, Wd = 320, H = 170, X = k => 8 + k / (n - 1) * (Wd - 70), Y = v => 10 + (hi - v) / sp * (H - 24);
    const grid = [lo, 0, hi].map(v => `<line x1="8" x2="${Wd - 62}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="cmg${v === 0 ? " z" : ""}"/><text x="${Wd - 58}" y="${(Y(v) + 3).toFixed(1)}">${v.toFixed(0)}%</text>`).join("");
    const lines = series.map(s => `<polyline class="cml" style="stroke:${COL[CM.sel.indexOf(s.c) % COL.length]}" points="${s.v.map((v, k) => `${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join(" ")}"/>`).join("");
    TWDom.html(out, `<svg class="cmsvg" viewBox="0 0 ${Wd} ${H}" preserveAspectRatio="none" role="img" aria-label="走勢疊圖">${grid}${lines}</svg>
      <div class="cmleg">${series.sort((a, b) => b.v[b.v.length - 1] - a.v[a.v.length - 1]).map(s => { const v = s.v[s.v.length - 1]; return `<span><i style="background:${COL[CM.sel.indexOf(s.c) % COL.length]}"></i>${A.esc((A.DB.by.get(s.c) || {}).name || s.c)} <b class="${A.tone(v)}">${v > 0 ? "+" : ""}${v.toFixed(1)}%</b></span>`; }).join("")}</div>`);
    if (!RM) $$(".cml", out).forEach((p, i) => { const L = p.getTotalLength ? p.getTotalLength() : 600; p.style.strokeDasharray = L; TWDom.animate(p, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 900, delay: i * 120, easing: "ease-out", fill: "backwards" }).onfinish = () => { p.style.strokeDasharray = ""; }; });
  }

