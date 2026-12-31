// Losing: one short shot from your own chair. A thread of blood runs from the last of your pieces over the board and drips off
// its edge, your hands come up in front of your eyes, shaking, and it is dark. Under five seconds; a click ends it.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as U from "./ui.js";
import * as D from "./data.js";
import * as Blood from "./blood.js";
import * as Film from "./film.js";
import * as People from "./people.js";
import * as T from "./table.js";

const { THREE, G } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { span } = Film;
const EYE = V(0, 1.36, 0.98), LOOK = V(0.02, 0.8, 0.27), WHOSE = "tobias"; // a sweater and two hands: no more of you is ever seen

/** Fetches what the scene needs, long before it is needed. */
export const prepare = () => People.load([WHOSE]).catch(() => {});

/** Lies a split piece open on the board: two halves fallen apart. */
function halves(parent, name, head, at, turn) {
  const f = M.figure(name, { h: 0.135, finish: "oak", head });
  parent.add(f);
  f.position.copy(at);
  const { left, right } = M.split(f);
  for (const [w, s] of [[left, -1], [right, 1]]) {
    parent.add(w);
    w.position.copy(at).add(V(Math.cos(turn) * s * 0.032, 0.016, -Math.sin(turn) * s * 0.032));
    w.rotation.set(0, turn, -s * 1.46);
  }
}

const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4();
/** Your own arms: somebody without a head, sitting where the camera is. Both hands go where they are told, palms to your eyes. */
async function arms() {
  const p = await People.person(WHOSE, "sit"), B = p.bones, was = [], sides = [];
  p.root.traverse((o) => {
    if (!o.isMesh) return;
    if (/eye|glasses|hair|teeth|bottom|footwear/i.test(o.material.name)) { was.push([o, o.visible]); o.visible = false; }
  });
  const at = (b, out = V(0, 0, 0)) => b.getWorldPosition(out);
  // open hands: the fingers as the figure was made, not as somebody sitting holds them
  let skin = null; p.root.traverse((o) => { if (o.isSkinnedMesh) skin ??= o.skeleton; });
  const open = (b) => { const i = skin.bones.indexOf(b), j = skin.bones.indexOf(b.parent), s = V(0, 0, 0), t = V(0, 0, 0), q = new THREE.Quaternion(); m0.copy(skin.boneInverses[j]).multiply(m1.copy(skin.boneInverses[i]).invert()).decompose(t, q, s); return q; };
  for (const [name, s] of [["Left", -1], ["Right", 1]]) sides.push({ s, up: B[name + "Arm"], low: B[name + "ForeArm"], hand: B[name + "Hand"], index: B[name + "HandIndex1"], middle: B[name + "HandMiddle1"], pinky: B[name + "HandPinky1"], fingers: ["Thumb", "Index", "Middle", "Ring", "Pinky"].flatMap((f) => [1, 2, 3].map((i) => B[name + "Hand" + f + i])), to: V(0, 0, 0), lean: 0 });
  const turnTo = (bone, q) => { bone.parent.getWorldQuaternion(q0).invert(); bone.quaternion.copy(q0.multiply(q)); bone.updateWorldMatrix(false, true); };
  const point = (bone, child, dir) => { const now = at(child).sub(at(bone)).normalize(); q1.setFromUnitVectors(now, dir).multiply(bone.getWorldQuaternion(new THREE.Quaternion())); turnTo(bone, q1.clone()); };
  const frame = (f, n, m) => { const z = n.clone().addScaledVector(f, -n.dot(f)).normalize(); return m.makeBasis(f.clone().cross(z).normalize(), f, z); };
  p.root.rotation.y = Math.PI;
  W.scene.add(p.root);
  const pose = (dt, shiver) => {
    p.root.position.set(0, 0, 0);
    p.update(dt);
    for (const a of sides) { a.rest ??= a.fingers.map(open); a.fingers.forEach((b, i) => b.quaternion.copy(a.rest[i])); }
    B.Head.scale.setScalar(0.001);
    p.root.updateWorldMatrix(true, true);
    // the shoulders hang under the eye
    const mid = at(sides[0].up).add(at(sides[1].up)).multiplyScalar(0.5);
    p.root.position.copy(W.rig.pos).add(V(0, -0.235, 0.1)).sub(mid);
    p.root.updateWorldMatrix(true, true);
    const t = G.time;
    for (const a of sides) {
      const from = at(a.up), la = at(a.low).distanceTo(from), lb = at(a.hand).distanceTo(at(a.low));
      const shake = V(Math.sin(t * 47 + a.s) + Math.sin(t * 31 + a.s * 3), Math.sin(t * 53 + a.s * 2) + Math.sin(t * 23), Math.sin(t * 41 - a.s)).multiplyScalar(0.0019 * shiver);
      const dir = a.to.clone().add(shake).sub(from), far = Math.min(dir.length(), (la + lb) * 0.985);
      dir.normalize();
      const along = (la * la + far * far - lb * lb) / (2 * far), out = Math.sqrt(Math.max(0, la * la - along * along)), pole = V(a.s * 0.75, -0.75, 0.1);
      pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const elbow = from.clone().addScaledVector(dir, along).addScaledVector(pole, out), end = from.clone().addScaledVector(dir, far);
      point(a.up, a.low, elbow.clone().sub(from).normalize());
      point(a.low, a.hand, end.clone().sub(at(a.low)).normalize());
      // fingers up, a little towards each other; the palm to the eye
      const w = at(a.hand), f0 = at(a.middle).sub(w).normalize(), n0 = at(a.index).sub(w).cross(at(a.pinky).sub(w)).multiplyScalar(a.s).normalize();
      const f1 = V(-a.s * (0.16 + 0.1 * a.lean), 0.93, -0.3 + 0.35 * a.lean).add(shake.clone().multiplyScalar(9)).normalize(), n1 = W.rig.pos.clone().sub(w).normalize();
      frame(f0, n0, m0); frame(f1, n1, m1);
      q1.setFromRotationMatrix(m1.multiply(m0.invert())).multiply(a.hand.getWorldQuaternion(new THREE.Quaternion()));
      turnTo(a.hand, q1.clone());
      a.fingers.forEach((b, i) => { q0.setFromEuler(new THREE.Euler(0.035 * shiver * Math.sin(t * (37 + (i % 5) * 4) + i * 2.1 + a.s), 0, 0.03 * shiver * Math.sin(t * (43 - (i % 4) * 5) + i))); b.quaternion.multiply(q0); });
    }
  };
  return { sides, pose, gone() { for (const [o, v] of was) o.visible = v; B.Head.scale.setScalar(1); p.dispose(); } };
}

/** done: the run that just ended. */
export async function play(done) {
  if (G.auto || new URLSearchParams(location.search).has("capture") || done.over?.by?.includes("stall")) return;
  const gen = G.gen, TOP = T.TOP, Y = T.BOARD_Y, u = W.uniforms(), still = Film.still();
  U.tip(null);
  A.scene({ rain: 0, dull: true, music: null }, { up: 0.3 });
  A.clock.on = false;
  A.play("break1", { gain: 0.4, rate: 0.7 });
  await W.tween(0.28, (k) => (u.black.value = Math.max(u.black.value, k)));
  // without the hands it still works: nobody waits here for a slow line
  await Promise.race([prepare(), W.wait(2.5)]);
  if (gen !== G.gen) return;
  const me = await Promise.race([arms().catch(() => null), W.wait(1).then(() => null)]);
  if (gen !== G.gen) { me?.gone(); return; }
  const set = new THREE.Group(), was = T.T.root.visible;
  W.scene.add(set);
  T.T.root.visible = false;
  const board = M.board((D.ACTS[done.act] || D.ACTS[0]).key, T.SIDE);
  board.position.y = Y;
  set.add(board);

  // the last of your pieces, the one that fell last in the middle
  const lastDead = done.lastDead, dead = Object.keys(done.pieces || {}).filter((id) => done.pieces[id].status === "dead" && id !== lastDead);
  const ids = [...new Set([...(lastDead ? [lastDead] : []), ...dead.reverse(), ...(done.party || [])])].filter((id) => M.ready(id)).slice(0, 3);
  const spots = [V(0.015, Y, 0.1), V(-0.17, Y, -0.03), V(0.18, Y, -0.06)];
  ids.forEach((id, i) => halves(set, id, done.pieces?.[id]?.head || "own", spots[i], [0.3, 1.2, -0.7][i]));

  // one thread of it: out from under the last piece, over the board towards you, down the edge, and a little of it on the table
  const n = Blood.noise(71), H = T.SIDE / 2, maps = [];
  const sheet = (at, size, w, d, x, y, z, o) => { const map = Blood.field(at, size), m = Blood.sheet(set, map, w, d, o); maps.push(map); m.position.set(x, y, z); return m; };
  const EDGE = 0.052, way = new THREE.CatmullRomCurve3([V(0.012, 0, 0.105), V(0.034, 0, 0.15), V(0.014, 0, 0.205), V(0.04, 0, 0.26), V(0.03, 0, 0.32), V(0.056, 0, 0.375), V(EDGE - 0.004, 0, 0.42), V(EDGE, 0, H + 0.01)]), line = way.getSpacedPoints(160);
  const LONG = 0.4, MID = 0.28; // the piece of the board it runs over
  const over = sheet((x, y) => {
    const X = (x * LONG) / 2, Z = MID - (y * LONG) / 2, wx = X + 0.006 * (n(X * 60, Z * 60) - 0.5), wz = Z + 0.006 * (n(X * 60 + 9, Z * 60) - 0.5);
    let best = 9;
    for (let i = 0; i <= 160; i++) {
      const p = line[i], k = i / 160, d = Math.hypot(wx - p.x, wz - p.z), wide = 0.0052 + 0.0038 * n(k * 13, 3) - 0.0012 * k, q = d / wide;
      const f = k + 0.07 * q * q + Math.max(0, q - 1) * 1.5; // it comes as a round head and is a little wider behind it
      if (f < best) best = f;
    }
    // what lies under the piece
    const under = Math.hypot(wx - 0.012, (wz - 0.1) * 1.25) / 0.036 + 0.9 * (n(X * 45 + 4, Z * 45) - 0.5);
    return Blood.join(best, under * 0.45 - 0.22 + Math.max(0, under - 1) * 1.6, 0.05);
  }, 512, LONG, LONG, 0, Y + 0.0009, MID, { rim: 0.07, high: 0.0016, sink: 0.3 });
  const DOWN = Y - TOP, side = sheet((x, y) => { const v = (1 - y) / 2, w = 0.13 * (1 - 0.35 * v) + 0.05 * (n(v * 4, 8) - 0.5), q = Math.abs(x + 0.06 * (n(v * 3, 2) - 0.5)) / w; return v + 0.12 * q * q + Math.max(0, q - 1) * 2; }, 128, DOWN, DOWN, EDGE, (Y + TOP) / 2, H + 0.0022, { rim: 0.1, high: 0.0012, sink: 0.3 });
  side.rotation.x = 0;
  const puddle = sheet((x, y) => Math.hypot(x, y * 1.35) * 1.1 + 0.4 * (n(x * 3 + 7, y * 3) - 0.5) + 0.1 * (n(x * 9, y * 9) - 0.5), 256, 0.16, 0.16, EDGE + 0.004, TOP + 0.0014, H + 0.022, { rim: 0.09, high: 0.0016, sink: 0.25 });
  const flow = (m, v) => (m.userData.u.lvl.value = v), drips = [0, 1, 2].map(() => { const d = Blood.drop(set, V(0, 0, 0)); d.visible = false; d.scale.setScalar(0.85); return d; });

  const lantern = W.lights.lantern, colour = lantern.color.getHex();
  const light = (level, near) => { W.lights.level = level; W.lights.hemi.intensity = 0.1 + level * 0.25; W.lights.cold.intensity = 0.4; W.lights.lanternLevel = near; };
  const clean = () => {
    W.scene.remove(set);
    Blood.release(set);
    maps.forEach((m) => m.dispose());
    me?.gone();
    u.red.value = 0;
    lantern.color.set(colour);
    W.lights.lanternLevel = 0;
    W.lights.hemi.intensity = 0.35;
    W.lights.cold.intensity = 2.2;
    W.lights.level = 1;
    T.T.root.visible = was;
  };
  const watch = W.onFrame(() => { if (gen !== G.gen) { watch(); clean(); } });
  T.lampOn(true);
  Object.assign(W.rig, { manual: false, sway: false });
  W.rig.pos.copy(EYE); W.rig.look.copy(LOOK);
  me?.sides.forEach((a) => a.to.copy(EYE).add(V(a.s * 0.16, -0.52, -0.12)));
  me?.pose(0, 0);
  await Promise.race([W.ready(W.scene, W.camera), W.wait(1.2)]); // still dark
  if (gen !== G.gen) return;
  const sound = (name, o) => () => A.play(name, o);
  await Film.play([{
    id: "hands", dur: 4.7, shake: 1.2,
    cam: () => ({ pos: EYE, look: LOOK, to: EYE.clone().add(V(0, 0.015, 0.03)), lookTo: LOOK.clone().add(V(0, 0.2, 0)), fov: 46 }),
    enter() { lantern.color.set(0xffb890); lantern.position.set(0.22, 1.62, 0.98); },
    cues: [[0.1, sound("heart", { gain: 0.75, rate: 1.25, dur: 4.3 })], [0.25, sound("wet1", { gain: 0.35, rate: 0.7 })], [1.45, sound("wet2", { gain: 0.25, rate: 0.9 })], [1.3, sound("breath", { gain: 0.6, rate: 1.25, dur: 3 })], [2.08, sound("wet3", { gain: 0.2, rate: 0.95 })], [2.6, sound("ghostly", { gain: 0.16, rate: 0.55, dur: 2 })]],
    frame(t, dt) {
      flow(over, 0.08 + 1.1 * Math.min(1, t / 1.45) ** 0.85);
      flow(side, 1.3 * span(t, 1.15, 1.6));
      flow(puddle, 0.05 + 0.4 * (1 - (1 - Math.min(1, Math.max(0, t - 1.5) / 3)) ** 2));
      puddle.visible = t > 1.5;
      // and drops, that come off the edge
      drips.forEach((d, i) => { const k = (t - 1.35 - i * 0.62) / 0.085; d.visible = k > 0 && k < 1; d.position.set(EDGE + 0.004, Y - (Y - TOP) * k * k, H + 0.007 + 0.004 * k); });
      light(0.85 - 0.35 * span(t, 1.6, 3.8), 0.75 * span(t, 1, 2.2));
      if (me) {
        const up = span(t, 1.5, 2.7), near = span(t, 2.75, 3.95);
        for (const a of me.sides) {
          const late = a.s > 0 ? up : span(t, 1.62, 2.85);
          a.lean = near;
          a.to.copy(V(a.s * (0.16 - 0.055 * late - 0.033 * near), -0.52 + 0.33 * late + 0.08 * near, -0.12 - 0.2 * late + 0.13 * near)).applyQuaternion(W.camera.quaternion.clone().slerp(new THREE.Quaternion(), 1 - 0.75 * late)).add(W.rig.pos);
        }
        me.pose(dt, still ? 0 : 0.5 + 0.7 * up + 0.5 * near);
      }
      const beat = still || G.reducedFlicker ? 0 : Math.sin(t * 9) * 0.025 * span(t, 2.6, 3.2);
      u.red.value = Math.max(0, 0.26 * span(t, 2.5, 3.9) + beat);
      u.black.value = Math.max(1 - span(t, 0, 0.35), span(t, 3.9, 4.55));
    },
  }], { clicks: () => false, click: () => 1 });
  watch();
  if (gen !== G.gen) return;
  u.black.value = 1;
  clean();
}
