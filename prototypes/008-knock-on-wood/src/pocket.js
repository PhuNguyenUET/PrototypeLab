// The consumables you carry: in a fight, up to three things in a small tray with three places, along the far right side of the table. You take one
// there, then whoever it is for. Between fights they are put away: that side of the table is for the pieces that wait.
import * as W from "./world.js";
import * as D from "./data.js";
import * as R from "./rules.js";
import * as T from "./table.js";
import * as U from "./ui.js";
import * as Relics from "./relics.js";
import { pine, rbox } from "./make.js";

const { THREE, G } = W;
const SIZE = 0.72, Z = [-0.172, -0.266, -0.36], WIDE = 0.112 * SIZE, TALL = 0.088 * SIZE, FLOOR = 0.003; // clear of the bell, which ends the turn
/** The last fight is seen from low down: there they lie side by side on the ground, clear of the bell. */
const GROUND = [[0.46, -0.2], [0.562, -0.2], [0.8, -0.2]];
const group = new THREE.Group(), slots = [];
let box = null;
let laid = "", made = false, on = -1, ready = false;
T.onReset(() => { clear(); made = false; group.clear(); group.removeFromParent(); });

function clear() { for (const s of slots) { s.spot.removeFromParent(); T.unpickable(s.hit); s.ring.material.dispose(); s.lit.forEach((m) => m.dispose()); } slots.length = 0; laid = ""; }
let map = null, disc = null;
/** A shallow tray of dark wood, lined with felt. */
function tray() {
  const g = new THREE.Group(), wood = pine(0x5a3a22), felt = new THREE.MeshStandardMaterial({ color: 0x2c3a30, roughness: 1 }), put = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); };
  put(rbox(0.152, 0.0035, 0.402, 0.001), felt, 0, 0.0021, 0);
  for (const s of [-1, 1]) { put(rbox(0.008, 0.0125, 0.41, 0.002), wood, s * 0.078, 0.0063, 0); put(rbox(0.16, 0.0125, 0.008, 0.002), wood, 0, 0.0063, s * 0.201); put(rbox(0.15, 0.0095, 0.006, 0.0018), wood, 0, 0.0048, s * 0.065); }
  g.scale.setScalar(SIZE); g.position.z = Z[1];
  return g;
}
/** Light on the felt under what can be used. */
function halo() {
  map ??= W.canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 63); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(255,255,255,${((1 - i / 10) ** 1.6).toFixed(3)})`); x.fillStyle = "#000"; x.fillRect(0, 0, 128, 128); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  disc ??= new THREE.PlaneGeometry(0.15 * SIZE, 0.126 * SIZE).rotateX(-Math.PI / 2);
  return new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ map, color: 0xffa648, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
}
export const about = (id) => { const x = D.ITEMS[id]; return [U.el("strong", "", x.name), U.el("p", "tip__flavour", D.ITEM_TEXT.kind), U.rule(x.effect)]; };
const usable = (i) => { const r = T.run(); return !!r?.fight && !r.fight.over && i < R.items(r).length && R.itemTargets(r, i).length > 0; };
const seen = () => { const r = T.run(); return !!r?.fight && slots.length > 0 && T.T.view === "fight" && (!!T.T.arena || T.T.wild); };
/** Where the tray stands: always the same place, beside the far half of the board. */
const home = () => [0.586, T.T.wild ? T.BOARD_Y : T.TOP, 0];

/** Lays out what the run carries. */
export function sync() {
  const r = T.run();
  if (!T.T) return;
  if (!made) {
    made = true;
    group.add(box = tray());
    T.T.root.add(group);
    group.position.set(...home());
  }
  const key = r ? R.items(r).join() : "";
  if (key === laid) return;
  clear();
  laid = key;
  if (r) R.items(r).forEach((id, i) => {
    const o = Relics.model(id), g = new THREE.Group(), ring = halo();
    // each as large as its place
    const b = new THREE.Box3().setFromObject(o), size = b.getSize(new THREE.Vector3()), k = Math.min(WIDE / Math.max(size.x, size.z), TALL / size.y), c = b.getCenter(new THREE.Vector3());
    o.scale.multiplyScalar(k);
    o.position.set(-c.x * k, -b.min.y * k, -c.z * k);
    g.add(o);
    // it is dark on that side of the table: they carry a little light of their own
    const lit = [];
    g.traverse((m) => { if (!m.isMesh) return; m.castShadow = true; const own = [m.material].flat().map((x) => { const c = x.clone(); c.emissive.copy(c.color); c.emissiveMap = c.map; lit.push(c); return c; }); m.material = Array.isArray(m.material) ? own : own[0]; });
    g.position.y = FLOOR;
    g.rotation.y = -0.35 + 0.25 * i;
    ring.position.y = FLOOR + 0.0012;
    const spot = new THREE.Group(); spot.add(g, ring); group.add(spot);
    slots.push({ spot, g, ring, lit, up: 0, hit: T.pickable(spot, { r: 0.047, h: 0.058, kind: "item", i, can: () => ready && usable(i), tip: () => about(id) }) });
  });
}
/** From the fight, every frame: whether something can be used now, and which one is in your hand. */
export function state(can, using) { ready = can; on = using; }
/** Where the i-th of them is. */
export const at = (i) => { const s = slots[i]; return s ? s.g.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.03, 0)) : null; };
/** In the clearing it isn't put away with the room. */
export const things = group;

W.onFrame((dt) => {
  if (!made || !T.T) return;
  const show = seen();
  group.visible = show;
  if (!show) return;
  group.position.set(...home());
  box.visible = !T.T.wild;
  slots.forEach((s, i) => { if (T.T.wild) { s.spot.position.set(GROUND[i][0] - group.position.x, 0, GROUND[i][1]); } else { s.spot.position.set(0, 0, Z[i]); } });
  const over = T.pointed();
  slots.forEach((s, i) => {
    const can = ready && usable(i), hot = over?.kind === "item" && over.i === i, a = 1 - Math.exp(-dt * 12);
    s.up += ((on === i ? 1 : hot ? 0.45 : 0) - s.up) * a;
    s.g.position.y = FLOOR + 0.03 * s.up;
    const glow = (can ? 0.3 : 0.12) + 0.22 * s.up;
    for (const m of s.lit) m.emissiveIntensity = glow;
    s.ring.material.opacity += ((on === i ? 1 : can ? (hot ? 0.95 : 0.6) : 0) - s.ring.material.opacity) * a;
  });
});
