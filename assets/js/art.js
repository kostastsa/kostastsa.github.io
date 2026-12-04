// Art in the margins, as in mdview: line drawings from Haeckel's "Kunstformen der Natur" (1904) down the free
// margins at the left and the right of the page. Each load draws a new set. A figure with a higher score in
// mdview comes up more often: its weight is exp(0.5 * score), as in viewkit (kit.watermark).
// The list of figures comes from data/art.json (scripts/import_art.py), inline in the page as #art-data.
// The pointer on a figure shows a tip with its caption (f.caption: the name, then the kind and a short description).
// The figures stay behind the page (pointer-events: none), so the script finds the figure under the pointer itself.
// A click on a figure opens Life from that figure (life.js + life-dialog.js, one bundle at <body data-life>).
// The script loads the bundle only on the first click. A click on an element with data-life-fig (the avatar
// drawing: a JSON figure with the file as a full URL) also opens Life.
(() => {
  const LIFE = document.body.dataset.life;
  let bundle = null;
  const loadLife = () => bundle || (bundle = new Promise((ok, bad) => {
    const s = document.createElement("script");
    s.src = LIFE;
    s.onload = ok;
    s.onerror = () => { bundle = null; bad(new Error("life bundle")); };
    document.head.appendChild(s);
  }));
  const runLife = (fig, base) => loadLife().then(() => window.openLife(fig, base)).catch(() => {});
  if (LIFE) for (const a of document.querySelectorAll("[data-life-fig]")) {
    a.addEventListener("click", () => {
      let fig;
      try { fig = JSON.parse(a.dataset.lifeFig); } catch (e) { return; }
      runLife(fig, "");
    });
  }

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
  // Do the layout again each time its inputs change. Safari can run this script before main.css applies: then the
  // body is as wide as the window, there are no margins, and no resize event comes when the style arrives.
  // The ResizeObserver sees the body change width (and calls once at the start).
  let queued = 0;
  const relayout = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; layout(); }); };
  layout();
  addEventListener("resize", relayout);
  addEventListener("load", relayout);
  addEventListener("pageshow", relayout);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) relayout(); });
  if (window.ResizeObserver) new ResizeObserver(relayout).observe(document.body);

  const tip = document.createElement("div");
  tip.className = "art-tip";
  tip.setAttribute("role", "tooltip");
  document.body.appendChild(tip);
  const root = document.documentElement, pool = sides.flat();
  let shown = null;
  const hit = ev => {
    if (ev.target !== root && ev.target !== document.body) return null;  // only on the empty margin
    return pool.find(({f, d}) => {
      if (d.hidden || !Array.isArray(f.caption) || !f.caption.length) return false;
      const r = d.getBoundingClientRect();
      return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
    }) || null;
  };
  const hide = () => {
    root.classList.remove("art-hover");
    if (shown) shown.d.classList.remove("on");
    tip.classList.remove("on");
    shown = null;
  };
  document.addEventListener("mousemove", ev => {
    const it = hit(ev);
    if (!it) return hide();
    if (it !== shown) {
      if (shown) shown.d.classList.remove("on");
      tip.replaceChildren(...it.f.caption.map((t, i) => {
        const line = document.createElement("div");
        line.className = i ? "art-desc" : "art-name";
        line.textContent = t;
        return line;
      }));
      if (LIFE) tip.append(Object.assign(document.createElement("div"),
                                                     {className: "art-hint", textContent: "click: Game of Life from this figure"}));
      it.d.classList.add("on");
      tip.classList.add("on");
      if (LIFE) root.classList.add("art-hover");
      shown = it;
    }
    tip.style.left = Math.max(4, Math.min(ev.clientX + 14, root.clientWidth - tip.offsetWidth - 8)) + "px";
    tip.style.top = Math.max(4, Math.min(ev.clientY + 14, root.clientHeight - tip.offsetHeight - 8)) + "px";
  });
  root.addEventListener("mouseleave", hide);

  document.addEventListener("click", ev => {
    if (!LIFE || ev.button !== 0) return;
    const it = hit(ev);
    if (!it) return;
    hide();
    runLife(it.f, el.dataset.base);
  });
  addEventListener("scroll", hide, {passive: true});
})();
