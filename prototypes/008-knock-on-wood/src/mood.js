// What a great enemy does to your eyes. Only some do anything: lids, boughs, a veil, sight that comes apart, a view that turns to
// wood. It is drawn in the last pass (world.js) and grows with its wounds.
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
  // the lids again, heavier, and the room goes away round the table
  host:    { id: 2, tone: [0.93, 0.87, 0.82, 0.72], sway: 0.007, rate: 0.12, low: 0.045, spot: 0xd9c3a0, most: 0.45 },
  carver:  { id: 11, tone: [1.0, 0.88, 0.70, 0.5], still: 0.03, low: 0.03 },
};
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
  let next = 9, at = -1; // the next time it closes its eyes
  const spot = new THREE.Color(m.spot ?? me.base.spot), foe = new THREE.Color(m.foe ?? me.base.foe);
  me.off = W.onFrame((dt) => {
    const t = G.time, k = me.amt, calm = G.reducedFlicker ? 0.35 : 1;
    me.deep += (Math.max(0, Math.min(1, deep())) * (m.most ?? 1) - me.deep) * Math.min(1, dt * 0.8);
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
