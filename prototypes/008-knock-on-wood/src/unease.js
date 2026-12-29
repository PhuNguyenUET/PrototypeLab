// The quiet things. A figure turned, a chair nearer, somebody in the tall chair for one roll, breathing in time
// with the lamp; and what the things you have given away take from the view. Nothing jumps out.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as T from "./table.js";
import { blood, stutter } from "./stage.js";
import * as Blood from "./blood.js";
import * as R from "./rules.js";
import * as D from "./data.js";

const { THREE, G, mesh, plain, tween } = W;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let P, getRun, neighbour = null, print = null, candle = null, seed = 1, key = "", moved = [], breath = 40, breathing = 0, sweep = 0;
const chance = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

export function init(parlour, run) {
  P = parlour;
  getRun = run;
  candle = new THREE.Group();
  const stick = mesh(new THREE.CylinderGeometry(0.014, 0.016, 1, 12), plain(0xd9c9a0, { roughness: 0.5 }), 0, 0.5, 0);
  const flame = mesh(new THREE.SphereGeometry(0.006, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffc77a }), 0, 0, 0, false);
  flame.scale.y = 2.2;
  candle.add(stick, flame, mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.006, 16), plain(0x8a6a30, { metalness: 0.8, roughness: 0.4 }), 0, 0.003, 0));
  candle.userData = { stick, flame };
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
    if (p && Math.hypot(p.x, p.z) < 0.66) { print.position.copy(p); print.visible = true; }
  });
  W.onFrame(update);
}

export function reset() {
  for (const undo of moved.splice(0)) undo();
  key = "";
  breathing = 0;
  if (neighbour) neighbour.visible = false;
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
export function roll(settled) {
  const r = getRun();
  if (!r || still() || G.auto) return;
  if (settled) { if (neighbour) neighbour.visible = false; return; }
  if (r.stats.squares < 8 || r.sanity > 80 || Math.random() > 0.05) return;
  if (!neighbour) {
    neighbour = M.figure("neighbour", { h: 0.8, finish: "paint", base: null, tint: 0x3a332e, shadow: false });
    neighbour.position.set(0, T.TOP - 0.06, -0.72);
    neighbour.rotation.y = 1.36;
    W.scene.add(neighbour);
  }
  neighbour.visible = true;
}

/** You knocked. Sometimes one more answers, from under the table. */
export function knocked() {
  if (Math.random() < 0.3) A.knocks(2, { pos: [0, 0.5, -0.1], delay: 3.2, gap: 0.24, muffled: true, gain: 0.3 });
}

// ---------- what the run has done to the room ----------
const fresh = [];
export const noticed = (id) => { if (!G.auto && id !== "blood") fresh.push(id); };
/** After an event: your head turns to whatever is different now. Nothing is said about it. */
export async function look() {
  const LOOK = { red: [[0.75, 1.5, 0.15], [2.53, 1.5, -0.35], 44], doll: [[0, 1.42, 0.62], [0, 1.1, -1.4], 36], tv: [[0.35, 1.4, 0.35], [2.24, 0.88, -1.6], 38], soil: [[-0.05, 1.3, 0.3], [-0.08, 0.8, -0.5], 40] };
  for (const id of fresh.splice(0)) {
    const v = LOOK[id];
    if (!v) continue;
    T.T.view = "look";
    if (id === "red") A.play("thunder", { gain: 0.35, rate: 0.6, dur: 3 });
    if (id === "tv") A.play("switch", { gain: 0.4, rate: 0.7, pos: [2.2, 0.9, -1.6] });
    if (id === "doll") A.play("creak", { gain: 0.35, rate: 0.7, pos: [0, 0.6, -1.4] });
    await W.camTo(v[0], v[1], 1.5, v[2]);
    if (id !== "soil") await stutter(2);
    await W.wait(1.5);
  }
  if (T.T.view === "look") T.T.view = "board";
}

let left = null, told = "", drip = 20, waver = 30;
const DROPS = [[-0.52, 0.02, 0.026], [0.5, -0.3, 0.034], [-0.24, 0.55, 0.03], [0.3, 0.52, 0.022], [-0.46, -0.44, 0.04], [0.05, -0.55, 0.05]];
/** Blood on the table, soil across it, a doll in the tall chair, the television that stays on, the red window. */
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
      for (let i = 0; i < o.blood; i++) { const [x, z, q] = DROPS[i]; blood(x, z, q, { parent: left, dur: 0, dark: i % 2 === 1 }); if (i > 1) blood(x + 0.06, z + 0.05, q * 0.4, { parent: left, dur: 0 }); }
      if (o.soil) for (let i = 0; i < 9; i++) { // small bare prints, from the dark side of the table to the board
        const m = mesh(new THREE.CircleGeometry(0.009, 12), new THREE.MeshStandardMaterial({ color: 0x1c1109, roughness: 1, transparent: true, opacity: 0.85, depthWrite: false }), -0.2 + i * 0.03 + (i % 2 ? 0.022 : 0), 0.0016, -0.66 + i * 0.022, false);
        m.rotation.set(-Math.PI / 2, 0, -0.6); m.scale.set(0.75, 1.5, 1);
        left.add(m);
      }
      if (o.doll) { const d = M.figure("daughter", { h: 0.62, finish: "paint", base: null, tint: 0x8a7f76 }); d.position.set(0, 0.5 - T.TOP, -1.4); left.add(d); }
    }
  }
  if (!P.tvScreen.userData.own) P.tvScreen.userData.own = P.tvScreen.material;
  if (T.T.view !== "stage" && P.tvScreen.material === P.tvScreen.userData.own) {
    P.tvScreen.visible = on && !!o.tv;
    if (P.tvScreen.visible) P.tvScreen.material.color.setScalar(G.reducedFlicker ? 0.5 : 0.35 + 0.3 * Math.random());
  }
  if (!on || still() || T.T.view === "stage" || G.auto) return;
  // it still comes through the ceiling
  if (o.blood > 1 && (drip -= dt) <= 0) {
    drip = 26 - o.blood * 3 + Math.random() * 14;
    const [x, z] = DROPS[Math.floor(Math.random() * o.blood)], d = mesh(new THREE.SphereGeometry(0.0035, 8, 6), plain(0x3d0505, { roughness: 0.2 }), x, 1.3, z, false);
    left.add(d);
    tween(0.52, (k) => { d.position.y = 1.3 * (1 - k * k); }, (k) => k).then(() => { d.removeFromParent(); A.play("wooden_01", { gain: 0.2, rate: 2.1, pos: [x, T.TOP, z] }); });
  }
  if (o.blood + (o.red ? 2 : 0) > 1 && (waver -= dt) <= 0) { waver = 45 + Math.random() * 60 - o.blood * 5; stutter(1 + Math.floor(Math.random() * 3)); }
}

function update(dt) {
  const r = getRun?.();
  room(r, dt);
  const eye = r && R.relic(r, "eye") ? 1 : 0;
  const u = W.uniforms();
  u.eye.value = eye;
  u.thin.value = G.thinView ? 1 : 0;
  candle.visible = !!r && T.T.root.visible && P.group.visible && T.T.view !== "stage";
  if (!r) { print.visible = false; return; }
  // a little less wax the less of you there is; never mentioned
  const h = 0.018 + 0.075 * Math.max(0, Math.min(1, r.sanity / D.SANITY.start));
  candle.userData.stick.scale.y = h;
  candle.userData.stick.position.y = h / 2;
  candle.userData.flame.position.y = h + 0.012;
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
