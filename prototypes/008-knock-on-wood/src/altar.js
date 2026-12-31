// The altar: not something on the table, but a place at life size, with your pieces standing in it as tall as people.
// Steps between fires, rows of stone watchers, a slab with a gutter that runs down every step, and a basin where it ends.
// It is a set like the others (sets.js), only that its group is K times as big and stands far below the house.
import * as W from "./world.js";
import * as M from "./minis.js";
import * as A from "./audio.js";
import * as Goods from "./goods.js";
import * as Blood from "./blood.js";
import * as St from "./stage.js";
import * as U from "./ui.js";
import { run } from "./table.js";
import { rbox, put, turn } from "./make.js";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js";

const { THREE, G, mesh, tween, wait, surface } = W;
const { rnd, light, blood, flame, man, tremble } = St;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const K = 14, FAR = -60; // how much bigger than the table's sets, and how far down
const at = (x, y, z) => V(x / K, y / K, z / K), S = () => St.S;
const STEPS = 10, RISE = 0.19, RUN = 0.42, TOP = STEPS * RISE, EDGE = -STEPS * RUN, SLAB = V(0, TOP, EDGE - 1.7), BOWL = V(0, 0, 1.35), HIGH = 0.72;
const down = (x, y, z) => [x, y + FAR, z];
const VIEW = { pos: down(0, 2.05, 8.6), look: down(0, 1.75, -4), fov: 42 };

/** Texture coordinates in metres, from the side each corner faces. */
function metres(g, tile, o = V(0, 0, 0)) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + o.x, y = p.getY(i) + o.y, z = p.getZ(i) + o.z, a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i));
    uv[i * 2] = (a > b && a > c ? z : x) / tile;
    uv[i * 2 + 1] = (b > a && b > c ? z : y) / tile;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}
const block = (w, h, d, x, y, z, tile = 2.2, r = 0.02) => metres(rbox(w, h, d, r, 2), tile, V(x * 1.37, y, z)).translate(x, y, z);

/** A profile [[across, out], ...] drawn along a path in the plane x = 0 (or any list of points with their normals). */
function along(path, profile) {
  const pos = [], idx = [], n = profile.length;
  path.forEach(({ p, n: up, s }) => { for (const [a, o] of profile) pos.push(p.x + s.x * a + up.x * o, p.y + s.y * a + up.y * o, p.z + s.z * a + up.z * o); });
  for (let i = 0; i + 1 < path.length; i++) for (let j = 0; j + 1 < n; j++) { const a = i * n + j; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.userData.per = (n - 1) * 6;
  return g;
}
/** From the slab over the platform, down every step, to the basin. */
function gutterPath() {
  const line = [], clean = [[SLAB.z + 1.02, TOP], [-(STEPS - 1) * RUN, TOP]]; // points close enough together for the blood to run smoothly
  for (let i = STEPS - 1; i >= 0; i--) { clean.push([-i * RUN, i * RISE]); if (i) clean.push([-(i - 1) * RUN, i * RISE]); }
  clean.push([BOWL.z - 0.4, 0]);
  for (let i = 0; i + 1 < clean.length; i++) {
    const [z0, y0] = clean[i], [z1, y1] = clean[i + 1], len = Math.hypot(z1 - z0, y1 - y0);
    if (len < 1e-4) continue;
    const k = Math.max(2, Math.round(len / 0.035));
    for (let j = i ? 1 : 0; j <= k; j++) line.push([z0 + ((z1 - z0) * j) / k, y0 + ((y1 - y0) * j) / k]);
  }
  return line.map(([z, y], i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { p: V(0, y, z), n: V(0, (b[0] - a[0]) / l, -(b[1] - a[1]) / l), s: V(1, 0, 0) };
  });
}
const ringPath = (r) => Array.from({ length: 181 }, (_, i) => { const a = (i / 180) * Math.PI * 2 - Math.PI / 2, d = V(Math.cos(a), 0, Math.sin(a)); return { p: d.clone().multiplyScalar(r).add(BOWL), n: V(0, 1, 0), s: d }; });
const LIP = [[-0.115, -0.004], [-0.108, 0.02], [-0.08, 0.026], [-0.066, 0.018], [-0.06, 0.003], [0.06, 0.003], [0.066, 0.018], [0.08, 0.026], [0.108, 0.02], [0.115, -0.004]];
const wet = () => new THREE.MeshPhysicalMaterial({ color: 0x3c0403, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
/** What runs in a gutter. userData.to(0..1): how far it has come. */
function stream(path) {
  const flat = along(path.map((q, i) => ({ ...q })), [[-0.058, 0.007], [-0.04, 0.012], [0, 0.0145 ], [0.04, 0.012], [0.058, 0.007]]), m = new THREE.Mesh(flat, wet());
  m.receiveShadow = true;
  m.userData.to = (k) => { flat.setDrawRange(0, Math.floor(k * (path.length - 1)) * flat.userData.per); m.visible = k > 0; };
  m.userData.to(0);
  return m;
}
const drum = (g = 0.5, d = 0) => { A.play("woodhit5", { gain: g, rate: 0.26, low: 420, delay: d }); A.play("hammer1", { gain: g * 0.5, rate: 0.22, low: 240, delay: d }); };
const whoosh = (g = 0.3, rate = 0.6) => A.play("wind", { gain: g, rate, dur: 1.1 });

export const altar = {
  noTable: true, goods: ["slab", "coltorch", "torch"], minis: ["idol", "mourner"], textures: ["medieval_blocks_03", "monastery_stone_floor"],
  cam: VIEW, lamp: 1, glow: 26, color: 0xffa256, flick: 1.1, at: [0, 0, 0],
  home: (i, n, shelf) => at((i - (n - 1) / 2) * 1.16, 0, 3.9 + (shelf ? 0.35 : 0)), facing: Math.PI,
  build() {
    const s = S(), g = s.g, w = new THREE.Group(), L = W.lights, fog = W.scene.fog;
    g.position.set(0, FAR, 0); g.scale.setScalar(K);
    w.scale.setScalar(1 / K); g.add(w); s.w = w;
    const wall = surface("medieval_blocks_03", 0x8d8478), floor = surface("monastery_stone_floor", 0x8a7d70);
    // ---- the stone it is built of
    const parts = [];
    for (let i = 0; i < STEPS; i++) parts.push(block(5.0, RISE, RUN + 0.06, 0, RISE * (i + 0.5), -(i * RUN) - RUN / 2 - 0.03, 2.4, 0.016));
    parts.push(block(11.4, TOP - 0.004, 6, 0, TOP / 2, EDGE - 3.0, 2.4));
    for (const x of [-1, 1]) {
      for (let j = 0; j < 3; j++) parts.push(block(0.78, 0.62 + j * 0.62, 1.42, x * 2.9, (0.62 + j * 0.62) / 2, -0.62 - j * 1.42, 2.2, 0.03));
      parts.push(block(1.0, 0.16, 1.0, x * 2.9, TOP + 0.08, EDGE - 0.55, 2.2, 0.03));
    }
    put(w, mergeGeometries(parts), wall);
    put(w, metres(new THREE.PlaneGeometry(13, 24, 1, 1).rotateX(-Math.PI / 2), 3.4), floor);
    put(w, metres(new THREE.PlaneGeometry(13, 9), 3).translate(0, 4.5, EDGE - 5.4), wall);
    for (const x of [-1, 1]) put(w, metres(new THREE.PlaneGeometry(24, 9).rotateY(-x * Math.PI / 2), 3).translate(x * 6.2, 4.5, 0), wall);
    // ---- pillars, each with a torch
    const shaft = metres(turn([[0.62, 0], [0.62, 0.22], [0.56, 0.26], [0.5, 0.3], [0.52, 0.36], [0.46, 0.42], [0.43, 0.5], [0.41, 2.4], [0.4, 4.4], [0.44, 4.5], [0.5, 4.56], [0.6, 4.7], [0.6, 5.4]], { seg: 36 }), 2.2);
    s.fires = [];
    for (const z of [5.6, 2.2, -1.2, -4.6]) for (const x of [-1, 1]) {
      const p = put(w, shaft, wall, x * 4.9, 0, z); p.castShadow = false;
      put(w, block(1.36, 0.14, 1.36, 0, 0.07, 0), wall, x * 4.9, 0, z).castShadow = false;
      const t = Goods.good("torch", { h: 0.62, shadow: false }); t.position.set(x * 4.42, 1.95, z); t.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; w.add(t);
      const f = flame(x * 4.12, 2.52, z, 0.46, 0.72); w.add(f); s.fires.push({ f, z, x, h: 0.46 });
    }
    // ---- four great bowls: two at the foot, two at the top
    for (const [x, y, z, h] of [[-2.9, TOP + 0.16, EDGE - 0.55, 1.35], [2.9, TOP + 0.16, EDGE - 0.55, 1.35], [-2.9, 0, 0.75, 1.5], [2.9, 0, 0.75, 1.5]]) {
      const c = Goods.good("coltorch", { h }); c.position.set(x, y, z); w.add(c); c.traverse((o) => { o.castShadow = false; });
      for (let j = 0; j < 3; j++) { const f = flame(x + rnd(-0.09, 0.09), y + h - 0.07, z + rnd(-0.07, 0.07), 0.62 + 0.2 * j, 0.66); w.add(f); s.fires.push({ f, z, x, h: f.scale.y, big: true }); }
    }
    s.fires.sort((a, b) => b.z - a.z);
    s.level = s.fires.map(() => 0);
    // ---- what it is all for
    s.idol = M.figure("idol", { h: 6.4, finish: "stone", base: null, tint: 0x9a8c7c, shadow: false }); s.idol.position.set(0, TOP - 0.3, EDGE - 4.3); w.add(s.idol);
    s.slab = Goods.good("slab", { w: 2.5 }); s.slab.position.copy(SLAB); w.add(s.slab);
    // ---- the gutter, the ring and the basin
    const path = gutterPath(), ring = ringPath(1.02), dark = surface("medieval_blocks_03", 0x4a4038);
    for (const q of [path, ring]) { const geo = metres(along(q, LIP), 1.1); const m = put(w, geo, dark); m.material = dark.clone(); m.material.side = THREE.DoubleSide; m.castShadow = false; }
    s.run = stream(path); s.round = stream(ring); w.add(s.run, s.round);
    put(w, metres(turn([[0, 0.3], [0.2, 0.31], [0.31, 0.36], [0.36, 0.45], [0.4, 0.46], [0.43, 0.44], [0.43, 0.4], [0.36, 0.28], [0.25, 0.18], [0.24, 0.1], [0.34, 0.05], [0.36, 0]], { round: true, seg: 48 }), 0.9), wall, BOWL.x, 0, BOWL.z);
    s.pool = put(w, new THREE.CircleGeometry(0.35, 48).rotateX(-Math.PI / 2), wet(), BOWL.x, 0.33, BOWL.z); s.pool.visible = false; s.pool.castShadow = false;
    // ---- those who came to watch, with their backs to you
    s.crowd = [];
    for (let r = 0; r < 4; r++) for (const [x, k] of [[-3.95, 0], [-2.85, 1], [2.85, 1], [3.95, 0]]) {
      const m = M.figure("mourner", { h: 1.84 + 0.12 * Math.sin(r * 5 + x * 3), finish: "stone", base: null, tint: 0xb0a490, shadow: false });
      m.position.set(x + 0.12 * Math.sin(r * 7 + x), 0, 2.4 + r * 1.35 + (k ? 0 : 0.5)); m.rotation.y = Math.PI + Math.sin(r * 3 + x * 2) * 0.05; w.add(m); s.crowd.push(m);
    }
    // ---- sparks
    const n = 90, sp = new Float32Array(n * 3), seed = Array.from({ length: n }, () => [rnd(0, 9), rnd(0.35, 1), [-2.9, 2.9][Math.random() < 0.5 ? 0 : 1], Math.random() < 0.5]);
    const pts = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: 0xff8a34, size: 0.022, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    pts.frustumCulled = false; w.add(pts);
    // ---- the table's own lamps do the work here
    const { spot, fill, cold, stage } = L, was = [[spot, spot.position.clone()], [fill, fill.position.clone()], [cold, cold.position.clone()], [stage, stage.position.clone()], [spot.target, spot.target.position.clone()]].map(([o, p]) => ({ o, p, c: o.color?.getHex(), d: o.distance, i: o.intensity, a: o.angle, e: o.decay }));
    const old = { spot: L.base.spot, fill: L.base.fill, fog: fog.density, hemi: L.hemi.intensity, far: spot.shadow.camera.far, near: stage.shadow.camera.near };
    spot.position.set(...down(0.9, 7.4, EDGE + 2.4)); spot.target.position.set(...down(0, 1.6, EDGE - 1.4)); spot.angle = 0.72; spot.distance = 14; spot.shadow.camera.far = 14; spot.color.set(0xffb070); L.base.spot = 130;
    fill.position.set(...down(2.1, 2.5, 2.2)); fill.distance = 15; fill.color.set(0xff9a50); L.base.fill = 26;
    cold.position.set(...down(0, TOP + 0.5, EDGE - 2.9)); cold.distance = 7; cold.color.set(0xff4a18); cold.intensity = 0;
    stage.position.set(...down(-2.1, 2.6, 2.0)); stage.distance = 16; stage.shadow.camera.near = 0.15;
    stage.color.set(this.color);
    L.hemi.intensity = 0.62; fog.density = 0.034;
    s.offs.push(() => {
      for (const { o, p, c, d, i, a, e } of was) { o.position.copy(p); if (c !== undefined) { o.color.setHex(c); o.distance = d; o.intensity = i; o.decay = e; } if (a !== undefined) o.angle = a; }
      L.base.spot = old.spot; L.base.fill = old.fill; fog.density = old.fog; L.hemi.intensity = old.hemi; spot.shadow.camera.far = old.far; stage.shadow.camera.near = old.near; stage.shadow.camera.updateProjectionMatrix(); spot.shadow.camera.updateProjectionMatrix();
    });
    s.red = 0; s.want = 1; s.under = 0;
    s.offs.push(W.onFrame((dt) => {
      const t = G.time;
      s.fires.forEach((q, i) => { const k = s.level[i] * s.want; q.f.visible = k > 0.02; q.f.userData.set(Math.min(1, k)); q.f.scale.y = q.h * (0.75 + 0.35 * k); q.f.userData.red(s.red); });
      cold.intensity = 5.5 * s.under * (1 + 0.12 * Math.sin(t * 7.3) + 0.08 * Math.sin(t * 13.1));
      for (let i = 0; i < n; i++) { const [a, v, x, top] = seed[i], k = (t * v * 0.35 + a) % 1; sp[i * 3] = x + 0.25 * Math.sin(a * 5 + k * 6) * k; sp[i * 3 + 1] = (top ? TOP + 1.5 : 1.5) + k * 2.6; sp[i * 3 + 2] = (top ? EDGE - 0.55 : 0.75) + 0.2 * Math.sin(a * 9 + k * 5) * k; }
      pts.geometry.attributes.position.needsUpdate = true; pts.material.opacity = 0.8 * Math.min(1, W.lights.glow / 14);
    }));
  },
  /** The fires take one after the other, from you to the stone; then you see what stands behind it. */
  async enter() {
    const s = S(), L = W.lights;
    W.camTo(down(0.35, 1.25, 6.2), down(0, 1.5, 0), 0, 46);
    L.level = 0; L.glow = 0;
    A.play("wind", { gain: 0.2, rate: 0.4, dur: 7 });
    await wait(0.5);
    const go = W.camTo(VIEW.pos, VIEW.look, 6.2, VIEW.fov), rows = [...new Set(s.fires.map((q) => q.z))];
    for (const [r, z] of rows.entries()) {
      drum(0.55); whoosh(0.22, 1.1);
      s.fires.forEach((q, i) => { if (q.z === z) tween(0.7, (k) => { s.level[i] = k; }); });
      const k = (r + 1) / rows.length;
      light({ lamp: r < 2 ? 0 : k, glow: this.glow * Math.min(1, k * 1.5) }, 0.8);
      await wait(r < rows.length - 1 ? 0.85 : 0.4);
    }
    drum(0.7); A.play("gong", { gain: 0.32, rate: 0.36, dur: 6 });
    tween(2.4, (k) => { s.under = k; });
    await go;
  },
  place: (a) => (a.do === "call" ? { at: [((a.i ? 1 : -1) * 1.55) / K, 0.3 / K, (BOWL.z - 0.1) / K], r: 0.04, h: 0.05 } : { give: { at: [0, (TOP + 1.25) / K, SLAB.z / K], r: 0.09, h: 0.07, y: (TOP + HIGH / 2) / K }, blood: { at: [0, 0.62 / K, BOWL.z / K], r: 0.034, h: 0.05 } }[a.do]),
  /** The others fill the basin, and somebody comes up out of it. */
  async call(act, ev) {
    const s = S(), e = ev.find((q) => q.t === "back"), f = M.figure(e.who, { h: 0.112, finish: "oak", head: run().pieces[e.who].head, back: e.as });
    f.visible = false; s.g.add(f);
    W.camTo(down(1.7, 2.3, BOWL.z + 4.6), down(0, 0.75, BOWL.z), 2.4, 40);
    for (const m of s.men.values()) tremble(m.g, 0.8, 1);
    for (let i = 0; i < 5; i++) drum(0.35 + i * 0.09, i * 0.95);
    s.pool.visible = true;
    A.play("water", { gain: 0.26, rate: 0.6, low: 800, dur: 5 });
    tween(4, (k) => { s.red = 0.25 * k; });
    await Promise.all([tween(3.6, (k) => { s.pool.position.y = 0.31 + 0.13 * k; }), tween(4.4, (k) => s.round.userData.to(k), (k) => k)]);
    A.play("breath", { gain: 0.5, rate: 0.5, dur: 3 });
    await wait(1.2);
    f.visible = true; f.rotation.y = 0;
    A.play("wet2", { gain: 0.35, rate: 0.5 });
    // it stops with its eyes just over the rim
    await tween(1.6, (k) => { f.position.copy(at(0, -0.75 + 0.55 * k, BOWL.z)); });
    await wait(0.9);
    drum(0.9);
    await tween(1.5, (k) => { f.position.copy(at(0, -0.2 + 0.62 * k, BOWL.z)); f.rotation.z = 0.05 * Math.sin(k * 14) * (1 - k); s.pool.position.y = 0.44 - 0.13 * k; });
    for (const c of s.crowd) { const y = c.rotation.y, side = c.position.x > 0 ? -1 : 1; tween(1.6, (k) => { c.rotation.y = y - side * 0.5 * k; }); }
    await wait(1.4);
    s.pool.visible = false;
    await this.hop(f, at(0.5, 0, BOWL.z + 0.95), { n: 2, turn: 0 });
    tween(1.6, (k) => { s.red = 0.25 * (1 - k); });
    W.camTo(VIEW.pos, VIEW.look, 1.6, VIEW.fov);
    await wait(0.6);
    await St.join(e.who, f, (g, to) => this.hop(g, to, { n: 3, turn: this.facing ?? 0 }));
    await wait(0.6);
  },
  /** Up the steps by itself, a hop to a drum beat. */
  async climb(g, { from = 0, to = STEPS, x = 0 } = {}) {
    for (let i = from; i < to; i += 2) {
      const a = g.position.clone(), n = Math.min(to, i + 2), b = at(x, n * RISE, -(n - 0.45) * RUN), last = n >= to;
      if (last) b.z = (EDGE - 0.4) / K;
      await tween(0.42, (k) => { g.position.lerpVectors(a, b, k); g.position.y = Math.max(a.y + (b.y - a.y) * Math.min(1, k * 1.6), a.y) + (0.16 / K) * Math.sin(k * Math.PI); g.rotation.z = 0.05 * Math.sin(k * Math.PI) * (i % 4 ? 1 : -1); }, (k) => k);
      g.rotation.z = 0;
      drum(0.5 + 0.03 * i); A.play("wooden_02", { gain: 0.3, rate: 0.5 });
      // every head in the hall has moved a little by the next beat
      for (const c of S().crowd) c.rotation.y += rnd(-0.03, 0.03);
      await wait(0.34);
    }
  },
  async hop(g, to, { n = 2, turn } = {}) {
    const a = g.position.clone(), r0 = g.rotation.y;
    for (let i = 0; i < n; i++) {
      await tween(0.36, (k) => { const q = (i + k) / n; g.position.lerpVectors(a, to, q); g.position.y += (0.09 / K) * Math.sin(k * Math.PI); if (turn !== undefined) g.rotation.y = r0 + (turn - r0) * q; }, (k) => k);
      A.play("wooden_01", { gain: 0.24, rate: 0.55 });
      await wait(0.12);
    }
  },
  async give({ a, b }, ev) {
    const s = S(), A1 = man(a).g, B1 = man(b).g, w = s.w, seat = V(BOWL.x, 0, BOWL.z);
    // the way there
    W.camTo(down(-1.5, 1.35, 5.4), down(0, 1.5, -1.5), 2.2, 44);
    await this.hop(A1, at(0.75, 0, BOWL.z + 0.9), { n: 3, turn: Math.PI });
    await this.hop(A1, at(0.75, 0, 0.35), { n: 2 });
    W.camTo(down(-0.9, 2.5, 1.6), down(0.2, 2.35, -4.5), 4.6, 42);
    await this.climb(A1, { x: 0.75 });
    drum(0.9); A.play("gong", { gain: 0.3, rate: 0.4, dur: 5 });
    await wait(0.9);
    // laid down, on its back, along the stone. Then there is no drum any more
    const lie = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0))), p1 = at(0.78, TOP + HIGH + 0.16, SLAB.z + 0.02);
    await St.dark(0.9, () => { A1.position.copy(p1); A1.quaternion.copy(lie); W.camTo(down(0.3, 3.95, SLAB.z - 1.95), down(-0.02, 1.95, SLAB.z + 2.4), 0, 50); this.only(a, b); s.crowd.forEach((c) => { c.rotation.x = 0; }); A.play("wooden_03", { gain: 0.5, rate: 0.4 }); }, { total: 1, back: 1.4 });
    
    const knife = W.model("ornate_medieval_dagger", { node: "ornate_medieval_dagger", max: 0.62 }), hang = new THREE.Group();
    knife.rotation.z = Math.PI; knife.position.y = 0.62; // the point down
    hang.add(knife); const over = V(-0.18, TOP + HIGH + 0.64, SLAB.z + 0.02); hang.position.copy(over); w.add(hang);
    hang.visible = false; await wait(0.3); hang.visible = true;
    A.play("metal2", { gain: 0.25, rate: 0.5, low: 1800 });
    await tween(0.9, (k) => { hang.position.y = over.y + 0.5 * (1 - k); });
    U.line("They are all looking at you. They are waiting for you to do it.", { cls: "verse", hold: 3.6 });
    A.play("heart", { gain: 0.5, dur: 9 });
    const depth = 0.4;
    if (!G.auto) await St.tap("The knife", (k, on) => {
      hang.position.y = over.y - depth * k ** 1.5 + (on ? 0.004 * Math.sin(G.time * 47) : 0);
      hang.position.x = over.x + (on ? 0.003 * Math.sin(G.time * 39) : 0);
      s.want = 1 + 0.5 * k; A1.position.y = p1.y - 0.0002 * k;
      if (on) W.rig.fov = 50 - 8 * k;
    }, { secs: 1.7, back: null });
    // it is done in the dark
    const black = W.uniforms().black;
    black.value = 1; s.want = 1;
    A.play("break2", { gain: 0.4, rate: 0.5, low: 1500 }); A.play("woodhit7", { gain: 0.7, rate: 0.4, low: 700 });
    hang.position.y = over.y - depth - 0.06; hang.rotation.z = 0.06;
    blood(0.16 / K * -1, (SLAB.z + 0.1) / K, 0.42 / K, { y: (TOP + HIGH + 0.02) / K, dur: 0 });
    await wait(1.7);
    // and the whole hall breathes in
    A.play("breath", { gain: 0.6, rate: 0.45, dur: 3 });
    this.only(b); W.camTo(down(1.5, 0.85, 3.5), down(-0.35, 1.5, -3.4), 0, 46);
    B1.position.copy(at(0, 0, BOWL.z + 0.62)); B1.rotation.y = Math.PI;
    A1.visible = false; hang.visible = false;
    s.red = 0.0; s.crowd.forEach((c) => { c.rotation.x = 0.13; });
    await tween(1.3, (k) => { black.value = 1 - k; });
    // down every step
    A.play("water", { gain: 0.3, rate: 0.55, low: 900, dur: 6 });
    const col = W.lights.stage.color.clone(), fire = W.lights.fill.color.clone(), deep = new THREE.Color(0xff2a10);
    tween(5, (k) => { s.red = 0.3 * k; W.lights.stage.color.lerpColors(col, deep, k * 0.14); W.lights.fill.color.lerpColors(fire, deep, k * 0.14); });
    for (let i = 0; i < 5; i++) drum(0.35 + i * 0.08, i * 1.0);
    await tween(4.8, (k) => s.run.userData.to(k), (k) => k);
    s.pool.visible = true;
    await tween(1.6, (k) => { s.pool.position.y = 0.33 + 0.1 * k; });
    // the other drinks
    const x0 = B1.rotation.x;
    W.camTo(down(1.95, 1.2, 1.9), down(-0.05, 0.9, BOWL.z + 0.3), 2.2, 44);
    await tween(0.9, (k) => { B1.rotation.x = x0 - 0.42 * k; B1.position.z = (BOWL.z + 0.62 + 0.1 * k) / K; });
    await tween(2.2, (k) => { s.pool.position.y = 0.43 - 0.12 * k; B1.userData.glow(0xff9040, 0.3 * k); });
    s.pool.visible = false;
    A.play("break1", { gain: 0.35, rate: 0.5 }); drum(1); A.play("gong", { gain: 0.4, rate: 0.42, dur: 6 });
    await tween(1.2, (k) => { B1.rotation.x = x0 - 0.42 * (1 - k); B1.scale.setScalar(1 + 0.14 * Math.sin((k * Math.PI) / 2)); });
    St.shake(1.4, 0.8);
    await this.tell(ev, b);
    s.crowd.forEach((c) => { c.rotation.x = 0; });
    tween(2, (k) => { s.red = 0.3 * (1 - k); W.lights.stage.color.lerpColors(deep, col, 0.86 + 0.14 * k); W.lights.fill.color.lerpColors(deep, fire, 0.86 + 0.14 * k); B1.userData.glow(0xff9040, 0.3 * (1 - k)); });
    s.men.delete(a); A1.removeFromParent(); hang.removeFromParent();
    await wait(1.4);
    void seat;
  },
  /** Nobody else is in the picture. */
  only(...ids) { for (const [id, m] of S().men) m.g.visible = ids.includes(id); },
  async tell(ev, pid) {
    const n = [];
    for (const e of ev) if (e.who === pid) { if (e.t === "skill") n.push(["+ a skill", "good"]); else if (e.t === "max" && e.n) n.push([`+${e.n} HP`, "good"]); else if (e.t === "carve" && e.n) n.push([`+${e.n} ${e.stat === "atk" ? "Attack" : "Guard"}`, "good"]); }
    for (const [i, [x, c]] of n.entries()) { const q = man(pid).g.localToWorld(V(0, 0.13 + 0.012 * i, 0)); U.floater(q, x, c); await wait(0.45); }
    await wait(0.8);
  },
  async blood({ pid }) {
    const s = S(), g = man(pid).g;
    W.camTo(down(2.15, 1.7, 2.75), down(-0.1, 0.62, BOWL.z + 0.1), 2.4, 46);
    await this.hop(g, at(0, 0, BOWL.z + 0.66), { n: 4, turn: Math.PI });
    await wait(0.4);
    A.play("wooden_03", { gain: 0.3, rate: 0.6 });
    tremble(g, 1.2, 1);
    await tween(0.6, (k) => { g.rotation.x = -0.2 * k; });
    (async () => { for (let i = 0; i < 4; i++) { const d = Blood.drop(s.g, at(0.1, 0.98, BOWL.z + 0.16)); d.scale.setScalar(0.45); const y = d.position.y; tween(0.34, (k) => { d.position.y = y - ((0.6 * k * k) / K); }, (k) => k).then(() => d.removeFromParent()); await wait(0.31); } })();
    s.pool.visible = true;
    await tween(3.4, (k) => { s.pool.position.y = 0.31 + 0.13 * k; });
    // over the lip, and all the way round
    for (let i = 0; i < 4; i++) drum(0.4, i * 1.05);
    A.play("water", { gain: 0.22, rate: 0.6, low: 800, dur: 4.4 });
    tween(4, (k) => { s.red = 0.25 * k; });
    await tween(4.2, (k) => s.round.userData.to(k), (k) => k);
    A.play("ghostly", { gain: 0.3, rate: 0.62, dur: 4 }); A.play("breath", { gain: 0.4, rate: 0.6, dur: 3 });
    for (const c of s.crowd) { const y = c.rotation.y, side = c.position.x > 0 ? -1 : 1; tween(1.6, (k) => { c.rotation.y = y - side * 0.5 * k; }); }
    await tween(0.8, (k) => { g.rotation.x = -0.2 * (1 - k); });
    await wait(1.6);
    tween(1.6, (k) => { s.red = 0.25 * (1 - k); });
    W.camTo(VIEW.pos, VIEW.look, 1.6, VIEW.fov);
    await wait(1.0);
  },
  /** Back down, with your back to it. The fires go out behind you, one pair after the other. */
  async leave() {
    const s = S(), rows = [...new Set(s.fires.map((q) => q.z))].reverse();
    W.camTo(down(0, 1.75, 11), down(0, 1.7, -4), 5, 40);
    tween(1.6, (k) => { s.under = 1 - k; });
    for (const [r, z] of rows.entries()) {
      A.play("breath", { gain: 0.16, rate: 1.6, dur: 0.5 }); A.play("step" + (1 + (r % 4)), { gain: 0.3, rate: 0.8 });
      s.fires.forEach((q, i) => { if (q.z === z) tween(0.4, (k) => { s.level[i] = 1 - k; }); });
      const k = 1 - (r + 1) / rows.length;
      light({ lamp: k * 0.8, glow: this.glow * k }, 0.5);
      await wait(0.62);
    }
  },
};
