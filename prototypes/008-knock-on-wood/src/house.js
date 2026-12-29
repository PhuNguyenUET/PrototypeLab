// On foot: walking and looking, the opening at the table, the dark after it, waking at the front door,
// and the three visits between boards. No markers, arrows or objective line: a small word on what you look at.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as U from "./ui.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import * as People from "./people.js";
import { lightning } from "./screens.js";
import * as T from "./table.js";
import * as C from "./choices.js";
import * as Screens from "./screens.js";

const { THREE, G, mesh, plain, box, surface, model, canvasTex, tween, wait } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const EYE = 1.55, H = D.HOUSE;
const SEAT_AT = V(0, 0.8, 1.12);

let P, held, halo, dom = null, outer = null, outerKey = "", cleanup = [];
export const walk = { on: false, pos: V(0, EYE, 0), yaw: 0, pitch: 0, keys: new Set(), things: [], near: null, step: 0 };

export function init(parlour) {
  P = parlour;
  held = model("Lantern_01", { h: 0.22 });
  held.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  held.visible = false;
  const flame = mesh(new THREE.SphereGeometry(0.012, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd394 }), 0, 0.095, 0, false);
  flame.scale.y = 2;
  halo = W.lightLantern(held, 0.11);
  halo.position.y = 0.095;
  held.add(flame, halo);
  held.userData.flame = flame;
  W.scene.add(held);

  dom = U.el("div", "walk");
  dom.hidden = true;
  const dot = U.el("i", "walk__dot"), prompt = U.el("p", "walk__prompt"), keys = U.el("p", "walk__keys", "W A S D to walk · drag to look · E to use");
  const extra = U.el("div", "walk__extra");
  dom.append(dot, prompt, keys, extra);
  Object.assign(dom, { prompt, keys, extra });
  U.root.append(dom);

  W.onFrame(update);
  addEventListener("keyup", (e) => walk.keys.delete(e.key.toLowerCase()));
  addEventListener("blur", () => walk.keys.clear());
  let drag = null;
  W.canvas.addEventListener("pointerdown", (e) => {
    if (!walk.on) return;
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
    if (!document.pointerLockElement) { try { W.canvas.requestPointerLock?.()?.catch?.(() => {}); } catch {} }
  });
  addEventListener("pointerup", (e) => {
    if (walk.on && drag && drag.moved < 6 && e.target === W.canvas && walk.near) use(walk.near);
    drag = null;
  });
  addEventListener("pointermove", (e) => {
    if (!walk.on || busy()) return;
    let dx = 0, dy = 0;
    if (document.pointerLockElement === W.canvas) { dx = e.movementX; dy = e.movementY; }
    else if (drag && e.buttons & 1) { dx = (e.clientX - drag.x) * 1.6; dy = (e.clientY - drag.y) * 1.6; drag.x = e.clientX; drag.y = e.clientY; }
    if (drag) drag.moved += Math.abs(dx) + Math.abs(dy);
    walk.yaw -= dx * 0.0022 * G.sensitivity;
    walk.pitch = Math.max(-1.2, Math.min(1.2, walk.pitch - dy * 0.0022 * G.sensitivity));
  });
}
const busy = () => !!U.layers.over.firstElementChild || !!U.layers.screen.firstElementChild;

export function key(e) {
  const k = e.key.toLowerCase();
  if (k === " ") return U.skipLine();
  walk.keys.add(k);
  if (k === "e" && !e.repeat && walk.near) use(walk.near);
}

// ---------- walking ----------
function blocked(x, z) {
  const r = 0.2;
  for (const list of [P.colliders, outer.colliders]) for (const c of list) {
    if (!c.off && x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) return true;
  }
  return false;
}
function update(dt) {
  if (!walk.on) return;
  const ui = busy();
  if (document.pointerLockElement && ui) document.exitPointerLock();
  const k = walk.keys;
  let f = 0, s = 0;
  if (!ui) {
    f = (k.has("w") || k.has("arrowup") ? 1 : 0) - (k.has("s") || k.has("arrowdown") ? 1 : 0);
    s = (k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0);
  }
  if (f || s) {
    const v = (1.8 * dt) / Math.hypot(f, s);
    const sin = Math.sin(walk.yaw), cos = Math.cos(walk.yaw);
    const dx = (-sin * f + cos * s) * v, dz = (-cos * f - sin * s) * v;
    const trapped = blocked(walk.pos.x, walk.pos.z); // something on top of you: any step is allowed
    if (trapped || !blocked(walk.pos.x + dx, walk.pos.z)) walk.pos.x += dx;
    if (trapped || !blocked(walk.pos.x, walk.pos.z + dz)) walk.pos.z += dz;
    if ((walk.step += dt) > 0.55) { walk.step = 0; A.play("step" + (1 + Math.floor(Math.random() * 4)), { gain: 0.14 }); }
  }
  W.rig.manual = true;
  W.rig.pos.copy(walk.pos);
  if (!G.reducedFlicker) W.rig.pos.y += Math.sin(G.time * 1.1) * 0.004 + (f || s ? Math.sin(G.time * 11) * 0.01 : 0);
  W.rig.yaw = walk.yaw;
  W.rig.pitch = walk.pitch;
  if (held.visible) {
    const q = W.camera.quaternion;
    held.position.copy(walk.pos).add(V(0.23, -0.29, -0.47).applyQuaternion(q));
    held.quaternion.copy(q);
    W.lights.lantern.position.copy(walk.pos).add(V(0.12, -0.08, -0.3).applyQuaternion(q));
  }
  const look = V(0, 0, -1).applyEuler(new THREE.Euler(walk.pitch, walk.yaw, 0, "YXZ"));
  let best = null, bestA = 0.55;
  for (const t of walk.things) {
    if (t.hidden) continue;
    const to = t.at.clone().sub(walk.pos);
    const d = to.length();
    if (d > (t.reach || 1.8)) continue;
    let a = to.normalize().angleTo(look);
    if (d < 1.5) { // standing close, facing it is enough
      const turn = Math.atan2(-to.x, -to.z) - walk.yaw;
      a = Math.min(a, 0.2 + Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))));
    }
    if (a < bestA && !walled(t.at)) { bestA = a; best = t; }
  }
  walk.near = best;
  dom.prompt.textContent = ui || !best ? "" : `${best.label}  ·  E`;
}
/** A wall stands between here and there. The last hand's breadth is left out: things hang on walls. */
function walled(to) {
  const { x, z } = walk.pos, dx = to.x - x, dz = to.z - z, l = Math.hypot(dx, dz);
  for (let s = 0.1; s < l - 0.25; s += 0.05) {
    const px = x + (dx * s) / l, pz = z + (dz * s) / l;
    for (const list of [P.colliders, outer.colliders]) for (const c of list) if (c.wall && px > c.x0 && px < c.x1 && pz > c.z0 && pz < c.z1) return true;
  }
  return false;
}
function use(t) {
  if (!walk.on || busy() || t.busy) return Promise.resolve();
  t.busy = true;
  return Promise.resolve(t.fn()).finally(() => (t.busy = false));
}
/** Dev and tests: stand in front of a thing and use it, found by its word. */
export function goUse(label) {
  const t = walk.things.find((x) => !x.hidden && x.label.toLowerCase().includes(label.toLowerCase()));
  if (!t) return false;
  face(t.at);
  use(t);
  return true;
}
export function face(at) {
  const d = at.clone().sub(walk.pos);
  walk.yaw = Math.atan2(-d.x, -d.z);
  walk.pitch = Math.max(-1.1, Math.atan2(d.y, Math.hypot(d.x, d.z)));
}
const thing = (t) => { walk.things.push(t); return t; };
const drop = (t) => { walk.things = walk.things.filter((x) => x !== t); if (walk.near === t) walk.near = null; };

/** Runs a little every frame until the flow is left. */
function every(fn) {
  const gen = G.gen;
  const off = W.onFrame((dt) => { if (gen !== G.gen || fn(dt) === false) off(); });
  cleanup.push(off);
  return off;
}

function begin(x, z, yaw) {
  walk.pos.set(x, EYE, z);
  Object.assign(walk, { yaw, pitch: -0.08, things: [], near: null, on: true });
  walk.keys.clear();
  W.rig.fov = 62;
  dom.hidden = false;
  dom.keys.hidden = false;
  wait(7).then(() => (dom.keys.hidden = true));
}
function stand() {
  walk.on = false;
  dom.hidden = true;
  dom.prompt.textContent = "";
  if (document.pointerLockElement) document.exitPointerLock();
  W.rig.manual = false;
}
/** Throw away whatever a scene built, and put the parlour and the lights back. */
export function discard() {
  if (!P) return;
  stand();
  walk.things = [];
  dom.extra.textContent = "";
  for (const fn of cleanup.splice(0)) fn();
  held.visible = false;
  W.lights.lanternLevel = 0;
  W.lights.hemi.intensity = 0.35;
  W.lights.cold.intensity = 2.2;
  W.lights.cold.position.set(2.25, 1.75, -0.2);
  if (outer) W.scene.remove(outer.group);
  outer = null;
  outerKey = "";
  P.group.visible = true;
  P.tall.visible = true;
  P.window.state.rain = 1;
  P.door.set(0);
  chairs(0);
}

// ---------- the house itself ----------
function setOuter(visit) {
  if (outerKey !== "v" + visit) {
    if (outer) W.scene.remove(outer.group);
    outer = W.buildOuter(visit);
    W.scene.add(outer.group);
    outerKey = "v" + visit;
    const g = outer.group;
    cleanup.push(() => W.scene.remove(g));
  }
  outer.bedDoor.set(0);
  outer.studyDoor.set(0);
  return outer;
}
/** The three chairs, pushed back from the table (or not). */
let chairHome = null;
function chairs(back) {
  chairHome ||= Object.fromEntries(Object.entries(P.chairs).map(([id, c]) => [id, c.position.clone()]));
  for (const [id, c] of Object.entries(P.chairs)) {
    const s = W.FRIEND_SEATS[id];
    c.position.set(chairHome[id].x - Math.sin(s.turn) * back, chairHome[id].y, chairHome[id].z - Math.cos(s.turn) * back);
    c.rotation.y = s.turn + (back ? (id === "ines" ? 0.5 : -0.35) : 0);
  }
}
async function fade(to, dur) {
  const u = W.uniforms(), from = u.black.value;
  await tween(dur, (k) => (u.black.value = from + (to - from) * k));
}
function lampOn(on) {
  W.lights.level = on ? 1 : 0;
  T.lampOn(on);
}
/** A little light to walk by, and the lantern once you have it. */
function onFoot(lantern, level = 4.6) {
  lampOn(false);
  W.lights.hemi.intensity = lantern ? 1.7 : 1.6;
  W.lights.cold.intensity = 2.6;
  W.lights.cold.position.set(outer.end + 0.9, 2.1, -0.2);
  held.visible = lantern;
  W.lights.lanternLevel = lantern ? level : 0;
  P.door.set(1.5);
}
/** From where you stand, into your chair. */
async function sitDown() {
  const from = walk.pos.clone(), look = V(0, 0, -1).applyEuler(new THREE.Euler(walk.pitch, walk.yaw, 0, "YXZ")).add(from);
  stand();
  walk.things = [];
  dom.extra.textContent = "";
  held.visible = false;
  W.lights.lanternLevel = 0;
  W.lights.hemi.intensity = 0.35;
  W.rig.fov = 62;
  W.rig.pos.copy(from);
  W.rig.look.copy(look);
  lampOn(true);
  W.lights.cold.intensity = 2.2;
  W.lights.cold.position.set(2.25, 1.75, -0.2);
  A.play("creak", { gain: 0.3, pos: [0, 0.6, 1.1] });
  await W.camTo([0, 1.5, 1.0], [0, 0.79, 0.02], 1.5, 48);
  P.door.set(0);
}
/** Your chair. Resolves when you sit. Knocks from the table while you are away from it. */
function toChair(meta) {
  return new Promise((resolve) => {
    const chair = thing({ at: SEAT_AT, label: H.sit, reach: 2, fn: () => { drop(chair); off(); resolve(); } });
    let knock = 9;
    const off = every((dt) => {
      if (!walk.on) return;
      if (walk.pos.x > -2.5 && walk.pos.distanceTo(V(0, EYE, 1.3)) < 2 && R.hint(meta, "sit")) U.hint(D.HINTS.sit);
      if (walk.pos.x < -2.5 && (knock -= dt) <= 0) { knock = 11; A.knocks(3, { pos: [0, 0.75, 0.3], gap: 0.5, gain: 0.4 }); }
    });
  });
}

// ---------- the opening ----------
const SIT = { y: 0, back: 0.02 };
/** One line of the prologue: a click or Space moves on. */
const say = (l, hold) => U.line(l.text, { who: l.who, cls: l.far ? "far" : "talk", hold });

/** The table, the three of them, one throw, the dark, the lantern, the chair. setTable() lays the board. */
export async function opening(meta, setTable) {
  if (G.auto) { setTable(); return; }
  const gen = G.gen, gone = () => gen !== G.gen;
  setOuter(0);
  W.uniforms().black.value = 1;
  await People.load();
  if (gone()) return;
  lampOn(true);
  P.door.set(1.5);
  P.tall.visible = true;
  T.T.board.visible = T.T.side.visible = false;
  const die = T.T.die, half = die.size / 2;
  die.position.set(-0.3, T.TOP + half, 0.12);
  const group = new THREE.Group();
  W.scene.add(group);
  cleanup.push(() => W.scene.remove(group));
  const slab = M.board("wood", 0.9);
  slab.position.y = T.BOARD_Y;
  group.add(slab);
  const cast = {}, seat = async (name, at) => {
    const s = W.FRIEND_SEATS[name], p = cast[name] = await People.person(name, "sit", at);
    p.root.position.set(s.pos[0] - Math.sin(s.turn) * SIT.back, SIT.y, s.pos[2] - Math.cos(s.turn) * SIT.back);
    p.root.rotation.y = s.turn;
    group.add(p.root);
    cleanup.push(() => p.dispose());
  };
  await seat("tobias", 2); await seat("ines", 8); await seat("wren", 5);
  const { ines, wren, tobias } = cast, you = V(0, 1.3, 1.05), middle = V(0, 0.82, 0.05);
  const headOf = (p) => () => p.bones.Head.getWorldPosition(new THREE.Vector3());
  ines.look = middle; wren.look = middle; tobias.look = headOf(ines);
  Object.assign(W.rig, { fov: 52, manual: false, sway: true });
  W.rig.pos.set(0, 1.34, 1.16);
  W.rig.look.set(0, 0.98, -0.4);
  W.lights.cold.intensity = 5;
  W.lights.hemi.intensity = 0.8;
  A.scene({ rain: 0.34 });
  const sky = async () => { while (!gone() && group.parent) { await lightning((k) => { P.window.state.flash = k; W.lights.cold.intensity = 5 + k * 16; }, 0.2); await wait(9 + Math.random() * 10); } };
  sky();
  // your eyes follow whoever speaks, slowly
  const eyes = W.rig.look.clone(), target = eyes.clone(), lens = { fov: 52, to: 52 };
  const stopEyes = W.onFrame((dt) => {
    if (gone() || !group.parent) return stopEyes();
    const k = 1 - Math.exp(-2.1 * dt);
    eyes.lerp(target, k);
    lens.fov += (lens.to - lens.fov) * k * 0.7;
    W.rig.look.copy(eyes);
    W.rig.fov = lens.fov;
  });
  const see = (v, fov = 46) => { target.copy(v); lens.to = fov; };
  await fade(0, 2.5);

  const spots = { Ines: V(0.62, 1.03, -0.12), Tobias: V(-0.62, 1.05, -0.1), Wren: V(-0.42, 1.0, -0.6) };
  const three = [ines, wren, tobias], byName = { Ines: ines, Tobias: tobias, Wren: wren };
  let left = false, away = null;
  for (const l of D.PROLOGUE) {
    if (gone()) return;
    if (l.act === "throw") break;
    const who = byName[l.who];
    for (const p of three) { p.calm = p === who ? 1 : 0.35; if (p !== who && !(p === ines && left)) p.look = left && who === ines ? V(-3, 1.3, -0.4) : headOf(who); }
    if (!l.far) see(spots[l.who]);
    if (l.act === "reach") {
      // he picks the die up and shakes it
      see(V(-0.34, 0.92, 0.0), 42);
      tobias.look = () => die.getWorldPosition(new THREE.Vector3());
      tobias.reach = V(die.position.x, T.TOP + 0.075, die.position.z);
      (async () => {
        await wait(1.15);
        tobias.gripTo = 1;
        A.play("woodhit1", { gain: 0.12, pos: [-0.3, 0.8, 0.1] });
        const palm = new THREE.Vector3(), up = tobias.reach.clone();
        const held = W.onFrame((dt) => { if (gone() || tobias.thrown) return held(); die.position.lerp(tobias.palm(palm), Math.min(1, dt * 16)); });
        await tween(1, (k) => { tobias.reach = V(up.x + 0.06 * k, up.y + 0.17 * k, up.z + 0.04 * k); });
        const base = tobias.reach.clone();
        tobias.haste = 14;
        for (let i = 0; i < 3; i++) A.play("dice" + (1 + (i % 4)), { gain: 0.16, rate: 1.5, delay: i * 0.28, dur: 0.2, pos: [-0.3, 1, 0.1] });
        await tween(1.1, (k) => { if (!tobias.thrown) { tobias.reach = V(base.x + Math.sin(k * 40) * 0.018, base.y + Math.cos(k * 47) * 0.014, base.z); die.rotation.set(k * 21, k * 17, k * 9); } }, (k) => k);
      })();
      await wait(0.4);
    }
    if (l.act === "leaves") {
      // she gets up, comes round behind you and goes out into the hall
      ines.look = null;
      ines.calm = 0.8;
      ines.play("stand", 1.3, 1);
      const from = ines.root.position.clone(), turn = ines.root.rotation.y;
      A.play("creak", { gain: 0.2, pos: [1, 0.5, 0] });
      tween(1.4, (k) => { ines.root.position.set(from.x + 0.02 * k, SIT.y * (1 - k), from.z + 0.1 * k); ines.root.rotation.y = turn + 0.9 * k; });
      see(V(0.72, 1.32, 0.05), 50);
      const line = say(l);
      await wait(1.5);
      left = true;
      let n = 0;
      away = ines.walk([[1.05, 0.55], [1.0, 1.35], [0.45, 1.85], [-0.75, 1.75], [-1.65, 0.75], [-2.35, -0.28], [-3.5, -0.4], [-4.6, -0.35]], { speed: 1.18, onStep: (at) => A.play("step" + (1 + (n++ % 4)), { gain: 0.3, pos: [at.x, 0.1, at.z] }) });
      wren.look = tobias.look = headOf(ines);
      await line;
      await wait(1.1);
      see(V(-1.5, 1.2, 0.2), 54);
      await wait(1.4);
      see(V(-2.4, 1.2, -0.35), 44);
      await away;
      ines.root.visible = false;
    } else await say(l, l.act ? 4.5 : undefined);
    if (l.act === "handle") {
      for (const [n, delay] of [["lock", 0], ["metal1", 0.45], ["lock", 0.9]]) A.play(n, { gain: 0.3, pos: [-5, 1, -0.3], low: 900, delay });
      await wait(1.2);
    }
  }
  if (gone()) return;
  // the die leaves the hand, the lamp sinks while it is still turning, she is cut off
  const last = D.PROLOGUE.find((l) => l.act === "throw");
  see(V(-0.02, 0.84, 0.05), 38);
  wren.look = tobias.look = () => die.getWorldPosition(new THREE.Vector3());
  tobias.haste = 9;
  tobias.reach = V(-0.42, 1.06, 0.16);
  await wait(0.35);
  tobias.haste = 16;
  tobias.reach = V(-0.14, 0.99, 0.09);
  await wait(0.2);
  tobias.thrown = true;
  tobias.gripTo = 0;
  const fall = T.flight(die, 4, V(0.06, 0, 0.05), { from: die.position.clone(), power: 0.8 });
  wait(0.5).then(() => { tobias.haste = 3; tobias.reach = null; });
  await wait(0.5);
  say(last, 9);
  await tween(1.8, (k) => { W.lights.level = 1 - k; W.lights.cold.intensity = 5 * (1 - k); W.lights.hemi.intensity = 0.8 - 0.45 * k; });
  await fall;
  if (gone()) return;
  U.layers.lines.textContent = "";
  W.uniforms().black.value = 1;
  P.window.state.flash = 0;
  A.scene({});

  // black: something is dragged along the hall floor, towards you
  await wait(1.2);
  for (let i = 0; i < 4; i++) {
    A.play(i % 2 ? "noise_02" : "noise_01", { gain: 0.25 + i * 0.14, rate: 0.55, low: 700 + i * 300, pos: [-6 + i * 1.6, 0.1, -0.3 + i * 0.2], dur: 1.4 });
    await wait(1.7);
  }
  await wait(1);
  for (const text of D.AFTER) { if (gone()) return; await U.line(text, { cls: "talk", hold: 2.6 }); await wait(0.6); }
  if (gone()) return;
  W.scene.remove(group);
  for (const p of three) p.dispose();
  setTable();
  T.restDie();
  T.T.board.visible = T.T.side.visible = true;
  await darkRoom(meta);
}

/** Four long scratches from the front door back to the table. */
function scratches(group) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x7a5a3c, transparent: true, opacity: 0.36, depthWrite: false });
  for (let i = 0; i < 4; i++) {
    const z = -0.5 + i * 0.09;
    const pts = [[outer.end + 0.2, z], [-4.6, z + 0.05], [-2.7, z - 0.02], [-1.55, z + 0.25 + i * 0.02], [-0.85, 0.3 + i * 0.1]];
    for (let j = 0; j + 1 < pts.length; j++) {
      const [ax, az] = pts[j], [bx, bz] = pts[j + 1];
      const line = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(bx - ax, bz - az), 0.012 + (i % 2) * 0.006), mat);
      line.rotation.set(-Math.PI / 2, 0, Math.atan2(-(bz - az), bx - ax));
      line.position.set((ax + bx) / 2, 0.003 + i * 0.0002, (az + bz) / 2);
      group.add(line);
    }
  }
}

async function darkRoom(meta) {
  const group = new THREE.Group();
  W.scene.add(group);
  cleanup.push(() => W.scene.remove(group));
  chairs(0.3);
  scratches(group);
  const at = V(-3.5, 1.05, 0.36);
  const lantern = model("Lantern_01", { h: 0.3 });
  lantern.position.set(at.x, 0.92, at.z);
  const ember = mesh(new THREE.SphereGeometry(0.016, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffc070 }), at.x, 1.05, at.z, false);
  const glow = W.lightLantern(lantern, 0.3);
  glow.material.depthTest = true;
  glow.position.copy(ember.position);
  group.add(lantern, ember, glow);
  P.window.state.rain = 0;

  begin(-0.75, 1.75, 0.75);
  face(V(-2.5, 1.35, -0.7));
  onFoot(false);
  W.lights.lantern.position.set(at.x, 1.2, 0.2);
  W.lights.lanternLevel = 1.8;
  if (R.hint(meta, "lantern")) U.hint(D.HINTS.lantern);
  let tick = 0, lit = false, waited = 0;
  every((dt) => {
    if (lit) return false;
    waited += dt;
    if ((tick -= dt) <= 0) { tick = 1.4; A.play("tick1", { gain: waited > 90 ? 0.9 : 0.4, rate: 0.6, pos: at.toArray() }); }
  });
  let knocked = 0;
  thing({ at: V(outer.end + 0.15, 1.2, -0.3), label: H.door, fn: async () => { const i = knocked++ % D.DOOR_LINES.length; if (i === 2) A.knocks(2, { pos: [outer.end, 1.2, -0.3], gain: 0.4 }); await U.line(D.DOOR_LINES[i]); } });
  await fade(0, 2.5);

  await new Promise((resolve) => {
    const t = thing({ at, label: H.takeLantern, reach: 1.9, fn: () => {
      lit = true;
      drop(t);
      group.remove(lantern, ember, glow);
      onFoot(true);
      A.play("switch", { gain: 0.35 });
      resolve();
    } });
  });
  await toChair(meta);
  await sitDown();
  chairs(0);
  P.window.state.rain = 1;
  W.scene.remove(group);
}

// ---------- after a loss ----------
/** The view sinks to the table's edge, the lamp goes out, a door closes. */
export async function sink() {
  if (G.auto) return;
  A.scene({});
  U.unpinAll();
  await W.camTo([0, 0.87, 0.78], [0, 0.82, -0.4], 2.2, 50);
  await tween(1.4, (k) => (W.lights.level = 1 - k));
  T.lampOn(false);
  A.play("doorclose", { gain: 0.45, pos: [-3, 1, -0.3], low: 900 });
  await fade(1, 0.8);
  await wait(1.2);
}

/** The pencil marks on the doorframe, and a notch cut for everything bought. */
function frameTexture(meta) {
  return canvasTex(256, 1024, (g) => {
    g.fillStyle = "#8a6440"; g.fillRect(0, 0, 256, 1024);
    g.strokeStyle = "#5c3f24"; g.lineWidth = 2;
    for (let x = 14; x < 256; x += 26) { g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x - 9, 340, x + 11, 700, x - 3, 1024); g.stroke(); }
    g.font = "30px 'IM Fell', Georgia, serif";
    g.fillStyle = g.strokeStyle = "#2b2b30";
    g.lineWidth = 3;
    for (const [y, t] of [[800, "6"], [690, "8"], [590, "10"], [490, "12"], [400, "14"], [330, "16"]]) { g.beginPath(); g.moveTo(20, y); g.lineTo(96, y); g.stroke(); g.fillText(t, 108, y + 9); }
    let i = 0;
    for (const [id, level] of Object.entries(meta.upgrades)) for (let k = 0; k < level; k++, i++) {
      const y = 70 + ((i * 137) % 900), x = 24 + ((i * 53) % 60);
      g.strokeStyle = "#2a1606"; g.lineWidth = 9;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 130, y + ((i % 5) - 2) * 5); g.stroke();
      g.strokeStyle = "#e3c596"; g.lineWidth = 2.5; g.stroke();
    }
  });
}

/** Standing inside the front door, lantern in hand. line: what you are told. Ends at your chair. */
export async function wake(meta, line, got, commit) {
  if (G.auto) { R.hint(meta, "marks"); return; }
  setOuter(0);
  W.uniforms().black.value = 1;
  P.tall.visible = true;
  T.T.board.visible = T.T.side.visible = false;
  A.scene({ drone1: 0.06 });
  const group = new THREE.Group();
  W.scene.add(group);
  cleanup.push(() => W.scene.remove(group));
  scratches(group);
  const x = outer.end + 0.14;
  const plank = mesh(new THREE.PlaneGeometry(0.3, 1.8), new THREE.MeshStandardMaterial({ map: frameTexture(meta), roughness: 0.85, emissive: 0x20140a }), x, 1.05, 0.44, false);
  plank.rotation.y = Math.PI / 2;
  group.add(plank, mesh(new THREE.BoxGeometry(0.04, 1.86, 0.03), plain(0x6b4a2e), x, 1.05, 0.61));
  // facing down the hall, the doorframe at your left hand
  begin(outer.end + 1.15, -0.25, -Math.PI / 2);
  onFoot(true);
  face(V(outer.end + 2.6, 1.25, -0.3));
  A.play("wet1", { gain: 0.3 });
  A.play("water", { gain: 0.14, dur: 2.5 });
  await fade(0, 2);
  if (line) U.line(line, { hold: 6 });

  let sit;
  const seated = new Promise((r) => (sit = r));
  const open = async () => {
    R.hint(meta, "marks");
    stand();
    walk.on = false;
    const again = await Screens.doorframe(meta, got, () => { plank.material.map = frameTexture(meta); commit(); });
    if (again === "again") return sit();
    walk.on = true;
    dom.hidden = false;
  };
  thing({ at: V(x, 1.2, 0.44), label: H.frame, reach: 1.9, fn: open });
  const again = U.button(D.UI.again, () => sit(), "tagbtn walk__again");
  dom.extra.append(again);
  let told = false;
  every(() => {
    if (told || !walk.on) return;
    if (walk.pos.x < outer.end + 2.5 && R.hint(meta, "marks")) { told = true; U.hint(D.HINTS.marks); }
  });
  toChair(meta).then(() => sit());
  await seated;
  await sitDown();
  T.T.board.visible = T.T.side.visible = true;
}

// ---------- the three visits ----------
const SPOTS = [
  [[-3.2, 0.93, 0.34], [-4.86, 0.67, -4.55], [-3.45, 0.96, -2.0], [-7.0, 0.87, 1.9], [-6.0, 0.62, -3.3], [-4.6, 0.05, 3.3]],
  [[-7.0, 0.87, 1.9], [-3.3, 0.93, 0.34], [-6.0, 0.62, -3.5], [-4.6, 0.05, 3.3], [-3.45, 0.96, -2.2], [-7.0, 0.87, 2.85]],
  [[-3.45, 0.93, 0.34], [-7.0, 0.87, 2.0], [-9.6, 0.05, 0.35], [-4.3, 0.55, 2.6], [-6.45, 0.05, -1.7], [-3.6, 0.05, -3.4]],
];
function findProp(id) {
  const g = new THREE.Group(), brass = plain(0xa8853a, { metalness: 0.8, roughness: 0.35 }), wood = plain(0x6b4526, { roughness: 0.55 });
  const add = (w, h, d, m, x = 0, y = h / 2, z = 0) => g.add(mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z));
  const round = (r0, r1, h, m, y) => g.add(mesh(new THREE.CylinderGeometry(r0, r1, h, 20), m, 0, y, 0));
  if (id === "knife") { add(0.13, 0.008, 0.022, plain(0xc6c9cc, { metalness: 0.8, roughness: 0.3, emissive: 0x101214 }), 0.08, 0.008); add(0.09, 0.022, 0.028, wood, -0.03, 0.012); }
  else if (id === "stone") { add(0.15, 0.035, 0.06, plain(0x6f7478, { roughness: 0.9 })); add(0.17, 0.012, 0.08, wood, 0, 0.006); }
  else if (id === "oil") { const glass = plain(0x8a6a1c, { roughness: 0.15, metalness: 0.4, emissive: 0x1c1404 }); round(0.04, 0.045, 0.11, glass, 0.055); round(0.014, 0.022, 0.04, glass, 0.128); round(0.018, 0.018, 0.02, wood, 0.155); }
  else if (id === "keep") { add(0.14, 0.07, 0.1, plain(0x9a7044)); add(0.145, 0.012, 0.105, brass, 0, 0.05); }
  else if (id === "book") { add(0.15, 0.008, 0.2, plain(0x4a1712), 0, 0.004); add(0.14, 0.03, 0.19, plain(0xd8c8a0), 0.004, 0.022); add(0.15, 0.008, 0.2, plain(0x4a1712), 0, 0.04); }
  else if (id === "hat") { const p = plain(0x7a3a34); round(0.14, 0.14, 0.16, p, 0.08); round(0.15, 0.15, 0.035, plain(0xc7b48c), 0.175); }
  else { const s = mesh(new THREE.SphereGeometry(0.06, 14, 10), plain(0x3a2a4a), 0, 0.045, 0); s.scale.y = 0.75; g.add(s); g.add(mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 12), brass, 0, 0.095, 0)); }
  return g;
}
function coat(color) {
  const g = new THREE.Group(), m = plain(color, { roughness: 1 });
  const body = mesh(new THREE.CylinderGeometry(0.1, 0.24, 0.85, 10), m, 0, 0, 0);
  body.scale.z = 0.45;
  const top = mesh(new THREE.SphereGeometry(0.13, 10, 8), m, 0, 0.42, 0);
  top.scale.set(1.2, 0.6, 0.5);
  g.add(body, top, mesh(new THREE.SphereGeometry(0.02, 6, 6), plain(0x8a6a30, { metalness: 0.8 }), 0, 0.55, -0.03));
  return g;
}
/** What makes each visit worse than the last. Nothing here blocks the way. */
function dress(n, g) {
  const put = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  const chair = () => model("dining_chair_02", { h: 0.97 });
  const movable = [put(chair(), outer.end + 0.6, 0, -0.95, n ? -Math.PI / 2 : 0.3)];
  if (n >= 1) {
    [-3.1, -3.7, -5.55, -6.2].forEach((x, i) => movable.push(put(coat(i % 2 ? 0x2c3230 : 0x3a322a), x, 0.85, -1.17)));
    for (const [x, z, ry] of [[-6.8, 1.3, -Math.PI / 2], [-4.0, 3.2, Math.PI / 2]]) movable.push(put(chair(), x, 0, z, ry));
  }
  if (n === 2) {
    put(model("round_wooden_table_01", { max: 0.9 }), -5.6, 0, 2.4);
    for (let i = 0; i < 3; i++) put(chair(), -5.6 + Math.sin(i * 2.1) * 0.65, 0, 2.4 + Math.cos(i * 2.1) * 0.65, i * 2.1 + Math.PI);
    put(model("WoodenChair_01", { h: 1.95 }), -4.6, 0.25, -2.2, 0.4).rotation.z = Math.PI / 2;
    const clock = put(model("vintage_grandfather_clock_01", { h: 1.8 }), -6.4, 1.8, -4.7);
    clock.rotation.z = Math.PI;
    for (let i = 0; i < 3; i++) put(model("fancy_picture_frame_01", { h: 0.42 }), -3.4 - i * 1.3, 1.45, -1.22).rotation.z = i * 0.2 - 0.2;
  }
  return movable;
}

// ---------- paper panels ----------
/** A sheet of paper over the view. build(sheet, close). Resolves with what close() was given. */
function panel(build) {
  const gen = G.gen;
  return new Promise((resolve) => {
    const veil = U.el("div", "veil veil--light"), sheet = U.el("div", "paper sheet");
    const close = (v) => { if (gen !== G.gen || !veil.isConnected) return; veil.remove(); resolve(v); };
    const back = U.button(D.UI.back, () => close(), "tagbtn");
    back.dataset.back = "1";
    veil.append(sheet, back);
    build(sheet, close);
    U.layers.over.append(veil);
    (sheet.querySelector("button") || back).focus({ preventScroll: true });
  });
}
const note = (...lines) => panel((s) => lines.forEach((l) => s.append(typeof l === "string" ? U.el("p", "", l) : l)));
function drawClock(h, m) {
  const c = U.el("canvas", "sheet__pic");
  c.width = c.height = 220;
  c.setAttribute("role", "img");
  c.setAttribute("aria-label", "A clock face at ten past four");
  const x = c.getContext("2d");
  x.fillStyle = "#cdb88c"; x.fillRect(0, 0, 220, 220);
  x.strokeStyle = x.fillStyle = "#2a190a";
  x.lineWidth = 6; x.beginPath(); x.arc(110, 110, 86, 0, 7); x.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; x.beginPath(); x.arc(110 + Math.sin(a) * 72, 110 - Math.cos(a) * 72, i % 3 ? 3 : 5, 0, 7); x.fill(); }
  const hand = (a, len, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(110, 110); x.lineTo(110 + Math.sin(a) * len, 110 - Math.cos(a) * len); x.stroke(); };
  hand(((h + m / 60) / 12) * Math.PI * 2, 44, 8);
  hand((m / 60) * Math.PI * 2, 68, 4);
  return c;
}
function drawMirror() {
  const c = U.el("canvas", "sheet__pic sheet__pic--wide");
  c.width = 320; c.height = 200;
  c.setAttribute("role", "img");
  c.setAttribute("aria-label", H.mirrorText);
  const x = c.getContext("2d");
  x.fillStyle = "#39434a"; x.fillRect(0, 0, 320, 200);
  x.fillStyle = "#171c20"; x.fillRect(0, 130, 320, 70);
  x.fillStyle = "#0a0c0e";
  for (const bx of [20, 220]) { x.fillRect(bx, 120, 82, 36); x.fillRect(bx, 92, 10, 40); }
  x.strokeStyle = "#c9b58c"; x.lineWidth = 4;
  x.beginPath(); x.moveTo(146, 70); x.lineTo(146, 134); x.lineTo(182, 134); x.moveTo(146, 134); x.lineTo(146, 164); x.moveTo(182, 134); x.lineTo(182, 164); x.stroke();
  x.beginPath(); x.arc(164, 128, 44, 0.9, 2.25); x.stroke();
  return c;
}

/** One per visit: the clock, the telephone, the mirror. done() once, when solved. */
const PUZZLES = [
  function clock(g, done) {
    const c = model("vintage_grandfather_clock_01", { h: 2.0 });
    c.position.set(-5.9, 0, 0.46);
    c.rotation.y = Math.PI;
    g.add(c);
    const hour = c.getObjectByName("vintage_grandfather_clock_01_HourHand"), minute = c.getObjectByName("vintage_grandfather_clock_01_MinuteHand");
    const time = { h: 11, m: 0 }, [H0, M0] = D.PUZZLES.clock.answer;
    const show = () => {
      if (hour) hour.rotation.z = -((time.h % 12) + time.m / 60) * (Math.PI / 6) + 0.83;
      if (minute) minute.rotation.z = -(time.m / 60) * Math.PI * 2 - 2.55;
    };
    show();
    const things = [
      thing({ at: V(-5.16, 0.8, -4.6), label: H.photo, fn: () => note(H.photoText, drawClock(H0, M0)) }),
      thing({ at: V(-5.9, 1.6, 0.35), label: H.setClock, fn: async () => {
        const open = await panel((sheet, close) => {
          const face = U.el("p", "sheet__big");
          const check = () => {
            show();
            face.textContent = `${time.h}:${String(time.m).padStart(2, "0")}`;
            if (time.h === H0 && time.m === M0) wait(0.6).then(() => close(true));
          };
          const row = U.el("div", "sheet__row");
          row.append(U.button(H.hour, () => { time.h = (time.h % 12) + 1; A.play("tick3", { gain: 0.35 }); check(); }), U.button(H.minute, () => { time.m = (time.m + 5) % 60; A.play("tick3", { gain: 0.35 }); check(); }));
          sheet.append(face, row);
          check();
        });
        if (!open) return;
        A.play("unlock", { gain: 0.45, pos: [-5.9, 1, 0.4] });
        await U.line(H.caseOpens);
        await done(things);
      } }),
    ];
  },
  function phone(g, done) {
    const answer = D.PUZZLES.phone.answer;
    const set = model("korean_public_payphone_01", { h: 0.72 });
    set.position.set(outer.end + 0.22, 0.9, 0.42);
    set.rotation.y = Math.PI / 2;
    g.add(set, box(0.4, 0.9, 0.34, surface("wood_cabinet_worn_long", 0x9a7a62), outer.end + 0.25, 0.45, 0.42));
    // the number, scratched by the study door for those who cannot hear the wall
    const marks = canvasTex(256, 96, (x) => { x.strokeStyle = "#e6dcc4"; x.lineWidth = 5; let px = 20; for (const n of answer) { for (let i = 0; i < +n; i++, px += 18) { x.beginPath(); x.moveTo(px, 20); x.lineTo(px + 5, 76); x.stroke(); } px += 28; } });
    const scratch = mesh(new THREE.PlaneGeometry(0.4, 0.15), new THREE.MeshBasicMaterial({ map: marks, transparent: true, opacity: 0.6 }), -4.8, 1.35, 0.645, false);
    scratch.rotation.y = Math.PI;
    g.add(scratch);
    let t = 3, solved = false;
    every((dt) => {
      if (solved) return false;
      if (!walk.on || (t -= dt) > 0) return;
      t = 11;
      let delay = 0;
      for (const n of answer) { A.knocks(+n, { pos: [-4.8, 1.2, 0.9], muffled: true, gap: 0.42, delay }); delay += +n * 0.42 + 1.1; }
    });
    const at = V(outer.end + 0.25, 1.25, 0.42);
    const things = [
      thing({ at: V(-4.8, 1.35, 0.62), label: H.tally, fn: () => U.line(H.tallyText, { hold: 6 }) }),
      thing({ at, label: H.phone, reach: 2, fn: async () => {
        const ok = await panel((sheet, close) => {
          const shown = U.el("p", "sheet__big", "· · ·");
          let dialled = "";
          const pad = U.el("div", "sheet__dial");
          for (const d of "1234567890") pad.append(U.button(d, () => {
            dialled = (dialled + d).slice(-answer.length);
            shown.textContent = dialled;
            A.play("switch", { gain: 0.25, rate: 0.8 + Number(d) * 0.05 });
            if (dialled === answer) wait(0.5).then(() => close(true));
          }));
          sheet.append(shown, pad);
        });
        if (!ok) return;
        solved = true;
        A.play("keys", { gain: 0.25, pos: at.toArray() });
        await U.line(H.coin);
        await done(things);
      } }),
    ];
  },
  function mirror(g, done) {
    const there = thing({ at: V(-4.8, 1.0, -3.9), label: H.stand, hidden: true, reach: 1.4, fn: async () => {
      A.play("creak", { gain: 0.4, dur: 3 });
      await U.line(H.stood, { hold: 4 });
      await done(things);
    } });
    const things = [there, thing({ at: V(-6.65, 1.3, -2.2), label: H.mirror, fn: async () => { await note(H.mirrorText, drawMirror()); there.hidden = false; } })];
  },
];

/** A decision that needs the table (a cut, a sharpening, something to keep): back to it, then to where you stood. */
async function atTheTable(run, commit) {
  const from = { pos: walk.pos.clone(), yaw: walk.yaw, pitch: walk.pitch };
  stand();
  held.visible = false;
  lampOn(true);
  W.lights.lanternLevel = 0;
  W.lights.hemi.intensity = 0.35;
  T.syncBoard();
  T.syncSide();
  T.frameBoard(0);
  await fade(0, 0.3);
  while (run.pending.length) await C.resolve(run.pending[0], commit);
  T.T.props.clear();
  walk.pos.copy(from.pos);
  Object.assign(walk, { yaw: from.yaw, pitch: from.pitch, on: true });
  onFoot(true);
  W.rig.fov = 62;
  dom.hidden = false;
}

/** run.house, from wherever the save left it. Ends by leaving for the next board. */
export async function visit(run, commit) {
  if (G.auto) return C.walkHouse(commit);
  const h = run.house, n = h.visit, gen = G.gen;
  const meta = T.meta();
  W.uniforms().black.value = 1;
  setOuter(n);
  P.tall.visible = true;
  A.scene({ rain: 0.14, ["drone" + (n + 1)]: 0.06 });
  const group = new THREE.Group();
  W.scene.add(group);
  cleanup.push(() => W.scene.remove(group));
  begin(-0.75, 1.75, 0.75);
  face(V(-2.4, 1.35, -0.8));
  const full = Math.max(D.LAMP_USES, h.uses + h.taken.length);
  const level = () => (h.uses > 0 ? 1.2 + 3.6 * (h.uses / full) : 0.3);
  const lamp = () => {
    const k = h.uses / full;
    halo.scale.setScalar(h.uses > 0 ? 0.05 + 0.07 * k : 0.025);
    held.userData.flame.scale.set(1, h.uses > 0 ? 0.8 + 1.4 * k : 0.5, 1);
    W.lights.lanternLevel = level();
  };
  onFoot(true, level());
  lamp();
  outer.bedDoor.set(1.7);
  outer.studyDoor.set(1.7);
  const movable = dress(n, group);
  unwatched(movable, n);

  D.VISITS[n].forEach((id, i) => {
    if (h.taken.includes(id)) return;
    const p = findProp(id);
    p.position.set(...SPOTS[n][i % 6]);
    group.add(p);
    const t = thing({ at: p.position.clone().setY(p.position.y + 0.08), label: D.FINDS[id].name, fn: async () => {
      if (h.uses <= 0) return U.line(D.TEXT.sitDown);
      const events = R.takeFind(run, id);
      if (!h.taken.includes(id)) return;
      drop(t);
      group.remove(p);
      A.play("paper3", { gain: 0.3 });
      commit();
      U.line(D.FINDS[id].name + ".", { hold: 2.5 });
      if (run.pending.length) await atTheTable(run, commit);
      await C.announce(events);
      lamp();
      if (h.uses <= 0) { A.play("air1", { gain: 0.3 }); await U.line(D.TEXT.sitDown); }
    } });
  });

  const puzzle = R.PUZZLE_IDS[n];
  if (!h.solved && !run.puzzles[puzzle]) {
    PUZZLES[n](group, async (things) => {
      things.forEach(drop);
      const events = R.solvePuzzle(run);
      commit();
      if (events.length) await note(...events.map((e) => e.text));
      A.play("paper2", { gain: 0.3 });
    });
  }

  let leave;
  const left = new Promise((r) => (leave = r));
  thing({ at: SEAT_AT, label: H.sit, reach: 2, fn: () => leave() });
  let knock = 6;
  every((dt) => {
    if (h.uses > 0 || !walk.on) return;
    if (walk.pos.x < -2.5 && (knock -= dt) <= 0) { knock = 11; A.knocks(3, { pos: [0, 0.75, 0.3], gap: 0.5, gain: 0.4 }); }
  });
  await fade(0, 1.2);
  if (R.hint(meta, "house")) U.hint(D.HINTS.house);
  await left;
  if (gen !== G.gen) return;
  await sitDown();
  discard();
  const act = run.act;
  R.leaveHouse(run);
  commit();
  await U.line(D.TEXT.act[Math.min(2, act)]);
}

/** While nobody looks, one thing comes a little further into the hall or turns. Never under reduced motion. */
function unwatched(list, n) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4();
  let t = 9, moved = 0;
  every((dt) => {
    if (!walk.on || (t -= dt) > 0) return;
    frustum.setFromProjectionMatrix(pm.multiplyMatrices(W.camera.projectionMatrix, W.camera.matrixWorldInverse));
    const o = list[Math.floor(Math.random() * list.length)];
    const c = o.position.clone().setY(1);
    if (c.distanceTo(walk.pos) < 1.4 || frustum.intersectsSphere(new THREE.Sphere(c, 0.6))) { t = 1; return; }
    o.rotation.y += 0.25 + n * 0.2;
    if (o.position.z < -0.9 && o.position.y === 0) o.position.z += 0.06 * (n + 1);
    A.play("creak", { gain: 0.14, pos: o.position.toArray(), dur: 1.4 });
    t = 16 - n * 4;
    if (++moved >= 2 + n * 2) return false;
  });
}
