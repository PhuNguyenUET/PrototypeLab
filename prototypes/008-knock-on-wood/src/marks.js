// What years of this have left in the table top: the open grain, cuts of a knife, rings of glasses, wax, and a tally of the games you have played.
// One picture laid over the wood; every line is dark with a pale edge, so that it looks cut in.
import * as W from "./world.js";

const { THREE } = W, S = 3072, R = 0.632; // R: half the panel, rim to rim
export function marks(y) {
  let seed = 11; const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const tex = W.canvasTex(S, S, (x) => {
    x.translate(S / 2, S / 2); x.scale(S / 2048, S / 2048); x.lineCap = "round";
    const cut = (pts, w, a) => { for (const [o, c] of [[1.5, `rgba(214,160,110,${a * 0.17})`], [0, `rgba(8,4,2,${a})`]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); pts.forEach(([p, q], i) => (i ? x.lineTo(p + o, q + o) : x.moveTo(p + o, q + o))); x.stroke(); } };
    // the grain standing open where the varnish has gone
    for (let i = 0; i < 520; i++) { const u = rnd(-1000, 1000), v = rnd(-1000, 1000), l = rnd(40, 330), b = rnd(-7, 7), p = []; for (let k = 0; k <= 8; k++) p.push([u + (l * k) / 8, v + b * Math.sin((k / 8) * 3.1)]); x.strokeStyle = `rgba(6,3,1,${rnd(0.12, 0.42)})`; x.lineWidth = rnd(0.8, 2.6); x.beginPath(); p.forEach(([a, c], k) => (k ? x.lineTo(a, c) : x.moveTo(a, c))); x.stroke(); }
    // a knife, many times, mostly in front of where somebody sat
    for (let i = 0; i < 64; i++) { const a = rnd(0, 6.283), r = rnd(120, 860), u = Math.cos(a) * r, v = Math.sin(a) * r, d = rnd(-0.6, 0.6) + (i % 3 ? 0 : 1.3), l = rnd(30, 190); cut([[u, v], [u + Math.cos(d) * l * 0.5, v + Math.sin(d) * l * 0.5 + rnd(-3, 3)], [u + Math.cos(d) * l, v + Math.sin(d) * l]], rnd(1.2, 3.2), rnd(0.35, 0.8)); }
    // glasses
    for (const [u, v, r, a] of [[-560, 330, 58, 0.34], [-515, 372, 58, 0.22], [610, -250, 64, 0.3], [250, 700, 50, 0.26], [-240, -640, 60, 0.3]]) for (let i = 0; i < 5; i++) { x.strokeStyle = `rgba(10,5,3,${a})`; x.lineWidth = rnd(1.5, 5); x.beginPath(); const s = rnd(0, 6.283); x.arc(u + rnd(-1.5, 1.5), v + rnd(-1.5, 1.5), r + rnd(-2, 2), s, s + rnd(2.5, 5.6)); x.stroke(); }
    // where a candle fell over once
    for (const [u, v, r] of [[430, 420, 74], [-700, -120, 46]]) { const g = x.createRadialGradient(u, v, 2, u, v, r); g.addColorStop(0, "rgba(0,0,0,.85)"); g.addColorStop(0.45, "rgba(4,2,1,.6)"); g.addColorStop(1, "rgba(10,5,2,0)"); x.fillStyle = g; x.beginPath(); x.ellipse(u, v, r, r * 0.72, 0.4, 0, 6.3); x.fill(); }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.95, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.position.y = y + 0.0004; m.receiveShadow = true; m.renderOrder = -1;
  return m;
}

/** On your side of the table, in fives: a scratch for every game you have played, as many as there is room for (TALLY). */
export const TALLY = 50;
export function tally(y, z) {
  const FIVE = 0.062, WIDE = (TALLY / 5) * FIVE, HIGH = 0.05, PX = 3200, S1 = PX / WIDE; // pixels to a metre: finer than the wood, because it is read
  const canvas = Object.assign(document.createElement("canvas"), { width: PX, height: Math.ceil(HIGH * S1) }), x = canvas.getContext("2d"), tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.95, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  m.position.set(0, y + 0.0006, z); m.receiveShadow = true;
  let shown = -1;
  /** n games. The row stays in the middle of your side, however long it is. */
  m.userData.show = (n) => {
    n = Math.max(0, Math.min(TALLY, n | 0));
    if (n === shown) return;
    shown = n;
    x.clearRect(0, 0, canvas.width, canvas.height); x.lineCap = "round";
    const left = (PX - Math.ceil(n / 5) * FIVE * S1) / 2, mm = S1 / 1000;
    for (let i = 0; i < n; i++) {
      let seed = 97 + i * 7919; const rnd = (a) => { seed = (seed * 48271) % 2147483647; return (seed / 2147483647 - 0.5) * 2 * a * mm; };
      const at = left + (Math.floor(i / 5) * FIVE * 1000 + 8) * mm, mid = canvas.height / 2, k = i % 5;
      const [a, b] = k < 4 ? [[at + k * 10 * mm + rnd(1), mid - 16 * mm + rnd(2)], [at + k * 10 * mm + rnd(2), mid + 16 * mm + rnd(2)]] : [[at - 6 * mm + rnd(1), mid + 10 * mm + rnd(2)], [at + 37 * mm + rnd(1), mid - 11 * mm + rnd(2)]];
      // a cut: a pale lip where the light catches it, the dark of it, wider where the knife went in, and a thin tail
      for (const [off, c, w] of [[1.1, "rgba(222,168,116,.5)", 2], [0, "rgba(9,5,3,.95)", 2.1]]) {
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = (-dy / l) * w * mm * 0.5, ny = (dx / l) * w * mm * 0.5, o = off * mm;
        x.fillStyle = c; x.beginPath(); x.moveTo(a[0] + nx * 0.5 + o, a[1] + ny * 0.5 + o);
        x.quadraticCurveTo(a[0] + dx * 0.4 + nx * 1.3 + o, a[1] + dy * 0.4 + ny * 1.3 + o, b[0] + o, b[1] + o);
        x.quadraticCurveTo(a[0] + dx * 0.4 - nx * 1.3 + o, a[1] + dy * 0.4 - ny * 1.3 + o, a[0] - nx * 0.5 + o, a[1] - ny * 0.5 + o); x.fill();
      }
    }
    tex.needsUpdate = true;
  };
  return m;
}
