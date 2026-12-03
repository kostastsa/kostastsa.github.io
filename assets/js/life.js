// A small Life-like cellular automaton, and the start state from the alpha mask of a Haeckel figure.
// No dependencies and no DOM work beyond offscreen canvases. The site (life-dialog.js, loaded by art.js on the
// first click on a figure) and the lab page (sandbox/life/index.html, not published) both use it.
//
//   const life = new Life(cols, rows, "B3/S23", {wrap: true});
//   life.load(mask);   // Uint8Array(cols * rows) of 0/1
//   life.step();       // one generation; life.cells, life.gen, life.pop
//
//   const src = composeFigure(img, {pad: 0.15}) or composePlate(imgs, {pad: 0.08});   // a canvas
//   const mask = maskFromCanvas(src, cols, rows, {mode: "lines", threshold: 0.12});

/** Parse "B3/S23" (or "3/23", S/B order) into two lookup tables of size 9. */
function parseRule(text) {
  const t = String(text).toUpperCase().replace(/\s+/g, "");
  let b = null, s = null;
  const mb = t.match(/B([0-8]*)/), ms = t.match(/S([0-8]*)/);
  if (mb || ms) { b = mb ? mb[1] : ""; s = ms ? ms[1] : ""; }
  else {
    const m = t.match(/^([0-8]*)\/([0-8]*)$/);   // the old S/B notation: "23/3"
    if (!m) return null;
    s = m[1]; b = m[2];
  }
  const born = new Uint8Array(9), survive = new Uint8Array(9);
  for (const c of b) born[+c] = 1;
  for (const c of s) survive[+c] = 1;
  return {born, survive, text: `B${b}/S${s}`};
}

class Life {
  constructor(cols, rows, rule = "B3/S23", {wrap = true} = {}) {
    this.cols = cols; this.rows = rows; this.wrap = wrap;
    this.cells = new Uint8Array(cols * rows);
    this.next = new Uint8Array(cols * rows);
    this.gen = 0; this.pop = 0;
    this.setRule(rule);
  }

  setRule(text) {
    const r = parseRule(text);
    if (!r) return false;
    this.rule = r;
    return true;
  }

  load(mask) {
    this.cells.set(mask);
    this.gen = 0;
    this.pop = mask.reduce((a, v) => a + v, 0);
  }

  set(x, y, v) {
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return;
    const i = y * this.cols + x;
    this.pop += (v ? 1 : 0) - this.cells[i];
    this.cells[i] = v ? 1 : 0;
  }

  step() {
    const {cols: W, rows: H, cells: a, next: b, wrap} = this;
    const {born, survive} = this.rule;
    let pop = 0;
    for (let y = 0; y < H; y++) {
      let ym = y - 1, yp = y + 1;
      if (wrap) { if (ym < 0) ym = H - 1; if (yp >= H) yp = 0; }
      const rm = ym >= 0 && ym < H ? ym * W : -1, r0 = y * W, rp = yp >= 0 && yp < H ? yp * W : -1;
      for (let x = 0; x < W; x++) {
        let xm = x - 1, xp = x + 1;
        if (wrap) { if (xm < 0) xm = W - 1; if (xp >= W) xp = 0; }
        const okm = xm >= 0 && xm < W, okp = xp >= 0 && xp < W;
        let n = 0;
        if (rm >= 0) n += (okm ? a[rm + xm] : 0) + a[rm + x] + (okp ? a[rm + xp] : 0);
        n += (okm ? a[r0 + xm] : 0) + (okp ? a[r0 + xp] : 0);
        if (rp >= 0) n += (okm ? a[rp + xm] : 0) + a[rp + x] + (okp ? a[rp + xp] : 0);
        const v = a[r0 + x] ? survive[n] : born[n];
        b[r0 + x] = v;
        pop += v;
      }
    }
    this.cells = b; this.next = a;
    this.gen++; this.pop = pop;
  }
}

/** One figure, centered on a square canvas with a free border (pad: a fraction of the side). */
function composeFigure(img, {pad = 0.15, size = 0} = {}) {
  const w = img.naturalWidth, h = img.naturalHeight;
  const side = size || Math.round(Math.max(w, h) / (1 - 2 * pad));
  const c = document.createElement("canvas");
  c.width = c.height = side;
  const k = Math.min(side * (1 - 2 * pad) / w, side * (1 - 2 * pad) / h);
  c.getContext("2d", {willReadFrequently: true}).drawImage(img, (side - w * k) / 2, (side - h * k) / 2, w * k, h * k);
  return c;
}

/** All the figures of a plate in a near-square grid of tiles, as on the printed plate. */
function composePlate(imgs, {pad = 0.08, side = 1600} = {}) {
  const n = imgs.length, nc = Math.ceil(Math.sqrt(n)), nr = Math.ceil(n / nc);
  const c = document.createElement("canvas");
  c.width = side; c.height = Math.round(side * nr / nc);
  const g = c.getContext("2d", {willReadFrequently: true}), tile = side / nc, inner = tile * (1 - 2 * pad);
  imgs.forEach((img, i) => {
    const w = img.naturalWidth, h = img.naturalHeight, k = Math.min(inner / w, inner / h);
    const row = Math.floor(i / nc), inRow = Math.min(nc, n - row * nc);
    const x0 = (side - inRow * tile) / 2 + (i % nc) * tile;   // center a short last row
    g.drawImage(img, x0 + (tile - w * k) / 2, row * tile + (tile - h * k) / 2, w * k, h * k);
  });
  return c;
}

/**
 * The binary mask of a canvas on a cols x rows grid, from its alpha channel.
 *  - mode "lines": a cell is alive if at least `threshold` of its pixels are ink (alpha > 50%).
 *  - mode "solid": the lines plus every cell that the outside cannot reach (the silhouette).
 *  - mode "soup":  the lines, and the inside of the silhouette alive with probability `density`.
 */
function maskFromCanvas(src, cols, rows, {mode = "lines", threshold = 0.12, density = 0.35, seed = 1} = {}) {
  const W = src.width, H = src.height;
  const px = src.getContext("2d", {willReadFrequently: true}).getImageData(0, 0, W, H).data;
  const ink = new Float32Array(cols * rows), area = new Float32Array(cols * rows);
  for (let y = 0; y < H; y++) {
    const r = Math.min(rows - 1, Math.floor(y * rows / H)) * cols;
    for (let x = 0; x < W; x++) {
      const i = r + Math.min(cols - 1, Math.floor(x * cols / W));
      area[i]++;
      if (px[(y * W + x) * 4 + 3] > 127) ink[i]++;
    }
  }
  const mask = new Uint8Array(cols * rows);
  for (let i = 0; i < mask.length; i++) mask[i] = area[i] && ink[i] / area[i] >= threshold ? 1 : 0;
  if (mode === "lines") return mask;

  // The outside: the dead cells that a flood fill from the border reaches (4-connected).
  const out = new Uint8Array(cols * rows), stack = [];
  const push = i => { if (!mask[i] && !out[i]) { out[i] = 1; stack.push(i); } };
  for (let x = 0; x < cols; x++) { push(x); push((rows - 1) * cols + x); }
  for (let y = 0; y < rows; y++) { push(y * cols); push(y * cols + cols - 1); }
  while (stack.length) {
    const i = stack.pop(), x = i % cols, y = (i - x) / cols;
    if (x > 0) push(i - 1);
    if (x < cols - 1) push(i + 1);
    if (y > 0) push(i - cols);
    if (y < rows - 1) push(i + cols);
  }
  let s = seed >>> 0 || 1;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);   // a seeded LCG
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] || out[i]) continue;
    mask[i] = mode === "solid" ? 1 : rand() < density ? 1 : 0;
  }
  return mask;
}

if (typeof window !== "undefined") Object.assign(window, {Life, parseRule, composeFigure, composePlate, maskFromCanvas});
