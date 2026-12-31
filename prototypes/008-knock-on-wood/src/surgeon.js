// What happens when you give a part of yourself on the tray (the event "tray"; the set itself is in sets.js). You never leave your chair:
// the view stays as it is. Of the body (tooth, eye, finger): the tool gets up from the tray and comes to you by itself, shaking, and
// shaking more the nearer it is; it stops, it comes on; then everything is red, and at the crunch black. Nothing is ever seen to be cut.
// What is not of the body (shadow, day, voice, name) is quiet: it only stops being yours. Six to ten seconds each.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as T from "./table.js";
import * as St from "./stage.js";
import * as D from "./data.js";
import { cloth } from "./sets.js";

const { THREE, G, tween, wait } = W, { V, light } = St;
export const BODY = new Set(D.EVENTS.tray.take.body);
const flat = (k) => k, soft = () => (G.reducedFlicker ? 0.4 : 1);

/** Your head for as long as it lasts: where it is, how it is pushed about (across, up, back) and turned, and the way back to everything. */
function head() {
  const S = St.S, rig = W.rig, cam = W.camera, u = W.uniforms(), gen = G.gen, near = cam.near, sway = rig.sway;
  const v = { pos: rig.pos.clone(), look: rig.look.clone(), fov: rig.fov, roll: 0, push: V(0, 0, 0), turn: V(0, 0, 0), breath: 0, red: 0, black: 0 };
  let off = null;
  const end = () => {
    if (!off) return;
    off(); off = null;
    cam.near = near; cam.updateProjectionMatrix();
    rig.sway = sway; rig.roll = 0; rig.whole = false; rig.fresh = 0; u.red.value = u.blood.value = 0;
  };
  // what comes this near would be cut away by the lens
  cam.near = 0.012; cam.updateProjectionMatrix();
  rig.sway = false; rig.whole = true; // whatever it is, you still have it
  off = W.onFrame(() => {
    if (gen !== G.gen || St.S !== S) return end();
    const q = cam.quaternion, t = G.time, b = v.breath * soft();
    rig.pos.copy(v.push).applyQuaternion(q).add(v.pos); rig.pos.y += Math.sin(t * 5.6) * 0.0022 * b;
    rig.look.copy(v.turn).applyQuaternion(q).add(v.look); rig.look.x += Math.sin(t * 31) * 0.0008 * b; rig.look.y += Math.sin(t * 27 + 1) * 0.0008 * b;
    rig.fov = v.fov; rig.roll = v.roll;
    u.red.value = v.red * 0.7; u.blood.value = v.red * 1.5; u.black.value = v.black;
  });
  return Object.assign(v, { end });
}
/** A place in your view (across, up, away from you), as a place on the table. */
const seen = (x, y, z) => V(x, y, -z).applyQuaternion(W.camera.quaternion).add(W.camera.position).sub(V(0, T.TOP, 0));
const m4 = new THREE.Matrix4(), O = V(0, 0, 0);
/** Holds a tool by its middle so that its end is at `tip` and points along `dir` (both in your view); twist: how it is turned in the hand. */
function hold(g, tip, dir, twist = 0, long = 0.045) {
  const d = dir.clone().normalize(), q = new THREE.Quaternion().setFromRotationMatrix(m4.lookAt(O, d, Math.abs(d.y) > 0.9 ? V(0, 0, 1) : V(0, 1, 0)));
  g.quaternion.copy(W.camera.quaternion).multiply(q).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), twist));
  const at = tip.clone().addScaledVector(d, -long);
  g.position.copy(seen(at.x, at.y, -at.z));
}

/** The way of a tool to you: how: { at(k): where its end is in your view, k 0..1; way: where it points; turn: how it lies in the hand; lit: where the light goes }. */
async function comes(v, g, { at, way, turn = 0, lit = [0.12, 0.5, 0.96] }) {
  const S = St.S, p0 = g.position.clone(), q0 = g.quaternion.clone(), now = { k: 0, up: 0, shake: 0, twist: turn }, s = soft();
  // the shaking of something held by a hand that isn't sure: no two of its swings alike, and it grows with every step nearer
  const off = W.onFrame(() => {
    const t = G.time, a = now.shake * s, w = V(Math.sin(t * 41) + 0.7 * Math.sin(t * 67 + 1) + 0.5 * Math.sin(t * 23 + 2), Math.sin(t * 47 + 3) + 0.7 * Math.sin(t * 73) + 0.5 * Math.sin(t * 19), 0.4 * Math.sin(t * 37 + 1)).multiplyScalar(0.0011 * a);
    hold(g, at(now.k).add(w), way.clone().add(V(w.y * 9, w.x * 9, 0)), now.twist + 0.05 * a * Math.sin(t * 53));
    if (now.up < 1) { g.position.lerpVectors(p0, g.position.clone(), now.up); g.quaternion.copy(q0.clone().slerp(g.quaternion, now.up)); }
  });
  S.offs.push(off);
  const step = (k, dur, shake) => { const k0 = now.k, s0 = now.shake; return tween(dur, (x) => { now.k = k0 + (k - k0) * x; now.shake = s0 + (shake - s0) * x; }); };
  g.traverse((o) => { o.castShadow = false; }); // so near a lamp it would only lie in its own
  // it gets up, and the light goes with it
  A.play("metal2", { gain: 0.24, rate: 0.62 });
  A.play("heart", { gain: 0.6, rate: 1.05, dur: 5.2 });
  light({ lamp: 0.1, glow: 0.8, color: 0xf0f4ff, at: lit }, 1.6);
  tween(0.9, (x) => { now.up = x; });
  await step(0.3, 1.1, 0.5);
  await step(0.27, 0.35, 0.9); // it hangs there
  A.play("breath", { gain: 0.42, rate: 1.2, dur: 0.9 });
  tween(0.5, (x) => { v.breath = 0.6 * x; });
  await step(0.62, 0.55, 1);
  await step(0.6, 0.45, 1.7);
  A.play("breath", { gain: 0.5, rate: 1.45, dur: 0.7 });
  tween(0.7, (x) => { v.breath = 0.6 + 0.6 * x; v.push.z = 0.012 * x; }); // you lean back. There is a chair behind you
  await step(0.88, 0.5, 1.6);
  await step(0.84, 0.3, 3); // it can hardly be held
  A.play("tick2", { gain: 0.3, rate: 0.55 });
  await step(0.86, 0.32, 0.25); // and then it is quite still
  return { now, step, off };
}
/** It has you: red, and a pull that everything goes with. Then the crunch, and black. */
async function takes(v, { now, step, off }, { pull, wet = true }) {
  const s = soft();
  step(1, 0.09, 0.6);
  A.play("crack1", { gain: 0.5, rate: 0.72 });
  A.play("squeak2", { gain: 0.34, rate: 0.6, low: 2600, dur: 0.75 });
  await tween(0.07, (k) => (v.red = 0.7 * s * k), flat);
  const t0 = now.twist, jerk = (k, x) => { v.push.set(pull.push[0] * k, pull.push[1] * k, 0.012 + pull.push[2] * k); v.roll = pull.roll * k * s; now.twist = t0 + pull.twist * x; now.shake = 0.6 + 2.2 * k; };
  await tween(0.2, (k) => { jerk(0.6 * k, 0.5 * k); v.red = (0.7 + 0.1 * k) * s; });
  await tween(0.12, (k) => { jerk(0.6 - 0.3 * k, 0.5 - 0.15 * k); v.red = (0.8 - 0.25 * k) * s; }); // it holds
  A.play("crack3", { gain: 0.45, rate: 0.7 });
  await tween(0.3, (k) => { jerk(0.3 + 0.7 * k, 0.35 + 0.65 * k); v.red = (0.55 + 0.45 * k) * s; }, (k) => k * k);
  A.play("break1", { gain: 0.6, rate: 1.25 });
  A.play("crack2", { gain: 0.65, rate: 0.62 });
  if (wet) A.play("wet2", { gain: 0.3, rate: 0.8, delay: 0.05 });
  v.black = 1;
  off();
  A.numb(1.1);
}
/** The room again, as it was. What was yours falls into the tray. */
async function after(v, set, id, g) {
  const S = St.S;
  await wait(0.8);
  g.visible = false;
  v.push.set(0, 0, 0);
  W.rig.whole = false;
  if (id === "eye") { W.rig.fresh = 2.7; tween(3.4, (k) => (W.rig.fresh = 2.7 - 1.7 * k)); } // half of the room doesn't come back, and then a little of it does
  light({ lamp: 0.42, glow: 1, color: S.set.color, at: S.set.at }, 0);
  const it = set.taken(id); // small and clean, on the steel
  it.position.set(-0.02, 0.1, 0.078); it.rotation.y = 0.3; S.g.add(it);
  A.play("breath", { gain: 0.5, rate: 0.95, dur: 2.6, delay: 0.35 });
  tween(1.5, (k) => { v.black = 1 - k; v.red = 0.32 * soft() * (1 - k); v.roll = 0.05 * soft() * (1 - k); v.breath = 1 - k; });
  await wait(0.55);
  await tween(0.17, (k) => { it.position.y = 0.1 - (0.1 - 0.0095) * k; }, (k) => k * k);
  A.play("metal1", { gain: 0.3, rate: 1.5 });
  tween(0.2, (k) => { it.position.y = 0.0095 + 0.012 * Math.sin(k * Math.PI); it.rotation.y = 0.3 + 0.35 * k; }, flat).then(() => A.play("metal1", { gain: 0.12, rate: 1.9 }));
  await St.drip(V(0.012, 0.24, 0.152), 3, 0.3, 0.004);
}
const bodily = {
  // past the lower edge of what you see, the jaws first; the handles stay before your eyes
  tooth: { at: (k) => V(0.03 - 0.028 * k, -0.052 + 0.02 * k, -0.34 + 0.275 * k), way: V(0.04, -0.5, 1), lit: [0.16, 0.82, 0.62], pull: { push: [0.006, -0.014, -0.02], roll: 0.09, twist: 0.7 } },
  // upright, the bowl towards you, until there is nothing else on that side
  eye: { at: (k) => V(0.012 - 0.026 * k, 0.012 + 0.004 * k, -0.36 + 0.312 * k), way: V(0.1, 1, 0.16), lit: [0.06, 0.75, 0.92], pull: { push: [0.006, 0.004, -0.012], roll: -0.08, twist: 0.9 } },
  // down to where your hand lies, on the left, just out of sight
  finger: { at: (k) => V(-0.01 - 0.05 * k, -0.02 - 0.052 * k * k, -0.34 + 0.215 * k), way: V(-0.42, -0.62, 0.75), turn: 0.6, pull: { push: [-0.014, -0.012, -0.008], roll: 0.07, twist: 0.5 } },
};

/** A picture on paper that can be drawn again: draw(x, k). */
function paper(w, d, pw, ph, draw) {
  const map = W.canvasTex(pw, ph, (x) => draw(x, 1)), m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map, roughness: 0.9 })), g = new THREE.Group();
  m.rotation.x = -Math.PI / 2; m.position.y = 0.0015; m.castShadow = true; g.add(m);
  g.userData.draw = (k) => { draw(map.image.getContext("2d"), k); map.needsUpdate = true; };
  return g;
}
const outline = (x, cx, top, s) => { x.beginPath(); x.arc(cx, top + 13 * s, 13 * s, 0, 7); x.fill(); x.fillRect(cx - 5 * s, top + 20 * s, 10 * s, 12 * s); x.beginPath(); x.moveTo(cx - 25 * s, top + 100 * s); x.quadraticCurveTo(cx - 26 * s, top + 28 * s, cx, top + 27 * s); x.quadraticCurveTo(cx + 26 * s, top + 28 * s, cx + 25 * s, top + 100 * s); x.fill(); };
/** One of them, against the light: cx, top of the head, size, how long the hair is, colour, and on whose shoulder an arm lies (-1, 0, 1). */
function friend(x, cx, top, s, hair, colour, arm) {
  x.fillStyle = colour;
  x.beginPath(); x.ellipse(cx, top + 17 * s, 11 * s, 14.5 * s, 0, 0, 7); x.fill();
  x.beginPath(); x.moveTo(cx - 13 * s, top + 14 * s); x.bezierCurveTo(cx - 15 * s, top - 5 * s, cx + 15 * s, top - 5 * s, cx + 13 * s, top + 14 * s); x.lineTo(cx + 14 * s, top + (16 + hair) * s); x.lineTo(cx + 8 * s, top + (17 + hair) * s); x.lineTo(cx + 9 * s, top + 10 * s); x.lineTo(cx - 9 * s, top + 10 * s); x.lineTo(cx - 8 * s, top + (17 + hair) * s); x.lineTo(cx - 14 * s, top + (16 + hair) * s); x.fill();
  x.fillRect(cx - 5 * s, top + 26 * s, 10 * s, 14 * s);
  x.beginPath(); x.moveTo(cx - 6 * s, top + 35 * s); x.quadraticCurveTo(cx - 25 * s, top + 40 * s, cx - 27 * s, top + 54 * s); x.lineTo(cx - 29 * s, top + 104 * s); x.lineTo(cx - 20 * s, top + 105 * s); x.lineTo(cx - 17 * s, top + 240 * s); x.lineTo(cx + 17 * s, top + 240 * s); x.lineTo(cx + 20 * s, top + 105 * s); x.lineTo(cx + 29 * s, top + 104 * s); x.lineTo(cx + 27 * s, top + 54 * s); x.quadraticCurveTo(cx + 25 * s, top + 40 * s, cx + 6 * s, top + 35 * s); x.fill();
  if (arm) { x.strokeStyle = colour; x.lineWidth = 10 * s; x.lineCap = "round"; x.beginPath(); x.moveTo(cx + arm * 20 * s, top + 47 * s); x.quadraticCurveTo(cx + arm * 48 * s, top + 52 * s, cx + arm * 74 * s, top + 43 * s); x.stroke(); }
}
/** Four on a summer's evening. k: 4 all of them .. 0 only the place. */
const summer = (x, k) => {
  x.fillStyle = "#cfc3a3"; x.fillRect(0, 0, 560, 360); x.save(); x.beginPath(); x.rect(20, 20, 520, 320); x.clip();
  const sky = x.createLinearGradient(0, 20, 0, 340); [[0, "#8f7a52"], [0.5, "#d8b87c"], [0.6, "#e6c98c"], [0.61, "#5d5230"], [1, "#2b2617"]].forEach(([t, c]) => sky.addColorStop(t, c)); x.fillStyle = sky; x.fillRect(0, 0, 560, 360);
  const sun = x.createRadialGradient(330, 190, 4, 330, 190, 190); sun.addColorStop(0, "rgba(255,240,196,.9)"); sun.addColorStop(1, "rgba(255,226,150,0)"); x.fillStyle = sun; x.fillRect(0, 0, 560, 360);
  x.filter = "blur(4px)"; x.fillStyle = "#4b4226"; for (let i = 0; i < 26; i++) { x.beginPath(); x.ellipse(i * 24 - 10, 214 - 9 * Math.sin(i * 2.3), 26, 15 + 10 * Math.abs(Math.sin(i * 1.7)), 0, 0, 7); x.fill(); }
  x.filter = "blur(1.3px)";
  [[140, 122, 1.12, 26, "#2c1d14", 1], [226, 108, 1.2, 4, "#221c17", 0], [318, 130, 1.06, 32, "#301a12", 1], [402, 104, 1.22, 2, "#1f1a13", 0]].forEach((p, i) => { const on = Math.max(0, Math.min(1, k - (3 - i))); if (on > 0) { x.globalAlpha = on; friend(x, ...p); } });
  x.globalAlpha = 1; x.filter = "none";
  const rim = x.createRadialGradient(280, 180, 120, 280, 180, 340); rim.addColorStop(0, "rgba(20,10,0,0)"); rim.addColorStop(1, "rgba(20,10,0,.6)"); x.fillStyle = rim; x.fillRect(0, 0, 560, 360); x.restore();
};
const NAME = []; { let px = 34, py = 98; for (let i = 0; i <= 150; i++) { const t = i / 150; NAME.push([px + 212 * t, py - 24 * Math.sin(t * 34) * (0.35 + 0.65 * Math.abs(Math.sin(t * 9 + 0.6))) - (i < 14 ? 34 * Math.sin((i / 14) * Math.PI) : 0)]); } }
/** A name in ink, that nobody could read any more even now. k: how much of it is written. */
const written = (x, k) => {
  x.fillStyle = "#cdbf9b"; x.fillRect(0, 0, 280, 180); x.strokeStyle = "rgba(90,60,40,.45)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(24, 118); x.lineTo(256, 118); x.stroke();
  const n = Math.floor(k * 150);
  x.strokeStyle = "rgba(120,95,70,.16)"; x.lineWidth = 4; x.beginPath(); NAME.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); // where it was
  if (n > 0) { x.strokeStyle = "#1c0f0a"; x.lineWidth = 4; x.lineJoin = x.lineCap = "round"; x.beginPath(); NAME.slice(0, n + 1).forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); }
};
const REST = V(-0.02, 0.0095, 0.078); // before the instruments
/** Puts a thing down on the tray where it stays. */
async function down(it, dur = 0.7) {
  const p = it.position.clone(), q = it.quaternion.clone(), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.3, 0));
  await tween(dur, (k) => { it.position.lerpVectors(p, REST, k); it.quaternion.copy(q).slerp(q1, k); });
  A.play("wooden_02", { gain: 0.12, rate: 0.7 });
}
const back = (S, dur = 1) => light({ lamp: 0.42, glow: 1, color: S.set.color, at: S.set.at }, dur);
const quiet = {
  // the cloth has been spread over everything, and your shadow lies on it and breathes with you. It is cut off along the edge. Then it
  // doesn't breathe with you any more
  async shadow(v, g, set) {
    const S = St.S, map = W.canvasTex(256, 384, (x) => { x.filter = "blur(5px)"; x.fillStyle = "#000"; outline(x, 128, 88, 3.2); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.6).translate(0, 0.3, 0), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false })), sheet = cloth(0.86, 0.62, 0xc9c0ae);
    // the piece of it on your side of the cut
    const rest = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.05), m.material); { const uv = rest.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 0.004 + 0.02 * uv.getY(i)); }
    rest.rotation.x = -Math.PI / 2; rest.renderOrder = 4;
    const edge = (k) => V(-0.17 + 0.34 * k, 0.055, 0.262), over = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.PI / 2), low = 0.285;
    sheet.position.set(0, 0.036, 0.02); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.0425, low); rest.position.set(0, 0.0425, low + 0.025); m.renderOrder = 4;
    light({ lamp: 0.16, glow: 0.6 }, 0.6);
    A.play("switch", { gain: 0.24, rate: 0.6, delay: 0.5 });
    await tween(0.6, (k) => (v.black = Math.max(0, k * 6 - 5)), flat);
    const men = [...S.men.values()].map((x) => x.g), were = men.map((x) => x.visible);
    S.g.add(sheet, m, rest); men.forEach((x) => (x.visible = false)); S.tools.forEach((x) => (x.g.visible = x.g === g));
    g.position.copy(edge(0)); g.quaternion.copy(over);
    light({ lamp: 0.12, glow: 1.3, color: 0xb9c8e6, at: [0.12, 0.62, 0.5] }, 0);
    m.material.opacity = 0.86;
    let own = 0;
    const off = W.onFrame(() => { if (!own) { const b = Math.sin(G.time * 1.9); m.scale.set(1 + 0.012 * b, 1 + 0.02 * b, 1); rest.scale.x = m.scale.x; } });
    S.offs.push(off, () => { map.dispose(); m.material.dispose(); m.geometry.dispose(); });
    A.play("breath", { gain: 0.2, rate: 0.7, dur: 3 });
    A.play("ghostly", { gain: 0.14, rate: 0.5, dur: 7 });
    await wait(0.25);
    await tween(0.8, (k) => (v.black = 1 - k));
    await wait(0.5);
    for (let i = 0; i < 3; i++) { A.play("paper" + (1 + i), { gain: 0.2, rate: 0.55, low: 1800 }); A.play("metal2", { gain: 0.06, rate: 1.6 }); await tween(0.42, (k) => g.position.copy(edge((i + k) / 3))); await wait(0.12); }
    own = 1;
    await tween(0.5, (k) => { rest.position.z = low + 0.025 + 0.03 * k; rest.scale.y = 1 - k; });
    rest.visible = false;
    await wait(0.7); // nobody moves
    A.play("breath", { gain: 0.14, rate: 0.5, low: 700, dur: 2.4 });
    await tween(0.9, (k) => { m.rotation.z = 0.14 * k; m.position.x = 0.015 * k; m.position.z = low - 0.02 * k; }); // it turns, by itself
    await wait(0.45);
    await tween(1.5, (k) => { m.position.z = low - 0.02 - 0.62 * k; m.position.x = 0.015 - 0.16 * k; m.rotation.z = 0.14 + 0.3 * k; m.scale.set(1 - 0.35 * k, 1 - 0.35 * k, 1); m.material.opacity = 0.86 * (1 - Math.max(0, k * 2 - 1)); }, (k) => k * k);
    off();
    await wait(0.35); // the lamp is behind you, and there is nothing in front of you
    await tween(0.3, (k) => (v.black = k));
    S.g.remove(m, rest, sheet); men.forEach((x, i) => (x.visible = were[i])); S.tools.forEach((x) => (x.g.visible = x.g !== g));
    const it = set.taken("shadow"); it.position.copy(REST); it.rotation.y = 0.3; S.g.add(it);
    back(S, 0);
    await wait(0.4);
    await tween(1, (k) => (v.black = 1 - k));
  },
  // for a moment it is that afternoon again. Then they go, one after the other, and you couldn't say who
  async day(v, g) {
    const S = St.S, it = paper(0.12, 0.077, 560, 360, (x, k) => summer(x, k * 4)), a = g.position.clone();
    g.visible = false; it.position.copy(a); S.g.add(it);
    light({ lamp: 0.5, glow: 1.3, color: 0xffd08a, at: [0.12, 0.72, 0.9] }, 1.2);
    A.play("birds", { gain: 0.16, dur: 3, low: 6000 });
    await tween(1.3, (k) => { it.position.lerpVectors(a, seen(0, 0, 0.4), k); it.rotation.x = 1.0 * k; }); // up to where you can look at it
    await wait(1);
    A.play("birds", { gain: 0.12, rate: 0.5, dur: 4.6, low: 900 });
    light({ lamp: 0.12, glow: 0.7, color: 0x9fb2d6 }, 3.6);
    for (let i = 4; i > 0; i--) { A.play("tick4", { gain: 0.14, rate: 0.5 }); await tween(0.62, (k) => it.userData.draw((i - k) / 4)); await wait(i === 2 ? 0.8 : 0.16); }
    A.numb(0.9);
    await wait(0.9);
    back(S, 1.2);
    await down(it, 0.8);
  },
  // it comes out of you as a thread, and with every length of it there is less to hear
  async voice(v, g, set) {
    const S = St.S, a = g.position.clone(), q = g.quaternion.clone(), red = new THREE.MeshStandardMaterial({ color: 0xa01c12, roughness: 0.7 }), line = new THREE.Mesh(new THREE.BufferGeometry(), red);
    line.frustumCulled = false; S.g.add(line);
    let on = 0, gone = 0, loose = 0;
    const off = W.onFrame(() => {
      if (!on) return;
      const from = seen(0.004, -0.05, 0.05), to = g.position.clone().add(V(0, 0, 0.04).applyQuaternion(g.quaternion)), mid = from.clone().lerp(to, 0.5); mid.y -= 0.012 + 0.03 * loose + 0.003 * Math.sin(G.time * 11) * (1 - loose);
      from.lerp(to, gone);
      line.geometry.dispose(); line.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from, mid.lerp(to, gone), to]), 24, 0.0013, 8);
    });
    S.offs.push(off, () => { line.geometry.dispose(); red.dispose(); });
    light({ lamp: 0.24, glow: 0.8, color: 0xc9d4ea, at: [0.1, 0.52, 0.94] }, 0.9);
    const way = V(0, 0.2, -1), at = (z) => V(0.012, -0.03, -z);
    await tween(1, (k) => { hold(g, at(0.12 + 0.12 * (1 - k)), way, 0); g.position.lerp(a, 1 - k); g.quaternion.slerp(q, 1 - k); });
    on = 1; g.children[1].visible = false; // the thread is yours now
    A.play("ghostly", { gain: 0.12, rate: 0.8, dur: 1.2 });
    A.numb(4.6); // and nothing makes a sound
    for (let i = 0; i < 3; i++) {
      light({ lamp: 0.15 - 0.06 * i, glow: 0.7 - 0.12 * i }, 0.8); // with every length of it the room is further away
      await tween(0.62, (k) => { hold(g, at(0.12 + 0.075 * (i + k)), way, 0); const s = Math.sin(k * Math.PI); v.push.z = -0.012 * s; v.turn.y = -0.02 * s; v.breath = 0.5 * s; });
      await wait(0.22);
    }
    await tween(0.45, (k) => { gone = k; loose = k; }, (k) => k * k); // the end of it
    on = 0; line.visible = false;
    await wait(0.5);
    const it = set.taken("voice"); it.position.copy(g.position); g.visible = false; S.g.add(it);
    back(S, 1.2);
    await down(it, 0.9);
  },
  // the pen goes back over it, from the end to the beginning, and takes it up again
  async name(v, g) {
    const S = St.S, it = paper(0.126, 0.081, 280, 180, written);
    it.position.copy(REST); S.g.add(it);
    A.play("paper2", { gain: 0.25, rate: 0.6 });
    light({ lamp: 0.2, glow: 1.1, color: 0xd6deee, at: [0.1, 0.75, 0.6] }, 1);
    await tween(0.9, (k) => { it.position.lerpVectors(REST, seen(0, 0, 0.36), k); it.rotation.x = 1.0 * k; });
    it.attach(g); // from here on it keeps to the paper
    const a = g.position.clone(), q = g.quaternion.clone(), way = V(-0.35, -1, -0.35).normalize(), pen = new THREE.Quaternion().setFromRotationMatrix(m4.lookAt(O, way, V(0, 0, 1)));
    const tip = (k) => { const [x, y] = NAME[Math.floor(k * 150)]; return V((x / 280 - 0.5) * 0.126, 0.002, (y / 180 - 0.5) * 0.081).addScaledVector(way, -0.05); };
    await tween(0.9, (k) => { g.position.lerpVectors(a, tip(1), k); g.position.y += 0.04 * Math.sin(k * Math.PI); g.quaternion.copy(q).slerp(pen, k); });
    await wait(0.3);
    A.play("ghostly", { gain: 0.13, rate: 0.55, dur: 3.6 });
    for (let i = 0; i < 4; i++) A.play("chalk", { gain: 0.05, rate: 0.6, low: 1500, dur: 0.6, delay: 0.1 + i * 0.68 });
    await tween(2.7, (k) => { it.userData.draw(1 - k); g.position.copy(tip(1 - k)); }, flat);
    it.userData.draw(0);
    A.numb(0.9);
    await wait(0.9);
    const p = g.position.clone();
    back(S, 1.1);
    await tween(0.6, (k) => { g.position.lerpVectors(p, V(p.x - 0.03, p.y + 0.06, p.z - 0.2), k); });
    g.visible = false;
    await down(it, 0.7);
  },
};

/** id: what is given. g: the tool that lies on the tray for it. set: the set, for what it makes. */
export async function take(id, g, set) {
  const v = head();
  try {
    if (BODY.has(id)) {
      if (id === "tooth") g.children[0].rotation.y += Math.PI; // the jaws first
      await takes(v, await comes(v, g, bodily[id]), bodily[id]);
      await after(v, set, id, g);
    }
    else await quiet[id](v, g, set);
  } finally { v.end(); }
}
