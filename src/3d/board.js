/* TWstock 3D 看板: the three.js part (bundled by tools/build.py into assets/board3d.js, loaded only when the 3D page is opened).
   It knows nothing about the site: the page (src/js/pages/board3d.js) gives it requests and stock rows and gets clicks back.
     TWB3.pipeline(host, o) -> { start(ev), end(ev), nodes, stat(k), log(k), total(), pause(), resume(), resize(), dispose() }
     TWB3.city(host, o)     -> { set(rows), pause(), resume(), resize(), dispose(), replay() }
   kit.js = shared builders and stage · pipeline.js = the freight town · city.js = the watchlist city */
import { pipeline } from "./pipeline.js";
import { city } from "./city.js";
window.TWB3 = { pipeline, city };
