// What a great enemy does to your eyes. Only some do anything: lids, boughs, a veil, sight that comes apart, a view that turns to
// wood. It is drawn in the last pass (world.js) and grows with its wounds. The last one of all needs none of this: clearing.js.
import * as W from "./world.js";
import * as A from "./audio.js";

const { THREE, G, rig, lights, tween } = W;
// id: the number in the shader. tone: what colours are drained towards, and how far (a flame keeps its colour).
// still: how far the view leans by the end; sway: it rocks. low: how far you sink in your chair. spot: the lamp over the table.
export const MOODS = {
  thinker: { id: 2, tone: [0.80, 0.84, 0.95, 0.6], sway: 0.014, rate: 0.16, low: 0.02 },
  antler:  { id: 3, tone: [0.70, 0.88, 0.92, 0.75], sway: 0.004, rate: 0.3, spot: 0xc9d6d0 },
  lady:    { id: 5, tone: [0.92, 0.86, 0.80, 0.6], still: 0.012 },
  saint:   { id: 6, tone: [0.96, 0.92, 0.86, 0.5], low: 0.03 },
  reaper:  { id: 8, tone: [0.70, 0.88, 0.84, 0.6], sway: 0.012, rate: 0.35 },
  mouths:  { id: 9, tone: [0.95, 0.88, 0.90, 0.55], sway: 0.006, rate: 0.8, low: 0.02 },
  midwife: { id: 10, tone: [0.98, 0.82, 0.74, 0.35], low: 0.02 },
  carver:  { id: 11, tone: [1.0, 0.88, 0.70, 0.5], still: 0.03, low: 0.03 },
};
// The light over each board: warm for the wood, low and red for the parish, drowned for the deep, almost none for the last.
const DAY = { spot: 0xffc68c, fill: 0xff9a45, cold: 0x5a78a8, s: 3.7, f: 0.9, angle: 1.15, soft: 0.65, smoke: 1 };
const OVER = [
  { spot: 0xffc78e, fill: 0xff9a45, cold: 0x55809a, s: 4.5, f: 0.8, angle: 0.93, soft: 1, smoke: 0.75 },
  { spot: 0xffb98a, fill: 0xff6f38, cold: 0x5a6fa8, s: 4.1, f: 0.85, angle: 0.88, soft: 1, smoke: 1 },
  { spot: 0xb4d2c4, fill: 0xd99a58, cold: 0x3f8a96, s: 4.2, f: 0.55, angle: 0.88, soft: 1, smoke: 1.3 },
  { spot: 0xffd9ac, fill: 0xff8636, cold: 0x4a5f92, s: 3.6, f: 0.7, angle: 0.74, soft: 1, smoke: 1.2 },
];
let over = -1, turn = 0, rest = () => {};
/** The light is where it is going, at once. */
export const settle = () => rest();
/** act: whose board lies on the table, or -1 for the plain light of the room. */
export function room(act, dur = 3) {
  if (act === over || !lights.base) return;
  over = act;
  const to = OVER[act] || DAY, me = ++turn, C = (k) => [lights[k].color, lights[k].color.clone(), new THREE.Color(to[k])], cs = ["spot", "fill", "cold"].map(C);
  const s0 = lights.base.spot, f0 = lights.base.fill, a0 = lights.spot.angle, p0 = lights.spot.penumbra, m0 = W.air.thick;
  const set = (k) => { if (me !== turn) return; for (const [c, a, b] of cs) c.lerpColors(a, b, k); lights.base.spot = s0 + (to.s - s0) * k; lights.base.fill = f0 + (to.f - f0) * k; lights.spot.angle = a0 + (to.angle - a0) * k; lights.spot.penumbra = p0 + (to.soft - p0) * k; W.air.thick = m0 + (to.smoke - m0) * k; };
  rest = () => { set(1); if (me === turn) turn++; };
  if (dur) tween(dur, set); else set(1);
}
let now = null;
/** Starts the look of whoever leads them. deep(): how much of it is gone already, 0..1. Returns whether there is one. */
export function start(types, deep = () => 0) {
  const type = types.find((t) => MOODS[t]);
  end(0);
  if (!type || G.auto) return false;
  const m = MOODS[type], u = W.uniforms(), me = { m, amt: 0, deep: 0, wood: u.wood.value, base: { spot: lights.spot.color.clone(), foe: lights.foe.color.clone() } };
  now = me;
  u.mood.value = m.id;
  u.tone.value.set(...m.tone.slice(0, 3));
  u.cut.value ??= W.tex("outside", true);
  let next = 9, at = -1; // the next time the lids sink
  const spot = new THREE.Color(m.spot ?? me.base.spot), foe = new THREE.Color(m.foe ?? me.base.foe);
  me.off = W.onFrame((dt) => {
    const t = G.time, k = me.amt, calm = G.reducedFlicker ? 0.35 : 1;
    me.deep += (Math.max(0, Math.min(1, deep())) * 1 - me.deep) * Math.min(1, dt * 0.8);
    u.amt.value = k; u.deep.value = me.deep; u.drain.value = m.tone[3] * k * (0.7 + 0.3 * me.deep);
    rig.roll = k * calm * ((m.still || 0) * (0.35 + 0.65 * me.deep) + (m.sway || 0) * Math.sin(t * (m.rate || 0.3)) * (0.6 + 0.5 * me.deep));
    if (m.id === 2) {
      if (at < 0 && k > 0.95 && (next -= dt) < 0) { at = 0; A.play("breath", { gain: 0.16, rate: 0.55, low: 600 }); }
      if (at >= 0 && (at += dt / 2.6) >= 1) { at = -1; next = 17 - 5 * me.deep + Math.random() * 8; }
      u.blink.value = at < 0 || G.reducedFlicker ? 0 : Math.sin(Math.min(1, at) * Math.PI) ** 2;
    }
    rig.sink = k * (m.low || 0);
    if (type === "carver") u.wood.value = Math.max(me.wood, k * (0.16 + 0.3 * me.deep));
    lights.spot.color.copy(me.base.spot).lerp(spot, k); lights.foe.color.copy(me.base.foe).lerp(foe, k);
  });
  tween(2.6, (k) => { if (now === me) me.amt = k * k * (3 - 2 * k); });
  return true;
}
export async function end(dur = 0.9) {
  const me = now, u = W.uniforms();
  if (!me) return;
  now = null;
  const a = me.amt;
  if (dur) await tween(dur, (k) => { if (!now) me.amt = a * (1 - k); });
  me.off();
  lights.spot.color.copy(me.base.spot); lights.foe.color.copy(me.base.foe);
  if (me.m.id === 11) u.wood.value = me.wood;
  if (now) return;
  u.mood.value = 0; u.amt.value = 0; u.drain.value = 0; u.blink.value = 0; rig.roll = rig.sink = 0;
}
