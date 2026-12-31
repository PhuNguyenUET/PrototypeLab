// One torn leaf of the diary as a picture: paper worked out point by point (fibre, crumple, folds, foxing, a frayed edge)
// and what she drew on it with a pen that needed dipping. The words are set over it (diary.js), so that they stay text.
const W = 720, H = 972;

/** Smooth noise, always the same for the same seed. */
function noise(seed) {
  const g = new Float32Array(65536);
  let q = 1 + seed * 48271;
  for (let i = 0; i < g.length; i++) g[i] = (q = (q * 16807) % 2147483647) / 2147483647;
  const at = (x, y) => g[(x & 255) + ((y & 255) << 8)], s = (t) => t * t * (3 - 2 * t);
  const one = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = s(x - a), v = s(y - b); return (at(a, b) * (1 - u) + at(a + 1, b) * u) * (1 - v) + (at(a, b + 1) * (1 - u) + at(a + 1, b + 1) * u) * v; };
  return { one, sum: (x, y, n = 4) => { let k = 0, w = 0.5, all = 0; for (let i = 0; i < n; i++) { k += w * one(x + i * 37, y + i * 91); all += w; x *= 2; y *= 2; w *= 0.5; } return k / all; } };
}

export function leaf(seed, sketch) {
  const c = document.createElement("canvas"), x = c.getContext("2d"), { one, sum } = noise(seed), img = x.createImageData(W, H), px = img.data;
  c.width = W; c.height = H;
  const up = new Float32Array(W * H), fold = (d, w) => Math.exp(-((d / w) ** 2)), midY = H * (0.485 + 0.03 * one(3, 9)), midX = W * (0.49 + 0.03 * one(5, 2));
  // how high every point of it lies: crumpled once and smoothed out again, folded in four, and full of fibres
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const wx = i + 46 * sum(i / 130 + 7, j / 130, 2), wy = j + 46 * sum(i / 130, j / 130 + 19, 2);
    const a = Math.abs(sum(wx / 210, wy / 210, 2) - 0.5), b = Math.abs(sum(wx / 95 + 50, wy / 95, 2) - 0.5);
    up[j * W + i] = 3.6 * Math.min(0.11, a) / 0.11 + 1.5 * Math.min(0.1, b) / 0.1 + 6 * sum(i / 260 + 3, j / 260, 2)
      - 2.6 * fold(j - midY - 3 * Math.sin(i / 90), 2.6) - 2.2 * fold(i - midX - 2 * Math.sin(j / 110), 2.4) + 0.5 * one(i / 1.6, j / 5) + 0.42 * one(i / 6, j / 1.5) + 0.3 * one(i * 1.7, j * 1.7);
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, o = k * 4;
    // the edges: torn out of the binding on the left, cut long ago on the other sides and worn since
    const left = 20 + 20 * sum(0.5, j / 60, 3) + 13 * sum(4, j / 9, 3) + 4 * one(9, j / 1.7), right = W - 12 - 5 * sum(8, j / 50, 3) - 2.4 * one(2, j / 3), top = 10 + 4 * sum(i / 60, 1, 3) + 2 * one(i / 3, 6), bottom = H - 13 - 7 * sum(i / 70, 5, 3) - 3 * one(i / 3.4, 12);
    const dl = i - left, din = Math.min(right - i, j - top, bottom - j), d = Math.min(dl, din);
    if (d <= 0) continue;
    const dx = up[k + 1] - up[k - 1] || 0, dy = (up[k + W] || 0) - (up[k - W] || 0), light = 1 - 0.115 * dx - 0.15 * dy;
    const blot = sum(i / 170 + 11, j / 170 + 4, 4), damp = Math.max(0, sum(i / 240 + 30, j / 200 + 8, 4) - 0.56) * 4, tide = fold(damp - 0.14, 0.05) * (0.4 + 0.6 * one(i / 30, j / 30));
    const spot = Math.max(0, one(i / 7.5 + 90, j / 7.5) - 0.9) * 9 * Math.max(0, sum(i / 120, j / 120 + 70, 2) - 0.42) * 5;
    const brown = Math.min(1, 0.62 * Math.exp(-d / 26) + 0.42 * Math.exp(-d / 100) + 0.26 * tide + 0.12 * Math.min(1, damp) + 0.55 * spot + 0.34 * Math.max(0, blot - 0.45) + 0.3 * (fold(j - midY - 3 * Math.sin(i / 90), 5) + fold(i - midX - 2 * Math.sin(j / 110), 5)));
    let r = 222 - 92 * brown, g = 203 - 112 * brown, b = 161 - 112 * brown;
    // torn fibres are paler than the face of the paper
    const pulp = Math.max(0, 1 - dl / (5 + 9 * one(7, j / 6)));
    if (pulp > 0) { r += (232 - r) * 0.7 * pulp; g += (218 - g) * 0.7 * pulp; b += (184 - b) * 0.7 * pulp; }
    const l = Math.max(0.62, Math.min(1.16, light)) * (0.975 + 0.05 * one(i / 1.2 + 5, j / 1.2));
    px[o] = r * l; px[o + 1] = g * l; px[o + 2] = b * l; px[o + 3] = 255 * Math.min(1, d / 1.6);
  }
  x.putImageData(img, 0, 0);
  if (SKETCH[sketch]) { x.globalCompositeOperation = "multiply"; x.lineCap = x.lineJoin = "round"; SKETCH[sketch](pen(x, seed), x); }
  return c.toDataURL("image/webp", 0.92);
}

/** A steel pen in an unsteady hand: line(points) thick and thin, a little beside where it was meant; hatch(...) fills a shape with strokes. */
function pen(x, seed) {
  let q = 7 + seed * 104729;
  const rnd = (a = 0, b = 1) => a + ((q = (q * 16807) % 2147483647) / 2147483647) * (b - a);
  const line = (pts, w = 1.7, a = 0.78) => {
    let wob = 0;
    for (let n = 1; n < pts.length; n++) {
      const [x0, y0] = pts[n - 1], [x1, y1] = pts[n], len = Math.hypot(x1 - x0, y1 - y0), k = Math.max(2, Math.round(len / 5));
      for (let i = 0; i < k; i++) {
        const was = wob; wob = wob * 0.8 + rnd(-0.55, 0.55);
        const p = (t, o) => [x0 + (x1 - x0) * t - ((y1 - y0) / (len || 1)) * o, y0 + (y1 - y0) * t + ((x1 - x0) / (len || 1)) * o];
        x.strokeStyle = `rgba(48,30,20,${a * rnd(0.78, 1)})`; x.lineWidth = w * (0.72 + 0.5 * Math.sin(((n * 3 + i) / k) * 2.6) ** 2 + rnd(0, 0.22));
        x.beginPath(); x.moveTo(...p(i / k, was)); x.lineTo(...p((i + 1) / k, wob)); x.stroke();
      }
    }
  };
  const round = (cx, cy, rx, ry, w, a0 = 0, a1 = 6.5) => line(Array.from({ length: 25 }, (_, i) => { const t = a0 + ((a1 - a0) * i) / 24; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; }), w);
  /** Strokes from left(y) to right(y), for y between a and b. */
  const hatch = (a, b, left, right, gap = 4, w = 1.6) => { for (let y = a; y < b; y += gap * rnd(0.7, 1.2)) line([[left(y) + rnd(-2, 2), y + rnd(-1, 3)], [right(y) + rnd(-2, 2), y + rnd(-5, 1)]], w, 0.72); };
  return { line, round, hatch, rnd };
}
const CX = W / 2 + 10, Y = 760; // where the drawings stand
/** In a child's hand, pressed hard. */
function child(x, text, lean) {
  x.save(); x.translate(CX, Y + 34); x.rotate(lean); x.textAlign = "center"; x.fillStyle = "rgba(70,14,12,.86)";
  [...text].forEach((l, i) => { x.save(); x.translate((i - (text.length - 1) / 2) * 47, 7 * Math.sin(i * 2.4)); x.rotate(0.11 * Math.sin(i * 3.7)); x.font = `${64 + 8 * Math.sin(i * 1.9)}px 'IM Fell', Georgia, serif`; for (const [a, b] of [[0, 0], [1.6, 0.8], [-0.8, 1.4]]) x.fillText(l, a, b); x.restore(); });
  x.restore();
}
const SKETCH = {
  house({ line, hatch }) {
    line([[CX - 95, Y + 90], [CX - 92, Y - 10], [CX, Y - 92], [CX + 94, Y - 8], [CX + 95, Y + 92]]); line([[CX - 150, Y + 92], [CX + 165, Y + 90]]); line([[CX - 112, Y + 4], [CX, Y - 95], [CX + 114, Y + 6]]);
    line([[CX - 18, Y + 90], [CX - 18, Y + 36], [CX + 18, Y + 36], [CX + 18, Y + 90]]);
    for (const [a, b] of [[-62, 14], [40, 14], [-11, -46]]) line([[CX + a, Y + b], [CX + a + 24, Y + b], [CX + a + 24, Y + b + 28], [CX + a, Y + b + 28], [CX + a, Y + b]]);
    hatch(Y - 45, Y - 19, () => CX - 11, () => CX + 13, 2.6); // the attic window
    line([[CX + 140, Y + 90], [CX + 136, Y + 10], [CX + 150, Y - 40]]); line([[CX + 137, Y + 24], [CX + 116, Y - 14]]); line([[CX + 142, Y - 8], [CX + 172, Y - 32]]);
  },
  table({ line, round, hatch }) {
    round(CX, Y, 150, 52, 1.8); line([[CX - 128, Y + 30], [CX - 128, Y + 100]]); line([[CX + 128, Y + 30], [CX + 128, Y + 100]]);
    for (const [a, b] of [[0, 28], [-92, 0], [92, 0], [0, -28]]) { round(CX + a, Y + b, 25, 9, 1.3); round(CX + a, Y + b, 15, 5, 1); }
    hatch(Y + 24, Y + 33, () => CX - 15, () => CX + 15, 2.4, 1.1); // hers
  },
  shadow({ line, hatch, round }) {
    line([[CX - 70, Y + 112], [CX - 70, Y - 128], [CX + 70, Y - 128], [CX + 70, Y + 112]]); line([[CX - 82, Y + 112], [CX - 82, Y - 140], [CX + 82, Y - 140], [CX + 82, Y + 112]]); line([[CX - 160, Y + 113], [CX + 160, Y + 111]]);
    const r = (y) => (y < Y - 14 ? 20 * Math.sqrt(Math.max(0, 1 - ((y - Y + 32) / 22) ** 2)) : 13 + (y - Y + 14) * 0.17);
    for (let i = 0; i < 2; i++) hatch(Y - 54, Y + 110, (y) => CX - r(y), (y) => CX + r(y), 2.3, 2.3);
    round(CX, Y - 32, 21, 23, 1.6);
  },
  box({ line, round }) {
    line([[CX - 120, Y + 20], [CX - 120, Y + 62], [CX + 70, Y + 74], [CX + 70, Y + 32], [CX - 120, Y + 20], [CX - 40, Y - 40], [CX + 140, Y - 30], [CX + 70, Y + 32]]); line([[CX + 140, Y - 30], [CX + 140, Y + 12], [CX + 70, Y + 74]]);
    for (let i = 0; i < 11; i++) { const t = i / 11, a = i < 5 ? [CX - 110 + 42 * i, Y + 13 + 2.6 * i] : i < 8 ? [CX + 88 + 20 * (i - 5), Y + 8 - 17 * (i - 5)] : [CX - 6 + 44 * (i - 8), Y - 34 + 3 * (i - 8)], b = ((i * 5) % 7) - 3; line([a, [a[0] + b, a[1] - 13]], 1.9); line([[a[0] + b - 5, a[1] - 13 + (i % 2)], [a[0] + b + 5, a[1] - 14]], 2); void t; }
    round(CX - 25, Y + 46, 7, 7, 1);
  },
  toymaker({ line, round }) { // nine candles
    round(CX, Y - 6, 110, 26, 1.7); line([[CX - 110, Y - 4], [CX - 108, Y + 54]]); line([[CX + 110, Y - 4], [CX + 108, Y + 54]]); round(CX, Y + 54, 108, 26, 1.7, 0, Math.PI); round(CX, Y + 68, 152, 34, 1.5, -0.2, Math.PI + 0.2);
    for (let i = 0; i < 9; i++) { const a = CX - 84 + i * 21, b = Y - 6 + 12 * Math.sin(i * 2.1); line([[a, b], [a + 1, b - 44]], 2.1); line([[a + 1, b - 46], [a + 1, b - 52]], 1); }
  },
  police({ line, hatch, round }) {
    round(CX, Y + 62, 150, 30, 1.6); round(CX, Y + 60, 96, 17, 1.4); hatch(Y + 48, Y + 74, (y) => CX - 90 * Math.sqrt(Math.max(0, 1 - ((y - Y - 60) / 16) ** 2)), (y) => CX + 90 * Math.sqrt(Math.max(0, 1 - ((y - Y - 60) / 16) ** 2)), 2.6);
    line([[CX + 122, Y - 96], [CX + 84, Y + 14]], 3); line([[CX + 111, Y - 100], [CX + 134, Y - 92]], 2.6); line([[CX + 70, Y + 8], [CX + 99, Y + 18], [CX + 84, Y + 58], [CX + 66, Y + 50], [CX + 70, Y + 8]], 1.8);
  },
  opposite({ line, hatch, round }) { // the die, and who sits behind it
    line([[CX - 40, Y + 40], [CX + 6, Y + 58], [CX + 6, Y + 108], [CX - 40, Y + 88], [CX - 40, Y + 40], [CX - 2, Y + 24], [CX + 44, Y + 40], [CX + 6, Y + 58]]); line([[CX + 44, Y + 40], [CX + 44, Y + 88], [CX + 6, Y + 108]]);
    round(CX + 1, Y + 41, 5, 2.6, 3); for (const [a, b] of [[-28, 58], [-17, 73], [-6, 90]]) round(CX + a, Y + b, 2.6, 3.4, 3);
    const r = (y) => (y < Y - 58 ? 24 * Math.sqrt(Math.max(0, 1 - ((y - Y + 78) / 27) ** 2)) : Math.min(66, 15 + (y - Y + 58) * 1.3));
    for (let i = 0; i < 2; i++) hatch(Y - 104, Y + 14, (y) => CX - r(y), (y) => CX + r(y), 2.4, 2.2);
    line([[CX - 170, Y + 16], [CX - 66, Y + 15]]); line([[CX + 66, Y + 15], [CX + 170, Y + 17]]);
  },
  bench({ line, rnd }) { // copied from his book: what he had crossed out
    for (let j = 0; j < 3; j++) { const y = Y - 40 + j * 46, a = CX - 150 + 20 * j, b = CX + 140 - 34 * j; for (let i = 0; i < 9; i++) line(Array.from({ length: 12 }, (_, n) => [a + ((b - a) * n) / 11, y + rnd(-11, 11)]), 2, 0.6); }
  },
  nailed({ line }) { // twelve, and one for luck
    for (let i = 0; i < 13; i++) { const a = CX - 180 + i * 30, bent = [0, 0, 7, 0, -6, 0, 0, 10, 0, 0, -8, 0, 0][i]; line([[a, Y - 34], [a, Y + 6], [a + bent, Y + 46]], 2.2); line([[a - 8, Y - 35], [a + 8, Y - 36]], 2.7); }
  },
  last: (p, x) => child(x, "YOUR TURN", -0.045),
  name: (p, x) => child(x, "SHE LOST", 0.035),
};
