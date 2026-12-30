// What the camera goes close to in the films: the box, its nails, and the handle of the front door.
import * as W from "./world.js";
import * as M from "./minis.js";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js";
import { V, TAU, rbox, turn, sweep, cut, moulding, wrap, put, metal, wood } from "./make.js";

const { THREE } = W;
const carved = {};
export const baked = (name, o = {}) => (carved[name] ??= (() => {
  const arm = W.tex(name + "_arm");
  return new THREE.MeshStandardMaterial({ map: W.tex(name + "_diff", true), normalMap: W.tex(name + "_nor"), roughnessMap: arm, metalnessMap: arm, metalness: 1, ...o });
})());
export const BOX = { w: 0.36, d: 0.27, h: 0.078 };

/** A square nail, drawn out and bent. From its head down, in −y. */
export function nail(crook = 1) {
  const g = new THREE.Group(), iron = metal("iron");
  // the shank is square: further out at the corners
  const square = (a) => 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.75;
  put(g, sweep([[0, 0, 0], [0.0002 * crook, -0.014, 0], [0.0014 * crook, -0.023, 0.0004], [0.0052 * crook, -0.032, 0.0008], [0.0094 * crook, -0.041, 0.0006]], (t, a) => (0.00185 - 0.0015 * t ** 2.2) * square(a), { seg: 60, sides: 32 }), iron);
  const head = new THREE.IcosahedronGeometry(0.0054, 5), p = head.attributes.position;
  for (let i = 0; i < p.count; i++) { // struck flat, four blows
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    const top = 0.0013 - 0.00035 * Math.sin(a * 4 + 0.4) * Math.min(1, Math.hypot(x, z) / 0.004);
    p.setXYZ(i, x * (1 + 0.06 * Math.sin(a * 3 + 1)), Math.max(-0.0008, Math.min(top, y * 0.5)), z * (1 + 0.05 * Math.sin(a * 5)));
  }
  head.computeVertexNormals();
  put(g, wrap(head, 30), iron, 0, 0.0006, 0);
  return g;
}

/** The box, shut: a carved chest, its lid on a back hinge (rotate lid.x). The names are on the inside. */
export function chest() {
  const g = new THREE.Group(), { w, d, h } = BOX, t = 0.014, edge = wood(0x6b4630), iron = metal("iron");
  const side = baked("box_side", { normalScale: new THREE.Vector2(1.2, 1.2) }), y = h / 2 + 0.004;
  const wall = (len, x, z, ry) => put(g, rbox(len, h - 0.002, t, 0.0016), [edge, edge, edge, edge, side, edge], x, y, z, 0, ry);
  wall(w, 0, d / 2 - t / 2, 0);
  wall(w, 0, -d / 2 + t / 2, Math.PI);
  wall(d, w / 2 - t / 2, 0, Math.PI / 2);
  wall(d, -w / 2 + t / 2, 0, -Math.PI / 2);
  // the foot: a moulding all the way round
  put(g, moulding(w, d, [[-0.002, 0], [0.0075, 0], [0.0082, 0.002], [0.0082, 0.0075], [0.0062, 0.0092], [0.0056, 0.0115], [0.0034, 0.0142], [0.0006, 0.0155], [-0.001, 0.0157]]), edge);
  // inside: the board, folded, on dark cloth
  put(g, new THREE.PlaneGeometry(w - 0.02, d - 0.02), new THREE.MeshStandardMaterial({ color: 0x1d0c0a, roughness: 1 }), 0, 0.012, 0, -Math.PI / 2);
  const fold = new THREE.PlaneGeometry(0.312, 0.222), uv = fold.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.02 + uv.getX(i) * 0.6, 0.02 + uv.getY(i) * 0.43);
  put(g, rbox(0.314, 0.03, 0.224, 0.002), edge, 0, 0.028, 0);
  put(g, fold, M.boardMaterial("wood"), 0, 0.0434, 0, -Math.PI / 2);

  // iron on the corners, held by rivets
  const strap = wrap(rbox(0.026, h - 0.018, 0.0016, 0.0006), 9), stud = new THREE.SphereGeometry(0.0028, 24, 12, 0, TAU, 0, Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, strap, iron, sx * (w / 2 - 0.0125), y + 0.0055, sz * (d / 2 + 0.0006));
    put(g, strap, iron, sx * (w / 2 + 0.0006), y + 0.0055, sz * (d / 2 - 0.0125), 0, Math.PI / 2);
    for (const up of [-0.022, 0.022]) {
      put(g, stud, iron, sx * (w / 2 - 0.016), y + 0.0055 + up, sz * (d / 2 + 0.0013), (sz * Math.PI) / 2).scale.y = 0.6;
      put(g, stud, iron, sx * (w / 2 + 0.0013), y + 0.0055 + up, sz * (d / 2 - 0.016), 0, 0, (-sx * Math.PI) / 2).scale.y = 0.6;
    }
  }
  // a lock plate. There is no lock behind it
  const plate = cut((s, Path) => {
    s.moveTo(0, -0.026); s.quadraticCurveTo(0.004, -0.02, 0.012, -0.019); s.quadraticCurveTo(0.019, -0.012, 0.017, 0); s.quadraticCurveTo(0.019, 0.012, 0.012, 0.018); s.lineTo(-0.012, 0.018);
    s.quadraticCurveTo(-0.019, 0.012, -0.017, 0); s.quadraticCurveTo(-0.019, -0.012, -0.012, -0.019); s.quadraticCurveTo(-0.004, -0.02, 0, -0.026);
    const k = new Path(); k.absarc(0, 0.003, 0.0034, -0.9, Math.PI + 0.9, false); k.lineTo(-0.0032, -0.0095); k.lineTo(0.0032, -0.0095); s.holes.push(k);
  }, 0.002, 0.0007);
  put(g, wrap(plate, 9), iron, 0, y + 0.012, d / 2 - 0.0002);
  put(g, new THREE.PlaneGeometry(0.009, 0.018), new THREE.MeshBasicMaterial({ color: 0x030201 }), 0, y + 0.012, d / 2 + 0.0004);
  for (const [x, up] of [[-0.012, 0.0125], [0.012, 0.0125], [-0.011, -0.0145], [0.011, -0.0145]]) { const s = put(g, stud, iron, x, y + 0.012 + up, d / 2 + 0.0016, Math.PI / 2); s.scale.set(0.6, 0.4, 0.6); }

  const lid = new THREE.Group(), LW = w + 0.008, LD = d + 0.008, H = 0.018, top = baked("box_lid", { normalScale: new THREE.Vector2(1.3, 1.3) });
  lid.position.set(0, h + 0.003, -d / 2);
  put(lid, rbox(LW, H, LD, 0.0042, 6), [edge, edge, top, edge, edge, edge], 0, H / 2, d / 2);
  put(lid, moulding(LW, LD, [[-0.003, -0.0006], [0.0012, 0], [0.0026, 0.0016], [0.0026, 0.0044], [0.0012, 0.006], [-0.0008, 0.0066]]), edge, 0, 0, d / 2);
  const inside = put(lid, new THREE.PlaneGeometry(w - 0.012, d - 0.012), baked("box_names", { normalScale: new THREE.Vector2(1.4, 1.4), emissive: 0x0a0603 }), 0, -0.0007, d / 2, Math.PI / 2);
  inside.castShadow = false;
  for (const x of [-0.11, 0.11]) { // the hinges: a barrel at the back, a long leaf under the lid
    put(g, turn([[0, -0.018], [0.0034, -0.018], [0.0044, -0.016], [0.0044, 0.016], [0.0034, 0.018], [0, 0.018]], { seg: 28 }), iron, x, h + 0.003, -d / 2 - 0.0045, 0, 0, Math.PI / 2);
    put(lid, wrap(cut((s) => { s.moveTo(-0.009, 0); s.lineTo(0.009, 0); s.lineTo(0.006, 0.034); s.quadraticCurveTo(0.009, 0.042, 0, 0.05); s.quadraticCurveTo(-0.009, 0.042, -0.006, 0.034); }, 0.0012, 0.0004), 9), iron, x, -0.0009, 0.002, Math.PI / 2);
  }
  g.add(lid);
  g.userData.lidY = lid.position.y;
  return Object.assign(g, { lid });
}

/** The lever on the inside of the front door: brass, on a long plate without a keyhole. */
export function lever() {
  const g = new THREE.Group(), brass = metal("brass"), dark = metal("dull");
  const outline = (k) => (s) => {
    const w = 0.026 * k, a = 0.074 - 0.026 * (1 - k), b = -0.146 + 0.026 * (1 - k);
    s.moveTo(-w, b); s.lineTo(-w, a);
    s.quadraticCurveTo(-w, a + 0.008, -w * 0.62, a + 0.009); s.quadraticCurveTo(-w * 0.3, a + 0.011, 0, a + 0.026 * k);
    s.quadraticCurveTo(w * 0.3, a + 0.011, w * 0.62, a + 0.009); s.quadraticCurveTo(w, a + 0.008, w, a); s.lineTo(w, b);
    s.quadraticCurveTo(w, b - 0.008, w * 0.62, b - 0.009); s.quadraticCurveTo(w * 0.3, b - 0.011, 0, b - 0.026 * k);
    s.quadraticCurveTo(-w * 0.3, b - 0.011, -w * 0.62, b - 0.009); s.quadraticCurveTo(-w, b - 0.008, -w, b);
  };
  const o = { seg: 40, steps: 6 };
  put(g, wrap(cut(outline(1), 0.0046, 0.0019, o), 7), brass);
  put(g, wrap(cut(outline(0.8), 0.0026, 0.0011, o), 7), dark, 0, 0, 0.0036);
  put(g, wrap(cut(outline(0.7), 0.003, 0.0013, o), 7), brass, 0, 0, 0.0043);
  // a string of beads between the two edges
  const bead = new THREE.SphereGeometry(0.00125, 16, 12);
  for (let i = 0; i < 30; i++) for (const s of [-1, 1]) put(g, bead, brass, s * 0.0222, -0.143 + i * 0.0073, 0.0046);
  // where the keyhole would be there is a smooth boss
  put(g, turn([[0.0125, 0], [0.0125, 0.0012], [0.0108, 0.0028], [0.0095, 0.0024], [0.0088, 0.0034], [0.006, 0.0056], [0, 0.0064]], { round: true, seg: 64 }), brass, 0, -0.098, 0.0062, Math.PI / 2);
  for (const y of [0.056, -0.128]) { // slotted screws, not quite straight
    const s = put(g, turn([[0.0052, 0], [0.0052, 0.0008], [0.0042, 0.0018], [0, 0.0024]], { seg: 40 }), brass, 0, y, 0.0068, Math.PI / 2);
    const slot = put(g, new THREE.BoxGeometry(0.0092, 0.0011, 0.0012), new THREE.MeshStandardMaterial({ color: 0x0d0a06, roughness: 1 }), 0, y, 0.0087, 0, 0, y > 0 ? 0.5 : -0.3);
    slot.castShadow = s.castShadow = false;
  }
  const arm = new THREE.Group();
  // the rose and the neck, turned
  put(arm, turn([[0.0205, 0.006], [0.0205, 0.0078], [0.0186, 0.0098], [0.0168, 0.0092], [0.0158, 0.0112], [0.0128, 0.0132], [0.0108, 0.0165], [0.0096, 0.022], [0.0102, 0.027], [0.0124, 0.0305], [0.0128, 0.034], [0.0118, 0.0385], [0.0088, 0.0425], [0.0045, 0.0447], [0, 0.0452]], { round: true, seg: 72 }), brass, 0, 0, 0, Math.PI / 2);
  // the lever: thin at the neck, a belly for the palm, and a scroll at the end
  const path = [[0.002, 0, 0.0335], [0.018, 0.0012, 0.0345], [0.04, 0.0042, 0.0362], [0.066, 0.0046, 0.0372], [0.09, 0.0008, 0.037], [0.108, -0.0046, 0.0358], [0.12, -0.0068, 0.0345]];
  for (let i = 0; i <= 14; i++) { const a = -Math.PI / 2 + i * 0.43, r = 0.0098 * (1 - i / 21); path.push([0.1245 + Math.cos(a) * r, 0.003 + Math.sin(a) * r, 0.0338 - i * 0.00004]); }
  const thick = (t) => (t < 0.5 ? 0.0066 + 0.0036 * Math.sin((t / 0.5) * Math.PI) ** 2 : 0.0066 - 0.0042 * ((t - 0.5) / 0.5) ** 0.8);
  put(arm, sweep(path, (t, a) => thick(t) * (1 + 0.16 * Math.cos(2 * a)), { seg: 260, sides: 40 }), brass);
  put(arm, turn([[0, -0.0042], [0.0026, -0.0036], [0.004, 0], [0.0026, 0.0036], [0, 0.0042]], { round: true, seg: 36 }), brass, 0.1245, 0.0024, 0.0336, Math.PI / 2);
  for (const x of [0.0165, 0.0198]) put(arm, new THREE.TorusGeometry(0.0074, 0.0011, 14, 48), brass, x, 0.0012, 0.0345, 0, Math.PI / 2);
  g.add(arm);
  return Object.assign(g, { arm });
}

let relief = null;
/** The door's own shape, from the scan: how far each point stands out. Wait for it before the first door is made. */
export async function doorReady() {
  const img = await new THREE.ImageLoader().loadAsync(W.asset("textures/door_dep.png")), c = document.createElement("canvas"), w = (c.width = img.width), h = (c.height = img.height), x = c.getContext("2d");
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, w, h).data, z = new Float32Array(w * h);
  for (let i = 0; i < z.length; i++) z[i] = d[i * 4] / 255;
  // what is left when the warp of the old wood is taken out: panels and mouldings
  const edge = (y) => { const i = y * w; let s = 0; for (const x of [0.06, 0.08, 0.5, 0.94]) s += z[i + Math.round(x * w)] / 4; return s; }, top = edge(Math.round(h * 0.035)), low = edge(Math.round(h * 0.965));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) z[y * w + x] -= top + (low - top) * (y / h);
  relief = { w, h, at: (u, v) => { const px = Math.min(w - 1, Math.max(0, u * w)) | 0, py = Math.min(h - 1, Math.max(0, (1 - v) * h)) | 0; return Math.max(-0.2, Math.min(0.03, z[py * w + px])); } };
}
const leaves = {};
let paint = null;
/** An old panelled door leaf, hinged at x = 0, a turned knob on both sides. */
export function leaf(w, h) {
  const g = new THREE.Group(), key = w + "x" + h, T2 = 0.0225;
  leaves[key] ??= (() => {
    // the hinges of the scan are on its right: seen from the front it is the other way round
    const side = (img) => {
      const face = new THREE.PlaneGeometry(w, h, 72, 140), p = face.attributes.position, uv = face.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const u = uv.getX(i), v = uv.getY(i);
        p.setXYZ(i, u * w, v * h, T2 + (relief ? relief.at(img(u), v) * 0.1 : 0) - (u === 0 || u === 1 || v === 0 || v === 1 ? 0.004 : 0));
        uv.setX(i, img(u));
      }
      return face;
    };
    const m = mergeGeometries([side((u) => 1 - u), side((u) => u).rotateY(Math.PI).translate(w, 0, 0)]);
    m.userData.keep = true;
    return m;
  })();
  paint ??= Object.assign(new THREE.MeshStandardMaterial({ map: W.tex("door_diff", true), normalMap: W.tex("door_nor"), roughness: 0.66, color: 0xb9a79a }), { userData: { keep: true } });
  put(g, leaves[key], paint);
  put(g, rbox(w - 0.004, h - 0.004, 0.03, 0.002), wood(0x5a4032), w / 2, h / 2, 0);
  const brass = metal("brass");
  const knob = turn([[0.027, 0], [0.027, 0.003], [0.024, 0.006], [0.0205, 0.006], [0.017, 0.0085], [0.0115, 0.012], [0.0098, 0.02], [0.0125, 0.027], [0.021, 0.033], [0.0268, 0.042], [0.0272, 0.05], [0.0225, 0.0575], [0.0105, 0.061], [0, 0.0612]], { round: true, seg: 72 });
  for (const s of [1, -1]) put(g, knob, brass, w - 0.075, 1.0, s * (T2 - 0.004), (s * Math.PI) / 2);
  return g;
}
W.doorsBy(leaf);
