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

const { THREE, G, mesh, plain, canvasTex } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { span } = Film;
const SHORT = [0, 3, 5, 6];

/** The one who sits in the tall chair: a long dark coat, a hood, and most of a face above the light. */
function theOneAtTheEnd() {
  const g = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: 0x17110e, roughness: 0.96, side: THREE.DoubleSide });
  const skin = new THREE.MeshStandardMaterial({ color: 0x8d8478, roughness: 0.62, vertexColors: true, emissive: 0x040302 });
  const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  // folds in the cloth
  const coat = lathe([[0.34, 0.45], [0.3, 0.8], [0.25, 1.15], [0.31, 1.45], [0.34, 1.62], [0.27, 1.74], [0.09, 1.82], [0.06, 1.9]], 48);
  const p = coat.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(x, z), k = 1 + 0.09 * Math.sin(a * 11 + y * 3) * (y < 1.5 ? 1 : 0.3);
    p.setXYZ(i, x * k * 1.15, y, z * k * 0.7);
  }
  coat.computeVertexNormals();
  g.add(mesh(coat, cloth));
  const head = new THREE.Group();
  // a long face worn smooth: two hollows, the ridge of a nose, sunk cheeks, and nothing where a mouth would be
  const geo = new THREE.SphereGeometry(0.105, 72, 56), q = geo.attributes.position, col = new Float32Array(q.count * 3), v = new THREE.Vector3();
  const bump = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
  for (let i = 0; i < q.count; i++) {
    v.fromBufferAttribute(q, i);
    const x = v.x / 0.105, y = v.y / 0.105, front = Math.max(0, v.z / 0.105);
    const socket = (bump(x, y, -0.34, 0.12, 0.2, 0.13) + bump(x, y, 0.34, 0.12, 0.2, 0.13)) * front;
    const nose = bump(x, y, 0, -0.14, 0.09, 0.3) * front, brow = bump(x, y, 0, 0.34, 0.6, 0.09) * front, cheek = (bump(x, y, -0.45, -0.38, 0.22, 0.2) + bump(x, y, 0.45, -0.38, 0.22, 0.2)) * front;
    const chin = 1 - 0.28 * Math.max(0, -y) ** 2;
    q.setXYZ(i, v.x * 0.78 * chin, v.y * 1.42, v.z * 0.8 + 0.022 * nose + 0.012 * brow - 0.034 * socket - 0.012 * cheek);
    const k = 1 - 0.92 * Math.min(1, socket * 1.2) - 0.25 * cheek - 0.12 * bump(x, y, 0, -0.52, 0.3, 0.04) * front;
    col.set([k, k, k], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  head.add(mesh(geo, skin));
  const hood = mesh(new THREE.SphereGeometry(0.155, 40, 24, Math.PI * 0.74, Math.PI * 1.52), cloth, 0, 0.022, -0.02);
  hood.scale.set(0.92, 1.24, 1.5);
  const drape = mesh(lathe([[0.2, -0.24], [0.15, -0.14], [0.11, -0.08]]), cloth, 0, 0, -0.05);
  head.add(hood, drape);
  head.position.set(0, 2.02, 0.05);
  g.add(head);
  return Object.assign(g, { head });
}
/** A hand out of a long sleeve. The sleeve runs from the wrist back to `from`, so no hand ever hangs in the air. */
function arm() {
  const g = new THREE.Group(), cloth = new THREE.MeshStandardMaterial({ color: 0x1b1411, roughness: 0.95 });
  const hand = M.prop("hand", { h: 0.16, finish: "paint", tint: 0x9c928a });
  const sleeve = mesh(new THREE.CylinderGeometry(0.034, 0.075, 1, 14, 1, true), cloth);
  cloth.side = THREE.DoubleSide;
  const cuff = mesh(new THREE.TorusGeometry(0.036, 0.008, 8, 20), cloth);
  g.add(hand, sleeve, cuff);
  const box = new THREE.Box3().setFromObject(hand), top = V((box.min.x + box.max.x) / 2, box.max.y, box.min.z + 0.035);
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
function knife() {
  const g = new THREE.Group(), steel = plain(0xaab0b4, { metalness: 0.9, roughness: 0.25 });
  const shape = new THREE.Shape([[0, -0.009], [0.075, -0.009], [0.108, 0.006], [0.07, 0.009], [0, 0.009]].map(([x, y]) => new THREE.Vector2(x, y)));
  const blade = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.002, bevelEnabled: false }).rotateX(Math.PI / 2), steel);
  g.add(blade, mesh(new THREE.BoxGeometry(0.062, 0.014, 0.022), plain(0x2e1a0c, { roughness: 0.6 }), -0.032, 0, 0));
  return g;
}
const pale = () => new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (x) => {
  x.fillStyle = "#d8bc8c"; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(130,88,42,${0.15 + (i % 3) * 0.1})`; x.beginPath(); x.moveTo(i * 3.4, 0); x.bezierCurveTo(i * 3.4 + 5, 40, i * 3.4 - 5, 90, i * 3.4 + 2, 128); x.stroke(); }
}), roughness: 0.7 });
/** A curl of wood off the knife. */
function shaving(mat) {
  const m = mesh(new THREE.TorusGeometry(0.011, 0.0035, 5, 14, 4.4), mat);
  m.scale.z = 2.2;
  return m;
}
/** The block at its four states: square, the corners off, a head on shoulders, you. */
function stages(mat) {
  const block = mesh(new THREE.BoxGeometry(0.06, 0.13, 0.05), mat, 0, 0.065, 0);
  const eight = mesh(new THREE.CylinderGeometry(0.029, 0.033, 0.13, 8), mat, 0, 0.065, 0);
  const rough = mesh(new THREE.LatheGeometry([[0.001, 0], [0.033, 0], [0.03, 0.02], [0.019, 0.055], [0.024, 0.078], [0.01, 0.09], [0.018, 0.102], [0.017, 0.118], [0.001, 0.13]].map(([r, y]) => new THREE.Vector2(r, y)), 9), mat);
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
  U.tip(null);
  A.scene({});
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
  // the lid: a board with its nail points, carried in front of the eye
  const lid = new THREE.Group();
  const under = mesh(new THREE.BoxGeometry(0.5, 0.3, 0.008), new THREE.MeshStandardMaterial({ map: wood.map, color: 0x6a4a2c, roughness: 0.85, emissive: 0x0a0502 }), 0, 0, 0, false);
  lid.add(under);
  for (let i = 0; i < 6; i++) { const nail = mesh(new THREE.ConeGeometry(0.004, 0.02, 6), plain(0x55504a, { metalness: 0.8, roughness: 0.4 }), -0.2 + i * 0.08, i % 2 ? 0.13 : -0.13, 0.012, false); nail.rotation.x = Math.PI / 2; lid.add(nail); }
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
        glow(V(0.35, 1.45, -0.55), 0.3 * up, 0xd8a070);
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
        if (t >= 5) { lamp(0.35); glow(V(0.28, 1.6, -0.75), 0.22, 0xd8a070); headAt(2.0 - 0.07 * span(t, 5.4, 8), -1.36, 0.22 * span(t, 5.4, 8)); }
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
  await Film.play(list, { reset, next: follow, click: (i) => {
    if (n !== 2 || cut) return null;
    cut = true;
    for (const j of SHORT) list[j] = brief(j);
    return follow(i);
  } });
  watch();
  u.black.value = 1;
  clean();
}
