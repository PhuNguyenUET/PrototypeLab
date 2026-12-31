// The night after a game: you wake inside the front door, and the house is not as it was. One place is shown at a time
// (hall, cabinet, parlour, or a room of places.js); what you lift up is yours from then on (meta.js). Ends when you sit down.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as U from "./ui.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import * as Goods from "./goods.js";
import { hall, cabinet } from "./hall.js";
import { PLACES, ready as carved } from "./places.js";
import { UPSTAIRS } from "./upstairs.js";
import { ATTIC, letterIn } from "./attic.js";
import * as Diary from "./diary.js";
import { parlour, fill } from "./oldroom.js";
import { haunt } from "./haunt.js";

const { THREE, G, wait, tween } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BUILD = { hall, cabinet, parlour, ...PLACES, ...UPSTAIRS, ...ATTIC };
let api = null, now = null, ctx = null, before = null, sat = null, offs = [];
export const state = () => now;
export const devGo = (id) => go(id, now?.id);

// ---------- light and air: the table's lamps away, the lantern casting shadows ----------
function outdoors() {
  const L = W.lights, S = L.stage, fog = W.scene.fog;
  before = { vis: ["spot", "fill", "cold", "lantern", "foe", "back", "stage"].map((k) => [L[k], L[k].visible]), color: S.color.getHex(), dist: S.distance, decay: S.decay, size: S.shadow.mapSize.x,
    glow: L.glow, flick: L.flick, hemi: L.hemi.intensity, hemiColor: L.hemi.color.getHex(), level: L.level, fog: fog.color.getHex(), density: fog.density, bg: W.scene.background.getHex() };
  for (const [l] of before.vis) l.visible = false;
  S.visible = true;
  S.color.set(0xffa552);
  S.distance = 13; S.decay = 1.6;
  resizeShadow(S, 1024);
  L.flick = 0.5; L.level = 0;
}
/** Each size has a map of its own that is kept: thrown away and made anew every time, a graphics card may still show what was in it before. */
const maps = new Map();
function resizeShadow(l, n) {
  if (l.shadow.map) maps.set(l.shadow.mapSize.x, l.shadow.map);
  l.shadow.mapSize.set(n, n);
  l.shadow.map = maps.get(n) || null;
  l.shadow.camera.updateProjectionMatrix();
}
/** Everything the night put up goes, and the lights are as they were. */
export function leave() {
  if (!before) return;
  const L = W.lights, S = L.stage, fog = W.scene.fog;
  for (const fn of offs.splice(0)) fn();
  now?.dispose();
  now = null; ctx = null; sat = null;
  api.held.visible = false;
  Object.assign(W.rig, { warp: null, after: null });
  for (const [l, v] of before.vis) l.visible = v;
  S.color.set(before.color); S.distance = before.dist; S.decay = before.decay; resizeShadow(S, before.size);
  Object.assign(L, { glow: before.glow, flick: before.flick, level: before.level });
  L.hemi.intensity = before.hemi; L.hemi.color.set(before.hemiColor);
  fog.color.set(before.fog); fog.density = before.density; W.scene.background.set(before.bg);
  for (const o of before.hidden || []) o.visible = true;
  before = null;
  U.layers.screen.querySelector(".lifted")?.remove();
}
function air(r) {
  const L = W.lights, { glow = 4.4, dist = 13, color = 0xffa552, hemi = 0.5, hemiColor = 0x4a3c30, fog = 0x030202, density = 0.1 } = r.air || {};
  L.glow = glow * 0.85; L.stage.distance = dist; L.stage.color.set(color);
  L.hemi.intensity = hemi * 0.7; L.hemi.color.set(hemiColor);
  W.scene.fog.color.set(fog); W.scene.fog.density = density; W.scene.background.set(fog);
}

// ---------- going from one place to the next ----------
/** Makes the shaders of what can be seen, and only of that: the table's own things are put away and would be made again for this light. */
function shaders() {
  const all = W.scene.children;
  W.scene.children = all.filter((o) => o.visible);
  const p = W.ready(W.scene, W.camera);
  W.scene.children = all;
  return p;
}
/** Builds a place in the dark and stands you in it. from: where you come from. */
async function go(id, from = null, { dur = 0.7, quiet = false } = {}) {
  const gen = G.gen, w = api.walk;
  w.on = false;
  api.dom.hidden = true;
  if (!quiet) A.play("door_01", { gain: 0.3, rate: 0.85 });
  await api.fade(1, dur);
  if (gen !== G.gen) return;
  now?.dispose();
  now = null;
  await Promise.all([Goods.need(Goods.NEED[id] || []), W.loadModels(null, Goods.MODELS[id] || [])]);
  await M.load(Goods.MINIS.filter((n) => !M.ready(n)));
  if (id === "parlour" && R.shadePicture(ctx.meta)) await Diary.shadow(ctx.P.painted).catch(() => {});
  if (id === "workshop") await carved();
  if (id === "hall" || id === "parlour") await fill(ctx.P, ctx.meta);
  if (gen !== G.gen) return;
  const r = (now = BUILD[id](ctx));
  r.id = id;
  letterIn(ctx, r);
  Diary.pageIn(ctx, r);
  W.scene.add(r.group);
  r.group.traverse((o) => { if (o.userData.moon) { r.pane = o.userData; r.pane.moon.intensity = r.pane.level; r.pane.state.flash = 0; } });
  const s = r.start?.(from) || { x: 0, z: 0, yaw: 0 };
  air(r);
  api.begin(s.x, s.z, s.yaw);
  Object.assign(w, { space: r, things: r.things, near: null });
  if (r.eye) w.pos.y = r.eye(s.x, s.z);
  W.rig.warp = r.bendCamera || null;
  W.rig.fov = r.fov || 64;
  api.held.visible = !r.noLantern;
  A.scene({ rain: 0.1, music: "walk", ...r.sound });
  await shaders();
  await wait(0.05);
  if (gen !== G.gen) return;
  await api.fade(0, dur * 1.4);
  if (gen === G.gen) r.enter?.(from);
}

/** After a game. meta.between: { line } what you are told; place: what is new. */
export async function play(meta, told, commit, a) {
  const gen = G.gen;
  api = a;
  outdoors();
  before.hidden = W.scene.children.filter((o) => o.isGroup && o.visible && o !== api.held);
  for (const o of before.hidden) o.visible = false;
  ctx = context(meta, commit);
  const house = haunt(api.walk, () => now);
  offs.push(() => { W.lights.sink = 0; }, W.onFrame((dt) => {
    if (gen !== G.gen) return;
    if (now) for (const fn of now.ticks) fn(dt, api.walk);
    house(dt);
  }));
  const place = meta.between?.changed?.place, home = new Promise((resolve) => (sat = resolve));
  for (const l of [told].flat()) {
    if (l) await U.line(l, { hold: 3.4 });
    if (gen !== G.gen) return;
  }
  const news = place ? D.PLACES[place].line : meta.between?.changed?.drift ? D.NIGHT.drift : "";
  if (news) await U.line(news, { hold: 3.4 });
  if (gen !== G.gen) return;
  await go("hall", null, { dur: 0.05, quiet: true });
  if (gen !== G.gen) return;
  const skip = U.button(D.UI.again, () => sat(), "tagbtn walk__again");
  skip.style.pointerEvents = "auto";
  if (meta.runs > 1) api.dom.extra.append(skip);
  if (R.hint(meta, "night")) wait(1.5).then(() => gen === G.gen && U.hint(D.HINTS.night)).then(() => gen === G.gen && now?.id !== "cabinet" && !meta.seen.hints.three && R.hint(meta, "bring") && U.hint(D.HINTS.bring)).then(() => gen === G.gen && R.hint(meta, "run") && U.hint(D.HINTS.run));
  await home;
  if (gen !== G.gen) return;
  const there = now?.id === "parlour";
  if (there) api.held.visible = false;
  A.play("creak", { gain: 0.3 });
  await Promise.all([there ? api.settle() : api.stand(), api.fade(1, there ? 1.7 : 1)]);
}

// ---------- what a place can ask for ----------
function context(meta, commit) {
  const c = {
    meta, commit, P: api.P, get walk() { return api.walk; }, get held() { return api.held; }, halo: api.halo,
    go: (id, from) => go(id, from ?? now?.id),
    sit: () => sat?.(),
    /** Out by the side door: the game is left as it is (main.js shows what comes of it). */
    flee: () => { meta.between.ending = "E"; meta.endings.E = true; commit(); sat?.(); },
    fade: (to, dur) => api.fade(to, dur),
    left: (place) => R.lootIn(meta, place),
    has: (id) => !!meta.found[id],
    say: (text, o) => U.line(text, o),
    alive: ((gen) => () => gen === G.gen)(G.gen),
    /**
     * Lays a find in a room, if it is still there to be found. o: { obj, ry, scale, at (what you look at), reach, before(): an action first, label }
     * Returns its thing, or null.
     */
    lay(r, id, x, y, z, o = {}) {
      if (meta.found[id] || !R.lootIn(meta, r.id || o.place || "").concat(o.force ? [id] : []).includes(id)) return null;
      const obj = o.obj || Goods.find(id, o.h);
      obj.position.set(x, y, z);
      obj.rotation.y = o.ry || 0;
      if (o.scale) obj.scale.multiplyScalar(o.scale);
      r.add(obj);
      if (obj.userData.update) r.tick(() => obj.userData.update(G.time));
      const at = o.at || new THREE.Box3().setFromObject(obj).getCenter(V(0, 0, 0));
      const t = r.thing({ at, label: nameOf(id), reach: o.reach || 1.9, obj, hidden: o.hidden, fn: async () => {
        if (o.first && (await o.first()) === false) return;
        r.drop(t);
        await take(id, obj);
        await o.then?.();
      } });
      return t;
    },
    lift, nameOf, take,
  };
  return c;
}
export const nameOf = (id) => { const x = D.LOOT[id]; return x.kind === "statue" ? D.ROLES[x.role].name : x.kind === "heirloom" ? D.HEIRLOOMS[x.id].name : x.name; };
/** What is said of a thing: [name, what it does, its line, icon] */
/** A find that is yours already, for looking at it again. */
export const aboutLoot = (id) => { const x = D.LOOT[id], h = x.kind === "heirloom" ? D.HEIRLOOMS[x.id] : null; return h ? { name: h.name, icon: h.icon, effect: h.effect[x.level - 1], text: h.text } : { name: x.name, icon: x.icon, effect: x.effect || "", text: x.text }; };
function about(id) {
  const x = D.LOOT[id];
  if (x.kind === "statue") return { name: nameOf(id), icon: D.ROLES[x.role].post.icon, effect: D.ROLES[x.role].post.text, note: D.NIGHT.guest, text: x.text };
  if (x.kind === "heirloom") { const h = D.HEIRLOOMS[x.id]; return { name: h.name, icon: h.icon, effect: h.effect[x.level - 1], text: h.text }; }
  return { name: x.name, icon: x.icon, effect: x.effect || "", note: x.kind === "belonging" ? D.NIGHT.belongs : "", text: x.text };
}
export function aboutRole(role) {
  const d = D.ROLES[role];
  return { name: d.name, icon: d.post.icon, effect: d.post.text, note: "", text: d.about[0] };
}
/** Something is found: lifted up, looked at, kept. */
async function take(id, obj) {
  const x = R.find(ctx.meta, id);
  if (!x) return;
  ctx.commit();
  await lift(obj, { ...about(id), statue: x.kind === "statue", take: true });
  obj.removeFromParent();
}
/** The same by day, between two boards: a = { walk, held, dom } of the house. */
export function lookAt(obj, info, a) { api ??= a; return lift(obj, info); }
/**
 * Holds a thing up in front of you, turning in the light, until it is put away. Mouse: turn it.
 * act: [label, fn], a second button. With a third, { title, options: [[label, fn], ...] }, that button asks first.
 */
async function lift(obj, { name, icon, effect, note, text, statue = false, take: keep = false, act = null }) {
  const gen = G.gen, w = api.walk, cam = W.camera, was = { parent: obj.parent, pos: obj.position.clone(), rot: obj.rotation.clone(), scale: obj.scale.clone() };
  w.on = false;
  api.dom.prompt.textContent = "";
  // its middle is what turns
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj), mid = box.getCenter(V(0, 0, 0)), size = box.getSize(V(0, 0, 0)), biggest = Math.max(size.x * 0.75, size.y, size.z * 0.75);
  const holder = new THREE.Group();
  W.scene.add(holder);
  holder.position.copy(mid);
  holder.updateMatrixWorld(true);
  holder.attach(obj);
  const want = 0.24 / biggest, from = mid.clone(), q = cam.quaternion, L = W.lights, glow = L.glow;
  const at = () => V(0, 0.045, -0.62).applyQuaternion(q).add(cam.position);
  const flat = size.y < Math.max(size.x, size.z) * 0.35 && !statue; // what lies flat is tipped towards you
  A.play(statue ? "woodhit3" : "wooden_02", { gain: 0.25, rate: 0.8 });
  A.play(statue ? "gong" : "toll", { gain: statue ? 0.14 : 0.1, rate: statue ? 0.7 : 0.9, delay: 0.25 });
  // the world falls back
  const dim = U.el("div", "lifted");
  const head = U.el("h2", "", name), eff = U.el("p", "lifted__effect");
  if (effect) eff.append(U.ico(icon), U.rule(effect, "", "span"));
  dim.append(head);
  if (effect) dim.append(eff);
  if (note) dim.append(U.el("p", "lifted__note", note));
  dim.append(U.el("p", "lifted__text", text || ""));
  let done;
  const kept = new Promise((r) => (done = r)), button = U.button(keep ? D.NIGHT.keep : D.UI.back, () => done(), "tagbtn");
  if (act) {
    const first = U.button(act[0], () => {
      if (!act[2]) { act[1](); done(); return; }
      const row = U.el("div", "lifted__ask"), old = [...dim.children].filter((x) => x !== head);
      for (const [label, fn] of act[2].options) row.append(U.button(label, () => { fn(); done(); }, "tagbtn"));
      for (const x of old) x.hidden = true;
      const title = U.el("p", "lifted__title", act[2].title), back = U.button(D.UI.back, () => { title.remove(); row.remove(); back.remove(); for (const x of old) x.hidden = false; first.focus({ preventScroll: true }); }, "tagbtn");
      dim.append(title, row, back);
      row.firstChild.focus({ preventScroll: true });
    }, "tagbtn");
    dim.append(first);
  }
  dim.append(button);
  U.layers.screen.append(dim);
  button.focus({ preventScroll: true });
  const key = (e) => { if ((["e", "E", "ê", "Ê", "Escape"].includes(e.key) || e.code === "KeyE") && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); done(); } };
  let turn = 0, tip = 0, k = 0, gone = 0;
  const move = (e) => { turn += e.movementX * 0.006; tip = Math.max(-0.6, Math.min(0.9, tip + e.movementY * 0.004)); };
  if (document.pointerLockElement) document.exitPointerLock();
  addEventListener("keydown", key, true);
  addEventListener("pointermove", move);
  const facing = api.walk.yaw + Math.PI * 0, up = V(0, 1, 0).applyQuaternion(q), base = new THREE.Quaternion();
  // upright as you see it, even where the house is not
  const level = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(1, 0, 0).applyQuaternion(q).normalize(), up, V(0, 0, 1).applyQuaternion(q)));
  const start = holder.quaternion.clone(), face0 = obj.rotation.y;
  void facing; void face0;
  const off = W.onFrame((dt) => {
    k = Math.min(1, k + dt / 0.75);
    const e = 1 - (1 - k) ** 3;
    holder.position.lerpVectors(from, at(), e);
    // kept: put away. Lifted a little, then down and in to you in a bow, tipping over, as into a pocket
    const d = Math.max(0, (gone - 0.12) / 0.88), down = d * d * (1.6 - 0.6 * d);
    if (gone) holder.position.add(V(-0.05 * down * d, 0.012 * Math.sin(Math.min(1, gone / 0.35) * Math.PI) - 0.42 * down, 0.3 * Math.sin((down * Math.PI) / 2)).applyQuaternion(q));
    holder.scale.setScalar((1 + (want - 1) * e) * (1 - gone * 0.4));
    base.setFromEuler(new THREE.Euler((flat ? 0.95 : 0.12) + tip + 0.8 * down, Math.sin(G.time * 0.35) * 0.35 + turn, 0));
    holder.quaternion.slerpQuaternions(start, level.clone().multiply(base).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -was.rot.y, 0))), e);
    L.glow = glow * (1 - 0.72 * e * (1 - gone));
    L.stage.position.lerpVectors(L.stage.position, V(0.2, 0.24, -0.16).applyQuaternion(q).add(cam.position), e);
  });
  const lamp = api.held.visible;
  api.held.visible = false;
  // the lantern set down behind it would throw its light the wrong way: the key light comes from beside your head
  const after = W.rig.after;
  W.rig.after = null;
  L.stage.position.copy(cam.position);
  await kept;
  removeEventListener("keydown", key, true);
  removeEventListener("pointermove", move);
  dim.remove();
  if (gen !== G.gen) { off(); holder.removeFromParent(); return; }
  if (keep) { A.play("paper2", { gain: 0.25, rate: 0.8 }); await tween(0.9, (x) => (gone = x), (x) => x); }
  off();
  L.glow = glow;
  W.rig.after = after;
  if (was.parent && !keep) { was.parent.attach(obj); obj.position.copy(was.pos); obj.rotation.copy(was.rot); obj.scale.copy(was.scale); }
  holder.removeFromParent();
  api.held.visible = lamp;
  w.keys.clear();
  w.on = true;
}
