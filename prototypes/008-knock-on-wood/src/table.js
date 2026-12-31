// The table: lamp, die, bell, the path board and what stands beside it. Also picking with the pointer.
import * as W from "./world.js";
import * as M from "./minis.js";
import * as A from "./audio.js";
import * as U from "./ui.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import { makeDie } from "./figures.js";
import { bell as makeBell, curlShape, grave } from "./things.js";
import { pine, rbox } from "./make.js";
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
  lamp.position.set(-0.545, TOP, -0.268);
  lamp.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  T.flame = mesh(new THREE.SphereGeometry(0.012, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd394 }), -0.545, TOP + 0.106, -0.268, false);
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
  pickable(T.bell, { r: 0.05, h: 0.12, kind: "bell" });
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
let kept = null; // the thing of yours the pointer is on
/** What of yours the pointer is on: a relic, the Buttons, a consumable. */
export const pointed = () => kept;
function listen() {
  const c = W.canvas;
  c.addEventListener("pointermove", (ev) => {
    const hit = hitAt(ev);
    if (hit?.kind === "keep" || hit?.kind === "item") { T.handlers.move?.(null, ev); c.style.cursor = hit.can?.() ? "pointer" : "help"; return U.tip((kept = hit), hit.tip()); }
    if (kept) U.tip(null);
    kept = null;
    c.style.cursor = hit && T.handlers.cursor?.(hit) !== false ? "pointer" : "";
    T.handlers.move?.(hit, ev);
  });
  c.addEventListener("pointerdown", (ev) => { if (ev.button === 0) T.handlers.down?.(hitAt(ev), ev); });
  addEventListener("pointerup", (ev) => { if (ev.button === 0 && T.handlers.up) T.handlers.up(ev.target === c ? hitAt(ev) : null, ev); });
  c.addEventListener("click", (ev) => T.handlers.click?.(hitAt(ev), ev));
  c.addEventListener("contextmenu", (ev) => { ev.preventDefault(); T.handlers.cancel?.(); });
  c.addEventListener("wheel", (ev) => { ev.preventDefault(); T.handlers.wheel?.(Math.sign(ev.deltaY)); }, { passive: false });
  c.addEventListener("pointerleave", () => { kept = null; U.tip(null); });
}
export function handle(h) { T.handlers = h || {}; U.tip(null); if (W.canvas) W.canvas.style.cursor = ""; }

// ---------- camera ----------
function pathView() {
  const r = run(), n = r?.nodes[r.pos];
  const sx = n ? n.x * SIDE : 0, sz = n ? n.z * SIDE : 0, k = T.zoom;
  // the other side is all in one line, and whoever sits at the end of it is seen whole
  if (r?.act === D.LAST.act) { const u = (0.4 - (n?.z ?? 0.4)) / 0.75; return { pos: [0.03, 1.5 - 0.08 * u, 1.24 - 0.3 * u], look: [0.03, 0.9 + 0.02 * u, -0.06 - 0.14 * u], fov: THREE.MathUtils.lerp(38, 48, k) }; }
  // it leans after your figure, no more: the board stays in the middle, with the relics and the pieces on either side of it
  const lx = THREE.MathUtils.lerp(sx * 0.1 + 0.05, 0.04, k), lz = THREE.MathUtils.lerp(sz * 0.06 + 0.1, 0.03, k);
  return { pos: [lx, 1.56, lz + 0.8], look: [lx, 0.79, lz], fov: THREE.MathUtils.lerp(42, 54, k) };
}
// the last fight is seen from lower down: there is a sky behind it (clearing.js)
const WILD_VIEW = { pos: [0.02, BOARD_Y + 0.375, 1.08], look: [0.02, BOARD_Y + 0.165, -0.12], fov: 42 };
export const FIGHT_VIEW = { pos: [0.02, 1.7, 0.98], look: [0.02, 0.825, 0.015], fov: 33 };
const TALL_VIEW = { pos: [0.02, 1.56, 1.2], look: [0.02, 0.888, 0.0], fov: 35 };
/** Without your left eye you turn your head: what lies on the left comes out of the dark. */
export function frameBoard(dur = 0.9) {
  const v = T.wild ? WILD_VIEW : T.view === "fight" ? (run()?.fight?.foes?.some((e) => e.type.startsWith("host")) ? TALL_VIEW : FIGHT_VIEW) : pathView(), turn = run()?.relics.includes("eye") ? -0.09 : 0;
  return W.camTo([v.pos[0] + turn, v.pos[1], v.pos[2]], [v.look[0] + turn, v.look[1], v.look[2]], dur, v.fov);
}
export function wheel(dir) { T.zoom = Math.max(0, Math.min(1, T.zoom + dir * 0.34)); frameBoard(0.35); }
export function look(pos, at, fov, dur = 0.8) { return W.camTo(pos, at, dur, fov); }

// ---------- the path board ----------
const xz = (n) => [n.x * SIDE, n.z * SIDE];
export function nodeWorld(id, y = 0.004) { const n = run().nodes[id]; return new THREE.Vector3(n.x * SIDE, BOARD_Y + y, n.z * SIDE); }

/** A flame no larger than a fingernail: this is where one can sit down. */
/** How tall a boss stands where the path runs close round it: any taller and it hides the squares behind. */
const BOSS_H = { chapel: 0.135, deep: 0.09 };
/** What stands about on the board hides no square: it is made smaller, or left out if that would make a toy of it. */
function clearOf(group, nodes) {
  const R0 = 0.03, b = new THREE.Box3();
  for (const o of [...group.children]) {
    if (o.isInstancedMesh) continue;
    b.setFromObject(o);
    const { x, z } = o.position, wide = (b.max.x - b.min.x) / 2, deep = (b.max.z - b.min.z) / 2, high = b.max.y;
    let k = 1;
    for (const n of nodes) {
      const [nx, nz] = xz(n), side = Math.abs(nx - x) - R0 * 0.85, back = z - nz;
      if (side >= wide || back < -deep - R0) continue; // beside it, or in front of it
      // the board is seen from the front at about 45 degrees: what is so high hides as much of what lies behind
      k = Math.min(k, Math.max(side / wide, back > 0 ? (back - R0 * 0.85) / (high + deep * 0.4) : (-back - R0) / deep, 0));
    }
    if (k < 0.5) group.remove(o); else o.scale.multiplyScalar(k);
  }
  return group;
}
/** Makes a figure small enough to keep to its square, whichever way it is wide. */
function within(f, w) {
  const s = new THREE.Box3().setFromObject(f, true).getSize(new THREE.Vector3());
  f.scale.multiplyScalar(Math.min(1, w / Math.max(s.x, s.z)));
  return f;
}
/** Beaten: it lies across its square, rolled over to whichever side lets it lie lowest, so that nothing it holds props it up. */
function topple(f, x, z) {
  const was = f.parent, b = new THREE.Box3(), c = new THREE.Vector3();
  let best = null;
  was.remove(f);
  f.position.set(0, 0, 0);
  f.rotation.order = "ZYX";
  for (let roll = 0; roll < 8; roll++) for (const tilt of [0.12, 0.27, 0.42]) {
    f.rotation.set(0, (roll * Math.PI) / 4, Math.PI / 2 + tilt);
    b.setFromObject(f, true).getCenter(c);
    const high = b.max.y - b.min.y;
    if (!best || high < best.high) best = { high, y: f.rotation.y, z: f.rotation.z, at: [x - c.x, 0.0035 - b.min.y, z - c.z] };
  }
  f.rotation.set(0, best.y, best.z);
  f.position.set(...best.at);
  was.add(f);
}
let flames = null, shine = null;
function ember() {
  const g = new THREE.Group(), drop = [[0, 0], [0.0042, 0.0022], [0.0052, 0.0055], [0.0032, 0.0098], [0.0011, 0.0142], [0, 0.0185]].map(([x, y]) => new THREE.Vector2(x, y));
  flames ??= [[1, 0xd8601a, 0.75], [0.62, 0xffc060, 1]].map(([k, color, opacity]) => { const geo = new THREE.LatheGeometry(new THREE.SplineCurve(drop).getPoints(24), 28).scale(k, k, k), at = geo.attributes.position, m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: opacity === 1 }); for (let i = 0; i < at.count; i++) { const y = at.getY(i) / 0.0185; at.setX(i, at.getX(i) + 0.0026 * Math.sin(y * 4.6) * y); } geo.userData.keep = m.userData.keep = true; return [geo, m]; }); // the tips lick to one side
  // three tongues out of the middle of the logs, and their light on the ground
  for (const [x, z, k, a] of [[0, 0, 1.7, 0.3], [0.0062, 0.002, 1.05, 2.6], [-0.006, 0.003, 1.2, 4], [0.001, 0.0062, 0.9, 5.2]]) for (const [geo, m] of flames) { const f = new THREE.Mesh(geo, m); f.position.set(x, 0.0095, z); f.scale.set(k * 0.8, k, k * 0.8); f.rotation.y = a; g.add(f); }
  shine ??= [new THREE.CircleGeometry(0.03, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: W.canvasTex(128, 128, (x) => { const c = x.createRadialGradient(64, 64, 4, 64, 64, 64); c.addColorStop(0, "rgba(255,140,50,.85)"); c.addColorStop(0.55, "rgba(220,90,25,.35)"); c.addColorStop(1, "rgba(160,50,10,0)"); x.fillStyle = c; x.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })];
  for (const q of shine) q.userData.keep = true;
  const light = new THREE.Mesh(...shine); light.position.y = 0.0006; g.add(light);
  return g;
}
function darken(tile) { tile.material = tile.material.clone(); tile.material.color.set(0x857a70); }
export function syncBoard() {
  const r = run();
  if (!r) { clearBoard(); return; }
  const act = D.ACTS[r.act], key = `${r.seed}:${r.act}`;
  if (T.boardKey !== key) {
    clearBoard();
    T.boardKey = key;
    T.slab = M.board(act.key, SIDE);
    T.board.add(T.slab, clearOf(M.scenery(act.key, act.scenery, SIDE, r.act + 1), r.nodes));
    for (const n of r.nodes) {
      const [x, z] = xz(n), t = { node: n };
      T.tiles[n.id] = t;
      if (n.kind === "boss") {
        const last = r.act === D.LAST.act; // on the other side it is as large as it likes
        t.fig = M.figure(D.ENEMIES[act.boss].model || act.boss, last ? { h: 0.38, finish: "paint", base: null, tint: 0xcdbfae } : { h: BOSS_H[act.key] || 0.19, finish: "paint", base: "disc" });
        t.fig.position.set(x, 0, z + (act.key === "deep" ? 0.016 : 0));
        T.board.add(t.fig);
        t.hit = pickable(t.fig, { r: last ? 0.09 : 0.05, h: last ? 0.38 : BOSS_H[act.key] || 0.19, kind: "node", id: n.id });
      } else {
        t.tile = M.tile(n.kind, act.key, 0.029);
        t.tile.position.set(x, -0.0005, z);
        T.board.add(t.tile);
        t.hit = pickable(t.tile, { r: 1.1, h: 0.5, kind: "node", id: n.id });
        // nobody goes past these: a sword stands in the ground where there is a fight, and at the last camp a fire burns
        if (n.stop || R.lastCamp(r, n.id)) {
          const i = r.nodes.filter((q) => q.stop && q.id < n.id).length;
          t.gate = new THREE.Group();
          if (n.kind === "camp") {
            t.gate.add(M.prop("campfire", { h: 0.021, tint: 0x9a7452 }), ember()); // 2.4 cm to each side: it keeps inside the square
          } else t.gate.add(grave(i));
          t.gate.position.set(x, 0.0035, z);
          T.board.add(t.gate);
        }
        if (n.kind === "elite") {
          const who = act.elites[n.id % act.elites.length];
          t.fig = within(M.figure(who, { h: 0.06, finish: "paint", base: "disc" }), 0.056);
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
    if (n.kind === "boss" && r.act === D.LAST.act) t.fig.visible = r.pending[0]?.type !== "final"; // beaten: nobody sits there any more
    if (t.gate) t.gate.visible = n.id !== r.pos && !r.visited.includes(n.id);
    if (n.kind === "elite" && t.fig && !t.fallen && r.visited.includes(n.id) && !r.fight) { t.fallen = true; topple(t.fig, ...xz(n)); }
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
    const p = r.pieces[id], f = M.figure(id, { h: 0.095, finish: "oak", head: p.head, turned: p.turned, back: p.back });
    f.position.set(x, TOP, z);
    f.rotation.y = -0.45;
    T.side.add(f);
    T.sides[id] = pickable(T.side, { r: 0.036, h: 0.12, kind: "side", pid: id, fig: f });
    T.sides[id].position.set(x, TOP + 0.06, z);
  };
  r.party.forEach((id, i) => place(id, 0.54 + i * 0.012, -0.02 + i * 0.085));
  r.shelf.forEach((id, i) => place(id, 0.56 + i * 0.012, -0.34 + i * 0.085));
  leavings(meta()?.deaths || 0);
  T.parlour.tally?.userData.show(meta() ? R.gamesPlayed(meta()) : 0);
}
/** What whoever made a piece of you left on the table: pale curls off the knife and an offcut, more after more losses. */
let scrap = null;
function leavings(deaths) {
  if (!deaths) return;
  scrap ||= { mat: pine().clone(), curl: curlShape(), block: rbox(0.03, 0.018, 0.022, 0.0012) };
  scrap.mat.side = THREE.DoubleSide;
  const put = (geo, x, y, z, rx, ry) => {
    const m = new THREE.Mesh(geo, scrap.mat);
    m.position.set(x, TOP + y, z);
    m.rotation.set(rx, ry, 0);
    m.castShadow = m.receiveShadow = true;
    T.side.add(m);
  };
  put(scrap.block, -0.3, 0.009, 0.525, 0, 0.6);
  for (let i = 0; i < Math.min(4, deaths) * 4; i++) put(scrap.curl, -0.22 + Math.sin(i * 2.4) * 0.07 - (i % 3) * 0.012, 0.004, 0.52 + Math.cos(i * 1.7) * 0.03, Math.PI / 2 - (i % 4) * 0.2, i * 1.3);
}

// ---------- the die ----------
/** What the die and the bell stand on: the table, or the ground of the clearing. */
const low = () => (T.wild ? BOARD_Y : TOP);
export function restDie() { T.die.position.set(T.dieAt[0], low() + T.die.size / 2, T.dieAt[1]); }
export function dieHome(where) { T.dieAt = DIE_HOME[where]; restDie(); }
const ground = (x, z) => (T.wild || Math.abs(x) < SIDE / 2 && Math.abs(z) < (T.view === "fight" ? (SIDE / 2) * M.ARENA_Z : SIDE / 2) && (T.board.visible || T.arena?.visible) ? BOARD_Y : low());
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
/**
 * A real throw of `die` that ends near `target` (a Vector3, or [x, z]) with `value` up. Resolves when it lies still.
 * feel: how much of it reaches you, 0..1: your eyes follow, the table answers, dust gets up.
 */
export async function flight(die, value, target, { from, power = 1, shake = 1, over, secs = 1.2, feel = from ? 0 : 1 } = {}) {
  const sides = die.sides || 6, half = die.size / 2, to = target.isVector3 ? target : new THREE.Vector3(target[0], 0, target[1]);
  const start = from || new THREE.Vector3(0.1 + (Math.random() - 0.5) * 0.12, 1.05, 0.62);
  const s = Dice.plan({ sides, half, from: start, target: to, floor: over || ground, posts: posts(), power, ideal: secs, walls: [[0, -0.52, 1], [0, 0.56, -1], [1, -0.46, 1]] });
  if (G.auto || !s) { die.show(value); if (die.flat) die.quaternion.copy(die.flat); die.position.set(to.x, ground(to.x, to.z) + (die.high || half), to.z); return; }
  die.show(value, s.top);
  const F = s.frames, n = F.length - 1, a = new THREE.Quaternion(), b = new THREE.Quaternion(), flat = new THREE.Quaternion();
  // the last breath of the roll lays it down exactly
  a.set(...F[n].slice(3));
  const up = Dice.SHAPES[sides].faces[s.top].clone().applyQuaternion(a), y = new THREE.Vector3(0, sides === 6 ? 1 : -1, 0);
  flat.setFromUnitVectors(up, y).multiply(a);
  const ball = new THREE.Vector3(), rest = W.rig.look.clone(), fov = W.rig.fov, eyes = T.view === "stage" ? 0 : feel, still = G.reducedFlicker;
  let next = 0, jolt = 0, first = true;
  await tween(s.length * (T.pace || 1), (k) => {
    const f = k * n, i = Math.min(n, Math.floor(f)), j = Math.min(n, i + 1), m = f - i, p = F[i], q = F[j];
    ball.set(p[0] + (q[0] - p[0]) * m, p[1] + (q[1] - p[1]) * m, p[2] + (q[2] - p[2]) * m);
    die.position.copy(ball);
    die.quaternion.copy(a.set(p[3], p[4], p[5], p[6])).slerp(b.set(q[3], q[4], q[5], q[6]), m);
    if (k > 0.86) die.quaternion.slerp(flat, ((k - 0.86) / 0.14) ** 2);
    while (next < s.hits.length && s.hits[next].t <= k * s.length) {
      const h = s.hits[next++], loud = Math.min(1, h.v / 2.6), pos = [h.x, 0.8, h.z];
      A.play(loud > 0.4 ? "woodhit" + (1 + (next % 4)) : "wooden_0" + (1 + (next % 3)), { gain: (0.09 + 0.6 * loud) * shake, rate: (sides === 6 ? 1.1 : 1.5) + Math.random() * 0.2 - loud * 0.25, pos });
      // the first landing is the heavy one: the table itself is heard under it
      if (first && loud > 0.3 && feel) { A.play("woodhit7", { gain: 0.5 * feel * shake, rate: 0.5, low: 420, pos }); first = false; }
      jolt = Math.max(jolt, loud);
      if (loud > 0.22 && feel) puff(ball.x, ball.z, loud * feel);
    }
    jolt *= 0.86;
    if (!eyes) return;
    const lean = W.ease(Math.min(1, k * 1.5)) * eyes;
    W.rig.look.set(rest.x + (ball.x - rest.x) * 0.24 * lean, rest.y + (still ? 0 : jolt * 0.006 * eyes * Math.sin(G.time * 88)), rest.z + (ball.z - rest.z) * 0.16 * lean);
    W.rig.fov = fov - 3.4 * lean;
  }, (k) => k);
  die.quaternion.copy(flat);
  if (!eyes) return;
  told(die, value);
  const held = W.rig.look.clone(), lens = W.rig.fov;
  // it is looked at for a moment, then you sit back
  wait(0.3).then(() => tween(0.55, (k) => { W.rig.look.lerpVectors(held, rest, k); W.rig.fov = lens + (fov - lens) * k; }));
}
/** What the die says: the lamp catches it, a six rings, a one takes some of the light with it. */
let halo = null;
function told(die, value) {
  if (!halo) {
    const map = W.canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, "#fff"); g.addColorStop(0.35, "#fff8"); g.addColorStop(1, "#fff0"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
    halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.rotation.x = -Math.PI / 2;
    T.root.add(halo);
  }
  const best = value === die.sides || (die.sides === undefined && value === 6), worst = value === 1, pos = die.position.toArray();
  halo.material.color.set(best ? 0xffb648 : worst ? 0x7a1a10 : 0xd08a3a);
  halo.position.set(die.position.x, die.position.y - die.size / 2 + 0.0025, die.position.z);
  A.play("wooden_02", { gain: 0.25, rate: 0.8, pos });
  if (best) A.play("woodhit8", { gain: 0.2, rate: 0.7, low: 1600, pos });
  if (worst) A.play("creak", { gain: 0.16, rate: 0.7, dur: 0.7 });
  const lamp = W.lights.level;
  halo.visible = true;
  tween(0.85, (k) => {
    const up = Math.min(1, k * 7) * (1 - k) ** 1.4;
    halo.scale.setScalar(0.12 + 0.11 * k + (best ? 0.05 : 0));
    halo.material.opacity = up * (best ? 1 : 0.62);
    if (!G.reducedFlicker) W.lights.level = lamp * (1 + up * (worst ? -0.4 : best ? 0.3 : 0.1));
    if (k >= 1) { halo.visible = false; W.lights.level = lamp; }
  }, (k) => k);
}
/** Dust got up by a landing: a few soft specks that spread low over the wood. */
const puffs = [];
let speck = null;
function puff(x, z, k) {
  let p = puffs.find((o) => !o.visible);
  if (!p) {
    if (puffs.length >= 5) return;
    speck ??= W.canvasTex(32, 32, (c) => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 15); g.addColorStop(0, "#fff"); g.addColorStop(1, "#fff0"); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(26 * 3), 3));
    p = new THREE.Points(geo, new THREE.PointsMaterial({ map: speck, color: 0xb89a70, size: 0.016, transparent: true, depthWrite: false }));
    p.frustumCulled = false;
    puffs.push(p);
    T.root.add(p);
  }
  const at = p.geometry.attributes.position, y = ground(x, z) + 0.004;
  const go = Array.from({ length: 26 }, () => { const a = Math.random() * 6.283, d = (0.02 + 0.06 * Math.random()) * (0.5 + k); return [Math.cos(a) * d, Math.random() * 0.016 * (0.5 + k), Math.sin(a) * d]; });
  p.visible = true;
  tween(0.75, (t) => {
    const out = 1 - (1 - t) ** 3;
    go.forEach(([a, b, c], i) => at.setXYZ(i, x + a * out, y + b * Math.sin(Math.min(1, t * 1.4) * Math.PI), z + c * out));
    at.needsUpdate = true;
    p.material.opacity = 0.42 * k * (1 - t);
    if (t >= 1) p.visible = false;
  }, (t) => t);
}
/** Where the die comes to rest: the middle of the board, or the space between the two sides in a fight. */
const DIE_AIM = { board: [0, 0.03], fight: [0, 0.005] };
/** Picks the die up, rattles it in the hand and throws it into the middle. extra: [{die, value}], smaller dice that go with it. */
export async function throwDie(value, { aim, extra = [] } = {}) {
  const pace = T.pace || 1, die = T.die, home = die.position.clone(), lift = new THREE.Vector3(0.12, 1.05, 0.6), at = aim || DIE_AIM[T.view === "fight" ? "fight" : "board"];
  for (const k in T.extra || {}) T.extra[k].visible = false;
  const small = extra.map((x) => [bonusDie(x.die), x.value]);
  if (!G.auto) {
    const q = die.quaternion.clone(), spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.2, 0.8, 0.4)), e = new THREE.Euler(), fov = W.rig.fov;
    small.forEach(([d], i) => d.position.set(lift.x + 0.045 + 0.02 * i, lift.y - 0.3, lift.z));
    A.play("woodhit2", { gain: 0.12, rate: 1.5, pos: home.toArray() });
    await tween(0.26 * pace, (k) => { die.position.lerpVectors(home, lift, k); die.position.y += Math.sin(k * Math.PI) * 0.04; die.quaternion.copy(q).slerp(spin, k); });
    // the closed hand: it knocks about in there, faster and faster, and you lean in
    for (let i = 0; i < 5; i++) A.play("dice" + (1 + ((i + value) % 4)), { gain: 0.14 + 0.03 * i, rate: 1.5 + i * 0.06, delay: (i * 0.105 - i * i * 0.006) * pace, dur: 0.13, pos: lift.toArray() });
    await tween(0.46 * pace, (k) => {
      const a = 0.5 + k * 0.7, t = k * (28 + 14 * k);
      die.position.set(lift.x + Math.sin(t) * 0.016 * a, lift.y + Math.cos(t * 1.23) * 0.013 * a, lift.z + 0.03 * k * k);
      die.setRotationFromEuler(e.set(1.2 + k * 10, 0.8 + k * 14, 0.4 + k * 8));
      small.forEach(([d], i) => { d.position.set(lift.x + 0.045 + 0.02 * i - Math.cos(t + i) * 0.012, lift.y - 0.012 + Math.sin(t * 1.1 + i) * 0.014, lift.z + 0.02); d.setRotationFromEuler(e.set(k * 11 + i, k * 8, k * 5)); });
      if (T.view !== "stage") W.rig.fov = fov - 0.9 * k;
    }, (k) => k);
    W.rig.fov = fov;
    A.play("noise_01", { gain: 0.1, rate: 1.9, dur: 0.22 });
  }
  await Promise.all([flight(die, value, at, { secs: 1.15 }), ...small.map(([d, v], i) => flight(d, v, [at[0] + 0.1 + 0.05 * i, at[1] + 0.03], { from: lift.clone().add(new THREE.Vector3(0.05, 0, 0.02 * i)), secs: 1.05, shake: 0.5 }))]);
}
/** Where the turn's die lies once it has been read: beside the bell, not among the figures. */
const TURN_AT = [0.505, 0.22], smallAt = (i) => [TURN_AT[0] + 0.012 * (i + 1), TURN_AT[1] + 0.02 + 0.068 * (i + 1) - (i ? 0.008 : 0)];
export const turnDieAt = () => T.die.position.clone().setY(T.die.position.y + 0.055);
/** Carries the thrown dice of this turn to their place beside the bell. at once: after a reload. */
export async function keepDie(value, extra = [], now = false) {
  const die = T.die, shown = Object.values(T.extra || {}).filter((d) => d.visible);
  const all = [[die, value, TURN_AT], ...extra.map((x, i) => [shown[i] || bonusDie(x.die), x.value, smallAt(i)])];
  const to = all.map(([d, , [x, z]]) => new THREE.Vector3(x, low() + (d.high || d.size / 2), z));
  if (now || G.auto) { all.forEach(([d, v], i) => { d.show(v); if (d.flat) d.quaternion.copy(d.flat); d.position.copy(to[i]); }); return; }
  const was = all.map(([d]) => d.position.clone());
  await tween(0.42 * (T.pace || 1), (k) => all.forEach(([d], i) => { d.position.lerpVectors(was[i], to[i], k); d.position.y += Math.sin(k * Math.PI) * 0.08; }));
}
/** The small extra die, bone: a pyramid with four sides, or a cube. */
function bonusDie(sides) {
  T.extra ??= {};
  // two heirloom dice of one size need two of them
  let n = 0;
  while (T.extra[sides + "_" + n]?.visible) n++;
  const key = sides + "_" + n;
  if (!T.extra[key]) { T.extra[key] = makeDie(sides === 6 ? 0.032 : 0.05, sides, 0xe8dcc4); T.root.add(T.extra[key]); }
  T.extra[key].visible = true;
  return T.extra[key];
}
/** Back to your side of the table. */
export async function dieBack(dur = 0.42) {
  const die = T.die, from = die.position.clone(), q = die.quaternion.clone(), to = new THREE.Vector3(T.dieAt[0], low() + die.size / 2, T.dieAt[1]);
  for (const k in T.extra || {}) T.extra[k].visible = false;
  const q2 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.25).multiply(q);
  await tween(dur * (T.pace || 1), (k) => { die.position.lerpVectors(from, to, k); die.position.y += Math.sin(k * Math.PI) * 0.09; die.quaternion.copy(q).slerp(q2, k); });
}
/** The moment in which the die can be knocked. Resolves true if it was. teach: what is said the first time, when it waits until it has been. */
export function knockWindow(label, hold = 1.3, teach = null) {
  const r = run();
  if (G.auto) return Promise.resolve(false);
  const gen = G.gen;
  const box = U.el("div", "dietag");
  if (label !== undefined) box.append(U.el("span", "paper dietag__value", label));
  const can = teach || r.knocks > 0 && !r.roll?.fixed; // where it always comes up the same there is nothing to knock for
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
      b.append(U.ico("knock"), U.el("span", "", "Knock"), ...(teach ? [] : [U.el("span", "knock__left", r.knocks)]), U.el("kbd", "", "K"));
      if (teach) { b.classList.add("knock--first"); const say = U.el("div", "dietag__teach"); say.append(U.el("strong", "", teach[0]), U.el("span", "", teach[1])); box.classList.add("dietag--teach"); box.append(say); }
      box.append(b);
      T.knockNow = () => end(true);
    }
    U.pin("die", () => T.die.position.clone().setY(T.die.position.y + 0.055), box, { fixed: true });
    if (teach) { T.settleNow = null; return; } // it waits
    T.settleNow = () => end(false);
    wait(can ? hold : 0.55).then(() => end(false));
  });
}
export function knockSound() {
  A.knocks(2, { pos: [0.3, 0.8, 0.3], gap: 0.17, gain: 0.55 });
  A.knocks(2, { pos: [-2.4, 1.2, -0.4], delay: 1.6, muffled: true, gain: 0.4 });
}

/** What stood on it goes down into the wood, and the whole board is turned over, away from you. between(): the rules turn it too. */
/** The next board: whoever sits over there takes this one off the table, with everything on it, and pushes another one across. */
export async function change(between, say) {
  const gen = G.gen, gone = () => gen !== G.gen, L = W.lights, level = L.level, b = T.board, Y = BOARD_Y, ease = (k) => k * k * (3 - 2 * k), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  syncBoard(); syncSide(); restDie();
  W.camTo([0.03, 1.6, 1.12], [0.02, 0.88, -0.12], 1.4, 50);
  await wait(0.5); if (gone()) return;
  // two knocks from below, and it comes loose
  A.knocks(2, { pos: [0, 0.74, -0.4], muffled: true, gain: 0.35, gap: 0.42 });
  await wait(0.9); if (gone()) return;
  A.play("wooden_02", { gain: 0.35, rate: 0.55 });
  if (!still) await tween(0.35, (k) => { b.rotation.z = 0.012 * Math.sin(k * Math.PI * 3) * (1 - k); b.position.y = Y + 0.006 * Math.sin(k * Math.PI); });
  tween(1.6, (k) => { L.level = level * (1 - 0.62 * k); });
  A.play("creak", { gain: 0.35, rate: 0.55 }); A.play("noise_01", { gain: 0.22, rate: 0.5, dur: 1.2 });
  const say2 = say?.();
  // it is dragged a little way first, and then it is lifted and carried off
  await tween(0.9, (k) => { b.position.z = -0.17 * ease(k); }, (k) => k); if (gone()) return;
  await tween(1.7, (k) => { const e = ease(k); b.position.set(0.05 * e, Y + 0.36 * Math.sin(Math.min(1, k * 1.25) * Math.PI / 2), -0.17 - 1.75 * e); b.rotation.set(-0.3 * Math.sin(e * Math.PI * 0.7), 0.12 * e, 0.05 * Math.sin(e * 5)); }, (k) => k);
  if (gone()) return;
  b.visible = false;
  A.play("wood_falling_02", { gain: 0.2, rate: 0.6, low: 900 });
  between();
  T.boardKey = null;
  syncBoard();
  b.rotation.set(0, 0, 0);
  const up = b.children.filter((c) => c !== T.slab && !c.isPoints).map((c) => [c, c.scale.clone(), c.position.y, Math.max(0, Math.min(1, 0.5 + c.position.z))]);
  for (const [c] of up) c.visible = false;
  await wait(0.9); if (gone()) return;
  // the next one is pushed across the table
  b.visible = true;
  A.play("noise_02", { gain: 0.26, rate: 0.45, dur: 1.6 }); A.play("creak", { gain: 0.3, rate: 0.7, delay: 0.5 });
  await tween(1.7, (k) => { const e = ease(k); b.position.set(-0.05 * (1 - e), Y + 0.34 * (1 - Math.min(1, k * 1.7)) ** 2, -1.75 * (1 - e)); b.rotation.set(-0.22 * (1 - Math.min(1, k * 1.7)), -0.1 * (1 - e), 0); L.level = level * (0.38 + 0.5 * k); }, (k) => k);
  if (gone()) return;
  b.position.set(0, Y, 0); b.rotation.set(0, 0, 0);
  A.clack([0, 0.8, 0], 0.8); A.play("wood_falling_01", { gain: 0.3, rate: 0.7 });
  const v = new Map(T.tiles ? Object.values(T.tiles).filter((t) => t.gate).map((t) => [t.gate, t]) : []);
  // and what stands on it gets up, from the far side to yours
  frameBoard(1.8);
  await Promise.all(up.map(async ([c, s, y, far]) => {
    await wait(still ? 0 : far * 0.9); if (gone()) return;
    const t = v.get(c); c.visible = !t || (t.node.id !== run().pos && !run().visited.includes(t.node.id));
    await tween(still ? 0.01 : 0.5, (k) => { const e = 1 - (1 - k) ** 3; c.scale.set(s.x, s.y * Math.max(0.001, e), s.z); c.position.y = y - 0.004 * (1 - e); });
    c.scale.copy(s); c.position.y = y;
  }));
  L.level = level;
  if (gone()) return;
  A.clack([0, 0.8, 0], 0.3);
  await say2;
}
export async function flip(between) {
  const back = M.board("last", SIDE), things = T.board.children.filter((c) => c !== T.slab), was = things.map((c) => [c, c.position.y, c.scale.clone()]);
  W.camTo([0.05, 1.62, 1.02], [0.02, 0.92, 0], 1.6, 50);
  A.play("creak", { gain: 0.3, rate: 0.6 });
  await tween(1.5, (k) => { for (const [c, y, s] of was) { c.position.y = y - 0.05 * k; c.scale.set(s.x, s.y * Math.max(0.001, 1 - k), s.z); } });
  for (const c of things) c.visible = false;
  back.rotation.x = Math.PI; back.position.y = -0.0362;
  T.slab.add(back);
  A.play("wooden_02", { gain: 0.25, rate: 0.5 });
  const up = SIDE / 2 + 0.03;
  await tween(2.6, (k) => { const e = k * k * (3 - 2 * k), a = -Math.PI * e; T.slab.rotation.x = a; T.slab.position.y = Math.abs(Math.sin(a)) * up; T.slab.position.z = -Math.sin(Math.PI * e) * 0.02; });
  A.clack([0, 0.8, 0], 0.7); A.play("wood_falling_01", { gain: 0.35, rate: 0.7 });
  between();
  T.boardKey = null;
  syncBoard();
  frameBoard(1.6);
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
/** The last fight has no arena: everything stands on the ground, or stands on the table again. bell: how high it stands there. */
export function standWild(on, bell = BOARD_Y) {
  T.wild = on;
  if (on) { T.view = "fight"; U.unpinAll(); T.bell.visible = true; W.lights.fight = 1; }
  T.bell.position.y = on ? bell : TOP;
  if (on) dieHome("fight"); else restDie();
}
/** Clears the fight off the table. What stands there next comes after this. */
export function clearFight() {
  dieHome("board");
  T.field.clear();
  for (const m of [...T.pickables]) { const k = m.userData.pick.kind; if (k === "piece" || k === "foe") T.pickables.delete(m); }
  T.arena = null;
  T.bell.visible = false;
}
export async function toPath(dur = 1) {
  if (T.view !== "fight") return;
  T.view = "board";
  clearFight();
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
const resets = [];
export const onReset = (fn) => resets.push(fn);
export function reset() {
  for (const fn of resets) fn();
  clearBoard();
  T.side.clear();
  T.field.clear();
  T.props.clear();
  T.pickables.clear();
  pickable(T.die, { r: 0.05, h: 0.05, y: -0.025, kind: "die" });
  pickable(T.bell, { r: 0.05, h: 0.12, kind: "bell" });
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
