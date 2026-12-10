  /* ---------------- 復盤 → 命中率 ---------------- */
  const logCard = () => $("#dpRev .xlog");
  const logBox = () => $("#dpRev .xlogbody");
  const logShown = () => { const c = logCard(); return !!c && !c.hidden && A.tabNow() === "dpRev"; };
  function mountLog() {
    const rev = document.getElementById("dpRev"); if (!rev) return;
    const card = document.createElement("div"); card.className = "dcard xlog";
    card.innerHTML = `<div class="xlogbody"></div>`;
    rev.appendChild(card);
    buildLog(); paintLog();
    document.addEventListener("twdash:revopen", () => paintLog());
  }

