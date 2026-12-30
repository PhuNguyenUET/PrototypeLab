// What the house does around you while you walk it: boards overhead, a step that comes after yours, something in the walls,
// lightning that comes in at the window. You never see who it is; what is alight sinks a little when they pass.
import * as W from "./world.js";
import * as A from "./audio.js";
import { flicker, END } from "./girl.js";

const { THREE, G } = W, V = (x, y, z) => new THREE.Vector3(x, y, z), play = (n, o) => A.play(n, { ...o, pos: o.pos?.toArray() }), rnd = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)];
const BOARD = ["woodmisc2", "woodmisc5", "woodmisc7", "wooden_01", "wooden_03"], STEP = ["step1", "step2", "step3", "step4"];

/** walk: you. now(): the place you are in. slow: how much rarer. Returns what to call every frame. */
export function haunt(walk, now, slow = 1) {
  let next = rnd(9, 15) * slow, last = "", walked = 0, stood = 0, dip = 0, storm = rnd(14, 26), flash = -1;
  const near = (d, y) => { const a = rnd(0, Math.PI * 2); return V(walk.pos.x + Math.cos(a) * d, y, walk.pos.z + Math.sin(a) * d); };
  const does = {
    // somebody crosses the floor above, and stops over your head
    above() {
      const from = near(3.6, 3.4), to = V(walk.pos.x + rnd(-0.5, 0.5), 3.2, walk.pos.z + rnd(-0.5, 0.5)), n = 5 + Math.floor(rnd(0, 3)), gap = rnd(0.62, 0.8);
      for (let i = 0; i < n; i++) play(pick(STEP), { pos: from.clone().lerp(to, i / (n - 1)), gain: 0.42, low: 420, rate: 0.72 + 0.05 * (i % 2), delay: i * gap });
      play("creak", { pos: to, gain: 0.2, low: 700, rate: 0.75, delay: n * gap + 0.5 });
      dip = -(n - 1) * gap;
    },
    boards() { const p = near(2.4, 0.1); play(pick(BOARD), { pos: p, gain: 0.3, low: 1400, rate: rnd(0.7, 0.9) }); if (Math.random() < 0.5) play(pick(BOARD), { pos: p, gain: 0.2, low: 1200, rate: 0.8, delay: rnd(0.6, 1.3) }); },
    // a door, somewhere else
    door() { const p = near(6, 1.2); play("hinge", { pos: p, gain: 0.3, low: 800, rate: 0.7 }); play("doorclose", { pos: p, gain: 0.5, low: 500, rate: 0.8, delay: rnd(2.2, 3.4) }); },
    // three, on wood, from inside the wall
    knock() { const p = near(2.6, 1.1); for (let i = 0; i < 3; i++) play(i % 2 ? "knock2" : "knock1", { pos: p, gain: 0.3, low: 480, rate: 0.74, delay: i * 0.62 }); dip = -1.5; },
    drag() { const p = near(5, 3.2); play("wooden_02", { pos: p, gain: 0.4, low: 380, rate: 0.5 }); },
  };
  return (dt) => {
    const place = now(), L = W.lights;
    if (!place) return;
    const flat = place.id !== "garden";
    // a step after your last one, behind you
    if (walk.moving) { walked += dt; stood = 0; }
    else if (walked > 0) {
      stood += dt;
      if (stood > 0.42) { if (walked > 2.6 && walk.on && Math.random() < 0.4) play(pick(STEP), { pos: V(walk.pos.x + Math.sin(walk.yaw) * 1.5, 0.1, walk.pos.z + Math.cos(walk.yaw) * 1.5), gain: 0.2, low: 900, rate: 0.84 }); walked = 0; }
    }
    if (walk.on && flat && (next -= dt) <= 0) {
      next = rnd(17, 34) * slow;
      last = pick(Object.keys(does).filter((k) => k !== last));
      does[last]();
    }
    // the lantern sinks and comes back
    if (dip < 0) dip = dip + dt >= 0 ? 1e-3 : dip + dt;
    else if (dip > 0) { dip += dt; if (dip > 3.4) dip = 0; }
    L.sink = dip > 0 && !G.reducedFlicker ? 0.62 * Math.sin(Math.min(1, dip / 3.4) * Math.PI) ** 2 : 0;
    // lightning, a long way off
    const pane = place.pane;
    if (!pane) return;
    if (flash < 0 && walk.on && (storm -= dt) <= 0) { flash = 0; storm = rnd(32, 60); play("thunder", { gain: rnd(0.14, 0.24), low: 700, rate: rnd(0.75, 1), delay: rnd(1.4, 3.2) }); }
    if (flash >= 0 && (flash += dt) > END) flash = -1;
    const k = flash >= 0 ? flicker(flash) : 0;
    pane.state.flash = k;
    pane.moon.intensity = pane.level * (1 + 5 * k);
  };
}
/** The moon at a window: a cold light from outside that lays the shape of the panes on the floor and shows in the air. */
export function moonlight(pane) {
  const l = new THREE.SpotLight(0x9ab4e4, 0, 9, 0.4, 0.5, 1.1);
  l.position.set(0.95, 1.75, -2.3);
  l.target.position.set(-0.45, -0.95, 1.15);
  l.castShadow = true;
  l.shadow.mapSize.set(1024, 1024);
  Object.assign(l.shadow.camera, { near: 1.4, far: 8 });
  l.shadow.bias = -0.0006; l.shadow.normalBias = 0.01; l.shadow.radius = 2.5;
  l.userData.air = 0.55;
  pane.add(l, l.target);
  pane.traverse((o) => { if (o.isMesh && o.material.isShaderMaterial) o.castShadow = false; });
  return Object.assign(pane.userData, { moon: l, level: 26, state: pane.state });
}
