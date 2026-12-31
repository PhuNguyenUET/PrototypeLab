// What you carry, on the table where you can see it: your Buttons in stacks and every relic as the thing it is,
// down the left side of the board. Both stay there through boards, fights and events.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as D from "./data.js";
import * as R from "./rules.js";
import * as T from "./table.js";
import * as U from "./ui.js";
import * as Relics from "./relics.js";
import { buttonShape, BUTTONS } from "./things.js";

const { THREE, G } = W;
const MAX = 160, PILE = 10, COLS = 4, BIG = 1.4; // the Buttons are a little larger than life: they are money
const group = new THREE.Group(), shelf = new THREE.Group(), things = new Map();
let pile = null, spots = null, shown = 0, gen = 0, owner = null, moving = Promise.resolve();
T.onReset(reset);
const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

function build() {
  pile = new THREE.InstancedMesh(buttonShape(), new THREE.MeshPhysicalMaterial({ roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.3 }), MAX);
  pile.castShadow = pile.receiveShadow = true;
  pile.frustumCulled = false;
  pile.count = 0;
  for (let i = 0; i < MAX; i++) pile.setColorAt(i, new THREE.Color(BUTTONS[Math.floor(hash(i) * BUTTONS.length)]).multiplyScalar(0.8 + 0.4 * hash(i + 50)));
  spots = new THREE.Group();
  group.add(pile, shelf, spots);
  T.T.root.add(group);
  T.pickable(spots, { r: 0.055, h: 0.06, kind: "keep", tip: () => [U.el("b", "", `${T.run().buttons} Buttons`)] }).position.set(-0.54, T.TOP + 0.03, 0.185);
  W.onFrame((dt) => {
    const r = T.run();
    group.visible = !!r && (T.T.board.visible || !!T.T.arena || T.T.view === "stage");
    if (group.visible) for (const t of things.values()) t.update?.(G.time, dt);
  });
}
// ---------- the Buttons ----------
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
const high = () => Math.max(PILE, Math.ceil(Math.min(MAX, shown) / 16));
/** Where Button i lies. off: 0 there, 1 still in the air (or already gone). */
function lay(i, off = 0) {
  const n = high(), k = Math.floor(i / n), up = i % n, row = Math.floor(k / COLS), col = k % COLS, size = BIG * (0.88 + 0.16 * hash(i + 9));
  p.set(-0.503 - col * 0.0335 - (row % 2) * 0.016 + (hash(i) - 0.5) * 0.004, T.TOP + up * 0.00345 * BIG, 0.236 - row * 0.0325 + (hash(i + 3) - 0.5) * 0.004);
  e.set(0.05 * (hash(i + 5) - 0.5), hash(i) * 6.3, 0.05 * (hash(i + 7) - 0.5));
  if (off > 0) { p.y += off * 0.2; p.x += off * (0.06 + 0.05 * hash(i + 1)); p.z += off * 0.04 * (hash(i + 2) - 0.5); e.x += off * (3 + 4 * hash(i + 4)); e.z += off * 3 * (hash(i + 6) - 0.5); }
  m4.compose(p, q.setFromEuler(e), s.set(size, BIG, size));
  pile.setMatrixAt(i, m4);
}
function count(n) { const c = U.layers.hud?.querySelector(".purse .stat span"); if (c) c.textContent = n; }
/** Lays out n Buttons at once. */
function set(n) {
  shown = n;
  pile.count = Math.min(MAX, n);
  for (let i = 0; i < pile.count; i++) lay(i);
  pile.instanceMatrix.needsUpdate = true;
}
/** They drop on the stacks one by one, or are taken off them. Resolves when the last one lies still. */
async function change(n) {
  const from = shown, now = gen, more = n > from, a = Math.min(MAX, Math.min(from, n)), b = Math.min(MAX, Math.max(from, n)), many = b - a;
  if (!many || G.auto || !group.visible) { set(n); count(n); return; }
  count(from);
  if (more) { const was = high(); shown = n; if (high() !== was) for (let i = 0; i < a; i++) lay(i); }
  pile.count = b;
  const fall = 0.34, gap = Math.min(0.085, 1.5 / many), total = fall + gap * (many - 1);
  let landed = 0;
  await W.tween(total, (k) => {
    if (now !== gen) return;
    const t = k * total;
    for (let j = 0; j < many; j++) {
      const i = more ? a + j : b - 1 - j, u = Math.max(0, Math.min(1, (t - j * gap) / fall));
      lay(i, more ? 1 - u * u : u * u);
      if (more ? u <= 0 : u >= 1) { m4.makeScale(0, 0, 0); pile.setMatrixAt(i, m4); }
    }
    pile.instanceMatrix.needsUpdate = true;
    const done = Math.min(many, Math.max(0, Math.floor((t - (more ? fall : 0)) / gap) + 1));
    if (done > landed && (more ? t >= fall : true)) {
      landed = done;
      if (landed % Math.ceil(many / 18) === 0 || landed === many) A.play("dice" + (1 + (landed % 4)), { gain: 0.16, rate: 2 + 0.05 * (landed % 7), dur: 0.09, pos: [-0.54, 0.8, 0.2] });
      count(more ? from + Math.round(((n - from) * landed) / many) : from - Math.round(((from - n) * landed) / many));
    }
  }, (x) => x);
  if (now === gen) { set(n); count(n); }
}
/** The stacks as they should be. look: the camera leans over to them while they grow. */
export function buttons({ look = false, back = true } = {}) {
  const r = T.run();
  if (!pile || !r) return moving;
  const n = r.buttons;
  return (moving = moving.then(async () => {
    if (n === shown || owner !== T.run()) return;
    const lean = look && n > shown && !G.auto;
    if (lean) await W.camTo([-0.33, 1.2, 0.74], [-0.5, 0.8, 0.15], 0.75, 30);
    await change(n);
    if (lean) { await W.wait(0.55); if (back) T.frameBoard(0.6); }
  }));
}

/** What lies on the table: the counter says no more than that. */
export const lying = (r) => (pile && owner === r && !G.auto ? shown : r.buttons);

// ---------- the relics ----------
// (what was found in the house for good stands on the shelf behind the table: oldroom.js)
const list = (r) => [
  ...r.relics.map((id) => ({ key: "r:" + id, model: id, it: D.RELICS[id], effect: D.RELICS[id].effect, cost: D.RELICS[id].cost })),
  ...(r.trophies || []).map((id) => ({ key: "t:" + id, model: id, it: D.TROPHIES[id], effect: D.TROPHIES[id].effect })),
  ...r.keepsakes.map((id) => ({ key: "k:" + id, model: id, it: D.KEEPSAKES[id], effect: D.KEEPSAKES[id].effect })),
  ...R.smallKept(r).map((id) => ({ key: "s:" + id, model: "s:" + id, it: D.SMALL[id], effect: D.SMALL[id].effect }))];
/** The i-th of n places, in rows from the front to the lantern, and how large a thing may be there: the fewer, the larger. */
function place(i, n) {
  const cols = n > 15 ? 4 : n > 8 ? 3 : 2, rows = Math.max([4, 5, 6][cols - 2], Math.ceil(n / cols)), row = Math.floor(i / cols), col = i % cols;
  return [[-0.508, -0.5, -0.496][cols - 2] - col * [0.084, 0.064, 0.047][cols - 2] - (row % 2) * 0.01, 0.082 - row * (0.31 / rows), [1.32, 1.12, 0.95][cols - 2]];
}
function relics(fresh) {
  const r = T.run(), all = list(r), n = all.length;
  for (const [key, t] of things) if (!all.some((x) => x.key === key)) { T.unpickable(t.hit); t.g.removeFromParent(); things.delete(key); }
  all.forEach((x, i) => {
    const [px, pz, big] = place(i, n);
    let t = things.get(x.key);
    if (t) { t.g.position.set(px, T.TOP, pz); t.g.scale.setScalar(big); return; }
    if (!Relics.has(x.model)) return;
    const o = Relics.model(x.model), g = new THREE.Group();
    // all of a size: what is long is a little smaller, what is tiny a little larger than life
    const box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3()), k = Math.min(0.06 / Math.max(size.x, size.z), 0.064 / size.y, 1.7), c = box.getCenter(new THREE.Vector3());
    o.scale.multiplyScalar(k);
    o.position.set(-c.x * k, -box.min.y * k, -c.z * k);
    g.add(o);
    g.position.set(px, T.TOP, pz);
    g.scale.setScalar(big);
    g.rotation.y = 0.45 + 0.5 * (hash(i + 21) - 0.5);
    shelf.add(g);
    t = { g, k, update: o.userData.update };
    t.hit = T.pickable(g, { r: 0.025, h: 0.05, kind: "keep", tip: () => [U.el("b", "", x.it.name), x.effect, x.cost, U.el("p", "dim", x.it.text)] });
    things.set(x.key, t);
    if (!fresh && !G.auto && group.visible) settle(t);
  });
}
/** Put down softly in its place, from a hand's breadth above it. */
function settle(t) {
  const turn = t.g.rotation.y, big = t.g.scale.x, at = t.g.position.clone();
  return W.tween(0.6, (u) => { const a = (1 - u) ** 2; t.g.position.set(at.x, at.y + 0.055 * a, at.z + 0.02 * a); t.g.rotation.y = turn + 0.35 * a; t.g.scale.setScalar(big * (1 - 0.5 * (1 - Math.min(1, u * 2.5)) ** 2)); }, (x) => x).then(() => A.clack([-0.55, 0.8, 0], 0.35));
}
let glowMap = null;
const glow = () => (glowMap ??= W.canvasTex(256, 256, (x) => {
  x.fillStyle = "#000"; x.fillRect(0, 0, 256, 256);
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 126);
  for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `rgba(255,255,255,${((1 - i / 12) ** 2.4).toFixed(3)})`);
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
}));
/**
 * Something is yours now. The light goes down, the thing comes up in front of your eyes and turns once in a glow of its own,
 * with its name under it; then it goes to its place on the table. A click or a key sends it there at once.
 */
export async function found(id, it) {
  if (G.auto || !Relics.has(id) || !T.run()) return sync();
  const now = G.gen, cam = W.camera, L = W.lights, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hold = new THREE.Group(), inner = Relics.model(id), box = new THREE.Box3().setFromObject(inner), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = 0.052 / Math.max(size.x, size.y, size.z), turn = new THREE.Group();
  inner.scale.multiplyScalar(k); inner.position.set(-c.x * k, -c.y * k, -c.z * k);
  turn.add(inner);
  turn.rotation.x = size.y < Math.max(size.x, size.z) * 0.4 ? 0.9 : 0.25; // what lies flat is tipped towards you
  hold.add(turn);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: glow(), color: 0xe89a48, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.position.z = -0.05;
  // dust that is drawn up past it
  const N = 46, at = new Float32Array(N * 3), dust = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(at, 3)), new THREE.PointsMaterial({ map: glow(), color: 0xffc47a, size: 0.0024, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  dust.frustumCulled = false;
  hold.add(halo, dust);
  W.scene.add(hold);
  const words = U.el("div", "found");
  words.append(U.el("h2", "", it.name), U.rule(it.effect, "", "p"));
  if (it.cost) words.append(U.rule(it.cost, "found__cost", "p"));
  U.layers.over.parentElement.append(words);
  A.play("gong", { gain: 0.16, rate: 0.6 });
  A.play("toll", { gain: 0.1, rate: 0.55, delay: 0.35 });
  A.play("breath", { gain: 0.14, rate: 0.7, dur: 2 });
  let t = 0, end = 2.9, skip = null;
  const level = L.level, shine = L.glow, near = L.lanternLevel || 0, tint = L.lantern.color.getHex(), place = L.lantern.position.clone();
  const over = new Promise((r) => (skip = r)), stop = (e) => { if (t > 0.5 && (e.type !== "keydown" || ["Enter", " ", "Escape", "e", "E"].includes(e.key))) { e.preventDefault(); e.stopImmediatePropagation(); end = Math.min(end, t); } };
  addEventListener("pointerdown", stop, true); addEventListener("keydown", stop, true);
  const q0 = new THREE.Quaternion(), pos = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(cam.quaternion).add(cam.position);
  const off = W.onFrame((dt) => {
    t += dt;
    if (now !== G.gen || t >= end) return skip();
    const up = 1 - (1 - Math.min(1, t / 1.05)) ** 3, lit = Math.min(1, t / 0.9);
    hold.position.copy(pos(0, 0.012 - 0.09 * (1 - up), -0.235));
    hold.quaternion.copy(q0.copy(cam.quaternion));
    turn.rotation.y = still ? 0.2 : -2.6 * (1 - up) + (t - 2) * 0.34;
    turn.scale.setScalar(0.55 + 0.45 * up);
    halo.material.opacity = 0.95 * lit * (still ? 1 : 0.93 + 0.07 * Math.sin(t * 3.1));
    halo.scale.setScalar(0.7 + 0.4 * up);
    dust.material.opacity = 0.75 * lit;
    for (let i = 0; i < N; i++) { const a = hash(i) * 6.3 + t * 0.5 * (hash(i + 3) - 0.3), r = 0.02 + 0.05 * hash(i + 7), h = (hash(i + 11) + t * (0.1 + 0.16 * hash(i + 5))) % 1; at[i * 3] = Math.cos(a) * r * (1.25 - 0.5 * h); at[i * 3 + 1] = -0.06 + 0.13 * h; at[i * 3 + 2] = Math.sin(a) * r * 0.6; }
    dust.geometry.attributes.position.needsUpdate = true;
    L.level = level * (1 - 0.72 * lit); L.glow = shine * (1 - 0.72 * lit);
    L.lantern.color.set(0xffcf96); L.lantern.position.copy(pos(-0.09, 0.1, -0.1)); L.lanternLevel = 0.3 * lit;
  });
  await over;
  off();
  removeEventListener("pointerdown", stop, true); removeEventListener("keydown", stop, true);
  words.remove();
  const dark = () => { L.lantern.color.set(tint); L.lantern.position.copy(place); L.lanternLevel = near; };
  halo.removeFromParent(); dust.removeFromParent();
  if (now === G.gen) {
    // put away: lifted a little, then down and in to you in a bow, tipping over, as into a pocket. Out of sight it is in its place on the table
    sync(true);
    const own = T.run()?.house ? null : things.get("r:" + id) || things.get("t:" + id) || things.get("k:" + id), tip = turn.rotation.x;
    if (own) own.g.visible = false;
    A.play("paper1", { gain: 0.16, rate: 0.6 });
    await W.tween(0.85, (u) => {
      const d = Math.max(0, (u - 0.16) / 0.84), down = d * d * (1.6 - 0.6 * d), rise = Math.sin(Math.min(1, u / 0.4) * Math.PI) * 0.005;
      hold.position.copy(pos(-0.045 * down * d, 0.012 + rise - 0.165 * down, -0.235 + 0.085 * Math.sin((down * Math.PI) / 2)));
      hold.quaternion.copy(cam.quaternion);
      turn.rotation.x = tip + 0.8 * down; hold.scale.setScalar(1 - 0.3 * down);
      L.level = level * (0.28 + 0.72 * u); L.glow = shine * (0.28 + 0.72 * u); L.lantern.position.copy(hold.position).addScaledVector(pos(0, 0, 0).sub(hold.position), 0.45); L.lantern.position.y += 0.1; L.lanternLevel = 0.3 * (1 - u); });
    if (own) own.g.visible = true;
    if (own && now === G.gen && group.visible) settle(own);
  }
  dark();
  hold.removeFromParent();
  halo.material.dispose(); dust.material.dispose(); dust.geometry.dispose();
}
/** What was taken from you makes itself felt: it jumps where it lies. */
export function stir(id) {
  const t = things.get("r:" + id);
  if (!t || G.auto) return;
  const turn = t.g.rotation.y;
  W.tween(0.7, (k) => { t.g.position.y = T.TOP + 0.045 * Math.abs(Math.sin(k * Math.PI * 2)) * (1 - k); t.g.rotation.y = turn + 0.35 * Math.sin(k * Math.PI * 5) * (1 - k); }, (x) => x);
  A.play("knock2", { gain: 0.22, low: 600, rate: 0.8, pos: [-0.55, 0.8, 0] });
}
/** Everything as the run has it. Drops what is new, unless the run itself is new or it has been shown already. */
export function sync(shown = false) {
  const r = T.run();
  if (!pile) build();
  if (!r) return;
  const fresh = owner !== r;
  if (fresh) { gen++; moving = Promise.resolve(); owner = r; for (const t of things.values()) { T.unpickable(t.hit); t.g.removeFromParent(); } things.clear(); set(r.buttons); }
  relics(fresh || shown === true);
  if (!fresh) buttons();
}
/** The table has been cleared: the hit shapes went with it. */
function reset() { owner = null; gen++; moving = Promise.resolve(); things.clear(); shelf.clear(); if (pile) set(0); if (spots) { spots.clear(); spots.removeFromParent(); pile.removeFromParent(); shelf.removeFromParent(); group.removeFromParent(); pile = spots = null; } }
