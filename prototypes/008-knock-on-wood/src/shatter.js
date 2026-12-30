// How theirs go: cracks run up from the foot, and then the figure bursts into thick shards of its own surface that
// fly, turn, ring on the board, lie there for a moment, and are gone. The great ones lose pieces first.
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
const spare = { chip: [], puff: [] };
let dot = null, soft = null;
const dotTex = () => (dot ??= W.canvasTex(32, 32, (x) => { x.fillStyle = "#fff"; x.beginPath(); x.moveTo(6, 10); x.lineTo(20, 4); x.lineTo(28, 18); x.lineTo(16, 29); x.lineTo(4, 22); x.fill(); }));
const softTex = () => (soft ??= W.canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(0.5, "rgba(255,255,255,.2)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }));
const chipMat = () => spare.chip.pop() ?? new THREE.PointsMaterial({ size: 0.006, map: dotTex(), alphaTest: 0.4, vertexColors: true, transparent: true });
const puffMat = () => spare.puff.pop() ?? new THREE.PointsMaterial({ size: 0.12, map: softTex(), transparent: true, depthWrite: false, opacity: 0, color: 0x8f8475 });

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
 * Resolves when the figure is gone; the shards finish by themselves and are thrown away.
 */
export async function shatter(fig, parent, { stone = true, floor, big = false, speed = 1, from = V(0, 0.4, 1) } = {}) {
  if (W.G.auto) { fig.visible = false; return; }
  const meshes = [], mats = new Map();
  fig.updateWorldMatrix(true, true);
  fig.traverse((o) => { if (o.isMesh && o.visible && o.material.userData.u) { meshes.push(o); mats.set(o.material, o.material.userData.u); } });
  const box = new THREE.Box3().setFromObject(fig), size = box.getSize(V(0, 0, 0)), tall = Math.max(0.03, size.y), mid = box.getCenter(V(0, 0, 0)), where = mid.toArray();
  for (const u of mats.values()) { u.uFoot.value = box.min.y; u.uTall.value = tall; u.uEmber.value.set(0); }
  const cracks = (a, b, dur) => tween(dur * speed, (k) => { for (const u of mats.values()) u.uDust.value = a + (b - a) * k; });
  const look = [...mats.keys()][0], u0 = look.userData.u, mat = material({ wood: u0.uWood.value, rough: look.roughness });
  for (const k of ["uA", "uB", "uTint"]) mat.userData.u[k].value.copy(u0[k].value);
  const list = shards(meshes, big ? 44 : 20, tall * 0.035, INSIDE[stone ? "stone" : "paint"], fig.userData.base).map(({ geo, at }) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(at); m.castShadow = m.receiveShadow = true; m.visible = false;
    parent.add(m);
    return { m, at, r: Math.max(0.002, Math.min(geo.boundingSphere.radius * 0.35, tall * 0.05)), go: false, v: V(0, 0, 0), w: V(0, 0, 0), down: 0 };
  });

  // chips and a breath of dust
  const n = big ? 130 : 46, pos = new Float32Array(n * 3).fill(-10), col = new Float32Array(n * 3), chips = [], c = new THREE.Color();
  const shade = stone ? [0xb9ad99, 0x8d8272, 0xd2c8b4] : [0x5d5048, 0x3a302b, 0x7c6d60];
  for (let i = 0; i < n; i++) c.set(shade[i % 3]).toArray(col, i * 3);
  const cg = new THREE.BufferGeometry();
  cg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); cg.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(cg, chipMat()); pts.frustumCulled = false; pts.material.opacity = 1; parent.add(pts);
  const puffs = Array.from({ length: big ? 9 : 4 }, () => V(mid.x + rnd(-0.3, 0.3) * size.x, box.min.y + rnd(0.05, 0.7) * tall, mid.z + rnd(-0.3, 0.3) * size.z)), drift = puffs.map(() => V(rnd(-0.05, 0.05), rnd(0.01, 0.05), rnd(-0.05, 0.05)));
  const pg = new THREE.BufferGeometry().setFromPoints(puffs), puff = new THREE.Points(pg, puffMat()); puff.frustumCulled = false; puff.material.opacity = 0; puff.material.size = tall * 1.1; puff.material.color.set(stone ? 0x8f8475 : 0x5c5048); parent.add(puff);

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
    for (let i = 0; i < n; i++) { const o = chips[i]; if (!o) continue; if (o.p.y > floor + 0.002) { o.v.y -= G0 * dt; o.p.addScaledVector(o.v, dt); if (o.p.y < floor + 0.002) o.p.y = floor + 0.002; } o.p.toArray(pos, i * 3); }
    cg.attributes.position.needsUpdate = true;
    if (air > 0) { puffs.forEach((p, i) => { p.addScaledVector(drift[i], dt); p.toArray(pg.attributes.position.array, i * 3); }); pg.attributes.position.needsUpdate = true; }
    if (!parent.parent && !parent.isScene) off();
  });
  const breathe = () => { air = 1; tween(0.12, (k) => { puff.material.opacity = 0.2 * k; }).then(() => tween(1.3, (k) => { puff.material.opacity = 0.2 * (1 - k); })); };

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
    mat.userData.u.uFoot.value = 0; mat.userData.u.uTall.value = 1;
    const edge = [...list].sort((a, b) => Math.hypot(b.at.x - mid.x, b.at.z - mid.z) + b.at.y * 0.5 - Math.hypot(a.at.x - mid.x, a.at.z - mid.z) - a.at.y * 0.5).slice(0, 6);
    for (const [i, s] of edge.entries()) { away(s, 0.35); if (i % 4 === 0) { A.play("break2", { gain: 0.22, rate: 0.8, pos: where }); spray(i * 0.02, i * 0.02 + 0.06, s.at, 0.2); await wait(0.24 * speed); } }
    await wait(0.4 * speed);
  } else all();
  A.play("break1", { gain: big ? 0.45 : 0.26, rate: big ? 0.55 : 0.85, pos: where });
  A.play("dishes", { gain: big ? 0.22 : 0.1, rate: big ? 0.5 : 0.8, dur: big ? 1.6 : 0.8, low: 2600, pos: where });
  if (big) A.play("gong", { gain: 0.22, rate: 0.45, dur: 4, pos: where });
  for (const s of list) if (!s.go) away(s, big ? 1.15 : 1);
  spray(big ? 0.3 : 0, 1, mid, 1);
  breathe();
  fig.visible = false;
  // they lie there a moment, and are gone before the next turn
  wait(big ? 3 : 1.7).then(async () => {
    for (const s of list) s.m.castShadow = false;
    const a = list.map((s) => s.m.position.y);
    await tween(0.6, (k) => { pts.material.opacity = 1 - k; list.forEach((s, i) => { s.m.scale.setScalar(Math.max(0.001, 1 - k)); s.m.position.y = a[i] - s.r * k; }); });
    off();
    for (const s of list) { s.m.removeFromParent(); s.m.geometry.dispose(); }
    for (const o of [pts, puff]) { o.removeFromParent(); o.geometry.dispose(); }
    spare.chip.push(pts.material); spare.puff.push(puff.material); mat.dispose();
  });
  await wait((big ? 0.9 : 0.35) * speed);
  for (const m of mats.keys()) m.dispose();
}
/** One of each that nobody sees, so that the shaders are ready before the first enemy falls. */
export function ready(parent) {
  const geo = new THREE.BufferGeometry(), g = new THREE.Group();
  geo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0], 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute([1, 1, 1], 3));
  g.add(new THREE.Points(geo, chipMat()), new THREE.Points(geo, puffMat()));
  g.visible = false;
  parent.add(g);
}
