// Losing: somebody makes a piece of you. Seven shots, nothing jumps, and every step can be seen coming. In full the
// first two times; after that (or on a click, the second time) only the last one, two cuts, the board and the lid.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as U from "./ui.js";
import * as D from "./data.js";
import * as Blood from "./blood.js";
import * as Film from "./film.js";
import * as T from "./table.js";

import { baked } from "./box.js";
import { curlShape } from "./things.js";
import { rbox, turn, sweep, wrap, bend, put, metal, wood as oldWood } from "./make.js";
const { THREE, G, mesh, plain, canvasTex } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { span } = Film;
const SHORT = [0, 3, 5, 6];

/** What sits at the other end: the same that waits on the back of the board. Only its head and shoulders are ever in the light. */
function theOneAtTheEnd() {
  const g = new THREE.Group(), head = new THREE.Group(), it = M.prop("host", { h: TALL, finish: "paint", tint: 0xa89a8c });
  // hung by its face, so that it bends towards you
  const p = it.userData.parts.body.geometry.attributes.position, face = V(0, 0, -9);
  let x = 0, n = 0;
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - 0.915) < 0.02) { x += p.getX(i); n++; face.z = Math.max(face.z, p.getZ(i)); }
  it.position.set((-x / n) * TALL, -0.915 * TALL, -face.z * TALL + 0.09);
  it.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  head.add(it);
  head.position.set(0, 2.02, 0.05);
  g.add(head);
  return Object.assign(g, { head });
}
const TALL = 1.95;
/** A hand out of a long sleeve. The sleeve runs from the wrist back to `from`, so no hand ever hangs in the air. */
function arm() {
  const g = new THREE.Group(), cloth = new THREE.MeshStandardMaterial({ color: 0x1b1411, roughness: 0.95 });
  const hand = M.prop("hand", { h: 0.16, finish: "paint", tint: 0x9c928a });
  const sleeve = mesh(new THREE.CylinderGeometry(0.034, 0.075, 1, 64, 24, true), cloth);
  cloth.side = THREE.DoubleSide;
  const cuff = mesh(new THREE.TorusGeometry(0.036, 0.008, 24, 64), cloth);
  g.add(hand, sleeve, cuff);
  const box = new THREE.Box3().setFromObject(hand), top = V((box.min.x + box.max.x) / 2, box.max.y, box.min.z + 0.035);
  { // creases round the sleeve
    const p = sleeve.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.05 * Math.sin(y * 46 + a * 2) * (y + 0.5) + 0.03 * Math.sin(a * 5 + y * 17); p.setXYZ(i, x * k, y, z * k); }
    sleeve.geometry.computeVertexNormals();
  }
  /** Puts the hand with its fingers at `at`, the arm coming from `from`. */
  g.set = (at, from) => {
    hand.position.copy(at);
    const wrist = at.clone().add(top).add(V(0, -0.018, 0)), d = from.clone().sub(wrist), len = d.length();
    sleeve.position.copy(wrist).addScaledVector(d, 0.5);
    sleeve.scale.y = len;
    sleeve.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    cuff.position.copy(wrist);
    cuff.quaternion.setFromUnitVectors(V(0, 0, 1), d);
  };
  return g;
}
/** A carving knife: a blade ground from the back to the edge, a brass collar, a handle shaped by a palm. */
function knife() {
  const g = new THREE.Group(), steel = metal("silver");
  const long = 0.104, pos = [], idx = [], N = 60, half = [[0, 1], [0.42, 1], [0.5, 0.96], [0.97, 0.05], [1, 0]]; // across: from the back to the edge, how thick
  for (let i = 0; i <= N; i++) {
    const t = i / N, top = 0.0092 - 0.0125 * Math.max(0, t - 0.55) ** 1.7 * 2.2, low = -0.0088 + 0.0135 * Math.max(0, (t - 0.62) / 0.38) ** 2.1, thick = 0.0013 * (1 - 0.75 * t ** 3);
    for (const s of [1, -1]) for (const [k, w] of half) pos.push(t * long, s * thick * w * (1 - t ** 14), top + (low - top) * k);
    if (i) for (let j = 0; j < 9; j++) if (j !== 4) { const m = (i - 1) * 10 + j; idx.push(m, m + 10, m + 1, m + 1, m + 10, m + 11); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const blade = put(g, wrap(geo, 7), steel.clone());
  blade.material.side = THREE.DoubleSide;
  put(g, turn([[0.006, 0], [0.0076, 0.0006], [0.0078, 0.003], [0.0074, 0.0072], [0.0066, 0.0082]], { round: true, seg: 40 }), metal("brass"), 0.0012, 0, 0, 0, 0, Math.PI / 2).scale.z = 1.25;
  const grip = put(g, wrap(sweep([[-0.006, 0, 0], [-0.03, 0.0004, 0.0012], [-0.056, 0, 0.0002], [-0.078, 0, 0.0036]], (t, a) => (0.0072 + 0.0022 * Math.sin(t * Math.PI) - 0.001 * Math.sin(t * Math.PI * 3)) * (t > 0.92 ? Math.sqrt(1 - ((t - 0.92) / 0.082) ** 2) : 1) * (1 + 0.12 * Math.cos(a * 2)), { seg: 90, sides: 40 }), 14), oldWood(0x54301c));
  grip.scale.z = 1.15;
  for (const x of [-0.024, -0.052]) put(g, turn([[0, 0.0001], [0.0022, 0], [0.0021, -0.0008], [0, -0.0009]], { seg: 24 }), metal("brass"), x, 0.0108, 0.001);
  return g;
}
/** Limewood: pale, fine-grained, a little silky where the knife has been. Its marks are in the shape. */
const pale = () => new THREE.MeshPhysicalMaterial({ map: canvasTex(512, 512, (x) => {
  x.fillStyle = "#c9a874"; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) { x.strokeStyle = i % 4 ? `rgba(120,78,36,${0.08 + (i % 5) * 0.04})` : "rgba(244,224,180,.25)"; x.lineWidth = 0.6 + (i % 3) * 0.7; const y = i * 2; x.beginPath(); x.moveTo(y, 0); x.bezierCurveTo(y + 12, 170, y - 12, 340, y + 5, 512); x.stroke(); }
  for (let i = 0; i < 1400; i++) { x.fillStyle = "rgba(96,58,24,.22)"; x.fillRect(Math.random() * 512, Math.random() * 512, 1, 3 + Math.random() * 9); }
}), roughness: 0.62, sheen: 0.3, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xf0d8a8) });
function shaving(mat) {
  const m = mat.clone();
  m.side = THREE.DoubleSide;
  return mesh(curlShape(), m);
}
/** The block at its four states: sawn square, the corners off, a head on shoulders, you. */
function stages(mat) {
  /** A length of wood whose outline is radius(height, angle), with the flat facets a knife leaves. */
  const carve = (radius, cuts, deep) => {
    const M_ = 96, N = 110, pos = [], uv = [], idx = [], H = 0.13;
    const facet = (a, y) => { if (!cuts) return 1; let d = 9; for (let i = 0; i < cuts; i++) { const ca = i * 2.399, cy = ((i * 0.618) % 1) * H, da = Math.atan2(Math.sin(a - ca), Math.cos(a - ca)); d = Math.min(d, (da / 0.42) ** 2 + ((y - cy) / 0.013) ** 2); } return 1 - deep * Math.max(0, 1 - d); };
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M_; j++) { const y = (i / N) * H, a = (j / M_) * Math.PI * 2, r = radius(i / N, a) * facet(a, y); pos.push(Math.cos(a) * r, y, Math.sin(a) * r); uv.push((j / M_) * 0.9, y * 5); if (i < N && j < M_) { const k = i * (M_ + 1) + j; idx.push(k, k + M_ + 1, k + 1, k + 1, k + M_ + 1, k + M_ + 2); } }
    const c = pos.length / 3, row = N * (M_ + 1);
    pos.push(0, H, 0); uv.push(0.5, 0.5);
    for (let j = 0; j <= M_; j++) { pos.push(pos[(row + j) * 3], H, pos[(row + j) * 3 + 2]); uv.push(0.5 + pos[(row + j) * 3] * 9, 0.5 + pos[(row + j) * 3 + 2] * 9); if (j) idx.push(c, c + j + 1, c + j); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return mesh(geo, mat);
  };
  const prism = (n, r, turn_ = 0, soft = 0.12) => (a) => { const s = (Math.PI * 2) / n, q = ((((a + turn_) % s) + s) % s) - s / 2, flat = r / Math.cos(q); return Math.min(flat, r * (1 / Math.cos(s / 2)) * (1 - soft * 0.35)); };
  const block = mesh(rbox(0.06, 0.13, 0.05, 0.0016), mat, 0, 0.065, 0), oct = prism(8, 0.03);
  const eight = carve((t, a) => oct(a) * (1.05 - 0.07 * t), 46, 0.045);
  const line = new THREE.SplineCurve([[0, 0.033], [0.15, 0.031], [0.42, 0.02], [0.6, 0.0245], [0.68, 0.013], [0.78, 0.0185], [0.9, 0.0172], [0.97, 0.0105], [1, 0.004]].map(([t, r]) => new THREE.Vector2(t, r))).getPoints(200);
  const at = (t) => { let i = 0; while (i < line.length - 2 && line[i + 1].x < t) i++; const p = line[i], q = line[i + 1]; return p.y + (q.y - p.y) * Math.max(0, Math.min(1, (t - p.x) / Math.max(1e-6, q.x - p.x))); };
  const rough = carve((t, a) => Math.max(0.001, at(t)) * (1 + 0.1 * Math.cos(a * 2) * (t < 0.66 ? 1 : 0)), 90, 0.1);
  const coat = M.figure("you", { h: 0.14, finish: "oak", tint: 0xfff0d8, base: null });
  const g = new THREE.Group();
  g.add(block, eight, rough, coat);
  g.show = (n) => [block, eight, rough, coat].forEach((o, i) => { o.visible = i === Math.min(3, n); });
  g.show(0);
  return g;
}
/** Lies a split piece open on the board: two halves fallen apart, wet between. */
function halves(parent, name, head, at, turn, pooled = true) {
  const f = M.figure(name, { h: 0.135, finish: "oak", head });
  parent.add(f);
  f.position.copy(at);
  const { left, right } = M.split(f);
  for (const [w, s] of [[left, -1], [right, 1]]) {
    parent.add(w);
    w.position.copy(at).add(V(Math.cos(turn) * s * 0.032, 0.016, -Math.sin(turn) * s * 0.032));
    w.rotation.set(0, turn, -s * 1.46);
  }
  if (pooled) Blood.pool(parent, at.x, at.y, at.z, 0.028, { dur: 0 });
}

/** n: which loss this is (from 1). done: the run that just ended. */
export async function play(done, n) {
  if (G.auto || new URLSearchParams(location.search).has("capture") || done.over?.by?.includes("stall")) return;
  const gen = G.gen, TOP = T.TOP, Y = T.BOARD_Y;
  if (!M.ready("host")) await M.load(["host"]);
  if (gen !== G.gen) return;
  U.tip(null);
  A.scene({ rain: 0.1, dull: true, music: "loss" }, { up: 5 });
  A.clock.on = false;
  const set = new THREE.Group();
  W.scene.add(set);
  const hidden = [T.T.root];
  const was = hidden.map((o) => o.visible);
  hidden.forEach((o) => (o.visible = false));
  const act = D.ACTS[done.act] || D.ACTS[0];
  const board = M.board(act.key, 0.9);
  board.position.y = Y;
  set.add(board);

  // the pieces of the party, the last of them in the middle
  const lastDead = done.lastDead, dead = Object.keys(done.pieces || {}).filter((id) => done.pieces[id].status === "dead" && id !== lastDead);
  const ids = [...new Set([...dead, ...(done.party || []), ...(lastDead ? [lastDead] : [])])].filter((id) => M.ready(id)).slice(-3);
  const last = ids[ids.length - 1] || "guard", headOf = (id) => done.pieces?.[id]?.head || "own";
  const fallen = new THREE.Group(), felled = new THREE.Group();
  halves(fallen, last, headOf(last), V(0.0, Y, 0.06), 0.3);
  ids.slice(0, -1).forEach((id, i) => halves(felled, id, headOf(id), V(i % 2 ? 0.12 : -0.13, Y, i < 2 ? 0.02 : 0.16), 1.2 - i * 0.9, i < 2));
  set.add(fallen, felled);

  // its blood finds the groove of the board and comes along it towards you
  const groove = new THREE.CatmullRomCurve3([V(0.01, 0, 0.08), V(0.035, 0, 0.14), V(0.012, 0, 0.21), V(0.04, 0, 0.29), V(0.03, 0, 0.37), V(0.045, 0, 0.45)]);
  const runGeo = new THREE.TubeGeometry(groove, 90, 0.0046, 10);
  { // thick where it starts, a bead where it has got to
    const q = runGeo.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= 90; i++) { groove.getPointAt(i / 90, c); const k = 1.25 - 0.5 * (i / 90) + 0.3 * Math.sin(i * 0.37) * Math.sin(i * 0.11); for (let j = 0; j <= 10; j++) { v.fromBufferAttribute(q, i * 11 + j).sub(c).multiplyScalar(k).add(c); q.setXYZ(i * 11 + j, v.x, v.y, v.z); } }
  }
  const wet = new THREE.MeshPhysicalMaterial({ color: 0x2c0303, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04 });
  const run = mesh(runGeo, wet, 0, Y + 0.0012, 0, false);
  run.scale.y = 0.22;
  const tip = mesh(new THREE.SphereGeometry(0.0062, 16, 10), wet, 0, Y + 0.0012, 0, false);
  tip.scale.y = 0.3;
  set.add(run, tip);

  const one = theOneAtTheEnd();
  const hands = [arm(), arm()], blade = knife(), wood = pale(), carved = stages(wood);
  carved.position.set(0, Y, -0.12);
  const curls = [0, 1, 2, 3].map((i) => shaving(wood));
  const grains = new Float32Array(240 * 3);
  const puffGeo = new THREE.BufferGeometry();
  puffGeo.setAttribute("position", new THREE.BufferAttribute(grains, 3));
  const puff = new THREE.Points(puffGeo, new THREE.PointsMaterial({ color: 0xc9b48c, size: 0.0028, transparent: true, depthWrite: false, map: canvasTex(32, 32, (x) => { const g = x.createRadialGradient(16, 16, 1, 16, 16, 15); g.addColorStop(0, "#fff"); g.addColorStop(1, "#fff0"); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }) }));
  puff.frustumCulled = false;
  // the lid from inside, carried in front of the eye: every name, and the points of the nails
  const lid = new THREE.Group(), names = baked("box_names").clone();
  names.emissive.set(0x8a5f34);
  names.emissiveMap = names.map;
  put(lid, rbox(0.52, 0.32, 0.012, 0.003), oldWood(0x6b4630), 0, 0, -0.0065);
  put(lid, new THREE.PlaneGeometry(0.5, 0.375 * 0.8), names, 0, 0, 0.0002);
  for (let i = 0; i < 6; i++) put(lid, new THREE.ConeGeometry(0.0034, 0.02, 24), metal("iron"), -0.2 + i * 0.08, i % 2 ? 0.138 : -0.138, 0.01, Math.PI / 2);
  lid.traverse((o) => { o.castShadow = false; });
  set.add(one, ...hands, blade, carved, ...curls, puff, lid);

  const u = W.uniforms(), lantern = W.lights.lantern, lanternColour = lantern.color.getHex();
  const sound = (name, o) => () => A.play(name, o);
  const lamp = (level) => { W.lights.level = level; W.lights.hemi.intensity = 0.1 + level * 0.25; };
  const glow = (at, level, colour = 0xffb46a) => { lantern.position.copy(at); W.lights.lanternLevel = level; lantern.color.set(colour); };
  const calm = () => Film.still();
  const headAt = (y, z, bow = 0) => { one.head.position.set(0, y, z + 1.45); one.head.rotation.x = bow; };
  /** The sleeves reach from the far side of the table. */
  const reach = (a, b) => { hands[0].set(a, V(-0.3, 1.25, -1.15)); hands[1].set(b, V(0.3, 1.25, -1.15)); };
  const seat = V(0.02, TOP + 0.02, -0.34);

  function reset() {
    u.black.value = 0;
    u.wood.value = 0;
    lamp(0.8);
    W.lights.cold.intensity = 0.5;
    glow(V(0, 1, 0), 0, lanternColour);
    T.lampOn(true);
    one.visible = false;
    one.position.set(0, 0, -1.45);
    headAt(2.02, -1.4);
    for (const o of [...hands, blade, carved, ...curls, puff, lid, felled]) o.visible = false;
    fallen.visible = run.visible = tip.visible = true;
    carved.show(0);
    carved.position.set(0, Y, -0.12);
    carved.rotation.set(0, 0, 0);
    runGeo.setDrawRange(0, runGeo.index.count);
    tip.position.set(0.045, Y + 0.0012, 0.45);
  }

  /** One cut: the knife passes, a curl falls, the block is more a figure and the edges of your view more wood. */
  const cutting = (times, full) => ({
    dur: times[times.length - 1] + 1.3, shake: 0.6,
    enter() { fallen.visible = run.visible = tip.visible = false; one.visible = true; carved.visible = blade.visible = true; hands.forEach((h) => (h.visible = true)); lamp(0.5); glow(V(0.18, 1.02, 0.08), 0.35); },
    cam: () => ({ pos: V(0.17, Y + 0.3, 0.19), to: V(0.14, Y + 0.28, 0.17), look: V(0, Y + 0.06, -0.12), fov: 36 }),
    cues: times.flatMap((at, i) => [[at - 0.12, sound("crack" + (1 + i), { gain: 0.22, rate: 1.7, dur: 0.25 })], [at, sound("wooden_02", { gain: 0.18, rate: 1.8 })]])
      .concat([0.2, 1.9].filter((t) => t < times[0]).map((t) => [t, sound("breath", { gain: 0.3 })]), [0.1, 1.1, 2.1].filter((t) => t < times[1]).map((t) => [t, sound("heart", { gain: 0.35, dur: 0.9 })])).sort((a, b) => a[0] - b[0]),
    frame(t) {
      const made = times.filter((at) => t >= at).length, next = times[made] ?? 99, k = span(t, next - 0.45, next + 0.02);
      carved.show(full ? made : made * 2 - (made > 1 ? 1 : 0));
      const stroke = V(0.07 - 0.1 * k, Y + 0.14 - 0.09 * k, -0.085);
      blade.position.copy(stroke);
      blade.rotation.set(0, Math.PI - 0.25, -0.6);
      hands[1].set(stroke.clone().add(V(0.09, -0.07, -0.085)), V(0.4, 1.2, -1.0));
      hands[0].set(V(-0.1, Y - 0.005, -0.21), V(-0.45, 1.15, -1.0));
      curls.forEach((c, i) => {
        const at = times[i];
        c.visible = i < made;
        if (!c.visible) return;
        const f = Math.min(1, (t - at) / 0.55), side = i % 2 ? 1 : -1;
        c.position.set(side * (0.03 + 0.05 * f) + i * 0.006, Y + 0.006 + 0.1 * (1 - f * f), -0.1 + 0.05 * f + i * 0.012);
        c.rotation.set(f * 5 + i, i * 1.3, f * 3);
      });
      // the picture goes stiff
      const stiff = G.thinView ? 0.4 : 1;
      u.wood.value = (made / times.length) * (full ? 0.8 : 0.65) * stiff + 0.06 * stiff;
      this.shake = 0.9 * (1 - made / times.length);
      this.stiff = made;
    },
  });

  /** You, a hand high, on the first square. Looking up. */
  const eyeAt = V(-0.02, Y + 0.075, 0.33);
  const lookUp = () => V((calm() ? 0 : W.rig.mouse.x * 0.09), Y + 0.23 - (calm() ? 0 : W.rig.mouse.y * 0.04), -0.16);
  let creak = 0, lastLook = 0;
  const below = (t, dt) => {
    W.rig.look.copy(lookUp());
    creak -= dt;
    if (Math.abs(W.rig.mouse.x - lastLook) > 0.12 && creak <= 0) { creak = 0.7; lastLook = W.rig.mouse.x; A.play("creak", { gain: 0.16, rate: 0.6 + Math.random() * 0.2, dur: 0.6 }); }
  };
  const looming = (k) => {
    one.visible = true;
    // the face comes down over the lamp
    one.position.set(0, -0.25 * k, -1.45 + 0.72 * k);
    one.head.position.set(0, 2.02 - 0.62 * k, 0.05 + 0.27 * k);
    one.head.rotation.x = 0.6 * k;
    one.head.scale.setScalar(1 + 0.5 * k);
  };

  const shots = [
    { id: "last", dur: 6.5, shake: 0.5,
      enter() { lamp(1); glow(V(0.05, Y + 0.3, 0.1), 0.12); },
      cam: () => ({ pos: V(0.12, Y + 0.5, 0.66), to: V(0.1, Y + 0.14, 0.34), look: V(0, Y + 0.01, 0.07), lookTo: V(0.02, Y + 0.0, 0.14), fov: 40, fovTo: 36 }),
      cues: [[1.6, sound("wet1", { gain: 0.5, rate: 0.7 })], [2.9, sound("wet1", { gain: 0.3, rate: 1.3 })], [4.1, sound("wet1", { gain: 0.4, rate: 1.1 })], [5.3, sound("wet1", { gain: 0.3, rate: 1.4 })]],
      frame(t) {
        const k = span(t, 1.2, 6);
        runGeo.setDrawRange(0, Math.floor((runGeo.index.count * k) / 60) * 60);
        tip.visible = k > 0.02;
        tip.position.copy(groove.getPointAt(Math.min(1, Math.floor(k * 90) / 90))).setY(Y + 0.0012);
      } },
    { id: "chair", dur: 5.5, shake: 0.6,
      enter() { one.visible = false; },
      cam: () => ({ pos: V(0, 1.2, 1.12), to: V(0, 1.22, 1.06), look: V(0, 1.22, -0.9), lookTo: V(0, 1.42, -1.2), fov: 50 }),
      cues: [[0.5, sound("switch", { gain: 0.12, rate: 0.5 })], [2.7, sound("creak", { gain: 0.6, rate: 0.55, pos: [0, 1, -1.4] })]],
      frame(t) {
        const down = span(t, 0.4, 1.8), up = span(t, 2.6, 4.6);
        lamp(0.85 - 0.82 * down + 0.45 * up);
        one.visible = t > 2.1;
        W.lights.cold.intensity = 0.5 * (1 - down);
        // just enough to tell a face from the dark
        glow(V(0.42, 1.8, -0.5), 0.6 * up, 0xd8a070);
      } },
    { id: "wood", dur: 9, shake: 0.6,
      enter() { one.visible = true; hands.forEach((h) => (h.visible = true)); fallen.visible = run.visible = tip.visible = false; lamp(0.6); glow(V(0.4, 1.35, -0.4), 0.3, 0xd8a070); },
      cam: () => ({ pos: V(0.08, 1.2, 0.56), to: V(0.06, 1.19, 0.5), look: V(0, 0.9, -0.2), fov: 44 }),
      cues: [[1.9, sound("woodhit1", { gain: 0.4, rate: 0.8 })], [3.6, sound("metal1", { gain: 0.12, rate: 1.8 })], [4.4, sound("breath", { gain: 0.35 })], [6.6, sound("breath", { gain: 0.4 })]],
      aim(t) {
        if (t < 5) return;
        // then it looks at you, as at something to be measured
        W.rig.pos.set(0.03, 1.02, 0.16);
        W.rig.look.set(0, 1.83 - 0.02 * (t - 5), -1.2);
        W.rig.fov = 34;
      },
      frame(t) {
        const put = span(t, 0.4, 1.9), away = span(t, 2.2, 3.2), lay = span(t, 2.6, 3.6), back = span(t, 3.9, 4.8);
        const at = V(0, Y + 0.14 * (1 - put), -0.3 + 0.18 * put);
        carved.visible = true;
        carved.position.copy(at);
        blade.visible = t > 2.4;
        blade.position.set(0.13, Y + 0.006 + 0.1 * (1 - lay), -0.2 + 0.12 * lay);
        blade.rotation.set(0, Math.PI - 0.5, 0);
        hands[0].set(at.clone().add(V(-0.055, 0, 0)).lerp(seat.clone().add(V(-0.22, 0, 0)), away), V(-0.45, 1.15, -1.0));
        hands[1].set(seat.clone().add(V(0.22, 0.1, 0)).lerp(blade.position.clone().add(V(0.05, 0, -0.01)), lay).lerp(seat.clone().add(V(0.24, 0, 0)), back), V(0.45, 1.15, -1.0));
        if (t >= 5) { lamp(0.35); glow(V(0.34, 1.86, -0.62), 0.62, 0xd8a070); headAt(2.0 - 0.07 * span(t, 5.4, 8), -1.36, 0.22 * span(t, 5.4, 8)); }
      } },
    cutting([1.4, 2.8, 4.2, 5.6], true),
    { id: "likeness", dur: 6, shake: 0.4,
      enter() { fallen.visible = run.visible = tip.visible = false; one.visible = true; carved.visible = true; carved.show(3); hands[0].visible = true; lamp(0.55); u.wood.value = G.thinView ? 0.35 : 0.8; },
      cam: () => ({ pos: V(0.06, Y + 0.24, 0.24), to: V(0.04, Y + 0.21, 0.17), look: V(-0.012, Y + 0.13, -0.12), fov: 30 }),
      cues: [[0.4, sound("creak", { gain: 0.2, rate: 1.4 })], [3.5, sound("breath", { gain: 0.5, rate: 1.15 })]],
      frame(t) {
        const up = span(t, 0, 0.8), turn = span(t, 0.9, 2.8);
        carved.position.set(0, Y + 0.02 + 0.045 * up, -0.12);
        carved.rotation.y = Math.PI * (1 - turn);
        hands[0].set(carved.position.clone().add(V(-0.052, -0.035, -0.085)), V(-0.45, 1.1, -0.95)); // from behind, out of the way
        glow(V(0.14, Y + 0.24, 0.06), 0.3);
        // it blows the dust off
        const b = (t - 3.7) / 1.6;
        puff.visible = b > 0 && b < 1;
        if (puff.visible) {
          for (let i = 0; i < 240; i++) {
            const a = (i * 2.399) % 6.283, r = ((i * 37) % 100) / 100, go = 1 - (1 - b) ** 3;
            grains.set([carved.position.x + Math.cos(a) * r * 0.09 * go + ((i % 7) - 3) * 0.004, carved.position.y + 0.02 + ((i * 53) % 100) / 1000 + Math.sin(a) * r * 0.04 * go - 0.04 * b * b, carved.position.z + 0.02 + go * (0.03 + r * 0.09)], i * 3);
          }
          puffGeo.attributes.position.needsUpdate = true;
          puff.material.opacity = 1 - b;
        }
      } },
    { id: "below", dur: 6.5, shake: 0.25,
      enter() { felled.visible = true; run.visible = tip.visible = false; lamp(0.65); u.wood.value = G.thinView ? 0.3 : 0.62; glow(V(0.1, 1.25, -0.1), 0.25); },
      cam: () => ({ pos: eyeAt, look: lookUp(), fov: 64 }),
      cues: [[0.3, sound("creak", { gain: 0.35, rate: 0.5 })], [3.4, sound("creak", { gain: 0.45, rate: 0.42 })]],
      aim(t) { below(t, 1 / 60); },
      frame(t) { looming(span(t, 0.6, 5.6)); } },
    { id: "lid", dur: 7, shake: 0.15,
      enter() { felled.visible = true; run.visible = tip.visible = false; lid.visible = true; lamp(0.65); u.wood.value = G.thinView ? 0.3 : 0.62; glow(V(0.1, 1.25, -0.1), 0.25); looming(1); },
      cam: () => ({ pos: eyeAt, look: lookUp(), fov: 64 }),
      cues: [[0.3, sound("hinge", { gain: 0.35, rate: 0.45 })], [3.7, sound("hammer1", { gain: 0.45, rate: 0.8 })], [4.7, sound("hammer2", { gain: 0.45, rate: 0.75 })], [5.7, sound("hammer3", { gain: 0.45, rate: 0.7 })]],
      aim(t) {
        W.rig.look.copy(lookUp());
        const c = W.camera;
        // a strip, a line, gone: the lid's edge comes down from the top of what you can see
        const k = span(t, 0.3, 2.3) * 0.8 + span(t, 2.5, 3.3) * 0.2;
        const dist = 0.09, half = Math.tan((c.fov * Math.PI) / 360) * dist, dir = lookUp().sub(eyeAt).normalize();
        const up = V(0, 1, 0).addScaledVector(dir, -dir.y).normalize();
        lid.position.copy(eyeAt).addScaledVector(dir, dist).addScaledVector(up, half * 1.12 - k * half * 2.3 + 0.15);
        lid.lookAt(eyeAt);
        u.black.value = span(t, 3.25, 3.5);
      },
    },
  ];

  const clean = () => {
    W.scene.remove(set);
    Blood.release(set);
    runGeo.dispose(); wet.dispose(); puffGeo.dispose(); puff.material.dispose(); wood.map.dispose(); wood.dispose();
    u.wood.value = 0;
    glow(V(0, 1, 0), 0, lanternColour);
    W.lights.hemi.intensity = 0.35;
    W.lights.cold.intensity = 2.2;
    W.lights.level = 1;
    hidden.forEach((o, i) => (o.visible = was[i]));
  };
  const watch = W.onFrame(() => { if (gen !== G.gen) { watch(); clean(); } });
  // the first time it runs as it is; the second a click cuts it short; after that it is short to begin with
  // short: the same four shots run quicker, two cuts for four, about nine seconds in all
  const brief = (i) => (i === 3 ? cutting([0.5, 1.3], false) : { ...shots[i], rate: shots[i].dur / { 0: 2.3, 5: 2, 6: 2.6 }[i] });
  const short = n >= 3, list = short ? SHORT.map(brief) : [...shots];
  let cut = short;
  const follow = (i) => {
    if (short || !cut) return i + 1;
    const j = SHORT.find((s) => s > i);
    return j ?? list.length;
  };
  const clicks = () => n === 2 && !cut;
  await Film.play(list, { reset, next: follow, clicks, click: (i) => {
    if (!clicks()) return null;
    cut = true;
    for (const j of SHORT) list[j] = brief(j);
    return follow(i);
  } });
  watch();
  u.black.value = 1;
  clean();
}
