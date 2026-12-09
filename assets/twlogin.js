/* TWstock sign-in: a 4-digit login code. Two modes on one card, 登入 (a code that exists) and 註冊 (a new code, typed twice).
   The animation is the one the old PIN sign-in had: the four digits orbit the card centre faster and faster, spiral in and burst,
   a progress ring runs while the Worker answers, then a check mark with confetti. */
(function () {
  "use strict";
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const calm = () => !!(window.TWSet && window.TWSet.calm && window.TWSet.calm());
  const rectCenter = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const TEXT = {
    login: { prompt: "twstock --login", h: "輸入登入碼", p: "輸入你的 4 位數登入碼。滿 4 碼會自動送出。", sw: "還沒有登入碼？", swb: "註冊" },
    register: { prompt: "twstock --new", h: "註冊登入碼", p: "自己選一組 4 位數字，輸入兩次。之後在任何裝置輸入這組號碼，就會看到同樣的持股、自選股和模擬交易。避開 1234、0000 這種好猜的。", sw: "已經有登入碼？", swb: "登入" },
  };
  const LABELS = {
    login: { verify: ["驗證中…", "正在確認你的登入碼"], done: ["登入成功", "歡迎回來"] },
    register: { verify: ["註冊中…", "正在建立你的帳號"], done: ["註冊成功", "已為你登入"] },
  };

  function open(host, done) {
    const wrap = document.createElement("div");
    wrap.className = "lgwrap"; wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true"); wrap.setAttribute("aria-labelledby", "lgH");
    wrap.innerHTML = `<form class="lgcard" data-mode="login" novalidate autocomplete="off">
      <div class="lgmain">
        <div class="lgprompt"></div><h2 class="lgh" id="lgH"></h2><p class="lgp"></p>
        <div class="lglab"><span>登入碼</span><button type="button" class="lgeye" aria-pressed="false"><span>顯示</span></button></div>
        <div class="lgcells" data-row="1"></div>
        <div class="lgconfirm"><div class="lglab"><span>再輸入一次</span></div><div class="lgcells" data-row="2"></div></div>
        <button class="lggo" type="submit">註冊並進入</button>
        <p class="lgmsg" role="status"></p>
        <div class="lglinks"><span><span class="lgswt"></span> <button type="button" class="lglink lgsw"></button></span></div>
      </div>
      <div class="lgover" role="status" aria-live="polite">
        <div class="lgverify"><div class="lgorbit" aria-hidden="true"></div>
          <div class="lgring"><svg viewBox="0 0 104 104" aria-hidden="true"><circle class="trk" cx="52" cy="52" r="42"/><circle class="arc" cx="52" cy="52" r="42"/></svg><div class="pct">0</div></div>
          <h3 class="vT"></h3><p class="vS"></p></div>
        <div class="lgdone"><div class="lgcheck"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 25 l9 9 l16 -19"/></svg></div><h3 class="dT"></h3><p class="dS"></p><span class="lgbadge">已驗證</span></div>
      </div>
    </form>`;
    host.appendChild(wrap);
    const card = wrap.querySelector(".lgcard"), over = wrap.querySelector(".lgover"), q = s => wrap.querySelector(s);
    const sets = [...wrap.querySelectorAll(".lgcells")], cells = g => [...g.querySelectorAll("input")], val = g => cells(g).map(x => x.value).join("");
    let busy = false, autoT = 0;

    /* ---------- particles: one canvas over the whole page, so confetti can leave the card ---------- */
    const fx = document.createElement("canvas"); fx.className = "lgfx"; document.body.appendChild(fx);
    const g = fx.getContext("2d"); let P = [], raf = 0, last = 0;
    const size = () => { const d = Math.min(devicePixelRatio || 1, 2); fx.width = innerWidth * d; fx.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0); };
    size(); addEventListener("resize", size);
    const css = getComputedStyle(document.documentElement), tok = (n, f) => (css.getPropertyValue(n) || "").trim() || f;
    const ACC = tok("--color-accent", "#e0b040"), INK = tok("--color-ink", "#222"), LIGHT = "#ffffff", BAD = tok("--color-up", "#e5484d");
    const COL = [ACC, LIGHT, tok("--color-cool", "#3b82c4"), ACC];
    const FULL = { a0: 0, a1: 6.283 };
    function spawn(x, y, n, o) {
      if (calm()) return;
      for (let i = 0; i < n; i++) {
        const a = o.a0 + Math.random() * (o.a1 - o.a0), sp = o.v0 + Math.random() * (o.v1 - o.v0);
        P.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: o.g || 0, drag: o.drag || .96, life: 0, max: o.l0 + Math.random() * (o.l1 - o.l0), s: o.s0 + Math.random() * (o.s1 - o.s0), c: o.c[(Math.random() * o.c.length) | 0], rect: !!o.rect && Math.random() < .65, r: Math.random() * 6.3, vr: (Math.random() - .5) * 14 });
      }
      if (!raf) raf = requestAnimationFrame(frame);
    }
    function frame(now) {
      const dt = Math.min((now - (last || now)) / 1000, .05); last = now;
      g.clearRect(0, 0, innerWidth, innerHeight);
      P = P.filter(p => {
        p.life += dt; if (p.life >= p.max) return false;
        const dr = Math.pow(p.drag, dt * 60); p.vx *= dr; p.vy = p.vy * dr + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        const k = 1 - p.life / p.max; g.globalAlpha = Math.min(1, k * 1.8); g.fillStyle = p.c;
        g.save(); g.translate(p.x, p.y); g.rotate(p.r);
        if (p.rect) g.fillRect(-p.s, -p.s * .5, p.s * 2, p.s); else { g.beginPath(); g.arc(0, 0, Math.max(.4, p.s * (.4 + k * .6)), 0, 6.283); g.fill(); }
        g.restore(); return true;
      });
      g.globalAlpha = 1;
      if (P.length) raf = requestAnimationFrame(frame); else { raf = 0; last = 0; g.clearRect(0, 0, innerWidth, innerHeight); }
    }
    const fxAt = (cls, x, y) => { if (calm()) return; const r = card.getBoundingClientRect(), d = document.createElement("div"); d.className = cls; d.style.left = (x - r.left) + "px"; d.style.top = (y - r.top) + "px"; d.style.setProperty("--fx", (x - r.left) + "px"); d.style.setProperty("--fy", (y - r.top) + "px"); over.append(d); d.addEventListener("animationend", () => d.remove()); };
    const pulse = () => { if (!calm()) card.animate([{ transform: "scale(1)" }, { transform: "scale(1.04)", offset: .35 }, { transform: "scale(1)" }], { duration: 300, easing: "ease-out" }); };

    /* ---------- the four boxes ---------- */
    sets.forEach((grp, gi) => {
      grp.innerHTML = [1, 2, 3, 4].map(i => `<div class="lgcell"><input type="password" inputmode="numeric" pattern="[0-9]*" maxlength="1" autocomplete="off" aria-label="${gi ? "再輸入一次，" : ""}登入碼第 ${i} 位"></div>`).join("");
      cells(grp).forEach((x, i) => {
        x.addEventListener("input", () => { const d = x.value.replace(/\D/g, ""); x.value = ""; x.classList.remove("on"); grp.classList.remove("bad"); if (d) fill(grp, i, d, gi); });
        x.addEventListener("keydown", e => {
          const c = cells(grp);
          if (e.key === "Backspace" && !x.value && i > 0) { e.preventDefault(); c[i - 1].value = ""; c[i - 1].classList.remove("on"); c[i - 1].focus(); }
          else if (e.key === "ArrowLeft" && i > 0) c[i - 1].focus(); else if (e.key === "ArrowRight" && i < 3) c[i + 1].focus();
        });
        x.addEventListener("paste", e => { const d = (e.clipboardData || window.clipboardData).getData("text").replace(/\D/g, ""); if (d) { e.preventDefault(); fill(grp, i, d, gi); } });
        x.addEventListener("focus", () => x.select());
      });
    });
    function fill(grp, from, digits, gi) {
      const c = cells(grp); let i = from;
      for (const d of digits) { if (i >= 4) break; c[i].value = d; c[i].classList.add("on"); const [bx, by] = rectCenter(c[i]); spawn(bx, by, 10, Object.assign({ v0: 30, v1: 150, l0: .3, l1: .6, s0: 1, s1: 2.4, c: [ACC, LIGHT], drag: .9 }, FULL)); i++; }
      if (i >= 4 && gi === 0 && card.dataset.mode === "register") cells(sets[1])[0].focus(); else c[Math.min(i, 3)].focus();
      clearTimeout(autoT); autoT = setTimeout(auto, 140);
    }
    /* no Enter needed: as soon as every box is filled, the code is sent */
    function auto() {
      if (busy || val(sets[0]).length < 4) return;
      if (card.dataset.mode === "register" && val(sets[1]).length < 4) return;
      card.requestSubmit();
    }
    const clear = () => sets.forEach(grp => cells(grp).forEach(x => { x.value = ""; x.classList.remove("on"); }));
    q(".lgeye").addEventListener("click", e => { const b = e.currentTarget, on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); b.firstChild.textContent = on ? "隱藏" : "顯示"; wrap.querySelectorAll(".lgcell input").forEach(x => { x.type = on ? "text" : "password"; }); });

    /* ---------- messages and modes ---------- */
    const say = (t, err) => { const m = q(".lgmsg"); m.className = "lgmsg" + (err ? " err" : ""); m.textContent = t || ""; };
    function bad(grp, t) {
      grp.classList.remove("bad"); void grp.offsetWidth; grp.classList.add("bad"); say(t, true);
      const [bx, by] = rectCenter(grp); spawn(bx, by, 26, Object.assign({ v0: 60, v1: 260, l0: .4, l1: .8, s0: 1.2, s1: 3, c: [BAD, "#ff8c82"], drag: .92 }, FULL));
      setTimeout(() => { clear(); try { cells(sets[0])[0].focus(); } catch (e) {} }, 380);
    }
    function setMode(m, animate) {
      const apply = () => {
        delete over.dataset.stage; delete card.dataset.glow; card.dataset.mode = m;
        const t = TEXT[m]; q(".lgprompt").textContent = t.prompt; q(".lgh").textContent = t.h; q(".lgp").textContent = t.p; q(".lgswt").textContent = t.sw; q(".lgsw").textContent = t.swb;
        clear(); sets.forEach(grp => grp.classList.remove("bad")); say("");
        setTimeout(() => { try { cells(sets[0])[0].focus(); } catch (e) {} }, 30);
      };
      if (!animate || calm()) { apply(); return; }
      card.classList.add("flip"); setTimeout(() => { apply(); card.classList.remove("flip"); }, 260);
    }
    q(".lgsw").addEventListener("click", () => setMode(card.dataset.mode === "login" ? "register" : "login", true));
    card.addEventListener("pointermove", e => { const r = card.getBoundingClientRect(); card.style.setProperty("--mx", (e.clientX - r.left) + "px"); card.style.setProperty("--my", (e.clientY - r.top) + "px"); });

    /* ---------- verifying → signed in ---------- */
    function startOrbit(glyphs) {
      const box = q(".lgorbit"); box.innerHTML = "";
      const tiles = [...glyphs].map(d => { const t = document.createElement("div"); t.className = "tile"; t.textContent = d; box.append(t); return t; });
      const [cx, cy] = rectCenter(box), t0 = performance.now(); let on = true, collapseAt = 0, finished = null;
      (function step(now) {
        if (!on) return;
        const t = (now - t0) / 1000, k = Math.min(t / .55, 1), ease = 1 - Math.pow(1 - k, 3);
        let R = 56 + 120 * (1 - ease), sc = 1 + .1 * Math.sin(t * 9), ang = 3 * t + 4.2 * t * t;   /* faster and faster */
        if (collapseAt) { const c = Math.min((now - collapseAt) / 380, 1); R *= 1 - c * c; sc = 1 - .75 * c; ang += 10 * c; if (c >= 1) { on = false; box.innerHTML = ""; if (finished) finished(); return; } }
        tiles.forEach((el, i) => {
          const a = i * Math.PI / 2 + ang, x = Math.cos(a) * R * 1.18, y = Math.sin(a) * R * .8;
          el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(16 * Math.sin(t * 3 + i * 1.7)).toFixed(1)}deg) scale(${sc.toFixed(2)})`;
          spawn(cx + x, cy + y, 1, Object.assign({ v0: 8, v1: 45, l0: .3, l1: .65, s0: 1, s1: 2.6, c: [ACC, LIGHT], drag: .93 }, FULL));
        });
        requestAnimationFrame(step);
      })(t0);
      return { cx, cy, stop() { on = false; }, collapse() { return new Promise(r => { finished = r; collapseAt = performance.now(); }); } };
    }
    async function run(labels, req, glyphs) {
      const arc = q(".arc"), pct = q(".pct"), ring = q(".lgring");
      q(".vT").textContent = labels.verify[0]; q(".vS").textContent = labels.verify[1]; q(".dT").textContent = labels.done[0]; q(".dS").textContent = labels.done[1];
      const setPct = p => { pct.textContent = Math.round(p); arc.style.strokeDashoffset = 264 * (1 - p / 100); };
      req.catch(() => {});
      let running = false, orb = null;
      try {
        if (!calm()) {
          over.dataset.stage = "orbit"; orb = startOrbit(glyphs);
          await sleep(1200); await orb.collapse();
          spawn(orb.cx, orb.cy, 80, Object.assign({ v0: 120, v1: 440, l0: .5, l1: 1.1, s0: 1.2, s1: 3.2, c: COL, drag: .93 }, FULL));
          fxAt("lgshock", orb.cx, orb.cy); fxAt("lgflash", orb.cx, orb.cy); pulse();
        }
        over.dataset.stage = "verify";
        let p = 0, target = 88, k = .05; running = true; setPct(0);
        (function tick() {
          if (!running) return; p += (target - p) * k; setPct(p);
          if (p > 1 && p < 99.5) { const r = ring.getBoundingClientRect(), a = p / 100 * 6.283 - 1.5708, rad = 42 * r.width / 104; spawn(r.left + r.width / 2 + Math.cos(a) * rad, r.top + r.height / 2 + Math.sin(a) * rad, 2, { a0: a - .7, a1: a + .7, v0: 40, v1: 150, l0: .3, l1: .6, s0: .8, s1: 2.2, c: [ACC, LIGHT], drag: .92 }); }
          requestAnimationFrame(tick);
        })();
        const res = await req;
        target = 100; k = .22; const t1 = performance.now();
        while (p < 99.4 && performance.now() - t1 < 1000) await new Promise(requestAnimationFrame);
        running = false; setPct(100);
        over.dataset.stage = "done"; card.dataset.glow = "1";
        await new Promise(requestAnimationFrame);
        const [kx, ky] = rectCenter(q(".lgcheck"));
        spawn(kx, ky, 140, { a0: 0, a1: 6.283, v0: 160, v1: 660, g: 540, drag: .975, l0: 1.1, l1: 2.3, s0: 2.5, s1: 5.5, c: COL, rect: true });
        spawn(kx, ky, 40, Object.assign({ v0: 80, v1: 380, l0: .5, l1: 1, s0: 1, s1: 2.5, c: [LIGHT, ACC], drag: .93 }, FULL));
        fxAt("lgshock", kx, ky); setTimeout(() => fxAt("lgshock", kx, ky), 170); fxAt("lgflash", kx, ky); pulse();
        await sleep(calm() ? 500 : 1600);
        return res;
      } catch (err) { running = false; if (orb) orb.stop(); delete over.dataset.stage; throw err; }
    }

    /* ---------- submit ---------- */
    card.addEventListener("submit", async e => {
      e.preventDefault(); if (busy) return;
      const m = card.dataset.mode, a = val(sets[0]); say("");
      if (a.length < 4) return bad(sets[0], "請輸入 4 位數字。");
      if (m === "register" && a !== val(sets[1])) return bad(sets[1], "兩次輸入的號碼不一樣。");
      busy = true;
      try {
        const r = await run(LABELS[m], window.twAcct.login(a, m), a);
        wrap.classList.add("out");
        setTimeout(() => { removeEventListener("resize", size); fx.remove(); wrap.remove(); done(r); }, calm() ? 0 : 520);
      } catch (err) { busy = false; setMode(m, false); bad(sets[0], (err && err.message) || "登入失敗，請再試一次。"); }
    });
    setMode("login", false);
    card.animate([{ opacity: 0, transform: "translateY(16px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 500, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });
  }
  window.twLogin = { open };
})();
