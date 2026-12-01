// Art in the margins, as in mdview: line drawings from Haeckel's "Kunstformen der Natur" (1904) down the free
// margins at the left and the right of the page. Each load draws a new set. A figure with a higher score in
// mdview comes up more often: its weight is exp(0.5 * score), as in viewkit (kit.watermark).
// The list of figures comes from data/art.json (scripts/import_art.py), inline in the page as #art-data.
(() => {
  const el = document.getElementById("art-data");
  if (!el) return;
  let figs;
  try { figs = JSON.parse(el.textContent); } catch (e) { return; }
  if (!Array.isArray(figs) || !figs.length) return;

  const STACK = 6, MAXH = 300, MINW = 110, TOP = 40, GAP = 36;
  const used = new Set();
  const draw = n => {  // a weighted draw without replacement
    let list = figs.filter(f => !used.has(f.id));
    const out = [];
    while (out.length < n && list.length) {
      const w = list.map(f => Math.exp(0.5 * Math.max(-6, Math.min(6, f.score || 0))));
      let x = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
      while (i < list.length - 1 && (x -= w[i]) >= 0) i++;
      used.add(list[i].id);
      out.push(list[i]);
      list.splice(i, 1);
    }
    return out;
  };

  const sides = [draw(STACK), draw(STACK)].map(items => items.map(f => {
    const d = document.createElement("div");
    d.className = "art";
    d.hidden = true;
    d.setAttribute("aria-hidden", "true");
    const url = `url("${el.dataset.base}${f.file}")`;
    d.style.webkitMaskImage = url;
    d.style.maskImage = url;
    document.body.appendChild(d);
    return {f, d, dx: 0.1 + 0.8 * Math.random()};
  }));

  // The free margins: the space at each side of the body column.
  const layout = () => {
    const W = document.documentElement.clientWidth, H = window.innerHeight;
    const r = document.body.getBoundingClientRect();
    const cols = [{x: 0, w: r.left}, {x: r.right, w: W - r.right}];
    sides.forEach((items, c) => {
      const col = cols[c];
      let y = TOP;
      for (const it of items) {
        it.d.hidden = true;
        if (col.w < MINW) continue;
        const k = Math.min((col.w - 24) / it.f.w, MAXH / it.f.h), w = it.f.w * k, h = it.f.h * k;
        if (y + h > H - 8) continue;
        Object.assign(it.d.style, {left: col.x + 12 + (col.w - 24 - w) * it.dx + "px", top: y + "px",
                                   width: w + "px", height: h + "px"});
        it.d.hidden = false;
        y += h + GAP;
      }
    });
  };
  layout();
  addEventListener("resize", layout);
})();
