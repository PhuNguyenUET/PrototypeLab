// What you carry, on the table where you can see it: your Buttons in stacks and every relic as the thing it is,
// down the left side of the board. Both stay there through boards, fights and events.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as D from "./data.js";
import * as R from "./rules.js";
import * as T from "./table.js";
import * as U from "./ui.js";
import * as Relics from "./relics.js";
import { buttonShape, BUTTONS, heirloomName } from "./things.js";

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
const list = (r) => [...R.heirlooms(r).map(({ id, level }) => ({ key: "h:" + id, model: heirloomName(id), it: D.HEIRLOOMS[id], effect: D.HEIRLOOMS[id].effect[level - 1], own: true })),
  ...r.relics.map((id) => ({ key: "r:" + id, model: id, it: D.RELICS[id], effect: D.RELICS[id].effect, cost: D.RELICS[id].cost })),
  ...r.keepsakes.map((id) => ({ key: "k:" + id, model: id, it: D.KEEPSAKES[id], effect: D.KEEPSAKES[id].effect }))];
/** The i-th of n places, in rows from the front to the lantern, and how large a thing may be there: the fewer, the larger. */
function place(i, n) {
  const cols = n > 15 ? 4 : n > 8 ? 3 : 2, rows = Math.max([4, 5, 6][cols - 2], Math.ceil(n / cols)), row = Math.floor(i / cols), col = i % cols;
  return [[-0.508, -0.5, -0.496][cols - 2] - col * [0.084, 0.064, 0.047][cols - 2] - (row % 2) * 0.01, 0.082 - row * (0.33 / rows), [1.32, 1.12, 0.95][cols - 2]];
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
    t = { g, update: o.userData.update };
    t.hit = T.pickable(g, { r: 0.025, h: 0.05, kind: "keep", tip: () => [U.el("b", "", x.it.name), x.effect, x.cost, U.el("p", "dim", x.it.text)] });
    things.set(x.key, t);
    if (!fresh && !G.auto && group.visible) { // set down in front of you
      g.position.y = T.TOP + 0.16; g.visible = true;
      const y0 = T.TOP + 0.16, turn = g.rotation.y;
      W.tween(0.5, (u) => { g.position.y = T.TOP + (y0 - T.TOP) * (1 - u) ** 2; g.rotation.y = turn + 1.6 * (1 - u) ** 2; }, (x2) => x2).then(() => A.clack([-0.55, 0.8, 0], 0.35));
    }
  });
}
/** What was taken from you makes itself felt: it jumps where it lies. */
export function stir(id) {
  const t = things.get("r:" + id);
  if (!t || G.auto) return;
  const turn = t.g.rotation.y;
  W.tween(0.7, (k) => { t.g.position.y = T.TOP + 0.045 * Math.abs(Math.sin(k * Math.PI * 2)) * (1 - k); t.g.rotation.y = turn + 0.35 * Math.sin(k * Math.PI * 5) * (1 - k); }, (x) => x);
  A.play("knock2", { gain: 0.22, low: 600, rate: 0.8, pos: [-0.55, 0.8, 0] });
}
/** Everything as the run has it. Drops what is new, unless the run itself is new. */
export function sync() {
  const r = T.run();
  if (!pile) build();
  if (!r) return;
  const fresh = owner !== r;
  if (fresh) { gen++; moving = Promise.resolve(); owner = r; for (const t of things.values()) { T.unpickable(t.hit); t.g.removeFromParent(); } things.clear(); set(r.buttons); }
  relics(fresh);
  if (!fresh) buttons();
}
/** The table has been cleared: the hit shapes went with it. */
function reset() { owner = null; gen++; moving = Promise.resolve(); things.clear(); shelf.clear(); if (pile) set(0); if (spots) { spots.clear(); spots.removeFromParent(); pile.removeFromParent(); shelf.removeFromParent(); group.removeFromParent(); pile = spots = null; } }
