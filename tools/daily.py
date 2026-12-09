"""Builds the files the page reads from the `daily` branch (the "Daily data" workflow runs it every trading-day evening and on Saturday):
     w/<code>.json   every warrant on one underlying stock (TWSE and TPEx warrant basics, with the day's trading)
     e/<code>.json   every ETF's units outstanding and NAV, one row per trading day from the first day this ran (TWSE's ETF NAV list)
     h/<code>.json   the 集保 (TDCC) shareholding summary of one stock, one row per week, kept from the first week this ran
                     (TDCC's open data only has the latest week, so the history grows by one week at a time)
     m/conf.json     法人說明會 (investor conferences) announced in the daily material-information list, past year and ahead
     m/buyback.json  board decisions to buy back the company's own shares (庫藏股), past three years
     n/<code>.json   one stock's recent material announcements (subject only, up to 40, past 180 days)
                     (TWSE / TPEx open data: the material-information list covers only the latest day, so all three grow day by day)
     meta.json       when each part was last written
Usage: python3 tools/daily.py <output folder>   (the folder holds the previous run's files; they are updated in place)"""
import csv, io, json, os, ssl, sys, time, urllib.request

CTX = ssl.create_default_context()
CTX.verify_flags &= ~getattr(ssl, "VERIFY_X509_STRICT", 0)   # certificates are still checked; TWSE's lacks a key identifier that Python 3.13's strict mode wants

UA = {"User-Agent": "Mozilla/5.0 (compatible; TWstock data job)", "Accept": "application/json, text/csv, */*"}


def get(url, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120, context=CTX) as r:
                return r.read().decode("utf-8-sig")
        except Exception as e:
            err = e
            time.sleep(5 * (i + 1))
    raise err


def js(url):
    return json.loads(get(url))


def num(v):
    try:
        return float(str(v).replace(",", "").strip())
    except ValueError:
        return None


def ymd(roc):
    s = "".join(ch for ch in str(roc) if ch.isdigit())
    if len(s) == 7:
        return str(int(s[:3]) + 1911) + s[3:]
    return s if len(s) == 8 else ""


def write(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))


def names():
    """stock name -> code for every listed, OTC and emerging stock (a warrant names its underlying, not its code)"""
    out = {}
    for r in js("https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL"):
        out[str(r.get("Name", "")).strip()] = str(r.get("Code", "")).strip()
    for u in ("https://www.tpex.org.tw/openapi/v1/tpex_mainboard_daily_close_quotes", "https://www.tpex.org.tw/openapi/v1/tpex_esb_latest_statistics"):
        try:
            for r in js(u):
                out.setdefault(str(r.get("CompanyName", "")).strip(), str(r.get("SecuritiesCompanyCode", "")).strip())
        except Exception as e:
            print("names:", u, e)
    return {k: v for k, v in out.items() if k and v}


def warrants(root):
    nm = names()
    trade = {}
    try:
        for r in js("https://openapi.twse.com.tw/v1/opendata/t187ap42_L"):
            v, n = num(r.get("成交金額")), num(r.get("成交張數"))
            trade[str(r.get("權證代號", "")).strip()] = (n or 0, v or 0, round(v / n, 2) if v and n else None)
    except Exception as e:
        print("twse warrant trades:", e)
    under = {}
    try:
        for r in js("https://www.tpex.org.tw/openapi/v1/tpex_warrant_daily_quts"):
            c = str(r.get("Code", "")).strip()
            trade[c] = (num(r.get("TradeVol.")) or 0, num(r.get("TradeValue")) or 0, num(r.get("Close")))
            if r.get("UnderlyingStockCode"):
                under[c] = str(r["UnderlyingStockCode"]).strip()
    except Exception as e:
        print("tpex warrant trades:", e)
    by = {}
    for mkt, url in (("tse", "https://openapi.twse.com.tw/v1/opendata/t187ap37_L"), ("otc", "https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap37_O")):
        try:
            rows = js(url)
        except Exception as e:
            print("warrants", mkt, e)
            continue
        for r in rows:
            c = str(r.get("權證代號", "")).strip()
            u = under.get(c) or nm.get(str(r.get("標的證券/指數", "")).strip())
            if not c or not u:
                continue
            vol, val, px = trade.get(c, (0, 0, None))
            by.setdefault(u, []).append([c, str(r.get("權證簡稱", "")).strip(), "P" if "售" in str(r.get("權證類型", "")) else "C", str(r.get("類別", "")).strip(),
                                         ymd(r.get("最後交易日")), num(r.get("最新履約價格(元)/履約指數")), num(r.get("最新標的履約配發數量(每仟單位權證)")),
                                         num(r.get("發行單位數量(仟單位)")), mkt, vol, val, px, num(r.get("最新上限價格(元)/上限指數")) or None, num(r.get("最新下限價格(元)/下限指數")) or None])
    if not by:
        raise SystemExit("no warrants read")
    wdir = os.path.join(root, "w")
    os.makedirs(wdir, exist_ok=True)
    for f in os.listdir(wdir):
        os.remove(os.path.join(wdir, f))
    for u, rows in by.items():
        rows.sort(key=lambda x: (-(x[10] or 0), x[0]))
        write(os.path.join(wdir, u + ".json"), {"cols": ["code", "name", "cp", "kind", "last", "strike", "ratio", "units_k", "mkt", "vol", "value", "px", "cap", "floor"], "rows": rows})
    print("warrants:", sum(len(v) for v in by.values()), "on", len(by), "stocks")
    return len(by)


def tdcc(root):
    """the latest week of TDCC's 集保戶股權分散表, added to each stock's history (levels 1-15; 12-15 = 400 張 and up, 15 = over 1,000 張)"""
    text = get("https://opendata.tdcc.com.tw/getOD.ashx?id=1-5")
    week, by = "", {}
    for r in csv.reader(io.StringIO(text)):
        if len(r) < 6 or not r[0].strip().isdigit():
            continue
        d, c, lv = r[0].strip(), r[1].strip(), int(r[2])
        if not (c.isdigit() and len(c) == 4 or c.startswith("00")) or not 1 <= lv <= 15:
            continue
        week = d
        by.setdefault(c, {})[lv] = (int(float(r[3] or 0)), float(r[5] or 0))
    if not by:
        raise SystemExit("no TDCC rows")
    hdir = os.path.join(root, "h")
    n = 0
    for c, L in by.items():
        if len(L) < 10:
            continue
        people = sum(p for p, _ in L.values())
        pct = lambda a, b: round(sum(L.get(i, (0, 0))[1] for i in range(a, b + 1)), 2)
        big_people = sum(L.get(i, (0, 0))[0] for i in range(12, 16))
        row = [week, people, pct(15, 15), pct(12, 15), pct(1, 3), big_people, L.get(15, (0, 0))[0]]
        p = os.path.join(hdir, c + ".json")
        old = []
        if os.path.exists(p):
            try:
                old = json.load(open(p, encoding="utf8"))["rows"]
            except Exception:
                old = []
        old = [x for x in old if x[0] != week] + [row]
        old.sort(key=lambda x: x[0])
        write(p, {"cols": ["week", "holders", "pct_1000", "pct_400", "pct_small10", "holders_400", "holders_1000"], "rows": old[-156:]})
        n += 1
    print("tdcc week", week, "stocks", n)
    return week


def etfs(root):
    """one row a day per ETF: [yyyymmdd, units outstanding, estimated NAV, premium %]; TWSE only publishes today's"""
    j = json.loads(get("https://mis.twse.com.tw/stock/data/all_etf.txt"))
    edir, n, day = os.path.join(root, "e"), 0, ""
    for g in j.get("a1", []):
        for x in g.get("msgArray", []) or []:
            c, d = str(x.get("a", "")).strip(), str(x.get("i", "")).strip()
            units, nav = num(x.get("c")), num(x.get("f"))
            if not c or len(d) != 8 or not units or not nav:
                continue
            day = d
            p = os.path.join(edir, c + ".json")
            old = []
            if os.path.exists(p):
                try:
                    old = json.load(open(p, encoding="utf8"))["rows"]
                except Exception:
                    old = []
            old = [r for r in old if r[0] != d] + [[d, units, nav, num(x.get("g"))]]
            old.sort(key=lambda r: r[0])
            write(p, {"cols": ["day", "units", "nav", "premium_pct"], "rows": old[-750:]})
            n += 1
    if not n:
        raise SystemExit("no ETF rows")
    print("etf day", day, "funds", n)
    return day


def _load(p, key="rows"):
    try:
        return json.load(open(p, encoding="utf8"))[key]
    except Exception:
        return []


def _field(text, label):
    """the value after '<label>:' or '<label>：' in an announcement's numbered body"""
    import re
    m = re.search(re.escape(label) + r"[^:：\n]*[:：]\s*([^\r\n]*)", text)
    return m.group(1).strip() if m else ""


def news(root):
    """法說會, 庫藏股 and each stock's latest announcements from the daily material-information lists"""
    import re
    rows = []
    for u, mk in (("https://openapi.twse.com.tw/v1/opendata/t187ap04_L", "tse"), ("https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap04_O", "otc")):
        try:
            for r in js(u):
                r = {str(k).strip(): v for k, v in r.items()}
                rows.append((mk, r))
        except Exception as e:
            print("news:", u, e)
    if not rows:
        raise SystemExit("no material information")
    today = time.strftime("%Y%m%d", time.gmtime(time.time() + 8 * 3600))
    keep_from = time.strftime("%Y%m%d", time.gmtime(time.time() + 8 * 3600 - 400 * 86400))
    conf_p, bb_p = os.path.join(root, "m", "conf.json"), os.path.join(root, "m", "buyback.json")
    conf = {(r["c"], r["d"], r.get("tm", "")): r for r in _load(conf_p)}
    bb = {(r["c"], r["board"]): r for r in _load(bb_p)}
    per = {}
    nc = nb = 0
    for mk, r in rows:
        c = str(r.get("公司代號", "")).strip()
        name = str(r.get("公司名稱", "")).strip()
        subj = re.sub(r"\s+", " ", str(r.get("主旨", ""))).strip()
        body = str(r.get("說明", ""))
        said = ymd(r.get("發言日期", ""))
        if not c or not said:
            continue
        per.setdefault(c, []).append([said, str(r.get("發言時間", "")).strip()[:4], subj])
        if "召開法人說明會之日期" in body:
            d = ymd(_field(body, "召開法人說明會之日期"))
            tm = _field(body, "召開法人說明會之時間").replace(" ", "")
            if d:
                conf[(c, d, tm)] = {"c": c, "n": name, "mk": mk, "d": d, "tm": tm, "at": _field(body, "召開法人說明會之地點")[:80],
                                    "memo": _field(body, "法人說明會擇要訊息")[:160], "said": said, "subj": subj[:120]}
                nc += 1
        if "買回股份" in body and "董事會決議日期" in body and "預定買回之期間" in body:
            board = ymd(_field(body, "董事會決議日期"))
            per_s = _field(body, "預定買回之期間")
            m = re.findall(r"\d{2,3}/\d{1,2}/\d{1,2}", per_s)
            pr = re.findall(r"[\d.]+", _field(body, "買回區間價格").split("，")[0])
            bb[(c, board)] = {"c": c, "n": name, "mk": mk, "board": board, "said": said, "why": _field(body, "買回股份目的")[:40],
                              "from": ymd(m[0]) if m else "", "to": ymd(m[1]) if len(m) > 1 else "",
                              "shares": num(_field(body, "預定買回之數量")), "cap": num(_field(body, "買回股份總金額上限")),
                              "lo": num(pr[0]) if pr else None, "hi": num(pr[1]) if len(pr) > 1 else None,
                              "pct": num(_field(body, "預定買回股份占公司已發行股份總數之比率")), "subj": subj[:120]}
            nb += 1
    cr = sorted((r for r in conf.values() if r["d"] >= keep_from), key=lambda r: (r["d"], r.get("tm", "")))
    write(conf_p, {"rows": cr})
    old3 = time.strftime("%Y%m%d", time.gmtime(time.time() - 3 * 365 * 86400))
    write(bb_p, {"rows": sorted((r for r in bb.values() if r["board"] >= old3), key=lambda r: r["board"], reverse=True)})
    cut = time.strftime("%Y%m%d", time.gmtime(time.time() - 180 * 86400))
    for c, new in per.items():
        p = os.path.join(root, "n", c + ".json")
        seen = {(x[0], x[1], x[2]) for x in _load(p)}
        allr = [x for x in _load(p) if x[0] >= cut] + [x for x in new if tuple(x) not in seen]
        allr.sort(key=lambda x: (x[0], x[1]), reverse=True)
        write(p, {"cols": ["day", "time", "subject"], "rows": allr[:40]})
    print("news", len(rows), "conf", nc, "buyback", nb, "today", today)
    return {"items": len(rows), "conf": nc, "buyback": nb}


if __name__ == "__main__":
    out = sys.argv[1]
    meta_p = os.path.join(out, "meta.json")
    meta = json.load(open(meta_p, encoding="utf8")) if os.path.exists(meta_p) else {}
    stamp = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    ok = False
    for name, fn in (("warrants", warrants), ("tdcc", tdcc), ("etf", etfs), ("news", news)):
        try:
            meta[name] = {"at": stamp, "info": fn(out)}
            ok = True
        except BaseException as e:
            print(name, "failed:", e)
    write(meta_p, meta)
    if not ok:
        sys.exit(1)
