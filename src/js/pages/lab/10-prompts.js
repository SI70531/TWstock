  /* ================= 提示詞（12 個，帶入本頁資料） ================= */
  function ohlcv(code, n) { const h = A.HIST.get(code) || {}, cs = (h.cs || []).slice(-n); return cs.length ? "date,open,high,low,close,volume_lots\n" + cs.map(c => [iso(c[0]), ...c.slice(1)].join(",")).join("\n") : ""; }
  function holdText() { const { rows, cash, total } = holdRows(); return rows.length ? rows.map(r => `${r.code} ${r.name}：${r.shares} 股，成本 ${Math.round(r.cost)} 元，市值 ${ok(r.mv) ? Math.round(r.mv) : "未知"} 元，權重 ${ok(r.w) ? r.w.toFixed(1) : "?"}%，產業 ${r.ind}`).join("\n") + `\n現金：${cash} 元；總資產約 ${Math.round(total)} 元` : ""; }
  function tradesText() { const T = get(K.trades, []).slice(-20); return T.length ? "進場日,出場日,代號,股數,進場價,出場價,原定停損,照計畫,理由,心得\n" + T.map(t => TCOLS.map(([k]) => csvCell(t[k])).join(",")).join("\n") : ""; }
  const P12 = [
    ["交易點子產生器", (c, n, d) => `請根據我提供的 ${n}（${c}）及以下行情資料（資料日期 ${d}），提出 5 個值得進一步研究的交易情境。\n\n每個情境列出觸發條件、參考進場區間、目標區間、失效條件與風險報酬計算，並解釋技術面與基本面的支持理由。\n\n資料不足時先列出缺口，不要捏造價格、即時行情或勝率。區分已知事實、假設與待驗證項目。`],
    ["自動化技術分析師", (c, n, d) => `請分析 ${n}（${c}）的日線與週線。使用我提供的 OHLCV 資料（到 ${d}），整理支撐、壓力、趨勢線、移動平均線與動能指標。\n\n分別建立偏多、盤整與偏空情境，說明各情境成立條件、失效條件與需要追蹤的訊號。\n\n請展示判斷依據；若資料無法支持某項指標，就標示無法計算，不要把情境分析當成確定預測。`],
    ["新聞轉交易研究", (c, n) => `請整理 ${n}（${c}）的［貼上新聞內容或來源連結］，逐項列出事件日期、消息來源與已確認事實。\n\n分析可能的短期與長期影響，區分市場已知資訊與新增資訊，並列出利多、利空及可能推翻判斷的後續事件。\n\n不要在缺乏依據時預測漲跌幅。若無法讀取來源或取得最新消息，請直說並向我索取原文。`],
    ["交易策略回測分析師", (c, n) => { const b = BTLAST && BTLAST.code === c ? `${STRATS[BTLAST.strat].name}，參數 ${JSON.stringify(BTLAST.prm)}，停損 ${BTLAST.stop}%` : "［策略規則］"; return `請協助回測 ${b}，標的是 ${n}（${c}），期間為［起迄日期］。先確認進出場、部位、交易成本（手續費 ${prefs().fee}%×${prefs().disc} 折、證交稅 ${taxOf(c)}%）與滑價假設。\n\n若可執行並取得資料，請列出勝率、獲利因子、最大回撤、交易次數與平均報酬，並提供可重現的程式與資料來源。\n\n若不能實際執行，只提供回測程式與步驟，不要編造績效。請檢查前視偏誤、過度擬合及樣本外表現。`; }],
    ["投資組合風險管理", () => `請分析我的組合：\n${holdText() || "［股票代號、配置比例、現金比例］"}\n我的投資期間是［期間］，可承受的損失是總資產的 ${prefs().tol}%。\n\n檢查產業、區域、幣別及單一標的集中度，並指出可能的共同風險因子。相關性若需要資料，先告訴我所需期間與頻率。\n\n建立市場下跌 20% 的壓力測試假設，說明限制，再比較不同再平衡方案的風險、成本與取捨，不保證避開虧損。`],
    ["交易日誌分析師", () => `請檢視我最近 20 筆交易：\n${tradesText() || "［進出場時間、價格、部位、成本、結果及當時理由］"}\n\n找出重複錯誤、未遵守規則的情況、錯失機會與可能的行為偏誤。把紀錄能證明的事，和你的推測分開。\n\n最後提出 3 條可執行、可追蹤的個人交易規則，附上檢核方式。樣本不足時請明確提醒，不要宣稱一定能提高獲利。`],
    ["財報與基本面研究員", (c, n) => `請根據 ${n}（${c}）的［公司財報／年報／法說會資料］，分析營收、毛利率、營業利益、現金流、負債與股本變化。\n\n比較［指定期間］的趨勢，列出成長來源、一次性項目、潛在風險與需要追問管理層的問題。每個重要數字註明來源與期間。\n\n若涉及估值，請列出假設、同業可比性的限制與敏感度；不要自行補上缺失財務數據。`],
    ["投資論點反方審查", (c, n) => `這是我的投資論點：［貼上內容］（標的：${n} ${c}）。請擔任反方研究員，檢查前提、證據、估值假設及我可能忽略的風險。\n\n列出最有力的反對理由、可能的替代解釋，以及哪些新資訊會讓原論點失效。不要為了反對而捏造問題。\n\n最後整理一份追蹤清單：要觀察的指標、查證來源、更新頻率與重新評估條件。資訊不足就先提出問題。`],
    ["同業估值比較", (c, n) => `請根據［${get(K.peers, c)}］與我提供的［財報、股價及日期］，比較同業的營收成長、利潤率、負債與估值。\n\n選擇適合該產業的估值指標，說明各公司的商業模式、會計口徑與成長階段是否可比。不要只因本益比較低就判定便宜。\n\n用表格呈現數據來源、計算方式及缺失資料，列出估值差異的可能原因與需要進一步查證的問題。`],
    ["財報情境與敏感度分析", (c, n) => `請根據 ${n}（${c}）的［公司資料］建立保守、基準、樂觀三種情境，列出營收成長、利潤率、資本支出與折現假設。\n\n比較不同假設對現金流與估值範圍的影響，找出最敏感的變數，並說明假設的依據與限制。\n\n若無法執行計算，提供可重現的公式與步驟，不要捏造結果。情境不是價格預測，也不要替三種情境隨意指定機率。`],
    ["事件追蹤與研究日曆", () => `請依［持股／觀察名單：${get(K.hold, []).map(h => h.code).join("、") || "請填入"}］與［指定期間］，整理需要追蹤的財報、法說會、產品發布、股東會及重要產業事件。\n\n每項註明日期、官方來源、要驗證的投資假設，以及事件前後應更新的資料。找不到已確認日期時請標示待確認。\n\n建立每週檢查清單，區分事實更新與市場猜測。不要把事件必然解讀為利多，也不要在沒有證據時預測價格反應。`],
    ["研究資料查核員", () => `請檢查這份投資研究：［貼上內容與來源］。逐項核對重要數字、日期、單位、財報期間與引用來源。\n\n找出過期資料、前後矛盾、未支持的推論，以及把相關性當成因果的地方。將結果分成已核實、待核實與有誤三類。\n\n能讀取來源時附上可核對的出處；不能讀取就向我索取原文。最後列出修正清單，不要把未查到資料當成已證明錯誤。`],
  ];
  function viewPrompt() {
    const i = +get("twlab-pi", 1);
    return `<div class="dcard lrise"><h3>研究提示詞</h3>
      <div class="chips lpchips">${P12.map((p, k) => `<button type="button" class="chip" data-act="ppick" data-i="${k}" aria-pressed="${k === i}">${k + 1}. ${p[0]}</button>`).join("")}</div>
      <div class="lform"><label>股票 <input class="in lpcode" value="${A.esc(A.code())}" inputmode="numeric"></label><label class="lcheck"><input type="checkbox" class="lpdata" checked><span>附上本頁已讀取的資料（OHLCV、技術數據、基本面）</span></label></div>
      <textarea class="in lptext" rows="16" aria-label="提示詞"></textarea>
      <div class="lform"><button type="button" class="aigo" data-act="pcopy">複製</button><span class="sub lmsg"></span></div>
      ${note("提示詞來自 Denghao 的貼文（研究輔助用途｜資料需查證｜不保證獲利）。方括號［］是需要你自己貼上的內容。複製後貼到 Claude 使用。")}</div>`;
  }
  async function paintPrompt() {
    const ta = $(".lptext"); if (!ta) return;
    const i = +get("twlab-pi", 1), code = ($(".lpcode").value || A.code()).trim(), s = A.DB.by.get(code), name = s ? s.name : code, d = A.DB.date ? iso(A.DB.date) : "";
    let text = P12[i][1](code, name, d);
    if ($(".lpdata").checked && s && [0, 1, 2, 6, 7, 9].includes(i)) {
      if (!A.HIST.get(code)) { $(".lmsg").textContent = "讀取這檔的日線…"; await A.loadHist(code); await A.loadFund(); $(".lmsg").textContent = ""; }
      const F = A.facts(code), csv = ohlcv(code, i === 1 ? 140 : 60);
      text += `\n\n---\n以下是 TWstock 從臺灣證券交易所公開資料整理的數據（資料日期 ${d}，${A.DB.live ? "收盤資料" : "讀不到資料"}；未經你驗證）：\n` + (F ? "技術與基本面摘要（JSON）：\n" + JSON.stringify(F) + "\n" : "") + (csv ? `\n日線 OHLCV（成交量單位：張）：\n${csv}` : "");
    }
    ta.value = text;
  }

