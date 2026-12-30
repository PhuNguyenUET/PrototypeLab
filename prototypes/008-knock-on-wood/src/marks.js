// What years of this have left in the table top: the open grain, cuts of a knife, rings of glasses, wax, a tally somebody kept.
// One picture laid over the wood; every line is dark with a pale edge, so that it looks cut in.
import * as W from "./world.js";

const { THREE } = W, S = 2048, R = 0.69;
export function marks(y) {
  let seed = 11; const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const tex = W.canvasTex(S, S, (x) => {
    x.translate(S / 2, S / 2); x.lineCap = "round";
    const cut = (pts, w, a) => { for (const [o, c] of [[1.5, `rgba(214,160,110,${a * 0.17})`], [0, `rgba(8,4,2,${a})`]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); pts.forEach(([p, q], i) => (i ? x.lineTo(p + o, q + o) : x.moveTo(p + o, q + o))); x.stroke(); } };
    // boards, and the grain standing open where the varnish has gone
    for (const at of [-690, -395, -120, 165, 470, 755]) { const p = []; for (let i = -S / 2; i <= S / 2; i += 60) p.push([i, at + rnd(-1.6, 1.6)]); cut(p, 4.5, 0.75); }
    for (let i = 0; i < 520; i++) { const u = rnd(-1000, 1000), v = rnd(-1000, 1000), l = rnd(40, 330), b = rnd(-7, 7), p = []; for (let k = 0; k <= 8; k++) p.push([u + (l * k) / 8, v + b * Math.sin((k / 8) * 3.1)]); x.strokeStyle = `rgba(6,3,1,${rnd(0.12, 0.42)})`; x.lineWidth = rnd(0.8, 2.6); x.beginPath(); p.forEach(([a, c], k) => (k ? x.lineTo(a, c) : x.moveTo(a, c))); x.stroke(); }
    // a knife, many times, mostly in front of where somebody sat
    for (let i = 0; i < 64; i++) { const a = rnd(0, 6.283), r = rnd(120, 860), u = Math.cos(a) * r, v = Math.sin(a) * r, d = rnd(-0.6, 0.6) + (i % 3 ? 0 : 1.3), l = rnd(30, 190); cut([[u, v], [u + Math.cos(d) * l * 0.5, v + Math.sin(d) * l * 0.5 + rnd(-3, 3)], [u + Math.cos(d) * l, v + Math.sin(d) * l]], rnd(1.2, 3.2), rnd(0.35, 0.8)); }
    // glasses
    for (const [u, v, r, a] of [[-560, 330, 58, 0.34], [-515, 372, 58, 0.22], [610, -250, 64, 0.3], [250, 700, 50, 0.26], [-240, -640, 60, 0.3]]) for (let i = 0; i < 5; i++) { x.strokeStyle = `rgba(10,5,3,${a})`; x.lineWidth = rnd(1.5, 5); x.beginPath(); const s = rnd(0, 6.283); x.arc(u + rnd(-1.5, 1.5), v + rnd(-1.5, 1.5), r + rnd(-2, 2), s, s + rnd(2.5, 5.6)); x.stroke(); }
    // where a candle fell over once
    for (const [u, v, r] of [[430, 420, 74], [-700, -120, 46]]) { const g = x.createRadialGradient(u, v, 2, u, v, r); g.addColorStop(0, "rgba(0,0,0,.85)"); g.addColorStop(0.45, "rgba(4,2,1,.6)"); g.addColorStop(1, "rgba(10,5,2,0)"); x.fillStyle = g; x.beginPath(); x.ellipse(u, v, r, r * 0.72, 0.4, 0, 6.3); x.fill(); }
    // a tally on your side, in fives, and one that was not finished
    for (let i = 0; i < 23; i++) { const five = Math.floor(i / 5), u = -330 + five * 92 + (i % 5) * 15, v = 812 + rnd(-4, 4); if (i % 5 < 4) cut([[u, v - 24 + rnd(-3, 3)], [u + rnd(-3, 3), v + 24]], 3.2, 0.85); else cut([[u - 70, v + 15], [u - 4, v - 17]], 3.2, 0.85); }
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(R, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.95, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.position.y = y + 0.0004; m.receiveShadow = true; m.renderOrder = -1;
  return m;
}
