// Life from a figure: a dialog that runs a Life-like automaton, with the mask of a margin figure as the start state.
// art.js loads this file (bundled after life.js) on the first click on a figure, then calls openLife(fig, base).
// fig is an entry of data/art.json, base the URL of static/art/. The styles are in main.css (.life-*).
(() => {
  const RULES = [["B3/S23", "Conway"], ["B36/S23", "HighLife"], ["B3678/S34678", "Day & Night"],
                 ["B4678/S35678", "Anneal"], ["B3/S12345", "Maze"], ["B2/S", "Seeds"]];
  const MODES = [["lines", "the lines"], ["soup", "lines + random inside"], ["solid", "lines + filled inside"]];
  const SIZES = [96, 160, 256];
  const SPEED = 15, TRAIL = 0.85, INK = 0.12, PAD = 0.15;
  const st = {mode: "lines", rule: "B3/S23", cols: 160};

  const h = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  };
  const select = (opts, value) => {
    const s = h("select");
    for (const [v, t] of opts) s.append(new Option(t, v));
    s.value = value;
    return s;
  };

  let dlg, ui, life, start, heat, img, ctx, src, fig, raf = 0, running = false, timer = 0;
  let hashes = [], period = 0, col = [0, 0, 0];

  const build = () => {
    ui = {
      name: h("div", {className: "life-name", id: "life-title"}),
      desc: h("div", {className: "life-desc"}),
      close: h("button", {className: "life-x", type: "button", title: "Close", textContent: "×"}),
      ghost: h("canvas", {className: "life-ghost"}),
      grid: h("canvas", {className: "life-grid"}),
      stats: h("div", {className: "life-stats"}),
      play: h("button", {type: "button", className: "life-play"}),
      step: h("button", {type: "button", textContent: "step"}),
      reset: h("button", {type: "button", textContent: "reset"}),
      mode: select(MODES, st.mode),
      rule: select(RULES.map(([r, n]) => [r, `${n} ${r}`]), st.rule),
      cols: select(SIZES.map(n => [n, `${n}×${n}`]), st.cols),
    };
    const label = (t, el) => h("label", {}, h("span", {textContent: t}), el);
    dlg = h("dialog", {className: "life"},
      h("div", {className: "life-box"},
        h("header", {className: "life-head"}, h("div", {}, ui.name, ui.desc), ui.close),
        h("div", {className: "life-stage"}, ui.ghost, ui.grid),
        ui.stats,
        h("div", {className: "life-bar"}, ui.play, ui.step, ui.reset),
        h("div", {className: "life-bar"}, label("start", ui.mode), label("rule", ui.rule), label("grid", ui.cols)),
        h("p", {className: "life-note", innerHTML:
          "A Life-like cellular automaton. The live cells at the start are the ink of the drawing. " +
          "Drag to draw cells, with <kbd>shift</kbd> to erase. <kbd>space</kbd> play/pause, <kbd>→</kbd> step, " +
          "<kbd>r</kbd> reset, <kbd>esc</kbd> close."})));
    dlg.setAttribute("aria-labelledby", "life-title");
    ui.close.setAttribute("aria-label", "Close");
    document.body.append(dlg);

    ui.close.onclick = () => dlg.close();
    dlg.addEventListener("click", ev => { if (ev.target === dlg) dlg.close(); });   // a click on the backdrop
    dlg.addEventListener("close", () => { setRunning(false); cancelAnimationFrame(raf); raf = 0; clearTimeout(timer); });
    ui.play.onclick = () => setRunning(!running);
    ui.step.onclick = () => { setRunning(false); advance(); draw(); };
    ui.reset.onclick = () => { setRunning(false); reset(); };
    ui.mode.onchange = () => { st.mode = ui.mode.value; rebuild(); };
    ui.rule.onchange = () => { st.rule = ui.rule.value; life.setRule(st.rule); period = 0; hashes = []; stats(); };
    ui.cols.onchange = () => { st.cols = +ui.cols.value; rebuild(); };
    dlg.addEventListener("keydown", ev => {
      if (ev.target.matches("select")) return;
      if (ev.key === " " && !ev.target.matches("button")) { ev.preventDefault(); setRunning(!running); }
      else if (ev.key === "ArrowRight") { ev.preventDefault(); ui.step.onclick(); }
      else if (ev.key === "r") ui.reset.onclick();
    });

    let paint = null;
    const paintAt = ev => {
      const r = ui.grid.getBoundingClientRect();
      const x = Math.floor((ev.clientX - r.left) / r.width * life.cols), y = Math.floor((ev.clientY - r.top) / r.height * life.rows);
      if (x < 0 || y < 0 || x >= life.cols || y >= life.rows) return;
      life.set(x, y, paint);
      heat[y * life.cols + x] = paint;
      period = 0; hashes = [];
      draw();
    };
    ui.grid.addEventListener("pointerdown", ev => {
      paint = ev.shiftKey ? 0 : 1;
      ui.grid.setPointerCapture(ev.pointerId);
      paintAt(ev);
    });
    ui.grid.addEventListener("pointermove", ev => { if (paint !== null) paintAt(ev); });
    ui.grid.addEventListener("pointerup", () => { paint = null; });
  };

  const colors = () => {
    const cs = getComputedStyle(document.documentElement), c = document.createElement("canvas").getContext("2d");
    c.fillStyle = cs.getPropertyValue("--primary").trim();
    const hex = c.fillStyle;
    col = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return cs.getPropertyValue("--text").trim();
  };

  const ghost = text => {
    const g = ui.ghost, c = g.getContext("2d");
    g.width = src.width; g.height = src.height;
    c.drawImage(src, 0, 0);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = text;
    c.fillRect(0, 0, g.width, g.height);
    c.globalCompositeOperation = "source-over";
  };

  const rebuild = () => {
    setRunning(false);
    const n = st.cols;
    start = maskFromCanvas(src, n, n, {mode: st.mode, threshold: INK, seed: 1 + Math.floor(Math.random() * 1e6)});
    if (!life || life.cols !== n) {
      life = new Life(n, n, st.rule, {wrap: true});
      ui.grid.width = ui.grid.height = n;
      ctx = ui.grid.getContext("2d");
      img = ctx.createImageData(n, n);
    }
    life.setRule(st.rule);
    reset();
  };

  const reset = () => {
    life.load(start);
    heat = Float32Array.from(start);
    hashes = []; period = 0;
    draw();
  };

  const advance = () => {
    life.step();
    const a = life.cells;
    let hv = 2166136261;   // FNV-1a over the cells, to find a still life or a cycle
    for (let i = 0; i < a.length; i++) {
      heat[i] = a[i] ? 1 : heat[i] * TRAIL;
      hv = Math.imul(hv ^ a[i], 16777619);
    }
    if (!period) {
      const j = hashes.lastIndexOf(hv >>> 0);
      if (j >= 0) period = hashes.length - j;
      hashes.push(hv >>> 0);
      if (hashes.length > 64) hashes.shift();
    }
  };

  const draw = () => {
    const a = life.cells, p = img.data, [r, g, b] = col;
    for (let i = 0, k = 0; i < a.length; i++, k += 4) {
      p[k] = r; p[k + 1] = g; p[k + 2] = b;
      p[k + 3] = a[i] ? 255 : heat[i] * 110;
    }
    ctx.putImageData(img, 0, 0);
    stats();
  };

  const stats = () => {
    const end = life.pop === 0 ? " · extinct" : period === 1 ? " · still" : period ? ` · cycle of ${period}` : "";
    ui.stats.textContent = `gen ${life.gen} · ${life.pop} cells · ${life.rule.text}${end}`;
  };

  let last = 0, acc = 0;
  const frame = t => {
    raf = requestAnimationFrame(frame);
    if (!running) { last = t; return; }
    acc += Math.min(250, t - (last || t));
    last = t;
    let n = 0;
    while (acc >= 1000 / SPEED && n < 4) { advance(); acc -= 1000 / SPEED; n++; }
    if (n) draw();
  };

  const setRunning = v => {
    running = v; acc = 0;
    if (ui) ui.play.textContent = v ? "pause" : "play";
  };

  window.openLife = async (f, base) => {
    if (!dlg) build();
    fig = f;
    const im = new Image();
    im.src = base + f.file;
    try { await im.decode(); } catch (e) { return; }
    if (fig !== f) return;   // a second click came first
    src = composeFigure(im, {pad: PAD});
    const [name, desc] = Array.isArray(f.caption) && f.caption.length ? f.caption : [f.id, ""];
    ui.name.textContent = name;
    ui.desc.textContent = desc;
    ghost(colors());
    rebuild();
    if (!dlg.open) dlg.showModal();
    ui.play.focus();
    if (!raf) raf = requestAnimationFrame(frame);
    clearTimeout(timer);   // show the start state for a moment, then run (not with reduced motion)
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) timer = setTimeout(() => setRunning(true), 700);
  };
})();
