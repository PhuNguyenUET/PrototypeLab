// Theirs do not split and do not bleed: cracks run up from the foot, the colour goes, and they come apart from the
// top down into grains that fall towards the dark side and leave a small heap for a moment.
import * as W from "./world.js";

const { THREE, tween, wait } = W;
const LOOK = {
  // wood and paint leave ash with a last glow in it, stone leaves sand
  ash: { grain: [0x4a4440, 0x2a2523, 0x6b625a], ember: 0xff7a22, heap: 0x2e2925 },
  sand: { grain: [0x9a8f7c, 0x6e665a, 0xbdb199], ember: null, heap: 0x776d5c },
};
// kept and used again: a shader goes with its last material, and making it again stops the game for a moment
const spare = { grain: [], heap: [] };
const grainMat = () => spare.grain.pop() ?? new THREE.PointsMaterial({ size: 0.0058, map: dotTex(), alphaTest: 0.4, vertexColors: true, transparent: true });
const heapMat = () => spare.heap.pop() ?? new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, transparent: true });
let dot = null;
const dotTex = () => (dot ??= W.canvasTex(32, 32, (x) => { x.fillStyle = "#fff"; x.beginPath(); x.moveTo(6, 10); x.lineTo(20, 4); x.lineTo(28, 18); x.lineTo(16, 29); x.lineTo(4, 22); x.fill(); }));

/**
 * fig: a figure from minis, standing in the scene. parent: where grains and heap go (at the world's origin).
 * floor: height of the table. big: elites and bosses take longer, crown first, a pause, then all of it.
 * Resolves when the figure is gone; the grains finish by themselves and are thrown away.
 */
export async function crumble(fig, parent, { stone = true, floor, big = false, speed = 1 } = {}) {
  if (W.G.auto) { fig.visible = false; return; }
  const look = stone ? LOOK.sand : LOOK.ash, meshes = [], mats = new Set();
  fig.updateWorldMatrix(true, true);
  fig.traverse((o) => { if (o.isMesh && o !== fig.userData.base && o.material.userData.u) { meshes.push(o); mats.add(o.material); } });
  const box = new THREE.Box3().setFromObject(fig), tall = Math.max(0.01, box.max.y - box.min.y), mid = box.getCenter(new THREE.Vector3());
  for (const m of mats) { const u = m.userData.u; u.uFoot.value = box.min.y; u.uTall.value = tall; u.uEmber.value.set(look.ember ?? 0x000000); }

  // grains: points of the figure's own surface, each let go when the front reaches its height
  const count = big ? 2400 : 800, pos = new Float32Array(count * 3), col = new Float32Array(count * 3), list = [], c = new THREE.Color(), v = new THREE.Vector3();
  const total = meshes.reduce((a, m) => a + m.geometry.attributes.position.count, 0);
  for (let i = 0; i < count; i++) {
    let n = Math.floor(Math.random() * total), m = meshes[0];
    for (const x of meshes) { m = x; if (n < x.geometry.attributes.position.count) break; n -= x.geometry.attributes.position.count; }
    v.fromBufferAttribute(m.geometry.attributes.position, n).applyMatrix4(m.matrixWorld);
    const h = (v.y - box.min.y) / tall;
    c.set(look.grain[i % 3]).toArray(col, i * 3);
    v.toArray(pos, i * 3);
    list.push({ from: v.clone(), at: at(h) + Math.random() * 0.05, vx: -0.02 - Math.random() * 0.07, vz: (Math.random() - 0.5) * 0.05 + (v.z - mid.z) * 0.3, rest: floor + 0.0015 + Math.random() * 0.006, ember: look.ember && Math.random() < 0.12 });
  }
  /** The value of uDust at which the front reaches height h. */
  function at(h) { return 0.35 + (1.2 - h) / 2.1; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, grainMat());
  pts.frustumCulled = false;
  // hidden grains wait under the table
  const seen = pos.slice();
  for (let i = 0; i < count; i++) seen[i * 3 + 1] = -10;
  geo.attributes.position.array.set(seen);
  parent.add(pts);
  const glow = new THREE.Color(look.ember ?? 0);

  const heap = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 18, 3), heapMat());
  heap.material.color.set(look.heap);
  pts.material.opacity = heap.material.opacity = 1;
  const hp = heap.geometry.attributes.position;
  for (let i = 0; i < hp.count; i++) if (hp.getY(i) < 0.49) hp.setXYZ(i, hp.getX(i) * (0.75 + 0.5 * Math.abs(Math.sin(i * 7.3))), hp.getY(i), hp.getZ(i) * (0.75 + 0.5 * Math.abs(Math.sin(i * 3.1))));
  heap.geometry.computeVertexNormals();
  heap.position.set(mid.x - 0.012, floor, mid.z);
  heap.scale.setScalar(1e-4);
  heap.receiveShadow = true;
  parent.add(heap);
  const wide = Math.min(0.07, (box.max.x - box.min.x) * 0.55);

  let now = 0;
  const show = (d) => {
    now = d;
    for (const m of mats) m.userData.u.uDust.value = d;
  };
  const grains = (t) => {
    for (let i = 0; i < count; i++) {
      const g = list[i];
      if (now < g.at) continue;
      g.t ??= t;
      const s = t - g.t, y = g.from.y - 0.55 * s * s, down = y <= g.rest, sl = down ? Math.sqrt(Math.max(0, g.from.y - g.rest) / 0.55) : s;
      pos[i * 3] = g.from.x + g.vx * sl;
      pos[i * 3 + 1] = down ? g.rest : y;
      pos[i * 3 + 2] = g.from.z + g.vz * sl;
      seen.set(pos.subarray(i * 3, i * 3 + 3), i * 3);
      if (g.ember) c.set(look.grain[0]).lerp(glow, Math.max(0, 1 - s * 1.1)).toArray(col, i * 3);
    }
    geo.attributes.position.array.set(seen);
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    const k = Math.min(1, Math.max(0, (now - 0.4) / 0.7));
    heap.scale.set(1e-4 + wide * k, 1e-4 + wide * 0.45 * k, 1e-4 + wide * k);
    heap.position.y = floor + wide * 0.22 * k;
  };
  const t0 = W.G.time;
  const off = W.onFrame(() => { grains(W.G.time - t0); if (!parent.parent && !parent.isScene) off(); });
  const run = (from, to, dur) => tween(dur * speed, (k) => show(from + (to - from) * k), (k) => k);
  // the shadow would stay whole while the figure goes
  if (big) {
    await run(0, 0.35, 0.6);
    await run(0.35, at(0.72), 0.5);
    await wait(0.55);
    for (const m of meshes) m.castShadow = false;
    await run(at(0.72), 1.15, 1.3);
  } else {
    await run(0, 0.35, 0.22);
    for (const m of meshes) m.castShadow = false;
    await run(0.35, 1.15, 0.6);
  }
  fig.visible = false;
  for (const m of mats) m.dispose();
  // the heap lies a moment and is gone before the next turn
  wait(big ? 2.2 : 1.5).then(() => tween(0.7, (k) => { pts.material.opacity = heap.material.opacity = 1 - k; })).then(() => {
    off();
    for (const o of [pts, heap]) { o.removeFromParent(); o.geometry.dispose(); }
    spare.grain.push(pts.material);
    spare.heap.push(heap.material);
  });
}
/** One grain and one heap nobody sees, so that their shaders are ready before the first enemy falls. */
export function ready(parent) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0], 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute([1, 1, 1], 3));
  const g = new THREE.Group(), heap = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 3), heapMat());
  heap.receiveShadow = true;
  g.add(new THREE.Points(geo, grainMat()), heap);
  g.visible = false;
  parent.add(g);
}
