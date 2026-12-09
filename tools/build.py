"""Builds the two files the page loads, from the sources in assets/:
   assets/app.css  <- the style sheets, in page order
   (both are shrunk with esbuild: whitespace and syntax only, names are kept)
   assets/app.js   <- the scripts, in page order; each runs inside its own try/catch, so one failing
                      script is reported (and goes to the Worker's error log) but does not stop the others.
Run `python3 tools/build.py` after changing any source file (tests/smoke.py fails if the build is stale)."""
import hashlib, os, re, shutil, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, "assets")
CSS = "tokens base twconsole twui twpulse twplay twextra twnew twfx twfx2 twfx3 twds twglobe twpill twpro".split()
JS = "twi18n twind twlab twmain twdeep twmkt twapp twui twplay twmore twextra twnew twnew2 twfx twfx2 twfx3 twds twmotion twglobe twpill twurl twflow".split()


def rd(p):
    with open(os.path.join(A, p), encoding="utf8") as f:
        return f.read().rstrip() + "\n"


def minify(code, kind):
    """whitespace and syntax shrinking only (no renaming), so an error still points at readable code; esbuild is pinned so the output is the same everywhere"""
    r = subprocess.run([shutil.which("npx") or "npx", "--yes", "esbuild@0.25.5", "--minify-whitespace", "--minify-syntax", "--loader=" + kind, "--legal-comments=none"],
                       input=code, capture_output=True, encoding="utf8")
    if r.returncode != 0:
        sys.exit("esbuild failed: " + r.stderr[-500:])
    return r.stdout


def build():
    css = "".join(f"/* ===== {n}.css ===== */\n{rd(n + '.css')}" for n in CSS)
    js = "".join(
        f"/* ===== {n}.js ===== */\ntry {{\n{rd(n + '.js')}}} catch (e) {{ setTimeout(() => {{ throw e; }}, 0); }}\n"
        for n in JS)
    return {"app.css": minify(css, "css"), "app.js": minify(js, "js")}


def stamp(out):
    """the ?v= on every local file in index.html = a short hash of what the app loads, so a changed file is never served from an old browser cache.
    Returns [(path, current text, stamped text)]."""
    h = hashlib.sha1("".join(out.values()).encode("utf8") + rd("twset.js").encode("utf8") + rd("twlogin.js").encode("utf8") + rd("twintro.js").encode("utf8")).hexdigest()[:10]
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
