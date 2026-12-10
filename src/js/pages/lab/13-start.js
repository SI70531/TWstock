  /* ---------------- start (twmain dispatches twdash:ready once its helpers exist) ---------------- */
  document.addEventListener("twdash:ready", () => {
    A = window.TWDash && window.TWDash.api; if (!A || !box()) return;
    bind();
    const t = get(K.tool, ""); t ? openTool(t) : menu();
    const det = box().closest("details");
    if (det) det.addEventListener("toggle", () => { if (det.open) { requestAnimationFrame(() => drawIn(box())); if (TOOL === "hold") paintHold(); } });
  });
  document.addEventListener("twdash:list", () => { if (TOOL === "hold") paintHold(); });
})();
