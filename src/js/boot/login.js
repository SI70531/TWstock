/* TWstock sign-in: a 4-digit login code, 登入 (a code that exists) and 註冊 (a new code, typed twice) on one card.
   The scene is a night sky with an aurora over mountains and a still lake. The card forms out of the aurora's light,
   each digit makes the aurora flare, a wrong code turns it red, and a right one dissolves the card into the sky,
   floods the aurora with light and opens the site. */
(function () {
  "use strict";
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const calm = () => !!(window.TWSet && window.TWSet.calm && window.TWSet.calm());
  const rectCenter = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const TEXT = {
    login: { h: "歡迎回來", p: "輸入你的 4 位數登入碼，滿 4 碼會自動送出。", sw: "還沒有登入碼？", swb: "註冊" },
    register: { h: "註冊登入碼", p: "自己選一組 4 位數字，輸入兩次。之後在任何裝置輸入這組號碼，就會看到同樣的持股、自選股和模擬交易。避開 1234、0000 這種好猜的。", sw: "已經有登入碼？", swb: "登入" },
  };
  const DONE = { login: "歡迎回來", register: "歡迎加入 TWstock" };
  /* aurora palettes: calm night, a wrong code, and the flood of light on success */
  const PAL = {
    ok: [[45, 224, 190], [57, 245, 154], [150, 110, 255], [70, 190, 255]],
    bad: [[255, 90, 60], [255, 140, 60], [255, 60, 110], [255, 180, 90]],
    win: [[230, 255, 245], [255, 255, 255], [220, 230, 255], [200, 255, 230]],
  };

  function open(host, done, mode, back) {
    const wrap = document.createElement("div");
    wrap.className = "lgwrap"; wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true"); wrap.setAttribute("aria-labelledby", "lgH");
    TWDom.html(wrap, `<canvas class="lgaur" aria-hidden="true"></canvas><canvas class="lgland" aria-hidden="true"></canvas><canvas class="lgfx" aria-hidden="true"></canvas>
      <form class="lgcard" data-mode="login" novalidate autocomplete="off">
        <div class="lgmark" aria-hidden="true">${window.twMark}</div>
        <h2 class="lgh" id="lgH"></h2><p class="lgp"></p>
        <div class="lglab"><span>登入碼</span><button type="button" class="lgeye" aria-pressed="false"><span>顯示</span></button></div>
        <div class="lgcells" data-row="1"></div>
        <div class="lgconfirm"><div class="lglab"><span>再輸入一次</span></div><div class="lgcells" data-row="2"></div></div>
        <button class="lggo" type="submit">註冊並進入</button>
        <p class="lgmsg" role="status"></p>
        <div class="lglinks"><span class="lgswt"></span> <button type="button" class="lglink lgsw"></button>${back ? '<button type="button" class="lglink lgback">回首頁</button>' : ""}</div>
      </form>
      <div class="lgwelcome" aria-hidden="true"></div>`);
    host.appendChild(wrap);
    /* the theme: the aurora's colours come from the accent and the chart colour, the sky and the land take the accent's hue;
       the light theme gets a dusk sky instead of black night */
    const rgbOf = (css, f) => { try { const c = document.createElement("canvas"); c.width = c.height = 1; const x = c.getContext("2d"); x.fillStyle = f; x.fillStyle = css; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; } catch (e) { return null; } };
    const cssv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    const LIGHT_T = document.documentElement.dataset.theme === "light";
    const accR = rgbOf(cssv("--color-accent"), "#e0b040") || [224, 176, 64], coolR = rgbOf(cssv("--color-cool"), "#3b82c4") || [59, 130, 196];
    const lift = (c, k) => c.map(v => Math.round(v + (255 - v) * k));
    PAL.ok = [lift(accR, .15), [57, 235, 170], lift(coolR, .25), lift(accR, .45)];
    const hueOf = c => { const [r, g, b] = c.map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 220; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return Math.round(h * 60 + 360) % 360; };
    const HUE = hueOf(accR);
    const SKY = LIGHT_T ? [`hsl(${HUE} 38% 26%)`, `hsl(${HUE} 42% 44%)`, `hsl(${(HUE + 30) % 360} 55% 72%)`] : [`hsl(${HUE} 45% 5%)`, `hsl(${HUE} 40% 11%)`, `hsl(${HUE} 35% 7%)`];
    const MTN = LIGHT_T ? [[`hsl(${HUE} 18% 62%)`, `hsl(${HUE} 22% 30%)`], [`hsl(${HUE} 16% 48%)`, `hsl(${HUE} 20% 22%)`]] : [[`hsl(${HUE} 12% 40%)`, `hsl(${HUE} 18% 13%)`], [`hsl(${HUE} 12% 27%)`, `hsl(${HUE} 16% 8%)`]];
    const LAKE = LIGHT_T ? [`hsla(${HUE}, 30%, 30%, .3)`, `hsla(${HUE}, 30%, 18%, .85)`] : [`hsla(${HUE}, 40%, 5%, .35)`, `hsla(${HUE}, 40%, 4%, .92)`];
    wrap.style.background = SKY[1];
    const card = wrap.querySelector(".lgcard"), q = s => wrap.querySelector(s);
    const sets = [...wrap.querySelectorAll(".lgcells")], cells = g => [...g.querySelectorAll("input")], val = g => cells(g).map(x => x.value).join("");
    let busy = false, autoT = 0, alive = true;

    /* ---------- the sky: aurora (soft, half resolution), mountains and lake (sharp), particles (on top) ---------- */
    const cA = q(".lgaur"), cL = q(".lgland"), cF = q(".lgfx"), gA = cA.getContext("2d"), gL = cL.getContext("2d"), gF = cF.getContext("2d");
    let W = 0, H = 0, HOR = 0, stars = [];
    const S = { I: .75, It: .75, mix: { ok: 1, bad: 0, win: 0 }, mood: "ok", t0: performance.now() };
    const sprites = {};
    function sprite(rgb) {   /* one soft vertical streak per colour: bright at its foot, fading upward */
      const k = rgb.join(","); if (sprites[k]) return sprites[k];
      const c = document.createElement("canvas"); c.width = 8; c.height = 128; const g = c.getContext("2d"), gr = g.createLinearGradient(0, 128, 0, 0);
      gr.addColorStop(0, `rgba(${k},0)`); gr.addColorStop(.08, `rgba(${k},.95)`); gr.addColorStop(.35, `rgba(${k},.45)`); gr.addColorStop(1, `rgba(${k},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, 8, 128); return (sprites[k] = c);
    }
    function size() {
      W = innerWidth; H = innerHeight; HOR = Math.round(H * .66);
      cA.width = Math.ceil(W / 2); cA.height = Math.ceil(H / 2);
      const d = Math.min(devicePixelRatio || 1, 2); [cL, cF].forEach(c => { c.width = W * d; c.height = H * d; }); gL.setTransform(d, 0, 0, d, 0, 0); gF.setTransform(d, 0, 0, d, 0, 0);
      stars = Array.from({ length: Math.round(W * H / 5200) }, () => ({ x: Math.random() * W, y: Math.random() * HOR * .95, r: Math.random() * 1.2 + .2, p: Math.random() * 6.3 }));
      land();
    }
    function ridge(seed, base, amp) {   /* a jagged mountain line from left to right */
      const pts = []; let s = seed;
      const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      for (let x = 0; x <= W + 40; x += 22 + rnd() * 26) pts.push([x, base - amp * (.25 + rnd() * .75) * (.6 + .4 * Math.sin(x / W * 5 + seed))]);
      return pts;
    }
    let R1 = [], R2 = [];
    function land() {
      R1 = ridge(7, HOR, H * .16); R2 = ridge(91, HOR, H * .09);
    }
    function drawLand(now) {
      const g = gL; g.clearRect(0, 0, W, H);
      const t = (now - S.t0) / 1000;
      stars.forEach(s => { g.globalAlpha = .35 + .45 * Math.abs(Math.sin(t * 1.3 + s.p)); g.fillStyle = "#fff"; g.beginPath(); g.arc(s.x, s.y, s.r, 0, 6.283); g.fill(); });
      g.globalAlpha = 1;
      const fillRidge = (pts, top, bot, mirror) => {
        g.beginPath(); g.moveTo(0, HOR);
        pts.forEach(([x, y]) => g.lineTo(x, mirror ? HOR + (HOR - y) * .55 : y));
        g.lineTo(W, HOR); g.closePath();
        const gr = g.createLinearGradient(0, mirror ? HOR : HOR - H * .16, 0, mirror ? HOR + H * .1 : HOR);
        gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fill();
      };
      /* the lake: dark, see-through, so the aurora's reflection shows in it */
      const lake = g.createLinearGradient(0, HOR, 0, H); lake.addColorStop(0, LAKE[0]); lake.addColorStop(1, LAKE[1]);
      g.fillStyle = lake; g.fillRect(0, HOR, W, H - HOR);
      fillRidge(R1, MTN[0][0], MTN[0][1]); fillRidge(R2, MTN[1][0], MTN[1][1]);
      g.globalAlpha = .45; fillRidge(R1, MTN[0][1], "rgba(0,0,0,0)", true); fillRidge(R2, MTN[1][1], "rgba(0,0,0,0)", true); g.globalAlpha = 1;
      /* ripples on the water */
      g.strokeStyle = "rgba(255,255,255,.06)"; g.lineWidth = 1;
      for (let i = 0; i < 9; i++) { const y = HOR + (H - HOR) * (i / 9) ** 1.6 + 6, o = Math.sin(t * .8 + i) * 30; g.beginPath(); g.moveTo(W * .1 + o, y); g.lineTo(W * .9 + o, y); g.stroke(); }
    }
    function color(i) {   /* the palette in use, blended between moods */
      const m = S.mix, out = [0, 0, 0];
      ["ok", "bad", "win"].forEach(k => { const c = PAL[k][i % 4]; for (let j = 0; j < 3; j++) out[j] += c[j] * m[k]; });
      return out.map(v => Math.round(Math.min(255, v)));
    }
    function drawAurora(now) {
      const g = gA, w = cA.width, h = cA.height, hor = HOR / 2, t = (now - S.t0) / 1000;
      g.globalCompositeOperation = "source-over";
      const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, SKY[0]); sky.addColorStop(.62, SKY[2]); sky.addColorStop(1, SKY[1]);
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "lighter";
      const bands = 3;
      for (let b = 0; b < bands; b++) {
        const spr = sprite(color(b)), base = hor * (.46 + b * .12), amp = h * .06, step = 2;
        for (let x = 0; x < w; x += step) {
          const u = x / w;
          const y = base + Math.sin(u * 6.5 + t * .35 + b * 2) * amp + Math.sin(u * 17 - t * .6 + b) * amp * .35;
          const n = .5 + .5 * Math.sin(u * 23 + t * 1.1 + b * 4) * Math.sin(u * 9 - t * .7 + b);
          const hh = (h * .18 + h * .26 * n) * (.7 + .3 * S.I) * (b === 1 ? 1.15 : 1);
          g.globalAlpha = Math.min(1, (.10 + .22 * n) * S.I);
          g.drawImage(spr, x, y - hh, step + 1, hh);
          /* its reflection in the lake, fainter and squashed */
          const ry = hor + (hor - y) * .55;
          g.globalAlpha = Math.min(1, (.05 + .1 * n) * S.I);
          g.drawImage(spr, x, ry + hh * .5, step + 1, -hh * .5);
        }
      }
      if (S.mix.win > .01) { g.globalCompositeOperation = "source-over"; g.globalAlpha = Math.min(.92, S.mix.win * (S.I - 1) * .5); g.fillStyle = "#f4fffb"; g.fillRect(0, 0, w, h); }
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    }

    /* ---------- particles: sparks, the card forming out of light and dissolving back into it ---------- */
    let P = [];
    function spawn(x, y, n, o) {
      if (calm()) return;
      for (let i = 0; i < n; i++) {
        const a = o.a0 + Math.random() * (o.a1 - o.a0), sp = o.v0 + Math.random() * (o.v1 - o.v0);
        P.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: o.g || 0, drag: o.drag || .96, life: 0, max: o.l0 + Math.random() * (o.l1 - o.l0), s: o.s0 + Math.random() * (o.s1 - o.s0), c: o.c[(Math.random() * o.c.length) | 0] });
      }
    }
    function home(n, rect, dur) {   /* motes of light that fly in from the sky and settle on the card's outline and face */
      if (calm()) return;
      for (let i = 0; i < n; i++) {
        const edge = Math.random() < .55, tx = rect.left + (edge ? (Math.random() < .5 ? 0 : rect.width) : Math.random() * rect.width), ty = rect.top + (edge ? Math.random() * rect.height : (Math.random() < .5 ? 0 : rect.height) * (Math.random() < .6 ? 1 : Math.random()));
        P.push({ home: true, sx: Math.random() * W, sy: Math.random() * HOR * .7, x: 0, y: 0, tx, ty, life: 0, max: dur * (.55 + Math.random() * .45), s: .8 + Math.random() * 1.8, c: `rgb(${color(i).join(",")})` });
      }
    }
    function frame(now) {
      if (!alive) return;
      S.I += (S.It - S.I) * .06;
      ["ok", "bad", "win"].forEach(k => { S.mix[k] += ((S.mood === k ? 1 : 0) - S.mix[k]) * .05; });
      drawAurora(now); drawLand(now);
      const g = gF; g.clearRect(0, 0, W, H); g.globalCompositeOperation = "lighter";
      const dt = 1 / 60;
      P = P.filter(p => {
        p.life += dt; if (p.life >= p.max) return false;
        let k;
        if (p.home) { const e = 1 - Math.pow(1 - p.life / p.max, 3); p.x = p.sx + (p.tx - p.sx) * e; p.y = p.sy + (p.ty - p.sy) * e - Math.sin(e * 3.14) * 40; k = 1 - Math.max(0, (p.life / p.max - .8) / .2); }
        else { const dr = Math.pow(p.drag, 1); p.vx *= dr; p.vy = p.vy * dr + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; k = 1 - p.life / p.max; }
        g.globalAlpha = Math.min(1, k * 1.6); g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, Math.max(.4, p.s * (.5 + k * .5)), 0, 6.283); g.fill();
        return true;
      });
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
      requestAnimationFrame(frame);
    }
    size(); addEventListener("resize", size); requestAnimationFrame(frame);
    const flare = (v, ms) => { S.It = Math.max(S.It, v); clearTimeout(flare.t); flare.t = setTimeout(() => { if (!busy) S.It = .75; }, ms || 700); };
    const spark = el => { const [x, y] = rectCenter(el); spawn(x, y, 12, { a0: 0, a1: 6.283, v0: 30, v1: 160, l0: .3, l1: .7, s0: .8, s1: 2.2, c: [`rgb(${lift(accR, .4)})`, "#ffffff", `rgb(${lift(coolR, .4)})`], drag: .9 }); };

    /* ---------- the four boxes ---------- */
    sets.forEach((grp, gi) => {
      TWDom.html(grp, [1, 2, 3, 4].map(i => `<div class="lgcell"><input type="password" inputmode="numeric" pattern="[0-9]*" maxlength="1" autocomplete="off" aria-label="${gi ? "再輸入一次，" : ""}登入碼第 ${i} 位"></div>`).join(""));
      cells(grp).forEach((x, i) => {
        x.addEventListener("input", () => { const d = x.value.replace(/\D/g, ""); x.value = ""; x.classList.remove("on"); grp.classList.remove("bad"); if (d) fill(grp, i, d, gi); });
        x.addEventListener("keydown", e => {
          const c = cells(grp);
          if (e.key === "Backspace" && !x.value && i > 0) { e.preventDefault(); c[i - 1].value = ""; c[i - 1].classList.remove("on"); c[i - 1].focus(); }
          else if (e.key === "ArrowLeft" && i > 0) c[i - 1].focus(); else if (e.key === "ArrowRight" && i < 3) c[i + 1].focus();
        });
        x.addEventListener("paste", e => { const d = (e.clipboardData || window.clipboardData).getData("text").replace(/\D/g, ""); if (d) { e.preventDefault(); fill(grp, i, d, gi); } });
        x.addEventListener("focus", () => { x.select(); flare(.95, 500); });
      });
    });
    function fill(grp, from, digits, gi) {
      const c = cells(grp); let i = from;
      for (const d of digits) { if (i >= 4) break; c[i].value = d; c[i].classList.add("on"); spark(c[i]); i++; }
      flare(1.1 + .12 * i, 900);
      if (i >= 4 && gi === 0 && card.dataset.mode === "register") cells(sets[1])[0].focus(); else c[Math.min(i, 3)].focus();
      clearTimeout(autoT); autoT = setTimeout(auto, 160);
    }
    function auto() {   /* no Enter needed: as soon as every box is filled, the code is sent */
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
      S.mood = "bad"; S.It = 1.5; card.classList.add("storm");
      const [x, y] = rectCenter(grp); spawn(x, y, 30, { a0: 0, a1: 6.283, v0: 60, v1: 260, l0: .4, l1: .9, s0: 1, s1: 2.8, c: ["#ff6a4d", "#ffb067", "#ff4d7a"], drag: .92 });
      setTimeout(() => { S.mood = "ok"; S.It = .75; card.classList.remove("storm"); }, 1600);
      setTimeout(() => { clear(); try { cells(sets[0])[0].focus(); } catch (e) {} }, 380);
    }
    function setMode(m, animate) {
      const apply = () => {
        card.dataset.mode = m; const t = TEXT[m];
        q(".lgh").textContent = t.h; q(".lgp").textContent = t.p; q(".lgswt").textContent = t.sw; q(".lgsw").textContent = t.swb;
        clear(); sets.forEach(grp => grp.classList.remove("bad")); say("");
        setTimeout(() => { try { cells(sets[0])[0].focus(); } catch (e) {} }, 30);
      };
      if (!animate || calm()) { apply(); return; }
      card.classList.add("flip"); setTimeout(() => { apply(); card.classList.remove("flip"); flare(1.2, 600); }, 260);
    }
    q(".lgsw").addEventListener("click", () => setMode(card.dataset.mode === "login" ? "register" : "login", true));
    card.addEventListener("pointermove", e => { const r = card.getBoundingClientRect(); card.style.setProperty("--mx", (e.clientX - r.left) + "px"); card.style.setProperty("--my", (e.clientY - r.top) + "px"); });

    if (back) q(".lgback").addEventListener("click", () => { if (busy) return; wrap.classList.add("out"); back(); setTimeout(() => { alive = false; removeEventListener("resize", size); TWDom.remove(wrap); }, calm() ? 0 : 500); });

    /* ---------- the card forms out of the aurora's light ---------- */
    setMode(mode || "login", false);
    if (calm()) card.classList.add("in");
    else {
      requestAnimationFrame(() => {
        const r = card.getBoundingClientRect(); home(Math.round(260 + r.width * .4), r, 1.25);
        setTimeout(() => { card.classList.add("in"); flare(1.25, 900); }, 900);
      });
    }

    /* ---------- verifying → the card dissolves into the sky, the aurora floods with light ---------- */
    async function win(m) {
      say(""); const r = card.getBoundingClientRect();
      if (!calm()) {
        for (let i = 0; i < 520; i++) {   /* the card breaks into motes that drift up into the aurora */
          const x = r.left + Math.random() * r.width, y = r.top + Math.random() * r.height, a = -Math.PI / 2 + (Math.random() - .5) * 1.3;
          P.push({ x, y, vx: Math.cos(a) * (40 + Math.random() * 180), vy: Math.sin(a) * (60 + Math.random() * 260), g: -40, drag: .985, life: 0, max: 1.2 + Math.random() * 1.2, s: .8 + Math.random() * 2, c: ["#ffffff", `rgb(${lift(accR, .5)})`, `rgb(${lift(coolR, .5)})`, `rgb(${lift(accR, .2)})`][(Math.random() * 4) | 0] });
        }
      }
      card.classList.add("gone");
      S.mood = "win"; S.It = 3.2;
      const wl = q(".lgwelcome"); wl.textContent = DONE[m] || "歡迎回來"; wl.classList.add("on");
      await sleep(calm() ? 700 : 2300);
    }
    card.addEventListener("submit", async e => {
      e.preventDefault(); if (busy) return;
      const m = card.dataset.mode, a = val(sets[0]); say("");
      if (a.length < 4) return bad(sets[0], "請輸入 4 位數字。");
      if (m === "register" && a !== val(sets[1])) return bad(sets[1], "兩次輸入的號碼不一樣。");
      busy = true; card.classList.add("wait"); say(m === "login" ? "驗證中…" : "註冊中…"); S.It = 1.6;
      try {
        const r = await window.twAcct.login(a, m);
        card.classList.remove("wait"); await win(m);
        wrap.classList.add("out");
        setTimeout(() => { alive = false; removeEventListener("resize", size); TWDom.remove(wrap); done(r); }, calm() ? 0 : 900);
      } catch (err) { busy = false; card.classList.remove("wait"); bad(sets[0], (err && err.message) || "登入失敗，請再試一次。"); }
    });
  }
  window.twLogin = { open };
})();
