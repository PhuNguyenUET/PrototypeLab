// On foot: walking and looking, the opening at the table, the dark after it, waking at the front door,
// and the three visits between boards. No markers, arrows or objective line: a small word on what you look at.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as U from "./ui.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import * as Film from "./film.js";
import * as Opening from "./opening.js";
import * as T from "./table.js";
import * as C from "./choices.js";
import * as Night from "./night.js";
import * as Relics from "./relics.js";
import { onShelf, fill as fillShelf } from "./oldroom.js";
import * as Feet from "./feet.js";
import { FROM } from "./girl.js";
import { haunt } from "./haunt.js";
import { flame } from "./stage.js";
import { candle } from "./things.js";

const { THREE, G, mesh, plain, box, surface, model, canvasTex, tween, wait } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const EYE = 1.55, H = D.HOUSE;
const SEAT_AT = V(0, 0.8, 1.12);

let P, held, halo, dom = null, outer = null, outerKey = "", cleanup = [];
// space: a place of the changed house (night.js) you are in instead of the parlour and the hall:
// { colliders, eye(x, z), warp(camera), step: a sound, glow: how bright the lantern is }
export const walk = { on: false, pos: V(0, EYE, 0), yaw: 0, pitch: 0, keys: Feet.down, things: [], near: null, step: 0, space: null, moving: 0 };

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
  // the house is awake while you walk through the parlour too
  const around = haunt(walk, () => (walk.on && !walk.space ? { id: "parlour" } : null));
  W.onFrame((dt) => { if (walk.on && !walk.space) around(dt); });

  dom = U.el("div", "walk");
  dom.hidden = true;
  const dot = U.el("i", "walk__dot"), prompt = U.el("p", "walk__prompt"), keys = U.el("p", "walk__keys", "W A S D to walk · click, then the mouse to look · E to use");
  const extra = U.el("div", "walk__extra");
  dom.append(dot, prompt, keys, extra);
  Object.assign(dom, { prompt, keys, extra });
  U.root.append(dom);

  W.onFrame(update);
  let drag = null;
  W.canvas.addEventListener("pointerdown", (e) => {
    if (!walk.on) return;
    // the click that only takes hold of the mouse doesn't also use what you look at
    drag = { x: e.clientX, y: e.clientY, moved: 0, takes: e.pointerType === "mouse" && !mouse.never && !document.pointerLockElement };
    take(true);
  });
  // let go of by Esc: it stays free until a click. Let go of for something to read or press: it comes back by itself
  document.addEventListener("pointerlockchange", watch);
  addEventListener("pointerup", (e) => {
    if (walk.on && drag && !drag.takes && drag.moved < 6 && e.target === W.canvas && walk.near && !walk.near.mute) use(walk.near);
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
// the mouse while you walk. held: you had it for looking around when it was last let go of, never: this browser didn't give it when you clicked
const mouse = { held: false, asked: false, never: false, had: false };
/** Sees that it was given or let go of, whoever notices first: the browser's word for it or the next frame. */
function watch() {
  const has = document.pointerLockElement === W.canvas;
  if (has === mouse.had) return;
  mouse.had = has; mouse.asked = false;
  if (has) Object.assign(mouse, { held: true, never: false });
  else if (walk.on && !busy()) mouse.held = false;
}
function take(click = false) {
  if (document.pointerLockElement) return;
  mouse.asked = true;
  try { W.canvas.requestPointerLock?.()?.catch?.(() => { if (click) mouse.never = true; }); } catch {}
}
const busy = () => !!U.layers.over.firstElementChild || !!U.layers.screen.firstElementChild || !!document.getElementById("settings")?.open;

export function key(e) {
  if (e.key === " ") return U.skipLine();
  if (walk.on && mouse.held && !busy()) take(); // a browser that only gives it for a key or a click
  if (Feet.press(e) === "e" && walk.near && !walk.near.mute) use(walk.near);
}

// ---------- walking ----------
const solids = () => (walk.space ? [walk.space.colliders] : [P.colliders, outer.colliders]);
const inWall = (p, r) => solids().some((list) => list.some((c) => !c.off && (c.r !== undefined ? Math.hypot(p.x - c.x, p.z - c.z) < c.r + r : p.x > c.x0 - r && p.x < c.x1 + r && p.z > c.z0 - r && p.z < c.z1 + r)));
let drawn = 1; // how far out you hold the lantern: 1, or less where there is no room
/** After the camera is where it should be: the lantern in your hand, and its light. */
function carry(cam) {
  if (!held.visible) return;
  const q = cam.quaternion, swing = walk.moving ? Math.sin(G.time * 5.5) * 0.012 : 0;
  // close to a wall it is drawn in to you, and as much smaller as it is nearer: it looks the same, and its light stays on this side
  const lamp = walk.space ? V(0.19 + swing, -0.13, -0.36) : V(0.12, -0.08, -0.3), spot = V(0, 0, 0);
  let near = 0.35; // from you outwards, up to the first thing in the way: some walls are thinner than your arm is long
  while (near < 1 && !inWall(spot.copy(lamp).multiplyScalar(near + 0.05).applyQuaternion(q).add(cam.position), 0.08)) near = Math.min(1, near + 0.05);
  drawn = near < drawn ? near : Math.min(near, drawn + 0.03);
  held.userData.full ??= held.scale.x;
  held.scale.setScalar(held.userData.full * drawn);
  held.position.copy(cam.position).add(V(0.23 + swing, -0.29 + Math.abs(swing) * 0.5, -0.47).multiplyScalar(drawn).applyQuaternion(q));
  held.quaternion.copy(q);
  const light = walk.space ? W.lights.stage : W.lights.lantern;
  light.userData.air = 0.3; // so near your eyes, its smoke would be all you see
  light.position.copy(cam.position).add(lamp.multiplyScalar(drawn).applyQuaternion(q));
  light.intensity *= 0.4 + 0.6 * drawn; // nearer to the wall it needs less, but the room stays as light as it was
}
function blocked(x, z) {
  const r = 0.2;
  for (const list of solids()) for (const c of list) {
    if (c.r !== undefined ? !c.off && Math.hypot(x - c.x, z - c.z) < c.r + r : !c.off && x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) return true;
  }
  return false;
}
function update(dt) {
  watch();
  dom.extra.hidden = !walk.on; // no way out in the middle of a scene
  if (!walk.on) { prompt(null); return; }
  const ui = busy();
  if (document.pointerLockElement && ui) document.exitPointerLock();
  else if (mouse.held && !mouse.asked && !ui) take();
  Feet.step();
  const k = walk.keys;
  if (ui) k.clear(); // whatever is let go of meanwhile
  let f = 0, s = 0;
  if (!ui) {
    f = (k.has("w") || k.has("arrowup") ? 1 : 0) - (k.has("s") || k.has("arrowdown") ? 1 : 0);
    s = (k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0);
  }
  if (f || s) {
    const fast = k.has("shift") ? 1.75 : 1, v = ((walk.space?.pace ?? 1.8) * fast * dt) / Math.hypot(f, s);
    const sin = Math.sin(walk.yaw), cos = Math.cos(walk.yaw);
    const dx = (-sin * f + cos * s) * v, dz = (-cos * f - sin * s) * v;
    const trapped = blocked(walk.pos.x, walk.pos.z); // something on top of you: any step is allowed
    if (trapped || !blocked(walk.pos.x + dx, walk.pos.z)) walk.pos.x += dx;
    if (trapped || !blocked(walk.pos.x, walk.pos.z + dz)) walk.pos.z += dz;
    if ((walk.step += dt * fast ** 0.8) > 0.55) { walk.step = 0; if (walk.space?.step) walk.space.step(); else A.play("step" + (1 + Math.floor(Math.random() * 4)), { gain: 0.14 }); }
  }
  walk.moving = f || s ? 1 : 0;
  if (walk.space?.eye) walk.pos.y += (walk.space.eye(walk.pos.x, walk.pos.z) - walk.pos.y) * Math.min(1, dt * 8);
  W.rig.manual = true;
  W.rig.pos.copy(walk.pos);
  if (!G.reducedFlicker) W.rig.pos.y += Math.sin(G.time * 1.1) * 0.004 + (f || s ? Math.sin(G.time * 11) * 0.01 : 0);
  W.rig.yaw = walk.yaw;
  W.rig.pitch = walk.pitch;
  W.rig.after = carry;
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
  prompt(ui ? null : best);
}
/** A wall stands between here and there. The last hand's breadth is left out: things hang on walls. */
function walled(to, x = walk.pos.x, z = walk.pos.z) {
  const dx = to.x - x, dz = to.z - z, l = Math.hypot(dx, dz);
  for (let s = 0.1; s < l - 0.25; s += 0.05) {
    const px = x + (dx * s) / l, pz = z + (dz * s) / l;
    for (const list of solids()) for (const c of list) if (c.wall && px > c.x0 && px < c.x1 && pz > c.z0 && pz < c.z1) return true;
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
/** The name of what is in front of you, and for a find also what it does. */
let shown = "";
function prompt(t) {
  const text = !t ? "" : t.mute ? t.label : `${t.label}  ·  E`, key = text + (t?.effect || "");
  if (key === shown && (!text || dom.prompt.firstChild)) return;
  shown = key;
  dom.prompt.replaceChildren(text);
  dom.prompt.classList.toggle("walk__prompt--find", !!t?.effect);
  if (t?.effect) dom.prompt.append(U.rule(t.effect, "walk__does", "span"));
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
  W.rig.after = null;
}
/** Throw away whatever a scene built, and put the parlour and the lights back. */
export function discard() {
  if (!P) return;
  stand();
  Night.leave();
  walk.things = [];
  dom.extra.textContent = "";
  for (const fn of cleanup.splice(0)) fn();
  held.visible = false;
  W.lights.lanternLevel = 0;
  W.lights.hemi.intensity = 0.35;
  moon(false);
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
/** The moon through the parlour's window, while nothing burns on the table. */
function moon(on) {
  const b = W.lights.beam;
  if (!b) return;
  if (on) { b.position.set(4.5, 3.1, -0.75); b.target.position.set(0.7, 0, 0.05); b.angle = 0.26; b.distance = 9; b.userData.air = 0.5; b.userData.rest = 42; }
  else { b.position.copy(FROM); b.target.position.set(0.95, 0, -0.75); b.angle = 0.62; b.distance = 6; b.userData.rest = 0; }
  b.target.updateMatrixWorld();
  b.intensity = b.userData.rest;
}
/** A little light to walk by, and the lantern once you have it. */
function onFoot(lantern, level = 4.6) {
  lampOn(false);
  W.lights.hemi.intensity = lantern ? 1.2 : 1.2;
  moon(true);
  W.lights.cold.intensity = 2.6;
  W.lights.cold.position.set(outer.end + 0.9, 2.1, -0.2);
  held.visible = lantern;
  W.lights.lanternLevel = lantern ? level : 0;
  P.door.set(1.5);
}
/** The same, for the camera alone: the lights are somebody else's. */
async function settle() {
  const from = walk.pos.clone(), look = V(0, 0, -1).applyEuler(new THREE.Euler(walk.pitch, walk.yaw, 0, "YXZ")).add(from);
  stand();
  W.rig.pos.copy(from);
  W.rig.look.copy(look);
  await W.camTo([0, 1.5, 1.0], [0, 0.79, 0.02], 1.5, 48);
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
  moon(false);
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
/** The table, the film of that night, the dark, the lantern, the chair. setTable() lays the board. */
export async function opening(meta, setTable) {
  if (G.auto) { setTable(); return; }
  const gen = G.gen;
  setOuter(0);
  W.uniforms().black.value = 1;
  P.tall.visible = true;
  T.T.board.visible = T.T.side.visible = false;
  cleanup.push(Film.end);
  await Opening.play({ P, outer, chairs });
  if (gen !== G.gen) return;
  setTable();
  T.restDie();
  T.T.die.visible = true;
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
/** You wake inside the front door, and the house is not as it was (night.js). Ends when you sit down. */
export async function wake(meta, told, commit) {
  if (G.auto) return;
  await Night.play(meta, told, commit, { P, settle, walk, begin, stand, fade, every, held, halo, dom, use, cleanup });
}

// ---------- the three visits ----------
/** Where the small finds lie: all of it within a few steps of the door, so that the walk takes half a minute. */
/**
 * Where the finds of this walk lie: anywhere on top of the furniture, somewhere else each time, but never in or under anything and always within reach.
 * more: what stands there only this time. Drawn from the run, so that it is the same again after a reload. Each is { at, candle }.
 */
function scatter(run, n, lie, more) {
  let k = [...lie.join("") + (run.seed ?? "")].reduce((q, c) => (Math.imul(q, 31) + c.charCodeAt(0)) >>> 0, n + 7);
  const rnd = () => { k = (k + 0x6d2b79f5) >>> 0; let t = Math.imul(k ^ (k >>> 15), 1 | k); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const soft = [outer.bed, outer.studyChair, P.rocking]; // no candle on these: it stands on the floor in front
  const pieces = [outer.commode, outer.bed, outer.nightstand, outer.bedCommode, outer.desk, outer.studyChair, P.rocking, P.stand, ...more];
  const things = [...pieces, outer.photo, outer.cassette, P.tv].filter(Boolean).map((o) => { o.updateWorldMatrix(true, true); return { o, box: new THREE.Box3().setFromObject(o) }; });
  const ray = Object.assign(new THREE.Raycaster(), { camera: W.camera }), down = V(0, -1, 0);
  const top = (x, z) => { // the first thing under the open air here
    let best = null;
    for (const t of things) {
      if (x < t.box.min.x || x > t.box.max.x || z < t.box.min.z || z > t.box.max.z) continue;
      ray.set(V(x, 2.6, z), down);
      const hit = ray.intersectObject(t.o, true)[0];
      if (hit && (!best || hit.point.y > best.y)) best = { y: hit.point.y, o: t.o };
    }
    return best;
  };
  const flat = (x, z, o, r) => { // the height of a place that is level for r around, or null
    const m = top(x, z);
    if (!m || m.o !== o || m.y < 0.3 || m.y > 1.05) return null;
    for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const e = top(x + dx, z + dz); if (!e || e.o !== o || Math.abs(e.y - m.y) > 0.02) return null; }
    return m.y;
  };
  const stand = (x, z) => { // somewhere to stand in front of it
    for (let i = 0, a = rnd() * 6.3; i < 24; i++, a += 2.4) { const d = 0.5 + (i % 4) * 0.15, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (!blocked(px, pz) && !walled(V(x, 1, z), px, pz)) return [px, pz]; }
    return null;
  };
  const out = [], left = [...things.slice(0, pieces.length)];
  for (let i = left.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [left[i], left[j]] = [left[j], left[i]]; }
  for (const round of [0, 1]) for (const { o, box } of left) {
    if (out.length >= lie.length) break;
    if (box.min.y > 1.2) continue; // it hangs from the ceiling
    for (let i = 0; i < 30; i++) {
      const x = box.min.x + rnd() * (box.max.x - box.min.x), z = box.min.z + rnd() * (box.max.z - box.min.z);
      if (out.some((q) => Math.hypot(q.at.x - x, q.at.z - z) < (round ? 0.35 : 1))) continue;
      const y = flat(x, z, o, 0.075), front = y !== null && stand(x, z);
      if (!front) continue;
      let candle = null;
      if (soft.includes(o)) { const [px, pz] = front, l = Math.hypot(px - x, pz - z); candle = V(px + ((pz - z) / l) * 0.22, 0.002, pz - ((px - x) / l) * 0.22); }
      else for (let j = 0, a = rnd() * 6.3; j < 12 && !candle; j++, a += 0.52) { const cx = x + Math.sin(a) * 0.21, cz = z + Math.cos(a) * 0.21, h = flat(cx, cz, o, 0.045); if (h !== null) candle = V(cx, h, cz); }
      out.push({ at: V(x, y + 0.001, z), candle });
      break;
    }
  }
  while (out.length < lie.length) out.push({ at: V(-3.0 - out.length * 0.35, 0.922, 0.3), candle: null }); // it has never come to this
  return out;
}
/** The two lights that only the table and a fight need are lent to the candles nearest to you. Gives them back with the function it returns. */
function candlelight(fires) {
  const pool = [W.lights.fill, W.lights.back].map((l) => ({ l, was: [l.position.clone(), l.color.clone(), l.distance, l.decay], fire: null, k: 0 }));
  for (const { l } of pool) { l.color.set(0xffb060); l.distance = 4; l.decay = 1.6; }
  let on = true;
  every((dt) => {
    if (!on) return false;
    const near = [...fires].sort((a, b) => a.distanceToSquared(walk.pos) - b.distanceToSquared(walk.pos)).slice(0, 2);
    for (const p of pool) {
      if (p.fire && !near.includes(p.fire)) { p.k -= dt * 3; if (p.k <= 0) p.fire = null; }
      else if (p.fire) p.k = Math.min(1, p.k + dt * 2);
      if (!p.fire) { p.k = 0; p.fire = near.find((f) => !pool.some((q) => q.fire === f)) || null; if (p.fire) p.l.position.copy(p.fire); }
      p.l.intensity = 0.95 * p.k * (G.reducedFlicker ? 1 : 1 + 0.05 * Math.sin(G.time * 4 + p.l.position.x));
    }
  });
  const back = () => { if (!on) return; on = false; for (const { l, was } of pool) { l.position.copy(was[0]); l.color.copy(was[1]); l.distance = was[2]; l.decay = was[3]; } };
  cleanup.push(back);
  return back;
}
/** A small find as it lies there: two or three times its size, so that it can be seen by a lantern. */
function findProp(id) {
  const g = new THREE.Group(), o = Relics.model("s:" + id), size = new THREE.Box3().setFromObject(o).getSize(V(0, 0, 0));
  o.scale.multiplyScalar(0.13 / Math.max(size.x, size.y, size.z));
  g.add(o);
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
    put(model("round_wooden_table_01", { max: 0.9 }), -5.6, 0, 2.4).userData.top = true;
    for (let i = 0; i < 3; i++) put(chair(), -5.6 + Math.sin(i * 2.1) * 0.65, 0, 2.4 + Math.cos(i * 2.1) * 0.65, i * 2.1 + Math.PI);
    put(model("WoodenChair_01", { h: 1.95 }), -4.6, 0.25, -2.2, 0.4).rotation.z = Math.PI / 2;
    const clock = put(model("vintage_grandfather_clock_01", { h: 1.8 }), -6.4, 1.8, -4.7);
    clock.rotation.z = Math.PI;
    [-3.4, -4.02, -5.85].forEach((x, i) => (put(model("fancy_picture_frame_01", { h: 0.42 }), x, 1.45, -1.22).rotation.z = i * 0.2 - 0.2)); // the bedroom door is between the last two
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
      if (hour) hour.rotation.z = -((time.h % 12) + time.m / 60) * (Math.PI / 6) - 0.845;
      if (minute) minute.rotation.z = -(time.m / 60) * Math.PI * 2 - 2.39;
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
        A.play("lock", { gain: 0.25, rate: 0.8, pos: at.toArray() });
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

/** run.house, from wherever the save left it. Ends by leaving for the next board. */
export async function visit(run, commit) {
  if (G.auto) return C.walkHouse(commit);
  const h = run.house, n = h.visit, gen = G.gen;
  const meta = T.meta();
  W.uniforms().black.value = 1;
  setOuter(n);
  P.tall.visible = true;
  A.scene({ rain: 0.13, dull: true, music: "walk" });
  const group = new THREE.Group();
  W.scene.add(group);
  cleanup.push(() => W.scene.remove(group));
  begin(-0.75, 1.75, 0.75);
  face(V(-2.4, 1.35, -0.8));
  // the lamp burns for as long as the walk may take; while you read something, it waits
  const full = D.LAMP + D.LAMP_MORE * (run.up?.lamp || 0);
  let time = Math.min(h.time ?? full, full), out = false;
  const lamp = () => {
    const k = out ? 0 : 0.18 + 0.82 * Math.min(1, time / (full * 0.6)); // the last half of it, it goes down
    halo.scale.setScalar(0.02 + 0.1 * k);
    held.userData.flame.scale.set(1, out ? 0.001 : 0.6 + 1.6 * k, 1);
    W.lights.lanternLevel = 4.8 * k;
  };
  onFoot(true);
  lamp();
  outer.bedDoor.set(1.7);
  outer.studyDoor.set(1.7);
  const movable = dress(n, group);
  unwatched(movable, n);

  const fires = [], lies = scatter(run, n, R.smallFinds(run), group.children.filter((o) => o.userData.top));
  R.smallFinds(run).forEach((id, i) => {
    if (h.taken.includes(id)) return;
    const p = findProp(id);
    const { at, candle: wax } = lies[i];
    if (wax) { // so that it is seen
      const fire = flame(0, 0, 0, 0.05, 0.6, true), c = candle(0.014, fire, { dish: true });
      fire.material.uniforms.own.value = 1;
      c.userData.set(0.07 + 0.02 * ((i + n) % 3));
      c.position.copy(wax);
      cleanup.push(fire.userData.stop);
      group.add(c);
      fires.push(wax.clone().setY(wax.y + 0.27));
    }
    p.position.copy(at);
    p.rotation.y = i * 1.9 + n;
    group.add(p);
    const t = thing({ at: p.position.clone().setY(p.position.y + 0.08), label: D.SMALL[id].name, effect: D.SMALL[id].effect, find: true, fn: async () => {
      if (out) return;
      h.time = time;
      const events = R.takeFind(run, id);
      if (!h.taken.includes(id)) return;
      drop(t);
      group.remove(p);
      A.play("paper3", { gain: 0.3 });
      commit();
      await C.announce(events);
    } });
  });

  const snuff = candlelight(fires);

  // what stands on the shelf can be taken down and looked at
  await fillShelf(P, meta).catch(() => {});
  if (gen !== G.gen) return;
  for (const { g, about, ...t } of onShelf()) thing({ ...t, fn: () => Night.lookAt(g, about, { walk, held, dom }) });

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
  let called = false;
  await fade(0, 1.2);
  if (gen !== G.gen) return;
  if (R.hint(meta, "house")) U.hint(D.HINTS.house);
  every((dt) => {
    if (out) return false;
    if (!walk.on || busy()) return;
    time -= dt;
    lamp();
    if (time < 9 && !called) { called = true; A.knocks(3, { pos: [0, 0.75, 0.3], gap: 0.5, gain: 0.4 }); } // the table wants you back
    if (time > 0) return;
    out = true;
    lamp();
    A.play("air1", { gain: 0.3 });
    leave();
  });
  await left;
  if (gen !== G.gen) return;
  if (out) { // in the dark you find the way by yourself
    walk.on = false;
    await Promise.all([fade(1, 0.9), U.line(D.TEXT.sitDown, { hold: 2 })]);
    if (gen !== G.gen) return;
    walk.pos.set(-0.35, EYE, 1.7);
    face(V(0, 0.8, 0));
    fade(0, 1.4);
  }
  out = true;
  snuff();
  await sitDown();
  discard();
  const act = run.act;
  await T.change(() => { R.leaveHouse(run); commit(); }, () => U.line(D.TEXT.act[Math.min(2, act)], { hold: 4 }));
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
