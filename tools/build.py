"""Builds the three files the page loads, from the sources in src/ (see ARCHITECTURE.md for what goes where):
   assets/boot.js  <- src/js/boot/*: settings, sign-in and the opening intro; loaded first, before the page is drawn
   assets/app.css  <- src/css/*, in the order below
   assets/app.js   <- src/js/*, in the order below; each source runs inside its own try/catch, so one failing
                      file is reported (and goes to the Worker's error log) but does not stop the others
   (all three are shrunk with esbuild: whitespace and syntax only, names are kept)
Run `python3 tools/build.py` after changing any source file (tests/smoke.py fails if the build is stale).
To add a file: put it in the folder it belongs to and add it to the list here, in the place its dependencies need."""
import hashlib, os, re, shutil, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, "assets")
SRC = os.path.join(ROOT, "src")
BOOT = ["js/boot/dom.js", "js/boot/settings.js", "js/boot/login.js", "js/boot/intro.js"]
CSS = ["css/base.css", "css/shell.css", "css/interact.css", "css/pages.css", "css/data-states.css"]
JS = ["js/core/util.js", "js/core/i18n.js", "js/core/indicators.js",       # no dependencies
      "js/pages/lab/",                                  # 研究室; read by main
      "js/app/main/",                                     # the dashboard core, in parts that share one scope: data, tabs, list, stock page; exposes window.TWDash.api
      "js/ux/shell/", "js/ux/interact/", "js/ux/data-states.js", "js/core/url.js",   # layers over the whole site
      "js/pages/stock-deep.js", "js/pages/markets.js", "js/pages/extras/", "js/pages/tools/",
      "js/pages/menus/", "js/pages/globe.js", "js/pages/board3d-cards.js", "js/pages/board3d.js"]


def rd(p):
    """a file, or a folder ending in / whose files (in name order) are parts of one script that share one scope"""
    full = os.path.join(SRC, p)
    if p.endswith("/"):
        return "".join(open(os.path.join(full, n), encoding="utf8").read() for n in sorted(os.listdir(full)) if n.endswith(".js")).rstrip() + "\n"
    with open(full, encoding="utf8") as f:
        return f.read().rstrip() + "\n"


def minify(code, kind):
    """whitespace and syntax shrinking only (no renaming), so an error still points at readable code; esbuild is pinned so the output is the same everywhere"""
    r = subprocess.run([shutil.which("npx") or "npx", "--yes", "esbuild@0.25.5", "--minify-whitespace", "--minify-syntax", "--loader=" + kind, "--legal-comments=none"],
                       input=code, capture_output=True, encoding="utf8")
    if r.returncode != 0:
        sys.exit("esbuild failed: " + r.stderr[-500:])
    return r.stdout


def bundle(files):
    return "".join(f"/* ===== {n} ===== */\ntry {{\n{rd(n)}}} catch (e) {{ setTimeout(() => {{ throw e; }}, 0); }}\n" for n in files)


RAW = re.compile(r"\.innerHTML\s*=(?!=)|\.hidden\s*=(?!=)|\.animate\(|\.remove\(\)|\.removeChild\(|(?<![\w.$])fetch\(")


def check_raw():
    """scripts write HTML, hide, animate, remove and fetch through TWDom (src/js/boot/dom.js), never the browser's own"""
    bad = []
    for d, _, fs in os.walk(os.path.join(SRC, "js")):
        for n in fs:
            p = os.path.join(d, n)
            if not n.endswith(".js") or p.endswith(os.path.join("boot", "dom.js")):
                continue
            code = re.sub(r"/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m.group(0)), open(p, encoding="utf8").read(), flags=re.S)
            for i, line in enumerate(code.split("\n"), 1):
                for m in RAW.finditer(line):
                    if not line[:m.start()].rstrip().endswith("TWDom") and "TWDom." + m.group(0).lstrip(".").split("(")[0] not in line[max(0, m.start() - 20):m.end()]:
                        bad.append(f"{os.path.relpath(p, ROOT)}:{i}: {m.group(0)}")
    if bad:
        sys.exit("use TWDom (src/js/boot/dom.js) instead of the browser's own:\n  " + "\n  ".join(bad[:20]))


def bundle3d():
    """assets/board3d.js <- src/3d/board.js with three.js (pinned in tools/3d/package.json), minified; loaded only when the 3D page is opened"""
    d3 = os.path.join(ROOT, "tools", "3d")
    if not os.path.isdir(os.path.join(d3, "node_modules", "three")):
        r = subprocess.run([shutil.which("npm") or "npm", "install", "--no-audit", "--no-fund", "--silent"], cwd=d3, capture_output=True, encoding="utf8")
        if r.returncode != 0:
            sys.exit("npm install (three.js) failed: " + r.stderr[-500:])
    r = subprocess.run([shutil.which("npx") or "npx", "--yes", "esbuild@0.25.5", os.path.join(SRC, "3d", "board.js"), "--bundle", "--minify", "--format=iife", "--target=es2020", "--legal-comments=none"],
                       cwd=d3, capture_output=True, encoding="utf8", env=dict(os.environ, NODE_PATH=os.path.join(d3, "node_modules")))
    if r.returncode != 0:
        sys.exit("esbuild (3D) failed: " + r.stderr[-500:])
    return r.stdout


def build():
    check_raw()
    css = "".join(f"/* ===== {n} ===== */\n{rd(n)}" for n in CSS)
    return {"boot.js": minify(bundle(BOOT), "js"), "app.css": minify(css, "css"), "app.js": minify(bundle(JS), "js"), "board3d.js": bundle3d()}


def stamp(out):
    """the ?v= on every local file in index.html = a short hash of what the app loads, so a changed file is never served from an old browser cache.
    Returns [(path, current text, stamped text)]."""
    h = hashlib.sha1("".join(out.values()).encode("utf8")).hexdigest()[:10]
    pages = []
    for name in ("index.html",):
        p = os.path.join(ROOT, name)
        s = open(p, encoding="utf8").read()
        pages.append((p, s, re.sub(r"(\./assets/[\w.-]+\?v=)\w+", lambda m: m.group(1) + h, s)))
    return pages


if __name__ == "__main__":
    out = build()
    pages = stamp(out)
    if "--check" in sys.argv:
        stale = [k for k, v in out.items() if not os.path.exists(os.path.join(A, k)) or open(os.path.join(A, k), encoding="utf8").read() != v]
        stale += [os.path.basename(p) + " version" for p, old, new in pages if new != old]
        if stale:
            print("stale build:", ", ".join(stale), "- run python3 tools/build.py")
            sys.exit(1)
        print("build is up to date")
    else:
        for p, old, new in pages:
            if new != old:
                open(p, "w", encoding="utf8").write(new)
        for k, v in out.items():
            with open(os.path.join(A, k), "w", encoding="utf8") as f:
                f.write(v)
            print("wrote assets/" + k, len(v) // 1024, "KB")
