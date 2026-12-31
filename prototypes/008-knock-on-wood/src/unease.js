// The quiet things. A figure turned, a chair nearer, somebody in the tall chair for one roll, breathing in time
// with the lamp; and what the things you have given away take from the view. Nothing jumps out.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import { candle as waxCandle } from "./things.js";
import * as T from "./table.js";
import { blood, flame, stutter } from "./stage.js";
import * as Blood from "./blood.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import * as Mood from "./mood.js";
import { sitting, onTheFloor, FROM, flicker, END, pace } from "./girl.js";
import { mirrorGlass, painting } from "./clues.js";
import { marks, tally } from "./marks.js";
import { haunt } from "./haunt.js";

const { THREE, G, mesh, plain, tween } = W;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let P, getRun, sitter = null, print = null, candle = null, seed = 1, key = "", moved = [], breath = 40, breathing = 0, sweep = 0;
const chance = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

export function init(parlour, run) {
  P = parlour;
  getRun = run;
  candle = waxCandle(0.0145, flame(0, 0, 0, 0.034, 0.6, true));
  candle.position.set(-0.585, T.TOP, 0.3);
  W.scene.add(candle);
  const red = new THREE.MeshBasicMaterial({ color: 0x5a0b08, transparent: true, opacity: 0.8, depthWrite: false });
  print = mesh(new THREE.CircleGeometry(0.014, 20), red, 0, T.TOP + 0.0015, 0.3, false);
  print.rotation.x = -Math.PI / 2;
  print.scale.y = 1.35;
  print.visible = false;
  W.scene.add(print);
  W.canvas.addEventListener("pointerdown", (e) => {
    const r = getRun();
    if (!r || !R.relic(r, "finger") || e.button !== 0) return;
    const p = T.onPlane(e, T.TOP + 0.0015);
    if (p && Math.max(Math.abs(p.x), Math.abs(p.z)) < 0.61) { print.position.copy(p); print.visible = true; }
  });
  W.onFrame(update);
  beam = new THREE.SpotLight(0xa9c0ea, 0, 6, 0.62, 0.7, 1.3); beam.position.copy(FROM); beam.target.position.set(0.95, 0, -0.75); W.scene.add(beam, beam.target); W.lights.beam = beam;
  // the parlour's own mirror, and a picture that has always hung there
  const box = new THREE.Box3().setFromObject(P.picture2), high = box.max.y - box.min.y, wide = box.max.z - box.min.z;
  glass = mirrorGlass(wide * 0.8, high * 0.82);
  glass.position.set(P.picture2.position.x - (box.max.x - box.min.x) - 0.004, (box.max.y + box.min.y) / 2, (box.max.z + box.min.z) / 2);
  glass.rotation.y = -Math.PI / 2;
  P.group.add(glass);
  const hung = painting("ophelia", 0.95), fid = painting("dog", 0.62);
  hung.position.set(-2.53, 1.62, 1.28); hung.rotation.y = Math.PI / 2;
  fid.position.set(P.picture.position.x - 0.03, 1.55, P.picture.position.z); fid.rotation.y = Math.PI / 2;
  P.picture.visible = false;
  P.tally = tally(T.TOP, 0.53);
  P.group.add(hung, fid, marks(T.TOP), P.tally);
}

// ---------- the storm, and what it shows ----------
const SEAT = { on: true, moving: 0, yaw: 0, pos: new THREE.Vector3(0, 1.4, 1) }, house = haunt(SEAT, () => SEAT, 3.6);
let glass = null, storm = 35, flash = -1, n = 0, cold = null, shade = null, making = false, beam = null, chime = 80, held = 0;
function calm() { if (cold !== null) { W.lights.cold.intensity = cold; cold = null; } flash = -1; if (beam) beam.intensity = beam.userData.rest || 0; P.window.state.flash = 0; shade?.userData.there(0); }
/** For checks: lightning, now. */
export const strike = (k = 1) => { pace.k = k; storm = 0; n = 1; };
function weather(r, dt) {
  const on = P.group.visible && T.T.root.visible && T.T.view !== "stage" && !document.querySelector(".film");
  if (!on) { if (flash >= 0) calm(); return; }
  if (r.stats.squares > 2 && !shade && !making) { making = true; onTheFloor(P).then((m) => { shade = m; P.group.add(m); }).catch(() => {}); }
  house(dt); // now and then somebody walks about upstairs
  if (flash < 0 && (storm -= dt) <= 0) {
    storm = 38 + Math.random() * 55; flash = 0; n++; cold = W.lights.cold.intensity;
    A.play("thunder", { gain: 0.15 + Math.random() * 0.1, delay: 0.8 + Math.random() * 1.6, low: 900, rate: 0.85 + Math.random() * 0.25 });
  }
  if (flash >= 0) {
    flash += dt * pace.k;
    const k = flicker(flash);
    P.window.state.flash = k;
    W.lights.cold.intensity = cold + 9 * k;
    if (beam) beam.intensity = 60 * k;
    shade?.userData.there(n % 2 === 0 ? Math.min(1, k * 2.2) : 0); // nobody is sitting there
    if (flash > END) calm();
  }
  // the clock forgets itself: it holds its breath and catches up, or it strikes ten past four
  if (held > 0) { if ((held -= dt) <= 0) { A.clock.on = true; for (let i = 0; i < 5; i++) A.play(i % 2 ? "tick2" : "tick1", { pos: A.clock.pos, gain: 0.3, delay: i * 0.17 }); } }
  else if (A.clock.on && (chime -= dt) <= 0) {
    chime = 95 + Math.random() * 120;
    if (Math.random() < 0.55) { A.clock.on = false; held = 4 + Math.random() * 3; }
    else for (let i = 0; i < 4; i++) A.play("toll", { pos: A.clock.pos, gain: 0.2, rate: 0.6, low: 900, delay: i * 1.7 });
  }
}

export function reset() {
  for (const undo of moved.splice(0)) undo();
  key = "";
  breathing = 0;
  sitter?.dispose(); sitter = null;
  calm();
  if (print) print.visible = false;
}

/** Called when the view changes: the board turned, a square opened. Once per name, now and then something. */
export function scene(name) {
  const r = getRun();
  if (!r || name === key) return;
  key = name;
  seed = (r.seed + [...name].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % 2147483646 + 1;
  chance();
  if (still() || G.auto || r.stats.squares < 3 || chance() > 0.3) return;
  const what = chance();
  if (what < 0.4) {
    // one of the pieces beside the board has turned a little
    const list = T.T.side.children.filter((o) => o.userData.fig);
    const f = list[Math.floor(chance() * list.length)];
    if (f) f.rotation.y += chance() < 0.5 ? 0.35 : -0.35;
  } else if (what < 0.7 && moved.length < 3) {
    const chairs = Object.values(P.chairs), c = chairs[Math.floor(chance() * chairs.length)];
    const from = c.position.clone();
    c.position.x *= 0.88;
    c.position.z *= 0.88;
    moved.push(() => c.position.copy(from));
  } else A.knocks(1 + Math.floor(chance() * 2), { pos: [0, 0.45, -0.25], muffled: true, gain: 0.25, gap: 0.7 });
}

/** The die is in the air: very rarely the tall chair is taken until it settles. */
export async function roll(settled) {
  const r = getRun();
  if (!r || still() || G.auto) return;
  if (settled) { sitter?.dispose(); sitter = null; return; }
  if (r.stats.squares < 8 || r.sanity > 80 || Math.random() > 0.05) return;
  // for as long as the die is in the air
  if (!sitter) { sitter = await sitting(); W.scene.add(sitter.root); }
  tween(0.5, (k) => sitter?.there(0.9 * k));
}

/** You knocked. Sometimes one more answers, from under the table. */
export function knocked() {
  if (Math.random() < 0.3) A.knocks(2, { pos: [0, 0.5, -0.1], delay: 3.2, gap: 0.24, muffled: true, gain: 0.3 });
}

// ---------- what the run has done to the room ----------
const fresh = [];
export const noticed = (id) => { if (!G.auto && id !== "blood") fresh.push(id); };
/** After an event: your head turns to whatever is different now, if it can be seen from here. Nothing is said about it. */
export async function look() {
  const LOOK = { red: [[0.75, 1.5, 0.15], [2.53, 1.5, -0.35], 44], doll: [[0, 1.42, 0.5], [0, 0.98, -1.4], 32] };
  for (const id of fresh.splice(0)) {
    const v = LOOK[id];
    if (!v) continue;
    T.T.view = "look";
    if (id === "red") A.play("thunder", { gain: 0.35, rate: 0.6, dur: 3 });
    if (id === "doll") A.play("creak", { gain: 0.35, rate: 0.7, pos: [0, 0.6, -1.4] });
    // what sits over there is in the dark: some of the lamp goes with your eyes
    const lamp = id === "doll" ? new THREE.PointLight(0xffb070, 0, 2.2, 1.2) : null;
    if (lamp) { lamp.position.set(0.35, 1.5, -0.75); W.scene.add(lamp); tween(1.5, (k) => (lamp.intensity = 2.6 * k)); }
    await W.camTo(v[0], v[1], 1.5, v[2]);
    await stutter(2);
    await W.wait(1.5);
    if (lamp) tween(0.8, (k) => (lamp.intensity = 2.6 * (1 - k))).then(() => lamp.removeFromParent());
  }
  if (T.T.view === "look") T.T.view = "board";
}

let left = null, told = "", waver = 30;
const DROPS = [[-0.52, 0.02, 0.026], [0.5, -0.3, 0.034], [-0.24, 0.55, 0.03], [0.3, 0.52, 0.022], [-0.46, -0.44, 0.04], [0.05, -0.55, 0.05]];
/** Blood on the table, soil across it, a doll in the tall chair, the red window. */
function room(r, dt) {
  const o = r?.omens, on = !!o && T.T.root.visible && P.group.visible;
  if (!left) { left = new THREE.Group(); left.position.y = T.TOP; W.scene.add(left); }
  left.visible = on && T.T.view !== "stage";
  P.window.state.red = o?.red ? 0.85 : 0;
  const key = o ? JSON.stringify(o) + r.act : "";
  if (key !== told) {
    told = key;
    Blood.release(left);
    left.clear();
    if (o) {
      for (let i = 0; i < Math.min(2, o.blood); i++) { const [x, z, q] = DROPS[i]; blood(x, z, q * 0.7, { parent: left, dur: 0, dark: true }); } // old, and dry
      if (o.soil) for (let i = 0; i < 9; i++) { // small bare prints, from the dark side of the table to the board
        const m = mesh(new THREE.CircleGeometry(0.009, 12), new THREE.MeshStandardMaterial({ color: 0x0d0704, roughness: 1, transparent: true, opacity: 0.9, depthWrite: false }), -0.2 + i * 0.03 + (i % 2 ? 0.022 : 0), 0.0016, -0.66 + i * 0.022, false);
        m.rotation.set(-Math.PI / 2, 0, -0.6); m.scale.set(0.75, 1.5, 1);
        left.add(m);
      }
      if (o.doll) { const d = M.figure("daughter", { h: 0.62, finish: "paint", base: null, tint: 0x8a7f76 }); d.position.set(0, 0.5 - T.TOP, -1.4); left.add(d); }
    }
  }
  if (!on || still() || T.T.view === "stage" || G.auto) return;
  if (o.blood + (o.red ? 2 : 0) > 1 && (waver -= dt) <= 0) { waver = 45 + Math.random() * 60 - o.blood * 5; stutter(1 + Math.floor(Math.random() * 3)); }
}

function update(dt) {
  const r = getRun?.();
  if (P.group.visible) glass?.userData.step(dt, !document.querySelector(".film"));
  room(r, dt);
  Mood.room(r && T.T.root.visible && !document.querySelector(".film") ? r.act : -1, r ? 3 : 0);
  const eye = r && R.relic(r, "eye") ? 1 : 0;
  const u = W.uniforms();
  u.eye.value = W.rig.whole ? 0 : eye * (W.rig.fresh || 1); // not before it is really gone; and just after it more is dark than later
  u.thin.value = G.thinView ? 1 : 0;
  candle.visible = !!r && T.T.root.visible && P.group.visible && T.T.view !== "stage";
  if (!r) { print.visible = false; if (flash >= 0) calm(); return; }
  weather(r, dt);
  // a little less wax the less of you there is; never mentioned
  candle.userData.set(0.018 + 0.075 * Math.max(0, Math.min(1, r.sanity / D.SANITY.start)));
  if (!R.relic(r, "finger")) print.visible = false;
  // your shadow was given away: nothing on your side of the table throws one
  if (R.relic(r, "shadow") && (sweep -= dt) <= 0) {
    sweep = 0.4;
    const at = new THREE.Vector3();
    for (const group of [T.T.field, T.T.side, T.T.board]) group.traverse((o) => { if (o.isMesh && o.castShadow && o.getWorldPosition(at).z > 0.03) o.castShadow = false; });
  }
  // now and then something breathes, and the lamp with it
  if (G.auto || G.reducedFlicker || r.sanity > 85) return;
  if (breathing > 0) {
    breathing -= dt;
    W.lights.fill.intensity *= 0.82 + 0.3 * Math.sin((9 - breathing) * 1.9);
    W.lights.spot.intensity *= 0.95 + 0.06 * Math.sin((9 - breathing) * 1.9);
  } else if ((breath -= dt) <= 0) {
    breath = 60 + Math.random() * 90;
    breathing = 9;
    A.play("breath", { pos: [-0.2, 0.9, -1.4], gain: 0.14, dur: 9, rate: 0.8 });
  }
}
