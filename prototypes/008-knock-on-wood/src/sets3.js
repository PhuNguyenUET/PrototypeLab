// Sets that came with the last rooms: the camera, and what the three of them left (only on the back of the board).
import * as W from "./world.js";
import * as M from "./minis.js";
import * as A from "./audio.js";
import * as T from "./table.js";
import * as St from "./stage.js";
import * as Kit from "./sets.js";
import * as Goods from "./goods.js";
import * as Relics from "./relics.js";
import * as D from "./data.js";
import { nail } from "./box.js";
import * as U from "./ui.js";
import { plain as matt, rbox, put as lay, wood, wrap } from "./make.js";

const { THREE, G, mesh, tween, wait } = W;
const { V, rnd, keepUp, light, stutter, shake, candle, man, carry, goHome, tremble, at3 } = St;
const S = () => St.S;
const add = (...a) => Kit.add(...a);
const each = (fn) => Promise.all([...S().men.values()].map((m, i) => wait(i * 0.09).then(() => fn(m, i))));

// ---------- photographs ----------
let rt = null;
const printMat = (map) => new THREE.ShaderMaterial({ uniforms: { map: { value: map }, k: { value: 0 } }, side: THREE.DoubleSide,
  vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  // it comes up slowly out of the paper, as they do
  fragmentShader: `uniform sampler2D map; uniform float k; varying vec2 v; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
    void main(){ vec2 p = (v - .5) * vec2(1.13, 1.17) + .5; vec3 paper = vec3(.60, .55, .44);
      if (!gl_FrontFacing || p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1.) { gl_FragColor = vec4(paper * .34, 1.); return; }
      vec3 c = texture2D(map, p).rgb; float l = dot(c, vec3(.35, .5, .15)); l = 1. - exp(-l * 3.4); l = pow(l, .75) + (h(p * 311.) - .5) * .05;
      vec3 s = mix(vec3(.018, .011, .007), vec3(.56, .46, .32), l); s = mix(paper * .9, s, smoothstep(0., 1., k * 1.5 - .5 * distance(p, vec2(.5))));
      gl_FragColor = vec4(s * .46, 1.); }` });
/** Takes a picture of the table from somewhere: what the camera sees, with whatever else is only there for it. */
function snap(pos, look, fov, { also = [], hide = [], glow = 3 } = {}) {
  rt = new THREE.WebGLRenderTarget(480, 360, { type: THREE.HalfFloatType, samples: 4 });
  const cam = new THREE.PerspectiveCamera(fov, 4 / 3, 0.02, 12), l = new THREE.PointLight(0xfff0d8, glow, 5, 1.3), vis = hide.map((o) => [o, o.visible]);
  cam.position.copy(pos); cam.lookAt(look);
  l.position.copy(pos).add(V(0.05, 0.12, 0)); W.scene.add(l);
  for (const o of also) W.scene.add(o);
  for (const o of hide) o.visible = false;
  W.renderer.setRenderTarget(rt); W.renderer.clear(); W.renderer.render(W.scene, cam); W.renderer.setRenderTarget(null);
  for (const o of also) o.removeFromParent();
  for (const [o, v] of vis) o.visible = v;
  l.removeFromParent();
  const t = rt; S().offs.push(() => t.dispose());
  return t.texture;
}
/** A shape in the dark: a figure with no light on it at all. */
export function shade(name, h, color = 0x040303) { const f = M.figure(name, { h, finish: "paint", base: null }); const m = new THREE.MeshBasicMaterial({ color, fog: false }); f.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = o.receiveShadow = false; } }); return f; }

// ---------- the witch and her bottles ----------
const AWAY = 1.25; // how far she is turned when you sit down
const BREW = { tongue: 0x0a0b0a, skin: 0x1c2a14, hands: 0x35200c, blood: 0x2a0406 };
// which bottle is what: model, how high, where it stands, how it is turned
const JARS = [["tongue", "flask1", 0.125, -0.255, -0.05, 0.3], ["skin", "poison", 0.14, -0.09, -0.09, 0.15], ["hands", "flask2", 0.122, 0.085, -0.075, -0.2], ["blood", "carafe", 0.15, 0.25, -0.045, 0.5]];
const old = (m) => { if (m.name === "vessel") { m.color.setRGB(0.13, 0.05, 0.05); m.metalness = 0.15; } m.color.multiplyScalar(0.82); m.roughness = Math.max(0.16, (m.roughness ?? 0.5) * 0.7); };
const OFF = { carafe: [-0.108, -0.247] }; // its chain hangs to one side: the bottle itself stands in the middle
const glowOf = (g) => (hex, k = 1) => g.traverse((o) => { if (o.isMesh) { o.material.emissive.set(hex).multiplyScalar(k * 0.16); } });

// ---------- boxes and chests ----------
const CRATES = { small: [0.085, 0.06, 0xffe9cc, 2], middle: [0.14, 0.105, 0xe0cdb2, 3], large: [0.21, 0.19, 0xb5a692, 4] };
/** Boards that have been out in the weather. */
const raw = (color) => new THREE.MeshStandardMaterial({ color, map: W.tex("dark_wooden_planks_diff", true), normalMap: W.tex("dark_wooden_planks_nor"), roughnessMap: W.tex("dark_wooden_planks_arm"), roughness: 1 });
/** A nailed box: its lid turns about the back edge (lid.rotation.x), and there may be eyes in it. */
function crate(id) {
  const [w, h, tone, n] = CRATES[id];
const g = new THREE.Group(), d = w * 0.8, t = 0.006 + w * 0.03, m = raw(tone), dark = matt(0x040302, { roughness: 1 }), band = h / n;
lay(g, wrap(rbox(w, t, d, 0.0015, 2), 4.5), m, 0, t / 2, 0);
// planks, no two quite level
for (let i = 0; i < n; i++) {
  const y = t + band * (i + 0.5), jog = () => rnd(-0.0012, 0.0012);
  for (const k of [-1, 1]) { lay(g, wrap(rbox(w, band * 0.95, t, 0.0015, 2), 4.5), m, jog(), y, k * (d / 2 - t / 2)); lay(g, wrap(rbox(t, band * 0.95, d - 2 * t, 0.0015, 2), 4.5), m, k * (w / 2 - t / 2), y, jog()); }
}
for (const a of [-1, 1]) for (const b of [-1, 1]) lay(g, wrap(rbox(t * 1.7, h, t * 0.7, 0.001, 2), 4.5), m, a * (w / 2 - t), t + h / 2, b * (d / 2 + t * 0.3));
lay(g, new THREE.BoxGeometry(w - 2 * t, 0.001, d - 2 * t), dark, 0, t + 0.001, 0);
// the lid turns about its back edge
const lid = new THREE.Group(); lid.position.set(0, h + t, -d / 2);
for (let i = 0; i < 3; i++) lay(lid, wrap(rbox(w * 1.04, t, (d * 1.04) / 3 - 0.0015, 0.0015, 2), 4.5), m, rnd(-0.001, 0.001), t / 2, (d * 1.04 * (i + 0.5)) / 3);
const nails = [];
for (const a of [-1, 0, 1]) for (const b of [0.06, 0.97]) { const q = nail(rnd(0.6, 1.4)), k = 0.3 + w * 1.6, o = new THREE.Group(); q.scale.setScalar(k); q.rotation.x = 0; o.add(q); const bb = new THREE.Box3().setFromObject(q); q.position.y = -bb.max.y; o.position.set(a * w * 0.44, t + 0.0018, d * b); lid.add(o); nails.push(o); }
g.add(lid);
const eyes = new THREE.Group();
for (const k of [-1, 1]) eyes.add(mesh(new THREE.SphereGeometry(w * 0.022, 16, 12), new THREE.MeshBasicMaterial({ color: 0xd8a860 }), k * w * 0.09, 0, 0, false));
eyes.position.set(0, h * 0.7, -d * 0.2); eyes.visible = false; g.add(eyes);
  return { g, lid, nails, eyes, w, h, d };
}
const CHEST = { plain: { id: "wooden_crate_01", w: 0.25, back: [0.2993, -0.196], with: ["wooden_crate_01_latch"] }, elite: { id: "treasure_chest", w: 0.29, with: ["treasure_chest_lock"] } };
CHEST.boss = CHEST.elite;
/** The two chests. Their lids are pieces of their own: lid.rotation.x opens them. */
function coffer(kind) {
  const c = CHEST[kind], g = W.model(c.id, { max: c.w }), part = (n) => g.getObjectByName(n), inner = part(c.id + "_lid"), at = inner.position.clone();
  if (c.back) at.set(0, ...c.back); // its own zero is the floor
  const lid = new THREE.Group(); lid.position.copy(at); inner.parent.add(lid); g.updateMatrixWorld(true);
  for (const o of [inner, ...c.with.map(part)]) lid.attach(o);
  const box = new THREE.Box3().setFromObject(g);
  return { g, lid, lock: part(c.with[0]), w: c.w, h: box.max.y - box.min.y };
}

export const LATER = {
  // ------------------------------------------------ the chest: there when a fight is over
  chest: {
    models: ({ kind }) => (CHEST[kind] ? [CHEST[kind].id] : []),
    cam: { pos: [0.02, 1.27, 0.86], look: [0, 0.86, 0], fov: 34 }, lamp: 0.12, glow: 1.5, color: 0xffb070, at: [0.26, 0.36, 0.3], flick: 0.7,
    build({ kind }) {
      const s = S(), fine = CHEST[kind] === CHEST.elite, box = !!CRATES[kind];
      s.c = box ? crate(kind) : coffer(kind);
      add(s.c.g, 0, -0.06, box ? 0.2 : -0.16);
      if (box) { s.c.lid.rotation.x = -2.02; s.c.nails.forEach((n) => (n.visible = false)); }
      // what is left of them lies about
      for (let i = 0; i < (fine ? 26 : 15); i++) { const a = rnd(0, 6.28), r = rnd(0.15, 0.34), c = lay(s.g, new THREE.TetrahedronGeometry(rnd(0.003, 0.009)), matt(0x2a2320, { roughness: 1 }), Math.cos(a) * r * 1.2, 0.003, Math.sin(a) * r * 0.7 + 0.02, rnd(0, 3), rnd(0, 3), rnd(0, 3)); c.castShadow = true; }
      s.g.add(candle("mid", 0.09, -0.33, -0.1), candle("low", 0.07, 0.36, 0.02));
      s.in = new THREE.PointLight(0xffb060, 0, 1.6, 1.4); s.in.position.set(0, s.c.h * 0.9, -0.05); s.g.add(s.in);
      // something in the big one breathes
      if (fine) s.offs.push(W.onFrame(() => { if (!s.open) { const k = Math.max(0, Math.sin(G.time * 1.25)) ** 2; s.c.lid.rotation.x = -0.035 * k; s.in.intensity = 0.05 * k; } }));
      if (fine) s.offs.push(W.onFrame(() => { const now = Math.floor(G.time * 1.25 / (Math.PI * 2)); if (!s.open && s.breath !== now) { if (s.breath !== undefined) A.play("breath", { gain: 0.14, rate: 0.5, dur: 2.4 }); s.breath = now; } }));
    },
    spot: () => { const c = S().c; return { at: [0, c.h * 0.75, 0.02], r: c.w * 0.62, h: c.h * 1.5 }; },
    async open(kind, { relics, cards, buttons, items = [] }) {
      const s = S(), c = s.c;
      s.open = true;
      St.view(1.6, { pos: [0, 1.24 + c.h * 0.5, 0.68], look: [0, 0.83 + c.h, -0.02], fov: 34 });
      if (!CRATES[kind]) {
        await wait(0.5);
        // the lock tries it first, from the inside
        if (CHEST[kind] === CHEST.elite) for (const g of [1, 1.6]) { A.play("metal2", { gain: 0.3 * g, rate: 0.6, low: 2200 }); await tween(0.34, (k) => { c.lock.rotation.x = -0.12 * g * Math.sin(k * Math.PI * 3) * (1 - k); }); await wait(0.3); }
        A.play("wooden_01", { gain: 0.3, rate: 0.6 }); await tween(0.2, (k) => { c.lid.rotation.x = -0.06 * k; }); await wait(0.45);
        A.play("creak", { gain: 0.4, rate: CHEST[kind] === CHEST.elite ? 0.5 : 0.75 });
        await tween(CHEST[kind] === CHEST.elite ? 1.9 : 1.3, (k) => { c.lid.rotation.x = -0.06 - 1.75 * k; s.in.intensity = 0.55 * k; });
      } else await tween(1, (k) => { s.in.intensity = 0.55 * k; });
      St.burst(V(0, c.h, -0.05), { n: 12, color: 0x8a7a60, size: 0.002, spread: 0.07, up: 0.1 });
      // what is in it comes up by itself, and waits in the air
      const up = [];
      if (buttons) { const g = new THREE.Group(), q = Kit.gift("buttons"); q.scale.setScalar(0.62); g.add(q); up.push(g); }
      for (const id of [...items, ...relics]) up.push(Kit.gift("keepsake", 0, id));
      for (let i = 0; i < cards; i++) { const g = new THREE.Group(); lay(g, rbox(0.044, 0.064, 0.0012, 0.0018, 4), matt(0xb9a67c, { roughness: 0.95 }), 0, 0.032, 0); lay(g, rbox(0.036, 0.056, 0.0014, 0.001, 2), matt(0x5a1c14, { roughness: 0.9 }), 0, 0.032, 0); lay(g, rbox(0.031, 0.051, 0.0016, 0.001, 2), matt(0xa8946a, { roughness: 0.95 }), 0, 0.032, 0); lay(g, new THREE.TorusGeometry(0.009, 0.0011, 8, 36), matt(0x5a1c14), 0, 0.032, 0.0008); lay(g, new THREE.SphereGeometry(0.0035, 16, 10), matt(0x5a1c14), 0, 0.032, 0.0008).scale.z = 0.3; up.push(g); }
      const first = up.length - cards; // what is not a card hangs in front, lower down
      await Promise.all(up.map(async (o, i) => {
        const card = i >= first, N = card ? cards : first, j = card ? i - first : i, x = (j - (N - 1) / 2) * (card ? 0.062 : 0.085), y = c.h + (card && first ? 0.1 : 0.035) + 0.02 * Math.cos(((j - (N - 1) / 2) / N) * 2.6), z = card ? 0.01 : 0.07;
        s.g.add(o); o.visible = false; await wait(0.16 * i); o.visible = true;
        A.play("paper1", { gain: 0.16, rate: 0.8 + i * 0.04 });
        await tween(0.95, (k) => { o.position.set(x * k, c.h * 0.35 + (y - c.h * 0.35) * k, -0.06 + (z + 0.06) * k); o.scale.setScalar(0.5 + 0.5 * k); o.rotation.set(-0.12 * k, 0.9 * (1 - k), -x * 1.5 * k); });
        s.offs.push(W.onFrame(() => { o.position.y = y + 0.003 * Math.sin(G.time * 1.6 + i); }));
      }));
      await wait(0.9);
      await Promise.all(up.map((o) => tween(0.35, (k) => o.scale.setScalar(Math.max(0.001, 1 - k)))));
      for (const o of up) o.visible = false;
      tween(1, (k) => { s.in.intensity = 0.55 - 0.35 * k; });
    },
  },

  // ------------------------------------------------ what a boss leaves
  trophy: {
    minis: ["deerskull", "dollhead", "skull"],
    cam: { pos: [0, 1.32, 0.98], look: [0, 0.9, 0], fov: 38 }, lamp: 0.05, glow: 1.1, color: 0xffa860, at: [0, 0.62, 0.34], flick: 0.4,
    build({ boss, options }) {
      const s = S(), n = options.length;
      add(Kit.cloth(0.84, 0.36, 0x16100d), 0, -0.02);
      s.head = add(M.looseHead(D.ENEMIES[boss].head, { h: boss === "antler" ? 0.19 : 0.12, finish: "paint" }), 0, -0.17, 0, 0.001);
      s.g.add(candle("tall", 0.12, -0.4, -0.12), candle("mid", 0.09, 0.41, -0.1), candle("low", 0.06, -0.33, -0.16));
      for (let i = 0; i < 30; i++) { const a = rnd(0, 6.28), r = rnd(0.12, 0.3); lay(s.g, new THREE.TetrahedronGeometry(rnd(0.003, 0.009)), matt(0x2a2320, { roughness: 1 }), Math.cos(a) * r * 1.4, 0.003, Math.sin(a) * r * 0.6 - 0.06, rnd(0, 3), rnd(0, 3), rnd(0, 3)).castShadow = true; }
      const map = W.canvasTex(128, 128, (x) => { x.fillStyle = "#000"; x.fillRect(0, 0, 128, 128); const g = x.createRadialGradient(64, 64, 0, 64, 64, 63); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(255,255,255,${((1 - i / 10) ** 2.2).toFixed(3)})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
      s.up = options.map((id, i) => {
        const g = new THREE.Group(), turn = new THREE.Group(), o = Relics.model(id), box = new THREE.Box3().setFromObject(o), size = box.getSize(V(0, 0, 0)), c = box.getCenter(V(0, 0, 0)), k = 0.105 / Math.max(size.x, size.y, size.z);
        o.scale.multiplyScalar(k); o.position.set(-c.x * k, -c.y * k, -c.z * k); turn.add(o); turn.rotation.x = size.y < Math.max(size.x, size.z) * 0.4 ? 0.9 : 0.2; // what lies flat is tipped towards you
        const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ map, color: 0xd07a34, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.position.z = -0.07; halo.renderOrder = -1;
        g.add(halo, turn); g.visible = false; g.userData = { x: (i - (n - 1) / 2) * 0.25, k: 0, hot: 0, want: 0, turn, halo };
        s.g.add(g);
        s.offs.push(W.onFrame((dt) => { const u = g.userData; u.hot += (u.want - u.hot) * Math.min(1, dt * 6); turn.rotation.y = 0.35 * Math.sin(G.time * 0.6 + i * 2) + 3 * (1 - u.k); g.position.set(u.x * u.k, -0.05 + 0.225 * u.k + 0.004 * Math.sin(G.time * 1.3 + i), -0.12 + 0.17 * u.k); g.scale.setScalar((0.35 + 0.65 * u.k) * (1 + 0.16 * u.hot)); halo.material.opacity = u.k * (0.42 + 0.45 * u.hot); o.userData.update?.(G.time); }));
        return g;
      });
    },
    spot(i) { const g = S().up[i], x = g.userData.x; return { at: [x, 0.09, 0.07], r: 0.075, h: 0.2, y: 0.08, below: true, glow: (hex, k) => { g.userData.want = hex ? k : 0; } }; },
    /** One after the other, out of what is left of it. */
    async rise() {
      const s = S();
      await wait(0.7);
      tremble(s.head, 1.4, 0.9); A.play("breath", { gain: 0.24, rate: 0.45, dur: 2.6 });
      await wait(0.9);
      for (const [i, g] of s.up.entries()) {
        g.visible = true;
        A.play("gong", { gain: 0.13 + 0.03 * i, rate: 0.5 + 0.07 * i }); shake(0.5 + 0.25 * i, 0.4);
        St.burst(V(0, 0.03, -0.1), { n: 16, color: 0x6a5a44, size: 0.0025, spread: 0.14, up: 0.12 });
        tween(1.5, (k) => { g.userData.k = k; });
        await wait(0.62);
      }
      await wait(1);
    },
    async taken(i) {
      const s = S();
      A.play("toll", { gain: 0.14, rate: 0.6 });
      await Promise.all(s.up.map((g, j) => { g.userData.want = 0; const own = j === i; return tween(own ? 0.5 : 0.8, (k) => { g.userData.k = own ? 1 : 1 - k; g.userData.halo.material.opacity *= 1 - k; }).then(() => { if (!own) g.visible = false; }); }));
      s.up[i].visible = false; // it is in your hand
    },
  },

  // ------------------------------------------------ the three boxes
  boxes: {
    cam: { pos: [0.02, 1.36, 1.06], look: [0, 0.87, -0.02], fov: 36 }, lamp: 0.24, glow: 2.1, color: 0xffb070, at: [-0.2, 0.42, 0.42], flick: 0.6,
    build() {
      const s = S();
      add(Kit.cloth(0.78, 0.36, 0x1d1712), 0, -0.05);
      s.boxes = {};
      for (const [id, x, z, ry] of [["small", -0.25, 0.02, 0.3], ["middle", -0.06, -0.06, -0.12], ["large", 0.21, -0.11, 0.16]]) {
        const c = crate(id);
        add(c.g, x, z, ry);
        s.boxes[id] = { ...c, x, z, ry };
      }
      s.g.add(candle("mid", 0.1, -0.38, -0.12), candle("low", 0.07, 0.4, 0.03));
      // one of them moves, and while it does the others keep still
      let next = 1.6, busy = null, left = 0;
      s.offs.push(W.onFrame((dt) => {
        if (s.open) return;
        if (busy) {
          left -= dt;
          const b = s.boxes[busy], k = Math.max(0, left) * 0.03 * (busy === "large" ? 0.7 : 1);
          b.g.rotation.z = Math.sin(G.time * 41) * k; b.g.position.y = Math.abs(Math.sin(G.time * 41)) * k * b.w * 0.4;
          if (left <= 0) { b.g.rotation.z = b.g.position.y = 0; busy = null; next = rnd(1.4, 4.2); }
        } else if ((next -= dt) < 0) { busy = ["small", "middle", "large"][Math.floor(Math.random() * 3)]; left = rnd(0.35, 0.7); const r = { small: 1.5, middle: 1.05, large: 0.62 }[busy]; A.play("woodhit" + (5 + Math.floor(Math.random() * 3)), { gain: 0.28, rate: r }); if (busy === "large") A.play("creak", { gain: 0.16, rate: 0.5 }); }
      }));
    },
    place: { small: { at: [-0.25, 0.05, 0.02], r: 0.06, h: 0.07 }, middle: { at: [-0.06, 0.08, -0.06], r: 0.085, h: 0.12 }, large: { at: [0.21, 0.13, -0.11], r: 0.12, h: 0.2 } },
    async open(id) {
      const s = S(), b = s.boxes[id];
      s.open = true;
      for (const x of Object.values(s.boxes)) { x.g.rotation.z = x.g.position.y = 0; }
      St.view(1.8, { pos: [b.x * 0.75, 1.2 + b.h * 1.35, b.z + 0.66], look: [b.x, 0.8 + b.h * 0.75, b.z], fov: 33 });
      await wait(0.7);
      // the nails push themselves out, one after the other
      for (const [i, q] of b.nails.entries()) { const y = q.position.y; A.play("squeak1", { gain: 0.16, rate: 1.1 - i * 0.06, dur: 0.4 }); await tween(0.24, (k) => { q.position.y = y + 0.022 * k; q.rotation.z = 0.5 * k * (i % 2 ? 1 : -1); }); A.play("wooden_01", { gain: 0.12, rate: 2 }); q.visible = false; }
      await wait(0.6);
      b.eyes.visible = true;
      A.play("creak", { gain: 0.4, rate: 0.55 });
      await tween(1.5, (k) => { b.lid.rotation.x = -0.42 * k; });
      A.play("breath", { gain: 0.35, rate: 0.6, dur: 2.4 });
      await wait(1.3);
      b.eyes.visible = false; await wait(0.16); b.eyes.visible = true; await wait(0.7);
      A.play("woodhit9", { gain: 0.6, rate: 0.6 });
      St.shake(1.6, 0.5);
      St.burst(V(b.x, b.h + 0.02, b.z), { n: 18, color: 0x3a2818, size: 0.006, spread: 0.12, up: 0.12 });
      await tween(0.22, (k) => { b.lid.rotation.x = -0.42 - 1.6 * k; });
      b.eyes.visible = false;
      await wait(0.7);
    },
    small() { return this.open("small"); }, middle() { return this.open("middle"); }, large() { return this.open("large"); },
    async leave() { S().open = true; A.play("breath", { gain: 0.3, rate: 0.7, dur: 3 }); await wait(1.4); },
  },

  // ------------------------------------------------ the camera
  camera: {
    models: ["Camera_01"], minis: ["girl"],
    cam: { pos: [0.03, 1.4, 1.1], look: [0, 0.86, 0.0], fov: 36 }, lamp: 0.2, glow: 1.5, color: 0xffb478, at: [0.32, 0.42, 0.2], flick: 0.5,
    build() {
      const s = S();
      add(Kit.cloth(0.62, 0.4, 0x2a1a1c), 0, -0.05);
      const g = new THREE.Group(), cam = W.model("Camera_01", { h: 0.1 }), books = new THREE.Group();
      lay(books, rbox(0.17, 0.028, 0.115, 0.004, 5), wood(0x3a1c18), 0, 0.014, 0, 0, 0.1, 0); lay(books, rbox(0.15, 0.024, 0.1, 0.004, 5), wood(0x23302c), 0.004, 0.04, 0, 0, -0.14, 0);
      cam.position.y = 0.052; g.add(books, cam); s.box = add(g, 0, -0.13); s.lens = V(0, 0.105, -0.06);
      const eye = mesh(new THREE.SphereGeometry(0.004, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff5a20 }), 0.034, 0.142, -0.095, false); s.g.add(eye); s.offs.push(W.onFrame(() => eye.material.color.setScalar(0.4 + 0.3 * Math.sin(G.time * 2)).multiply(new THREE.Color(0xff5a20))));
      s.g.add(candle("mid", 0.1, -0.33, -0.12), candle("low", 0.07, 0.36, -0.08));
      s.prints = [];
      for (const [x, z, r] of [[0.23, 0.0, 0.4], [0.26, 0.035, -0.3]]) { const p = lay(new THREE.Group(), rbox(0.075, 0.0008, 0.06, 0.0003, 2), matt(0x5d5444, { roughness: 0.9 })); add(p, x, z, r, 0.002 + s.prints.length * 0.001); }
      // two that were taken one on top of the other
      const pale = matt(0x9a8c6e, { roughness: 0.9 }), dim = matt(0x3a3128, { roughness: 0.9 }); s.pair = new THREE.Group();
      for (const [x, r, y] of [[-0.012, 0.25, 0], [0.014, -0.18, 0.0012]]) { const p = new THREE.Group(); lay(p, rbox(0.075, 0.0008, 0.06, 0.0003, 2), pale); lay(p, rbox(0.064, 0.001, 0.046, 0.0003, 2), dim, 0, 0.0001, -0.003); p.position.set(x, 0.002 + y, 0); p.rotation.y = r; s.pair.add(p); }
      s.pair.userData.glow = (hex, k) => pale.emissive.set(hex).multiplyScalar(k * 0.2);
      add(s.pair, -0.22, 0.03);
      s.flash = new THREE.PointLight(0xfff2dc, 0, 4, 1.2); s.flash.position.set(0, 0.17, -0.04); s.g.add(s.flash);
    },
    place: { double: { at: [0, 0.12, -0.1], r: 0.08, h: 0.13 }, both: { at: [-0.22, 0.02, 0.03], r: 0.055, h: 0.05, get glow() { return S().pair.userData.glow; } }, all: { at: [0, 0.03, 0.05], r: 0.09, h: 0.05 }, develop: { at: [0.24, 0.02, 0.02], r: 0.06, h: 0.05 } },
    async shoot(shot) {
      const s = S();
      for (let i = 0; i < 6; i++) A.play("tick3", { gain: 0.2, rate: 0.75, delay: i * 0.09 });
      await wait(0.9);
      const map = snap(...shot);
      A.play("switch", { gain: 0.6, rate: 0.7 }); A.play("noise_01", { gain: 0.16, rate: 2, dur: 0.3 });
      const soft = G.reducedFlicker ? 1.4 : 7;
      await tween(0.05, (k) => (s.flash.intensity = soft * k)); await tween(0.5, (k) => (s.flash.intensity = soft * (1 - k) ** 2)); s.flash.intensity = 0;
      return map;
    },
    /** A print comes out, is held up, comes clear, and is laid with the others. */
    async print(map, { hold = 2.2, i = 0 } = {}) {
      const s = S(), m = new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.179), printMat(map));
      add(m, 0, 0.0, 0, 0.1); m.rotation.x = -0.5; A.play("paper2", { gain: 0.3, rate: 0.8 });
      const to = V(0.02, 0.25, 0.36);
      await tween(0.8, (k) => { m.position.lerpVectors(V(0, 0.1, -0.06), to, k); m.scale.setScalar(0.4 + 0.6 * k); });
      await tween(2, (k) => (m.material.uniforms.k.value = k), (k) => k);
      await wait(hold);
      A.play("paper1", { gain: 0.2 });
      await tween(0.7, (k) => { m.position.lerpVectors(to, V(-0.22 + i * 0.03, 0.004 + i * 0.001, 0.02 + i * 0.02), k); m.rotation.set(-0.5 - (Math.PI / 2 - 0.5) * k, 0, (0.3 - i * 0.25) * k); m.scale.setScalar(1 - 0.5 * k); });
    },
    /** One of them, and the picture has it twice. */
    async double({ pid }) {
      const s = S(), m = man(pid), at = V(-0.034, 0, 0.12);
      await carry(m.g, at, { turn: Math.PI, dur: 0.7 });
      await wait(0.4);
      const other = M.figure(pid, { h: 0.112, finish: "oak", head: T.run().pieces[pid].head }); other.position.copy(s.g.localToWorld(V(0.034, 0, 0.122))); other.rotation.y = Math.PI + 0.5;
      const map = await this.shoot([s.g.localToWorld(V(0, 0.115, -0.09)), s.g.localToWorld(V(0, 0.062, 0.13)), 46, { also: [other], hide: [s.box], glow: 0.55 }]);
      tremble(m.g, 1.1, 0.8);
      await this.print(map, { hold: 1.8 });
      await goHome(pid);
    },
    /** Two of them on one plate: whoever is on it twice is both of them for a moment. */
    async both({ a, b }) {
      const s = S(), two = [man(a), man(b)], x = [-0.034, 0.034];
      await Promise.all(two.map((m, i) => carry(m.g, V(x[i], 0, 0.12), { turn: Math.PI, dur: 0.7 + 0.1 * i })));
      await wait(0.4);
      const map = await this.shoot([s.g.localToWorld(V(0, 0.115, -0.09)), s.g.localToWorld(V(0, 0.062, 0.13)), 46, { hide: [s.box], glow: 0.55 }]);
      const b0 = W.uniforms().black; b0.value = 0.9; A.play("wooden_02", { gain: 0.2, rate: 0.6 });
      two.forEach((m, i) => { m.g.position.x = x[1 - i]; });
      await tween(0.9, (k) => { b0.value = 0.9 * (1 - k); });
      for (const m of two) tremble(m.g, 1.1, 0.8);
      await this.print(map, { hold: 1.8 });
      await Promise.all(two.map((m) => goHome(m.id)));
    },
    async all(act, ev) {
      const s = S(), men = [...s.men.values()], n = men.length;
      await Promise.all(men.map((m, i) => carry(m.g, V((i - (n - 1) / 2) * 0.062, 0, 0.11 + (i % 2) * 0.03), { turn: Math.PI - (i - (n - 1) / 2) * 0.12, dur: 0.6 + i * 0.05 })));
      // one more than there are, behind them
      const extra = shade("girl", 0.17, 0x0a0807); extra.position.copy(s.g.localToWorld(V(((n % 2 ? 0.5 : 0) + 0.4) * 0.062, 0.0, 0.215))); extra.rotation.y = Math.PI;
      const map = await this.shoot([s.g.localToWorld(V(0, 0.115, -0.09)), s.g.localToWorld(V(0, 0.062, 0.13)), 62, { also: [extra], hide: [s.box], glow: 0.55 }]);
      await this.print(map, { hold: 3 });
      const pale = ev?.find((e) => e.t === "fade"), m = pale && s.men.get(pale.who);
      if (m) { A.play("breath", { gain: 0.25, rate: 0.7, dur: 2 }); await tween(0.5, (k) => m.g.userData.glow(0xb8b0a0, 0.8 * k)); tremble(m.g, 0.7, 0.8); await tween(1.3, (k) => m.g.userData.glow(0xb8b0a0, 0.8 * (1 - k))); }
      await each((m) => goHome(m.id));
    },
    async develop() {
      const s = S(), it = shade("girl", 1.02, 0x050404), P = T.T.parlour; P.tall.visible = true;
      const shots = [[3.2, 0], [2.6, 0.5], [1.9, 1]];
      for (const [i, [d, k]] of shots.entries()) {
        const mat = new THREE.MeshBasicMaterial({ color: 0x050404, transparent: true, opacity: k, fog: false }); it.traverse((o) => { if (o.isMesh) o.material = mat; });
        it.position.set(0, 0.42, -1.36);
        const map = snap(V(0.04, 1.42, -1.4 + d), V(0, 1.02, -1.4), 34, { also: k ? [it] : [], hide: [s.g], glow: 7 });
        await this.print(map, { hold: i === 2 ? 2.6 : 0.8, i });
      }
      await stutter(2);
    },
    async leave() { const s = S(), c = Kit.cloth(0.2, 0.2, 0x191012); add(c, 0, -0.12, 0.2, 0.35); await tween(0.6, (k) => (c.position.y = 0.35 - 0.19 * k * k)); await wait(0.5); A.play("switch", { gain: 0.4, rate: 0.7, low: 900 }); void s; await wait(0.7); },
  },

  // ------------------------------------------------ the witch
  witch: {
    goods: ["flask1", "flask2", "carafe", "poison"], minis: ["witch"],
    cam: { pos: [0, 1.27, 0.98], look: [0, 0.915, -0.08], fov: 38 }, lamp: 0.2, glow: 0.8, color: 0xffa860, at: [0.3, 0.3, 0.12], flick: 0.4,
    build() {
      const s = S();
      add(Kit.cloth(0.66, 0.36, 0x1f1718), 0, -0.1);
      // she looks at the wall. While you read, she turns
      s.her = add(M.figure("witch", { h: 0.34, finish: "oak", base: null }), 0, -0.29, AWAY);
      s.turn = 0;
      s.offs.push(W.onFrame((dt) => { if (!s.still) s.turn = Math.min(1, s.turn + dt / 14); const k = s.turn * s.turn * (3 - 2 * s.turn); s.her.rotation.y = AWAY * (1 - k) + (s.to || 0) * k; }));
      s.g.add(candle("low", 0.06, -0.14, -0.2), candle("mid", 0.1, 0.17, -0.23), candle("tall", 0.14, -0.33, -0.19));
      s.jars = Object.fromEntries(JARS.map(([id, model, h, x, z, ry]) => { const o = Goods.good(model, { h, mat: old }), g = new THREE.Group(); o.rotation.y = ry; if (OFF[model]) { o.userData.inner.position.x += OFF[model][0] * h; o.userData.inner.position.z += OFF[model][1] * h; } g.add(o); add(g, x, z, 0, 0.003); return [id, Object.assign(g, { home: g.position.clone(), h })]; }));
      s.glow = Object.fromEntries(JARS.map(([id]) => [id, glowOf(s.jars[id])]));
    },
    place: Object.fromEntries(["tongue", "skin", "hands", "blood"].map((id) => [id, (() => { const j = JARS.find((x) => x[0] === id); return { at: [j[3], j[2] + 0.012, j[4]], r: 0.045, h: j[2], y: -j[2] / 2, get glow() { return S().glow[id]; } }; })()])),
    /** The bottle leans over it. What comes out goes into the wood, and none of it runs off. */
    async pour(id, pid) {
      const s = S(), m = man(pid), jar = s.jars[id], from = jar.home, to = V(0.02, 0, 0.06), up = jar.h, side = from.x < 0 ? -1 : 1;
      await carry(m.g, to, { turn: Math.PI * 0.9 });
      St.view(1.6, { pos: [0.1 * -side, 1.1, 0.6], look: [0, 0.91, 0.0], fov: 38 });
      s.to = 0; s.turn = Math.max(s.turn, 0.75);
      await wait(0.5);
      A.play("squeak1", { gain: 0.12, rate: 1.5 });
      await wait(0.35);
      // its mouth ends up just over the head of the figure
      const tilt = side * 1.95, mouth = V(-Math.sin(tilt) * up, Math.cos(tilt) * up, 0), end = V(to.x, 0.2, to.z).sub(mouth);
      await tween(1.3, (k) => { const l = Math.sin((k * Math.PI) / 2); jar.position.lerpVectors(from, end, k); jar.position.y = from.y + (end.y - from.y) * l; jar.rotation.z = tilt * Math.max(0, (k - 0.45) / 0.55); });
      const thin = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0014, 1, 14).translate(0, -0.5, 0), new THREE.MeshPhysicalMaterial({ color: BREW[id], roughness: 0.1, clearcoat: 1 }));
      thin.position.set(to.x, 0.2, to.z); s.g.add(thin);
      A.play("water", { gain: 0.32, rate: 0.55, dur: 2.6, low: 1500, pos: at3(m.g) });
      light({ lamp: 0.09, glow: 0.55 }, 1.4);
      const skin = []; m.g.traverse((o) => { if (o.isMesh && o.material.color && !skin.some((x) => x.m === o.material)) skin.push({ m: o.material, c: o.material.color.clone() }); });
      const dark = new THREE.Color(BREW[id]).multiplyScalar(1.6);
      await tween(0.18, (k) => thin.scale.set(1, Math.max(0.001, 0.085 * k), 1), (k) => k);
      await tween(2.2, (k) => { thin.scale.x = thin.scale.z = 1 + 0.16 * Math.sin(k * 31); for (const x of skin) x.m.color.copy(x.c).lerp(dark, 0.72 * k); });
      await tween(0.2, (k) => { thin.position.y = 0.2 - 0.085 * k; thin.scale.y = Math.max(0.001, 0.085 * (1 - k)); }, (k) => k);
      thin.removeFromParent(); thin.geometry.dispose(); thin.material.dispose();
      tween(1.1, (k) => { const q = 1 - k; jar.position.lerpVectors(from, end, q); jar.position.y = from.y + (end.y - from.y) * Math.sin((q * Math.PI) / 2); jar.rotation.z = tilt * Math.max(0, (q - 0.45) / 0.55); }).then(() => A.clack(at3(jar), 0.3));
      await wait(0.5);
      A.play("breath", { gain: 0.26, rate: 0.62, dur: 2.4, pos: at3(s.her) });
      tremble(m.g, 1.2, 1.1);
      await wait(1.2);
      // it soaks in; only a little of the colour stays
      tween(1.6, (k) => { for (const x of skin) x.m.color.copy(x.c).lerp(dark, 0.72 - 0.42 * k); });
      light({ lamp: 0.2, glow: 0.8 }, 1);
      St.view(0.9);
      await goHome(pid);
    },
    async tongue({ pid }) { await this.pour("tongue", pid); },
    async skin({ pid }) { await this.pour("skin", pid); },
    async hands({ pid }) { await this.pour("hands", pid); },
    async blood({ pid }) { await this.pour("blood", pid); },
    async leave() { const s = S(); light({ lamp: 0.03, glow: 0.35 }, 0.25); await wait(0.5); s.still = true; s.turn = 1; s.her.position.z += 0.05; await wait(0.35); light({ lamp: 0.2, glow: 0.8 }, 0.8); A.play("creak", { gain: 0.2, rate: 0.5, dur: 1.2 }); await wait(1); },
  },

  // ------------------------------------------------ what they left
  friends: {
    goods: ["jacket", "umbrella"],
    cam: { pos: [0, 1.5, 0.98], look: [0, 0.82, 0.02], fov: 36 }, lamp: 0.3, glow: 2.1, color: 0xffa25a, at: [-0.05, 0.55, 0.28], flick: 0.5,
    build() {
      const s = S();
      add(Kit.cloth(0.8, 0.36, 0x3a3a34), 0, -0.05);
      const jacket = new THREE.Group(), j = Goods.find("tobias"), jb = new THREE.Box3().setFromObject(j), js = jb.getSize(V(0, 0, 0)), jc = jb.getCenter(V(0, 0, 0));
      j.position.sub(jc); jacket.add(j); jacket.scale.setScalar(0.2 / js.y); j.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiplyScalar(4); } }); jacket.rotation.set(-Math.PI / 2 + 0.06, 0, 0.12); jacket.position.set(-0.23, 0.02, -0.07); s.g.add(jacket);
      const umb = new THREE.Group(), u = Goods.find("ines"), ub = new THREE.Box3().setFromObject(u), us = ub.getSize(V(0, 0, 0)), uc = ub.getCenter(V(0, 0, 0)), long = us.x > us.y && us.x > us.z ? "x" : us.z > us.y ? "z" : "y";
      u.position.sub(uc); umb.add(u); umb.scale.setScalar(0.27 / us[long]); if (long === "y") umb.rotation.set(Math.PI / 2, 0, 0.35); else umb.rotation.set(0, 0.6, 0); umb.position.set(0.0, 0.036, -0.05); s.g.add(umb);
      const phone = Goods.find("wren"); phone.scale.multiplyScalar(0.72); add(phone, 0.23, -0.04, -0.25, 0.004);
      s.things = { tobias: jacket, ines: umb, wren: phone };
      for (const o of Object.values(s.things)) { W.rest(o, [0, -1, 0]); }
      s.g.add(candle("mid", 0.1, -0.4, -0.16), candle("low", 0.07, 0.38, -0.15), candle("low", 0.05, 0.1, -0.2));
    },
    place: { tobias: { at: [-0.24, 0.04, -0.04], r: 0.1, h: 0.06 }, ines: { at: [0, 0.05, -0.04], r: 0.09, h: 0.07 }, wren: { at: [0.23, 0.03, -0.03], r: 0.06, h: 0.05 } },
    async up(o, to, dur = 1.6) { const a = o.position.clone(), q = o.quaternion.clone(), e = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.15, 0, 0)); await tween(dur, (k) => { o.position.lerpVectors(a, to, k); o.quaternion.slerpQuaternions(q, e, k); }); },
    async gone(o) { const y = o.position.y; await tween(1.6, (k) => { o.position.y = y - 0.02 * k; o.scale.multiplyScalar(1 - 0.02 * k); }); await stutter(3); o.visible = false; },
    async tobias() {
      const s = S(), o = s.things.tobias; A.play("paper3", { gain: 0.3, rate: 0.5 });
      await this.up(o, V(0, 0.2, 0.12)); light({ lamp: 0.36, glow: 3.4 }, 1);
      // it goes round all of them
      await tween(1.8, (k) => { o.position.set(0, 0.2 - 0.11 * k, 0.12 + 0.08 * k); o.rotation.x = -0.15 - 0.5 * k; keepUp(o); });
      await each((m) => tremble(m.g, 0.3, 0.7)); A.play("breath", { gain: 0.2, rate: 0.7, dur: 1.5 }); await wait(0.8); await this.gone(o); await light({ lamp: 0.3, glow: 2.1 }, 0.6);
    },
    async ines() {
      const s = S(), o = s.things.ines; A.play("paper3", { gain: 0.35, rate: 0.6 });
      await this.up(o, V(0, 0.34, 0.12)); A.play("breath", { gain: 0.35, rate: 1.1, dur: 1 }); A.scene({ rain: 0.02, music: "event" });
      await tween(2.6, (k) => { o.rotation.y = k * 2.4; }); await wait(0.8); A.scene({ rain: 0.16, music: "event" }); await this.gone(o);
    },
    async wren() {
      const s = S(), o = s.things.wren, l = new THREE.PointLight(0x7fb0e0, 0, 1.2, 1.4); l.position.set(0, 0.03, 0.05); o.add(l);
      const y = o.position.y, x = o.position.x;
      for (let r = 0; r < 2; r++) { for (const k of [0, 0.22, 0.44]) A.play("tick2", { gain: 0.25, rate: 2.3, delay: k, low: 2400 }); tween(0.2, (k) => (l.intensity = 0.9 * k)); await tween(0.7, (k) => { o.position.x = x + Math.sin(k * 70) * 0.0016; }); await tween(0.5, (k) => (l.intensity = 0.9 - 0.6 * k)); }
      await tween(0.9, (k) => { o.position.y = y + 0.14 * k; o.rotation.x = 0.9 * k; l.intensity = 0.3 + 0.8 * k; }); A.play("noise_01", { gain: 0.12, rate: 0.9, dur: 3, low: 2200 }); await each((m) => tremble(m.g, 0.25, 0.4)); await wait(2);
      A.play("switch", { gain: 0.4 }); l.intensity = 0; await this.gone(o);
    },
  },
};
