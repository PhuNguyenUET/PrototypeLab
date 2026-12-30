// The candlestand on the table: a candle for every time you may still lose. When all your pieces fall, one goes out instead of
// you; with the last one it is over. How much wax there is still says how much of you there is.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as U from "./ui.js";
import * as T from "./table.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import { flame } from "./stage.js";
import { candle as wax } from "./things.js";
import { V, turn, sweep, put, metal } from "./make.js";

const { THREE, G, tween, wait } = W;
const AT = [-0.6, 0.27], ARM = 0.056, ORDER = [1, 0, 2]; // the middle one is the last to go
const CUPS = [[-ARM, 0.092], [0, 0.118], [ARM, 0.092]];
let stand = null, arms = [], of = null, lit = 0, busy = false, puffs = null;

export function init() {
  stand = new THREE.Group();
  const m = metal("brass");
  put(stand, turn([[0, 0.012], [0.008, 0.0125], [0.02, 0.0105], [0.034, 0.006], [0.0405, 0.0042], [0.0425, 0.0026], [0.0415, 0], [0, 0]], { round: true, seg: 96 }), m);
  put(stand, turn([[0, 0.112], [0.0052, 0.112], [0.0052, 0.104], [0.0036, 0.1], [0.0042, 0.088], [0.0078, 0.079], [0.0082, 0.073], [0.0046, 0.066], [0.0038, 0.052], [0.0052, 0.036], [0.0094, 0.027], [0.0098, 0.0225], [0.006, 0.018], [0.0085, 0.0125], [0.014, 0.0105]], { round: true, seg: 72 }), m);
  for (const s of [-1, 1]) {
    put(stand, sweep([[0, 0.075, 0], [s * 0.017, 0.063, 0], [s * 0.038, 0.062, 0], [s * (ARM - 0.002), 0.073, 0], [s * ARM, 0.087, 0]], (t) => 0.0031 - 0.0009 * t, { seg: 90, sides: 22 }), m);
    put(stand, sweep([[s * 0.02, 0.0625, 0], [s * 0.03, 0.055, 0], [s * 0.028, 0.0475, 0], [s * 0.021, 0.0495, 0], [s * 0.0225, 0.0545, 0]], (t) => 0.0019 * (1 - 0.55 * t), { seg: 60, sides: 16 }), m); // a curl under the arm
  }
  arms = CUPS.map(([x, y]) => {
    put(stand, turn([[0, -0.007], [0.0035, -0.0065], [0.0048, -0.003], [0.0098, 0], [0.0165, 0.0022], [0.0178, 0.0036], [0.0172, 0.0046], [0.0125, 0.0022], [0.0098, 0.002], [0.0096, 0.0088], [0.0088, 0.0092], [0.0084, 0.002], [0, 0.002]], { round: true, seg: 72 }), m, x, y);
    const fire = new THREE.Group(), c = wax(0.0076, fire, { dish: false });
    fire.add(flame(0, 0, 0, 0.03, 0.6, true)); // in a group of its own: its size is its scale
    c.position.set(x, y + 0.002, 0);
    stand.add(c);
    return { c, fire, x, y, k: 1 };
  });
  stand.position.set(AT[0], T.TOP, AT[1]);
  stand.rotation.y = 0.32;
  stand.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = o.receiveShadow = true; });
  W.scene.add(stand);
  const map = W.canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, "#fff8"); g.addColorStop(1, "#fff0"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  puffs = Array.from({ length: 14 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xb8a894, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; W.scene.add(s); return s; });
}

const show = () => arms.forEach((a, i) => { const n = ORDER.indexOf(i); a.c.visible = n < a.have; a.fire.visible = n < lit; });
/** r: the run, or nothing. here: whether the table is there to be seen. */
export function update(r, here) {
  stand.visible = !!r && here;
  if (!r) { of = null; return; }
  const now = R.candles(r);
  // fewer only when it has been shown (snuff); more, or another game, at once
  if (!busy && (of !== r.seed || now > lit)) { of = r.seed; lit = now; }
  const have = Math.max(D.CANDLES.start, r.wicks || 0, lit), h = 0.012 + 0.05 * Math.max(0, Math.min(1, r.sanity / D.SANITY.start));
  arms.forEach((a, i) => { a.have = have; a.c.userData.set(ORDER.indexOf(i) < lit ? h * [0.9, 1, 1.12][i] : h * 0.62); });
  show();
}

/** All of them have fallen, and it isn't over: everything goes dark but the stand, and one flame goes out. */
export async function snuff(left, said) {
  if (G.auto) { lit = left; return; }
  const gen = G.gen, b = W.uniforms().black, here = V(0, 0, 0), i = ORDER[left], a = arms[i], lamp = W.lights.level;
  busy = true;
  await tween(0.7, (k) => { b.value = k; });
  if (gen !== G.gen) { busy = false; return; }
  W.lights.level = 0.1;
  const mid = V(AT[0], T.TOP + 0.12, AT[1]);
  W.camTo([mid.x + 0.13, mid.y + 0.13, mid.z + 0.5], [mid.x, mid.y + 0.005, mid.z], 0, 30);
  A.play("wind", { gain: 0.12, rate: 0.5, dur: 5 });
  await wait(0.5);
  W.camTo([mid.x + 0.1, mid.y + 0.09, mid.z + 0.4], [mid.x, mid.y + 0.015, mid.z], 4.6, 29);
  await tween(1, (k) => { b.value = 1 - k; });
  await wait(0.5);
  // something breathes on them
  A.play("breath", { gain: 0.5, rate: 0.6, dur: 2.6, pos: [AT[0] - 0.4, T.TOP + 0.2, AT[1] - 0.3] });
  await tween(1.5, (k) => { for (const q of arms) { const w = q === a ? 1 : 0.35; q.fire.rotation.z = -0.95 * w * Math.sin(k * Math.PI * 0.5) + 0.12 * Math.sin(k * 31 + q.x * 90); q.fire.scale.setScalar(1 - (q === a ? 0.72 * k * k : 0.25 * Math.sin(k * Math.PI))); } });
  if (gen !== G.gen) { busy = false; return; }
  lit = left;
  show();
  A.play("knock1", { gain: 0.35, rate: 0.45, low: 420 });
  for (const q of arms) { q.fire.scale.setScalar(1); const z = q.fire.rotation.z; if (q !== a) tween(0.8, (k) => { q.fire.rotation.z = z * (1 - k) * Math.cos(k * 9); }); else q.fire.rotation.z = 0; }
  a.fire.getWorldPosition(here);
  puffs.forEach((s, n) => { const x = Math.sin(n * 2.1) * 0.006; wait(n * 0.13).then(() => { s.visible = true; tween(2, (k) => { s.position.set(here.x + x * (1 + k * 2) + 0.006 * Math.sin(k * 6 + n), here.y + 0.1 * k, here.z); s.scale.setScalar(0.006 + 0.026 * k); s.material.opacity = 0.2 * Math.min(1, k * 8) * (1 - k); }, (k) => k).then(() => { s.visible = false; }); }); });
  await wait(0.7);
  await U.line(said, { cls: "verse", hold: 3.2 });
  await tween(0.8, (k) => { b.value = k; });
  if (gen === G.gen) W.lights.level = lamp;
  busy = false;
}
/** Out of the dark again. */
export const lift = () => tween(0.9, (k) => { W.uniforms().black.value = 1 - k; });
