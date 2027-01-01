/* TWstock: 中文 / English. The page is written in Chinese; in English mode every text node, placeholder, label and title whose whole text is in
   the table below is swapped for its English, and a watcher does the same for whatever the page draws later. Text built from data
   (company names, news, announcements, AI analysis) stays as it is. The choice is kept per account like the other settings. */
(function () {
  "use strict";
  const KEY = "twi18n-lang";
  const lang = (() => { try { const v = JSON.parse(localStorage.getItem(KEY) || '"zh"'); return v === "en" ? "en" : "zh"; } catch (e) { return "zh"; } })();
  const D = {
    /* front page */
    "盤前到收盤，": "From pre-market to close,", "台股的一天都在這裡": "Taiwan stocks, all in one place", "大盤、個股、籌碼、產業和你的持股損益放在同一個網站，手機、平板和電腦登入後都一樣。": "Indices, stocks, chips, industries and your own P&L on one site, the same on phone, tablet and computer.", "註冊": "Sign up", "登入": "Sign in", "從早到晚，每個時段看什麼": "What to read, hour by hour", "整理夜盤、美股和新聞，列出今天開盤與收盤的方向判斷。": "Night session, US market and news, with a call on today's open and close.", "指數、自選股和持股損益跟著市場更新，到價會提醒。": "Indices, watchlists and P&L follow the market, with price alerts.", "用當天的盤勢，判斷下一個交易日的開盤方向。": "Uses today's session to call the next open.", "法人買賣超、強弱產業和當天的成交重點。": "Institutional flows, strong and weak industries, and what traded most.", "把一週的走勢和法人動向整理成一頁。": "The week's moves and institutional flows on one page.", "即時行情": "Live quotes", "週六": "Sat", "今天的市場": "Today's market", "漲跌家數": "Advancers and decliners", "成交量前 5": "Top 5 by volume", "登入後可以用的": "What you get after signing in", "K 線與指標": "Charts and indicators", "均線、布林通道、KD、MACD、RSI，可以畫趨勢線，也可以在圖上拉到價提醒。": "Moving averages, Bollinger bands, KD, MACD and RSI, with trend lines and price alerts on the chart.", "輸入股數和總成本，直接算出扣掉手續費和證交稅後的損益。": "Enter shares and total cost to see P&L after fees and tax.", "法人、融資融券、當沖、借券和外資持股的排行。": "Rankings of institutional flows, margin, day trades, lending and foreign holdings.", "產業熱力圖、輪動和估值比較，看得出資金往哪裡走。": "Heat map, rotation and valuation show where money is going.", "用虛擬部位下單，損益的算法和真的持股一樣。": "Trade virtual positions, with P&L worked out the same way as real ones.", "除權息、股東會、營收公布期限和休市日。": "Ex-dividend dates, shareholder meetings, revenue deadlines and market holidays.", "資料來源：證交所、櫃買中心、期交所、Yahoo 股市、鉅亨網": "Data: TWSE, TPEx, TAIFEX, Yahoo, cnyes", "回首頁": "Back to front page",
    /* pages and navigation */
    "當沖": "Day trades", "借券": "Lending", "即時報價": "Live quotes", "證交所資料": "TWSE data",
    "總覽": "Overview", "他國股市概況": "World markets", "籌碼": "Flows", "產業": "Sectors", "股票": "Stocks", "持股與損益": "Holdings & P/L", "分析": "Analysis", "復盤": "Review",
    "市場日曆": "Calendar", "ETF": "ETF", "期權": "Derivatives", "新股與可轉債": "IPOs & CBs", "個股分析": "Stock", "最近瀏覽": "Recently viewed", "台股研究": "Taiwan stock research",
    "搜尋": "Search", "設定": "Settings", "跳到主要內容": "Skip to main content", "大盤與個股": "Market and stocks", "正在讀取證交所公開資料…": "Reading TWSE open data…",
    "價格提醒": "Price alerts", "自選股": "Watchlist", "自選": "Watch", "鍵盤快捷鍵": "Keyboard shortcuts", "研究室": "Lab",
    /* common words */
    "載入中…": "Loading…", "載入中": "Loading", "讀取中…": "Loading…", "讀不到資料。": "No data.", "讀不到資料": "No data", "讀不到": "Unavailable", "沒有資料。": "No data.", "沒有資料": "No data",
    "取消": "Cancel", "關閉": "Close", "確定": "OK", "套用": "Apply", "移除": "Remove", "加入": "Add", "新增": "Add", "清除": "Clear", "完成": "Done", "下載": "Download", "收起": "Collapse",
    "顯示更多": "Show more", "再試一次": "Try again", "重新嘗試": "Retry", "重新計算": "Recalculate", "計算中": "Calculating", "計算": "Calculate", "查詢": "Search", "選擇": "Select", "開啟": "Open",
    "複製": "Copy", "複製代號": "Copy code", "分享": "Share", "全部": "All", "我的": "Mine", "今天": "Today", "列表": "List", "月曆": "Month", "預設值": "Defaults", "排序": "Sort", "名稱": "Name",
    "代號": "Code", "日期": "Date", "時間": "Time", "月份": "Month", "期間": "Period", "區間": "Range", "來源": "Source", "說明": "Help", "顯示": "Display", "帳號": "Account", "即時": "Live", "夜盤": "Night",
    "這是什麼": "What is this", "怎麼看": "How to read it", "看個股 →": "Open stock →", "數量": "Qty", "金額": "Amount", "比例": "Share",
    /* market words */
    "加權指數": "TAIEX", "加權": "TAIEX", "台指期": "TX", "櫃買指數": "TPEx index", "電子期": "Electronics fut.", "開盤": "Open", "收盤": "Close", "最高": "High", "最低": "Low", "昨收": "Prev close",
    "成交": "Last", "成交價": "Price", "成交量": "Volume", "成交金額": "Turnover", "漲跌": "Change", "漲跌幅": "Change %", "張": "lots", "股價": "Price",
    "漲停": "Limit↑", "跌停": "Limit↓", "單量": "Last qty", "總量": "Total vol.", "現價": "Price", "市值": "Value", "損益": "P/L", "成本": "Cost", "報酬": "Return", "報酬率": "Return", "均價": "Avg. price",
    "股數": "Shares", "商品": "Security", "價格": "Price", "市價": "Market", "現金": "Cash", "今日損益": "Today's P/L", "總市值": "Market value", "預估損益": "Est. P/L", "權重": "Weight",
    "法人": "Institutions", "外資": "Foreign", "投信": "Trusts", "自營商": "Dealers", "合計": "Total", "三大法人買賣超": "Institutional net buy/sell", "融資融券": "Margin & short",
    "融資餘額": "Margin balance", "融券餘額": "Short balance", "券資比": "Short/margin", "本益比": "P/E", "殖利率": "Yield", "股價淨值比": "P/B", "殖利率 %": "Yield %", "營收年增 %": "Revenue YoY %",
    "產業配置": "Sector weights", "前十大持股": "Top 10 holdings", "配息紀錄": "Dividends", "預估淨值": "Est. NAV", "股東人數": "Holders", "千張大戶持股": "1,000+ lot holders", "400 張以上": "400+ lots",
    "千張大戶人數": "1,000+ lot holders (count)", "10 張以下散戶": "Under 10 lots",
    /* the stock page */
    "深度資料": "In depth", "盤中": "Intraday", "財報": "Financials", "董監與內部人": "Insiders", "權證": "Warrants", "最佳五檔": "Order book", "委買量": "Bid qty", "買價": "Bid", "賣價": "Ask",
    "委賣量": "Ask qty", "五檔合計（張）": "Five levels (lots)", "內外盤": "Buy / sell volume", "分價量表": "Volume by price", "清除記錄": "Clear record", "趨勢圖": "Trends", "損益表": "Income statement",
    "資產負債表": "Balance sheet", "現金流量表": "Cash flow", "毛利率": "Gross margin", "營業利益率": "Operating margin", "負債比": "Debt ratio", "流動比": "Current ratio",
    "單位：億元": "Unit: NT$100m", "集保大戶週變化": "Major holders, weekly", "董監經理人持股": "Directors & officers", "占已發行股數": "Of shares issued", "設質（質押）": "Pledged", "質押比": "Pledge ratio",
    "內部人持股轉讓事前申報": "Insider transfer filings", "庫藏股": "Treasury shares", "庫藏股買回決議": "Buy-back decisions", "法說會": "Investor conferences", "最近的重大訊息": "Recent announcements",
    "公開資訊觀測站": "MOPS", "1分": "1m", "5分": "5m", "15分": "15m", "30分": "30m", "60分": "60m", "還原權息": "Adjusted", "均線": "MA", "布林通道": "Bollinger",
    "更多指標": "More indicators", "技術指標": "Indicators", "趨勢線": "Trend line", "提醒線": "Alert line", "畫線": "Draw", "指標": "Indicator", "週期": "Period", "紅漲綠跌；均線：": "Red up, green down; MAs:",
    "拖曳平移・滾輪縮放・雙擊還原": "Drag to pan · scroll to zoom · double-click to reset", "分析團隊": "Analyst team", "開始分析": "Analyze", "提問": "Ask", "問": "Ask", "股權分散": "Shareholding",
    "本益比河流圖": "P/E river", "財報速覽": "Financials at a glance", "技術面快照": "Technical snapshot", "基本面與籌碼": "Fundamentals & flows", "新聞與公告": "News & filings", "公告": "Filings",
    "加入自選股": "Add to watchlist", "移出自選股": "Remove from watchlist", "股利與填息": "Dividends & recovery", "計算填息天數": "Count recovery days", "讀取近 5 年除權息": "Load 5 years of dividends",
    "關鍵點位": "Key levels", "下單建議": "Order idea", "進場時機": "Entry", "價位區間": "Price range", "不要進場的情況": "When not to enter", "接下來要盯的事": "What to watch",
    /* lists and tools */
    "選股器": "Screener", "自訂公式": "Custom formula", "清除目前條件": "Clear filters", "月營收排行": "Monthly revenue ranking", "族群／概念股": "Themes", "讀取技術資料": "Load technical data",
    "漲幅排行": "Top gainers", "跌幅排行": "Top losers", "成交量前 10": "Top 10 by volume", "漲停／跌停": "Limit up / down", "法人買賣超排行": "Institutional ranking", "法人連續買賣超": "Institutional streaks",
    "注意股・處置股": "Watch & disposition lists", "期貨籌碼": "Futures positioning", "國際行情": "World markets", "美股與國際": "US & world", "類股熱力圖": "Sector heat map", "產業輪動": "Sector rotation",
    "產業強弱排行": "Sector strength", "融資融券增減排行": "Margin changes", "大盤籌碼溫度": "Market temperature", "站上月線／季線的比例": "Above 20 / 60-day MA",
    "收盤摘要": "Closing summary", "週回顧": "Weekly review", "盤前分析": "Pre-market", "盤中分析": "Midday", "產生": "Generate", "盤前預測對帳": "Pre-market calls checked",
    "判斷命中率": "Hit rate", "更新對照結果": "Update results", "策略回測": "Backtest", "回測": "Run", "交易次數": "Trades", "勝率": "Win rate", "獲利因子": "Profit factor", "最大回撤": "Max drawdown",
    "平均每筆": "Average trade", "累積報酬": "Cumulative return", "買進持有": "Buy & hold", "時光機": "Time machine", "損益日曆": "P/L calendar", "同業估值比較": "Peer valuation",
    /* holdings and practice trading */
    "模擬交易": "Paper trading", "持股": "Holdings", "下單": "Order", "委託方式": "Order type", "限價（當日有效）": "Limit (day)", "停損（觸價後市價）": "Stop (market when hit)",
    "模擬買進": "Buy", "模擬賣出": "Sell", "委託中": "Open orders", "目前部位": "Positions", "交易統計": "Statistics", "成交與帳戶紀錄": "Fills & account log", "重設的起始資金": "Starting cash on reset",
    "按住重設帳戶": "Hold to reset", "帳戶淨值": "Equity", "總報酬": "Total return", "現金（可用）": "Cash (free)", "賣出…": "Sell…", "已實現損益": "Realized P/L", "賣出筆數": "Sells",
    "平均獲利": "Avg. win", "平均虧損": "Avg. loss", "最大回落": "Max drawdown", "領到股利": "Dividends received", "累計手續費與稅": "Fees and tax", "限價": "Limit", "停損": "Stop", "觸發價": "Trigger",
    "我的預估股息": "My expected dividends", "預估年股息": "Est. annual dividends", "還沒有持股": "No holdings yet", "總成本（元）": "Total cost (NT$)", "新增／更新": "Add / update",
    "漲到": "Rises to", "跌到": "Falls to", "還沒有自選股。": "No stocks in the watchlist.",
    /* new menus */
    "ETF 一覽": "All ETFs", "期貨": "Futures", "選擇權": "Options", "權證搜尋": "Warrant search", "新股申購": "IPO lottery", "可轉債": "Convertible bonds", "結算價": "Settlement", "未平倉": "Open interest",
    "盤後收盤": "After-hours close", "未平倉 P/C": "OI put/call", "成交量 P/C": "Volume put/call", "臺指選擇權未平倉分布": "TAIEX options open interest", "買權最大未平倉（壓力）": "Largest call OI (resistance)",
    "賣權最大未平倉（支撐）": "Largest put OI (support)", "履約價": "Strike", "買權未平倉": "Call OI", "賣權未平倉": "Put OI", "標的股票": "Underlying", "申購中與即將開始": "Open and upcoming",
    "今天沒有可以申購的新股。": "No offering is open today.", "近期抽籤": "Recent lotteries", "可轉換公司債": "Convertible bonds", "標的": "Underlying", "轉換價": "Conversion price", "標的股價": "Stock price",
    "賣回日": "Put date", "股票型": "Equity", "債券型": "Bond", "槓桿反向": "Leveraged / inverse", "期貨商品": "Futures-based", "臺股期貨": "TAIEX futures", "小型臺指": "Mini TAIEX", "微型臺指": "Micro TAIEX",
    "電子期貨": "Electronics futures", "金融期貨": "Finance futures", "非金電期貨": "Non-fin/elec futures", "櫃買期貨": "TPEx futures", "臺灣永續期貨": "Taiwan ESG futures",
    /* settings */
    "按住登出": "Hold to sign out", "登入碼": "Login code", "備份與清除": "Backup and reset", "下載備份": "Download backup", "選擇備份檔還原": "Restore from a file", "確認還原": "Confirm restore",
    "還原同步前的資料": "Undo the last sync", "按住清除本機資料": "Hold to clear this device", "資料與外觀": "Data and look", "分頁怎麼用": "Using the pages",
  };
  /* placeholders and labels */
  const P = {
    "代號或名稱": "Code or name", "搜尋 Ctrl K：股票或頁面": "Search Ctrl K: stocks or pages", "設定": "Settings", "分頁": "Sections", "深度資料分頁": "In-depth sections", "例如 1000": "e.g. 1000",
    "價格": "Price", "債券或公司": "Bond or company", "搜尋指標，例如 RSI、布林、ATR…": "Search indicators, e.g. RSI, Bollinger, ATR…",
  };
  /* one-character words are only swapped where they are labels: the chart's period buttons and the statements' quarter / year switch */
  const SCOPED = [[".civs, .ixdhead", { "日": "D", "週": "W", "月": "M" }], [".dfv", { "季": "Quarterly", "年": "Annual" }]];
  const T = Object.assign({}, D, P);
  const zhMark = /[一-鿿]/, zhAll = /[一-鿿]/g;
  const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE"]);
  /* names of companies and funds are data, not text: they keep their Chinese */
  const NAMES = ".tp b, .nm, .sbev b, .instrow b, .sb-row b, .tkr b, .mstrip b, .stname, .sbname, [data-name], .gbname";
  /* a number followed by a unit */
  const UNITS = [["張", "lots"], ["檔", "stocks"], ["億元", "NT$100m"], ["億", "×100m"], ["萬", "×10k"], ["元", "NT$"], ["天", "days"], ["筆", "trades"], ["次", "times"], ["人", "holders"], ["倍", "x"], ["點", "pts"], ["股", "shares"], ["個", ""], ["分", "min"], ["日", "d"], ["週", "w"], ["季", "Q"], ["年", "y"]];
  const PUNCT = [[/：/g, ": "], [/（/g, " ("], [/）/g, ") "], [/，/g, ", "], [/、/g, ", "], [/。/g, ". "], [/；/g, "; "], [/！/g, "! "], [/？/g, "? "], [/「|」|『|』/g, '"'], [/・/g, " · "], [/＋/g, "+"], [/－/g, "-"], [/＝/g, "="], [/＼/g, "\\"], [/～/g, "~"], [/　/g, " "]];
  let FR = null;   /* the fragment table: longest first */
  function buildFragments(map) {
    const keys = Object.keys(map).filter(k => k.length >= 2 && zhMark.test(k)).sort((a, b) => b.length - a.length);
    const esc = k => k.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
    FR = { map, re: keys.length ? new RegExp(keys.map(esc).join("|"), "g") : null };
  }
  function tidy(t) {
    PUNCT.forEach(([r, x]) => { t = t.replace(r, x); });
    return t.replace(/(\d)\s*(張|檔|億元|億|萬|元|天|筆|次|人|倍|點|股|個|分|日|週|季|年)/g, (m, n, u) => { const e = UNITS.find(x => x[0] === u); return n + (e && e[1] ? " " + e[1] : ""); })
      .replace(/\s{2,}/g, " ").replace(/\s+([,.;:!?)])/g, "$1").replace(/\(\s+/g, "(").replace(/\s*\.\s*(?=[A-Za-z])/g, ". ").trim();
  }
  function translate(core) {
    if (!zhMark.test(core)) return core;
    const ex = D[core]; if (ex != null) return ex;
    if (!FR || !FR.re) return core;
    core = core.replace(/高(?=\s*[\d-])/g, "High ").replace(/低(?=\s*[\d-])/g, "Low ").replace(/(\d)\s*張/g, "$1 lots");
    const whole = FR.map[core]; if (whole != null) return whole;
    FR.re.lastIndex = 0;
    let hit = false;
    let out = core.replace(FR.re, m => { hit = true; const e = FR.map[m]; return e === "" ? " " : " " + e + " "; });
    if (!hit) { const t = tidy(core); return t !== core && zhMark.test(core) && !zhMark.test(t) ? t : core; }
    out = tidy(out);
    /* mostly untranslated (news, AI text, names): leave the original rather than a half-translated mix */
    const before = (core.match(zhAll) || []).length, after = (out.match(zhAll) || []).length;
    return after > before * 0.35 ? core : out;
  }
  function swapText(n) {
    const v = n.nodeValue; if (!v || !zhMark.test(v)) return;
    const t = v.trim(); if (!t) return;
    let e = D[t];
    if (e == null && t.length === 1) { const p = n.parentNode; for (const [sel, m] of SCOPED) if (m[t] != null && p && p.closest && p.closest(sel)) { e = m[t]; break; } }
    if (e == null) { const p = n.parentNode; if (p && p.closest && p.closest(NAMES)) return; e = translate(t); }
    if (e === t) return;
    n.nodeValue = v.replace(t, e);
  }
  function swapAttrs(el) {
    for (const a of ["placeholder", "aria-label", "title", "alt"]) { const v = el.getAttribute && el.getAttribute(a); if (v && zhMark.test(v)) { const e = P[v.trim()] != null ? P[v.trim()] : translate(v.trim()); if (e !== v.trim()) el.setAttribute(a, e); } }
    if (el.tagName === "OPTION" && zhMark.test(el.textContent)) { const t = el.textContent.trim(), e = D[t] != null ? D[t] : translate(t); if (e !== t) el.textContent = e; }
  }
  const inSkip = n => { for (let p = n; p; p = p.parentNode) if (p.nodeType === 1 && (SKIP.has(p.nodeName) || p.hasAttribute("data-noi18n"))) return true; return false; };
  function walk(root) {
    if (!root || inSkip(root.nodeType === 1 ? root : root.parentNode)) return;
    if (root.nodeType === 3) { swapText(root); return; }
    if (root.nodeType !== 1) return;
    swapAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => (n.nodeType === 1 && (SKIP.has(n.nodeName) || n.hasAttribute("data-noi18n")) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) swapText(n); else swapAttrs(n); }
  }
  function button() {
    const set = document.querySelector(".tbset"); if (!set) return false;
    if (document.querySelector(".tblang")) return true;
    const b = document.createElement("button"); b.type = "button"; b.className = "thbtn tblang"; b.setAttribute("data-noi18n", "");
    b.textContent = lang === "en" ? "中" : "EN"; b.title = lang === "en" ? "切換成中文" : "Switch to English"; b.setAttribute("aria-label", b.title); b.lang = lang === "en" ? "zh-Hant" : "en";
    b.addEventListener("click", () => { try { localStorage.setItem(KEY, JSON.stringify(lang === "en" ? "zh" : "en")); } catch (e) {} location.reload(); });
    set.before(b); return true;
  }
  (function place() { if (!button()) setTimeout(place, 400); })();
  window.TWi18n = { lang, t: s => (lang === "en" ? translate(String(s)) : s) };
  if (lang !== "en") return;
  document.documentElement.lang = "en";
  let queue = new Set(), raf = 0;
  const flush = () => { raf = 0; const q = queue; queue = new Set(); q.forEach(n => { if (n.isConnected) walk(n); }); document.title = D[document.title] || translate(document.title); };
  const mo = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === "characterData") queue.add(m.target);
      else if (m.type === "attributes") queue.add(m.target);
      else m.addedNodes.forEach(n => queue.add(n));
    }
    if (!raf) raf = requestAnimationFrame(flush);
  });
  const start = () => {
    walk(document.body); flush();
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "aria-label", "title"] });
    /* the phrase table is a separate file, read only in English mode; the page is walked again when it arrives */
    TWDom.fetch("assets/en.json").then(r => (r.ok ? r.json() : {})).then(map => { buildFragments(map); walk(document.body); flush(); }).catch(() => {});
  };
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
