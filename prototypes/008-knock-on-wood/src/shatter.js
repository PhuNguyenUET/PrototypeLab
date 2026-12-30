// How theirs go: cracks run up from the foot, and then the figure bursts into thick shards of its own surface that
// fly, turn, ring on the board and lie there for a moment. Then each of them goes to dust: it is eaten from the top, runs down
// into a small heap, and a draught takes the heap along. The great ones lose pieces first.
import * as W from "./world.js";
import * as A from "./audio.js";
import { material } from "./minis.js";

const { THREE, tween, wait } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);
// the colour of the break itself: stone is pale inside, painted plaster dark
const INSIDE = { stone: [0.74, 0.7, 0.63, 0.86], paint: [0.36, 0.3, 0.26, 0.7] };
const G0 = 5.2; // a little slower than the world, so that it can be seen

// kept and used again: a shader goes with its last material, and making it again stops the game for a moment
const spare = { chip: [], puff: [], grain: [] };
let dot = null, soft = null;
const dotTex = () => (dot ??= W.canvasTex(32, 32, (x) => { x.fillStyle = "#fff"; x.beginPath(); x.moveTo(6, 10); x.lineTo(20, 4); x.lineTo(28, 18); x.lineTo(16, 29); x.lineTo(4, 22); x.fill(); }));
const softTex = () => (soft ??= W.canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(0.5, "rgba(255,255,255,.2)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }));
const chipMat = () => spare.chip.pop() ?? new THREE.PointsMaterial({ size: 0.006, map: dotTex(), alphaTest: 0.4, vertexColors: true, transparent: true });
const puffMat = () => spare.puff.pop() ?? new THREE.PointsMaterial({ size: 0.12, map: softTex(), transparent: true, depthWrite: false, opacity: 0, color: 0x8f8475 });
const grainMat = () => spare.grain.pop() ?? new THREE.PointsMaterial({ size: 0.0052, map: dotTex(), transparent: true, depthWrite: false, vertexColors: true });

/** The surface of a figure in the world's measures, cut into n shards with a thickness. [{ geo, at }] */
function shards(meshes, n, thick, inside, base0) {
  const pos = [], nor = [], pnt = [], tri = [], v = V(0, 0, 0), m3 = new THREE.Matrix3();
  for (const m of meshes) {
    const g = m.geometry, p = g.attributes.position, q = g.attributes.normal, c = g.attributes._paint, base = pos.length / 3;
    m3.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(q, i).applyMatrix3(m3).normalize(); nor.push(v.x || 0, v.y || 0, v.z || 0);
      if (m === base0) pnt.push(0.34, 0.27, 0.22, 0.7); // the turned foot is dark wood
      else pnt.push(c ? c.getX(i) : 0.7, c ? c.getY(i) : 0.7, c ? c.getZ(i) : 0.7, c && c.itemSize > 3 ? c.getW(i) : 1);
    }
    const idx = g.index, k = idx ? idx.count : p.count, flip = m.matrixWorld.determinant() < 0;
    for (let i = 0; i < k; i += 3) { const a = base + (idx ? idx.getX(i) : i), b = base + (idx ? idx.getX(i + 1) : i + 1), d = base + (idx ? idx.getX(i + 2) : i + 2); flip ? tri.push(a, d, b) : tri.push(a, b, d); }
  }
  // seeds on the surface, not too close to each other
  const seeds = [], count = pos.length / 3;
  for (let t = 0; seeds.length < n && t < n * 14; t++) {
    const i = Math.floor(Math.random() * count) * 3, s = [pos[i], pos[i + 1], pos[i + 2]], near = seeds.some((o) => Math.hypot(o[0] - s[0], o[1] - s[1], o[2] - s[2]) < thick * 1.6);
    if (!near || t > n * 10) seeds.push(s);
  }
  const lots = seeds.map(() => []);
  for (let i = 0; i < tri.length; i += 3) {
    const a = tri[i] * 3, b = tri[i + 1] * 3, c = tri[i + 2] * 3;
    // the edge of a break is not a straight line
    const x = (pos[a] + pos[b] + pos[c]) / 3, y = (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3, z = (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3, w = thick * 0.5, jx = x + w * Math.sin(y * 210 + z * 90), jy = y + w * Math.sin(x * 190 + z * 130), jz = z + w * Math.sin(y * 170 + x * 80);
    let best = 0, d0 = Infinity;
    for (let s = 0; s < seeds.length; s++) { const o = seeds[s], d = (o[0] - jx) ** 2 + (o[1] - jy) ** 2 + (o[2] - jz) ** 2; if (d < d0) { d0 = d; best = s; } }
    lots[best].push(tri[i], tri[i + 1], tri[i + 2]);
  }
  const out = [];
  for (const lot of lots) {
    if (lot.length < 12) continue;
    const map = new Map(), P = [], N = [], C = [], I = [], edges = new Map(), mid = V(0, 0, 0);
    const vert = (i) => { let k = map.get(i); if (k === undefined) { k = P.length / 3; map.set(i, k); P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); N.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); C.push(pnt[i * 4], pnt[i * 4 + 1], pnt[i * 4 + 2], pnt[i * 4 + 3]); } return k; };
    for (let i = 0; i < lot.length; i += 3) {
      const t = [vert(lot[i]), vert(lot[i + 1]), vert(lot[i + 2])];
      I.push(...t);
      for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3], back = b * 1e6 + a; if (edges.has(back)) edges.delete(back); else edges.set(a * 1e6 + b, [a, b]); }
    }
    const n0 = P.length / 3;
    for (let i = 0; i < n0; i++) mid.add(v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]));
    mid.multiplyScalar(1 / n0);
    // the inner side, and the walls of the break
    for (let i = 0; i < n0; i++) { P.push(P[i * 3] - N[i * 3] * thick, P[i * 3 + 1] - N[i * 3 + 1] * thick, P[i * 3 + 2] - N[i * 3 + 2] * thick); N.push(-N[i * 3], -N[i * 3 + 1], -N[i * 3 + 2]); C.push(...inside); }
    const outer = I.length;
    for (let i = 0; i < outer; i += 3) I.push(I[i] + n0, I[i + 2] + n0, I[i + 1] + n0);
    for (const [a, b] of edges.values()) {
      const k = P.length / 3, A1 = V(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]), B1 = V(P[b * 3], P[b * 3 + 1], P[b * 3 + 2]), a2 = (a + n0) * 3, b2 = (b + n0) * 3, face = B1.clone().sub(A1).cross(V(P[a2], P[a2 + 1], P[a2 + 2]).sub(A1)).normalize().negate();
      P.push(...A1.toArray(), ...B1.toArray(), P[a2], P[a2 + 1], P[a2 + 2], P[b2], P[b2 + 1], P[b2 + 2]);
      for (let j = 0; j < 4; j++) { N.push(face.x, face.y, face.z); C.push(...inside); }
      I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
    for (let i = 0; i < P.length; i += 3) { P[i] -= mid.x; P[i + 1] -= mid.y; P[i + 2] -= mid.z; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
    geo.setAttribute("_paint", new THREE.Float32BufferAttribute(C, 4));
    geo.setIndex(I);
    geo.computeBoundingSphere();
    out.push({ geo, at: mid });
  }
  return out;
}

/**
 * fig: a figure from minis, standing in the scene. parent: where the shards go (at the world's origin).
 * floor: height of the board. big: elites and bosses. from: the side the blow came from.
 * Resolves when the figure is gone, with { dust }: that one resolves when all of it lies there as dust.
 * The rest finishes by itself and is thrown away.
 */
export async function shatter(fig, parent, { stone = true, floor, big = false, speed = 1, from = V(0, 0.4, 1) } = {}) {
  if (W.G.auto) { fig.visible = false; return { dust: Promise.resolve() }; }
  const meshes = [], mats = new Map();
  fig.updateWorldMatrix(true, true);
  fig.traverse((o) => { if (o.isMesh && o.visible && o.material.userData.u) { meshes.push(o); mats.set(o.material, o.material.userData.u); } });
  const box = new THREE.Box3().setFromObject(fig), size = box.getSize(V(0, 0, 0)), tall = Math.max(0.03, size.y), mid = box.getCenter(V(0, 0, 0)), where = mid.toArray();
  for (const u of mats.values()) { u.uFoot.value = box.min.y; u.uTall.value = tall; u.uEmber.value.set(0); }
  const cracks = (a, b, dur) => tween(dur * speed, (k) => { for (const u of mats.values()) u.uDust.value = a + (b - a) * k; });
  const look = [...mats.keys()][0], u0 = look.userData.u;
  // one for each shard (the program is the same): each goes in its own time
  const skin = () => { const mat = material({ wood: u0.uWood.value, rough: look.roughness }); for (const k of ["uA", "uB", "uTint"]) mat.userData.u[k].value.copy(u0[k].value); mat.userData.u.uGrain.value = 9; return mat; };
  const list = shards(meshes, big ? 44 : 20, tall * 0.035, INSIDE[stone ? "stone" : "paint"], fig.userData.base).map(({ geo, at }) => {
    const m = new THREE.Mesh(geo, skin());
    m.position.copy(at); m.castShadow = m.receiveShadow = true; m.visible = false;
    parent.add(m);
    return { m, at, r: Math.max(0.002, Math.min(geo.boundingSphere.radius * 0.35, tall * 0.05)), go: false, v: V(0, 0, 0), w: V(0, 0, 0), down: 0, lie: 0, hold: rnd(0.35, 0.95) * (big ? 1.4 : 1), eaten: -1, takes: rnd(0.9, 1.4) * (big ? 1.2 : 1) };
  });

  // chips and a breath of dust
  const ash = new THREE.Color(stone ? 0xb5aa98 : 0x978a7d), n = big ? 130 : 46, pos = new Float32Array(n * 3).fill(-10), col = new Float32Array(n * 3), chips = [], c = new THREE.Color();
  const shade = stone ? [0xb9ad99, 0x8d8272, 0xd2c8b4] : [0x5d5048, 0x3a302b, 0x7c6d60];
  for (let i = 0; i < n; i++) c.set(shade[i % 3]).toArray(col, i * 3);
  const cg = new THREE.BufferGeometry();
  cg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); cg.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(cg, chipMat()); pts.frustumCulled = false; pts.material.opacity = 1; parent.add(pts);
  const puffs = Array.from({ length: big ? 9 : 4 }, () => V(mid.x + rnd(-0.3, 0.3) * size.x, box.min.y + rnd(0.05, 0.7) * tall, mid.z + rnd(-0.3, 0.3) * size.z)), drift = puffs.map(() => V(rnd(-0.05, 0.05), rnd(0.01, 0.05), rnd(-0.05, 0.05)));
  const pg = new THREE.BufferGeometry().setFromPoints(puffs), puff = new THREE.Points(pg, puffMat()); puff.frustumCulled = false; puff.material.opacity = 0; puff.material.size = tall * 1.1; puff.material.color.set(stone ? 0x8f8475 : 0x5c5048); parent.add(puff);

  // what the shards turn into: every grain waits in its shard until that part of it goes
  const EACH = big ? 150 : 190, gn = list.length * EACH, gp = new Float32Array(gn * 3).fill(-10), gc = new Float32Array(gn * 4), grains = [];
  const gg = new THREE.BufferGeometry();
  gg.setAttribute("position", new THREE.BufferAttribute(gp, 3)); gg.setAttribute("color", new THREE.BufferAttribute(gc, 4));
  const sand = new THREE.Points(gg, grainMat()); sand.frustumCulled = false; parent.add(sand);
  const draught = V(Math.random() < 0.5 ? -1 : 1, 0, rnd(-0.5, 0.1)).normalize();
  let heaped, over = false, clock = 0, hazed = false;
  const dust = new Promise((ok) => { heaped = ok; });
  const crumble = (s, i) => {
    const p = s.m.geometry.attributes.position, paint = s.m.geometry.attributes._paint, w = V(0, 0, 0), b = new THREE.Box3();
    s.m.updateMatrixWorld(true);
    for (let k = 0; k < p.count; k++) b.expandByPoint(w.fromBufferAttribute(p, k).applyMatrix4(s.m.matrixWorld));
    const h = Math.max(0.002, b.max.y - b.min.y), wide = Math.max(0.004, Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) * 0.5), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, u = s.m.material.userData.u;
    u.uFoot.value = b.min.y; u.uTall.value = h;
    s.eaten = 0; s.m.castShadow = false;
    for (let k = 0; k < EACH; k++) {
      const v = Math.floor(Math.random() * p.count), at = V(0, 0, 0).fromBufferAttribute(p, v).applyMatrix4(s.m.matrixWorld), n = i * EACH + k;
      // dry and grey, with a little left of the colour it had
      c.setRGB(paint.getX(v), paint.getY(v), paint.getZ(v), THREE.SRGBColorSpace).lerp(ash, 0.7).multiplyScalar(rnd(0.7, 1.7));
      c.r *= 1.12; c.b *= 0.72; // lamplight
      c.toArray(gc, n * 4);
      const off_ = Math.hypot(at.x - cx, at.z - cz) / wide;
      grains.push({ n, s, p: at, v: V(rnd(-0.03, 0.03), rnd(-0.02, 0.03), rnd(-0.03, 0.03)), born: Math.min(0.97, 0.35 + (1.2 - (at.y - b.min.y) / h) / 2.1 + rnd(-0.05, 0.05)), bed: floor + 0.0022 + Math.max(0, 1 - off_) * h * 0.35 * Math.random(), wait: rnd(0.45, 1.5), t: 0, life: rnd(1, 2.1), sway: rnd(0, 6) });
    }
    if (!hazed) { hazed = true; for (const o of puffs) { o.x = mid.x + rnd(-0.6, 0.6) * size.x; o.y = floor + rnd(0.1, 0.35) * tall; o.z = mid.z + rnd(-0.6, 0.6) * size.z; } for (const o of drift) o.addScaledVector(draught, 0.03); breathe(0.16, 0.9, 2.4); }
    if (i % (big ? 7 : 5) === 0) A.sift(where, { gain: big ? 0.13 : 0.09, dur: big ? 1.7 : 1.3 });
  };

  const wind = from.clone().normalize().negate(), hit = mid.clone().addScaledVector(from.clone().normalize(), size.z * 0.4), q = new THREE.Quaternion(), ax = V(0, 0, 0);
  let rang = 0;
  const away = (s, k) => {
    s.go = true; s.m.visible = true;
    const d = s.at.clone().sub(hit); d.y *= 0.6; const l = Math.max(0.01, d.length());
    s.v.copy(d).multiplyScalar(1 / l).multiplyScalar(rnd(0.14, 0.42) * k * (0.5 + tall * 2)).addScaledVector(wind, rnd(0.02, 0.2) * k);
    s.v.y = Math.abs(s.v.y) * 0.6 + rnd(0.02, 0.28) * k * (0.4 + tall * 1.6);
    s.w.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(6 * k);
  };
  const spray = (k0, k1, at, k) => { for (let i = Math.floor(n * k0); i < n * k1; i++) chips[i] = { p: at.clone().add(V(rnd(-0.4, 0.4) * size.x, rnd(-0.4, 0.4) * tall * k, rnd(-0.4, 0.4) * size.z)), v: V(rnd(-0.3, 0.3), rnd(0.03, 0.45), rnd(-0.3, 0.3)).multiplyScalar(0.4 + tall * 2) }; };
  let air = 0;
  const off = W.onFrame((dt0) => {
    const dt = Math.min(dt0, 0.033) * (W.G.fast ? 1.5 : 1);
    for (const s of list) {
      if (!s.go || s.down > 3) continue;
      s.v.y -= G0 * dt;
      s.m.position.addScaledVector(s.v, dt);
      const a = s.w.length();
      if (a > 0.01) s.m.quaternion.premultiply(q.setFromAxisAngle(ax.copy(s.w).multiplyScalar(1 / a), a * dt));
      if (s.m.position.y < floor + s.r && s.v.y < 0) {
        s.m.position.y = floor + s.r;
        const f = -s.v.y;
        if (f > 0.35 && rang++ < (big ? 9 : 4)) A.play(["crack1", "crack3", "crack4", "woodhit3"][rang % 4], { gain: Math.min(0.16, 0.09 * f), rate: rnd(1.1, 1.7), pos: where });
        s.v.y = f > 0.22 ? f * rnd(0.22, 0.42) : 0; s.v.x *= 0.62; s.v.z *= 0.62; s.w.multiplyScalar(0.5);
        if (!s.v.y) { s.down++; s.w.multiplyScalar(0.3); }
      }
    }
    clock += dt;
    let left = 0, lying = 0;
    for (const [i, s] of list.entries()) {
      if (s.eaten >= 1) continue;
      left++;
      if (!s.go) continue;
      if (s.eaten < 0) { if (s.down > 0 && (s.lie += dt) > s.hold && s.down > 3) crumble(s, i); continue; }
      s.eaten = Math.min(1, s.eaten + dt / s.takes);
      s.m.material.userData.u.uDust.value = 0.12 + 0.88 * s.eaten;
      if (s.eaten >= 1) s.m.visible = false;
    }
    for (const o of grains) {
      if (o.t >= o.life) continue;
      lying++;
      const j = o.n * 3, a = o.n * 4 + 3;
      if (0.12 + 0.88 * o.s.eaten < o.born && o.s.eaten < 1) continue;
      if (o.t || (o.p.y <= o.bed && !left && (o.wait -= dt) < 0)) {
        // the draught has it
        o.t += dt;
        const k = o.t / o.life, f = Math.min(1, k * 2.2);
        o.v.set(draught.x * 0.16 * f + 0.03 * Math.sin(o.sway + o.t * 5), 0.045 * f + 0.02 * Math.sin(o.sway * 2 + o.t * 4), draught.z * 0.16 * f + 0.03 * Math.cos(o.sway + o.t * 4));
        o.p.addScaledVector(o.v, dt);
        gc[a] = k >= 1 ? 0 : (1 - k) ** 1.3;
      } else if (o.p.y > o.bed) {
        o.v.y -= G0 * 0.28 * dt; o.p.addScaledVector(o.v, dt);
        if (o.p.y < o.bed) o.p.y = o.bed;
        gc[a] = 1;
      } else { o.p.y = o.bed; gc[a] = 1; }
      o.p.toArray(gp, j);
    }
    if (grains.length) gg.attributes.position.needsUpdate = gg.attributes.color.needsUpdate = true;
    if (!left && list.every((s) => s.go)) { heaped(); pts.material.opacity = Math.max(0, pts.material.opacity - dt * 1.2); }
    if ((!left && !lying) || clock > 14) return clean();
    for (let i = 0; i < n; i++) { const o = chips[i]; if (!o) continue; if (o.p.y > floor + 0.002) { o.v.y -= G0 * dt; o.p.addScaledVector(o.v, dt); if (o.p.y < floor + 0.002) o.p.y = floor + 0.002; } o.p.toArray(pos, i * 3); }
    cg.attributes.position.needsUpdate = true;
    if (air > 0) { puffs.forEach((p, i) => { p.addScaledVector(drift[i], dt); p.toArray(pg.attributes.position.array, i * 3); }); pg.attributes.position.needsUpdate = true; }
    if (!parent.parent && !parent.isScene) clean();
  });
  function clean() {
    if (over) return;
    over = true;
    off(); heaped();
    for (const s of list) { s.m.removeFromParent(); s.m.geometry.dispose(); s.m.material.dispose(); }
    for (const o of [pts, puff, sand]) { o.removeFromParent(); o.geometry.dispose(); }
    spare.chip.push(pts.material); spare.puff.push(puff.material); spare.grain.push(sand.material);
  }
  let breath = 0;
  const breathe = (much = 0.2, up = 0.12, out = 1.3) => { const me = ++breath, o0 = puff.material.opacity, set = (o) => { if (me === breath && !over) puff.material.opacity = o; }; air = 1; tween(up, (k) => set(o0 + (much - o0) * k)).then(() => tween(out, (k) => set(much * (1 - k)))); };

  A.play("crack2", { gain: 0.3, rate: big ? 0.6 : 0.9, pos: where });
  if (big) {
    // it holds, and does not hold
    await cracks(0, 0.16, 0.5);
    await wait(0.3 * speed);
    A.play("crack1", { gain: 0.4, rate: 0.5, pos: where });
    await cracks(0.16, 0.3, 0.4);
    await wait(0.2 * speed);
  } else await cracks(0, 0.3, 0.2);
  const all = () => { for (const m of meshes) { m.castShadow = false; m.visible = false; } };
  if (big) {
    // the whole now stands there as its own shards, and the outermost let go first
    all();
    for (const s of list) s.m.visible = true;
    const edge = [...list].sort((a, b) => Math.hypot(b.at.x - mid.x, b.at.z - mid.z) + b.at.y * 0.5 - Math.hypot(a.at.x - mid.x, a.at.z - mid.z) - a.at.y * 0.5).slice(0, 6);
    for (const [i, s] of edge.entries()) { away(s, 0.35); if (i % 4 === 0) { A.play("break2", { gain: 0.22, rate: 0.8, pos: where }); spray(i * 0.02, i * 0.02 + 0.06, s.at, 0.2); await wait(0.24 * speed); } }
    await wait(0.4 * speed);
  } else all();
  A.play("break1", { gain: big ? 0.45 : 0.26, rate: big ? 0.55 : 0.85, pos: where });
  A.play("wooden_03", { gain: big ? 0.3 : 0.18, rate: big ? 0.45 : 0.65, low: 1800, delay: 0.12, pos: where });
  if (big) A.play("gong", { gain: 0.22, rate: 0.45, dur: 4, pos: where });
  for (const s of list) if (!s.go) away(s, big ? 1.15 : 1);
  spray(big ? 0.3 : 0, 1, mid, 1);
  breathe();
  fig.visible = false;
  await wait((big ? 0.9 : 0.35) * speed);
  for (const m of mats.keys()) m.dispose();
  return { dust };
}
/** One of each that nobody sees, so that the shaders are ready before the first enemy falls. */
export function ready(parent) {
  const geo = new THREE.BufferGeometry(), g = new THREE.Group();
  geo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0], 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute([1, 1, 1], 3));
  const four = geo.clone();
  four.setAttribute("color", new THREE.Float32BufferAttribute([1, 1, 1, 1], 4));
  g.add(new THREE.Points(geo, chipMat()), new THREE.Points(geo, puffMat()), new THREE.Points(four, grainMat()));
  g.visible = false;
  parent.add(g);
}
