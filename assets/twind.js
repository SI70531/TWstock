/* TWstock indicators, candle patterns and the screener's formula language (no page code here: twmain.js draws, twextra.js screens).
   Bars are [time, open, high, low, close, volume], oldest first. Every series is an array as long as the bars, null where it has no value yet.
   The indicators follow TradingView's built-ins and their default settings; KD, 乖離率, 心理線 and VR are the Taiwan ones. */
(function () {
  "use strict";
  const ok = v => v != null && Number.isFinite(v);
  const fill = (n, v = null) => new Array(n).fill(v);

  /* ---------------- building blocks ---------------- */
  function sma(a, n) {
    const out = fill(a.length); let s = 0, k = 0;
    for (let i = 0; i < a.length; i++) {
      if (ok(a[i])) { s += a[i]; k++; }
      if (i >= n && ok(a[i - n])) { s -= a[i - n]; k--; }
      if (i >= n - 1 && k === n) out[i] = s / n;
    }
    return out;
  }
  function ema(a, n) {
    const out = fill(a.length), al = 2 / (n + 1); let prev = null, seed = [], i0 = -1;
    for (let i = 0; i < a.length; i++) {
      if (!ok(a[i])) continue;
      if (prev == null) { seed.push(a[i]); if (seed.length === n) { prev = seed.reduce((x, y) => x + y, 0) / n; out[i] = prev; i0 = i; } continue; }
      prev = a[i] * al + prev * (1 - al); out[i] = prev;
    }
    return out;
  }
  function rma(a, n) {   /* Wilder's smoothing (RSI, ATR, ADX) */
    const out = fill(a.length); let prev = null, seed = [];
    for (let i = 0; i < a.length; i++) {
      if (!ok(a[i])) continue;
      if (prev == null) { seed.push(a[i]); if (seed.length === n) { prev = seed.reduce((x, y) => x + y, 0) / n; out[i] = prev; } continue; }
      prev = (prev * (n - 1) + a[i]) / n; out[i] = prev;
    }
    return out;
  }
  function wma(a, n) {
    const out = fill(a.length), den = n * (n + 1) / 2;
    for (let i = n - 1; i < a.length; i++) { let s = 0, good = true; for (let j = 0; j < n; j++) { const v = a[i - j]; if (!ok(v)) { good = false; break; } s += v * (n - j); } if (good) out[i] = s / den; }
    return out;
  }
  const win = (a, i, n) => { if (i < n - 1) return null; const w = a.slice(i - n + 1, i + 1); return w.every(ok) ? w : null; };
  const highest = (a, n) => a.map((_, i) => { const w = win(a, i, n); return w ? Math.max(...w) : null; });
  const lowest = (a, n) => a.map((_, i) => { const w = win(a, i, n); return w ? Math.min(...w) : null; });
  const stdev = (a, n) => a.map((_, i) => { const w = win(a, i, n); if (!w) return null; const m = w.reduce((x, y) => x + y, 0) / n; return Math.sqrt(w.reduce((x, y) => x + (y - m) ** 2, 0) / n); });
  const op2 = (a, b, f) => a.map((x, i) => { const y = Array.isArray(b) ? b[i] : b; return ok(x) && ok(y) ? f(x, y) : null; });
  const change = (a, n = 1) => a.map((v, i) => (i >= n && ok(v) && ok(a[i - n]) ? v - a[i - n] : null));
  function trueRange(B) { return B.c.map((_, i) => (i === 0 ? B.h[0] - B.l[0] : Math.max(B.h[i] - B.l[i], Math.abs(B.h[i] - B.c[i - 1]), Math.abs(B.l[i] - B.c[i - 1])))); }
  function rsi(a, n) {
    const up = a.map((v, i) => (i && ok(v) && ok(a[i - 1]) ? Math.max(v - a[i - 1], 0) : i ? null : null)), dn = a.map((v, i) => (i && ok(v) && ok(a[i - 1]) ? Math.max(a[i - 1] - v, 0) : null));
    const u = rma(up, n), d = rma(dn, n);
    return u.map((x, i) => (ok(x) && ok(d[i]) ? (d[i] === 0 ? 100 : x === 0 ? 0 : 100 - 100 / (1 + x / d[i])) : null));
  }
  function stochK(B, n) { const hh = highest(B.h, n), ll = lowest(B.l, n); return B.c.map((c, i) => (ok(hh[i]) && ok(ll[i]) ? (hh[i] === ll[i] ? 50 : (c - ll[i]) / (hh[i] - ll[i]) * 100) : null)); }
  function kdTW(B, n = 9) {   /* 台灣 KD: K = 2/3 K + 1/3 RSV, D = 2/3 D + 1/3 K, starting from 50 */
    const rsv = stochK(B, n), K = fill(B.c.length), D = fill(B.c.length); let k = 50, d = 50;
    rsv.forEach((r, i) => { if (!ok(r)) return; k = k * 2 / 3 + r / 3; d = d * 2 / 3 + k / 3; K[i] = k; D[i] = d; });
    return { K, D };
  }
  function macd(a, f = 12, s = 26, g = 9) { const dif = op2(ema(a, f), ema(a, s), (x, y) => x - y), sig = ema(dif, g); return { dif, sig, hist: op2(dif, sig, (x, y) => x - y) }; }
  function atr(B, n) { return rma(trueRange(B), n); }
  function dmi(B, n = 14, sm = 14) {
    const L = B.c.length, pdm = fill(L), mdm = fill(L);
    for (let i = 1; i < L; i++) { const u = B.h[i] - B.h[i - 1], d = B.l[i - 1] - B.l[i]; pdm[i] = u > d && u > 0 ? u : 0; mdm[i] = d > u && d > 0 ? d : 0; }
    const tr = rma(trueRange(B), n), p = rma(pdm, n), m = rma(mdm, n);
    const pdi = op2(p, tr, (x, y) => (y ? 100 * x / y : 0)), mdi = op2(m, tr, (x, y) => (y ? 100 * x / y : 0));
    const dx = pdi.map((x, i) => (ok(x) && ok(mdi[i]) ? (x + mdi[i] ? 100 * Math.abs(x - mdi[i]) / (x + mdi[i]) : 0) : null));
    return { pdi, mdi, adx: rma(dx, sm) };
  }
  function typical(B) { return B.c.map((c, i) => (B.h[i] + B.l[i] + c) / 3); }
  function linreg(a, n) {
    return a.map((_, i) => { const w = win(a, i, n); if (!w) return null; let sx = 0, sy = 0, sxy = 0, sxx = 0; w.forEach((y, x) => { sx += x; sy += y; sxy += x * y; sxx += x * x; }); const sl = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1), ic = (sy - sl * sx) / n; return ic + sl * (n - 1); });
  }
  function psar(B, start = 0.02, inc = 0.02, max = 0.2) {
    const L = B.c.length, out = fill(L), up = fill(L, false); if (L < 2) return { v: out, up };
    let long = B.c[1] >= B.c[0], af = start, ep = long ? B.h[0] : B.l[0], sar = long ? B.l[0] : B.h[0];
    for (let i = 1; i < L; i++) {
      sar = sar + af * (ep - sar);
      if (long) { sar = Math.min(sar, B.l[i - 1], i > 1 ? B.l[i - 2] : B.l[i - 1]); if (B.l[i] < sar) { long = false; sar = ep; ep = B.l[i]; af = start; } else if (B.h[i] > ep) { ep = B.h[i]; af = Math.min(max, af + inc); } }
      else { sar = Math.max(sar, B.h[i - 1], i > 1 ? B.h[i - 2] : B.h[i - 1]); if (B.h[i] > sar) { long = true; sar = ep; ep = B.h[i]; af = start; } else if (B.l[i] < ep) { ep = B.l[i]; af = Math.min(max, af + inc); } }
      out[i] = sar; up[i] = long;
    }
    return { v: out, up };
  }
  function supertrend(B, n = 10, f = 3) {
    const L = B.c.length, a = atr(B, n), line = fill(L), up = fill(L, false); let fu = null, fl = null, dirUp = true;
    for (let i = 0; i < L; i++) {
      if (!ok(a[i])) continue;
      const mid = (B.h[i] + B.l[i]) / 2, bu = mid + f * a[i], bl = mid - f * a[i];
      fu = fu == null || bu < fu || B.c[i - 1] > fu ? bu : fu;
      fl = fl == null || bl > fl || B.c[i - 1] < fl ? bl : fl;
      if (dirUp && B.c[i] < fl) dirUp = false; else if (!dirUp && B.c[i] > fu) dirUp = true;
      line[i] = dirUp ? fl : fu; up[i] = dirUp;
    }
    return { v: line, up };
  }
  const shift = (a, k) => { const out = fill(a.length + Math.max(0, k)); a.forEach((v, i) => { const j = i + k; if (j >= 0 && j < out.length) out[j] = v; }); return out; };

  /* ---------------- the indicator list ----------------
     kind "over" draws on the price pane, "pane" gets a pane of its own. Each calc returns
       lines: [{ v, c: colour 1-8, n: name, dash }]  hist: { v }  dots: { v, up }  fill: [{ a, b }] (two series to shade between)
       guides: [levels]  lo/hi: a fixed range (0-100 oscillators)  ext: bars the drawing reaches past the last one (Ichimoku) */
  const P = (k, label, def, min, max, step) => ({ k, label, def, min: min == null ? 1 : min, max: max == null ? 400 : max, step: step || 1 });
  const LIST = [
    { k: "sma", n: "移動平均線 SMA", en: "Moving Average", g: "趨勢", kind: "over", ps: [P("len", "週期", 20)], calc: (B, p) => ({ lines: [{ v: sma(B.c, p.len), c: 1, n: "SMA" + p.len }] }) },
    { k: "ema", n: "指數移動平均 EMA", en: "EMA", g: "趨勢", kind: "over", ps: [P("len", "週期", 20)], calc: (B, p) => ({ lines: [{ v: ema(B.c, p.len), c: 2, n: "EMA" + p.len }] }) },
    { k: "wma", n: "加權移動平均 WMA", en: "WMA", g: "趨勢", kind: "over", ps: [P("len", "週期", 20)], calc: (B, p) => ({ lines: [{ v: wma(B.c, p.len), c: 3, n: "WMA" + p.len }] }) },
    { k: "hma", n: "赫爾移動平均 HMA", en: "Hull MA", g: "趨勢", kind: "over", ps: [P("len", "週期", 9)], calc: (B, p) => { const h = Math.max(1, Math.round(p.len / 2)), raw = op2(wma(B.c, h), wma(B.c, p.len), (x, y) => 2 * x - y); return { lines: [{ v: wma(raw, Math.max(1, Math.round(Math.sqrt(p.len)))), c: 4, n: "HMA" + p.len }] }; } },
    { k: "vwma", n: "量加權移動平均 VWMA", en: "VWMA", g: "趨勢", kind: "over", ps: [P("len", "週期", 20)], calc: (B, p) => { const pv = sma(B.c.map((c, i) => c * B.v[i]), p.len), v = sma(B.v, p.len); return { lines: [{ v: op2(pv, v, (x, y) => (y ? x / y : null)), c: 5, n: "VWMA" + p.len }] }; } },
    { k: "vwap", n: "成交量加權平均價 VWAP", en: "VWAP", g: "趨勢", kind: "over", ps: [], calc: B => {
      const tp = typical(B), out = fill(B.c.length); let pv = 0, vv = 0, day = "";
      B.t.forEach((t, i) => { const d = String(t).slice(0, 8); if (String(t).length > 8 && d !== day) { pv = 0; vv = 0; day = d; } pv += tp[i] * B.v[i]; vv += B.v[i]; out[i] = vv ? pv / vv : null; });
      return { lines: [{ v: out, c: 6, n: "VWAP" }] }; } },
    { k: "kc", n: "肯特納通道 Keltner", en: "Keltner Channels", g: "波動", kind: "over", ps: [P("len", "週期", 20), P("mult", "倍數", 2, 0.5, 10, 0.5), P("atr", "ATR 週期", 10)], calc: (B, p) => { const m = ema(B.c, p.len), a = atr(B, p.atr), u = op2(m, a, (x, y) => x + p.mult * y), l = op2(m, a, (x, y) => x - p.mult * y); return { lines: [{ v: u, c: 7, n: "KC上" }, { v: m, c: 7, n: "KC中", dash: 1 }, { v: l, c: 7, n: "KC下" }], fill: [{ a: u, b: l, c: 7 }] }; } },
    { k: "dc", n: "唐奇安通道 Donchian", en: "Donchian Channels", g: "波動", kind: "over", ps: [P("len", "週期", 20)], calc: (B, p) => { const u = highest(B.h, p.len), l = lowest(B.l, p.len); return { lines: [{ v: u, c: 2, n: "DC上" }, { v: op2(u, l, (x, y) => (x + y) / 2), c: 2, n: "DC中", dash: 1 }, { v: l, c: 2, n: "DC下" }], fill: [{ a: u, b: l, c: 2 }] }; } },
    { k: "env", n: "包絡線 Envelope", en: "Envelope", g: "波動", kind: "over", ps: [P("len", "週期", 20), P("pct", "寬度 %", 2.5, 0.1, 30, 0.1)], calc: (B, p) => { const m = sma(B.c, p.len); return { lines: [{ v: m.map(x => (ok(x) ? x * (1 + p.pct / 100) : null)), c: 8, n: "上" }, { v: m, c: 8, n: "中", dash: 1 }, { v: m.map(x => (ok(x) ? x * (1 - p.pct / 100) : null)), c: 8, n: "下" }] }; } },
    { k: "sar", n: "拋物線轉向 SAR", en: "Parabolic SAR", g: "趨勢", kind: "over", ps: [P("start", "起始", 0.02, 0.001, 0.5, 0.001), P("inc", "加速", 0.02, 0.001, 0.5, 0.001), P("max", "上限", 0.2, 0.01, 1, 0.01)], calc: (B, p) => ({ dots: psar(B, p.start, p.inc, p.max) }) },
    { k: "st", n: "超級趨勢 Supertrend", en: "Supertrend", g: "趨勢", kind: "over", ps: [P("len", "ATR 週期", 10), P("f", "倍數", 3, 0.5, 10, 0.5)], calc: (B, p) => { const s = supertrend(B, p.len, p.f); return { lines: [{ v: s.v.map((v, i) => (s.up[i] ? v : null)), c: 4, n: "多方" }, { v: s.v.map((v, i) => (!s.up[i] ? v : null)), c: 3, n: "空方" }] }; } },
    { k: "ichi", n: "一目均衡表 Ichimoku", en: "Ichimoku Cloud", g: "趨勢", kind: "over", ps: [P("conv", "轉換線", 9), P("base", "基準線", 26), P("span", "先行帶 B", 52), P("disp", "位移", 26)], calc: (B, p) => {
      const mid = n => op2(highest(B.h, n), lowest(B.l, n), (x, y) => (x + y) / 2), cv = mid(p.conv), bs = mid(p.base), a = shift(op2(cv, bs, (x, y) => (x + y) / 2), p.disp - 1), b = shift(mid(p.span), p.disp - 1), lag = shift(B.c, -(p.disp - 1));
      return { lines: [{ v: cv, c: 2, n: "轉換線" }, { v: bs, c: 3, n: "基準線" }, { v: a, c: 4, n: "先行帶A" }, { v: b, c: 6, n: "先行帶B" }, { v: lag, c: 8, n: "遲行帶", dash: 1 }], fill: [{ a, b, c: 4 }], ext: p.disp - 1 }; } },
    { k: "lr", n: "線性迴歸 Linear Regression", en: "Linear Regression Curve", g: "趨勢", kind: "over", ps: [P("len", "週期", 100)], calc: (B, p) => ({ lines: [{ v: linreg(B.c, p.len), c: 5, n: "LR" + p.len }] }) },

    { k: "stoch", n: "隨機指標 Stochastic", en: "Stochastic", g: "動能", kind: "pane", ps: [P("k", "%K 週期", 14), P("ks", "%K 平滑", 1), P("d", "%D 平滑", 3)], calc: (B, p) => { const k = sma(stochK(B, p.k), p.ks); return { lines: [{ v: k, c: 2, n: "%K" }, { v: sma(k, p.d), c: 1, n: "%D" }], lo: 0, hi: 100, guides: [20, 80] }; } },
    { k: "srsi", n: "隨機 RSI Stoch RSI", en: "Stochastic RSI", g: "動能", kind: "pane", ps: [P("k", "K", 3), P("d", "D", 3), P("rsi", "RSI 週期", 14), P("st", "隨機週期", 14)], calc: (B, p) => { const r = rsi(B.c, p.rsi), hh = highest(r, p.st), ll = lowest(r, p.st), raw = r.map((v, i) => (ok(v) && ok(hh[i]) && ok(ll[i]) ? (hh[i] === ll[i] ? 0 : (v - ll[i]) / (hh[i] - ll[i]) * 100) : null)), k = sma(raw, p.k); return { lines: [{ v: k, c: 2, n: "K" }, { v: sma(k, p.d), c: 1, n: "D" }], lo: 0, hi: 100, guides: [20, 80] }; } },
    { k: "cci", n: "順勢指標 CCI", en: "CCI", g: "動能", kind: "pane", ps: [P("len", "週期", 20)], calc: (B, p) => { const tp = typical(B), m = sma(tp, p.len); const md = tp.map((_, i) => { const w = win(tp, i, p.len); if (!w || !ok(m[i])) return null; return w.reduce((s, x) => s + Math.abs(x - m[i]), 0) / p.len; }); return { lines: [{ v: tp.map((x, i) => (ok(m[i]) && md[i] ? (x - m[i]) / (0.015 * md[i]) : null)), c: 5, n: "CCI" }], guides: [-100, 0, 100] }; } },
    { k: "willr", n: "威廉指標 %R", en: "Williams %R", g: "動能", kind: "pane", ps: [P("len", "週期", 14)], calc: (B, p) => { const hh = highest(B.h, p.len), ll = lowest(B.l, p.len); return { lines: [{ v: B.c.map((c, i) => (ok(hh[i]) && hh[i] !== ll[i] ? (hh[i] - c) / (hh[i] - ll[i]) * -100 : null)), c: 6, n: "%R" }], lo: -100, hi: 0, guides: [-80, -20] }; } },
    { k: "adx", n: "趨向指標 DMI / ADX", en: "DMI", g: "趨勢", kind: "pane", ps: [P("len", "DI 週期", 14), P("sm", "ADX 平滑", 14)], calc: (B, p) => { const d = dmi(B, p.len, p.sm); return { lines: [{ v: d.pdi, c: 4, n: "+DI" }, { v: d.mdi, c: 3, n: "−DI" }, { v: d.adx, c: 1, n: "ADX" }], guides: [20, 40] }; } },
    { k: "atr", n: "真實波動幅度 ATR", en: "ATR", g: "波動", kind: "pane", ps: [P("len", "週期", 14)], calc: (B, p) => ({ lines: [{ v: atr(B, p.len), c: 7, n: "ATR" }] }) },
    { k: "bbw", n: "布林帶寬 BBW", en: "Bollinger BandWidth", g: "波動", kind: "pane", ps: [P("len", "週期", 20), P("mult", "倍數", 2, 0.5, 5, 0.5)], calc: (B, p) => { const m = sma(B.c, p.len), s = stdev(B.c, p.len); return { lines: [{ v: op2(m, s, (x, y) => (x ? 2 * p.mult * y / x * 100 : null)), c: 7, n: "BBW%" }] }; } },
    { k: "bbp", n: "布林 %B", en: "Bollinger Bands %B", g: "波動", kind: "pane", ps: [P("len", "週期", 20), P("mult", "倍數", 2, 0.5, 5, 0.5)], calc: (B, p) => { const m = sma(B.c, p.len), s = stdev(B.c, p.len); return { lines: [{ v: B.c.map((c, i) => (ok(m[i]) && s[i] ? (c - (m[i] - p.mult * s[i])) / (2 * p.mult * s[i]) : null)), c: 2, n: "%B" }], guides: [0, 1] }; } },
    { k: "hv", n: "歷史波動率 HV", en: "Historical Volatility", g: "波動", kind: "pane", ps: [P("len", "週期", 20)], calc: (B, p) => { const lr = B.c.map((c, i) => (i && B.c[i - 1] > 0 ? Math.log(c / B.c[i - 1]) : null)); return { lines: [{ v: stdev(lr, p.len).map(x => (ok(x) ? x * Math.sqrt(252) * 100 : null)), c: 6, n: "HV%" }] }; } },
    { k: "obv", n: "能量潮 OBV", en: "On Balance Volume", g: "量能", kind: "pane", ps: [], calc: B => { let s = 0; return { lines: [{ v: B.c.map((c, i) => (s += i ? (c > B.c[i - 1] ? B.v[i] : c < B.c[i - 1] ? -B.v[i] : 0) : 0)), c: 2, n: "OBV" }] }; } },
    { k: "mfi", n: "資金流量 MFI", en: "Money Flow Index", g: "量能", kind: "pane", ps: [P("len", "週期", 14)], calc: (B, p) => { const tp = typical(B), pos = tp.map((x, i) => (i && x > tp[i - 1] ? x * B.v[i] : 0)), neg = tp.map((x, i) => (i && x < tp[i - 1] ? x * B.v[i] : 0)), sp = sma(pos, p.len), sn = sma(neg, p.len); return { lines: [{ v: op2(sp, sn, (x, y) => (y ? 100 - 100 / (1 + x / y) : 100)), c: 5, n: "MFI" }], lo: 0, hi: 100, guides: [20, 80] }; } },
    { k: "cmf", n: "蔡金資金流 CMF", en: "Chaikin Money Flow", g: "量能", kind: "pane", ps: [P("len", "週期", 20)], calc: (B, p) => { const mfv = B.c.map((c, i) => (B.h[i] !== B.l[i] ? ((c - B.l[i]) - (B.h[i] - c)) / (B.h[i] - B.l[i]) * B.v[i] : 0)), a = sma(mfv, p.len), v = sma(B.v, p.len); return { hist: { v: op2(a, v, (x, y) => (y ? x / y : null)) }, guides: [0] }; } },
    { k: "vr", n: "成交量比率 VR", en: "Volume Ratio", g: "量能", kind: "pane", ps: [P("len", "週期", 26)], calc: (B, p) => { const u = B.v.map((v, i) => (i && B.c[i] > B.c[i - 1] ? v : 0)), d = B.v.map((v, i) => (i && B.c[i] < B.c[i - 1] ? v : 0)), e = B.v.map((v, i) => (i && B.c[i] === B.c[i - 1] ? v : 0)); const su = sma(u, p.len), sd = sma(d, p.len), se = sma(e, p.len); return { lines: [{ v: su.map((x, i) => (ok(x) && sd[i] + se[i] / 2 ? (x + se[i] / 2) / (sd[i] + se[i] / 2) * 100 : null)), c: 1, n: "VR" }], guides: [70, 150, 450] }; } },
    { k: "roc", n: "變動率 ROC", en: "Rate Of Change", g: "動能", kind: "pane", ps: [P("len", "週期", 9)], calc: (B, p) => ({ lines: [{ v: B.c.map((c, i) => (i >= p.len && B.c[i - p.len] ? (c / B.c[i - p.len] - 1) * 100 : null)), c: 3, n: "ROC" }], guides: [0] }) },
    { k: "mom", n: "動量 Momentum", en: "Momentum", g: "動能", kind: "pane", ps: [P("len", "週期", 10)], calc: (B, p) => ({ lines: [{ v: change(B.c, p.len), c: 2, n: "MOM" }], guides: [0] }) },
    { k: "trix", n: "三重指數平滑 TRIX", en: "TRIX", g: "動能", kind: "pane", ps: [P("len", "週期", 18)], calc: (B, p) => { const t = ema(ema(ema(B.c.map(Math.log), p.len), p.len), p.len); return { lines: [{ v: change(t).map(x => (ok(x) ? x * 10000 : null)), c: 5, n: "TRIX" }], guides: [0] }; } },
    { k: "ao", n: "動量震盪 AO", en: "Awesome Oscillator", g: "動能", kind: "pane", ps: [], calc: B => { const m = B.h.map((h, i) => (h + B.l[i]) / 2); return { hist: { v: op2(sma(m, 5), sma(m, 34), (x, y) => x - y) }, guides: [0] }; } },
    { k: "uo", n: "終極震盪 UO", en: "Ultimate Oscillator", g: "動能", kind: "pane", ps: [P("a", "短", 7), P("b", "中", 14), P("c", "長", 28)], calc: (B, p) => { const bp = B.c.map((c, i) => c - Math.min(B.l[i], i ? B.c[i - 1] : B.l[i])), tr = trueRange(B), avg = n => op2(sma(bp, n), sma(tr, n), (x, y) => (y ? x / y : null)); const a1 = avg(p.a), a2 = avg(p.b), a3 = avg(p.c); return { lines: [{ v: a1.map((x, i) => (ok(x) && ok(a2[i]) && ok(a3[i]) ? 100 * (4 * x + 2 * a2[i] + a3[i]) / 7 : null)), c: 6, n: "UO" }], lo: 0, hi: 100, guides: [30, 70] }; } },
    { k: "cmo", n: "錢德動量 CMO", en: "Chande Momentum Oscillator", g: "動能", kind: "pane", ps: [P("len", "週期", 9)], calc: (B, p) => { const ch = change(B.c), su = ch.map((_, i) => { const w = win(ch, i, p.len); return w ? w.filter(x => x > 0).reduce((s, x) => s + x, 0) : null; }), sd = ch.map((_, i) => { const w = win(ch, i, p.len); return w ? -w.filter(x => x < 0).reduce((s, x) => s + x, 0) : null; }); return { lines: [{ v: op2(su, sd, (x, y) => (x + y ? 100 * (x - y) / (x + y) : 0)), c: 7, n: "CMO" }], lo: -100, hi: 100, guides: [-50, 0, 50] }; } },
    { k: "aroon", n: "阿隆指標 Aroon", en: "Aroon", g: "趨勢", kind: "pane", ps: [P("len", "週期", 14)], calc: (B, p) => { const n = p.len, up = fill(B.c.length), dn = fill(B.c.length); for (let i = n; i < B.c.length; i++) { const wh = B.h.slice(i - n, i + 1), wl = B.l.slice(i - n, i + 1); up[i] = 100 * (wh.lastIndexOf(Math.max(...wh))) / n; dn[i] = 100 * (wl.lastIndexOf(Math.min(...wl))) / n; } return { lines: [{ v: up, c: 4, n: "Up" }, { v: dn, c: 3, n: "Down" }], lo: 0, hi: 100 }; } },
    { k: "ppo", n: "價格震盪百分比 PPO", en: "PPO", g: "動能", kind: "pane", ps: [P("f", "快線", 12), P("s", "慢線", 26), P("g", "訊號", 9)], calc: (B, p) => { const v = op2(ema(B.c, p.f), ema(B.c, p.s), (x, y) => (y ? (x - y) / y * 100 : null)), sg = ema(v, p.g); return { lines: [{ v, c: 2, n: "PPO" }, { v: sg, c: 1, n: "訊號" }], hist: { v: op2(v, sg, (x, y) => x - y) }, guides: [0] }; } },
    { k: "bias", n: "乖離率 BIAS", en: "Bias", g: "動能", kind: "pane", ps: [P("len", "均線週期", 20)], calc: (B, p) => { const m = sma(B.c, p.len); return { lines: [{ v: op2(B.c, m, (x, y) => (y ? (x / y - 1) * 100 : null)), c: 1, n: "BIAS" + p.len }], guides: [0] }; } },
    { k: "psy", n: "心理線 PSY", en: "Psychological Line", g: "動能", kind: "pane", ps: [P("len", "週期", 12)], calc: (B, p) => { const u = B.c.map((c, i) => (i ? (c > B.c[i - 1] ? 1 : 0) : null)); return { lines: [{ v: sma(u, p.len).map(x => (ok(x) ? x * 100 : null)), c: 8, n: "PSY" }], lo: 0, hi: 100, guides: [25, 75] }; } },
  ];
  const BY = Object.fromEntries(LIST.map(x => [x.k, x]));
  const defaults = k => Object.fromEntries((BY[k] ? BY[k].ps : []).map(p => [p.k, p.def]));
  const cols = bars => ({ t: bars.map(b => b[0]), o: bars.map(b => b[1]), h: bars.map(b => b[2]), l: bars.map(b => b[3]), c: bars.map(b => b[4]), v: bars.map(b => b[5] || 0) });
  function run(k, bars, params) { const d = BY[k]; if (!d) return null; const p = Object.assign(defaults(k), params || {}); try { return d.calc(cols(bars), p); } catch (e) { return null; } }
  const label = (k, params) => { const d = BY[k]; if (!d) return k; const p = Object.assign(defaults(k), params || {}); const vals = d.ps.map(x => p[x.k]); return d.n.replace(/\s.*$/, "") + (vals.length ? "(" + vals.join(",") + ")" : ""); };

  /* ---------------- candle patterns: true on the bar where the pattern completes ---------------- */
  const PATS = [
    ["doji", "十字線", "開盤與收盤幾乎一樣，多空拉鋸"],
    ["hammer", "錘子線", "下跌後出現長下影線、小實體在上方，可能止跌"],
    ["invhammer", "倒錘線", "下跌後出現長上影線、小實體在下方"],
    ["hanging", "吊人線", "上漲後出現長下影線，可能轉弱"],
    ["shooting", "流星線", "上漲後出現長上影線，上方賣壓重"],
    ["bullengulf", "多頭吞噬", "紅 K 實體完全包住前一根黑 K"],
    ["bearengulf", "空頭吞噬", "黑 K 實體完全包住前一根紅 K"],
    ["bullharami", "多頭孕育", "大黑 K 後出現實體被包住的小紅 K"],
    ["bearharami", "空頭孕育", "大紅 K 後出現實體被包住的小黑 K"],
    ["piercing", "貫穿線", "黑 K 後紅 K 開低、收過前一根實體一半"],
    ["darkcloud", "烏雲罩頂", "紅 K 後黑 K 開高、收進前一根實體一半以下"],
    ["morning", "晨星", "長黑、小實體、長紅三根，底部反轉"],
    ["evening", "夜星", "長紅、小實體、長黑三根，頭部反轉"],
    ["threewhite", "紅三兵", "連續三根收高的紅 K"],
    ["threeblack", "黑三兵", "連續三根收低的黑 K"],
    ["gapup", "跳空上漲", "今天最低價高於昨天最高價"],
    ["gapdown", "跳空下跌", "今天最高價低於昨天最低價"],
    ["tweezerbot", "平頭底", "兩根 K 線最低價幾乎一樣，下跌後出現"],
    ["tweezertop", "平頭頂", "兩根 K 線最高價幾乎一樣，上漲後出現"],
  ];
  function patterns(bars) {
    const n = bars.length, out = {}; PATS.forEach(([k]) => { out[k] = fill(n, false); });
    const O = i => bars[i][1], H = i => bars[i][2], L = i => bars[i][3], C = i => bars[i][4];
    const body = i => Math.abs(C(i) - O(i)), rng = i => H(i) - L(i) || 1e-9, up = i => C(i) > O(i), dn = i => C(i) < O(i);
    const upper = i => H(i) - Math.max(O(i), C(i)), lower = i => Math.min(O(i), C(i)) - L(i);
    const avgBody = sma(bars.map((_, i) => body(i)), 10);
    const trend = i => { if (i < 5) return 0; return C(i - 1) > C(i - 5) * 1.02 ? 1 : C(i - 1) < C(i - 5) * 0.98 ? -1 : 0; };   /* the five days before */
    const big = i => ok(avgBody[i]) && body(i) > avgBody[i] * 1.1, small = i => ok(avgBody[i]) ? body(i) < avgBody[i] * 0.5 : body(i) < rng(i) * 0.3;
    const near = (a, b) => Math.abs(a - b) <= Math.max(a, b) * 0.002;
    for (let i = 0; i < n; i++) {
      out.doji[i] = body(i) <= rng(i) * 0.1;
      const hammerShape = lower(i) >= body(i) * 2 && upper(i) <= rng(i) * 0.15 && body(i) > 0, invShape = upper(i) >= body(i) * 2 && lower(i) <= rng(i) * 0.15 && body(i) > 0;
      out.hammer[i] = hammerShape && trend(i) < 0; out.hanging[i] = hammerShape && trend(i) > 0;
      out.invhammer[i] = invShape && trend(i) < 0; out.shooting[i] = invShape && trend(i) > 0;
      if (i < 1) continue;
      out.bullengulf[i] = dn(i - 1) && up(i) && O(i) <= C(i - 1) && C(i) >= O(i - 1) && body(i) > body(i - 1);
      out.bearengulf[i] = up(i - 1) && dn(i) && O(i) >= C(i - 1) && C(i) <= O(i - 1) && body(i) > body(i - 1);
      out.bullharami[i] = dn(i - 1) && big(i - 1) && up(i) && O(i) > C(i - 1) && C(i) < O(i - 1);
      out.bearharami[i] = up(i - 1) && big(i - 1) && dn(i) && O(i) < C(i - 1) && C(i) > O(i - 1);
      out.piercing[i] = dn(i - 1) && big(i - 1) && up(i) && O(i) < C(i - 1) && C(i) > (O(i - 1) + C(i - 1)) / 2 && C(i) < O(i - 1);
      out.darkcloud[i] = up(i - 1) && big(i - 1) && dn(i) && O(i) > C(i - 1) && C(i) < (O(i - 1) + C(i - 1)) / 2 && C(i) > O(i - 1);
      out.gapup[i] = L(i) > H(i - 1); out.gapdown[i] = H(i) < L(i - 1);
      out.tweezerbot[i] = trend(i) < 0 && near(L(i), L(i - 1)) && dn(i - 1) && up(i);
      out.tweezertop[i] = trend(i) > 0 && near(H(i), H(i - 1)) && up(i - 1) && dn(i);
      if (i < 2) continue;
      out.morning[i] = dn(i - 2) && big(i - 2) && small(i - 1) && Math.max(O(i - 1), C(i - 1)) < C(i - 2) && up(i) && C(i) > (O(i - 2) + C(i - 2)) / 2;
      out.evening[i] = up(i - 2) && big(i - 2) && small(i - 1) && Math.min(O(i - 1), C(i - 1)) > C(i - 2) && dn(i) && C(i) < (O(i - 2) + C(i - 2)) / 2;
      out.threewhite[i] = [i - 2, i - 1, i].every(j => up(j) && upper(j) < body(j) * 0.5) && C(i) > C(i - 1) && C(i - 1) > C(i - 2) && O(i) > O(i - 1) && O(i - 1) > O(i - 2);
      out.threeblack[i] = [i - 2, i - 1, i].every(j => dn(j) && lower(j) < body(j) * 0.5) && C(i) < C(i - 1) && C(i - 1) < C(i - 2) && O(i) < O(i - 1) && O(i - 1) < O(i - 2);
    }
    return out;
  }

  /* ---------------- the screener's formula language ----------------
     close > ma(20) and rsi(14) < 70 and cross(k, d) and volume > avgvol(20) * 1.5 and pe < 15
     Numbers, + - * / ( ), comparisons > >= < <= = != , and / or / not (也可以寫 且 / 或 / 非), and the names below.
     Everything is a series over the stock's bars; the screen keeps the stock when the formula is true on the latest bar. */
  /* sig: n = a period (a plain number), x = a series, s = a name; each letter is one argument */
  const FUNCS = {
    ma: { sig: "n", f: (S, n) => sma(S.c, n) }, sma: { sig: "n", f: (S, n) => sma(S.c, n) }, ema: { sig: "n", f: (S, n) => ema(S.c, n) }, wma: { sig: "n", f: (S, n) => wma(S.c, n) },
    rsi: { sig: "n", f: (S, n) => rsi(S.c, n) }, cci: { sig: "n", f: (S, n) => run("cci", S.bars, { len: n }).lines[0].v }, willr: { sig: "n", f: (S, n) => run("willr", S.bars, { len: n }).lines[0].v },
    atr: { sig: "n", f: (S, n) => atr(S, n) }, adx: { sig: "n", f: (S, n) => dmi(S, n, n).adx }, pdi: { sig: "n", f: (S, n) => dmi(S, n, n).pdi }, mdi: { sig: "n", f: (S, n) => dmi(S, n, n).mdi },
    mfi: { sig: "n", f: (S, n) => run("mfi", S.bars, { len: n }).lines[0].v }, bias: { sig: "n", f: (S, n) => op2(S.c, sma(S.c, n), (x, y) => (y ? (x / y - 1) * 100 : null)) },
    roc: { sig: "n", f: (S, n) => run("roc", S.bars, { len: n }).lines[0].v }, highest: { sig: "n", f: (S, n) => highest(S.h, n) }, lowest: { sig: "n", f: (S, n) => lowest(S.l, n) },
    avgvol: { sig: "n", f: (S, n) => sma(S.v, n) },
    hhv: { sig: "xn", f: (S, x, n) => highest(x, n) }, llv: { sig: "xn", f: (S, x, n) => lowest(x, n) }, avg: { sig: "xn", f: (S, x, n) => sma(x, n) },
    ref: { sig: "xn", f: (S, x, n) => shift(x, n).slice(0, S.c.length) }, abs: { sig: "x", f: (S, x) => x.map(v => (ok(v) ? Math.abs(v) : null)) },
    cross: { sig: "xx", f: (S, a, b) => a.map((v, i) => (i && ok(v) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) ? (a[i - 1] <= b[i - 1] && v > b[i] ? 1 : 0) : 0)) },
    crossdown: { sig: "xx", f: (S, a, b) => a.map((v, i) => (i && ok(v) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) ? (a[i - 1] >= b[i - 1] && v < b[i] ? 1 : 0) : 0)) },
    count: { sig: "xn", f: (S, x, n) => x.map((_, i) => { if (i < n - 1) return null; let k = 0; for (let j = i - n + 1; j <= i; j++) if (x[j]) k++; return k; }) },
    every: { sig: "xn", f: (S, x, n) => x.map((_, i) => { if (i < n - 1) return 0; for (let j = i - n + 1; j <= i; j++) if (!x[j]) return 0; return 1; }) },
    pattern: { sig: "s", f: (S, name) => { const P2 = S.pats || (S.pats = patterns(S.bars)), k = PATNAME[name]; if (!k) throw new Error("沒有這個型態：" + name); return P2[k].map(v => (v ? 1 : 0)); } },
  };
  const PATNAME = Object.fromEntries(PATS.flatMap(([k, zh]) => [[k, k], [zh, k]]));
  const SERIES = { close: S => S.c, open: S => S.o, high: S => S.h, low: S => S.l, volume: S => S.v, vol: S => S.v, c: S => S.c, o: S => S.o, h: S => S.h, l: S => S.l, v: S => S.v,
    k: S => kdTW(S).K, d: S => kdTW(S).D, macd: S => macd(S.c).dif, dif: S => macd(S.c).dif, signal: S => macd(S.c).sig, osc: S => macd(S.c).hist, change: S => S.c.map((c, i) => (i && S.c[i - 1] ? (c / S.c[i - 1] - 1) * 100 : null)) };
  const ALIAS = { 收盤: "close", 開盤: "open", 最高: "high", 最低: "low", 成交量: "volume", 均線: "ma", 且: "and", 或: "or", 非: "not", 漲幅: "change", 本益比: "pe", 殖利率: "yield", 淨值比: "pb", 營收年增: "rev_yoy" };
  function tokenize(src) {
    const T = [], s = String(src).replace(/＞/g, ">").replace(/＜/g, "<").replace(/＝/g, "=").replace(/（/g, "(").replace(/）/g, ")").replace(/，/g, ",").replace(/＊/g, "*").replace(/／/g, "/").replace(/＋/g, "+").replace(/－/g, "-");
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/[0-9.]/.test(ch)) { const m = /^[0-9]*\.?[0-9]+/.exec(s.slice(i)); T.push({ t: "n", v: parseFloat(m[0]) }); i += m[0].length; continue; }
      if (/[A-Za-z_一-鿿]/.test(ch)) { const m = /^[A-Za-z_一-鿿][A-Za-z_0-9一-鿿]*/.exec(s.slice(i)); let w = m[0]; i += w.length; w = ALIAS[w] || w; T.push({ t: "id", v: /^[A-Za-z_]/.test(w) ? w.toLowerCase() : w }); continue; }
      const two = s.slice(i, i + 2);
      if ([">=", "<=", "!=", "==", "&&", "||"].includes(two)) { T.push({ t: "op", v: two === "==" ? "=" : two === "&&" ? "and" : two === "||" ? "or" : two }); i += 2; continue; }
      if ("+-*/()<>=,!".includes(ch)) { T.push({ t: "op", v: ch === "!" ? "not" : ch }); i++; continue; }
      throw new Error("看不懂的字：" + ch);
    }
    return T;
  }
  function parse(src) {
    const T = tokenize(src); let p = 0;
    const peek = () => T[p], take = () => T[p++];
    const isOp = (...v) => peek() && (peek().t === "op" || peek().t === "id") && v.includes(peek().v);
    const expect = v => { const t = take(); if (!t || t.v !== v) throw new Error("少了「" + v + "」"); };
    function or() { let a = and(); while (isOp("or")) { take(); a = { op: "or", a, b: and() }; } return a; }
    function and() { let a = not(); while (isOp("and")) { take(); a = { op: "and", a, b: not() }; } return a; }
    function not() { if (isOp("not")) { take(); return { op: "not", a: not() }; } return cmp(); }
    function cmp() { let a = add(); while (isOp(">", "<", ">=", "<=", "=", "!=")) { const o = take().v; a = { op: o, a, b: add() }; } return a; }
    function add() { let a = mul(); while (isOp("+", "-")) { const o = take().v; a = { op: o, a, b: mul() }; } return a; }
    function mul() { let a = un(); while (isOp("*", "/")) { const o = take().v; a = { op: o, a, b: un() }; } return a; }
    function un() { if (isOp("-")) { take(); return { op: "neg", a: un() }; } return atom(); }
    function atom() {
      const t = take(); if (!t) throw new Error("公式不完整");
      if (t.t === "n") return { n: t.v };
      if (t.t === "op" && t.v === "(") { const e = or(); expect(")"); return e; }
      if (t.t === "id") {
        if (peek() && peek().v === "(") {
          take(); const args = [];
          if (!(peek() && peek().v === ")")) { do { if (FUNCS[t.v] && FUNCS[t.v].sig[args.length] === "s" && peek() && peek().t === "id") args.push({ s: take().v }); else args.push(or()); } while (peek() && peek().v === "," && take()); }
          expect(")"); if (!FUNCS[t.v]) throw new Error("沒有這個函數：" + t.v); return { fn: t.v, args };
        }
        return { id: t.v };
      }
      throw new Error("位置不對的符號：" + t.v);
    }
    const e = or(); if (p < T.length) throw new Error("多了「" + T[p].v + "」"); return e;
  }
  /* S: { bars, c, o, h, l, v, t, scal: { pe, yield, pb, rev_yoy, ... } }  → the value series of the expression */
  function evalNode(e, S) {
    const L = S.c.length, ser = x => (Array.isArray(x) ? x : fill(L, x));
    if (e.n != null) return e.n;
    if (e.s != null) return e.s;   /* a pattern's name */
    if (e.id != null) { if (SERIES[e.id]) return SERIES[e.id](S); if (S.scal && e.id in S.scal) return S.scal[e.id]; if (FUNCS[e.id]) throw new Error(e.id + " 要寫週期，例如 " + e.id + "(20)"); throw new Error("沒有這個名稱：" + e.id); }
    if (e.fn) {
      const F = FUNCS[e.fn];
      if (e.args.length !== F.sig.length) throw new Error(e.fn + " 需要 " + F.sig.length + " 個參數");
      const args = e.args.map((a, i) => {
        const v = evalNode(a, S), k = F.sig[i];
        if (k === "s") { if (typeof v !== "string") throw new Error(e.fn + " 要寫型態名稱，例如 pattern(晨星)"); return v; }
        if (k === "n") { if (Array.isArray(v)) throw new Error(e.fn + " 的週期要寫數字，例如 " + e.fn + "(20)"); const n = v; if (!Number.isFinite(n) || n < 0 || n > 400) throw new Error(e.fn + " 的週期要是 0 到 400 的數字"); return Math.max(e.fn === "ref" ? 0 : 1, Math.round(n)); }
        if (typeof v === "string") throw new Error(e.fn + " 的參數要是數值");
        return ser(v);
      });
      return F.f(S, ...args);
    }
    const a = evalNode(e.a, S), b = e.b !== undefined ? evalNode(e.b, S) : null;
    const bin = f => { if (!Array.isArray(a) && !Array.isArray(b)) return f(a, b); const A = ser(a), Bv = ser(b); return A.map((x, i) => (x == null || Bv[i] == null ? null : f(x, Bv[i]))); };
    switch (e.op) {
      case "+": return bin((x, y) => x + y); case "-": return bin((x, y) => x - y); case "*": return bin((x, y) => x * y); case "/": return bin((x, y) => (y ? x / y : null));
      case ">": return bin((x, y) => (x > y ? 1 : 0)); case "<": return bin((x, y) => (x < y ? 1 : 0)); case ">=": return bin((x, y) => (x >= y ? 1 : 0)); case "<=": return bin((x, y) => (x <= y ? 1 : 0));
      case "=": return bin((x, y) => (Math.abs(x - y) < 1e-9 ? 1 : 0)); case "!=": return bin((x, y) => (Math.abs(x - y) >= 1e-9 ? 1 : 0));
      case "and": return bin((x, y) => (x && y ? 1 : 0)); case "or": return bin((x, y) => (x || y ? 1 : 0));
      case "not": return Array.isArray(a) ? a.map(x => (x == null ? null : x ? 0 : 1)) : a ? 0 : 1;
      case "neg": return Array.isArray(a) ? a.map(x => (x == null ? null : -x)) : -a;
    }
    throw new Error("公式有誤");
  }
  /* the names a formula uses that are not price series (pe, yield…): the screen reads them from the stock list */
  function scalarsOf(ast) { const out = new Set(); (function w(e) { if (!e) return; if (e.id && !SERIES[e.id]) out.add(e.id); if (e.args) e.args.forEach(w); w(e.a); w(e.b); })(ast); return [...out]; }
  function test(ast, bars, scal) {
    const S = Object.assign(cols(bars), { bars, scal: scal || {} });
    const v = evalNode(ast, S), last = Array.isArray(v) ? v[v.length - 1] : v;
    return last != null && !!last && Number.isFinite(+last) ? true : false;
  }
  window.TWInd = { LIST, BY, defaults, run, label, cols, sma, ema, rsi, kdTW, macd, PATS, patterns, parse, test, scalarsOf, FUNCS: Object.keys(FUNCS), SERIES: Object.keys(SERIES) };
})();
