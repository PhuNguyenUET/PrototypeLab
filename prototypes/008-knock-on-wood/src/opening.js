// The opening, filmed: eighteen shots of an object, a hand or a face at a time. house.js sets the room up, runs this,
// then lays the board and leaves you in the dark.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as D from "./data.js";
import * as People from "./people.js";
import * as Film from "./film.js";
import * as U from "./ui.js";
import { lightning } from "./screens.js";
import * as T from "./table.js";
import { chest, nail, BOX } from "./box.js";
import { flame } from "./stage.js";
import { candle } from "./things.js";

const { THREE, mesh, plain, canvasTex } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { span } = Film;
let q = 11;
const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647);

/** The shadow of a hand, for laying over the lid. */
export function handShadow() {
  const tex = canvasTex(256, 256, (x) => {
    x.filter = "blur(4px)";
    x.strokeStyle = x.fillStyle = "#000";
    x.lineCap = "round";
    x.beginPath(); x.ellipse(128, 172, 46, 52, 0, 0, 7); x.fill();
    for (const [x0, y0, x1, y1, w] of [[96, 140, 66, 52, 22], [118, 126, 108, 24, 23], [142, 126, 152, 30, 23], [162, 142, 196, 62, 20], [94, 186, 40, 140, 26], [128, 200, 138, 256, 70]]) { x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); }
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.72, depthWrite: false }));
}
/** Water standing on one side of the lantern's glass. */
function drops(at) {
  const g = new THREE.Group(), water = new THREE.MeshPhysicalMaterial({ color: 0x8a9096, roughness: 0.02, metalness: 0.3, transparent: true, opacity: 0.42, clearcoat: 1 });
  for (let i = 0; i < 60; i++) {
    const a = 0.25 + rnd() * 1.1, y = 0.055 + rnd() * 0.09, r = 0.0005 + rnd() ** 3 * 0.0014;
    const d = mesh(new THREE.SphereGeometry(r, 8, 6), water, at.x + Math.sin(a) * 0.043, at.y + y, at.z + Math.cos(a) * 0.043, false);
    d.scale.y = 1 + rnd();
    g.add(d);
  }
  return g;
}
/** ctx: { P, outer, chairs(back), lampOn(on) }. Resolves when the film is over or skipped. */
export async function play(ctx) {
  const { P, outer, chairs } = ctx, gen = W.G.gen;
  await People.load();
  if (gen !== W.G.gen) return;
  q = 11;
  const set = new THREE.Group();
  W.scene.add(set);
  const die = T.T.die, TOP = T.TOP, half = die.size / 2;

  const cast = {};
  for (const name of ["tobias", "ines", "wren"]) {
    const p = cast[name] = await People.person(name, "sit", 2);
    set.add(p.root);
  }
  if (gen !== W.G.gen) return;
  const { ines, wren, tobias } = cast;
  const sit = (p, at, look) => {
    const s = W.FRIEND_SEATS[p.name];
    p.root.position.set(s.pos[0] - Math.sin(s.turn) * 0.02, 0, s.pos[2] - Math.cos(s.turn) * 0.02);
    p.root.rotation.y = s.turn;
    p.root.visible = true;
    Object.assign(p, { calm: 0.06, look, reach: null, gripTo: 0, hold: null, carries: null });
    p.pose("sit", at);
    p.snap();
  };
  const headOf = (p) => p.bones.Head.getWorldPosition(new THREE.Vector3()).add(V(0, 0.07, 0));
  /** A camera before a face: `round` radians off the way they face, `far` away. */
  const face = (p, far, round, up = 0) => {
    const h = headOf(p), a = p.root.rotation.y + round;
    return { pos: h.clone().add(V(Math.sin(a) * far, up, Math.cos(a) * far)), look: h.clone().add(V(0, -0.035, 0)) };
  };
  const middle = V(0, 0.82, 0.02);
  // Tobias takes the die: where it lies, how his hand comes over it and how he holds it up. taken: where it sits in his hand
  const LIES = V(-0.5, TOP + half, 0.2), TAKES = { fingers: V(0.8, -0.55, 0.2), palm: V(-0.5, -0.84, -0.1) }, SHOWS = { fingers: V(0.45, 0.85, 0.25), palm: V(0.75, -0.45, 0.45) };
  const FIRM = { at: [0.095, 0.045, 0], q: new THREE.Quaternion() };
  const OVER = (() => { const f = TAKES.fingers.clone().normalize(), n = TAKES.palm.clone().addScaledVector(f, -f.dot(TAKES.palm)).normalize(); return LIES.clone().addScaledVector(f, -FIRM.at[0]).addScaledVector(n, -FIRM.at[1]); })();
  let taken = null;
  const square = new THREE.Matrix4(), turnOf = new THREE.Quaternion();
  const carry = (wrist, f, n) => {
    const s = V(0, 0, 0).crossVectors(f, n);
    turnOf.setFromRotationMatrix(square.makeBasis(f, n, s));
    if (!taken) { const d = die.position.clone().sub(wrist); taken = d.length() < 0.2 ? { at: [d.dot(f), d.dot(n), d.dot(s)], q: turnOf.clone().invert().multiply(die.quaternion) } : FIRM; }
    die.position.copy(wrist).addScaledVector(f, taken.at[0]).addScaledVector(n, taken.at[1]).addScaledVector(s, taken.at[2]);
    die.quaternion.copy(turnOf).multiply(taken.q);
  };

  const box = new THREE.Group(), kist = chest();
  box.lid = kist.lid;
  box.add(kist);
  box.position.set(0, TOP, -0.02);
  // the nails that shut it, lying where they were dropped
  for (const [x, z, ry, k] of [[-0.215, 0.155, 0.5, 1], [-0.165, 0.185, 2.3, 0.6], [0.05, 0.2, -0.7, 1.15], [0.225, 0.09, 1.6, 0.8], [-0.235, 0.05, 3.6, 0.9]]) {
    const n = nail(k);
    n.position.set(x, 0.0052, z);
    n.rotation.set(0, ry, Math.PI / 2 + 0.06, "YXZ");
    box.add(n);
  }
  const slab = M.board("wood", 0.9);
  const shade = handShadow(), lamp = T.T.lamp[0];
  lamp.updateMatrixWorld(true);
  const lampBox = new THREE.Box3().setFromObject(lamp), foot = lampBox.getCenter(new THREE.Vector3()).setY(lampBox.min.y);
  const wet = drops(foot);
  const front = outer.front;
  const { handle } = front;
  // the candle that lights the lantern, and the glass that is lifted for it
  const fire = flame(0, 0, 0, 0.042, 0.5, true), taper = candle(0.0085, fire, { dish: false }), glassUp = [];
  taper.userData.set(0.34);
  lamp.traverse((o) => { if (o.isMesh && /glass/i.test(o.name)) glassUp.push([o, (o.userData.y0 ??= o.position.y)]); });
  const lift = (k) => { for (const [o, y] of glassUp) o.position.y = y + (0.03 * k) / lamp.scale.y / (o.parent === lamp ? 1 : o.parent.scale.y); };
  set.add(box, slab, shade, wet, taper);

  const sky = (k) => { P.window.state.flash = k; W.lights.cold.intensity = 3 + k * 20; };
  const thunder = (gain = 0.3) => () => lightning(sky, gain);
  const sound = (name, o) => () => A.play(name, o);
  const lantern = (pos, level, color) => { W.lights.lantern.position.copy(pos); W.lights.lanternLevel = level; if (color) W.lights.lantern.color.set(color); };
  const lanternColour = W.lights.lantern.color.getHex(), coldAt = W.lights.cold.position.clone();

  /** Everything as it is at the table before anything happened. */
  function reset() {
    W.uniforms().black.value = 0;
    W.lights.level = 1;
    T.lampOn(true);
    W.lights.hemi.intensity = 0.42;
    W.lights.cold.intensity = 3;
    W.lights.cold.position.copy(coldAt);
    lantern(V(0, 1, 0), 0, lanternColour);
    P.group.visible = true;
    P.window.state.flash = 0;
    P.window.state.rain = 1;
    P.tall.visible = true;
    P.door.set(0);
    front.set(0);
    handle.rotation.x = 0;
    lift(0);
    chairs(0);
    for (const o of [box, slab, shade, wet, taper, die]) o.visible = false;
    box.lid.rotation.x = 0;
    slab.position.set(0, T.BOARD_Y, 0);
    die.position.set(-0.55, TOP + half, 0.14);
    die.rotation.set(0, 0.5, 0);
    // nobody is in the room until the table is wide
    sit(tobias, 1.6, middle);
    sit(ines, 12.6, middle);
    sit(wren, 6.6, middle);
  }
  const nobody = () => { for (const p of [tobias, ines, wren]) p.root.visible = false; };
  const [l1, l2, l3, l5, l6, l8, l9, l11, l13, l15, l16] = D.OPENING;

  /** The box open, its lid stood back so that the inside faces you. */
  const opened = (k = 1) => { box.visible = true; box.lid.rotation.x = -1.93 * k; };
  const lidPoint = (x, up) => V(x, TOP + BOX.h + 0.003 + Math.sin(1.93) * up, -0.155 + Math.cos(1.93) * up);

  const shots = [
    // a candle comes in from the side, leans its flame under the lifted glass, and the wick takes it
    { id: "match", dur: 8, line: { ...l1, at: 4.6 }, shake: 0.5,
      enter() {
        nobody(); wet.visible = true; W.lights.level = 0; W.lights.hemi.intensity = 0.02; W.lights.cold.intensity = 0.25;
        taper.visible = true;
      },
      cam: () => ({ pos: foot.clone().add(V(0.05, 0.17, 0.46)), to: foot.clone().add(V(0.02, 0.15, 0.36)), look: foot.clone().add(V(0.045, 0.1, 0)), lookTo: foot.clone().add(V(0.005, 0.105, 0)), fov: 38 }),
      cues: [[1.7, sound("squeak2", { gain: 0.12, rate: 0.7 })], [3.5, sound("breath", { gain: 0.1, rate: 2, dur: 0.3 })], [5.3, sound("tick3", { gain: 0.16, rate: 0.7 })]],
      frame(t) {
        const near = span(t, 0.3, 1.9), dip = span(t, 2.1, 3.1) * (1 - span(t, 4.3, 5.2)), away = span(t, 5.0, 6.6), wick = span(t, 3.3, 5.0), flick = 0.9 + Math.sin(t * 13) * 0.05 + Math.sin(t * 7.3) * 0.05;
        lift(span(t, 1.5, 2.2) * (1 - span(t, 5.1, 5.5)));
        // where the candle burns, and how far it leans
        const tip = V(0.24 - 0.165 * near - 0.056 * dip + 0.2 * away, 0.142 - 0.055 * dip + 0.03 * away, 0.075 - 0.02 * near - 0.041 * dip + 0.04 * away).add(foot), lean = 0.3 + 0.72 * dip, dir = V(-Math.sin(lean), Math.cos(lean), -0.08 - 0.42 * dip).normalize();
        const low = tip.clone().addScaledVector(dir, -0.342);
        taper.position.copy(low);
        taper.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
        // the flame stands up, whatever the candle does
        fire.quaternion.copy(taper.quaternion).invert().multiply(W.camera.quaternion);
        lantern(tip.clone().add(V(0.03, 0.035, 0.05)), 0.3 * flick);
        W.lights.level = wick * 0.75 * flick;
      } },
    { id: "window", dur: 6.5, line: l2,
      enter() { nobody(); W.lights.level = 0.12; W.lights.hemi.intensity = 0.14; W.lights.cold.intensity = 3; },
      cam: () => ({ pos: V(1.2, 1.52, -0.12), to: V(1.26, 1.52, -0.2), look: V(2.53, 1.55, -0.35), fov: 46 }),
      cues: [[1.7, thunder(0.35)]] },
    // along the table past the nails, and up over the lid
    { id: "box", dur: 8, line: { ...l3, at: 1.2 }, shake: 0.5,
      enter() { nobody(); box.visible = true; W.lights.level = 0.95; W.lights.hemi.intensity = 0.5; },
      cam: () => ({ pos: V(-0.31, TOP + 0.13, 0.33), to: V(-0.05, TOP + 0.43, 0.3), look: V(-0.02, TOP + 0.055, 0.02), lookTo: V(0.0, TOP + 0.08, -0.02), fov: 40 }),
      frame(t) { const k = span(t, 0, 5); lantern(V(-0.34 + 0.12 * k, TOP + 0.24 + 0.1 * k, 0.16), 0.34); } },
    { id: "lid", dur: 5.6, line: { ...l5, at: 2.4 }, shake: 0.5,
      enter() { nobody(); opened(0); W.lights.hemi.intensity = 0.55; A.music("opening", { up: 6 }); },
      cam: () => ({ pos: V(-0.06, TOP + 0.34, 0.25), to: V(0.07, TOP + 0.31, 0.19), look: lidPoint(-0.05, 0.14), lookTo: lidPoint(0.06, 0.12), fov: 40 }),
      cues: [[0.2, sound("hinge", { gain: 0.3, rate: 0.7 })]],
      frame(t) { opened(span(t, 0.15, 2.2)); lantern(V(0, TOP + 0.3, 0.1), 0.25 * span(t, 1, 2.2)); } },
    { id: "empty", dur: 4, line: { ...l6, at: 1.3 }, shake: 0.5,
      enter() { nobody(); opened(); W.lights.hemi.intensity = 0.55; lantern(V(0.05, TOP + 0.28, 0.1), 0.25); },
      cam: () => ({ pos: lidPoint(0.02, 0.07).add(V(0, 0.07, 0.19)), to: lidPoint(0.02, 0.06).add(V(0, 0.065, 0.175)), look: lidPoint(0.02, 0.055), fov: 38 }),
      frame(t) {
        const k = span(t, 0.7, 2.8);
        shade.visible = t > 0.7;
        const up = -0.05 + 0.1 * k;
        shade.position.copy(lidPoint(0.11 - 0.085 * k, up)).add(V(0, 0.001, 0.003));
        shade.rotation.set(-(1.93 - Math.PI / 2), 0, 0.55 - 0.25 * k);
      } },
    { id: "table", dur: 4.6, shake: 0.6,
      enter() { slab.visible = true; },
      cam: () => ({ pos: V(0, 1.62, 1.5), to: V(0, 1.6, 1.44), look: V(0, 0.93, -0.25), fov: 50 }),
      cues: [[2.15, sound("woodhit1", { gain: 0.45, rate: 0.7 })]],
      frame(t) { const k = span(t, 0.2, 2.15); slab.position.set(0, T.BOARD_Y + (1 - k) * 0.09, (1 - k) * 0.42); } },
    { id: "ines", dur: 4.4, line: l8,
      enter() { slab.visible = true; Object.assign(ines, { calm: 0.25 }); },
      cam: () => { const c = face(ines, 0.66, -0.62); return { ...c, to: c.pos.clone().lerp(c.look, 0.05), fov: 34 }; },
      frame(t) { ines.look = t < 2.3 ? middle : headOf(tobias); } },
    { id: "tobias", dur: 3.4, line: l9,
      enter() { slab.visible = true; tobias.calm = 0.25; },
      cam: () => {
        const me = headOf(ines), him = headOf(tobias), back = me.clone().sub(him).setY(0).normalize(), side = V(-back.z, 0, back.x);
        const pos = me.clone().addScaledVector(back, 0.34).addScaledVector(side, 0.25).add(V(0, 0.09, 0));
        return { pos, to: pos.clone().lerp(him, 0.03), look: him.clone().lerp(me, 0.12).add(V(0, -0.07, 0)), fov: 30 };
      } },
    { id: "wren", dur: 4, shake: 0.7,
      enter() { slab.visible = true; },
      cam: () => { const c = face(wren, 0.62, 0.34, 0.02); return { ...c, to: c.pos.clone().lerp(c.look, 0.06), fov: 34 }; },
      cues: [[2.4, thunder(0.4)]],
      frame(t) { wren.look = t < 0.5 ? middle : t < 2.1 ? headOf(ines) : headOf(tobias); } },
    { id: "leaves", dur: 4.6, line: { ...l11, at: 0.9 }, shake: 0.5,
      enter() { slab.visible = true; },
      cam: () => ({ pos: V(0.2, 0.52, 1.0), look: V(1.05, 0.34, 0.0), fov: 46 }),
      cues: [[0.35, sound("creak", { gain: 0.5, rate: 0.7, pos: [1, 0.3, 0] })], [1.5, sound("step1", { gain: 0.4 })], [2.3, sound("step2", { gain: 0.4 })], [3.1, sound("step3", { gain: 0.35 })]],
      aim(t) {
        if (t < 1.45) return;
        // the cut: the two who stay, and her shape going between them and you
        W.rig.pos.set(-0.05, 1.32, 1.62);
        W.rig.look.set(-0.45, 1.05, -0.3);
        W.rig.fov = 46;
      },
      frame(t) {
        if (t < 1.45) lantern(V(0.55, 0.7, 0.55), 0.6);
        else lantern(V(0, 1, 0), 0);
        const back = span(t, 0.35, 1.0), chair = P.chairs.ines, s = W.FRIEND_SEATS.ines;
        chairs(0);
        chair.position.x -= Math.sin(s.turn) * 0.28 * back;
        chair.rotation.y = s.turn + 0.45 * back;
        if (t < 1.45) {
          ines.look = null;
          ines.root.position.x = s.pos[0] - 0.02 + 0.16 * back;
          if (t > 0.45 && ines.playing !== "stand") ines.play("stand", 0.6, 1.4);
          return;
        }
        const k = span(t, 1.6, 3.9);
        if (ines.playing !== "walk") { ines.pose("walk", 0); ines.pace = 0.95; }
        ines.look = null;
        ines.root.position.set(0.85 - 2.0 * k, 0, 1.0);
        ines.root.rotation.y = -Math.PI / 2;
        ines.root.visible = k < 0.999;
        const dark = span(t, 1.8, 2.4) * (1 - span(t, 3.0, 3.6));
        W.lights.level = 1 - 0.7 * dark;
        W.lights.hemi.intensity = 0.42 - 0.3 * dark;
        wren.look = t > 2.0 ? ines.root.position.clone().setY(1.4) : middle;
        tobias.look = t > 2.4 ? ines.root.position.clone().setY(1.4) : middle;
      } },
    { id: "hall", dur: 4.4, shake: 0.4,
      enter() {
        for (const p of [tobias, wren]) p.root.visible = false;
        P.door.set(1.6);
        W.lights.level = 0.1; W.lights.hemi.intensity = 0.1; W.lights.cold.intensity = 0.3;
        W.lights.cold.position.set(-4.7, 2.1, -0.42);
        ines.pose("stand", 0.1); ines.calm = ines.energy = 0.02; ines.look = null;
        ines.root.position.set(-3.55, 0, -0.42);
        ines.root.rotation.y = -Math.PI / 2 + 0.25;
        ines.root.visible = false;
      },
      cam: () => ({ pos: V(-0.75, 1.38, -0.16), to: V(-0.86, 1.38, -0.18), look: V(-3.4, 1.15, -0.42), fov: 40 }),
      cues: [[1.1, sound("thunder", { gain: 0.3, delay: 0.3 })], [2.9, sound("thunder", { gain: 0.22, delay: 0.4 })]],
      frame(t) {
        const one = t > 1.1 && t < 1.75, two = t > 2.9 && t < 3.35, flash = one || two ? (W.G.reducedFlicker ? 0.6 : Math.sin(t * 47) > -0.35 ? 1 : 0.35) : 0;
        ines.root.visible = t < 2.4;
        W.lights.cold.intensity = 0.3 + flash * 55;
        W.lights.hemi.intensity = 0.1 + flash * 0.9;
      } },
    { id: "listens", dur: 5.4, line: { ...l13, at: 2.6 }, shake: 0.7,
      enter() { slab.visible = true; ines.root.visible = false; chairs(0); },
      cam: () => { const c = face(wren, 0.6, -0.3, -0.02); return { ...c, to: c.pos.clone().lerp(c.look, 0.07), fov: 32 }; },
      cues: [[0.3, sound("step1", { gain: 0.3, low: 900, pos: [-3, 0, -0.4] })], [0.95, sound("step2", { gain: 0.24, low: 800, pos: [-4, 0, -0.4] })], [1.6, sound("step3", { gain: 0.18, low: 700, pos: [-5, 0, -0.4] })], [3.3, sound("lock", { gain: 0.3, low: 1200, pos: [-5, 1, -0.3] })], [3.9, sound("metal1", { gain: 0.35, low: 1200, pos: [-5, 1, -0.3] })], [4.4, sound("lock", { gain: 0.45, pos: [-5, 1, -0.3] })]],
      frame(t) { wren.look = t < 0.7 ? middle : V(-3.2, 1.25, -0.35); } },
    { id: "handle", dur: 3.8, shake: 0.5,
      enter() {
        for (const p of [tobias, ines, wren]) p.root.visible = false;
        W.lights.level = 0; W.lights.hemi.intensity = 0.12; W.lights.cold.intensity = 0;
      },
      cam: () => { handle.updateWorldMatrix(true, true); const at = handle.getWorldPosition(new THREE.Vector3()); return { pos: at.clone().add(V(0.42, 0.1, 0.2)), to: at.clone().add(V(0.33, 0.08, 0.15)), look: at.clone().add(V(0, -0.03, 0.01)), fov: 38 }; },
      cues: [[0.5, sound("lock", { gain: 0.4 })], [1.45, sound("metal2", { gain: 0.4 })], [2.3, sound("lock", { gain: 0.55 })]],
      frame(t) {
        const down = (a, len) => span(t, a, a + len * 0.45) * (1 - span(t, a + len * 0.55, a + len));
        handle.rotation.x = 1.15 * (down(0.4, 0.8) - down(1.35, 0.7) + down(2.2, 0.45) - down(2.7, 0.4) + down(3.15, 0.35));
        front.set(0.035 * (down(2.3, 0.3) + down(2.8, 0.25) + down(3.25, 0.25)));
        const at = handle.getWorldPosition(new THREE.Vector3());
        lantern(at.add(V(0.25, 0.16, 0.18)), 1.9, 0x9fb0cc);
      } },
    // his arm comes between it and the light
    { id: "hand", dur: 2.5, shake: 0.5,
      enter() { slab.visible = true; die.visible = true; die.position.copy(LIES); tobias.look = LIES.clone(); tobias.curl = [0.62, 0.95, 0.6, 0.75]; tobias.hold = TAKES; W.lights.hemi.intensity = 0.3; taken = null; },
      cam: () => ({ pos: V(-0.12, TOP + 0.17, 0.62), to: V(-0.14, TOP + 0.2, 0.6), look: V(-0.5, TOP + 0.075, 0.17), fov: 34 }),
      cues: [[1.05, sound("dice1", { gain: 0.3, rate: 0.9, dur: 0.16 })], [1.2, sound("wooden_02", { gain: 0.12, rate: 1.5 })]],
      frame(t) {
        // down over it, the fingers close, and up it goes
        const down = span(t, 0.05, 0.95), up = span(t, 1.35, 2.5);
        tobias.haste = 40;
        tobias.grip = tobias.gripTo = 0.12 + 0.88 * span(t, 0.8, 1.2);
        tobias.reach = OVER.clone().add(V(-0.05 * (1 - down) - 0.05 * up, 0.17 * (1 - down) + 0.2 * up, 0.03 * (1 - down)));
        tobias.carries = t < 1.2 ? null : carry;
      } },
    // and shakes it, beside his face
    { id: "fist", dur: 3.4, line: { ...l15, at: 0.35 }, shake: 0.7,
      enter() { slab.visible = true; die.visible = true; tobias.look = V(0, TOP + 0.02, 0.05); tobias.curl = [0.62, 0.95, 0.6, 0.75]; tobias.gripTo = tobias.grip = 1; tobias.hold = SHOWS; taken ??= FIRM; tobias.carries = carry; ines.root.visible = false; W.lights.hemi.intensity = 0.34; },
      cam: () => { const h = headOf(tobias); return { pos: h.clone().add(V(0.78, -0.06, 0.36)), to: h.clone().add(V(0.7, -0.06, 0.32)), look: h.clone().add(V(0.03, -0.09, 0.07)), fov: 36 }; },
      cues: [0.5, 0.72, 0.95, 1.16, 1.4, 1.62, 1.86, 2.1].map((t, i) => [t, sound("dice" + (1 + (i % 4)), { gain: 0.24, rate: 1.4 + 0.05 * i, dur: 0.16 })]),
      frame(t) {
        const h = headOf(tobias), s = span(t, 0.35, 0.8) * (1 - span(t, 2.2, 2.7)), w = Math.sin(t * 27);
        tobias.haste = 30;
        tobias.reach = V(h.x + 0.2, h.y - 0.21 + 0.016 * w * s, h.z + 0.2 + 0.012 * Math.cos(t * 23) * s);
      } },
    { id: "dont", dur: 3.8, line: { ...l16, at: 0.3 }, shake: 0.8,
      enter() { slab.visible = true; ines.root.visible = false; tobias.root.visible = false; W.lights.hemi.intensity = 0.6; wren.calm = 0.25; wren.root.rotation.y -= 0.8; },
      cam: () => {
        const h = headOf(wren), chair = V(0, 1.28, -1.45), dir = h.clone().sub(chair).setY(0).normalize();
        const pos = h.clone().addScaledVector(dir, 0.56).add(V(0, 0.03, 0)), look = h.clone().lerp(chair, 0.16).add(V(0, -0.04, 0));
        return { pos, to: pos.clone().lerp(h, 0.09), look, fov: 36 };
      },
      frame(t) { wren.look = t < 1 ? V(-0.95, 0.95, 0.0) : V(-1.05, 0.9, -0.15); lantern(V(0.15, 1.75, -1.15), 0.2); } },
    { id: "throw", dur: 6, shake: 0.6,
      enter() { slab.visible = true; die.visible = true; for (const p of [tobias, ines, wren]) p.root.visible = false; A.music(null, { out: 0.3 }); },
      cam: () => ({ pos: V(0.1, T.BOARD_Y + 0.085, 0.47), to: V(0.07, T.BOARD_Y + 0.062, 0.42), look: V(0, T.BOARD_Y + 0.04, 0.05), fov: 36 }),
      cues: [[0.55, sound("wooden_01", { gain: 0.6 })], [1.15, sound("wooden_02", { gain: 0.45 })], [1.6, sound("wooden_03", { gain: 0.3 })], [1.95, sound("dice2", { gain: 0.3, rate: 0.7 })], [3.2, sound("dice3", { gain: 0.18, rate: 0.55 })]],
      frame(t) {
        const k = Math.min(1, t / 2.1), bounce = Math.abs(Math.cos(k * Math.PI * 2.5)) * (1 - k) ** 1.4;
        die.position.set(-0.24 + 0.27 * (1 - (1 - k) ** 2), T.BOARD_Y + half * 1.45 + 0.16 * bounce, -0.26 + 0.44 * (1 - (1 - k) ** 2));
        // and then it goes on turning on one corner, showing nothing
        const spin = t < 2.1 ? t * 9 : 18.9 + (t - 2.1) * 6.5;
        die.rotation.set(0.72 + (1 - k) * spin, spin, 0.62);
        const sink = span(t, 2.4, 5.4);
        W.lights.level = 1 - sink;
        W.lights.hemi.intensity = 0.42 * (1 - sink);
        W.lights.cold.intensity = 3 * (1 - sink);
        W.uniforms().black.value = span(t, 5.2, 5.9);
      } },
    { id: "black", dur: 16, shake: 0,
      enter() { W.uniforms().black.value = 1; },
      cam: () => ({ pos: V(0, 1.4, 1.2), look: V(0, 0.9, 0), fov: 50 }),
      cues: [0, 1, 2].map((i) => [0.5 + i * 1.6, sound(i % 2 ? "noise_02" : "noise_01", { gain: 0.3 + i * 0.18, rate: 0.55, low: 800 + i * 350, pos: [-5.5 + i * 2, 0.1, -0.3], dur: 1.4 })]),
      frame(t) {
        W.uniforms().black.value = 1;
        const at = [5.2, 6.8, 8.4, 11.4], i = at.findLastIndex((s) => t >= s), cap = document.querySelector(".film__cap");
        if (cap && i >= 0 && cap.textContent !== D.AFTER[i]) { cap.className = "film__cap"; const said = U.el("span"); cap.textContent = ""; cap.append(said); U.type(said, D.AFTER[i]); }
      } },
  ];

  A.scene({ rain: 0.34, music: null });
  const clean = () => {
    W.scene.remove(set);
    handle.rotation.x = 0;
    fire.userData.stop();
    lift(0);
    front.set(0);
    for (const p of [tobias, ines, wren]) p.dispose();
    die.visible = true;
    lantern(V(0, 1, 0), 0, lanternColour);
    W.lights.cold.position.copy(coldAt);
    W.lights.level = 1;
    P.window.state.flash = 0;
    chairs(0);
    P.door.set(0);
  };
  // leaving the game in the middle of it
  const watch = W.onFrame(() => { if (gen !== W.G.gen) { watch(); clean(); } });
  await Film.play(shots, { reset });
  watch();
  W.uniforms().black.value = 1;
  A.scene({ rain: 0.12, dull: true, music: null });
  clean();
}
