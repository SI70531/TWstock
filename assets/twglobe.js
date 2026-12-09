/* TWstock: 他國股市概況 — one country at a time (美國 / 中國 / 日本 / 韓國): its indices, index futures, other gauges and leading
   companies, each with its trend line, plus a large chart of the main index. Quotes come from Yahoo Finance through the Worker
   (/tw/globe?c=us&r=1d) and refresh every 15 s while that market trades. This page does not add anything to the sidebar clock. */
(() => {
  "use strict";
  let A;
  const $ = (s, r = document) => (r ? r.querySelector(s) : null), $$ = (s, r = document) => (r ? [...r.querySelectorAll(s)] : []);
  const C = [["us", "美國"], ["cn", "中國"], ["jp", "日本"], ["kr", "韓國"]], R = [["1d", "當日"], ["5d", "5 日"], ["1mo", "1 月"], ["6mo", "6 月"]];
  const G = { c: "us", r: "1d", data: null, key: "", tok: 0, timer: 0, err: "" };
  const EASE = "cubic-bezier(.215,.61,.355,1)", DUR = () => 750 * ((window.TWSet && window.TWSet.k()) || 1);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const tone = v => (v > 0 ? "up" : v < 0 ? "down" : "");
  const dg = r => (r.s === "^TNX" ? 3 : /^(KRW|JPY)$/.test(r.cur) && !/^\^|=/.test(r.s) ? 0 : 2);
  const fmt = (v, d) => (Number.isFinite(v) ? v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—");
  const pct = v => (Number.isFinite(v) ? (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(2) + "%" : "—");
  const tpe = (ms, withDate) => { const t = new Date(ms + 8 * 3600e3).toISOString(); return (withDate ? +t.slice(5, 7) + "/" + +t.slice(8, 10) + " " : "") + t.slice(11, 16); };
  const axis = pts => { if (!pts.length) return ["", ""]; const a = pts[0][0] * 1000, b = pts[pts.length - 1][0] * 1000, long = b - a > 36 * 3600e3; return [a, b].map(t => (long ? tpe(t, true).split(" ")[0] : tpe(t))); };
  const today = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);

  function build(panel) {
    try { const s = A.store.get("twgb", null); if (s && R.some(x => x[0] === s.r)) G.r = s.r; } catch (e) {}
    panel.innerHTML = `<div class="dcard gbhead"><div class="gbh1"><h3>他國股市概況</h3><span class="aitag gbst" hidden></span><span class="sub gbn"></span></div>
      <div class="gbctl"><div class="hmseg gbc" role="group" aria-label="國家">${C.map(([k, l]) => `<button type="button" data-g="${k}" aria-pressed="${k === G.c}">${l}</button>`).join("")}<i></i></div>
      <span class="chips gbr"><span class="clab">區間</span>${R.map(([k, l]) => `<button type="button" class="chip" data-r="${k}" aria-pressed="${k === G.r}">${l}</button>`).join("")}</span></div></div>
      <div class="gbbody"><div class="dcard"><p class="sub">讀取中…</p></div></div>`;
    const seg = $(".gbc", panel);
    seg.addEventListener("click", e => { const b = e.target.closest("[data-g]"); if (!b || b.dataset.g === G.c) return; $$("[data-g]", seg).forEach(x => x.setAttribute("aria-pressed", String(x === b))); A.segMark && A.segMark(seg); G.c = b.dataset.g; save(); load(true); A.navSync && A.navSync(); });
    $(".gbr", panel).addEventListener("click", e => { const b = e.target.closest("[data-r]"); if (!b || b.dataset.r === G.r) return; $$("[data-r]", panel).forEach(x => x.setAttribute("aria-pressed", String(x === b))); G.r = b.dataset.r; save(); load(true); });
    requestAnimationFrame(() => A.segMark && A.segMark(seg));
    /* the country is in the address: #/dpGlobe/jp */
    A.subRoute && A.subRoute("dpGlobe", C[0][0], () => G.c, k => { if (!C.some(x => x[0] === k) || k === G.c) return; G.c = k; $$("[data-g]", seg).forEach(x => x.setAttribute("aria-pressed", String(x.dataset.g === k))); A.segMark && A.segMark(seg); save(); load(true); });
    /* a card that scrolls away and comes back draws its lines again (its numbers count up through the shared observer) */
    if (window.IntersectionObserver) {
      const out = new WeakMap();
      G.io = new IntersectionObserver(es => es.forEach(en => { if (!en.isIntersecting) { if (!(window.twShifting && window.twShifting())) out.set(en.target, performance.now()); return; } const w = out.get(en.target); out.delete(en.target); if (w && performance.now() - w > 100) lines(en.target); }), { threshold: 0.05 });
    }
    if (window.ResizeObserver) new ResizeObserver(() => { if (G.data && $$(".gbbig", panel).some(w => Math.abs(w.clientWidth - (w.__w || 0)) > 4)) big(false); }).observe(panel);
  }
  const save = () => { try { A.store.set("twgb", { c: G.c, r: G.r }); } catch (e) {} };

  async function load(fresh) {
    const panel = $("#dpGlobe"); if (!panel) return;
    const tok = ++G.tok, key = G.c + ":" + G.r; clearTimeout(G.timer);
    if (fresh || G.key !== key) { G.data = null; G.key = ""; $(".gbbody", panel).innerHTML = `<div class="dcard"><p class="sub">讀取中…</p></div>`; $(".gbst", panel).hidden = true; $(".gbn", panel).textContent = ""; }
    try {
      const j = await A.J(`${A.worker}/tw/globe?c=${G.c}&r=${G.r}`); if (tok !== G.tok) return;
      if (!j || !Array.isArray(j.groups)) throw new Error("Worker 沒有回傳資料");
      G.err = ""; const first = G.key !== key; G.data = j; G.key = key;
      paint(first);
    } catch (e) {
      if (tok !== G.tok) return;
      G.err = (A.whyOf ? A.whyOf(e) : String(e && e.message || e));
      if (!G.data) { $(".gbbody", panel).innerHTML = `<div class="dcard"><p class="sub">讀不到資料（${esc(G.err)}）。</p></div>`; $(".gbn", panel).textContent = ""; }
    }
    if (tok === G.tok) G.timer = setTimeout(tick, G.data && G.data.open && G.r === "1d" ? 30000 : 120000);
  }
  const tick = () => { if (A.tabNow() === "dpGlobe" && !document.hidden) load(false); else G.timer = setTimeout(tick, 5000); };

  /* ---------- the page ---------- */
  function spark(r, base) {
    const p = r.pts || []; if (p.length < 2) return `<small class="gbnone">讀不到走勢</small>`;
    const ys = p.map(x => x[1]), b = Number.isFinite(base) ? base : ys[0], lo = Math.min(b, ...ys), hi = Math.max(b, ...ys), sp = hi - lo || 1, n = p.length - 1, t0 = p[0][0], tw = p[n][0] - t0 || 1;
    const Y = v => (37 - (v - lo) / sp * 34).toFixed(2), d = p.map((x, k) => (k ? "L" : "M") + ((x[0] - t0) / tw * 120).toFixed(2) + " " + Y(x[1])).join("");
    return `<svg class="gbsp" viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"><line class="gbbase" x1="0" x2="120" y1="${Y(b)}" y2="${Y(b)}"/><path class="${tone(r.last - b)}" d="${d}"/></svg>`;
  }
  const cellBase = r => (G.r === "1d" ? r.prev : NaN);
  function cell(r) {
    const ax = axis(r.pts || []);
    return `<div class="gbcell" data-k="gb:${esc(r.s)}" tabindex="0" role="button" aria-expanded="false"><span class="gbnm">${esc(r.n)}${r.open ? `<i class="gbdot" title="交易中"></i>` : ""}</span><b class="big gbv">${fmt(r.last, dg(r))}</b><i class="gbp ${tone(r.pct)}">${pct(r.pct)}</i>${spark(r, cellBase(r))}<div class="spax"><span>${ax[0]}</span><span>${ax[1]}</span></div></div>`;
  }
  /* indices and futures sit side by side when both have quotes; other rows run the full width. Columns always fill their rows (4 → 2×2 or 1×4, 8 → 2×4) */
  function group(g, half) {
    const ok = g.rows.filter(r => !r.miss), miss = g.rows.filter(r => r.miss), n = ok.length;
    const cols = half ? (n === 4 ? 2 : Math.min(n, 3)) : n > 4 ? Math.ceil(n / 2) : n, small = Math.min(n, 2);
    const note = miss.length ? `<p class="sub gbmiss">讀不到：${miss.map(r => esc(r.n)).join("、")}（Yahoo Finance 沒有回傳報價）</p>` : "";
    return `<div class="dcard gbg gb-${g.k}${half ? " gbhalf" : ""}" data-g="${g.k}"><div class="bd-h"><h3>${esc(g.t)}</h3></div>${ok.length ? `<div class="gbgrid" style="--n:${cols};--ns:${small}">${ok.map(cell).join("")}</div>` : ""}${note}</div>`;
  }
  function paint(first) {
    const panel = $("#dpGlobe"), j = G.data; if (!panel || !j) return;
    const st = $(".gbst", panel); st.hidden = false; st.textContent = j.open ? "交易中" : "休市"; st.className = "aitag gbst " + (j.open ? "up" : "");
    $(".gbn", panel).textContent = j.at ? tpe(j.at, true) + " 更新" : "";
    const body = $(".gbbody", panel), sig = G.key + "|" + j.groups.map(g => g.rows.map(r => r.s + (r.miss ? "-" : "+")).join(",")).join("|");
    if (first || body.dataset.sig !== sig) {
      body.dataset.sig = sig;
      const mr = j.groups.flatMap(g => g.rows).find(r => r.s === j.main && !r.miss);
      body.innerHTML = (mr ? `<div class="dcard gbmain" data-k="gb:${esc(mr.s)}"><div class="gbmh"><div><span class="gbnm">${esc(j.n)}・${esc(mr.n)}</span><b class="big gbv">${fmt(mr.last, dg(mr))}</b><i class="gbp ${tone(mr.pct)}">${pct(mr.pct)}</i></div><span class="sub gbmt"></span></div><div class="gbbig bscw gbmainc"><svg class="bsc" aria-hidden="true"></svg><div class="bstip" hidden></div></div></div>` : "")
        + (() => { const has = k => j.groups.some(g => g.k === k && g.rows.some(r => !r.miss)), half = has("idx") && has("fut"); return j.groups.map(g => group(g, half && (g.k === "idx" || g.k === "fut"))).join(""); })();
      if (G.io) $$(".dcard", body).forEach(c => G.io.observe(c));
      bindMain(); big(false);
      /* everything arrives together: numbers count up and every line draws on the same clock */
      if (first && A.tabNow() === "dpGlobe") requestAnimationFrame(() => { window.twNumIn && window.twNumIn(body); lines(body); });
      return;
    }
    /* a refresh: numbers change in place (the shared odometer rolls them), lines are redrawn without replaying */
    j.groups.flatMap(g => g.rows).filter(r => !r.miss).forEach(r => {
      $$(`[data-k="gb:${CSS.escape(r.s)}"]`, body).forEach(c => {
        const v = $(".gbv", c), p = $(".gbp", c), t = fmt(r.last, dg(r)); if (v && v.textContent !== t) v.textContent = t;
        if (p) { p.textContent = pct(r.pct); p.className = "gbp " + tone(r.pct); }
        const sv = $(".gbsp", c); if (sv) { const tmp = document.createElement("div"); tmp.innerHTML = spark(r, cellBase(r)); const ns = tmp.firstElementChild; if (ns && ns.tagName.toLowerCase() === "svg") sv.innerHTML = ns.innerHTML; }
        const ax = $(".spax", c), a = axis(r.pts || []); if (ax) { ax.children[0].textContent = a[0]; ax.children[1].textContent = a[1]; }
        const nm = $(".gbnm", c); if (nm && c.classList.contains("gbcell")) nm.innerHTML = esc(r.n) + (r.open ? `<i class="gbdot" title="交易中"></i>` : "");
      });
    });
    bindMain(); refreshDet(); big(false);
  }
  function lines(root) {
    if (window.TWSet && window.TWSet.calm()) return;
    $$(".gbsp", root).forEach(s => s.animate([{ clipPath: "inset(-4px 100% -4px 0)" }, { clipPath: "inset(-4px -4px -4px 0)" }], { duration: DUR(), easing: EASE }));
    if (root.querySelector && root.querySelector(".gbbig")) big(true);
  }

  /* ---------- what each gauge is, in plain words (shown when a card is opened) ---------- */
  const FUT = "指數期貨是用指數當標的的合約，幾乎整天都在交易，所以現貨收盤後，它的漲跌常被當成隔天開盤的預告。";
  const DESC = {
    "^DJI": ["30 檔美國大型績優股組成，用股價（不是市值）加權，歷史最悠久。", "偏傳統產業、金融與消費，漲跌比 S&P 500 慢，常被新聞當作「美股」的代名詞。"],
    "^GSPC": ["500 檔美國大型股，按市值加權，涵蓋美國股市約八成市值。", "最常用來代表美股整體表現，也是外資判斷風險氣氛的主要指標。"],
    "^IXIC": ["那斯達克交易所全部上市公司，科技股比重很高（蘋果、微軟、輝達等）。", "它漲得比道瓊多，通常代表資金偏好科技與成長股，台股電子股常跟著連動。"],
    "^SOX": ["30 檔美國上市的半導體公司（輝達、博通、超微等）。", "台股半導體與 AI 供應鏈很常跟著它走，前一晚大漲大跌，隔天台股電子股常有反應。"],
    "YM=F": [FUT, "對應道瓊指數。"], "ES=F": [FUT, "對應 S&P 500，美股盤後最常被拿來看市場情緒。"], "NQ=F": [FUT, "對應那斯達克 100，反映科技股的盤後走向。"], "RTY=F": [FUT, "對應羅素 2000 小型股指數。"],
    "^RUT": ["2000 檔美國小型股，大多做本土生意，對景氣與利率特別敏感。", "它強代表市場願意承擔風險、看好景氣；它弱而大型股強，常表示資金只躲進大公司。"],
    "^VIX": ["預期未來 30 天 S&P 500 會震盪多大，又叫恐慌指數。", "數字越高代表越恐慌，大跌時會快速飆升；一般 20 以下算平靜，30 以上市場偏緊張。注意它「漲」是壞消息。"],
    "^TNX": ["美國 10 年期公債殖利率，等於借錢給美國政府十年的年利率。", "利率越高，債券越有吸引力，對成長股、科技股的估值越不利；它急升時，股市常承壓。"],
    "DX-Y.NYB": ["美元對歐元、日圓、英鎊等六種主要貨幣的強弱。", "美元走強時，資金常回流美國，新興市場（包括台股）較容易遇到外資賣超。"],
    "000001.SS": ["上海交易所全部 A 股，大型國企與金融股比重高。", "代表中國大陸整體股市，政策消息對它影響很大。"],
    "399001.SZ": ["深圳交易所 500 檔代表性股票，偏中小型與科技製造。", "比上證更偏成長與民營企業，常用來看中國的新經濟股情緒。"],
    "000300.SS": ["上海與深圳兩地市值最大、最好買賣的 300 檔股票。", "外資最常用它來代表「中國 A 股」，大型指數基金與期貨多以它為標的。"],
    "399006.SZ": ["深圳創業板最大的 100 檔成長型公司，如新能源、生技、電子零組件。", "波動比上證大，反映市場對中國成長產業的信心。"],
    "IF=F": [FUT, "對應滬深 300 指數。"], "HSI=F": [FUT, "對應恆生指數，香港市場收盤後可參考。"],
    "^HSI": ["香港最大、最具代表性的 80 檔藍籌股，如騰訊、匯豐、友邦。", "它同時反映香港本地與中國大陸企業，是外資進出中國市場的主要窗口。"],
    "^HSCE": ["在香港上市的中國大陸企業（H 股）中最大的一批。", "比恆生指數更純粹反映中國公司，常受大陸政策與科技監管消息影響。"],
    "000688.SS": ["上海科創板最大的 50 檔科技公司，以半導體、生技為主。", "代表中國科技自主化的熱度，和台灣半導體產業有競爭也有連動。"],
    "CNY=X": ["1 美元可以換多少人民幣。", "數字越大代表人民幣越貶值；人民幣貶值常讓外資對中國資產更保守。"],
    "^N225": ["東京交易所 225 檔大型股，按股價加權，出口與電子股影響大。", "日圓貶值常讓日經上漲（出口股獲利變好）；它也是亞洲早盤的重要風向。"],
    "^TOPX": ["東京交易所主板上千檔股票，按市值加權。", "比日經 225 更貼近整體日本市場，大型金融與製造業佔比高。"],
    "NIY=F": [FUT, "以日圓計價，對應日經 225。"], "NKD=F": [FUT, "以美元計價，對應日經 225，日本收盤後仍在交易。"],
    "JPY=X": ["1 美元可以換多少日圓。", "數字越大日圓越貶值；日圓貶對日本出口公司有利，但進口成本變高。"],
    "EWJ": ["在美國上市、追蹤日本大型股的 ETF。", "日本休市時，它的漲跌可以看出美國投資人怎麼看日本。"],
    "^KS11": ["韓國交易所全部主板股票，按市值加權；三星電子和 SK 海力士佔比很高。", "代表整體韓股，記憶體景氣好壞對它影響特別大，和台股電子股常同步。"],
    "^KQ11": ["韓國科斯達克市場，以科技、生技等成長股為主。", "類似韓國版的那斯達克，波動比 KOSPI 大。"],
    "^KS200": ["KOSPI 中最大的 200 檔股票。", "韓國期貨與選擇權的標的，外資操作多半看它。"],
    "KS200=F": [FUT, "對應 KOSPI 200。"],
    "KRW=X": ["1 美元可以換多少韓元。", "數字越大韓元越貶；韓元和台幣常一起受外資進出影響。"],
    "EWY": ["在美國上市、追蹤韓國大型股的 ETF。", "韓國休市時，可以用它看美國投資人的態度。"],
    "TWD=X": ["1 美元可以換多少新台幣。", "數字越大新台幣越貶值；外資賣超台股時，台幣常跟著貶。"],
    "TSM": ["台積電在美國上市的存託憑證（1 單位 = 5 股普通股）。", "台股夜間休市時，它的漲跌是隔天台積電開盤最重要的參考。"],
    "NVDA": ["全球 AI 晶片龍頭。", "它的財報與股價常帶動台灣 AI 伺服器與半導體供應鏈（台積電、廣達、緯創等）。"],
    "CL=F": ["WTI 原油期貨，國際油價的主要指標。", "油價上漲會推升通膨與運輸成本，也影響塑化、航運類股。"],
    "NVDA ": ["", ""],
    "005930.KS": ["三星電子：全球記憶體與手機大廠。", "韓股第一大權值股，記憶體價格是它的關鍵。"], "000660.KS": ["SK 海力士：DRAM 與 AI 用 HBM 記憶體大廠。", "AI 晶片需求帶動它的獲利，台股記憶體股常參考它。"],
    "373220.KS": ["LG 新能源：電動車與儲能電池大廠。", "反映電動車需求與電池產業景氣。"], "207940.KS": ["三星生物製劑：生物藥代工大廠。", "屬於生技成長股，受訂單消息影響。"],
    "005380.KS": ["現代汽車：韓國最大車廠。", "代表韓國傳統製造與汽車出口。"], "000270.KS": ["起亞：現代汽車集團旗下車廠。", "出口表現與電動車布局是觀察重點。"], "035420.KS": ["NAVER：韓國最大搜尋與入口網站。", "代表韓國網路與 AI 應用。"], "068270.KS": ["賽特瑞恩：生物相似藥大廠。", "屬於生技股。"],
    "7203.T": ["豐田：全球最大車廠之一。", "日圓貶值時獲利通常會變好。"], "6758.T": ["索尼：影像感測器、遊戲與娛樂。", "影像感測器與蘋果等客戶訂單是關鍵。"], "8035.T": ["東京威力科創：半導體製造設備大廠。", "半導體設備景氣的風向球，台灣設備與晶圓廠都在同一條產業鏈。"],
    "9984.T": ["軟銀集團：科技投資公司，持有 Arm。", "股價跟 AI 與科技股投資熱度連動。"], "6861.T": ["基恩斯：工廠自動化感測器與量測設備。", "反映全球製造業資本支出。"], "9983.T": ["迅銷：優衣庫（UNIQLO）母公司。", "權值大、偏內需消費。"], "8306.T": ["三菱日聯金融集團：日本最大銀行。", "日本利率上升時，銀行獲利通常受惠。"], "6501.T": ["日立：重電、資訊系統與基礎建設。", "代表日本的工業與 IT 轉型。"],
    "600519.SS": ["貴州茅台：中國白酒龍頭，A 股市值最大的公司之一。", "常被當作中國消費力的指標。"], "300750.SZ": ["寧德時代：全球最大電動車電池廠。", "反映電動車與儲能需求。"], "601398.SS": ["工商銀行：全球資產最大的銀行之一。", "大型銀行股偏防禦，政策與利差是關鍵。"], "002594.SZ": ["比亞迪：電動車與電池大廠。", "代表中國電動車的出貨與出口表現。"],
    "0700.HK": ["騰訊：微信、遊戲與金融科技（在香港上市）。", "恆生指數最大權值股之一。"], "9988.HK": ["阿里巴巴：電商與雲端（在香港上市）。", "反映中國消費與雲端 AI 發展。"], "1810.HK": ["小米：手機、家電與電動車（在香港上市）。", "反映消費電子與電動車的新業務。"], "3690.HK": ["美團：外送與本地生活服務（在香港上市）。", "反映中國內需消費。"],
    "AAPL": ["蘋果：iPhone 與服務。", "台灣有大量蘋果供應鏈公司（鴻海、台積電等）。"], "MSFT": ["微軟：作業系統、雲端與 AI。", "雲端與 AI 投資是台灣伺服器供應鏈的重要需求來源。"], "GOOGL": ["Alphabet：Google 母公司，搜尋、廣告與雲端。", "AI 與雲端資本支出會影響伺服器訂單。"], "AMZN": ["亞馬遜：電商與全球最大雲端 AWS。", "雲端資本支出會帶動伺服器與網通需求。"], "META": ["Meta：臉書、Instagram 母公司，大量投資 AI。", "AI 資本支出帶動資料中心與伺服器需求。"], "AVGO": ["博通：網通與客製化 AI 晶片。", "與台積電、網通族群關係密切。"], "TSLA": ["特斯拉：電動車與自駕。", "台灣有部分車用電子供應鏈。"],
  };
  const descOf = s => DESC[s] || ["這是 Yahoo Finance 提供的行情。", ""];

  /* ---------- a line chart with a value axis, a time axis and a pointer read-out; it works for the page's main chart and for every opened card ---------- */
  function big(animate) { $$("#dpGlobe .gbbig, #dpOverview .gbbig").forEach(w => chart(w, animate)); }
  function chart(wrap, animate) {
    const r = wrap.__r; if (!r) return;
    const svg = $("svg", wrap), tip = $(".bstip", wrap);
    const p = r.pts || [], W = wrap.clientWidth; if (!(W > 60) || p.length < 2) { svg.innerHTML = ""; return; } wrap.__w = W;
    const H = wrap.classList.contains("gbsmall") ? 200 : 240, pl = 58, pr = 12, pt = 12, pb = 24, pw = W - pl - pr, ph = H - pt - pb, base = wrap.__base;
    let lo = Math.min(...p.map(x => x[1]), Number.isFinite(base) ? base : Infinity), hi = Math.max(...p.map(x => x[1]), Number.isFinite(base) ? base : -Infinity); const pad = (hi - lo) * .08 || 1; lo -= pad; hi += pad;
    const t0 = p[0][0], t1 = p[p.length - 1][0], X = t => pl + (t - t0) / (t1 - t0 || 1) * pw, Y = v => pt + (hi - v) / (hi - lo) * ph, cls = tone(r.last - (Number.isFinite(base) ? base : p[0][1])), d = r.d != null ? r.d : dg(r);
    const nice = x => { const e = Math.pow(10, Math.floor(Math.log10(x))), f = x / e; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * e; }, vs = nice((hi - lo) / 4);
    let grid = ""; for (let v = Math.ceil(lo / vs) * vs; v <= hi; v += vs) grid += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="gl"/><text x="${pl - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" class="gt">${fmt(v, vs < 1 ? Math.min(3, d + 1) : 0)}</text>`;
    const long = t1 - t0 > 36 * 3600, nT = Math.max(2, Math.min(6, Math.floor(pw / 90)));
    for (let i = 0; i <= nT; i++) { const t = t0 + (t1 - t0) * i / nT, x = X(t); grid += `<text x="${x.toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? "start" : i === nT ? "end" : "middle"}" class="gt">${long ? tpe(t * 1000, true).split(" ")[0] : tpe(t * 1000)}</text>`; }
    if (Number.isFinite(base)) grid += `<line x1="${pl}" x2="${W - pr}" y1="${Y(base).toFixed(1)}" y2="${Y(base).toFixed(1)}" class="gz"/>`;
    const ln = p.map((x, k) => (k ? "L" : "M") + X(x[0]).toFixed(1) + " " + Y(x[1]).toFixed(1)).join("");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("width", W); svg.setAttribute("height", H);
    svg.innerHTML = `${grid}<g class="gbln"><path d="${ln}L${X(t1).toFixed(1)} ${H - pb}L${X(t0).toFixed(1)} ${H - pb}Z" class="ar ${cls}"/><path d="${ln}" class="ln ${cls}"/></g><circle cx="${X(t1).toFixed(1)}" cy="${Y(p[p.length - 1][1]).toFixed(1)}" r="4" class="dt ${cls}"/><g class="bshv" opacity="0"><line y1="${pt}" y2="${H - pb}"/><circle r="4" class="${cls}"/></g>`;
    if (wrap.classList.contains("gbmainc")) { const last = t1 * 1000, mt = $("#dpGlobe .gbmt"); if (mt) mt.textContent = (G.r === "1d" ? "當日走勢" : R.find(x => x[0] === G.r)[1] + "走勢") + "・最後一筆 " + tpe(last, new Date(last + 8 * 3600e3).toISOString().slice(0, 10) !== today()); }
    wrap.__geo = { lo, hi, pl, pr, pt, pb, H, W, d };
    if (!wrap.dataset.on) {
      wrap.dataset.on = "1";
      const hv = e => {
        const q = wrap.__r, P = q && q.pts, g0 = wrap.__geo; if (!P || P.length < 2 || !g0) return;
        const rc = svg.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - rc.left - g0.pl) / Math.max(1, rc.width - g0.pl - g0.pr))), a = P[0][0], b = P[P.length - 1][0], tt = a + (b - a) * f;
        let k = 0, bd = Infinity; P.forEach((x, i) => { const dd = Math.abs(x[0] - tt); if (dd < bd) { bd = dd; k = i; } });
        const g = $(".bshv", svg); if (!g) return;
        const x = g0.pl + (P[k][0] - a) / (b - a || 1) * (g0.W - g0.pl - g0.pr), y = g0.pt + (g0.hi - P[k][1]) / (g0.hi - g0.lo) * (g0.H - g0.pt - g0.pb);
        g.setAttribute("opacity", "1"); const l = $("line", g); l.setAttribute("x1", x); l.setAttribute("x2", x); const c = $("circle", g); c.setAttribute("cx", x); c.setAttribute("cy", y);
        tip.hidden = false; tip.textContent = tpe(P[k][0] * 1000, (b - a) > 36 * 3600) + "　" + fmt(P[k][1], g0.d); const tw = tip.offsetWidth; tip.style.left = Math.max(4, Math.min(g0.W - tw - 4, x - tw / 2)) + "px";
      };
      const off = () => { const g = $(".bshv", svg); if (g) g.setAttribute("opacity", "0"); tip.hidden = true; };
      wrap.addEventListener("pointermove", hv); wrap.addEventListener("pointerdown", hv); wrap.addEventListener("pointerleave", off); wrap.addEventListener("pointerup", e => { if (e.pointerType !== "mouse") off(); });
    }
    tip.hidden = true;
    if (animate && !(window.TWSet && window.TWSet.calm())) { const g = $(".gbln", svg); if (g) g.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: DUR(), easing: EASE }); }
  }
  const bindMain = () => { const w = $("#dpGlobe .gbmainc"), j = G.data; if (!w || !j) return; const r = j.groups.flatMap(g => g.rows).find(x => x.s === j.main && !x.miss); w.__r = r; w.__base = G.r === "1d" ? r.prev : r.pts[0][1]; };

  /* ---------- a card opens into a panel right under its row: chart, the day's numbers and what the gauge is ---------- */
  function detHTML(r, kind) {
    const p = r.pts || [], ys = p.map(x => x[1]), d = r.d != null ? r.d : dg(r), base = kind === "wd" ? r.prev : (G.r === "1d" ? r.prev : (p[0] || [])[1]);
    const hi = ys.length ? Math.max(...ys) : NaN, lo = ys.length ? Math.min(...ys) : NaN, span = kind === "wd" ? "近一個月" : G.r === "1d" ? "當日" : R.find(x => x[0] === G.r)[1];
    const chg = Number.isFinite(base) && base > 0 ? (r.last / base - 1) * 100 : NaN, [what, how] = descOf(r.s);
    const tile = (t, v, c) => `<div><span>${t}</span><b class="${c || ""}">${v}</b></div>`;
    const first = p.length ? p[0][1] : NaN;
    return `<div class="gbdh"><div><span class="gbnm">${esc(r.n)}・${esc(r.s)}</span><b class="gbv">${fmt(r.last, d)}</b><i class="gbp ${tone(r.pct)}">${pct(r.pct)}</i><span class="sub">${r.at ? tpe(r.at, true) + " 更新" : ""}${r.open ? "・交易中" : ""}</span></div><button type="button" class="chip gbx" aria-label="關閉">收起</button></div>
      <div class="gbdc"><div class="gbbig bscw gbsmall" data-s="${esc(r.s)}"><svg class="bsc" aria-hidden="true"></svg><div class="bstip" hidden></div></div>
      <div class="gbdt">${tile(kind === "wd" ? "前一日收盤" : G.r === "1d" ? "昨收" : span + "起點", fmt(kind === "wd" ? r.prev : G.r === "1d" ? r.prev : first, d))}${tile(span + "最高", fmt(hi, d), "up")}${tile(span + "最低", fmt(lo, d), "down")}${tile(span + "漲跌", pct(chg), tone(chg))}</div></div>
      <div class="gbdd"><p><b>這是什麼</b>${esc(what)}</p>${how ? `<p><b>怎麼看</b>${esc(how)}</p>` : ""}</div>`;
  }
  function openDet(cell, r, kind, animate) {
    /* the panel is its own block under the card (or the pair of cards side by side), so no neighbour is stretched */
    const scope = kind === "wd" ? $("#dpOverview") : $("#dpGlobe .gbbody"), old = $(".gbdet", scope), same = old && old.dataset.s === r.s;
    $$(".gbcell[aria-expanded=true], .wdcell[aria-expanded=true]").forEach(c => c.setAttribute("aria-expanded", "false"));
    if (same && animate) { if (kind === "wd") WD = ""; window.twCollapse(old, () => old.remove()); return null; }
    if (old) old.remove();
    let after = cell.closest(kind === "wd" ? ".wd" : ".gbg");
    if (kind === "wd") { const grid = cell.parentElement, cells = $$(".wdcell", grid), cols = Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(" ").length), row = Math.floor(cells.indexOf(cell) / cols); after = cells[Math.min(cells.length - 1, (row + 1) * cols - 1)]; }   /* under the end of the clicked row, inside the grid: no card changes size or place */
    if (after && after.classList.contains("gbhalf")) { const nx = after.nextElementSibling; if (nx && nx.classList.contains("gbhalf")) after = nx; }
    const det = document.createElement("div"); det.className = "gbdet"; det.dataset.s = r.s; det.innerHTML = detHTML(r, kind);
    det.addEventListener("click", e => { if (e.target.closest(".gbx")) { cell.setAttribute("aria-expanded", "false"); if (kind === "wd") WD = ""; window.twCollapse(det, () => det.remove()); } });
    after.after(det); if (after.style.order) det.style.order = String((parseInt(after.style.order, 10) || 0) + 1); cell.setAttribute("aria-expanded", "true");
    const w = $(".gbbig", det); w.__r = r; w.__base = kind === "wd" ? r.prev : (G.r === "1d" ? r.prev : (r.pts[0] || [])[1]);
    if (animate) window.twExpand(det);
    chart(w, animate);
    if (animate) det.scrollIntoView({ block: "nearest", behavior: "smooth" });
    return det;
  }
  let WD = "";
  function wdRow(s) {
    const r = (window.TWWd || []).find(x => (x.symbol || x.name) === s); if (!r || !Array.isArray(r.hist) || r.hist.length < 2) return null;
    const pts = r.hist.filter(x => x[1] > 0), prev = pts.length > 1 ? pts[pts.length - 2][1] : NaN;
    return { s: r.symbol || r.name, n: r.name, last: r.last, prev, pct: r.changePct, at: (r.asOfTaipei ? Date.parse(r.asOfTaipei.replace(" ", "T") + ":00+08:00") : 0), open: false, pts, d: /殖利率/.test(r.name) ? 3 : r.last >= 1000 ? 0 : 2 };
  }
  function wire() {
    const body = $("#dpGlobe .gbbody");
    body.addEventListener("click", e => {
      const c = e.target.closest(".gbcell"); if (!c || e.target.closest(".gbdet")) return;
      const s = c.dataset.k.slice(3), r = G.data && G.data.groups.flatMap(g => g.rows).find(x => x.s === s && !x.miss); if (r) openDet(c, r, "gb", true);
    });
    body.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("gbcell")) { e.preventDefault(); e.target.click(); } });
    const ov = $("#dpOverview");
    ov.addEventListener("click", e => {
      const c = e.target.closest(".wdcell"); if (!c || e.target.closest(".gbdet")) return;
      const r = wdRow(c.dataset.s); if (!r) return; const d = openDet(c, r, "wd", true); WD = d ? r.s : "";
    });
    ov.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("wdcell")) { e.preventDefault(); e.target.click(); } });
    /* the 國際行情 grid is rewritten on every refresh: an opened card opens again */
    document.addEventListener("twwd:paint", () => { if (!WD) return; const c = $(`#dpOverview .wdcell[data-s="${CSS.escape(WD)}"]`), r = wdRow(WD); if (c && r) openDet(c, r, "wd", false); else WD = ""; });
  }
  /* on a refresh the opened card's panel is redrawn in place */
  function refreshDet() {
    $$("#dpGlobe .gbdet").forEach(det => { const r = G.data && G.data.groups.flatMap(g => g.rows).find(x => x.s === det.dataset.s && !x.miss), c = r && $(`#dpGlobe .gbcell[data-k="gb:${CSS.escape(r.s)}"]`); if (r && c) openDet(c, r, "gb", false); });
  }

  function init() {
    A = window.TWDash && window.TWDash.api; if (!A) return;
    const panel = $("#dpGlobe"); if (!panel) return;
    build(panel); wire();
    document.addEventListener("twdash:tab", e => {
      if (e.detail !== "dpGlobe") return;
      A.segMark && A.segMark($(".gbc", panel));
      if (!G.data || G.key !== G.c + ":" + G.r) load(true);
      else { setTimeout(() => lines($(".gbbody", panel)), 60); load(false); }
    });
    document.addEventListener("visibilitychange", () => { if (!document.hidden && A.tabNow() === "dpGlobe") load(false); });
    if (A.tabNow() === "dpGlobe") load(true);
  }
  if (window.TWDash && window.TWDash.api) init(); else document.addEventListener("twdash:ready", init, { once: true });
})();
