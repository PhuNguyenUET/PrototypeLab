// The parlour on foot, between two games: you come in from the hall, look around, and sit down when you want to.
// On the shelf behind the table stands what you have brought back from the house; it can be seen from your chair, too.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as T from "./table.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import * as Goods from "./goods.js";
import * as Telly from "./telly.js";
import { nameOf, aboutLoot } from "./night.js";
import * as Diary from "./diary.js";
import { V } from "./make.js";
import { room } from "./rooms.js";
import { flicker, END } from "./girl.js";

const { THREE, G, tween, wait } = W, PI = Math.PI;
const LARGE = ["tobias", "ines", "jewel2"]; // these hang in the cabinet until they have a hook
const MODEL = { pliers: "pliers", jewel: "jewel", knocker: "knocker" };

// ---------- the shelf ----------
/** What stands on it: everything found that is a thing and not a statue, an heirloom only as good as it has become. */
const kept = (meta) => Object.keys(meta.found).filter((id) => { const x = D.LOOT[id]; return x && !["statue", "letter"].includes(x.kind) && !LARGE.includes(id) && !meta.hung.includes(id) && !(x.kind === "heirloom" && x.level < (meta.heirlooms[x.id] || 0)); });
let boards = null, made = "", busy = Promise.resolve(), stand = null, list = [];
const down = new THREE.Raycaster();
/** The heights at which something can stand in o, seen from above at (x, z), highest first. */
function floors(o, x, z, from) {
  o.updateWorldMatrix(true, true);
  down.set(V(x, from, z), V(0, -1, 0));
  return down.intersectObject(o, true).filter((h) => h.face.normal.clone().transformDirection(h.object.matrixWorld).y > 0.7).map((h) => h.point.y);
}
/** Fills the shelf. Does nothing when it already holds the right things. */
export function fill(P, meta) {
  const ids = kept(meta), key = ids.join();
  if (key !== made) { made = key; busy = put(P, ids, key); }
  return busy; // whoever asks while it is still being filled waits for it, too
}
async function put(P, ids, key) {
  await Promise.all([Goods.need(ids.map((id) => MODEL[id]).filter(Boolean)), M.load(Goods.MINIS.filter((n) => !M.ready(n)))]);
  if (key !== made) return;
  stand?.removeFromParent();
  stand = new THREE.Group();
  list = [];
  P.group.add(stand);
  if (!boards) {
    P.shelf.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(P.shelf).translate(P.group.position.clone().negate()), mid = box.getCenter(V(0, 0, 0)), all = floors(P.shelf, mid.x + P.group.position.x, mid.z + P.group.position.z, box.max.y - 0.06);
    boards = { x: mid.x, z: mid.z, wide: box.max.x - box.min.x - 0.12, deep: box.max.z - box.min.z - 0.05, rows: all.map((y, i) => ({ y, h: (i ? all[i - 1] : box.max.y) - y - 0.04 })).filter((r) => r.y > 0.25 && r.h > 0.12) };
  }
  // the ones at the height of your eyes first
  const rows = [...boards.rows].sort((a, b) => Math.abs(a.y - 1.25) - Math.abs(b.y - 1.25)), per = Math.max(4, Math.ceil(ids.length / rows.length));
  ids.forEach((id, i) => {
    const b = rows[Math.floor(i / per)], n = Math.min(per, ids.length - Math.floor(i / per) * per), cell = boards.wide / Math.max(3, n), o = Goods.find(id), g = new THREE.Group();
    const box = new THREE.Box3().setFromObject(o), s = box.getSize(V(0, 0, 0)), c = box.getCenter(V(0, 0, 0)), fit = Math.min(1.9, (cell * 0.8) / s.x, (b.h * 0.85) / s.y, (boards.deep * 0.85) / s.z);
    o.position.set(-c.x, -box.min.y, -c.z);
    g.add(o);
    g.scale.setScalar(fit);
    g.position.set(boards.x + ((i % per) - (n - 1) / 2) * cell, b.y, boards.z);
    g.rotation.y = 0.35 * Math.sin(i * 2.7);
    stand.add(g);
    list.push({ id, g });
  });
}

/** What stands on the shelf, for whoever walks in front of it: { at, label, reach, g, about }. */
export const onShelf = () => list.map(({ id, g }) => ({ g, about: aboutLoot(id), at: middle(g), label: nameOf(id), reach: 2.4 }));
/** The room may have been put elsewhere since it was last drawn (you look into it from the hall): its place is worked out anew. */
const middle = (g) => { g.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(g).getCenter(V(0, 0, 0)); };

// ---------- the room as a picture ----------
/** Puts the parlour where it can be walked in, or seen into from the hall (at). Returns what takes it away again. */
export function show(P, at = [0, 0]) {
  const t = T.T, was = [t.board, t.side, t.field, t.props, t.die, ...(t.arena ? [t.arena] : [])].map((o) => [o, o.visible]), board = M.board("wood", T.SIDE);
  for (const [o] of was) o.visible = false;
  board.position.y = T.BOARD_Y;
  t.root.add(board);
  for (const o of [P.group, t.root]) { o.position.set(at[0], 0, at[1]); o.visible = true; }
  T.lampOn(true);
  P.tall.visible = true;
  return () => {
    board.removeFromParent();
    for (const [o, v] of was) o.visible = v;
    for (const o of [P.group, t.root]) { o.position.set(0, 0, 0); o.visible = false; }
    P.door.set(0);
  };
}

// ---------- the room on foot ----------
export function parlour(ctx) {
  const { P, meta } = ctx, r = room(), L = W.lights, X = D.NIGHT.room, away = show(P);
  r.id = "parlour";
  r.colliders = P.colliders;
  P.door.set(0);
  // the table's lamps as well as your lantern, those too that are out: this is the light of the events, and everything in here is ready for it
  const lamps = [L.spot, L.fill, L.cold, L.lantern, L.foe, L.back];
  for (const l of lamps) l.visible = true;
  L.level = 0.8;
  const back = []; // what is put right again when you leave
  r.offs.push(away, () => { for (const l of lamps) l.visible = false; L.level = 0; P.window.state.flash = 0; for (const fn of back) fn(); });
  const keep = (o) => { const p = o.position.clone(), q = o.quaternion.clone(); back.push(() => { o.position.copy(p); o.quaternion.copy(q); }); return o; };

  r.thing({ at: V(0, 0.8, 1.12), label: D.NIGHT.sit, reach: 2, fn: () => ctx.sit() });
  r.thing({ at: V(-2.55, 1.2, -0.4), label: D.NIGHT.back, reach: 1.6, fn: () => ctx.go("hall") });
  // the shelf, a thing at a time
  for (const { g, about, ...t } of onShelf()) r.thing({ ...t, fn: () => ctx.lift(g, about) });

  // what you make of a thing, another word for it each time
  const seen = {}, say = (what) => { const all = X.say[what], i = (seen[what] = (seen[what] ?? -1) + 1); ctx.say(all[i % all.length], { hold: 4.2 }); };

  // the clock goes back an hour, and strikes
  const minute = keep(P.minuteHand), hour = keep(P.hourHand);
  r.thing({ at: V(-1.95, 1.6, -2.3), label: D.CLUE.clock, reach: 1.8, fn: async () => {
    const a = minute.rotation.z, b = hour.rotation.z;
    for (let i = 0; i < 9; i++) A.play("tick" + (1 + (i % 4)), { gain: 0.3, rate: 0.7, delay: i * 0.2, pos: [-1.95, 1.6, -2.4] });
    await tween(1.9, (k) => { minute.rotation.z = a + 2 * PI * k; hour.rotation.z = b + (PI / 6) * k; });
    A.play("toll", { gain: 0.22, rate: 0.7, pos: [-1.95, 1.6, -2.4] });
    say("clock");
  } });
  // the portrait is pushed from behind
  let told = false;
  const portrait = keep(P.portrait), hers = (ctx.hers ||= R.shadePicture(meta)); // for as long as you walk through the house this time
  if (hers) back.push(Diary.change(portrait));
  r.thing({ at: V(0.585, 1.46, -2.66), label: X.portrait, reach: 1.8, fn: async () => {
    if (hers) { // that isn't the picture that hung here
      if (!meta.shade) { meta.shade = true; ctx.commit(); }
      A.play("breath", { gain: 0.2, rate: 0.5, dur: 2.4, pos: [0.58, 1.46, -2.7] }); A.play("toll", { gain: 0.09, rate: 0.45, delay: 0.3 });
      return ctx.say(D.SHADE.say, { hold: 7 });
    }
    if (meta.shade && !told) { told = true; if (R.hint(meta, "shadeAfter")) { ctx.commit(); return ctx.say(D.SHADE.after, { hold: 4.5 }); } }
    const z = portrait.position.z, a = portrait.rotation.z;
    A.play("squeak1", { gain: 0.3, rate: 0.5, pos: [0.58, 1.46, -2.7] });
    say("portrait");
    await tween(0.9, (k) => { portrait.position.z = z + 0.05 * Math.sin(k * PI); portrait.rotation.z = a + (a ? -a : 0.13) * k; });
    A.play("woodhit3", { gain: 0.25, rate: 0.8, pos: [0.58, 1.46, -2.7] });
  } });
  // the cabinet: a leaf at a time, and the wax that somebody has put away
  const leaves = P.cabinetDoors.map(keep), at = P.cabinet.position, inside = floors(P.cabinet, at.x, at.z + 0.08, 1.95), sill = inside[0] ?? 1.32;
  let open = false;
  r.thing({ at: V(1.62, 1.5, -1.95), label: X.cupboard, reach: 1.7, fn: async () => {
    const from = leaves.map((o) => o.rotation.y);
    open = !open;
    A.play("hinge", { gain: 0.35, rate: 0.7, pos: [1.6, 1.5, -2] });
    const to = open ? [-1.75, 1.9, from[2], from[3]] : P.cabinetDoors.map((o, i) => (i < 2 ? (i ? 0.1 : -0.04) : from[i]));
    await tween(1.3, (k) => leaves.forEach((o, i) => (o.rotation.y = from[i] + (to[i] - from[i]) * k)));
    if (wax) wax.hidden = !open;
    if (open) say("cupboard");
  } });
  const wax = ctx.left("hall").includes("wax1") ? ctx.lay(r, "wax1", at.x, sill, at.z + 0.12, { ry: 0.3, reach: 2, force: true, hidden: true }) : null;
  // the television has nothing on, and shows it
  const screen = P.tvScreen, dull = screen.material, rt = Telly.target(), snow = Telly.tube(rt), eye = Telly.eye(), u = snow.uniforms;
  back.push(() => { screen.material = dull; screen.visible = false; snow.dispose(); rt.dispose(); });
  r.thing({ at: V(2.2, 0.9, -1.6), label: X.telly, reach: 1.7, fn: async () => {
    screen.material = snow; screen.visible = true;
    A.play("switch", { gain: 0.35, pos: [2.2, 0.9, -1.6] });
    A.play("noise_01", { gain: 0.16, dur: 2.4, pos: [2.2, 0.9, -1.6] });
    // this room, from behind you, for as long as it takes to be sure
    let next = 0;
    await tween(3.4, (k) => {
      if (k >= next) { next += 0.04; Telly.take(rt, eye, { hide: [screen] }); }
      u.t.value = G.reducedFlicker ? 3 : 3 + k * 3.4;
      u.on.value = Math.min(1, k * 9, (1 - k) * 14);
      u.bad.value = 1 - 0.85 * Math.min(1, Math.max(0, (k - 0.22) * 6), Math.max(0, (0.86 - k) * 8));
    }, (k) => k);
    screen.visible = false;
    say("telly");
  } });
  // the window: for as long as it lightens you can see the wood
  let flash = -1;
  r.thing({ at: V(2.5, 1.55, -0.35), label: D.CLUE.window, reach: 1.9, fn: async () => { flash = 0; A.play("thunder", { gain: 0.24, low: 800, delay: 1.1 }); await wait(1.2); say("window"); } });
  r.tick((dt) => { if (flash < 0) return; flash += dt; const k = flash > END ? 0 : flicker(flash); P.window.state.flash = k; if (flash > END) flash = -1; });
  // the rocking chair is set going, and somebody stops it
  const rocker = keep(P.rocking), rest = rocker.rotation.y;
  rocker.rotation.order = "YXZ";
  r.thing({ at: V(1.95, 0.7, 1.65), label: X.rocker, reach: 1.7, fn: async () => {
    for (let i = 0; i < 3; i++) A.play("creak", { gain: 0.2, rate: 0.8 + 0.1 * i, delay: i * 1.1, dur: 0.9, pos: [1.95, 0.3, 1.65] });
    await tween(3.4, (k) => (rocker.rotation.x = 0.13 * Math.sin(k * 21) * (1 - k * 0.35)), (k) => k);
    A.play("woodhit2", { gain: 0.3, rate: 0.7, pos: [1.95, 0.1, 1.65] });
    rocker.rotation.set(0, rest, 0);
    say("rocker");
  } });
  // the tall chair turns to whoever looks at it
  const tall = keep(P.tall);
  r.thing({ at: V(0, 1.1, -1.45), label: D.HOUSE.chair, reach: 1.8, fn: async () => {
    const a = tall.rotation.y, w = ctx.walk.pos, to = Math.max(-0.5, Math.min(0.5, Math.atan2(w.x, w.z + 1.45)));
    A.play("wooden_02", { gain: 0.35, rate: 0.55, pos: [0, 0.2, -1.45] });
    await tween(1.1, (k) => (tall.rotation.y = a + (to - a) * k));
    say("tall");
  } });

  r.lights(0);
  r.air = { glow: 3.6, dist: 9, hemi: 1.1, density: 0.04 };
  r.sound = { rain: 0.14 };
  r.start = () => ({ x: -2.05, z: -0.4, yaw: -PI / 2 });
  return r;
}
