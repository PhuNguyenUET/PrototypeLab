// The larger models of the house (assets/house, loaded when they are needed), and what every find looks like.
// Sizes here are real ones, in metres. Everything stands or lies on y = 0.
import * as W from "./world.js";
import * as M from "./minis.js";
import * as D from "./data.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { V, TAU, rbox, turn, sweep, cut, wrap, bend, put, metal, wood, plain, gloss, glass, drawn } from "./make.js";
import * as Relics from "./relics.js";
import * as Things from "./things.js";
import { nail } from "./box.js";

const { THREE } = W;
const lib = {}, coming = {};
/** Loads models by name, each once. A few at a time: small local servers refuse a flood of requests. */
export async function need(ids) {
  const loader = new GLTFLoader(), queue = [...new Set(ids)].filter((id) => !lib[id]);
  const one = (id) => (coming[id] ??= loader.loadAsync(W.asset(`house/${id}.glb`)).then((g) => {
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      o.geometry.userData.keep = o.material.userData.keep = true;
      if (id === "guillotine") o.material.color.setRGB(2.5, 2, 1.55); // it is nearly black as it comes
      o.material.metalness = Math.min(0.7, o.material.metalness ?? 0);
      for (const k of ["map", "normalMap", "roughnessMap"]) if (o.material[k]) o.material[k].anisotropy = 4;
    });
    g.scene.updateMatrixWorld(true);
    lib[id] = { scene: g.scene, box: new THREE.Box3().setFromObject(g.scene) };
  }).catch((e) => { delete coming[id]; throw e; }));
  await Promise.all([0, 1, 2].map(async () => { while (queue.length) await one(queue.shift()); }));
}
export const has = (id) => !!lib[id];
/** A copy of a model. h: how high, or w: how wide (x), or max: its largest side. mat(m): change its material (a copy). */
export function good(id, { h, w, max, shadow = true, mat } = {}) {
  const { scene, box } = lib[id], size = box.getSize(V(0, 0, 0)), c = box.getCenter(V(0, 0, 0)), g = new THREE.Group(), o = scene.clone(true);
  const s = h ? h / size.y : w ? w / size.x : (max || 1) / Math.max(size.x, size.y, size.z), inner = new THREE.Group();
  inner.add(o);
  inner.scale.setScalar(s);
  inner.position.set(-c.x * s, -box.min.y * s, -c.z * s);
  g.add(inner);
  o.traverse((m) => { if (m.isMesh) { m.castShadow = shadow; if (mat) { m.material = m.material.clone(); mat(m.material); } } });
  g.userData = { size: size.multiplyScalar(s), inner };
  return g;
}

/** Triangles cut along straight planes: what lies inside of all of them. planes: [axis, sign, at], kept where sign * p[axis] <= sign * at. */
function clip(tri, planes) {
  let poly = tri;
  for (const [ax, sg, at] of planes) {
    const next = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], dp = sg * (p[ax] - at), dq = sg * (q[ax] - at);
      if (dp <= 0) next.push(p);
      if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) { const k = dp / (dp - dq); next.push(p.map((c, j) => c + (q[j] - c) * k)); }
    }
    poly = next;
    if (poly.length < 3) return [];
  }
  return poly;
}
const HUNG = -0.128, SEAM = 0.03; // the leaves hang at the back, where the hinges are; the strip over the gap stays on the left one
let sawn = null, paint = null;
/** The door's old paint, for what the scan leaves out: streaks and bare places along the grain. */
const worn = () => {
  const m = wood(0xffffff).clone();
  m.map = W.canvasTex(256, 512, (x) => {
    let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    x.fillStyle = "#6d6351"; x.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 900; i++) { const l = 20 + rnd() * 150, bare = rnd() < 0.3; x.fillStyle = bare ? `rgba(58,34,20,${0.1 + rnd() * 0.4})` : `rgba(${rnd() < 0.5 ? "40,34,26" : "150,138,112"},${rnd() * 0.22})`; x.fillRect(rnd() * 256, rnd() * 560 - 50, 0.6 + rnd() * (bare ? 4 : 2), l); }
  });
  m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
  m.color.set(0xa89c88);
  m.userData.keep = true;
  return m;
};
/** The scan of the door in clean pieces: { frame, left, right }, each a list of [geometry, material]. Its rough plaster edge and the rubble at its foot are left out. */
function pieces(h, hinge, top, edge, brow) {
  if (sawn) return sawn;
  const g = good("doorout", { h }), v = V(0, 0, 0), nm = new THREE.Matrix3();
  sawn = { frame: [], left: [], right: [] };
  const REGION = {
    left: [[[1, 1, top], [2, -1, -hinge], [2, 1, SEAM]]],
    right: [[[1, 1, top], [2, -1, SEAM], [2, 1, hinge]]],
    frame: [[[1, 1, top], [2, 1, -hinge], [2, -1, -edge]], [[1, 1, top], [2, -1, hinge], [2, 1, edge]], [[1, -1, top], [1, 1, brow], [2, -1, -edge], [2, 1, edge]], [[1, -1, brow]]],
  };
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    if (!o.isMesh) return;
    const { position, normal, uv } = o.geometry.attributes, idx = o.geometry.index?.array ?? Array.from({ length: position.count }, (_, i) => i), all = [];
    nm.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < position.count; i++) {
      const p = v.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld).toArray(), n = v.fromBufferAttribute(normal, i).applyMatrix3(nm).normalize().toArray();
      all.push([...p, ...n, uv.getX(i), uv.getY(i)]);
    }
    for (const name in REGION) {
      const P = [], N = [], U = [];
      for (let i = 0; i < idx.length; i += 3) {
        const tri = [all[idx[i]], all[idx[i + 1]], all[idx[i + 2]]];
        if (tri.every((p) => p[1] < 0.13 && p[0] > -0.03)) continue; // rubble
        for (const planes of REGION[name]) {
          const poly = clip(tri, planes);
          for (let j = 2; j < poly.length; j++) for (const p of [poly[0], poly[j - 1], poly[j]]) { P.push(p[0], p[1], p[2]); N.push(p[3], p[4], p[5]); U.push(p[6], p[7]); }
        }
      }
      if (!P.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
      if (name !== "frame") geo.translate(-HUNG, 0, name === "left" ? hinge : -hinge);
      geo.userData.keep = true;
      sawn[name].push([geo, o.material]);
    }
  });
  return sawn;
}

/** The front door of the house: a frame that stands, and two leaves that open outwards. set(k): 0 shut, 1 open. */
export function frontDoor(h = 2.62) {
  const k = lib.doorout.box.getSize(V(0, 0, 0)).multiplyScalar(h / lib.doorout.box.getSize(V(0, 0, 0)).y), hinge = k.z * 0.375, top = h * 0.735, edge = k.z * 0.425, brow = h * 0.915;
  const root = new THREE.Group(), out = { group: root, h, hinge, top }, cut3 = pieces(h, hinge, top, edge, brow), old = (paint ??= worn());
  for (const name of ["frame", "left", "right"]) {
    const g = (out[name] = new THREE.Group());
    if (name !== "frame") g.position.set(HUNG, 0, name === "left" ? -hinge : hinge);
    root.add(g);
    for (const [geo, mat] of cut3[name]) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); }
  }
  // the scan is only a skin: behind it a leaf is as thick as a door
  const wl = hinge + SEAM, wr = hinge - SEAM;
  for (const [g, w, s] of [[out.left, wl, 1], [out.right, wr, -1]]) {
    put(g, rbox(0.036, top - 0.022, w - 0.006, 0.003), old, 0.004, top / 2 + 0.004, (s * w) / 2);
    for (const z of [0.012, w - 0.012]) put(g, rbox(0.034, top - 0.022, 0.018, 0.003), old, 0.028, top / 2 + 0.004, s * z);
  }
  // what they hang in: posts, a beam over them, a sill, and boards over the edge of the wall
  for (const s of [-1, 1]) {
    put(out.frame, rbox(0.12, top, 0.03, 0.003), old, -0.1, top / 2, s * (hinge + 0.016));
    put(out.frame, rbox(0.03, brow + 0.02, k.z / 2 + 0.03 - edge, 0.006), old, -0.052, (brow + 0.02) / 2, s * (edge + (k.z / 2 + 0.03 - edge) / 2 - 0.008));
    put(out.frame, rbox(0.022, brow + 0.02, 0.022, 0.007), old, -0.03, (brow + 0.02) / 2, s * (k.z / 2 + 0.008));
  }
  put(out.frame, rbox(0.12, 0.03, hinge * 2 + 0.06, 0.003), old, -0.1, top + 0.016, 0);
  put(out.frame, rbox(0.17, 0.022, hinge * 2 + 0.03, 0.005), wood(0x5a4838), -0.075, 0.011, 0);
  // a knob and its plate, on the side of the room; the leaf comes forward a different amount at every height
  let face = HUNG;
  for (const [geo] of cut3.right) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - 1.06) < 0.09 && p.getZ(i) < 0.13 - hinge) face = Math.max(face, p.getX(i) + HUNG); }
  const brass = metal("dull"), knob = new THREE.Group(), lock = new THREE.Group();
  put(lock, rbox(0.007, 0.2, 0.046, 0.003, 5), brass, 0.0035, -0.03, 0);
  for (const y of [0.055, -0.115]) put(lock, new THREE.SphereGeometry(0.0045, 24, 14), brass, 0.007, y, 0).scale.x = 0.5;
  put(lock, new THREE.CylinderGeometry(0.0062, 0.0062, 0.003, 30).rotateZ(Math.PI / 2), plain(0x060403), 0.0068, -0.066, 0);
  put(lock, new THREE.BoxGeometry(0.003, 0.018, 0.005), plain(0x060403), 0.0068, -0.077, 0);
  put(knob, turn([[0, 0], [0.019, 0], [0.02, 0.004], [0.013, 0.008], [0.009, 0.014], [0.0085, 0.026], [0.013, 0.031], [0.024, 0.036], [0.0285, 0.045], [0.0275, 0.054], [0.021, 0.061], [0.012, 0.0635], [0.011, 0.0625], [0, 0.0632]], { round: true, seg: 72 }), brass, 0.006, 0, 0, 0, 0, -Math.PI / 2).scale.set(1, 1, 1.28);
  lock.add(knob);
  lock.position.set(face - HUNG, 1.06, -hinge + 0.07);
  out.right.add(lock);
  W.rest(lock, [-1, 0, 0], { key: "lock" }); // the leaf is not flat
  out.handle = knob;
  out.set = (a) => { out.left.rotation.y = -a * 1.42; out.right.rotation.y = a * 1.42; };
  return out;
}

// ---------- what lies in the house ----------
const on = (o, rx = 0, ry = 0, rz = 0) => {
  const g = new THREE.Group();
  o.rotation.set(rx, ry, rz, "YXZ");
  g.add(o);
  g.updateMatrixWorld(true);
  o.position.y -= new THREE.Box3().setFromObject(o).min.y;
  return g;
};
const small = (id, big = 1.6) => () => { const g = new THREE.Group(), o = Relics.model(Things.heirloomName(id)); o.scale.setScalar(big); g.add(o); if (o.userData.update) g.userData.update = o.userData.update; return g; };
const spot = (x, n, w, h, c, a) => { for (let i = 0; i < n; i++) { x.fillStyle = c(i); x.globalAlpha = a * Math.random(); x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 1 + Math.random() * 9, 1 + Math.random() * 5, Math.random() * 3, 0, 7); x.fill(); } x.globalAlpha = 1; };
/** A key: bow, shank, bit. */
function key(mat, k = 1, wings = false) {
  const g = new THREE.Group();
  if (wings) for (const s of [-1, 1]) put(g, new THREE.TorusGeometry(0.0125, 0.0034, 20, 60), mat, -0.012, 0.004, s * 0.0135, Math.PI / 2).scale.set(1, 0.8, 1);
  else { put(g, new THREE.TorusGeometry(0.014, 0.0032, 22, 70), mat, -0.012, 0.004, 0, Math.PI / 2); put(g, new THREE.TorusGeometry(0.0062, 0.0018, 16, 48), mat, -0.012, 0.004, 0, Math.PI / 2); }
  put(g, turn([[0, 0], [0.0032, 0], [0.0052, 0.002], [0.0052, 0.004], [0.0034, 0.006], [0.0034, 0.05], [0.005, 0.0515], [0.0034, 0.053], [0.0034, 0.07], [0.0026, 0.073], [0, 0.0735]], { round: true, seg: 40 }), mat, 0.002, 0.004, 0, 0, 0, -Math.PI / 2);
  if (!wings) for (const [x, l, w] of [[0.0605, 0.0155, 0.0038], [0.0665, 0.0125, 0.0032], [0.0725, 0.0155, 0.0026]]) put(g, rbox(w, 0.0036, l, 0.0007), mat, x, 0.004, l / 2 + 0.002);
  g.scale.setScalar(k);
  return g;
}
const MADE = {
  tin() {
    const g = new THREE.Group(), print = drawn("tin", 1024, 256, (x) => {
      x.fillStyle = "#5d1a16"; x.fillRect(0, 0, 1024, 256); x.strokeStyle = "#b08c46"; x.lineWidth = 5;
      for (const y of [14, 26, 230, 242]) { x.beginPath(); x.moveTo(0, y); x.lineTo(1024, y); x.stroke(); }
      x.fillStyle = "#c2a261"; x.textAlign = "center"; x.font = "58px 'IM Fell', Georgia, serif"; for (const px of [256, 768]) { x.fillText("SHORTBREAD", px, 122); x.font = "27px 'IM Fell', Georgia, serif"; x.fillText("for all the family", px, 168); x.font = "58px 'IM Fell', Georgia, serif"; }
      spot(x, 380, 1024, 256, (i) => (i % 3 ? "#2a0f0a" : "#8a5a3a"), 0.6);
    }, { roughness: 0.42, metalness: 0.45 });
    const side = new THREE.CylinderGeometry(0.085, 0.085, 0.062, 90, 1, true);
    put(g, side, print, 0, 0.031, 0);
    put(g, turn([[0, 0.003], [0.082, 0.003], [0.0835, 0.0625], [0.0868, 0.0628], [0.0872, 0.0605]], { round: true, seg: 90 }), metal("dull"));
    // the lid leans on it, and Buttons from every coat in the house
    const lid = put(g, turn([[0, 0.012], [0.06, 0.0115], [0.082, 0.009], [0.0885, 0.006], [0.0892, -0.006], [0.0872, -0.006], [0.0866, 0.004]], { round: true, seg: 90 }), print, 0.115, 0.074, 0.02, 0.1, 0, -1.16);
    lid.castShadow = true;
    const geo = Things.buttonShape();
    for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 0.011 * Math.sqrt(i); put(g, geo, gloss(Things.BUTTONS[i % 8], { roughness: 0.35 }), Math.cos(a) * r, 0.045 + 0.012 * Math.random() + 0.012 * (1 - r / 0.08), Math.sin(a) * r, Math.random() * 0.9 - 0.45, i, Math.random() * 0.9 - 0.45); }
    return g;
  },
  wax1() {
    const g = new THREE.Group(), wax = gloss(0xb88a35, { roughness: 0.42, clearcoat: 0.35, emissive: 0x1c0f02 }), geo = new THREE.CylinderGeometry(0.052, 0.056, 0.03, 6, 1);
    put(g, turn([[0, 0], [0.056, 0], [0.058, 0.004], [0.0565, 0.026], [0.052, 0.031], [0.046, 0.0325], [0, 0.031]], { round: true, seg: 6 }), wax).geometry.computeVertexNormals();
    for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) if (Math.abs(q + r) <= 2) put(g, new THREE.TorusGeometry(0.0078, 0.0012, 8, 6).rotateX(Math.PI / 2), wax, (q + r / 2) * 0.0165, 0.0325, r * 0.0143);
    // the print of a small thumb
    for (let i = 1; i < 6; i++) put(g, new THREE.TorusGeometry(0.0013 * i, 0.00042, 8, 30).rotateX(Math.PI / 2), gloss(0x7a5418, { roughness: 0.6 }), 0.012, 0.0334, 0.006).scale.z = 1.35;
    geo.dispose();
    return g;
  },
  knocker: () => on(good("knocker", { h: 0.24 }), -Math.PI / 2),
  bellows() {
    const g = new THREE.Group(), pearl = wood(0x6a3a22), leather = plain(0x4a2417, { roughness: 0.7 }), brass = metal("brass"), nails = new THREE.SphereGeometry(0.0034, 16, 10);
    const outline = (s) => { s.moveTo(0.2, 0.022); s.bezierCurveTo(0.13, 0.03, 0.1, 0.095, 0, 0.095); s.bezierCurveTo(-0.07, 0.095, -0.1, 0.04, -0.13, 0.02); s.bezierCurveTo(-0.16, 0.014, -0.18, 0.03, -0.215, 0.024); s.bezierCurveTo(-0.24, 0.018, -0.24, -0.018, -0.215, -0.024); s.bezierCurveTo(-0.18, -0.03, -0.16, -0.014, -0.13, -0.02); s.bezierCurveTo(-0.1, -0.04, -0.07, -0.095, 0, -0.095); s.bezierCurveTo(0.1, -0.095, 0.13, -0.03, 0.2, -0.022); };
    const board = cut(outline, 0.014, 0.003, { seg: 60, steps: 4 });
    const low = put(g, wrap(board, 4), pearl, 0, 0.012, 0, -Math.PI / 2), up = put(g, low.geometry, pearl, 0, 0.082, 0, -Math.PI / 2, 0, 0);
    up.rotation.set(-Math.PI / 2, -0.13, 0); up.position.set(0, 0.086, 0);
    // the leather between them, in folds
    const folds = new THREE.CylinderGeometry(1, 1, 1, 100, 26, true);
    put(g, bend(folds, (p) => { const a = Math.atan2(p.z, p.x), c = Math.cos(a), s = Math.sin(a), y = p.y + 0.5, r = 1 - 0.09 * Math.abs(Math.sin(y * Math.PI * 3)), px = c > 0 ? c * 0.185 * (1 - 0.1 * Math.abs(s)) : c * 0.115, w = 0.088 * Math.abs(s) ** 0.8 * (c > 0 ? 1 - 0.62 * c * c : 1) * Math.sign(s); p.set(px * r, 0.018 + y * (0.066 - px * 0.13), w * r); }), leather);
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, c = Math.cos(a), s = Math.sin(a), px = c > 0 ? c * 0.19 : c * 0.12, w = 0.09 * Math.abs(s) ** 0.8 * (c > 0 ? 1 - 0.62 * c * c : 1) * Math.sign(s); put(g, nails, brass, px, 0.027, w); }
    put(g, turn([[0, 0], [0.02, 0], [0.021, 0.006], [0.015, 0.012], [0.011, 0.02], [0.0085, 0.1], [0.0105, 0.104], [0.0105, 0.108], [0.006, 0.109]], { round: true, seg: 48 }), brass, 0.196, 0.04, 0, 0, 0, -Math.PI / 2);
    for (let r = 1; r < 5; r++) put(g, new THREE.TorusGeometry(0.0095 * r, 0.0011, 10, 70).rotateX(Math.PI / 2), brass, 0, 0.0975, 0, 0, 0, -0.13);
    return g;
  },
  baize() {
    const g = new THREE.Group(), felt = drawn("baize", 512, 512, (x) => { x.fillStyle = "#1f4a30"; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { x.strokeStyle = i % 2 ? "rgba(120,170,120,.16)" : "rgba(4,20,10,.25)"; const a = Math.random() * 512, b = Math.random() * 512; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.random() * 7 - 3, b + Math.random() * 7 - 3); x.stroke(); } }, { roughness: 1 });
    for (let i = 0; i < 4; i++) put(g, bend(rbox(0.17 - i * 0.004, 0.007, 0.125 - i * 0.003, 0.003, 6), (p) => { p.y += 0.0024 * Math.sin(p.x * 31 + i * 2) * Math.cos(p.z * 27 + i); }), felt, (i % 2) * 0.004, 0.004 + i * 0.0076, i * 0.0015, 0, (i - 1.5) * 0.03);
    return g;
  },
  cellarKey: () => { const g = key(metal("iron"), 1.7), drop = new THREE.MeshPhysicalMaterial({ color: 0x9fb4b8, roughness: 0.02, transparent: true, opacity: 0.45, clearcoat: 1 }); for (let i = 0; i < 16; i++) put(g, new THREE.SphereGeometry(0.0012 + Math.random() * 0.0014, 14, 10), drop, Math.random() * 0.075 - 0.02, 0.0072, (Math.random() - 0.5) * 0.006).scale.y = 0.6; return g; },
  toykey: () => key(metal("brass"), 1.5, true),
  wax2() {
    const g = new THREE.Group(), red = gloss(0x7d1410, { roughness: 0.5, clearcoat: 0.2 }), paper = drawn("crayon", 256, 256, (x) => { x.fillStyle = "#8f2a20"; x.fillRect(0, 0, 256, 256); x.fillStyle = "#1b0c08"; for (const y of [24, 30, 220, 226]) x.fillRect(0, y, 256, 3); x.save(); x.translate(128, 128); x.font = "36px 'IM Fell', Georgia, serif"; x.textAlign = "center"; x.fillText("RED", 0, 12); x.restore(); spot(x, 90, 256, 256, () => "#d8c6a0", 0.25); }, { roughness: 0.85 });
    put(g, turn([[0, 0], [0.0068, 0], [0.007, 0.001], [0.007, 0.078], [0.0052, 0.08], [0.0022, 0.09], [0.0014, 0.0915], [0, 0.092]], { round: true, seg: 48 }), red, -0.045, 0.007, 0, 0, 0, -Math.PI / 2);
    put(g, new THREE.CylinderGeometry(0.00725, 0.00725, 0.058, 48, 1, true), paper, -0.012, 0.007, 0, 0, 0, -Math.PI / 2);
    return g;
  },
  phone(lit = true) {
    const g = new THREE.Group(), face = drawn("wrenphone", 360, 740, (x) => {
      const s = x.createLinearGradient(0, 0, 0, 740); s.addColorStop(0, "#15222c"); s.addColorStop(1, "#0a0d10"); x.fillStyle = s; x.fillRect(0, 0, 360, 740);
      x.fillStyle = "#d6e2ea"; x.textAlign = "center"; x.font = "34px system-ui, sans-serif"; x.fillText("calling…", 180, 150); x.font = "300 74px system-ui, sans-serif"; x.fillText("you", 180, 240);
      for (const [px, c] of [[96, "#8a1f1a"], [264, "#1f7a44"]]) { x.fillStyle = c; x.beginPath(); x.arc(px, 610, 42, 0, 7); x.fill(); }
      x.strokeStyle = "rgba(220,235,245,.55)"; for (const [a, b] of [[250, 60], [300, 20], [190, 0], [330, 160]]) { x.lineWidth = 1.4; x.beginPath(); x.moveTo(286, 88); x.lineTo(286 + (a - 250) * 1.6, 88 + b * 3); x.stroke(); }
    }, { emissive: 0xffffff, emissiveIntensity: lit ? 0.9 : 0, roughness: 0.12 });
    face.emissiveMap = face.map;
    put(g, rbox(0.071, 0.0078, 0.146, 0.0034, 6), gloss(0x111417, { roughness: 0.28 }), 0, 0.0042, 0);
    put(g, new THREE.PlaneGeometry(0.0655, 0.1385).rotateX(-Math.PI / 2), face, 0, 0.0083, 0);
    return g;
  },
  wren: () => MADE.phone(),
  oilcan: () => W.model("small_oil_can_01", { h: 0.2 }),
  whetstone() {
    const g = new THREE.Group(), stone = drawn("whet", 512, 256, (x) => { x.fillStyle = "#6e7274"; x.fillRect(0, 0, 512, 256); spot(x, 1500, 512, 256, (i) => (i % 2 ? "#4b4f52" : "#8f9391"), 0.4); x.fillStyle = "rgba(40,32,24,.35)"; x.fillRect(90, 60, 330, 120); }, { roughness: 0.62 });
    put(g, bend(rbox(0.19, 0.03, 0.055, 0.004, 5).toNonIndexed(), (p) => { if (p.y > 0) p.y -= 0.0085 * Math.exp(-((p.x / 0.055) ** 2)); }), stone, 0, 0.033, 0);
    put(g, wrap(rbox(0.215, 0.02, 0.072, 0.004), 5), wood(0x5a3a24), 0, 0.0105, 0);
    return g;
  },
  tobias: () => jacket(),
  ines: () => on(good("umbrella", { max: 0.95 }), 0, 0, 0),
  page: () => { const g = new THREE.Group(), m = drawn("rule5", 700, 900, (x) => {
    x.fillStyle = "#d9ccab"; x.fillRect(0, 0, 700, 900); spot(x, 300, 700, 900, () => "#7a5a2c", 0.12); x.fillStyle = "#23170d"; x.textAlign = "center"; x.font = "58px 'IM Fell', Georgia, serif"; x.fillText("5.", 350, 150); x.font = "43px 'IM Fell', Georgia, serif";
    ["If there is no one", "left to play for you,", "", "you may play", "yourself."].forEach((t, i) => x.fillText(t, 350, 270 + i * 66)); x.strokeStyle = "rgba(70,45,20,.5)"; x.lineWidth = 3; for (const y of [300, 600]) { x.beginPath(); x.moveTo(0, y); x.lineTo(700, y + 4); x.stroke(); } x.beginPath(); x.moveTo(350, 0); x.lineTo(346, 900); x.stroke(); x.fillStyle = "rgba(90,12,8,.5)"; x.beginPath(); x.ellipse(600, 800, 70, 50, 0.4, 0, 7); x.fill();
  }, { roughness: 0.95, side: THREE.DoubleSide }); put(g, bend(new THREE.PlaneGeometry(0.14, 0.18, 40, 50).rotateX(-Math.PI / 2), (p) => { p.y = 0.002 + 0.006 * Math.abs(Math.sin(p.z * 34)) + 0.004 * Math.abs(p.x / 0.07); }), m); return g; },
  lens: () => W.model("magnifying_glass_01", { max: 0.2 }),
  wax3() {
    const g = new THREE.Group(), amber = new THREE.MeshPhysicalMaterial({ color: 0xb35f12, roughness: 0.08, transparent: true, opacity: 0.72, emissive: 0x3a1602, clearcoat: 1 }), dark = plain(0x140c06, { roughness: 0.4 });
    put(g, turn([[0, 0], [0.038, 0], [0.041, 0.004], [0.041, 0.078], [0.036, 0.088], [0.032, 0.092], [0.032, 0.1]], { round: true, seg: 72 }), glass(0xcfe0d8, 0.16)).castShadow = false;
    put(g, turn([[0, 0.003], [0.037, 0.003], [0.0385, 0.006], [0.0385, 0.07], [0.034, 0.072], [0, 0.0712]], { round: true, seg: 72 }), amber).castShadow = false;
    put(g, turn([[0.0335, 0.094], [0.0345, 0.096], [0.0345, 0.112], [0.032, 0.115], [0, 0.1155]], { round: true, seg: 72 }), metal("dull"));
    put(g, new THREE.SphereGeometry(0.0062, 24, 18), dark, 0, 0.04, 0).scale.set(1.5, 0.8, 1);
    put(g, new THREE.SphereGeometry(0.0036, 20, 14), dark, 0.0105, 0.0405, 0);
    for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2) - 1.5; put(g, sweep([[0.003 * k, 0.04, 0], [0.004 * k, 0.051, s * 0.009], [0.002 * k, 0.047, s * 0.013], [0.001 * k, 0.034, s * 0.006]], 0.00055, { seg: 24, sides: 8 }), dark); }
    return g;
  },
  beak: () => M.prop("woodpecker", { h: 0.24 }),
  gouge: () => { const g = new THREE.Group(), steel = metal("silver"); put(g, turn([[0, 0], [0.0125, 0], [0.0165, 0.006], [0.0172, 0.03], [0.0135, 0.075], [0.0118, 0.095], [0.0128, 0.1], [0.0098, 0.104], [0, 0.104]], { round: true, seg: 48 }), wood(0x8a5a34), -0.09, 0.0172, 0, 0, 0, -Math.PI / 2); put(g, turn([[0.0085, 0], [0.0098, 0.001], [0.0098, 0.014], [0.0072, 0.016]], { round: true, seg: 40 }), metal("brass"), 0.012, 0.0172, 0, 0, 0, -Math.PI / 2); const blade = new THREE.CylinderGeometry(0.0105, 0.0085, 0.125, 40, 30, true, -1.15, 2.3); put(g, bend(blade, (p) => { p.y += p.y > 0.055 ? Math.abs(p.x) * 0.25 : 0; }), new THREE.MeshStandardMaterial({ color: 0xb9bcbc, metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide }), 0.083, 0.02, 0, 0, Math.PI / 2, -Math.PI / 2).rotation.set(Math.PI, 0, -Math.PI / 2); put(g, turn([[0.0055, 0], [0.0045, 0.02], [0.007, 0.032]], { round: true, seg: 30 }), steel, 0.018, 0.0172, 0, 0, 0, -Math.PI / 2); return g; },
  offcut: () => { const g = new THREE.Group(); put(g, wrap(rbox(0.075, 0.13, 0.075, 0.003, 5), 6), wood(0xa9713f), 0, 0.065, 0); const rings = drawn("rings", 256, 256, (x) => { x.fillStyle = "#a8713d"; x.fillRect(0, 0, 256, 256); for (let i = 1; i < 34; i++) { x.strokeStyle = `rgba(70,34,12,${0.25 + 0.4 * Math.random()})`; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); x.ellipse(60, 200, i * 8, i * 7.4, 0.2, 0, 7); x.stroke(); } }, { roughness: 0.8 }); put(g, new THREE.PlaneGeometry(0.069, 0.069).rotateX(-Math.PI / 2), rings, 0, 0.1304, 0); for (const y of [0.05, 0.085]) put(g, new THREE.BoxGeometry(0.0765, 0.0008, 0.0765), plain(0x2b2320), 0, y, 0); return g; },
  pliers: () => good("pliers", { max: 0.27 }),
  jewel: () => good("jewel", { h: 0.2 }),
  wax4: () => { const g = new THREE.Group(), print = drawn("dated", 512, 512, (x) => { x.fillStyle = "#cdbb90"; x.fillRect(0, 0, 512, 512); x.fillStyle = "#6d1712"; x.font = "46px 'IM Fell', Georgia, serif"; x.textAlign = "center"; x.fillText("SIXTEEN", 256, 230); x.fillText("FRIDAY", 256, 300); x.fillRect(244, 90, 24, 90); x.fillRect(222, 116, 68, 22); }, { roughness: 0.5, emissive: 0x241204 }); put(g, new THREE.CylinderGeometry(0.0305, 0.031, 0.17, 80, 1, true), print, 0, 0.09, 0); put(g, turn([[0.0308, 0], [0.0308, 0.004], [0.027, 0.0065], [0.012, 0.004], [0, 0.0035]], { round: true, seg: 80 }), gloss(0xcdbb90, { emissive: 0x3a1c06 }), 0, 0.1735, 0); put(g, sweep([[0, 0.175, 0], [0.0004, 0.183, 0.0003], [0.002, 0.189, 0.0006]], 0.0009, { seg: 16, sides: 10 }), plain(0x120d09)); put(g, turn([[0, 0], [0.045, 0], [0.052, 0.004], [0.056, 0.012], [0.053, 0.0125], [0.047, 0.006], [0, 0.005]], { round: true, seg: 80 }), metal("dull")); return g; },
  tongs: () => M.prop("tongs", { h: 0.13 }),
  jewel2: () => coat(),
  studyKey: () => { const g = new THREE.Group(), brass = metal("brass"); put(g, turn([[0.027, 0], [0.027, 0.003], [0.024, 0.006], [0.0205, 0.006], [0.017, 0.0085], [0.0115, 0.012], [0.0098, 0.02], [0.0125, 0.027], [0.021, 0.033], [0.0268, 0.042], [0.0272, 0.05], [0.0225, 0.0575], [0.012, 0.0615], [0, 0.0625]], { round: true, seg: 64 }), brass); put(g, rbox(0.0085, 0.045, 0.0085, 0.001), metal("iron"), 0, -0.02, 0); const o = new THREE.Group(); g.rotation.z = Math.PI / 2; g.position.y = 0.0275; o.add(g); return o; },
  sideKey: () => { const g = key(metal("dull"), 1.25), label = drawn("outlabel", 256, 128, (x) => { x.fillStyle = "#cdbb90"; x.fillRect(0, 0, 256, 128); x.fillStyle = "#2a190c"; x.font = "italic 74px 'IM Fell', Georgia, serif"; x.textAlign = "center"; x.fillText("OUT", 140, 88); x.beginPath(); x.arc(24, 64, 10, 0, 7); x.fill(); }, { roughness: 0.95, side: THREE.DoubleSide });
    put(g, sweep([[-0.012, 0.004, 0.012], [-0.03, 0.003, 0.02], [-0.045, 0.002, 0.012], [-0.056, 0.002, 0.018]], 0.0009, { seg: 60, sides: 10 }), plain(0x9a8a68, { roughness: 1 })); put(g, new THREE.PlaneGeometry(0.052, 0.026).rotateX(-Math.PI / 2), label, -0.076, 0.0022, 0.022, 0, -0.25, 0); return g; },
  crank: () => { const g = new THREE.Group(), brass = metal("brass"), y = 0.011; put(g, turn([[0, 0], [0.0145, 0], [0.016, 0.004], [0.016, 0.016], [0.0125, 0.021], [0, 0.022]], { round: true, seg: 56 }), brass); put(g, sweep([[0, y, 0], [0.03, y + 0.004, 0], [0.065, y + 0.008, 0], [0.098, y + 0.009, 0]], (t) => 0.0068 - 0.0018 * Math.sin(t * Math.PI), { seg: 70, sides: 22 }), brass); put(g, turn([[0, 0], [0.0095, 0], [0.0105, 0.003], [0.0085, 0.009], [0.0098, 0.022], [0.0125, 0.034], [0.0115, 0.042], [0.0065, 0.046], [0, 0.0465]], { round: true, seg: 56 }), wood(0x3a2014), 0.098, y + 0.004, 0); return g; },
  smallKey: () => key(metal("silver"), 0.62, true),
  purse: () => { const g = new THREE.Group(), hide = plain(0x4b1f24, { roughness: 0.55 }), brass = metal("brass"); put(g, bend(new THREE.SphereGeometry(1, 90, 70), (p) => { const a = Math.atan2(p.x, p.z), up = Math.max(0, p.y); p.x *= 0.062 * (1 - 0.18 * up); p.z *= 0.026 * (1 - 0.6 * up) + 0.0016 * Math.sin(a * 22) * up; p.y = p.y * 0.04 + 0.04; }), hide); for (const s of [-1, 1]) put(g, sweep([[-0.05, 0.062, s * 0.006], [-0.036, 0.079, s * 0.005], [0, 0.084, s * 0.004], [0.036, 0.079, s * 0.005], [0.05, 0.062, s * 0.006]], 0.0034, { seg: 80, sides: 18 }), brass); for (const s of [-1, 1]) put(g, new THREE.SphereGeometry(0.0055, 30, 22), brass, s * 0.0045, 0.0925, s * 0.002); return g; },
  penknife: () => { const g = new THREE.Group(), bone = gloss(0xb9a67e, { roughness: 0.45 }), steel = metal("silver"); for (const s of [-1, 1]) put(g, rbox(0.082, 0.0048, 0.016, 0.0022, 6), bone, 0, 0.0075 + s * 0.0044, 0); put(g, rbox(0.084, 0.0036, 0.0145, 0.001, 4), steel, 0, 0.0075, 0); for (const x of [-0.034, 0, 0.034]) put(g, new THREE.CylinderGeometry(0.0013, 0.0013, 0.0142, 18), metal("brass"), x, 0.0075, 0); for (const s of [-1, 1]) put(g, rbox(0.007, 0.0052, 0.0165, 0.002, 5), steel, s * 0.041, 0.0075, 0);
    const blade = cut((s) => { s.moveTo(0, -0.005); s.lineTo(0.048, -0.005); s.quadraticCurveTo(0.062, -0.004, 0.066, 0.004); s.lineTo(0, 0.0055); s.closePath(); }, 0.0012, 0.0004, { seg: 30 }); put(g, blade, steel, 0.04, 0.0072, 0, Math.PI / 2, 0, 0.95); return g; },
  tack: () => { const g = new THREE.Group(), velvet = new THREE.MeshPhysicalMaterial({ color: 0x3a0d14, roughness: 1, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0x8a2a34) }), oak = wood(0x4a2c1c); put(g, rbox(0.2, 0.008, 0.12, 0.002), oak, 0, 0.004, 0); for (const s of [-1, 1]) { put(g, rbox(0.2, 0.03, 0.007, 0.002), oak, 0, 0.015, s * 0.0565); put(g, rbox(0.007, 0.03, 0.12, 0.002), oak, s * 0.0965, 0.015, 0); }
    put(g, bend(new THREE.PlaneGeometry(0.187, 0.107, 150, 90).rotateX(-Math.PI / 2), (p) => { let d = 0; for (const k of [-1, 0, 1]) { const x = p.x - k * 0.06, a = Math.hypot(x / 0.021, (p.z - 0.022) / 0.012), b = Math.hypot(x / 0.013, (p.z + 0.012) / 0.03); d = Math.max(d, 1 / (1 + Math.exp((Math.min(a, b) - 1) * 9))); } p.y = 0.019 - 0.008 * d + 0.0007 * Math.sin(p.x * 160) * Math.sin(p.z * 140); }), velvet); return g; },
  photo: () => { const g = new THREE.Group(), m = drawn("steps", 640, 460, (x) => { x.fillStyle = "#cfc09a"; x.fillRect(0, 0, 640, 460); x.save(); x.beginPath(); x.rect(26, 26, 588, 408); x.clip(); const q = x.createLinearGradient(0, 26, 0, 434); q.addColorStop(0, "#6d5e47"); q.addColorStop(1, "#a08c68"); x.fillStyle = q; x.fillRect(26, 26, 588, 408);
      x.fillStyle = "#57493578"; for (let i = 0; i < 16; i++) x.fillRect(26, 40 + i * 20, 588, 2); x.fillStyle = "#120c08"; x.fillRect(262, 60, 116, 250); x.fillStyle = "#8f7d5e"; x.fillRect(170, 310, 300, 20); x.fillStyle = "#80704f"; x.fillRect(140, 330, 360, 24); x.fillStyle = "#6f6045"; x.fillRect(100, 354, 440, 80);
      x.filter = "blur(1.6px)"; const kid = (cx, by, h, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(cx, by - h + 16, 14, 18, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(cx - 27, by); x.bezierCurveTo(cx - 32, by - h * 0.7, cx - 20, by - h + 34, cx, by - h + 32); x.bezierCurveTo(cx + 20, by - h + 34, cx + 32, by - h * 0.7, cx + 27, by); x.fill(); }; kid(206, 356, 178, "#2c2116"); kid(276, 336, 160, "#33271a"); kid(362, 336, 172, "#271d13"); kid(438, 358, 150, "#2f2418");
      // what lies across the step, sitting
      x.filter = "blur(4px)"; x.fillStyle = "rgba(12,7,4,.66)"; x.beginPath(); x.moveTo(60, 434); x.lineTo(120, 372); x.lineTo(118, 336); x.quadraticCurveTo(126, 300, 146, 318); x.quadraticCurveTo(158, 336, 148, 352); x.lineTo(196, 372); x.lineTo(204, 434); x.fill(); x.filter = "none";
      for (let i = 0; i < 5000; i++) { x.fillStyle = i % 2 ? "rgba(255,240,200,.06)" : "rgba(20,12,6,.06)"; x.fillRect(Math.random() * 640, Math.random() * 460, 2, 2); } x.restore(); x.strokeStyle = "rgba(255,248,224,.75)"; x.lineWidth = 2; for (const [a, b] of [[206, 194], [276, 192], [362, 180], [438, 224]]) for (let k = 0; k < 7; k++) { x.beginPath(); x.moveTo(a - 14 + Math.random() * 28, b - 18 + Math.random() * 36); x.lineTo(a - 14 + Math.random() * 28, b - 18 + Math.random() * 36); x.stroke(); } }, { roughness: 0.42, side: THREE.DoubleSide }); put(g, bend(new THREE.PlaneGeometry(0.128, 0.092, 40, 30).rotateX(-Math.PI / 2), (p) => { p.y = 0.0015 + 0.9 * p.x * p.x * 0.6; }), m); return g; },
  tile: () => { const g = new THREE.Group(); put(g, wrap(rbox(0.078, 0.013, 0.078, 0.003, 6), 6), wood(0x5a2c1a), 0, 0.0065, 0); const ring = drawn("lastsquare", 256, 256, (x) => { x.clearRect(0, 0, 256, 256); x.strokeStyle = "rgba(20,8,4,.95)"; x.lineWidth = 7; x.beginPath(); x.arc(128, 128, 84, 0, 7); x.stroke(); x.lineWidth = 4; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; x.beginPath(); x.moveTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84); x.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112); x.stroke(); } x.lineWidth = 9; x.beginPath(); x.moveTo(98, 164); x.lineTo(98, 96); x.lineTo(158, 164); x.moveTo(98, 130); x.lineTo(150, 130); x.stroke(); }, { transparent: true, depthWrite: false }); put(g, new THREE.PlaneGeometry(0.07, 0.07).rotateX(-Math.PI / 2), ring, 0, 0.0132, 0).castShadow = false; for (const s of [-1, 1]) put(g, new THREE.CylinderGeometry(0.0032, 0.0032, 0.022, 26).rotateX(Math.PI / 2), metal("brass"), s * 0.022, 0.0065, 0.043); return g; },
  pyjamas: () => { const g = new THREE.Group(), stripes = drawn("pyjamas", 512, 512, (x) => { x.fillStyle = "#8d93a0"; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 16; i++) { x.fillStyle = "#55607a"; x.fillRect(i * 32, 0, 12, 512); x.fillStyle = "#6d2f2e"; x.fillRect(i * 32 + 20, 0, 2, 512); } for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${i % 2 ? "255,255,255" : "0,0,0"},.05)`; x.fillRect(Math.random() * 512, Math.random() * 512, 1, 4); } }, { roughness: 1, side: THREE.DoubleSide });
    for (const [w, h, d, y, a] of [[0.3, 0.034, 0.22, 0.017, 0], [0.292, 0.032, 0.212, 0.048, 0.03]]) put(g, bend(rbox(w, h, d, 0.0155, 9), (p) => { p.y += 0.004 * Math.sin(p.x * 21 + a * 90) * Math.sin(p.z * 26) * (p.y > 0 ? 1 : 0.2) - 0.05 * (p.x / 0.3) ** 2 * 0.2; }), stripes, 0, y, 0, 0, a, 0);
    for (const s of [-1, 1]) put(g, sweep([[0, 0.069, 0.095], [s * 0.03, 0.071, 0.07], [s * 0.052, 0.07, 0.03], [s * 0.04, 0.069, 0]], (t) => 0.0085 - 0.003 * t, { seg: 60, sides: 18 }), stripes).scale.y = 1; for (let i = 0; i < 3; i++) put(g, turn([[0, 0], [0.005, 0], [0.0062, 0.0012], [0.0056, 0.0024], [0, 0.0022]], { round: true, seg: 30 }), gloss(0xcfc4a8, { roughness: 0.3 }), 0, 0.0655, 0.075 - i * 0.045); return g; },
  tape: () => { const g = new THREE.Group(), shell = gloss(0x191a1c, { roughness: 0.4 }), label = drawn("tapelabel", 512, 256, (x) => { x.fillStyle = "#cbbb95"; x.fillRect(0, 0, 512, 256); x.fillStyle = "#7a2a20"; x.fillRect(0, 200, 512, 56); x.strokeStyle = "rgba(40,30,20,.4)"; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(24, 48 + i * 30); x.lineTo(488, 48 + i * 30); x.stroke(); } x.fillStyle = "#1c2440"; x.font = "italic 42px 'IM Fell', Georgia, serif"; x.fillText("us, friday", 34, 44); x.fillStyle = "#141210"; x.beginPath(); x.roundRect(120, 112, 272, 74, 20); x.fill(); }, { roughness: 0.8 });
    put(g, rbox(0.1, 0.0105, 0.063, 0.0022, 6), shell, 0, 0.0055, 0); put(g, rbox(0.07, 0.0128, 0.013, 0.002, 5), shell, 0, 0.0064, 0.026); put(g, new THREE.PlaneGeometry(0.088, 0.042).rotateX(-Math.PI / 2), label, 0, 0.0109, -0.006).castShadow = false; for (const s of [-1, 1]) { put(g, new THREE.TorusGeometry(0.0052, 0.0011, 14, 50).rotateX(Math.PI / 2), gloss(0xd0cabb), s * 0.0205, 0.0113, -0.0045); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; put(g, rbox(0.0018, 0.001, 0.0012, 0.0003, 2), gloss(0xd0cabb), s * 0.0205 + Math.cos(a) * 0.0042, 0.0113, -0.0045 + Math.sin(a) * 0.0042, 0, -a, 0); } } return g; },
};
/** An alphabet block: its letter on five sides, burnt in and painted; pale wood, and corners that have been bitten. */
function block(l) {
  const g = new THREE.Group(), S = 0.055, edge = { A: "#7a231c", G: "#2f4a3c", N: "#34425e", E: "#8a5a1e", S: "#4f2b52" }[l];
  const face = drawn("block" + l, 256, 256, (x) => {
    x.fillStyle = "#b8946a"; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 240; i++) { x.strokeStyle = `rgba(${i % 2 ? "88,54,26" : "236,208,160"},${0.05 + Math.random() * 0.1})`; x.lineWidth = 1 + Math.random() * 2; const y = Math.random() * 256; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(90, y + 5, 160, y - 5, 256, y + 2); x.stroke(); }
    x.strokeStyle = edge; x.lineWidth = 10; x.strokeRect(19, 19, 218, 218); x.lineWidth = 3; x.strokeRect(33, 33, 190, 190);
    x.font = "bold 176px 'IM Fell', Georgia, serif"; x.textAlign = "center"; x.fillStyle = "rgba(24,12,6,.8)"; x.fillText(l, 130, 190); x.fillStyle = edge; x.fillText(l, 128, 187);
    for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(${i % 3 ? "184,148,106" : "40,24,12"},${Math.random() * 0.5})`; x.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 3); }
  }, { roughness: 0.7 });
  put(g, wrap(rbox(S, S, S, 0.0045, 6), 6), wood(0xb08a5e), 0, S / 2, 0);
  const side = () => new THREE.PlaneGeometry(S * 0.88, S * 0.88), h = S / 2 + 0.0002;
  put(g, side().rotateX(-Math.PI / 2), face, 0, S + 0.0002, 0).castShadow = false;
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; put(g, side().rotateY(a), face, Math.sin(a) * h, S / 2, Math.cos(a) * h).castShadow = false; }
  return g;
}
for (const l of D.HER) MADE["letter" + l] = () => block(l);
/** Her place card: folded once, so that it stands. */
MADE.card = () => {
  const g = new THREE.Group(), draw = (name) => (x) => {
    x.fillStyle = "#d9ccaa"; x.fillRect(0, 0, 512, 300);
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(110,80,40,${Math.random() * 0.08})`; x.beginPath(); x.ellipse(Math.random() * 512, Math.random() * 300, Math.random() * 60, Math.random() * 40, 0, 0, 7); x.fill(); }
    x.strokeStyle = "#6d1f1a"; x.lineWidth = 4; x.strokeRect(22, 22, 468, 256); x.lineWidth = 1.5; x.strokeRect(32, 32, 448, 236);
    if (name) { x.fillStyle = "#24140c"; x.textAlign = "center"; x.font = "italic 128px 'IM Fell', Georgia, serif"; x.fillText("Agnes", 256, 188); }
  };
  for (const [k, name] of [[0, true], [1, false]]) { const p = put(g, new THREE.PlaneGeometry(0.12, 0.07, 12, 8), drawn("placecard" + k, 512, 300, draw(name), { roughness: 0.95 }), 0, 0.0325, k ? -0.013 : 0.013); p.rotation.set(k ? 0.36 : -0.36, k ? Math.PI : 0, 0, "YXZ"); if (k) p.rotation.x = -0.36; }
  return g;
};
/** Tobias's jacket: the arms hang, as they do on a hook. */
function jacket(h = 0.78) {
  const g = good("jacket", { w: 1.28, mat: (m) => { m.color.setScalar(3.4); m.emissive.set(0x0b0a0a); } }), v = V(0, 0, 0);
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    if (!o.isMesh) return;
    const src = o.geometry, geo = new THREE.BufferGeometry(), p = src.attributes.position, out = new Float32Array(p.count * 3), side = 0.245;
    for (const k of ["normal", "uv"]) if (src.attributes[k]) geo.setAttribute(k, src.attributes[k]);
    geo.setIndex(src.index);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      const s = Math.sign(v.x), a = Math.abs(v.x), top = 0.53;
      if (a > side) { const k = Math.min(1, (a - side) / 0.1), ang = -0.92 * k * k * (3 - 2 * k), dx = a - side, dy = v.y - top; v.x = s * (side + dx * Math.cos(ang) - dy * Math.sin(ang) * 0.85); v.y = top + dx * Math.sin(ang) + dy * Math.cos(ang); }
      v.toArray(out, i * 3);
    }
    geo.setAttribute("position", new THREE.BufferAttribute(out, 3));
    geo.computeVertexNormals();
    o.geometry = geo;
    o.parent.updateMatrixWorld(true);
    o.matrixAutoUpdate = false;
    o.matrix.copy(o.parent.matrixWorld).invert();
  });
  const box = new THREE.Group();
  box.add(g);
  g.scale.setScalar(h / 0.78);
  return box;
}
/** A long coat, hanging from its loop. */
export function coat(color = 0x2c2620, h = 1.12) {
  const g = new THREE.Group(), cloth = plain(color, { roughness: 1, side: THREE.DoubleSide }), brass = metal("dull");
  const fold = (a, y) => 1 + (0.02 + 0.09 * (1 - y)) * Math.sin(a * 7 + 1.7 * Math.sin(a * 2)) * (1 - y * 0.6);
  put(g, bend(new THREE.CylinderGeometry(1, 1, 1, 140, 60, true).translate(0, 0.5, 0), (p) => {
    const a = Math.atan2(p.z, p.x), y = p.y, w = y > 0.86 ? 0.07 + 0.15 * Math.sqrt(Math.max(0, (1 - y) / 0.14)) : 0.2 - 0.03 * Math.sin((0.86 - y) * 3.4) + 0.05 * (0.86 - y), d = w * (y > 0.86 ? 0.5 : 0.42), f = fold(a, y);
    p.set(Math.cos(a) * w * f, y * h, Math.sin(a) * d * f);
  }), cloth);
  for (const s of [-1, 1]) put(g, bend(new THREE.CylinderGeometry(1, 1, 1, 60, 40, true).translate(0, 0.5, 0), (p) => { const y = p.y, r = 0.052 + 0.012 * (1 - y) + 0.004 * Math.sin(y * 34 + p.x * 3), a = Math.atan2(p.z, p.x); p.set(s * (0.2 + 0.035 * (1 - y)) + Math.cos(a) * r, h * (0.3 + 0.57 * y), Math.sin(a) * r * 1.1 + 0.02 * (1 - y)); }), cloth);
  for (const s of [-1, 1]) put(g, bend(new THREE.PlaneGeometry(0.1, 0.26, 10, 20), (p) => { p.z = 0.092 - Math.abs(p.y) * 0.12 + p.x * p.x; p.x = s * (0.055 + p.x * (0.5 - p.y * 1.4)); p.y += h * 0.84; }), cloth);
  for (let i = 0; i < 4; i++) put(g, Things.buttonShape(), brass, 0.012, h * (0.68 - i * 0.12), 0.092 + i * 0.006, Math.PI / 2).scale.setScalar(1.6);
  return g;
}
/** The find as it lies in the house. Statues stand as statues do. */
export function find(id, h = 0.34) {
  const x = D.LOOT[id];
  if (x.kind === "statue") return M.figure(x.role, { h, base: "disc" });
  if (MADE[id]) return MADE[id]();
  return small(x.id || id)();
}
/** A long nail, driven in or pulled. */
export const longNail = () => { const g = new THREE.Group(), n = nail(0.4); n.scale.setScalar(3.4); g.add(n); return g; };
/** What the finds and places ask for from assets/house. */
export const NEED = {
  attic: ["rocker", "mannequin", "wheelchair", "birdcage", "crib"],
  hall: ["doorout", "knocker", "jacket", "umbrella", "pliers", "jewel", "candelabra"], dining: ["chandelier", "dtable", "holders", "teaset", "candelabra2"], nursery: ["crib", "rigg", "rocker", "train"],
  cellar: ["diver", "barrel", "bucket", "stool"], garden: ["trunk", "quiver", "fern", "pot", "plant", "gate", "birdcage", "ladder", "wheelchair", "stool"], study: ["armchair", "stool", "teaset"], bedroom: ["candelabra"], workshop: ["workbench", "vice", "plane", "chisels", "mannequin", "stool"],
};
/** Models of the parlour's kind (assets/models) that only one room asks for. */
export const MODELS = { study: ["vintage_wooden_drawer_01", "book_encyclopedia_set_01"], bedroom: ["vintage_suitcase", "book_encyclopedia_set_01"], attic: ["vintage_suitcase"] };
export const MINIS = ["teddy", "woodpecker", "tongs"];
