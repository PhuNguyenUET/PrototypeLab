// The table: lamp, die, bell, the path board and what stands beside it. Also picking with the pointer.
import * as W from "./world.js";
import * as M from "./minis.js";
import * as A from "./audio.js";
import * as U from "./ui.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import { makeDie, makeBell } from "./figures.js";
import * as Dice from "./dice.js";

const { THREE, G, mesh, plain, tween, wait } = W;
export const TOP = 0.768, BOARD_Y = 0.803, SIDE = 0.9;
const DIE_HOME = { board: [0.505, 0.3], fight: [0.5, 0.27] };

export let T = null;
export const run = () => T.ctx.run();
export const meta = () => T.ctx.meta();

export function build(parlour, ctx) {
  const root = new THREE.Group();
  W.scene.add(root);
  T = { root, ctx, parlour, boardKey: "", tiles: {}, sides: {}, zoom: 0, view: "board", handlers: {}, pickables: new Set(), arena: null };

  const lamp = W.model("Lantern_01", { h: 0.3 });
  lamp.position.set(-0.6, TOP, -0.34);
  lamp.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  T.flame = mesh(new THREE.SphereGeometry(0.012, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd394 }), -0.6, TOP + 0.13, -0.34, false);
  T.flame.scale.y = 2.1;
  const glow = W.lightLantern(lamp, 0.3);
  glow.position.copy(T.flame.position);
  T.lamp = [lamp, T.flame, glow];
  T.lampGlass = [];
  lamp.traverse((o) => { if (o.isMesh && /glass/i.test(o.name)) T.lampGlass.push(o.material); });
  root.add(lamp, T.flame, glow);

  T.die = makeDie(0.056);
  T.dieAt = DIE_HOME.board;
  restDie();
  T.bell = makeBell();
  T.bell.position.set(0.53, TOP, 0.09);
  T.bell.visible = false;
  T.board = new THREE.Group();
  T.board.position.y = BOARD_Y;
  T.side = new THREE.Group();
  T.field = new THREE.Group();
  T.props = new THREE.Group();
  root.add(T.die, T.bell, T.board, T.side, T.field, T.props);
  pickable(T.die, { r: 0.05, h: 0.05, y: -0.025, kind: "die" });
  pickable(T.bell, { r: 0.06, h: 0.14, kind: "bell" });
  listen();
  return T;
}
/** The lantern burns as high as the lamp's light. */
W.onFrame(() => { if (!T) return; const k = Math.max(0, Math.min(1, W.lights.level)); T.flame.scale.set(0.4 + 0.6 * k, 2.1 * k + 0.001, 0.4 + 0.6 * k); T.lamp[2].material.opacity = k * k; T.lampGlass.forEach((m) => { m.opacity = 0.04 + 0.18 * k; }); });
export function lampOn(on) { for (const o of T.lamp) o.visible = on; }

// ---------- picking ----------
const hitMat = new THREE.MeshBasicMaterial({ visible: false });
/** Gives an object a plain cylinder to be pointed at. info goes to the handlers. */
export function pickable(obj, { r = 0.05, h = 0.1, y = 0, ...info }) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), hitMat);
  m.position.y = y + h / 2;
  m.userData.pick = { obj, ...info };
  obj.add(m);
  T.pickables.add(m);
  return m;
}
export function unpickable(m) { m?.removeFromParent(); T.pickables.delete(m); }
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function cast(ev) {
  const r = W.canvas.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2);
  W.camera.updateMatrixWorld();
  ray.setFromCamera(ndc, W.camera);
}
const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
export function hitAt(ev) {
  cast(ev);
  const list = [...T.pickables].filter((m) => shown(m.userData.pick.obj));
  for (const m of list) m.updateWorldMatrix(true, false);
  return ray.intersectObjects(list, false)[0]?.object.userData.pick || null;
}
/** Where the pointer's ray meets the level y. */
export function onPlane(ev, y) {
  cast(ev);
  const k = (y - ray.ray.origin.y) / ray.ray.direction.y;
  return k > 0 ? ray.ray.at(k, new THREE.Vector3()) : null;
}
function listen() {
  const c = W.canvas;
  c.addEventListener("pointermove", (ev) => {
    const hit = hitAt(ev);
    c.style.cursor = hit && T.handlers.cursor?.(hit) !== false ? "pointer" : "";
    T.handlers.move?.(hit, ev);
  });
  c.addEventListener("pointerdown", (ev) => { if (ev.button === 0) T.handlers.down?.(hitAt(ev), ev); });
  addEventListener("pointerup", (ev) => { if (ev.button === 0 && T.handlers.up) T.handlers.up(ev.target === c ? hitAt(ev) : null, ev); });
  c.addEventListener("click", (ev) => T.handlers.click?.(hitAt(ev), ev));
  c.addEventListener("contextmenu", (ev) => { ev.preventDefault(); T.handlers.cancel?.(); });
  c.addEventListener("wheel", (ev) => { ev.preventDefault(); T.handlers.wheel?.(Math.sign(ev.deltaY)); }, { passive: false });
  c.addEventListener("pointerleave", () => U.tip(null));
}
export function handle(h) { T.handlers = h || {}; U.tip(null); if (W.canvas) W.canvas.style.cursor = ""; }

// ---------- camera ----------
function pathView() {
  const r = run(), n = r?.nodes[r.pos];
  const sx = n ? n.x * SIDE : 0, sz = n ? n.z * SIDE : 0, k = T.zoom;
  const lx = THREE.MathUtils.lerp(sx * 0.55 + 0.05, 0.04, k), lz = THREE.MathUtils.lerp(sz * 0.45 + 0.03, 0.03, k);
  return { pos: [lx, 1.56, lz + 0.8], look: [lx, 0.79, lz], fov: THREE.MathUtils.lerp(42, 54, k) };
}
export const FIGHT_VIEW = { pos: [0.02, 1.7, 0.98], look: [0.02, 0.825, 0.015], fov: 33 };
export function frameBoard(dur = 0.9) { const v = T.view === "fight" ? FIGHT_VIEW : pathView(); return W.camTo(v.pos, v.look, dur, v.fov); }
export function wheel(dir) { T.zoom = Math.max(0, Math.min(1, T.zoom + dir * 0.34)); frameBoard(0.35); }
export function look(pos, at, fov, dur = 0.8) { return W.camTo(pos, at, dur, fov); }

// ---------- the path board ----------
const xz = (n) => [n.x * SIDE, n.z * SIDE];
export function nodeWorld(id, y = 0.004) { const n = run().nodes[id]; return new THREE.Vector3(n.x * SIDE, BOARD_Y + y, n.z * SIDE); }
const PROP_GATE = ["campfire", "guillotine"], GATE = { camp: ["campfire", 0.035], saw: ["guillotine", 0.1], mouth: ["mouths", 0.06, "paint"], pedlar: ["pedlar", 0.09, "paint"], chair: ["neighbour", 0.05, "paint"], event: ["angel", 0.08, "stone"] };
function darken(tile) { tile.material = tile.material.clone(); tile.material.color.set(0x857a70); }
export function syncBoard() {
  const r = run();
  if (!r) { clearBoard(); return; }
  const act = D.ACTS[r.act], key = `${r.seed}:${r.act}`;
  if (T.boardKey !== key) {
    clearBoard();
    T.boardKey = key;
    T.slab = M.board(act.key, SIDE);
    T.board.add(T.slab, M.scenery(act.key, act.scenery, SIDE, r.act + 1));
    for (const n of r.nodes) {
      const [x, z] = xz(n), t = { node: n };
      T.tiles[n.id] = t;
      if (n.kind === "boss") {
        t.fig = M.figure(act.boss, { h: 0.19, finish: "paint", base: "disc" });
        t.fig.position.set(x, 0, z);
        T.board.add(t.fig);
        t.hit = pickable(t.fig, { r: 0.05, h: 0.2, kind: "node", id: n.id });
      } else {
        t.tile = M.tile(n.kind, act.key, 0.031);
        t.tile.position.set(x, -0.0005, z);
        T.board.add(t.tile);
        t.hit = pickable(t.tile, { r: 1.1, h: 0.5, kind: "node", id: n.id });
        if (n.stop) {
          // nobody goes past these: the thing itself stands on its square
          const [what, h, finish] = GATE[n.kind] || GATE.camp;
          t.gate = PROP_GATE.includes(what) ? M.prop(what, { h }) : M.figure(what, { h, finish, base: null });
          t.gate.position.set(x, 0.0035, z);
          T.board.add(t.gate);
        }
        if (n.kind === "elite") {
          const who = act.elites[n.id % act.elites.length];
          t.fig = M.figure(who, { h: 0.095, finish: "paint", base: "disc" });
          t.fig.position.set(x, 0.003, z);
          T.board.add(t.fig);
        }
      }
    }
    T.statue = new THREE.Group();
    const you = M.figure("you", { h: 0.105, finish: "oak" });
    const lamp = new THREE.PointLight(0xffb060, 0.05, 0.5, 1.6);
    lamp.position.set(0.025, 0.09, 0.025);
    T.statue.add(you, lamp);
    T.board.add(T.statue);
  }
  for (const n of r.nodes) {
    const t = T.tiles[n.id];
    if (!t || n.id === 0) continue;
    if (r.visited.includes(n.id) && n.id !== r.pos && t.tile && !t.dark) { t.dark = true; darken(t.tile); }
    if (t.gate) t.gate.visible = n.id !== r.pos && !r.visited.includes(n.id);
    if (n.kind === "elite" && t.fig && r.visited.includes(n.id) && !r.fight) { t.fig.rotation.z = Math.PI / 2 - 0.05; t.fig.position.set(n.x * SIDE + 0.035, 0.014, n.z * SIDE); }
  }
  const [x, z] = xz(r.nodes[r.pos]);
  T.statue.position.set(x, 0.003, z);
  T.statue.rotation.y = r.nodes[r.pos].a ?? 0;
}
export function clearBoard() {
  for (const t of Object.values(T.tiles)) unpickable(t.hit);
  T.tiles = {};
  T.boardKey = "";
  T.board.clear();
}
/** One square on, along the carved trail and never across it. */
export async function hop(from, to) {
  if (!T.statue) return;
  const n = run().nodes[from], way = n.via?.[n.next.indexOf(to)] || [];
  const pts = [nodeWorld(from, 0.003), ...way.map(([x, z]) => new THREE.Vector3(x * SIDE, BOARD_Y + 0.003, z * SIDE)), nodeWorld(to, 0.003)];
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const all = len[len.length - 1], p = new THREE.Vector3();
  await tween(0.2 + way.length * 0.09, (k) => {
    const d = k * all;
    let i = 1;
    while (i < pts.length - 1 && len[i] < d) i++;
    p.lerpVectors(pts[i - 1], pts[i], Math.min(1, (d - len[i - 1]) / (len[i] - len[i - 1] || 1)));
    T.statue.rotation.y = Math.atan2(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    // small steps: a low hop for every point of the trail
    T.statue.position.set(p.x, p.y - BOARD_Y + Math.abs(Math.sin(k * Math.PI * pts.length * 0.5)) * 0.022, p.z);
  });
  A.hop([pts[pts.length - 1].x, pts[pts.length - 1].y, pts[pts.length - 1].z]);
}

// ---------- pieces beside the board ----------
export function syncSide() {
  const r = run();
  T.side.clear();
  for (const h of Object.values(T.sides)) T.pickables.delete(h);
  T.sides = {};
  if (!r) return;
  const place = (id, x, z) => {
    const p = r.pieces[id], f = M.figure(id, { h: 0.095, finish: "oak", head: p.head });
    f.position.set(x, TOP, z);
    f.rotation.y = -0.45;
    T.side.add(f);
    T.sides[id] = pickable(T.side, { r: 0.036, h: 0.12, kind: "side", pid: id, fig: f });
    T.sides[id].position.set(x, TOP + 0.06, z);
  };
  r.party.forEach((id, i) => place(id, 0.54 + i * 0.012, -0.02 + i * 0.085));
  r.shelf.forEach((id, i) => place(id, 0.56 + i * 0.012, -0.34 + i * 0.085));
  leavings(meta()?.deaths || 0);
}
/** What whoever made a piece of you left on the table: pale curls off the knife and an offcut, more after more losses. */
let scrap = null;
function leavings(deaths) {
  if (!deaths) return;
  scrap ||= { mat: new THREE.MeshStandardMaterial({ color: 0xd8bc8c, roughness: 0.75 }), curl: new THREE.TorusGeometry(0.011, 0.0028, 5, 14, 4.4), block: new THREE.BoxGeometry(0.03, 0.018, 0.022) };
  const put = (geo, x, y, z, rx, ry) => {
    const m = new THREE.Mesh(geo, scrap.mat);
    m.position.set(x, TOP + y, z);
    m.rotation.set(rx, ry, 0);
    m.castShadow = m.receiveShadow = true;
    T.side.add(m);
  };
  put(scrap.block, -0.53, 0.009, 0.14, 0, 0.6);
  for (let i = 0; i < Math.min(4, deaths) * 4; i++) put(scrap.curl, -0.52 + Math.sin(i * 2.4) * 0.04 - (i % 3) * 0.008, 0.004, 0.19 + Math.cos(i * 1.7) * 0.06, Math.PI / 2 - (i % 4) * 0.2, i * 1.3);
}

// ---------- the die ----------
export function restDie() { T.die.position.set(T.dieAt[0], TOP + T.die.size / 2, T.dieAt[1]); }
export function dieHome(where) { T.dieAt = DIE_HOME[where]; restDie(); }
const ground = (x, z) => (Math.abs(x) < SIDE / 2 && Math.abs(z) < (T.view === "fight" ? (SIDE / 2) * M.ARENA_Z : SIDE / 2) && (T.board.visible || T.arena?.visible) ? BOARD_Y : TOP);
/** What a die would run into: figures standing on the board. */
function posts() {
  const list = [], at = new THREE.Vector3();
  for (const group of [T.board.visible && T.board, T.field.visible && T.field, T.props.visible && T.props]) if (group) group.traverse((o) => {
    if (!o.userData.fig || !o.visible) return;
    o.getWorldPosition(at);
    if (Math.hypot(at.x, at.z) < 0.62) list.push({ x: at.x, z: at.z, r: 0.024 + 0.14 * o.userData.h, h: at.y + o.userData.h });
  });
  return list;
}
/** A real throw of `die` that ends near `target` (a Vector3, or [x, z]) with `value` up. Resolves when it lies still. */
export async function flight(die, value, target, { from, power = 1, shake = 1, over, secs = 1.2 } = {}) {
  const sides = die.sides || 6, half = die.size / 2, to = target.isVector3 ? target : new THREE.Vector3(target[0], 0, target[1]);
  const start = from || new THREE.Vector3(0.1 + (Math.random() - 0.5) * 0.12, 1.05, 0.62);
  const s = Dice.plan({ sides, half, from: start, target: to, floor: over || ground, posts: posts(), power, ideal: secs, walls: [[0, -0.52, 1], [0, 0.56, -1], [1, -0.46, 1]] });
  if (G.auto || !s) { die.show(value); die.position.set(to.x, ground(to.x, to.z) + half, to.z); return; }
  die.show(value, s.top);
  const F = s.frames, n = F.length - 1, a = new THREE.Quaternion(), b = new THREE.Quaternion(), flat = new THREE.Quaternion();
  // the last breath of the roll lays it down exactly
  a.set(...F[n].slice(3));
  const up = Dice.SHAPES[sides].faces[s.top].clone().applyQuaternion(a), y = new THREE.Vector3(0, sides === 6 ? 1 : -1, 0);
  flat.setFromUnitVectors(up, y).multiply(a);
  const ball = new THREE.Vector3(), rest = W.rig.look.clone(), steady = !!from;
  let next = 0, knocks = 0;
  await tween(Math.min(s.length, secs) * (T.pace || 1), (k) => {
    const f = k * n, i = Math.min(n, Math.floor(f)), j = Math.min(n, i + 1), m = f - i, p = F[i], q = F[j];
    ball.set(p[0] + (q[0] - p[0]) * m, p[1] + (q[1] - p[1]) * m, p[2] + (q[2] - p[2]) * m);
    die.position.copy(ball);
    die.quaternion.copy(a.set(p[3], p[4], p[5], p[6])).slerp(b.set(q[3], q[4], q[5], q[6]), m);
    if (k > 0.86) die.quaternion.slerp(flat, ((k - 0.86) / 0.14) ** 2);
    // two or three soft knocks and no more
    while (next < s.hits.length && s.hits[next].t <= k * s.length) {
      const h = s.hits[next++], loud = Math.min(1, h.v / 2.6);
      if (knocks < 3 && loud > 0.08) A.play("wooden_0" + (1 + (knocks++ % 3)), { gain: (0.07 + 0.22 * loud) * shake, rate: (sides === 6 ? 1.15 : 1.5) + Math.random() * 0.15, pos: [h.x, 0.8, h.z] });
    }
    // the eyes hardly follow
    if (!steady && T.view !== "stage") W.rig.look.set(rest.x + (ball.x - rest.x) * 0.05 * Math.sin(k * Math.PI), rest.y, rest.z + (ball.z - rest.z) * 0.04 * Math.sin(k * Math.PI));
  }, (k) => k);
  die.quaternion.copy(flat);
  if (!steady && T.view !== "stage") W.rig.look.copy(rest);
}
/** Where the die comes to rest: the middle of the board, or the space between the two sides in a fight. */
const DIE_AIM = { board: [0, 0.03], fight: [0, 0] };
/** Picks the die up from where it lies and tosses it low into the middle. About a second. */
export async function throwDie(value, { aim } = {}) {
  const pace = T.pace || 1;
  const die = T.die, home = die.position.clone(), lift = new THREE.Vector3(0.1, 0.96, 0.5), at = aim || DIE_AIM[T.view === "fight" ? "fight" : "board"];
  if (!G.auto) {
    const q = die.quaternion.clone(), spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.2, 0.8, 0.4));
    await tween(0.22 * pace, (k) => { die.position.lerpVectors(home, lift, k); die.quaternion.copy(q).slerp(spin, k); });
    A.play("dice" + (1 + (value % 4)), { gain: 0.1, rate: 1.7, dur: 0.12, pos: lift.toArray() });
  }
  await flight(die, value, at, { power: 0.7, secs: 0.8 });
}
/** Where the turn's die lies in a fight: beside the bell, not among the figures. */
const TURN_AT = [0.505, 0.22];
export const turnDieAt = () => T.die.position.clone().setY(T.die.position.y + 0.055);
/** The die of this turn, and the heirloom dice next to it. still: it is already lying there (after a reload). */
export async function turnDie(value, extra = [], { still = false } = {}) {
  for (const k in T.extra || {}) T.extra[k].visible = false;
  const die = T.die, extras = extra.map((x) => [bonusDie(x.die), x.value]);
  const at = (i) => [TURN_AT[0] + 0.012 * i, TURN_AT[1] + 0.066 * (i + 1)];
  if (still || G.auto) {
    die.show(value);
    die.position.set(TURN_AT[0], TOP + die.size / 2, TURN_AT[1]);
    extras.forEach(([d, v], i) => { d.show(v); const [x, z] = at(i); d.position.set(x, TOP + d.size / 2, z); });
    return;
  }
  const home = die.position.clone(), lift = new THREE.Vector3(0.53, 0.94, 0.34);
  await tween(0.14, (k) => { die.position.lerpVectors(home, lift, k); die.rotation.set(k * 1.6, k, 0); });
  await Promise.all([flight(die, value, TURN_AT, { from: lift, power: 0.45, secs: 0.46 }), ...extras.map(([d, v], i) => flight(d, v, at(i), { from: lift.clone().setX(0.55), power: 0.45, secs: 0.46, shake: 0.4 }))]);
}
/** The small extra die: four or six sides, bone. */
function bonusDie(sides) {
  T.extra ??= {};
  // two heirloom dice of one size need two of them
  let n = 0;
  while (T.extra[sides + "_" + n]?.visible) n++;
  const key = sides + "_" + n;
  if (!T.extra[key]) { T.extra[key] = makeDie(sides === 6 ? 0.032 : 0.036, sides, 0xe8dcc4); T.root.add(T.extra[key]); }
  T.extra[key].visible = true;
  return T.extra[key];
}
/** Back to your side of the table. */
export async function dieBack(dur = 0.42) {
  const die = T.die, from = die.position.clone(), q = die.quaternion.clone(), to = new THREE.Vector3(T.dieAt[0], TOP + die.size / 2, T.dieAt[1]);
  for (const k in T.extra || {}) T.extra[k].visible = false;
  const q2 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.25).multiply(q);
  await tween(dur * (T.pace || 1), (k) => { die.position.lerpVectors(from, to, k); die.position.y += Math.sin(k * Math.PI) * 0.09; die.quaternion.copy(q).slerp(q2, k); });
}
/** The moment in which the die can be knocked. Resolves true if it was. extra: nodes to show beside the die. */
export function knockWindow(label, hold = 1.3) {
  const r = run();
  if (G.auto) return Promise.resolve(false);
  const gen = G.gen;
  const box = U.el("div", "dietag");
  if (label !== undefined) box.append(U.el("span", "paper dietag__value", label));
  const can = r.knocks > 0;
  return new Promise((resolve) => {
    let done = false;
    const end = (knocked) => {
      if (done || gen !== G.gen) return;
      done = true;
      T.knockNow = null;
      U.unpin("die");
      resolve(knocked);
    };
    if (can) {
      const b = U.button("", () => end(true), "tagbtn knock");
      b.append(U.ico("knock"), U.el("span", "", "Knock"), U.el("span", "knock__left", r.knocks), U.el("kbd", "", "K"));
      box.append(b);
      T.knockNow = () => end(true);
    }
    U.pin("die", () => T.die.position.clone().setY(T.die.position.y + 0.055), box, { fixed: true });
    T.settleNow = () => end(false);
    wait(can ? hold : 0.55).then(() => end(false));
  });
}
export function knockSound() {
  A.knocks(2, { pos: [0.3, 0.8, 0.3], gap: 0.17, gain: 0.55 });
  A.knocks(2, { pos: [-2.4, 1.2, -0.4], delay: 1.6, muffled: true, gain: 0.4 });
}

// ---------- turning the board over ----------
/** The path board goes up and away, the arena comes down (and back). */
export async function toArena(key, dur = 1.2) {
  T.view = "fight";
  dieHome("fight");
  if (T.arena) T.field.remove(T.arena);
  T.arena = M.board(key + "_arena", SIDE);
  T.arena.position.y = BOARD_Y + 0.5;
  T.arena.visible = false;
  T.field.add(T.arena);
  U.unpinAll();
  const cam = frameBoard(dur);
  W.tween(dur, (k) => { W.lights.fight = k; });
  A.clack([0, 0.9, 0], 0.4);
  await tween(dur * 0.45, (k) => { T.board.position.y = BOARD_Y + k * 0.45; T.board.rotation.x = -k * 0.9; T.side.position.x = k * 0.5; });
  T.board.visible = false;
  T.side.visible = false;
  T.arena.visible = true;
  T.bell.visible = true;
  await tween(dur * 0.45, (k) => { T.arena.position.y = BOARD_Y + 0.4 * (1 - k); T.arena.rotation.x = 0.7 * (1 - k); });
  A.clack([0, 0.8, 0], 0.55);
  await cam;
}
export async function toPath(dur = 1) {
  if (T.view !== "fight") return;
  T.view = "board";
  dieHome("board");
  T.field.clear();
  for (const m of [...T.pickables]) { const k = m.userData.pick.kind; if (k === "piece" || k === "foe") T.pickables.delete(m); }
  T.arena = null;
  T.bell.visible = false;
  T.board.visible = true;
  T.side.visible = true;
  syncBoard();
  syncSide();
  U.unpinAll();
  W.tween(dur, (k) => { W.lights.fight = 1 - k; });
  const cam = frameBoard(dur);
  await tween(dur * 0.7, (k) => { T.board.position.y = BOARD_Y + 0.45 * (1 - k); T.board.rotation.x = -0.9 * (1 - k); T.side.position.x = 0.5 * (1 - k); });
  await cam;
}
export function reset() {
  clearBoard();
  T.side.clear();
  T.field.clear();
  T.props.clear();
  T.pickables.clear();
  pickable(T.die, { r: 0.05, h: 0.05, y: -0.025, kind: "die" });
  pickable(T.bell, { r: 0.06, h: 0.14, kind: "bell" });
  T.sides = {};
  T.arena = null;
  T.view = "board";
  T.zoom = 0;
  T.knockNow = T.settleNow = null;
  T.bell.visible = false;
  T.board.visible = T.side.visible = true;
  T.board.position.set(0, BOARD_Y, 0);
  T.board.rotation.set(0, 0, 0);
  T.side.position.set(0, 0, 0);
  W.lights.fight = 0;
  dieHome("board");
  handle(null);
}
