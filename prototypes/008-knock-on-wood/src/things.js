// Every small thing you can carry, as a thing: at its real size or a little over, lying or standing on y = 0.
// relics.js holds the ones that were taken from somebody; photographs of all of them are made there too.
import * as W from "./world.js";
import { V, TAU, rbox, turn, sweep, cut, wrap, bend, put, metal, wood, pine, plain, gloss, glass, drawn } from "./make.js";
import { nail } from "./box.js";
import * as Goods from "./goods.js";
import { SMALL } from "./small.js";

const { THREE } = W;
const UP = -Math.PI / 2;
const lay = (o, rx = 0, ry = 0, rz = 0, y = 0) => { const g = new THREE.Group(); o.rotation.set(rx, ry, rz, "YXZ"); g.add(o); o.updateMatrixWorld(true); o.position.y += y - new THREE.Box3().setFromObject(o).min.y; return g; };
const found = (id, max, rx = 0, ry = 0, rz = 0) => lay(W.model(id, { max }), rx, ry, rz);

// ---------- cloth, paper, print ----------
const fibres = (x, w, h, a, n = 900) => { for (let i = 0; i < n; i++) { x.strokeStyle = `rgba(${i % 2 ? "255,240,210" : "40,24,10"},${a * Math.random()})`; x.lineWidth = 1; const px = Math.random() * w, py = Math.random() * h; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.random() * 16 - 8, py + Math.random() * 6 - 3); x.stroke(); } };
const old = (x, w, h, colour, stain = "90,60,20") => { x.fillStyle = colour; x.fillRect(0, 0, w, h); fibres(x, w, h, 0.14); const v = x.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.62); v.addColorStop(0, `rgba(${stain},0)`); v.addColorStop(1, `rgba(${stain},.55)`); x.fillStyle = v; x.fillRect(0, 0, w, h); };
const say = (x, text, px, py, font, colour = "#24160c", align = "center") => { x.font = font; x.fillStyle = colour; x.textAlign = align; x.textBaseline = "middle"; x.fillText(text, px, py); };
const FELL = "'IM Fell', Georgia, serif";
/** A sheet that does not lie flat. curl: how far its ends come up. */
const sheet = (w, h, curl, mat, twist = 0) => { const g = new THREE.Group(); put(g, bend(new THREE.PlaneGeometry(w, h, 40, 28).rotateX(UP), (v) => { const a = v.x / (w / 2), b = v.z / (h / 2); v.y = 0.0006 + curl * (0.75 * Math.abs(a) ** 2.6 + 0.25 * a * b * twist + 0.2 * b * b) + 0.0004 * Math.sin(a * 5 + b * 3); if (v.y < 0.0004) v.y = 0.0004; }), mat); return g; };
/** Somebody at a photograph's distance. */
const sitter = (x, px, py, s, tone) => { x.fillStyle = tone; x.beginPath(); x.ellipse(px, py, 11 * s, 14 * s, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(px - 26 * s, py + 58 * s); x.quadraticCurveTo(px - 24 * s, py + 18 * s, px, py + 16 * s); x.quadraticCurveTo(px + 24 * s, py + 18 * s, px + 26 * s, py + 58 * s); x.fill(); };

// ---------- on the board: where nobody goes past without a fight ----------
/** A sword that somebody left standing in the ground, 7 cm of it showing. i: which one, so that no two lean alike. */
export function grave(i = 0) {
  const g = new THREE.Group(), sword = new THREE.Group(), brass = metal("gold"), steel = metal("silver"), dirt = plain(0x2a1c11, { roughness: 1 }), a = i * 2.4 + 0.5;
  const blade = (w0, w1, L) => { const b = new THREE.CylinderGeometry(w0, w1, L, 4, 1).toNonIndexed(); b.scale(1, 1, 0.26); b.computeVertexNormals(); return b; };
  put(sword, blade(0.0044, 0.0036, 0.05), steel, 0, 0.021, 0);
  put(sword, bend(rbox(0.0285, 0.0032, 0.0042, 0.0012, 5), (v) => { v.y -= 14 * v.x * v.x; v.z *= 1 + 18 * Math.abs(v.x); }), brass, 0, 0.0475, 0);
  put(sword, sweep([[0, 0.048, 0], [0, 0.056, 0], [0, 0.0645, 0]], (t, q) => 0.0019 + 0.0004 * Math.sin(t * Math.PI) + 0.00022 * Math.sin(t * 62 + q), { seg: 90, sides: 18 }), plain(0x2c140c, { roughness: 0.85 }));
  put(sword, new THREE.SphereGeometry(0.0035, 28, 20), brass, 0, 0.0672, 0).scale.set(1, 1, 0.72);
  if (i % 2) put(sword, sweep([[0.002, 0.05, 0.0022], [0.0045, 0.044, 0.0034], [0.0032, 0.036, 0.0042], [0.0056, 0.028, 0.0034]], (t, q) => 0.0009 + 0.0011 * t * Math.abs(Math.cos(q)), { seg: 50, sides: 12 }), cloth(0x5e1a14)); // a strip of somebody's sleeve
  sword.rotation.set(0.1 * Math.cos(a), 0.5 + 0.7 * Math.sin(a), 0.15 * (i % 2 ? -1 : 1), "ZXY");
  g.add(sword);
  put(g, bend(new THREE.SphereGeometry(0.0185, 60, 30, 0, TAU, 0, Math.PI / 2), (v) => { const r = Math.hypot(v.x, v.z) / 0.0185, t = Math.atan2(v.z, v.x); v.y = 0.0085 * (1 - r * r) * (1 + 0.16 * Math.sin(t * 5 + i) + 0.12 * Math.sin(t * 11)) - (r < 0.2 ? 0.0012 : 0); const k = 1 + 0.09 * Math.sin(t * 3 + i * 2) + 0.04 * Math.sin(t * 8); v.x *= k; v.z *= k; }), dirt);
  for (let j = 0; j < 16; j++) { const t = j * 2.4 + i, r = 0.006 + ((j * 7 + i * 3) % 13) * 0.0011, s = 0.0009 + ((j * 5) % 7) * 0.00025; put(g, new THREE.IcosahedronGeometry(s, 0), dirt, Math.cos(t) * r, Math.max(0.0006, 0.0082 * (1 - (r / 0.0185) ** 2)), Math.sin(t) * r, j, t, 0); }
  return g;
}

// ---------- a button: the money, and an eye ----------
let buttonGeo = null;
/** One sewing button, 2.2 cm across, 3.4 mm thick, lying on y = 0. Shared: do not throw it away. */
export function buttonShape() {
  if (buttonGeo) return buttonGeo;
  const g = cut((s, Path) => { s.absarc(0, 0, 0.011, 0, TAU); for (let i = 0; i < 4; i++) { const h = new Path(), a = (i + 0.5) * TAU / 4; h.absarc(Math.cos(a) * 0.0027, Math.sin(a) * 0.0027, 0.00105, 0, TAU, true); s.holes.push(h); } }, 0.0024, 0.0007, { seg: 14, steps: 2 });
  g.rotateX(UP);
  const p = g.attributes.position;
  // turned: a rim, and a hollow inside it
  for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); if (p.getY(i) > 0.0012) p.setY(i, p.getY(i) + 0.001 * Math.exp(-(((r - 0.0096) / 0.0012) ** 2))); }
  const rim = turn([[0.0072, 0.0021], [0.0079, 0.0026], [0.0087, 0.0034], [0.0095, 0.0035], [0.0103, 0.0031], [0.0107, 0.0022]], { round: true, seg: 40 }).toNonIndexed(), a = g.attributes, b = rim.attributes, out = new THREE.BufferGeometry();
  for (const k of ["position", "normal", "uv"]) { const n = a[k].itemSize, arr = new Float32Array(a[k].array.length + b[k].array.length); arr.set(a[k].array); arr.set(b[k].array, a[k].array.length); out.setAttribute(k, new THREE.BufferAttribute(arr, n)); }
  out.computeVertexNormals();
  out.userData.keep = true;
  return (buttonGeo = out);
}
export const BUTTONS = [0x6a3f1e, 0xc7b48c, 0x26221f, 0x7a1f18, 0x8f6a34, 0x4a5a62, 0x9a8a70, 0x3d2413];

// ---------- the things ----------
const cloth = (c) => plain(c, { roughness: 1 });
const steel = () => metal("silver");
function key(kind) {
  const g = new THREE.Group(), m = metal(kind);
  put(g, turn([[0, 0], [0.0024, 0], [0.0024, 0.004], [0.0032, 0.0046], [0.0032, 0.0058], [0.0022, 0.0064], [0.0022, 0.033], [0.0034, 0.034], [0.0038, 0.0355], [0.003, 0.037], [0.0024, 0.0376]], { seg: 32 }), m);
  for (const [x, y] of [[-0.0052, 0.0435], [0.0052, 0.0435], [0, 0.0515]]) put(g, new THREE.TorusGeometry(0.0046, 0.0013, 16, 48), m, x, y, 0);
  put(g, wrap(cut((s) => { s.moveTo(0.0014, 0.0035); s.lineTo(0.0115, 0.0035); s.lineTo(0.0115, 0.0062); s.lineTo(0.0088, 0.0062); s.lineTo(0.0088, 0.0084); s.lineTo(0.0115, 0.0084); s.lineTo(0.0115, 0.0128); s.lineTo(0.0074, 0.0128); s.lineTo(0.0074, 0.0108); s.lineTo(0.005, 0.0108); s.lineTo(0.005, 0.0142); s.lineTo(0.0014, 0.0142); }, 0.0022, 0.0004), 20), m, 0, 0, -0.0011);
  return lay(g, UP, 0, 0.5);
}
function thimble(kind) {
  const g = new THREE.Group();
  const geo = turn([[0.0086, 0], [0.0092, 0.0006], [0.0092, 0.0018], [0.0084, 0.0024], [0.0082, 0.006], [0.0076, 0.0125], [0.0068, 0.0165], [0.005, 0.0188], [0.0025, 0.0196], [0, 0.0198]], { round: true, seg: 160 });
  // the pits that hold the needle
  bend(geo, (v) => { const r = Math.hypot(v.x, v.z), a = Math.atan2(v.z, v.x); if (v.y < 0.0065 || r < 0.0008) return; const row = v.y / 0.0014, pit = Math.max(0, Math.cos((a * 24 + Math.floor(row) * Math.PI)) * Math.sin(row * Math.PI) ** 2) ** 1.5, k = 1 - 0.075 * pit; v.x *= k; v.z *= k; });
  put(g, geo, metal(kind));
  g.scale.setScalar(1.5);
  return g;
}
function spoon(fancy) {
  const g = new THREE.Group(), m = metal(fancy ? "gold" : "silver");
  const bowl = new THREE.SphereGeometry(0.0105, 56, 28, 0, TAU, Math.PI / 2, Math.PI / 2);
  bend(bowl, (v) => { const k = v.z > 0 ? 1.5 : 1.28; v.z *= k; v.y *= 0.52; v.x *= 1 - Math.max(0, v.z) * 14; });
  const b = put(g, bowl, m, 0, 0.0062, 0.021); b.material = m.clone(); b.material.side = THREE.DoubleSide;
  put(g, sweep([[0, 0.0058, 0.0105], [0, 0.0066, 0.004], [0, 0.0042, -0.008], [0, 0.0026, -0.02], [0, 0.0036, -0.033]], (t, a) => (0.0013 + 0.0019 * Math.max(0, t - 0.35) ** 1.3 * 2.2) * (1 + 0.45 * Math.cos(2 * a)), { seg: 80, sides: 28 }), m);
  if (fancy) { put(g, new THREE.SphereGeometry(0.0034, 28, 20), m, 0, 0.0062, -0.036); for (const s of [-1, 1]) put(g, new THREE.TorusGeometry(0.0034, 0.0008, 12, 36), m, s * 0.0045, 0.0056, -0.0345, UP); put(g, new THREE.TorusGeometry(0.0026, 0.0006, 10, 32), m, 0, 0.0046, -0.029, 0.2); }
  else { const c = g.children[1]; c.scale.x = 1.35; }
  return g;
}
const MAKE = {
  bobble() {
    // a twisted elastic with two glass balls on it, and three hairs
    const g = new THREE.Group(), pts = [], cloth = plain(0x6e2230, { roughness: 0.95 });
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; pts.push([Math.cos(a) * 0.017 * (1 + 0.05 * Math.sin(a * 3)), 0.0026 + 0.0008 * Math.sin(a * 2 + 1), Math.sin(a) * 0.0145]); }
    put(g, sweep(pts, (t, a) => 0.0021 * (1 + 0.16 * Math.sin(a * 3 + t * TAU * 22)), { seg: 260, sides: 18, closed: true }), cloth);
    for (const [x, z] of [[-0.0062, 0.0178], [0.0066, 0.0186]]) { put(g, new THREE.SphereGeometry(0.0068, 48, 32), gloss(0xa8203a, { roughness: 0.08, clearcoat: 1, emissive: 0x240308 }), x, 0.0068, z); put(g, new THREE.TorusGeometry(0.003, 0.0009, 12, 36), metal("dull"), x * 0.8, 0.0062, z - 0.0056); }
    for (let i = 0; i < 3; i++) put(g, sweep([[-0.016 + i * 0.004, 0.004, -0.012], [-0.004 - i * 0.006, 0.0062, -0.021 - i * 0.002], [0.012 + i * 0.005, 0.003, -0.02 + i * 0.004], [0.029 - i * 0.002, 0.0008, -0.008 + i * 0.013]], 0.00022, { seg: 60, sides: 6 }), plain([0x2c1a10, 0x8a5a2a, 0x14100e][i], { roughness: 0.5 }));
    return g;
  },
  organ() {
    // ten holes, two plates, and a dent where it was dropped
    const g = new THREE.Group(), tin = metal("silver"), dark = plain(0x060403, { roughness: 1 }), W0 = 0.05, D0 = 0.0135;
    put(g, rbox(W0 * 0.98, 0.0042, D0, 0.0008, 3), plain(0x5a1712, { roughness: 0.6 }), 0, 0.0052, 0);
    for (const s of [-1, 1]) {
      const p = new THREE.PlaneGeometry(W0, D0 * 1.25, 80, 20).rotateX(UP);
      bend(p, (v) => { const a = v.x / (W0 / 2), b = v.z / (D0 * 0.625); v.y = 0.0036 * Math.sqrt(Math.max(0, 1 - b ** 4)) * (1 - 0.35 * Math.max(0, Math.abs(a) - 0.86) / 0.14) - 0.0011 * Math.exp(-((v.x - 0.011) ** 2 + (v.z - 0.001) ** 2) / 0.000009); });
      const m = put(g, p, tin.clone(), 0, 0.0052 + s * 0.0019, 0, s < 0 ? Math.PI : 0); m.material.side = THREE.DoubleSide;
    }
    for (let i = 0; i < 10; i++) put(g, new THREE.BoxGeometry(0.003, 0.0028, 0.0006), dark, (i - 4.5) * 0.0046, 0.0052, D0 / 2 + 0.0001);
    for (const x of [-1, 1]) { put(g, new THREE.SphereGeometry(0.0011, 20, 12), metal("brass"), x * W0 * 0.45, 0.0098, 0); }
    return lay(g, 0, 0.3, 0);
  },
  // --- found
  nail: () => { const n = nail(1.4); n.scale.setScalar(1.15); return lay(n, 0, 0.6, Math.PI / 2); },
  stub() {
    const g = new THREE.Group(), wax = gloss(0xd8c69c, { roughness: 0.5, clearcoat: 0.3, emissive: 0x2a1606 });
    const body = turn([[0, 0], [0.012, 0], [0.0132, 0.0012], [0.0112, 0.003], [0.0106, 0.008], [0.0102, 0.02], [0.0106, 0.0232], [0.0098, 0.0246], [0.0075, 0.0232], [0.004, 0.0215], [0, 0.021]], { round: true, seg: 72 });
    bend(body, (v) => { const a = Math.atan2(v.z, v.x), k = 1 + (v.y > 0.001 ? 0.07 * Math.sin(a * 3 + v.y * 120) : 0.16 * Math.sin(a * 4)); v.x *= k; v.z *= k; v.y += v.y > 0.018 ? 0.0024 * Math.sin(a + 1) : 0; });
    put(g, body, wax);
    for (const [a, h] of [[0.4, 0.017], [1.9, 0.012], [3.6, 0.019], [5.1, 0.009]]) { const c = Math.cos(a), s = Math.sin(a); put(g, sweep([[c * 0.0098, 0.0232, s * 0.0098], [c * 0.0112, 0.021, s * 0.0112], [c * 0.0112, 0.0232 - h * 0.6, s * 0.0112], [c * 0.0116, 0.0232 - h, s * 0.0116]], (t) => 0.0011 + 0.0011 * t ** 3, { seg: 30, sides: 16 }), wax); }
    put(g, sweep([[0, 0.02, 0], [0.0003, 0.024, 0.0002], [0.0014, 0.0275, 0.0004]], 0.0006, { seg: 16, sides: 10 }), cloth(0x14100c));
    put(g, new THREE.SphereGeometry(0.0008, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff7a20 }), 0.0014, 0.0277, 0.0004);
    return g;
  },
  leg() {
    const g = new THREE.Group(), geo = turn([[0, 0], [0.0042, 0], [0.0052, 0.002], [0.0042, 0.006], [0.0036, 0.0085], [0.0056, 0.0105], [0.0056, 0.0125], [0.004, 0.0145], [0.0052, 0.022], [0.0072, 0.031], [0.0066, 0.038], [0.0044, 0.0425], [0.0062, 0.0445], [0.0062, 0.047], [0.005, 0.049], [0.0052, 0.055], [0.0052, 0.06]], { round: true, seg: 48 });
    bend(geo, (v) => { if (v.y > 0.054) v.y += 0.004 * Math.sin(Math.atan2(v.z, v.x) * 5) + 0.003 * Math.sin(Math.atan2(v.z, v.x) * 11 + 1); });
    put(g, geo, wood(0xc08a62));
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.0042 * Math.sqrt((i + 0.5) / 9); put(g, new THREE.ConeGeometry(0.0012, 0.009 + (i % 3) * 0.003, 6), cloth(0xb98f58), Math.cos(a) * r, 0.0575, Math.sin(a) * r, 0.1 * Math.sin(a), 0, 0.12 * Math.cos(a)); }
    return lay(g, 0, 0.7, Math.PI / 2);
  },
  matchbox() {
    const g = new THREE.Group(), label = drawn("matchbox", 384, 256, (x) => { old(x, 384, 256, "#b98d3a"); x.strokeStyle = "#5a1410"; x.lineWidth = 9; x.strokeRect(18, 18, 348, 220); say(x, "ALDER", 192, 62, `bold 48px ${FELL}`, "#5a1410"); say(x, "SAFETY MATCHES", 192, 214, `26px ${FELL}`, "#5a1410"); x.fillStyle = "#1c0f08"; x.beginPath(); x.moveTo(192, 92); x.quadraticCurveTo(232, 140, 192, 188); x.quadraticCurveTo(152, 140, 192, 92); x.fill(); x.fillStyle = "rgba(50,30,14,.35)"; x.beginPath(); x.ellipse(290, 170, 90, 60, 0.4, 0, 7); x.fill(); });
    const card = cloth(0x7d6540), strike = cloth(0x2c1c18);
    put(g, rbox(0.036, 0.0115, 0.025, 0.0009), [card, card, label, card, strike, strike], 0, 0.0058, 0);
    put(g, rbox(0.034, 0.0085, 0.0222, 0.0006), card, 0.0095, 0.0056, 0);
    put(g, new THREE.PlaneGeometry(0.0085, 0.0196), cloth(0x120b07), 0.0222, 0.00992, 0, UP);
    for (let i = 0; i < 4; i++) { const z = -0.007 + i * 0.0046; put(g, rbox(0.012, 0.0016, 0.0016, 0.0003), cloth(0xcaa878), 0.0215, 0.0108 + (i % 2) * 0.0006, z, 0, 0.05 * (i - 1.5), 0.05); put(g, new THREE.SphereGeometry(0.0015, 16, 12), cloth(i === 2 ? 0x18100e : 0x6d1a14), 0.0276, 0.0111 + (i % 2) * 0.0006, z).scale.x = 1.35; }
    return g;
  },
  glasses: () => found("round_spectacles", 0.062),
  button() {
    const g = new THREE.Group(), red = cloth(0x7c1414), b = put(g, buttonShape(), gloss(0x14100e, { roughness: 0.2 }), 0, 0, 0);
    b.scale.setScalar(1.7);
    for (const [a, c] of [[0.5, 2.5], [1.5, 3.5]]) { const p = (k) => { const q = k * TAU / 4; return [Math.cos(q) * 0.0046, Math.sin(q) * 0.0046]; }, [x0, z0] = p(a), [x1, z1] = p(c); put(g, sweep([[x0, 0.002, z0], [x0 * 0.9, 0.0052, z0 * 0.9], [0, 0.0066, 0], [x1 * 0.9, 0.0052, z1 * 0.9], [x1, 0.002, z1]], 0.0008, { seg: 30, sides: 12 }), red); }
    put(g, sweep([[0.003, 0.001, 0.003], [0.012, 0.0008, 0.014], [0.024, 0.0008, 0.012], [0.027, 0.0008, 0.021]], 0.0006, { seg: 40, sides: 10 }), red);
    return g;
  },
  thread() {
    const g = new THREE.Group(), w = pine(0xc89a70), red = gloss(0x8c1512, { roughness: 0.55, clearcoat: 0.2 });
    for (const y of [0, 0.024]) put(g, turn([[0, 0], [0.0112, 0], [0.0118, 0.001], [0.0118, 0.0032], [0.0105, 0.0046], [0.006, 0.005], [0, 0.005]], { seg: 56 }), w, 0, y, 0);
    const wound = []; for (let i = 0; i <= 120; i++) wound.push([0.0092 + 0.0005 * Math.sin(i * 0.052) + 0.00032 * Math.abs(Math.sin(i * 0.42)), 0.0042 + (0.0202 * i) / 120]);
    put(g, turn(wound, { seg: 56 }), red);
    put(g, sweep([[0.0094, 0.012, 0], [0.012, 0.006, 0.006], [0.014, 0.0008, 0.012], [0.022, 0.0007, 0.014], [0.026, 0.0007, 0.006], [0.031, 0.0007, 0.01]], 0.00055, { seg: 60, sides: 10 }), red);
    return g;
  },
  hinge() {
    const g = new THREE.Group(), m = metal("iron");
    const half = (s) => wrap(cut((q, Path) => { const w = s * 0.019; q.moveTo(0, -0.019); q.lineTo(w, -0.016); q.lineTo(w, 0.016); q.lineTo(0, 0.019); for (const [x, y] of [[0.0075, 0.0105], [0.014, 0], [0.0075, -0.0105]]) { const h = new Path(); h.absarc(s * x, y, 0.0019, 0, TAU, true); q.holes.push(h); } }, 0.0017, 0.0004), 16);
    put(g, half(1), m, 0, 0.0018, 0, UP); const b = put(g, half(-1), m, 0, 0.0022, 0, UP); b.rotation.y = -0.5;
    for (let i = 0; i < 5; i++) put(g, turn([[0, 0], [0.0025, 0], [0.0029, 0.0004], [0.0029, 0.0068], [0.0025, 0.0072], [0, 0.0072]], { seg: 32 }), m, 0, 0.0029, -0.019 + i * 0.0077, Math.PI / 2);
    return g;
  },
  key: () => key("brass"),
  spareKey() {
    const g = key("iron"), tag = new THREE.Group(), red = cloth(0x6d1712);
    put(tag, cut((s, Path) => { s.moveTo(-0.012, -0.007); s.lineTo(0.008, -0.007); s.lineTo(0.013, -0.003); s.lineTo(0.013, 0.003); s.lineTo(0.008, 0.007); s.lineTo(-0.012, 0.007); const h = new Path(); h.absarc(0.0095, 0, 0.0013, 0, TAU, true); s.holes.push(h); }, 0.0008, 0.0002), cloth(0xb79f72), 0, 0.0004, 0, UP);
    tag.position.set(0.014, 0, 0.018); tag.rotation.y = 0.5;
    g.add(tag); put(g, sweep([[0.022, 0.001, 0.0135], [0.019, 0.004, 0.004], [0.012, 0.0036, -0.006], [0.01, 0.001, -0.014]], 0.0007, { seg: 40, sides: 10 }), red);
    return g;
  },
  moth() {
    const g = new THREE.Group(), wing = drawn("moth", 256, 256, (x) => {
      x.clearRect(0, 0, 256, 256); const s = x.createRadialGradient(10, 150, 10, 10, 150, 260); s.addColorStop(0, "#6b553c"); s.addColorStop(0.5, "#a08a68"); s.addColorStop(1, "#5a4630"); x.fillStyle = s; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 16; i++) { x.strokeStyle = "rgba(40,26,14,.5)"; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 150); x.quadraticCurveTo(120, 20 + i * 14, 256, i * 18 - 10); x.stroke(); }
      x.strokeStyle = "#3a281a"; x.lineWidth = 9; x.beginPath(); x.moveTo(150, 0); x.bezierCurveTo(120, 90, 190, 150, 150, 256); x.stroke(); x.fillStyle = "#1c100a"; x.beginPath(); x.arc(110, 110, 17, 0, 7); x.fill(); x.fillStyle = "#c9b48a"; x.beginPath(); x.arc(110, 110, 8, 0, 7); x.fill(); fibres(x, 256, 256, 0.3, 1500);
    });
    const fur = cloth(0x5d4832), upper = (s) => { s.moveTo(0, 0); s.bezierCurveTo(0.006, 0.01, 0.018, 0.0175, 0.0265, 0.0165); s.bezierCurveTo(0.0275, 0.011, 0.022, 0.003, 0.016, -0.001); s.bezierCurveTo(0.01, -0.004, 0.004, -0.003, 0, 0); }, lower = (s) => { s.moveTo(0, 0); s.bezierCurveTo(0.008, 0.001, 0.0165, -0.002, 0.0185, -0.008); s.bezierCurveTo(0.016, -0.0155, 0.008, -0.016, 0.003, -0.0105); s.lineTo(0, 0); };
    for (const side of [-1, 1]) for (const [draw, y, lift] of [[lower, 0.0022, 0.09], [upper, 0.003, 0.17]]) { const s = new THREE.Shape(); draw(s); const q = new THREE.ShapeGeometry(s, 24), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 36, uv.getY(i) * 28 + 0.5); q.rotateX(UP); const m = put(g, q, wing, side * 0.0012, y, -0.001); m.scale.x = side; m.rotation.z = side * lift; }
    put(g, sweep([[0, 0.0036, -0.0085], [0, 0.0044, -0.004], [0, 0.0036, 0.004], [0, 0.0022, 0.0135]], (t, a) => (t < 0.3 ? 0.0032 : 0.0029 * (1 - ((t - 0.3) / 0.7) ** 2) + 0.0006) * (1 + 0.05 * Math.sin(t * 60) + 0.04 * Math.sin(a * 9)), { seg: 90, sides: 28 }), fur);
    put(g, new THREE.SphereGeometry(0.0021, 20, 14), fur, 0, 0.0038, -0.0104);
    for (const s of [-1, 1]) put(g, sweep([[s * 0.0008, 0.0044, -0.012], [s * 0.004, 0.006, -0.0165], [s * 0.0095, 0.005, -0.0185]], (t) => 0.00045 * (1 - 0.6 * t), { seg: 24, sides: 8 }), fur);
    return g;
  },
  straw() {
    const g = new THREE.Group(), m = gloss(0xc9a550, { roughness: 0.5, side: THREE.DoubleSide });
    put(g, sweep([[-0.013, 0.0028, 0.003], [0, 0.0028, 0], [0.012, 0.003, -0.002]], (t, a) => 0.0024 + 0.00012 * Math.cos(a * 9) + (Math.abs(t - 0.62) < 0.025 ? 0.0006 : 0), { seg: 70, sides: 40, ends: false }), m);
    for (let i = 0; i < 3; i++) put(g, sweep([[-0.032 + i * 0.003, 0.0013, 0.012 + i * 0.0042], [0, 0.0014, 0.0135 + i * 0.004], [0.031, 0.0013, 0.011 + i * 0.0046]], (t, a) => 0.0012 + 0.00007 * Math.cos(a * 7), { seg: 60, sides: 20, ends: false }), m);
    return g;
  },
  splinter() {
    const g = new THREE.Group(), geo = sweep([[-0.027, 0.003, 0.004], [-0.01, 0.0034, 0.001], [0.01, 0.003, 0], [0.03, 0.0014, -0.003]], (t, a) => (0.0042 * (1 - t) ** 0.75 + 0.0002) * (0.72 + 0.28 * Math.abs(Math.cos(a * 1.5 + 0.4)) + 0.1 * Math.sin(a * 13 + t * 3)), { seg: 90, sides: 44 });
    put(g, geo, pine());
    put(g, sweep([[0.0135, 0.0027, -0.0004], [0.022, 0.0021, -0.0017], [0.0302, 0.0014, -0.003]], (t) => 0.0021 * (1 - t) ** 0.8 + 0.0003, { seg: 40, sides: 20 }), gloss(0x3d0504, { roughness: 0.15, clearcoat: 1 }));
    return g;
  },
  frame: () => found("standing_picture_frame_01", 0.058, 0, Math.PI + 0.3),
  spoon: () => lay(spoon(false), 0, 0.7),
  thimble: () => thimble("silver"),
  ribbon() {
    const g = new THREE.Group(), blue = plain(0x27405e, { roughness: 0.55, side: THREE.DoubleSide });
    const ring = (r0, r1, n, y, lift) => { const q = new THREE.RingGeometry(r0, r1, n * 8, 6).rotateX(UP); return bend(q, (v) => { const r = Math.hypot(v.x, v.z), a = Math.atan2(v.z, v.x), k = (r - r0) / (r1 - r0); v.y = y + lift * k + (0.0004 + 0.0021 * k) * Math.asin(Math.sin(a * n)) * 0.7; }); };
    put(g, ring(0.0072, 0.0172, 26, 0.0042, -0.0008), blue); put(g, ring(0.0068, 0.0132, 22, 0.0062, 0.0004), plain(0xb9ad8c, { roughness: 0.6, side: THREE.DoubleSide }));
    put(g, turn([[0, 0.0088], [0.006, 0.0085], [0.0078, 0.0074], [0.008, 0.006], [0.0072, 0.0052]], { round: true, seg: 48 }), blue);
    const two = put(g, new THREE.CircleGeometry(0.0062, 40), drawn("second", 128, 128, (x) => { old(x, 128, 128, "#d6c79c"); say(x, "2nd", 64, 68, `italic bold 58px ${FELL}`, "#27405e"); }), 0, 0.0092, 0, UP); two.castShadow = false;
    for (const s of [-1, 1]) put(g, bend(cut((q) => { q.moveTo(-0.0042, 0); q.lineTo(0.0042, 0); q.lineTo(0.0046, -0.031); q.lineTo(0, -0.027); q.lineTo(-0.0046, -0.031); }, 0.0006, 0).rotateX(UP), (v) => { v.y += 0.0016 + 0.0012 * Math.sin(v.z * 230); }), blue, s * 0.004, 0, 0.004, 0, s * 0.24);
    return g;
  },
  bell() { const g = bell(); g.scale.setScalar(0.46); return g; },
  coin() {
    const g = new THREE.Group(), m = metal("copper"), edge = turn([[0, 0], [0.0132, 0], [0.0138, 0.0004], [0.0138, 0.0021], [0.0132, 0.0025], [0.0122, 0.0025], [0.0118, 0.0019], [0, 0.0019]], { seg: 120 });
    bend(edge, (v) => { const r = Math.hypot(v.x, v.z); if (r > 0.0134) { const k = 1 - 0.012 * (Math.cos(Math.atan2(v.z, v.x) * 60) > 0 ? 1 : 0); v.x *= k; v.z *= k; } });
    put(g, wrap(edge, 30), m);
    const f = m.clone(); f.color.set(0xffffff); f.metalness = 0.55; f.bumpMap = f.map = W.canvasTex(256, 256, (x) => { x.fillStyle = "#5a2f1a"; x.fillRect(0, 0, 256, 256); x.filter = "blur(2px)"; x.fillStyle = "#c0835a"; x.beginPath(); x.ellipse(124, 104, 42, 52, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(60, 226); x.quadraticCurveTo(70, 156, 124, 156); x.quadraticCurveTo(182, 160, 196, 226); x.fill(); x.fillStyle = "#c0835a"; x.beginPath(); x.moveTo(160, 92); x.lineTo(182, 118); x.lineTo(160, 124); x.fill(); x.filter = "none"; x.strokeStyle = "#3c1c0e"; x.lineWidth = 7; x.beginPath(); x.moveTo(126, 96); x.lineTo(158, 96); x.stroke(); x.strokeStyle = "#a86c46"; x.lineWidth = 5; x.beginPath(); x.arc(128, 128, 120, 0, 7); x.stroke(); }); f.map.colorSpace = THREE.SRGBColorSpace; f.bumpScale = 5; f.normalMap = null;
    put(g, new THREE.CircleGeometry(0.0118, 64), f, 0, 0.00196, 0, UP);
    g.scale.setScalar(1.35);
    return lay(g, 0.0, 0.4, 0);
  },
  photo: () => sheet(0.052, 0.038, 0.004, drawn("class", 520, 380, (x) => {
    old(x, 520, 380, "#d9cba6"); x.fillStyle = "#4a3a28"; x.fillRect(26, 26, 468, 310); x.fillStyle = "#7c6a4c"; x.fillRect(26, 26, 468, 120); x.fillStyle = "#5d4c35"; for (let i = 0; i < 9; i++) x.fillRect(40 + i * 52, 30, 3, 116);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9 - r; i++) sitter(x, 66 + r * 26 + i * 49, 122 + r * 58, 1.12, ["#b8a47e", "#a4906a", "#cbb892"][(i + r) % 3]);
    for (const [px, py] of [[213, 122], [288, 180], [141, 238], [387, 180]]) for (let i = 0; i < 15; i++) { x.strokeStyle = "#efe6cc"; x.lineWidth = 2.6; const a = Math.sin(i * 7) * 9; x.beginPath(); x.moveTo(px - 17 + a, py - 18 + i * 2.3); x.lineTo(px + 17 + a * 0.4, py - 12 + i * 1.9); x.stroke(); }
  })),
  glove() {
    const g = new THREE.Group(), wool = drawn("wool", 128, 128, (x) => { x.fillStyle = "#43362c"; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { x.strokeStyle = (i + j) % 2 ? "#5d4c3e" : "#30261f"; x.lineWidth = 3; x.beginPath(); x.moveTo(i * 8, j * 8); x.lineTo(i * 8 + 4, j * 8 + 6); x.lineTo(i * 8 + 8, j * 8); x.stroke(); } }, { roughness: 1 });
    wool.map.wrapS = wool.map.wrapT = THREE.RepeatWrapping; wool.map.repeat.set(3, 3);
    const tube = (p, r) => put(g, sweep(p, (t) => r * (t > 0.86 ? Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2)) : 1) * (0.86 + 0.14 * Math.sin(t * 9 + 1)), { seg: 60, sides: 28 }), wool);
    const palm = put(g, bend(new THREE.SphereGeometry(0.0115, 48, 32), (v) => { v.y *= 0.55; v.z *= 1.08; v.x *= 0.94; }), wool, 0, 0.0064, 0); palm.rotation.x = 0.06;
    for (let i = 0; i < 4; i++) { const x = -0.0082 + i * 0.0054, up = 0.004 + 0.0012 * Math.sin(i * 2); tube([[x * 0.85, 0.007, -0.006], [x, 0.0098 + up * 0.3, -0.016], [x * 1.06, 0.0098, -0.0235 + Math.abs(i - 1.4) * 0.0016], [x * 1.04, 0.0048, -0.0255 + Math.abs(i - 1.4) * 0.0016], [x, 0.0028, -0.0205]], 0.0031); }
    tube([[0.0088, 0.006, 0.004], [0.0145, 0.0066, -0.002], [0.0155, 0.0056, -0.0095], [0.012, 0.004, -0.0135]], 0.0033);
    put(g, bend(new THREE.CylinderGeometry(0.0092, 0.0102, 0.013, 48, 12, true).rotateX(Math.PI / 2), (v) => { const a = Math.atan2(v.y, v.x), k = 1 + 0.05 * Math.sin(a * 16); v.x *= k; v.y *= 0.52 * k; }), wool.clone(), 0, 0.0058, 0.0155).material.side = THREE.DoubleSide;
    return g;
  },
  chalk() {
    const g = new THREE.Group(), geo = turn([[0, 0], [0.0052, 0.0002], [0.0056, 0.0012], [0.0053, 0.024], [0.0046, 0.0268], [0.0024, 0.0282], [0, 0.0284]], { round: true, seg: 48 });
    bend(geo, (v) => { if (v.y > 0.02) v.y -= Math.max(0, v.x) * 0.9; });
    put(g, geo, cloth(0xd9d5c8));
    const o = lay(g, 0, 0.6, Math.PI / 2);
    put(o, new THREE.CircleGeometry(0.022, 40), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.35, map: W.canvasTex(128, 128, (x) => { x.clearRect(0, 0, 128, 128); for (let i = 0; i < 700; i++) { const a = Math.random() * 7, r = Math.random() ** 1.6 * 62; x.fillStyle = `rgba(222,216,200,${0.7 * (1 - r / 64)})`; x.fillRect(64 + Math.cos(a) * r, 64 + Math.sin(a) * r * 0.6, 2, 2); } }) }), 0, 0.0005, 0, UP).castShadow = false;
    return o;
  },
  bill: () => sheet(0.036, 0.052, 0.006, drawn("bill", 360, 520, (x) => {
    old(x, 360, 520, "#d3c49c"); say(x, "THE HOUSE", 180, 52, `bold 40px ${FELL}`); say(x, "Alder Lane", 180, 90, `italic 26px ${FELL}`);
    x.strokeStyle = "#4a3420"; x.lineWidth = 2; for (let i = 0; i < 8; i++) { const y = 150 + i * 32; x.beginPath(); x.moveTo(30, y); x.lineTo(330, y); x.stroke(); x.fillStyle = "#3a2818"; x.fillRect(36, y - 14, 80 + (i * 47) % 90, 4); x.fillRect(282, y - 14, 40, 4); }
    x.save(); x.translate(180, 300); x.rotate(-0.34); x.strokeStyle = "#8c1a14"; x.lineWidth = 7; x.strokeRect(-138, -40, 276, 80); say(x, "UNPAID", 0, 4, `bold 66px ${FELL}`, "#8c1a14"); x.restore(); say(x, "FOUR", 180, 460, `bold 44px ${FELL}`);
  }), 0.8),
  soap() {
    const g = new THREE.Group(), geo = rbox(0.04, 0.0135, 0.026, 0.0062, 9), m = gloss(0xcdbf9a, { roughness: 0.3 });
    const top = m.clone(); top.bumpMap = W.canvasTex(256, 160, (x) => { x.fillStyle = "#888"; x.fillRect(0, 0, 256, 160); x.filter = "blur(1.5px)"; x.strokeStyle = "#333"; x.lineWidth = 5; x.beginPath(); x.ellipse(128, 80, 88, 50, 0, 0, 7); x.stroke(); say(x, "PURE", 128, 82, `bold 46px ${FELL}`, "#222"); }); top.bumpScale = 6;
    put(g, bend(geo, (v) => { v.y *= 1 - 7 * Math.abs(v.x) * Math.abs(v.x) * 10; }), [m, m, top, m, m, m], 0, 0.0066, 0);
    put(g, sweep([[-0.014, 0.0134, 0.005], [-0.004, 0.0146, -0.003], [0.007, 0.0145, 0.004], [0.015, 0.0124, -0.004], [0.023, 0.005, -0.006], [0.026, 0.0006, 0.004]], 0.00032, { seg: 90, sides: 8 }), cloth(0x1a0f0a));
    return g;
  },
  bookmark() {
    const g = sheet(0.016, 0.052, 0.0022, drawn("bookmark", 160, 520, (x) => { old(x, 160, 520, "#4e1712", "10,2,0"); x.strokeStyle = "#b98f3e"; x.lineWidth = 5; x.strokeRect(12, 12, 136, 496); x.lineWidth = 3; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(80, 70 + i * 76, 24, 0, 7); x.stroke(); x.beginPath(); x.moveTo(80, 46 + i * 76); x.lineTo(104, 70 + i * 76); x.lineTo(80, 94 + i * 76); x.lineTo(56, 70 + i * 76); x.closePath(); x.stroke(); } }, { roughness: 0.6 }));
    const gold = cloth(0x9a7430); put(g, sweep([[0, 0.0012, 0.025], [0.001, 0.0016, 0.029], [0, 0.002, 0.032]], 0.0008, { seg: 14, sides: 10 }), gold); put(g, new THREE.SphereGeometry(0.0021, 20, 14), gold, 0, 0.0021, 0.0325);
    for (let i = 0; i < 16; i++) { const a = (i / 15 - 0.5) * 1.1; put(g, sweep([[Math.sin(a) * 0.001, 0.002, 0.0335], [Math.sin(a) * 0.005, 0.0016, 0.038], [Math.sin(a) * 0.0075, 0.0007, 0.0435 + 0.001 * Math.sin(i * 5)]], 0.0005, { seg: 10, sides: 6 }), gold); }
    return lay(g, 0, 0.4);
  },
  wedge() {
    const g = new THREE.Group();
    put(g, wrap(cut((s) => { s.moveTo(-0.024, 0); s.lineTo(0.024, 0); s.lineTo(0.024, 0.0165); s.lineTo(0.0185, 0.0148); s.quadraticCurveTo(0.0165, 0.012, 0.0142, 0.0134); s.quadraticCurveTo(0.012, 0.0104, 0.0096, 0.0121); s.quadraticCurveTo(0.0074, 0.0092, 0.005, 0.0106); s.lineTo(-0.024, 0.0014); }, 0.02, 0.0009), 9), pine(0xd8b890), 0, 0, -0.01);
    return g;
  },
  // --- kept for ever
  // black lace, let fall
  veil() {
    const g = new THREE.Group(), geo = new THREE.PlaneGeometry(0.062, 0.05, 90, 72).rotateX(UP);
    bend(geo, (v) => {
      const r = Math.hypot(v.x / 0.031, v.z / 0.025), a = Math.atan2(v.z, v.x);
      v.y = 0.0016 + 0.013 * Math.exp(-r * r * 1.5) * (1 + 0.5 * Math.sin(a * 5 + r * 4)) + 0.0036 * (1 + Math.sin(v.x * 420 + 2.2 * Math.sin(v.z * 170))) * Math.max(0, 1 - r * 0.6) + 0.0012 * (1 + Math.sin(a * 9 + v.x * 200));
      const k = 0.8 + 0.09 * Math.sin(a * 7) + 0.05 * Math.sin(a * 13 + 1); v.x *= k; v.z *= k;
    });
    const lace = W.canvasTex(512, 416, (x) => {
      x.strokeStyle = "#fff"; x.lineWidth = 1.1;
      for (let y = -20; y < 440; y += 9) for (let i = -10; i < 530; i += 10) { x.beginPath(); x.arc(i + (((y / 9) | 0) % 2) * 5, y, 4.6, 0, 7); x.stroke(); }
      const rose = (px, py, r) => { x.fillStyle = "#fff"; for (let p = 0; p < 7; p++) { const a = p * 0.898; x.beginPath(); x.ellipse(px + Math.cos(a) * r * 0.62, py + Math.sin(a) * r * 0.62, r * 0.46, r * 0.25, a, 0, 7); x.fill(); } x.beginPath(); x.arc(px, py, r * 0.24, 0, 7); x.fill(); };
      for (let i = 0; i < 11; i++) for (let j = 0; j < 9; j++) if (i < 1 || j < 1 || i > 9 || j > 7) rose(26 + i * 46, 26 + j * 45.5, 21); else if ((i + j) % 3 === 0) rose(26 + i * 46, 26 + j * 45.5, 11);
      x.lineWidth = 7; x.strokeRect(3, 3, 506, 410);
    });
    lace.colorSpace = THREE.NoColorSpace;
    put(g, geo, plain(0x17131a, { roughness: 0.75, alphaTest: 0.32, side: THREE.DoubleSide, alphaMap: lace }));
    return g;
  },
  // a brass plate for a keyhole, and the cover that swings over it
  keyhole() {
    const g = new THREE.Group(), m = metal("brass");
    const plate = cut((s, Path) => {
      s.moveTo(0, -0.026); s.bezierCurveTo(0.006, -0.026, 0.004, -0.019, 0.0085, -0.0175); s.bezierCurveTo(0.014, -0.0155, 0.0115, -0.007, 0.0135, 0); s.bezierCurveTo(0.0115, 0.007, 0.014, 0.0155, 0.0085, 0.0175); s.bezierCurveTo(0.004, 0.019, 0.006, 0.026, 0, 0.026);
      s.bezierCurveTo(-0.006, 0.026, -0.004, 0.019, -0.0085, 0.0175); s.bezierCurveTo(-0.014, 0.0155, -0.0115, 0.007, -0.0135, 0); s.bezierCurveTo(-0.0115, -0.007, -0.014, -0.0155, -0.0085, -0.0175); s.bezierCurveTo(-0.004, -0.019, -0.006, -0.026, 0, -0.026);
      const h = new Path(); h.moveTo(0.0014, -0.001); h.lineTo(0.0024, -0.009); h.lineTo(-0.0024, -0.009); h.lineTo(-0.0014, -0.001); h.absarc(0, 0.0012, 0.0029, 4.2, 4.2 - 5.15, true); s.holes.push(h);
    }, 0.0016, 0.0005);
    put(g, wrap(plate.rotateX(UP)), m);
    put(g, new THREE.CylinderGeometry(0.0056, 0.0056, 0.0005, 32), plain(0x050403), 0, 0.0002, 0.003);
    for (const z of [-0.0205, 0.0205]) put(g, new THREE.SphereGeometry(0.0017, 24, 12, 0, TAU, 0, 1.5), metal("dull"), 0, 0.0016, z);
    const lid = new THREE.Group();
    put(lid, wrap(cut((s) => { s.moveTo(-0.0024, 0.001); s.bezierCurveTo(-0.0026, -0.004, -0.0058, -0.006, -0.0058, -0.0125); s.absarc(0, -0.0135, 0.0058, Math.PI, TAU); s.bezierCurveTo(0.0058, -0.006, 0.0026, -0.004, 0.0024, 0.001); s.absarc(0, 0.001, 0.0024, 0, Math.PI); }, 0.0012, 0.0005).rotateX(UP)), m);
    put(lid, new THREE.SphereGeometry(0.0019, 24, 16), m, 0, 0.0018, 0);
    lid.position.set(0, 0.0024, -0.0085); lid.rotation.y = 0.85; g.add(lid);
    return lay(g, 0, 0.3);
  },
  // a brass rod that held the carpet to the stairs, bent where somebody took hold of it
  rod() {
    const g = new THREE.Group(), m = metal("brass"), at = (x) => 0.0052 + 0.0062 * Math.exp(-(((x - 0.006) / 0.012) ** 2));
    put(g, sweep([-0.033, -0.024, -0.014, -0.006, 0, 0.006, 0.012, 0.02, 0.027, 0.033].map((x) => [x, 0.0046, at(x) - 0.0052]), 0.0021, { seg: 120, sides: 28 }), m);
    for (const s of [-1, 1]) {
      const end = turn([[0, 0], [0.0033, 0.0002], [0.0036, 0.0012], [0.0026, 0.0024], [0.0024, 0.0032], [0.0042, 0.0052], [0.0046, 0.0072], [0.0036, 0.0094], [0.0016, 0.0106], [0.002, 0.0118], [0.0013, 0.0132], [0, 0.0136]], { round: true, seg: 48 });
      put(g, end, m, s * 0.0325, 0.0046, 0, 0, 0, -s * Math.PI / 2);
      put(g, new THREE.TorusGeometry(0.0031, 0.0011, 16, 40), metal("dull"), s * 0.022, 0.0046, 0, 0, Math.PI / 2, 0);
      put(g, rbox(0.0042, 0.0009, 0.013, 0.0004), metal("dull"), s * 0.022, 0.0009, 0);
    }
    return lay(g, 0, 0.45);
  },
  // a safety pin, open, with rust on it
  pin() {
    const g = new THREE.Group(), m = metal("iron"), rust = plain(0x6e3517, { roughness: 1 }), y = 0.0022;
    put(g, sweep([[0.022, y, -0.0045], [0.008, y, -0.0052], [-0.012, y, -0.0048], [-0.0205, y, -0.0036], [-0.0245, y + 0.0006, 0], [-0.0215, y + 0.0012, 0.0032], [-0.0185, y + 0.0014, 0.0008], [-0.0215, y + 0.0016, -0.0018], [-0.0235, y + 0.0016, 0.0016], [-0.017, y + 0.001, 0.0056], [0, y + 0.0004, 0.0108], [0.019, y, 0.0152]], (t) => 0.00095 * (t > 0.93 ? Math.max(0.08, (1 - t) / 0.07) : 1), { seg: 220, sides: 16 }), m);
    put(g, bend(rbox(0.0105, 0.0042, 0.0085, 0.002, 6), (v) => { v.z *= 1 - 8 * (v.x + 0.005); }), m, 0.024, y, -0.003);
    for (let i = 0; i < 14; i++) put(g, new THREE.SphereGeometry(0.0007 + 0.0005 * ((i * 7) % 5) / 5, 10, 8), rust, -0.022 + ((i * 11) % 14) * 0.003, y + 0.0007, -0.0047 + 0.0004 * Math.sin(i * 3)).scale.y = 0.5;
    return lay(g, 0, 0.35);
  },
  // a jar with holes in its lid
  flies() {
    const g = new THREE.Group(), black = gloss(0x14161a, { roughness: 0.25 }), wing = plain(0xb9c4c8, { transparent: true, opacity: 0.35, side: THREE.DoubleSide, roughness: 0.3 });
    put(g, turn([[0, 0.0006], [0.0135, 0.0006], [0.0148, 0.0022], [0.015, 0.026], [0.0135, 0.0305], [0.0112, 0.0322], [0.0112, 0.0365]], { round: true, seg: 64 }), glass(0xb9cfc8, 0.2));
    const lid = put(g, turn([[0, 0.0418], [0.0118, 0.0416], [0.0126, 0.0406], [0.0126, 0.0352], [0.012, 0.0346]], { round: true, seg: 64 }), metal("dull")); lid.rotation.y = 0.2;
    for (let i = 0; i < 7; i++) { const a = i * 0.9; put(g, new THREE.CircleGeometry(0.0009, 14), plain(0x050403), i ? Math.cos(a) * 0.0065 : 0, 0.0419, i ? Math.sin(a) * 0.0065 : 0, UP); }
    const fly = (x, y, z, ry, rz) => { const f = new THREE.Group(); put(f, new THREE.SphereGeometry(0.0013, 18, 12), black).scale.set(1.6, 0.9, 1); put(f, new THREE.SphereGeometry(0.0008, 14, 10), plain(0x4a1410), 0.0025, 0.0001, 0); for (const s of [-1, 1]) { const w = put(f, new THREE.CircleGeometry(0.0021, 16), wing, -0.0012, 0.0011, s * 0.0011, UP); w.scale.set(1.3, 0.55, 1); w.rotation.z = s * 0.5; } f.position.set(x, y, z); f.rotation.set(0, ry, rz); g.add(f); };
    [[0.002, 0.0022, 0.004, 0.3, 0], [-0.006, 0.0022, -0.003, 2, 0], [0.007, 0.0021, -0.005, 4, Math.PI], [-0.004, 0.0021, 0.008, 5, Math.PI], [0.0128, 0.013, 0.003, 1.3, 1.45], [-0.0125, 0.019, 0.004, 0.4, -1.4], [0.003, 0.018, 0.001, 2.6, 0.4], [-0.002, 0.026, -0.004, 1, -0.3], [0.005, 0.0105, 0.006, 3.4, 0.2]].forEach((a) => fly(...a));
    return g;
  },
  // two halves and a spring
  peg() {
    const g = new THREE.Group(), m = pine(0xc4a27a);
    for (const s of [-1, 1]) { const p = put(g, wrap(cut((c) => { c.moveTo(-0.024, 0.0006); c.lineTo(-0.02, 0.0006); c.quadraticCurveTo(-0.0175, 0.0026, -0.015, 0.0006); c.lineTo(0.002, 0.0006); c.lineTo(0.024, 0.0042); c.lineTo(0.024, 0.0066); c.lineTo(-0.018, 0.0066); c.lineTo(-0.024, 0.0036); c.closePath(); }, 0.0088, 0.0005)), m, 0, 0.0076, 0); p.scale.y = s; }
    for (let i = 0; i < 4; i++) put(g, new THREE.TorusGeometry(0.0021, 0.0005, 12, 40), metal("iron"), 0.001, 0.0076, -0.0062 + i * 0.0041);
    for (const s of [-1, 1]) put(g, sweep([[0.001, 0.0097 * (s > 0 ? 1 : 0.55), -0.0062], [-0.0045, 0.0076 + s * 0.0072, -0.0062], [-0.005, 0.0076 + s * 0.0074, 0.0061], [0.001, 0.0076 + s * 0.0018, 0.0061]], 0.0005, { seg: 40, sides: 10 }), metal("iron"));
    return lay(g, 0, 0.6, 0);
  },
  // --- small things that are used up
  gauze() {
    const g = new THREE.Group(), weave = drawn("gauze", 256, 256, (x) => { old(x, 256, 256, "#d8cfb8", "120,60,30"); x.strokeStyle = "rgba(90,78,56,.35)"; x.lineWidth = 1; for (let i = 0; i < 256; i += 5) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); } }, { side: THREE.DoubleSide });
    const end = drawn("gauzeend", 256, 256, (x) => { x.fillStyle = "#cfc5ad"; x.fillRect(0, 0, 256, 256); x.strokeStyle = "rgba(70,56,38,.7)"; x.lineWidth = 2.4; x.beginPath(); for (let a = 0; a < 88; a += 0.1) x.lineTo(128 + Math.cos(a) * a * 1.42, 128 + Math.sin(a) * a * 1.42); x.stroke(); });
    put(g, bend(new THREE.CylinderGeometry(0.0125, 0.0125, 0.028, 80, 10), (v) => { const a = Math.atan2(v.z, v.x), k = 1 + 0.02 * Math.sin(a * 2 + 1) + 0.008 * Math.sin(a * 9); v.x *= k; v.z *= k; }), [weave, end, end], 0, 0.0125, 0, 0, 0, Math.PI / 2);
    put(g, bend(new THREE.PlaneGeometry(0.027, 0.04, 20, 60).rotateX(UP), (v) => { const t = (v.z + 0.02) / 0.04; v.y = 0.0005 + 0.0022 * Math.sin(t * 7) * t * (1 - 0.4 * t) + 0.0006 * Math.sin(v.x * 500) * t; v.x += 0.006 * t * t; }), weave, 0, 0.0004, 0.02);
    // the paper band it was sold in
    const band = drawn("gauzeband", 1024, 128, (x) => { old(x, 1024, 128, "#e4dac0"); x.fillStyle = "#2f4f63"; for (const y of [6, 112]) x.fillRect(0, y, 1024, 10); for (const px of [128, 384, 640, 896]) say(x, "GAUZE", px, 66, `bold 64px ${FELL}`, "#7a1f18"); }, { side: THREE.DoubleSide });
    put(g, bend(new THREE.CylinderGeometry(0.01305, 0.01305, 0.0118, 90, 1, true), (v) => { const a = Math.atan2(v.z, v.x), k = 1 + 0.02 * Math.sin(a * 2 + 1); v.x *= k; v.z *= k; }), band, 0, 0.0125, 0, 0, 0, Math.PI / 2);
    return lay(g, 0, 0.55);
  },
  salts() {
    const g = new THREE.Group(), c = pine(0xb98f62);
    put(g, turn([[0, 0.0006], [0.0092, 0.0006], [0.0104, 0.0018], [0.0106, 0.022], [0.0094, 0.0262], [0.0052, 0.0285], [0.0046, 0.031], [0.0046, 0.0345], [0.006, 0.0352], [0.006, 0.0372]], { round: true, seg: 64 }), glass(0x3f7a86, 0.42));
    put(g, turn([[0, 0], [0.0036, 0], [0.0042, 0.009], [0, 0.0095]], { round: true, seg: 40 }), c, 0, 0.0325, 0);
    let q = 5; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.0082; put(g, new THREE.OctahedronGeometry(0.0011 + 0.0011 * r()), plain(0xe6e2d4, { roughness: 0.4 }), Math.cos(a) * d, 0.0018 + r() * 0.0085, Math.sin(a) * d, r() * 3, r() * 3, r() * 3); }
    const label = put(g, new THREE.CylinderGeometry(0.01085, 0.01085, 0.0105, 48, 1, true, -0.95, 1.9), drawn("salts", 300, 170, (x) => { old(x, 300, 170, "#cdbd94"); x.strokeStyle = "#3a2010"; x.lineWidth = 5; x.strokeRect(10, 10, 280, 150); say(x, "SMELLING", 150, 58, `bold 40px ${FELL}`); say(x, "SALTS", 150, 106, `bold 48px ${FELL}`); }, { side: THREE.DoubleSide }), 0, 0.0145, 0); label.rotation.y = 0.1;
    return g;
  },
  sweet() {
    const g = new THREE.Group(), wrapOf = drawn("sweet", 256, 128, (x) => { x.fillStyle = "#b9a988"; x.fillRect(0, 0, 256, 128); x.fillStyle = "#7a1a16"; for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 14, 0); x.lineTo(i * 32 + 30, 128); x.lineTo(i * 32 + 16, 128); x.fill(); } fibres(x, 256, 128, 0.12); }, { side: THREE.DoubleSide, roughness: 0.42 });
    put(g, bend(new THREE.SphereGeometry(0.0098, 72, 48).rotateZ(Math.PI / 2), (v) => { const a = Math.atan2(v.z, v.y), k = 1 + 0.05 * Math.sin(a * 6 + v.x * 260); v.x *= 1.22; v.y *= 0.92 * k; v.z *= k; }), wrapOf, 0, 0.0092, 0);
    for (const s of [-1, 1]) put(g, bend(new THREE.CylinderGeometry(0.0098, 0.0018, 0.0135, 72, 14, true).rotateZ(-s * Math.PI / 2), (v) => { const a = Math.atan2(v.z, v.y), t = (v.x * s + 0.00675) / 0.0135, k = 1 + 0.34 * t * Math.sin(a * 7 + t * 2) + 0.12 * t * Math.sin(a * 13); v.y *= 0.72 * k; v.z *= k; v.x += s * 0.0016 * t * Math.sin(a * 5); }), wrapOf, s * 0.0178, 0.0092, 0);
    return lay(g, 0.1, 0.5, 0.03);
  },
  grubs() {
    const g = new THREE.Group(), tin = metal("dull"), pale = gloss(0xd3c6a2, { roughness: 0.45 }), head = plain(0x5a2f14), side = drawn("grubs", 1536, 128, (x) => { old(x, 1536, 128, "#6f7f52"); x.fillStyle = "#7a2418"; x.fillRect(0, 26, 1536, 76); x.fillStyle = "#e2d09a"; for (const y of [18, 104]) x.fillRect(0, y, 1536, 6); for (const px of [192, 576, 960, 1344]) say(x, "BEST GRUBS", px, 66, `bold 58px ${FELL}`, "#f0e2b4"); });
    put(g, turn([[0, 0.0006], [0.0178, 0.0006], [0.0186, 0.0014], [0.0186, 0.0128], [0.0192, 0.0136], [0.0184, 0.0142], [0.0177, 0.0134], [0.0177, 0.002], [0, 0.002]], { seg: 80 }), tin);
    put(g, new THREE.CylinderGeometry(0.01875, 0.01875, 0.0098, 80, 1, true), side, 0, 0.0071, 0, 0, -0.5, 0);
    put(g, new THREE.CylinderGeometry(0.0174, 0.0174, 0.006, 48), plain(0x2a1c10, { roughness: 1 }), 0, 0.0052, 0);
    for (let i = 0; i < 13; i++) { const a = i * 2.4, d = 0.0128 * Math.sqrt((i + 0.4) / 13), t = i * 1.9, c = Math.cos(t), s = Math.sin(t), x = Math.cos(a) * d, z = Math.sin(a) * d, L = 0.0042 + (i % 3) * 0.0007;
      const at = (k, up) => [x + c * k + s * up * 0.4, 0.0092 + up + (i % 4) * 0.0007, z + s * k - c * up * 0.4], p = [at(-L, 0), at(-L * 0.45, 0.0016), at(L * 0.35, 0.0018), at(L, 0.0003)];
      put(g, sweep(p, (q) => 0.0015 * Math.sqrt(Math.max(0.05, 1 - (2 * q - 1) ** 6)) * (1 + 0.1 * Math.sin(q * 48)), { seg: 60, sides: 18 }), pale); put(g, new THREE.SphereGeometry(0.0011, 16, 12), head, ...p[3]); }
    const lid = new THREE.Group(); put(lid, turn([[0, 0.0014], [0.0186, 0.0014], [0.0194, 0.0008], [0.0194, -0.0018]], { round: true, seg: 80 }), tin); lid.position.set(-0.012, 0.0122, -0.0165); lid.rotation.set(-1.05, 0, 0.2); g.add(lid);
    return lay(g, 0, -0.35);
  },
  bulb() {
    const g = new THREE.Group(), m = metal("silver"), wire = plain(0xb9b2a0, { metalness: 0.8, roughness: 0.4 });
    put(g, turn([[0.0052, 0.011], [0.0062, 0.0145], [0.0105, 0.0205], [0.013, 0.028], [0.0118, 0.0355], [0.0068, 0.0405], [0, 0.042]], { round: true, seg: 72 }), glass(0xbcd4e0, 0.26));
    put(g, turn([[0, 0], [0.0022, 0], [0.0026, 0.0012], [0.0052, 0.002], [0.0055, 0.0035], [0.0055, 0.011], [0.0062, 0.0118], [0.0056, 0.0126], [0, 0.0126]], { round: true, seg: 56 }), m);
    for (const s of [-1, 1]) put(g, new THREE.SphereGeometry(0.0011, 14, 10), m, s * 0.0058, 0.0056, 0);
    let q = 9; const r = () => (q = (q * 16807) % 2147483647) / 2147483647, p = [];
    for (let i = 0; i < 70; i++) { const a = r() * TAU, y = r(), d = 0.0095 * Math.sqrt(r()) * Math.sin(Math.PI * (0.18 + 0.72 * y)); p.push([Math.cos(a) * d, 0.0175 + y * 0.02, Math.sin(a) * d]); }
    put(g, sweep(p, 0.00017, { seg: 900, sides: 5 }), wire);
    return lay(g, 0, 0.5, 1.28);
  },
  blanket() {
    const g = new THREE.Group(), S = 512, plaid = drawn("plaid", S, S, (x) => {
      x.fillStyle = "#5a4238"; x.fillRect(0, 0, S, S);
      for (const [p, w, c] of [[40, 110, "rgba(142,38,28,.62)"], [290, 120, "rgba(38,70,62,.66)"], [196, 14, "rgba(222,196,136,.7)"], [222, 6, "rgba(222,196,136,.6)"], [460, 14, "rgba(222,196,136,.7)"]]) { x.fillStyle = c; x.fillRect(p, 0, w, S); x.fillRect(0, p, S, w); }
      x.strokeStyle = "rgba(18,8,6,.2)"; x.lineWidth = 1.4; for (let i = -S; i < S; i += 5) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + S, S); x.stroke(); }
      fibres(x, S, S, 0.2, 5200);
    }, { roughness: 1, side: THREE.DoubleSide });
    // seen from the side it goes to and fro four times; both faces of the wool are drawn, a little apart
    const W2 = 0.0185, H = 0.0056, N = 4, line = [], thick = 0.0019;
    for (let i = 0; i < N; i++) {
      const s = i % 2 ? -1 : 1, y = 0.0021 + i * H, short = i === N - 1 ? 0.004 : 0;
      for (let k = 0; k <= 26; k++) line.push([s * (-W2 + (2 * W2 - short) * (k / 26)), y]);
      if (i < N - 1) for (let k = 1; k < 12; k++) { const u = -Math.PI / 2 + (Math.PI * k) / 12; line.push([s * (W2 + (H / 2) * Math.cos(u)), y + H / 2 + (H / 2) * Math.sin(u)]); }
    }
    const M = line.length, C = 28, at = [], uv = [], idx = [];
    let run = 0;
    const long = line.map(([x, y], i) => (run += i ? Math.hypot(x - line[i - 1][0], y - line[i - 1][1]) : 0));
    const ring = 2 * M;
    for (let c = 0; c <= C; c++) for (let j = 0; j < ring; j++) {
      const i = j < M ? j : ring - 1 - j, side = j < M ? 1 : -1, p = line[Math.max(0, i - 1)], n = line[Math.min(M - 1, i + 1)], l = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1, z = -0.0165 + (0.033 * c) / C, edge = Math.abs(c / C - 0.5) * 2;
      const nx = -(n[1] - p[1]) / l, ny = (n[0] - p[0]) / l, th = thick * (edge > 0.93 ? 1 - 6 * (edge - 0.93) : 1), [x, y] = line[i], up = y / (N * H);
      at.push(x + nx * th * side + 0.0011 * Math.sin(z * 210 + y * 700), y + ny * th * side + up * (0.0012 * Math.sin(x * 150 + 1) * Math.cos(z * 130) - 3.2 * x * x - 2.4 * z * z), z * (1 + 0.03 * Math.sin(y * 900 + 2)));
      uv.push(long[i] / 0.036, (z + 0.0165) / 0.036);
      if (c < C) { const j2 = (j + 1) % ring, a0 = c * ring + j, a1 = c * ring + j2, b0 = a0 + ring, b1 = a1 + ring; idx.push(a0, b0, a1, a1, b0, b1); }
    }
    const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3)).setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)).setIndex(idx);
    geo.computeVertexNormals();
    plaid.map.wrapS = plaid.map.wrapT = THREE.RepeatWrapping;
    put(g, geo, plaid);
    // where it was torn in two: the threads hang over the edge
    const [ex, ey] = line[M - 1], wool = [plain(0x7a3a2c, { roughness: 1 }), plain(0x3f5a50, { roughness: 1 }), plain(0xb8a272, { roughness: 1 })];
    for (let i = 0; i < 30; i++) { const z = -0.0158 + i * 0.00109, n = 0.0036 + 0.0034 * ((i * 7) % 5) / 5, s = Math.sign(ex), w = 0.0005 * ((i % 3) - 1); put(g, sweep([[ex - s * 0.002, ey - 0.0002, z], [ex + s * n * 0.5, ey - 0.0003, z + w], [ex + s * n, ey - 0.0016 - n * 0.3, z + w * 2]], 0.0004, { seg: 12, sides: 7 }), wool[(i * 5) % 7 % 3]); }
    return lay(g, 0, 0.4);
  },
  // --- what the bosses leave
  snare() {
    const g = new THREE.Group(), m = metal("iron"), rust = plain(0x5e2f18, { roughness: 1 });
    for (const s of [-1, 1]) { // two jaws, half open, and their teeth
      const j = new THREE.Group(); put(j, new THREE.TorusGeometry(0.022, 0.0017, 16, 90, Math.PI), m);
      for (let i = 0; i < 9; i++) { const a = 0.3 + i * (Math.PI - 0.6) / 8; put(j, new THREE.ConeGeometry(0.0019, 0.0072, 12), i % 4 === 1 ? rust : m, Math.cos(a) * 0.0195, Math.sin(a) * 0.0195, s * 0.0012, s * 0.35, 0, a + Math.PI / 2); }
      j.rotation.x = s * 0.72; j.position.y = 0.004; g.add(j);
    }
    put(g, rbox(0.058, 0.0022, 0.007, 0.001), m, 0, 0.0014, 0); put(g, turn([[0, 0], [0.0072, 0], [0.0078, 0.0008], [0.006, 0.0016], [0, 0.0014]], { round: true, seg: 48 }), rust, 0, 0.0042, 0);
    for (const s of [-1, 1]) { put(g, new THREE.CylinderGeometry(0.0024, 0.0024, 0.013, 24), m, s * 0.0225, 0.0045, 0, Math.PI / 2); put(g, sweep([[s * 0.024, 0.002, 0], [s * 0.032, 0.0055, 0.004], [s * 0.034, 0.0065, 0], [s * 0.032, 0.0055, -0.004], [s * 0.025, 0.003, 0]], 0.0014, { seg: 40, sides: 12 }), m); }
    for (let i = 0; i < 6; i++) put(g, new THREE.TorusGeometry(0.0028, 0.0008, 10, 24), m, 0.034 + i * 0.0034, 0.003, 0.004 + i * 0.0026, i % 2 ? UP : 0.35, 0.6, 0);
    return lay(g, 0, 0.35);
  },
  countbook() {
    const g = new THREE.Group(), hide = plain(0x3a2114, { roughness: 0.75 }), page = plain(0xc6b68e, { roughness: 1 });
    put(g, bend(rbox(0.036, 0.0026, 0.05, 0.001, 8), (v) => { v.y += 0.0008 * Math.sin(v.z * 90); }), hide, 0, 0.0014, 0); put(g, rbox(0.0335, 0.0076, 0.047, 0.0008, 4), page, 0.0006, 0.0062, 0);
    for (let i = 0; i < 7; i++) put(g, rbox(0.0336, 0.00025, 0.0471, 0.0001, 2), plain(0x7c6a48), 0.0006, 0.0034 + i * 0.0009, 0);
    put(g, bend(rbox(0.036, 0.0024, 0.05, 0.001, 8), (v) => { v.y += 0.0012 * Math.max(0, v.x * 55) ** 2; }), hide, 0, 0.0112, 0); put(g, rbox(0.0034, 0.0122, 0.05, 0.0014, 5), hide, -0.0178, 0.0062, 0);
    put(g, rbox(0.024, 0.0004, 0.026, 0.0004, 2), drawn("count", 260, 280, (x) => { old(x, 260, 280, "#b9a67c"); x.strokeStyle = "#3a0d08"; x.lineWidth = 7; x.lineCap = "round"; for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { if (r === 2 && c) continue; const px = 32 + c * 112, py = 38 + r * 78; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(px + i * 19, py); x.lineTo(px + i * 19 + 4, py + 50); x.stroke(); } x.beginPath(); x.moveTo(px - 12, py + 42); x.lineTo(px + 72, py + 8); x.stroke(); } }), 0.0008, 0.0127, -0.001);
    put(g, sweep([[0.019, 0.0012, 0.008], [0.0215, 0.007, 0.0085], [0.019, 0.0132, 0.008], [0, 0.0138, 0.0084], [-0.02, 0.0125, 0.008], [-0.0212, 0.006, 0.008]], 0.0009, { seg: 60, sides: 10 }), plain(0x1c0f08));
    return lay(g, 0, 0.45);
  },
  horn() {
    const g = new THREE.Group(), horn = gloss(0x5b4732, { roughness: 0.42 }), m = metal("silver"), P = []; for (let i = 0; i <= 14; i++) { const t = i / 14, a = 2.75 - 2.35 * t; P.push([Math.cos(a) * 0.028, Math.sin(a) * 0.025, 0.004 * t]); }
    const R = (t) => 0.0019 + 0.0078 * t ** 1.5;
    put(g, bend(sweep(P, (t) => R(t) * (1 + 0.025 * Math.sin(t * 60)), { seg: 200, sides: 40, ends: false }), () => {}), horn).material.side = THREE.DoubleSide;
    const at = (t) => { const i = Math.min(13, Math.floor(t * 14)), k = t * 14 - i, a = P[i], b = P[i + 1]; return { p: V(...a).lerp(V(...b), k), d: V(...b).sub(V(...a)).normalize() }; };
    for (const [t, w] of [[0.02, 0.0016], [0.34, 0.0016], [0.7, 0.0018], [0.985, 0.0016]]) { const { p, d } = at(t), r = put(g, new THREE.TorusGeometry(R(t) + 0.0004, w * 0.62, 14, 60), m, p.x, p.y, p.z); r.quaternion.setFromUnitVectors(V(0, 0, 1), d); }
    put(g, sweep([[...P[5]], [-0.004, 0.03, 0.008], [0.004, 0.012, 0.012], [0.012, 0.022, 0.012], [...P[10]]], 0.0009, { seg: 90, sides: 10 }), plain(0x4a1712));
    return lay(g, UP + 0.1, 0.2);
  },
  knife: () => found("ornate_medieval_dagger", 0.07, 0, 0.5),
  gamelight: () => found("Lantern_01", 0.06, 0, 0.5),
  saltlick() {
    const g = new THREE.Group(), salt = gloss(0xc9a79a, { roughness: 0.55, clearcoat: 0.25, transparent: true, opacity: 0.94 });
    put(g, bend(new THREE.SphereGeometry(0.017, 120, 90), (v) => {
      const s = Math.sign(v.y) * Math.abs(v.y / 0.017) ** 0.55 * 0.0165, k = 1 / Math.max(0.72, Math.max(Math.abs(v.x), Math.abs(v.z)) / Math.hypot(v.x, v.z) || 1); v.x *= k * 0.92; v.z *= k * 0.8; v.y = s;
      const hollow = Math.exp(-((v.x - 0.004) ** 2 + (v.z - 0.004) ** 2) / 0.00009); if (v.y > 0) v.y -= 0.0105 * hollow; const side = Math.exp(-((v.x + 0.012) ** 2 + (v.y - 0.002) ** 2) / 0.00005); if (v.z > 0) v.z -= 0.005 * side;
      const n = 0.0005 * Math.sin(v.x * 700 + v.y * 400) * Math.cos(v.z * 640); v.x += n; v.z += n;
    }), salt, 0, 0.0155, 0);
    put(g, sweep([[0, 0.016, -0.004], [0.001, 0.032, -0.006], [-0.003, 0.041, -0.003], [-0.012, 0.043, 0.003], [-0.02, 0.034, 0.01], [-0.022, 0.014, 0.014], [-0.026, 0.0012, 0.019], [-0.016, 0.0012, 0.026]], (t, q) => 0.0012 * (1 + 0.2 * Math.sin(t * 220 + q)), { seg: 260, sides: 12 }), cloth(0x7a6844));
    return g;
  },
  splinter2() {
    const g = new THREE.Group(), lit = new THREE.MeshStandardMaterial({ color: 0xffe6b0, emissive: 0xffc870, emissiveIntensity: 1.5, roughness: 0.3 }), m = metal("gold"), arc = new THREE.Group();
    put(arc, new THREE.TorusGeometry(0.021, 0.0015, 18, 90, 2.3), m); // a piece of the ring, with what is left of the rays
    for (let i = 0; i < 7; i++) { const a = 0.12 + i * 0.345, L = i % 2 ? 0.0125 : 0.019; const r = put(arc, new THREE.ConeGeometry(0.0021, L, 5), i === 3 || i === 4 ? lit : m, Math.cos(a) * (0.0215 + L / 2), Math.sin(a) * (0.0215 + L / 2), 0, 0, 0, a - Math.PI / 2); r.scale.z = 0.45; }
    put(arc, new THREE.OctahedronGeometry(0.0062), lit, Math.cos(1.3) * 0.0155, Math.sin(1.3) * 0.0155, 0.001, 0.3, 0.4, 0.2).scale.set(0.5, 1.7, 0.5);
    arc.rotation.z = 0.4; g.add(arc);
    return lay(g, -0.35, 0.3);
  },
  face() {
    const g = new THREE.Group(), glaze = drawn("herface", 512, 640, (x) => {
      x.fillStyle = "#cdbfa8"; x.fillRect(0, 0, 512, 640); fibres(x, 512, 640, 0.05);
      for (const s of [-1, 1]) { const cx = 256 + s * 92, b = x.createRadialGradient(cx + s * 26, 400, 6, cx + s * 26, 400, 80); b.addColorStop(0, "rgba(150,60,46,.42)"); b.addColorStop(1, "rgba(150,60,46,0)"); x.fillStyle = b; x.fillRect(0, 300, 512, 220); x.fillStyle = "#0a0605"; x.beginPath(); x.ellipse(cx, 276, 46, 22, s * 0.06, 0, 7); x.fill(); x.strokeStyle = "#3a2018"; x.lineWidth = 5; x.beginPath(); x.ellipse(cx, 268, 56, 30, 0, Math.PI * 1.08, Math.PI * 1.92); x.stroke(); x.beginPath(); x.ellipse(cx, 232, 62, 30, s * 0.1, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); }
      x.fillStyle = "#7c2a22"; x.beginPath(); x.moveTo(204, 462); x.quadraticCurveTo(236, 440, 256, 454); x.quadraticCurveTo(276, 440, 308, 462); x.quadraticCurveTo(256, 496, 204, 462); x.fill(); x.strokeStyle = "#33110d"; x.lineWidth = 3; x.beginPath(); x.moveTo(204, 462); x.quadraticCurveTo(256, 472, 308, 462); x.stroke();
      x.strokeStyle = "rgba(50,30,22,.8)"; x.lineWidth = 2.4; x.beginPath(); let px = 330, py = 60; x.moveTo(px, py); for (let i = 0; i < 9; i++) { px += [-22, 16, -26, 10, -18, 24, -30, 12, -16][i]; py += 32; x.lineTo(px, py); } x.stroke();
    }, { roughness: 0.32 });
    const geo = new THREE.PlaneGeometry(0.036, 0.05, 70, 90), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 0.018, v = p.getY(i) / 0.025, r = Math.min(1, Math.hypot(u, v)), sq = Math.max(Math.abs(u), Math.abs(v)) || 1, h = Math.hypot(u, v) || 1, f = sq / h, w = 1 - 0.16 * Math.max(0, -v); const x = u * f * w, y = v * f, R = Math.min(1, sq);
      const nose = 0.0048 * Math.exp(-((x / 0.15) ** 2)) * Math.exp(-(((y + 0.08) / 0.24) ** 2)), eye = 0.0026 * (Math.exp(-(((x - 0.37) / 0.2) ** 2 + ((y - 0.13) / 0.12) ** 2)) + Math.exp(-(((x + 0.37) / 0.2) ** 2 + ((y - 0.13) / 0.12) ** 2))), lips = 0.0012 * Math.exp(-((x / 0.24) ** 2 + ((y + 0.45) / 0.09) ** 2));
      p.setXYZ(i, x * 0.018, y * 0.025, 0.012 * Math.sqrt(Math.max(0, 1 - R * R * 0.98)) + nose - eye + lips); void r; }
    geo.computeVertexNormals();
    put(g, geo, glaze);
    for (const s of [-1, 1]) put(g, sweep([[s * 0.0172, 0.003, 0.001], [s * 0.022, -0.004, -0.004], [s * 0.019, -0.018, -0.003], [s * 0.026, -0.026, 0.001]], 0.0006, { seg: 50, sides: 8 }), cloth(0x5a1c18));
    return lay(g, -0.5, 0.25);
  },
  altar() {
    const g = new THREE.Group(), wax = gloss(0xd8cba8, { roughness: 0.5, clearcoat: 0.2 }), m = metal("gold");
    put(g, turn([[0, 0], [0.0165, 0], [0.0175, 0.001], [0.014, 0.0028], [0.0055, 0.004], [0.0048, 0.0075], [0.0098, 0.0105], [0.0125, 0.0112], [0.0118, 0.0124], [0, 0.0122]], { round: true, seg: 64 }), m);
    put(g, bend(turn([[0, 0], [0.0076, 0], [0.0077, 0.004], [0.0074, 0.028], [0.007, 0.0305], [0.0052, 0.0296], [0, 0.0282]], { round: true, seg: 72 }), (v) => { if (v.y > 0.022) v.y -= 0.004 * Math.max(0, v.x / 0.007) ** 2; }), wax, 0, 0.0122, 0);
    for (const [a, L, r] of [[0.2, 0.017, 0.0014], [0.75, 0.0095, 0.0011], [2.2, 0.013, 0.0012], [3.4, 0.02, 0.0015], [4.6, 0.008, 0.001], [5.5, 0.015, 0.0012]]) { const c = Math.cos(a) * 0.0074, s = Math.sin(a) * 0.0074, top = 0.041 - 0.003 * Math.max(0, Math.cos(a)); put(g, sweep([[c * 0.8, top, s * 0.8], [c * 1.03, top - 0.001, s * 1.03], [c * 1.05, top - L * 0.6, s * 1.05], [c * 1.07, top - L, s * 1.07]], (t) => r * (0.75 + 0.6 * t * t), { seg: 40, sides: 14 }), wax); }
    put(g, sweep([[0, 0.0395, 0], [0.0003, 0.0425, 0.0002], [0.0014, 0.0445, 0.0003]], 0.0005, { seg: 14, sides: 8 }), cloth(0x120c08));
    put(g, bend(new THREE.SphereGeometry(0.0023, 24, 24), (v) => { v.y = v.y * 2.1 + 0.003; const k = v.y > 0.003 ? Math.max(0.05, 1 - (v.y - 0.003) / 0.0052) : 1; v.x *= k; v.z *= k; }), new THREE.MeshBasicMaterial({ color: 0xffc064 }), 0.001, 0.0435, 0.0003).castShadow = false;
    return g;
  },
  reliquary() {
    const g = new THREE.Group(), m = metal("gold"), bone = gloss(0xcab890, { roughness: 0.5 });
    put(g, rbox(0.042, 0.0045, 0.022, 0.001), m, 0, 0.0052, 0); put(g, rbox(0.042, 0.003, 0.022, 0.001), m, 0, 0.0268, 0);
    for (const x of [-0.0185, 0.0185]) for (const z of [-0.0088, 0.0088]) { put(g, new THREE.CylinderGeometry(0.0015, 0.0015, 0.02, 20), m, x, 0.0168, z); put(g, new THREE.SphereGeometry(0.0028, 24, 16), m, x, 0.0022, z); put(g, new THREE.SphereGeometry(0.0017, 20, 14), m, x, 0.0302, z); }
    put(g, wrap(cut((s) => { s.moveTo(-0.0105, 0); s.lineTo(0.0105, 0); s.lineTo(0, 0.0105); s.closePath(); }, 0.038, 0.0006)), m, 0, 0.0284, 0, 0, Math.PI / 2);
    put(g, new THREE.SphereGeometry(0.0021, 20, 14), m, 0, 0.041, 0);
    for (const z of [-0.0092, 0.0092]) put(g, rbox(0.0355, 0.0185, 0.0006, 0.0002, 2), glass(0xb8c8c0, 0.16), 0, 0.0165, z);
    put(g, rbox(0.034, 0.0036, 0.0155, 0.0016), cloth(0x5a1418), 0, 0.0092, 0);
    let x = -0.0145; for (const [L, r] of [[0.0125, 0.0024], [0.0088, 0.002], [0.0065, 0.0016]]) { put(g, sweep([[x, 0.0135, 0], [x + L / 2, 0.0138, 0.0003], [x + L, 0.0135, 0]], (t) => r * (0.68 + 0.5 * (2 * t - 1) ** 4), { seg: 40, sides: 18 }), bone); x += L + 0.0004; }
    return lay(g, 0, 0.4);
  },
  chalice() {
    const g = new THREE.Group(), m = metal("silver"), old2 = metal("gold");
    put(g, turn([[0, 0], [0.0135, 0], [0.0142, 0.0008], [0.0128, 0.002], [0.0052, 0.0042], [0.0024, 0.0085], [0.0022, 0.0125]], { round: true, seg: 80 }), m);
    put(g, turn([[0.0018, 0], [0.0046, 0.0014], [0.0052, 0.0028], [0.0046, 0.0042], [0.0018, 0.0056]], { round: true, seg: 60 }), old2, 0, 0.0118, 0);
    put(g, turn([[0.002, 0.0168], [0.0035, 0.0195], [0.0098, 0.0235], [0.0132, 0.0305], [0.0138, 0.041], [0.0132, 0.0412], [0.0126, 0.031], [0.0092, 0.0248], [0, 0.0226]], { round: true, seg: 96 }), m);
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; put(g, new THREE.SphereGeometry(0.0017, 20, 14), gloss(0x5c0a10, { roughness: 0.1 }), Math.cos(a) * 0.0134, 0.0325, Math.sin(a) * 0.0134); }
    put(g, new THREE.CylinderGeometry(0.0129, 0.0118, 0.0006, 64), gloss(0x2a0405, { roughness: 0.08, clearcoat: 1 }), 0, 0.0345, 0);
    put(g, sweep([[0.0137, 0.0408, 0.002], [0.0142, 0.037, 0.0022], [0.0139, 0.0305, 0.0022]], (t) => 0.0007 + 0.0006 * t * t, { seg: 30, sides: 12 }), gloss(0x3a0507, { roughness: 0.1 }));
    return g;
  },
  fourth() {
    const g = new THREE.Group(), tin = metal("silver"), dark = plain(0x050403);
    put(g, turn([[0, 0], [0.0016, 0], [0.0024, 0.0012], [0.0072, 0.0175], [0.0074, 0.019]], { round: true, seg: 56 }), tin);
    put(g, bend(turn([[0.0074, 0.019], [0.0074, 0.062], [0.0068, 0.0622], [0.0068, 0.024]], { round: true, seg: 72 }), (v) => { if (v.z > 0 && v.y > 0.0185 && v.y < 0.031) v.z *= 1 - 0.32 * Math.sin(((v.y - 0.0185) / 0.0125) * Math.PI); }), tin);
    put(g, new THREE.CircleGeometry(0.0067, 40), dark, 0, 0.0614, 0, UP);
    put(g, bend(rbox(0.0088, 0.0036, 0.0012, 0.0005, 5), (v) => { v.y += 0.0009 * Math.cos(v.x * 330); }), dark, 0, 0.0212, 0.0062); // its mouth
    put(g, bend(rbox(0.0098, 0.001, 0.0016, 0.0004, 5), (v) => { v.y -= 6 * v.x * v.x; }), tin, 0, 0.0237, 0.0066); put(g, bend(rbox(0.0098, 0.0011, 0.0016, 0.0004, 5), (v) => { v.y += 6 * v.x * v.x; }), tin, 0, 0.0189, 0.0066);
    for (const s of [-1, 1]) put(g, new THREE.CircleGeometry(0.00125, 20), dark, s * 0.003, 0.0345, 0.0069, 0, s * 0.4, 0);
    return lay(g, 0, 0.3, 0.12);
  },
  jaw() {
    const g = new THREE.Group(), bone = gloss(0xc2ae84, { roughness: 0.55, clearcoat: 0.2 }), pale = gloss(0xd8cba8, { roughness: 0.3 }), at = (a) => [Math.cos(a) * 0.017, Math.sin(a) * 0.024];
    const P = [[-0.021, 0.026, -0.013], [-0.0205, 0.015, -0.0105]]; for (let i = 0; i <= 12; i++) { const a = Math.PI - (i / 12) * Math.PI, [x, z] = at(a); P.push([x * (1 + 0.12 * (1 - Math.sin(a))), 0.0055 - 0.0008 * Math.sin(a), z]); } P.push([0.0205, 0.015, -0.0105], [0.021, 0.026, -0.013]);
    put(g, sweep(P, (t, q) => (0.0033 + 0.0013 * Math.abs(Math.cos(q))) * (t < 0.07 || t > 0.93 ? 0.8 : 1), { seg: 220, sides: 28 }), bone);
    for (let i = 0; i < 14; i++) { if (i === 4) continue; const a = 0.14 + i * (Math.PI - 0.28) / 13, [x, z] = at(a), back = 1 - Math.sin(a), w = 0.0019 + 0.0012 * back; put(g, bend(new THREE.SphereGeometry(1, 24, 18), (v) => { v.x = Math.sign(v.x) * Math.abs(v.x) ** 0.7; v.z = Math.sign(v.z) * Math.abs(v.z) ** 0.7; }), pale, x * (1 + 0.1 * back), 0.0112 + 0.0004 * ((i * 5) % 3), z, 0, -a + Math.PI / 2, 0).scale.set(w, 0.0039, w * 0.72); }
    return lay(g, 0, 0.35);
  },
  swallowed() {
    const g = new THREE.Group();
    put(g, bend(new THREE.SphereGeometry(0.02, 120, 80), (v) => { v.y *= 0.68; v.x *= 1.22; v.multiplyScalar(1 + 0.025 * Math.sin(v.x * 160 + 1) * Math.cos(v.z * 130)); }), gloss(0x23282a, { roughness: 0.16, clearcoat: 1 }), 0, 0.0136, 0);
    put(g, bend(new THREE.TorusGeometry(0.0196, 0.00075, 12, 160).rotateX(UP + 0.24), (v) => { v.x *= 1.225; v.y = v.y * 0.7; }), gloss(0xb8b09a, { roughness: 0.3 }), 0, 0.0138, 0); // a white vein, once round
    put(g, new THREE.CircleGeometry(0.026, 48), new THREE.MeshPhysicalMaterial({ color: 0x140a08, transparent: true, opacity: 0.5, roughness: 0.04, clearcoat: 1, depthWrite: false }), 0.004, 0.0004, 0.005, UP).scale.set(1.15, 0.85, 1);
    return g;
  },
  fork() {
    const g = new THREE.Group(), m = metal("silver"), P = [[-0.0056, 0.062, 0], [-0.0056, 0.045, 0], [-0.0056, 0.028, 0]]; for (let i = 0; i <= 8; i++) { const a = Math.PI + (i / 8) * Math.PI; P.push([Math.cos(a) * 0.0056, 0.0255 + Math.sin(a) * 0.0056, 0]); } P.push([0.0056, 0.028, 0], [0.0056, 0.045, 0], [0.0056, 0.062, 0]);
    put(g, sweep(P, (t, q) => 0.0021 * (1 + 0.16 * Math.cos(4 * q)), { seg: 220, sides: 32 }), m);
    put(g, turn([[0, 0], [0.0032, 0.0006], [0.0036, 0.0026], [0.0024, 0.0048], [0.0019, 0.007], [0.0021, 0.0205], [0, 0.021]], { round: true, seg: 40 }), m);
    return lay(g, UP, 0, 0.6);
  },
  hymnal() {
    const g = new THREE.Group(), m = pine(0x5a3a22), n = (t, y) => { put(g, rbox(0.0305, 0.0128, 0.0008, 0.0003, 2), drawn("hymn" + t, 300, 126, (x) => { old(x, 300, 126, "#cbbb93"); [...t].forEach((c, i) => { say(x, c, 54 + i * 96, 68, `bold 104px ${FELL}`); x.strokeStyle = "rgba(60,40,20,.5)"; if (i) { x.beginPath(); x.moveTo(6 + i * 96, 0); x.lineTo(6 + i * 96, 126); x.stroke(); } }); }), 0, y, 0.0026); put(g, rbox(0.035, 0.0014, 0.0032, 0.0005, 3), m, 0, y - 0.0072, 0.0026); };
    put(g, wrap(rbox(0.038, 0.054, 0.0036, 0.0008, 4)), m, 0, 0.027, 0); put(g, wrap(cut((s) => { s.moveTo(-0.021, 0); s.lineTo(0.021, 0); s.lineTo(0.0195, 0.003); s.quadraticCurveTo(0.009, 0.0045, 0, 0.0135); s.quadraticCurveTo(-0.009, 0.0045, -0.0195, 0.003); s.closePath(); }, 0.005, 0.0006)), m, 0, 0.0535, -0.0025);
    n("217", 0.0435); n("044", 0.027); n("003", 0.0105);
    return lay(g, -0.28, 0.3);
  },
  // cast iron, and what is still on it
  scraper() {
    const g = new THREE.Group(), m = metal("iron"), mud = plain(0x3a1b12, { roughness: 1 });
    put(g, rbox(0.052, 0.0032, 0.022, 0.0011), m, 0, 0.0016, 0);
    put(g, rbox(0.036, 0.0085, 0.0014, 0.0005), m, 0, 0.0215, 0);
    for (const s of [-1, 1]) {
      const p = []; for (let i = 0; i <= 26; i++) { const a = -1.57 + i * 0.36, r = 0.0062 - i * 0.00019; p.push([s * (0.0185 + 0.0035 + Math.cos(a) * r), 0.0275 + Math.sin(a) * r, 0]); }
      put(g, sweep([[s * 0.0185, 0.002, 0], [s * 0.0182, 0.01, 0], [s * 0.0188, 0.017, 0], ...p], (t) => 0.0019 - 0.0008 * t, { seg: 160, sides: 18 }), m);
      put(g, turn([[0, 0], [0.0044, 0], [0.0044, 0.0008], [0.003, 0.0018], [0.0022, 0.004], [0, 0.004]], { round: true, seg: 32 }), m, s * 0.0185, 0.003, 0);
    }
    let q = 3; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 16; i++) { const o = put(g, bend(new THREE.SphereGeometry(0.0012 + 0.0019 * r(), 18, 12), (v) => { const k = 1 + 0.28 * Math.sin(v.x * 3100 + i) * Math.cos(v.z * 2700); v.multiplyScalar(k); v.y *= 0.7; }), mud, (r() - 0.5) * 0.034, i < 7 ? 0.0256 : 0.0036, (r() - 0.5) * (i < 7 ? 0.001 : 0.016)); o.rotation.set(r() * 3, r() * 3, r() * 3); }
    return g;
  },
  thimbleOld: () => thimble("gold"),
  spoonOld: () => lay(spoon(true), 0, -0.6),
  watchOld: () => { const w = W.model("vintage_pocket_watch", { max: 0.052 }); return lay(w, UP + 0.02, 0.2); },
  ring() {
    const g = new THREE.Group(), m = metal("gold");
    const r = new THREE.Group(); put(r, new THREE.TorusGeometry(0.0125, 0.0021, 24, 120, TAU - 0.42).rotateZ(0.21), m);
    for (const s of [-1, 1]) put(r, new THREE.CircleGeometry(0.0021, 24), metal("silver"), Math.cos(s * 0.21) * 0.0125, Math.sin(s * 0.21) * 0.0125, 0, 0, 0, 0).rotation.set(Math.PI / 2, s > 0 ? -0.21 : 0.21, 0);
    put(r, turn([[0.0032, 0], [0.0056, 0.0012], [0.0062, 0.0026], [0.0052, 0.0034], [0.0046, 0.0032]], { round: true, seg: 40 }), m, -0.0135, 0, 0, 0, 0, Math.PI / 2);
    put(r, new THREE.OctahedronGeometry(0.0047, 2), gloss(0x5c0a10, { roughness: 0.06, clearcoat: 1 }), -0.0166, 0, 0).scale.x = 0.62;
    g.add(r);
    return lay(g, UP + 0.12, 0.5);
  },
  // --- taken for something
  headphones() {
    const g = new THREE.Group(), black = gloss(0x1b1a1c, { roughness: 0.4 }), foam = cloth(0x3a2a24), m = metal("silver"), a = [];
    for (let i = 0; i <= 12; i++) { const t = -0.35 + (i / 12) * (Math.PI + 0.7); a.push([Math.cos(t) * 0.0225, 0.0052 + 0.0006 * Math.sin(i), -Math.sin(t) * 0.0235]); }
    put(g, sweep(a, (t, q) => 0.0012 * (1 + 0.75 * Math.cos(2 * q)), { seg: 120, sides: 24 }), m);
    for (const s of [-1, 1]) { const c = new THREE.Group(); put(c, turn([[0, 0], [0.0085, 0], [0.0102, 0.0012], [0.0102, 0.0034], [0.009, 0.0044]], { round: true, seg: 56 }), black); put(c, bend(new THREE.TorusGeometry(0.0072, 0.0033, 24, 56).rotateX(UP), (v) => { v.y *= 0.9; }), foam, 0, 0.0052, 0); put(c, new THREE.CircleGeometry(0.0062, 32), foam, 0, 0.0055, 0, UP); c.rotation.set(0.22, 0, s * -0.2); c.position.set(s * 0.0205, 0.0008, 0.0105); g.add(c); }
    put(g, sweep([[-0.021, 0.002, 0.02], [-0.014, 0.0011, 0.029], [0.004, 0.001, 0.0265], [0.013, 0.001, 0.033], [0.027, 0.0011, 0.029]], 0.0009, { seg: 90, sides: 14 }), black);
    for (let i = 0; i < 4; i++) put(g, sweep([[0.027, 0.0011, 0.029], [0.0295, 0.0014 + i * 0.0003, 0.0282 + i * 0.0006], [0.0318, 0.001 + (i % 2) * 0.0016, 0.0265 + i * 0.0018]], 0.00026, { seg: 12, sides: 8 }), metal("copper"));
    return g;
  },
  cap() {
    const g = new THREE.Group(), blue = cloth(0x2a3446), red = cloth(0x5e1c18), dome = new THREE.SphereGeometry(0.019, 96, 40, 0, TAU, 0, Math.PI / 2);
    bend(dome, (v) => { const a = Math.atan2(v.z, v.x), h = v.y / 0.019, seam = Math.abs(Math.sin(a * 3)); const k = 1 - 0.02 * (1 - seam) ** 12 * Math.min(1, (1 - h) * 6); v.x *= k; v.z *= k * 1.08; v.y = v.y * 0.86 - (v.z > 0 ? 0 : 0.0016 * h) - 0.0018 * Math.max(0, h - 0.7) * (1 + Math.sin(a * 2)); });
    const top = put(g, dome, blue.clone(), 0, 0.002, 0); top.material.side = THREE.DoubleSide;
    const brim = new THREE.RingGeometry(0.0182, 0.0345, 64, 14, -Math.PI * 0.86, Math.PI * 0.72).rotateX(UP);
    for (const [dy, mat] of [[0, red], [-0.0009, blue]]) { const b = brim.clone(); bend(b, (v) => { const r = Math.hypot(v.x, v.z), a = Math.atan2(v.z, v.x) - Math.PI / 2, k = (r - 0.0182) / 0.0163, w = Math.cos(a * 1.38); v.x = Math.sin(-a) * (0.0182 + k * 0.0045 * w); v.z = Math.cos(a) * 0.0193 + k * 0.0165 * Math.max(0, w) ** 0.55; v.y = 0.0034 + dy - (v.x / 0.02) ** 2 * 0.0034 * k + 0.0004 * k; }); const m = put(g, b, mat.clone()); m.material.side = THREE.DoubleSide; }
    put(g, turn([[0, 0.0014], [0.0018, 0.0011], [0.0023, 0]], { round: true, seg: 24 }), red, 0, 0.0171, 0);
    for (let i = 0; i < 6; i++) { const a = (i + 0.5) * TAU / 6; put(g, new THREE.TorusGeometry(0.00085, 0.0003, 8, 20), red, Math.cos(a) * 0.0128, 0.0142, Math.sin(a) * 0.0136, 0, -a + Math.PI / 2, 0).rotateX(-0.75); }
    put(g, new THREE.CircleGeometry(0.0056, 32), drawn("badge", 96, 96, (x) => { x.fillStyle = "#c4b592"; x.beginPath(); x.arc(48, 48, 47, 0, 7); x.fill(); say(x, "A", 48, 53, `bold 66px ${FELL}`, "#5e1c18"); }), 0, 0.0106, 0.0194, -0.38).castShadow = false;
    return g;
  },
  shoe() {
    const g = new THREE.Group(), canvas = cloth(0x5b2622), rubber = gloss(0xb8ab90, { roughness: 0.5, clearcoat: 0.3 }), dark = cloth(0x0c0807);
    const wide = (t) => 0.0068 + 0.0022 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62 + 0.25) - 0.0016 * Math.exp(-(((t - 0.36) / 0.14) ** 2)) - 0.0042 * Math.max(0, (t - 0.9) / 0.1) ** 2 - 0.003 * Math.max(0, (0.07 - t) / 0.07) ** 2;
    const mid = (t) => 0.0016 * Math.sin(t * Math.PI), Z = (t) => -0.027 + t * 0.054, tall = (t) => (t < 0.42 ? 0.0155 + 0.0012 * Math.cos(t * 9) : 0.0157 - 0.0095 * THREE.MathUtils.smoothstep(t, 0.4, 0.86)) - 0.0042 * Math.max(0, (t - 0.88) / 0.12) ** 2;
    const loft = (rows, sides, at) => { const pos = [], uv = [], idx = []; for (let i = 0; i <= rows; i++) for (let j = 0; j <= sides; j++) { pos.push(...at(i / rows, j / sides)); uv.push(i / rows, j / sides); if (i < rows && j < sides) { const k = i * (sides + 1) + j; idx.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1); } } const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); return q; };
    // the upper stops at the ankle: over the heel half its two sides do not meet
    const upper = loft(90, 44, (t, u) => { const open = 0.36 * (1 - THREE.MathUtils.smoothstep(t, 0.36, 0.47)) * THREE.MathUtils.smoothstep(t, 0.0, 0.09), side = u < 0.5 ? -1 : 1, k = Math.abs(u - 0.5) * 2, a = (open + (1 - open) * k) * Math.PI / 2; return [mid(t) + side * Math.sin(a) ** 0.72 * wide(t) * 0.96, 0.0035 + Math.cos(a) ** 0.8 * tall(t), Z(t) * 0.985]; });
    const up = put(g, upper, canvas.clone()); up.material.side = THREE.DoubleSide;
    put(g, loft(90, 28, (t, u) => { const a = u * TAU, w = wide(t) + 0.0011; return [mid(t) + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.35 * w, 0.0024 + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.35 * 0.0024 + 0.0012 * Math.max(0, t - 0.8) * 5, Z(t) * 1.02]; }), rubber);
    put(g, bend(new THREE.SphereGeometry(0.0074, 40, 20, 0, TAU, 0, Math.PI / 2), (v) => { v.y *= 0.92; v.z *= 0.86; v.x *= 0.96; }), rubber, 0.0004, 0.0036, 0.0205);
    put(g, new THREE.CircleGeometry(0.0062, 32), dark, 0.0008, 0.0082, -0.0135, UP).scale.set(1, 1.5, 1);
    const lace = cloth(0xc8bfa8);
    for (let i = 0; i < 5; i++) { const t = 0.5 + i * 0.062, y = 0.0035 + tall(t) * 0.99, w = 0.0042 - i * 0.0002; for (const s of [-1, 1]) put(g, sweep([[mid(t) - s * w, y - 0.0016, Z(t)], [mid(t), y + 0.0009, Z(t + 0.03)], [mid(t) + s * w, y - 0.0026, Z(t + 0.06)]], 0.0007, { seg: 18, sides: 10 }), lace); }
    for (const s of [-1, 1]) put(g, sweep([[0.0012, 0.0186, -0.0005], [s * 0.006, 0.0215, 0.001], [s * 0.0105, 0.017, 0.0045], [s * 0.0075, 0.0155, 0.005], [0.0012, 0.0184, 0.0005], [s * 0.005, 0.0165, 0.007], [s * 0.0112, 0.0075, 0.0095]], 0.0006, { seg: 60, sides: 10 }), lace);
    put(g, new THREE.CircleGeometry(0.026, 48), new THREE.MeshPhysicalMaterial({ color: 0x120c08, transparent: true, opacity: 0.45, roughness: 0.03, clearcoat: 1, depthWrite: false }), 0.002, 0.0004, 0.002, UP).scale.set(0.72, 1.2, 1);
    return lay(g, 0, 0.7);
  },
  ticket: () => sheet(0.05, 0.026, 0.0032, drawn("ticket", 500, 260, (x) => { old(x, 500, 260, "#c9a86a"); x.strokeStyle = "#6d1c14"; x.lineWidth = 5; x.strokeRect(14, 14, 472, 232); say(x, "ALDER LANE", 190, 60, `bold 42px ${FELL}`, "#6d1c14"); say(x, "RETURN", 190, 138, `bold 72px ${FELL}`, "#24160c"); say(x, "not used", 190, 206, `italic 32px ${FELL}`); x.setLineDash([9, 9]); x.beginPath(); x.moveTo(368, 14); x.lineTo(368, 246); x.stroke(); x.setLineDash([]); x.save(); x.translate(428, 130); x.rotate(Math.PI / 2); say(x, "0410", 0, 0, `bold 54px ${FELL}`, "#6d1c14"); x.restore(); }), 1.2),
  inhaler() {
    const g = new THREE.Group(), blue = gloss(0x3a6076, { roughness: 0.35 }), grey = metal("silver"), dark = cloth(0x0a0c0e);
    put(g, rbox(0.0165, 0.033, 0.0145, 0.0058, 8), blue, 0, 0.0165, 0);
    put(g, turn([[0, 0], [0.0058, 0], [0.0062, 0.0006], [0.0062, 0.013], [0.0052, 0.0152], [0.0042, 0.0158], [0, 0.0158]], { seg: 48 }), grey, 0, 0.0285, 0);
    const m = put(g, rbox(0.0148, 0.0118, 0.018, 0.005, 8), blue, 0, 0.0082, 0.012); m.rotation.x = 0.16;
    put(g, cut((s) => s.absellipse(0, 0, 0.0052, 0.0038, 0, TAU), 0.0004, 0), dark, 0, 0.0069, 0.0207, 0.16);
    put(g, new THREE.PlaneGeometry(0.0118, 0.0145), drawn("dose", 118, 145, (x) => { old(x, 118, 145, "#cfc6b0"); say(x, "1 PUFF", 59, 32, `bold 24px ${FELL}`); say(x, "twice a day", 59, 58, `italic 18px ${FELL}`); for (let i = 0; i < 16; i++) { x.strokeStyle = "#1c1410"; x.lineWidth = 4; x.beginPath(); x.moveTo(14, 88 + i * 2); x.lineTo(104, 116 - i * 2); x.stroke(); } }), 0, 0.02, -0.0073, 0, Math.PI, 0).castShadow = false;
    return lay(g, UP, 0.7, Math.PI / 2);
  },
  tags() {
    const m = drawn("tape", 640, 96, (x) => { old(x, 640, 96, "#d8cfb6"); x.strokeStyle = "#8c1a14"; x.lineWidth = 4; x.strokeRect(6, 10, 628, 76); for (let i = 0; i < 4; i++) { say(x, "SOMEBODY", 90 + i * 160, 50, "italic 25px 'IM Fell', Georgia, serif", "#8c1a14"); } });
    const g = new THREE.Group(), n = 160, pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) { const t = i / n, r = t < 0.72 ? 0.0052 + t * 0.0072 : 0.0104, a = t * TAU * 3.4; let x = Math.cos(a) * r, z = Math.sin(a) * r; if (t > 0.72) { const a0 = 0.72 * TAU * 3.4, k = (t - 0.72) * 0.11; x = Math.cos(a0) * r - Math.sin(a0) * k; z = Math.sin(a0) * r + Math.cos(a0) * k + 0.003 * Math.sin(k * 260); } for (const y of [0.0003, 0.0095]) { pos.push(x, y, z); uv.push(t * 2.4, y > 0.005 ? 1 : 0); } if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
    const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); m.map.wrapS = THREE.RepeatWrapping;
    put(g, q, m);
    g.scale.setScalar(1.25);
    return g;
  },
  whistle() {
    const g = new THREE.Group(), m = metal("silver"), w = new THREE.Group();
    put(w, turn([[0, -0.007], [0.0088, -0.007], [0.0094, -0.0062], [0.0094, 0.0062], [0.0088, 0.007], [0, 0.007]], { seg: 64 }), m, 0, 0.0094, 0, Math.PI / 2);
    put(w, rbox(0.021, 0.0062, 0.0128, 0.0012), m, 0.013, 0.0152, 0); put(w, rbox(0.004, 0.0072, 0.0138, 0.0008), m, 0.0215, 0.0152, 0);
    put(w, rbox(0.0042, 0.0012, 0.0092, 0.0003), cloth(0x060504), 0.0055, 0.0186, 0); put(w, new THREE.PlaneGeometry(0.0088, 0.0028), cloth(0x060504), 0.0236, 0.0152, 0, 0, Math.PI / 2);
    put(w, new THREE.TorusGeometry(0.0031, 0.0007, 12, 32), m, -0.0118, 0.011, 0);
    g.add(w); put(g, sweep([[-0.0135, 0.012, 0.0005], [-0.019, 0.004, 0.006], [-0.017, 0.0012, 0.016], [0.002, 0.0012, 0.02], [0.018, 0.0012, 0.0165], [0.024, 0.0012, 0.022]], (t, a) => 0.0011 * (1 + 0.16 * Math.cos(a * 3 + t * 90)), { seg: 180, sides: 18 }), cloth(0x7c1a16));
    return g;
  },
  watch() {
    const g = new THREE.Group(), m = metal("silver"), hide = gloss(0x3a2216, { roughness: 0.6, clearcoat: 0.2 });
    put(g, turn([[0, 0], [0.0098, 0], [0.0114, 0.0012], [0.0114, 0.0036], [0.0104, 0.0052], [0.0092, 0.0054], [0.0088, 0.0046]], { round: true, seg: 72 }), m);
    put(g, new THREE.CircleGeometry(0.0092, 56), drawn("dial", 256, 256, (x) => { old(x, 256, 256, "#d9cfb4"); for (let i = 0; i < 60; i++) { const a = i * TAU / 60, r = i % 5 ? 112 : 104; x.strokeStyle = "#1c120a"; x.lineWidth = i % 5 ? 2 : 5; x.beginPath(); x.moveTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); x.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118); x.stroke(); } for (let i = 1; i <= 12; i++) { const a = i * TAU / 12 - Math.PI / 2; say(x, String(i), 128 + Math.cos(a) * 86, 130 + Math.sin(a) * 86, `bold 27px ${FELL}`); } for (const [a, r, w] of [[TAU * (4 + 1 / 6) / 12, 52, 8], [TAU / 6, 82, 5]]) { x.strokeStyle = "#140c06"; x.lineWidth = w; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.sin(a) * r, 128 - Math.cos(a) * r); x.stroke(); } x.beginPath(); x.arc(128, 128, 7, 0, 7); x.fillStyle = "#140c06"; x.fill(); }), 0, 0.0046, 0, UP).castShadow = false;
    put(g, new THREE.SphereGeometry(0.03, 48, 12, 0, TAU, 0, 0.31), gloss(0xffffff, { transparent: true, opacity: 0.12, roughness: 0.02, clearcoat: 1, depthWrite: false }), 0, -0.0238, 0);
    put(g, turn([[0, 0], [0.0018, 0], [0.0018, 0.0022], [0, 0.0024]], { seg: 24 }), m, 0.0114, 0.0026, 0, 0, 0, -Math.PI / 2);
    for (const s of [-1, 1]) { const long = s > 0 ? 0.021 : 0.013; put(g, bend(cut((q) => { q.moveTo(-0.0056, 0); q.lineTo(-0.0046, long); if (s > 0) q.quadraticCurveTo(0, long + 0.005, 0.0046, long); else for (let i = 0; i <= 6; i++) q.lineTo(-0.0046 + i * 0.00153, long + (i % 2 ? 0.0026 : -0.001)); q.lineTo(0.0056, 0); }, 0.0016, 0.0005, { seg: 20 }).rotateX(UP), (v) => { v.y += 0.0016 * Math.cos(v.z * 90) - 0.001; if (v.y < 0) v.y *= 0.2; }), hide, 0, 0.0006, s < 0 ? -0.0095 : 0.0095, 0, s > 0 ? Math.PI : 0); }
    return g;
  },
  nightlight() {
    const g = new THREE.Group(), glow = plain(0xe8c890, { emissive: 0xd08a3a, emissiveIntensity: 0.9, roughness: 0.5 }), base = gloss(0xa79a80);
    put(g, turn([[0, 0], [0.013, 0], [0.0142, 0.0016], [0.0132, 0.0046], [0.0105, 0.006], [0, 0.0062]], { round: true, seg: 56 }), base);
    put(g, turn([[0.0055, 0.0055], [0.0046, 0.011], [0.0052, 0.0175], [0.0068, 0.0205]], { round: true, seg: 40 }), glow);
    put(g, turn([[0.004, 0.0195], [0.0125, 0.0196], [0.0162, 0.0216], [0.0156, 0.0262], [0.011, 0.0318], [0.0046, 0.0345], [0, 0.0349]], { round: true, seg: 64 }), glow);
    for (const [a, h, r] of [[0.3, 0.5, 0.0026], [1.6, 0.35, 0.0033], [2.8, 0.6, 0.0022], [4.0, 0.4, 0.003], [5.2, 0.55, 0.0025]]) { const y = 0.0216 + 0.0125 * h, R = 0.0159 * Math.sqrt(1 - h * h) * 0.98; put(g, new THREE.SphereGeometry(r, 20, 14), cloth(0x9a5a34), Math.cos(a) * R, y, Math.sin(a) * R).scale.setScalar(0.75); }
    put(g, sweep([[0, 0.002, -0.013], [0.004, 0.0012, -0.02], [0.016, 0.0011, -0.021], [0.022, 0.0011, -0.012]], 0.0009, { seg: 50, sides: 12 }), base);
    return g;
  },
  // --- your own
  name() {
    const m = drawn("place", 320, 200, (x) => { old(x, 320, 200, "#ddd2b6"); x.strokeStyle = "#a98a4a"; x.lineWidth = 4; x.strokeRect(14, 14, 292, 172); for (let i = 0; i < 60; i++) { x.strokeStyle = "rgba(20,10,6,.85)"; x.lineWidth = 3; const y = 78 + Math.sin(i * 3) * 24; x.beginPath(); x.moveTo(60 + i * 3.3, y); x.lineTo(84 + i * 3.1, 120 + Math.sin(i * 5) * 22); x.stroke(); } });
    const g = new THREE.Group(); for (const s of [1, -1]) { const p = put(g, new THREE.PlaneGeometry(0.046, 0.029, 12, 8), m, 0, 0.0132, s * 0.0062, s * -0.45, s > 0 ? 0 : Math.PI, 0); p.rotation.order = "XYZ"; p.rotation.set(s > 0 ? -0.45 : 0.45, s > 0 ? 0 : Math.PI, 0); }
    return g;
  },
  shadow() {
    const g = new THREE.Group(), black = new THREE.MeshBasicMaterial({ color: 0x000000 });
    put(g, cut((s) => { s.moveTo(-0.0095, 0); s.bezierCurveTo(-0.0085, 0.014, -0.013, 0.02, -0.0105, 0.0285); s.bezierCurveTo(-0.0085, 0.034, -0.0045, 0.0345, -0.0032, 0.0365); s.bezierCurveTo(-0.0072, 0.0395, -0.0068, 0.0495, 0, 0.0498); s.bezierCurveTo(0.0068, 0.0495, 0.0072, 0.0395, 0.0032, 0.0365); s.bezierCurveTo(0.0045, 0.0345, 0.0085, 0.034, 0.0105, 0.0285); s.bezierCurveTo(0.013, 0.02, 0.0085, 0.014, 0.0095, 0); }, 0.0006, 0), black, 0, 0, 0);
    put(g, new THREE.CircleGeometry(0.021, 48), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: W.canvasTex(64, 64, (x) => { const q = x.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, "rgba(0,0,0,.95)"); q.addColorStop(1, "rgba(0,0,0,0)"); x.clearRect(0, 0, 64, 64); x.fillStyle = q; x.fillRect(0, 0, 64, 64); }) }), 0, 0.0005, 0.004, UP).castShadow = false;
    return g;
  },
  day: () => sheet(0.046, 0.046, 0.0045, drawn("day", 460, 460, (x) => {
    old(x, 460, 460, "#e3d9bf", "120,80,30"); const s = x.createLinearGradient(0, 30, 0, 350); s.addColorStop(0, "#e3c27c"); s.addColorStop(1, "#b07f3e"); x.fillStyle = s; x.fillRect(32, 32, 396, 320); x.fillStyle = "rgba(120,70,34,.55)"; for (let r = 0; r < 7; r++) for (let i = 0; i < 9; i++) x.fillRect(34 + i * 46 - (r % 2) * 20, 180 + r * 25, 42, 21);
    for (const [px, h] of [[110, 226], [176, 212], [262, 218], [330, 230]]) sitter(x, px, h, 1.9, px === 262 ? "#3a2616" : "#5a3b22"); x.filter = "blur(9px)"; x.fillStyle = "#e9d6a6"; for (const px of [110, 176, 262, 330]) { x.beginPath(); x.ellipse(px, 218, 24, 28, 0, 0, 7); x.fill(); } x.filter = "none";
  }), 0.9),
};
/** The bell, a real one that was scanned. Its foot is at 0. 13 cm. userData.brass.emissive: how much it glows. */
export function bell() {
  if (Goods.has("bell")) {
    const glow = new THREE.Color(0), o = Goods.good("bell", { h: 0.135, mat: (m) => { m.emissive = glow; } });
    o.userData.brass = { emissive: glow };
    return o;
  }
  return plainBell();
}
/** The same thing turned here, where the scan has not been loaded. */
function plainBell() {
  const g = new THREE.Group(), brass = metal("brass").clone();
  const cup = put(g, turn([[0.0478, 0.0035], [0.0505, 0.0012], [0.0522, 0.0008], [0.0528, 0.003], [0.051, 0.0062], [0.0478, 0.0085], [0.0452, 0.0125], [0.0436, 0.0152], [0.0432, 0.0168], [0.0418, 0.0184], [0.0385, 0.029], [0.0352, 0.041], [0.0328, 0.052], [0.0308, 0.0588], [0.0302, 0.0602], [0.0302, 0.0622], [0.0282, 0.0672], [0.021, 0.0742], [0.0128, 0.078], [0.0108, 0.0796], [0.0118, 0.082], [0.0106, 0.0844], [0.0086, 0.0856]], { round: true, seg: 128 }), brass);
  cup.material.side = THREE.DoubleSide;
  put(g, turn([[0, 0.084], [0.0092, 0.0846], [0.0098, 0.0868], [0.0078, 0.0892], [0.0066, 0.0935], [0.0084, 0.101], [0.0112, 0.1085], [0.0118, 0.1145], [0.0098, 0.1205], [0.0072, 0.1232], [0.0082, 0.1248], [0.0116, 0.1282], [0.0126, 0.1322], [0.0104, 0.1366], [0.0056, 0.1388], [0, 0.1392]], { round: true, seg: 64 }), gloss(0x3a1d10, { roughness: 0.4 }));
  put(g, sweep([[0, 0.07, 0], [0.002, 0.03, 0.001], [0.004, 0.012, 0.002]], (t) => 0.0018 + 0.0062 * Math.max(0, t - 0.8) * 5, { seg: 30, sides: 20 }), metal("iron"));
  g.userData.brass = brass;
  return g;
}

/** A curl of wood off the knife: a thin ribbon, rolled up on itself. */
export function curlShape() {
  const N = 90, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = t * 9.5, r = 0.0042 + 0.0085 * t, w = 0.0042 + 0.002 * Math.sin(t * 5) - 0.003 * Math.max(0, t - 0.86) * 7;
    for (const s of [-1, 1]) { pos.push(Math.cos(a) * r, Math.sin(a) * r, s * w + t * 0.004 + 0.0005 * Math.sin(t * 40 + s)); uv.push(s * 0.06 + 0.3, t * 0.7); }
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
/** A candle r thick that can burn down: userData.set(height). fire: a flame (stage.js) whose foot is at its origin. */
export function candle(r, fire, { dish = true } = {}) {
  const g = new THREE.Group(), top = new THREE.Group(), wax = gloss(0xcdbb90, { roughness: 0.48, clearcoat: 0.3, emissive: 0x2a1505 });
  const body = put(g, bend(new THREE.CylinderGeometry(r, r * 1.07, 1, 64, 40, true).translate(0, 0.5, 0), (v) => { const a = Math.atan2(v.z, v.x), k = 1 + 0.018 * Math.sin(a * 3 + v.y * 5) + 0.01 * Math.sin(a * 7 + v.y * 17); v.x *= k; v.z *= k; }), wax);
  const lip = turn([[r * 1.01, -0.004], [r * 1.03, 0], [r * 0.99, 0.0022], [r * 0.86, 0.0024], [r * 0.62, -0.0006], [r * 0.3, -0.0018], [0, -0.0019]], { round: true, seg: 72 });
  put(top, bend(lip, (v) => { v.y += 0.0014 * Math.sin(Math.atan2(v.z, v.x) + 0.8) * Math.min(1, Math.hypot(v.x, v.z) / r); }), wax);
  for (const [a, h, w] of [[0.5, 0.02, 1], [1.5, 0.012, 0.8], [2.9, 0.017, 1.1], [4.2, 0.009, 0.7], [5.4, 0.014, 0.9]]) {
    const c = Math.cos(a), s = Math.sin(a), q = r * 1.02;
    put(top, sweep([[c * r * 0.9, 0.0022, s * r * 0.9], [c * q, 0.0008, s * q], [c * q, -h * 0.5, s * q], [c * q, -h, s * q]], (t) => (0.0011 + 0.0011 * t ** 3) * w * (t > 0.94 ? Math.sqrt(Math.max(0.05, 1 - ((t - 0.94) / 0.062) ** 2)) : 1), { seg: 40, sides: 18 }), wax);
  }
  put(top, sweep([[0, -0.002, 0], [0.0002, 0.003, 0.0001], [0.0012, 0.0062, 0.0003]], 0.0006, { seg: 16, sides: 10 }), plain(0x120d09));
  fire.position.set(0.0008, 0.0028, 0.0008);
  top.add(fire);
  g.add(top);
  if (dish) {
    const m = metal("brass");
    put(g, turn([[0, 0], [0.026, 0], [0.032, 0.0014], [0.0372, 0.0058], [0.0392, 0.0072], [0.0386, 0.0082], [0.036, 0.0074], [0.031, 0.0034], [r + 0.0052, 0.003], [r + 0.0042, 0.0095], [r + 0.0034, 0.0105], [r * 0.9, 0.0095]], { round: true, seg: 96 }), m);
    put(g, new THREE.TorusGeometry(0.0095, 0.0017, 16, 56), m, -0.0455, 0.0095, 0.006, 0.12, 0.13);
  }
  g.userData.set = (h) => { body.scale.y = h; top.position.y = h; };
  return g;
}

for (const id in SMALL) MAKE["s:" + id] = SMALL[id];
/** An heirloom whose name a relic shares is another thing. */
export const heirloomName = (id) => (MAKE[id + "Old"] ? id + "Old" : id);
export const has = (id) => !!MAKE[id];
export const make = (id) => MAKE[id]();
export const ids = () => Object.keys(MAKE);
