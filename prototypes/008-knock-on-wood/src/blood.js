// One liquid for the whole game. Not a flat stain: a height field with a raised round edge, nearly black where it is
// deep, red and see-through where it is thin, and a wet highlight that dulls as it dries.
import * as W from "./world.js";

const { THREE, mesh, tween } = W;
const SIZE = 256;
let kinds = null, quad = null;

/** Seeded pools with their runs and thrown drops: [{map, normalMap}]. Made once. */
function textures() {
  return (kinds ??= [11, 29, 47, 83].map(make));
}
function make(seed) {
  let q = seed;
  const r = () => ((q = (q * 16807) % 2147483647) / 2147483647);
  // blobs: [x, y, radius along, radius across, angle]. The pool, a few runs along the grain, then drops apart from it
  const blobs = [[0, 0, 0.36, 0.34, 0]];
  for (let i = 0; i < 6; i++) { const a = r() * 6.28, d = 0.2 + r() * 0.12; blobs.push([Math.cos(a) * d, Math.sin(a) * d, 0.1 + r() * 0.14, 0.09 + r() * 0.12, a]); }
  for (let i = 0; i < 3; i++) { const s = r() < 0.5 ? -1 : 1, len = 0.14 + r() * 0.2, y = (r() - 0.5) * 0.36; blobs.push([s * (0.3 + len * 0.6), y, len, 0.018 + r() * 0.014, 0], [s * (0.3 + len * 1.55), y, 0.034, 0.028, 0]); }
  for (let i = 0; i < 24; i++) { const a = r() * 6.28, d = 0.5 + r() * 0.42, s = 0.008 + r() * 0.035 * (1.2 - d); blobs.push([Math.cos(a) * d, Math.sin(a) * d, s * (1.5 + r() * 1.4), s, a]); }
  const wob = [r() * 6, r() * 6, r() * 6];
  const depth = new Float32Array(SIZE * SIZE); // how far inside the edge, in halves of the square
  for (let py = 0; py < SIZE; py++) for (let px = 0; px < SIZE; px++) {
    let x = (px / SIZE) * 2 - 1, y = (py / SIZE) * 2 - 1;
    x += 0.022 * Math.sin(y * 17 + wob[0]) + 0.012 * Math.sin(y * 41 + wob[1]);
    y += 0.022 * Math.sin(x * 19 + wob[2]) + 0.012 * Math.sin(x * 37 + wob[0]);
    let best = -1, sum = 0;
    for (const [bx, by, a, b, t] of blobs) {
      const dx = x - bx, dy = y - by, c = Math.cos(t), s = Math.sin(t), u = dx * c + dy * s, v = dy * c - dx * s;
      const d = (1 - Math.hypot(u / a, v / b)) * Math.min(a, b);
      if (d > best) best = d;
      if (d > -0.03) sum += Math.max(0, d + 0.03);
    }
    // overlapping parts run together
    depth[py * SIZE + px] = best > -0.03 ? Math.max(best, Math.min(sum - 0.03, best + 0.025)) : best;
  }
  const height = new Float32Array(SIZE * SIZE);
  for (let i = 0; i < height.length; i++) {
    const d = depth[i];
    if (d <= 0) continue;
    const k = Math.min(1, d / 0.05);
    // a round meniscus, a lip just inside it, and a flat middle
    height[i] = Math.sqrt(k * (2 - k)) * 0.8 + 0.28 * Math.exp(-(((d - 0.045) / 0.022) ** 2)) + Math.min(0.12, d * 0.4);
  }
  const col = new ImageData(SIZE, SIZE), nor = new ImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x, d = depth[i], o = i * 4;
    const deep = Math.min(1, Math.max(0, d / 0.16)) ** 0.7;
    col.data[o] = 132 - 112 * deep;
    col.data[o + 1] = 9 - 8 * deep;
    col.data[o + 2] = 5 - 4 * deep;
    col.data[o + 3] = d <= -0.004 ? 0 : Math.min(1, (d + 0.004) / 0.008) * (205 + 48 * deep);
    const at = (ax, ay) => height[Math.min(SIZE - 1, Math.max(0, ay)) * SIZE + Math.min(SIZE - 1, Math.max(0, ax))];
    const nx = (at(x - 1, y) - at(x + 1, y)) * 2.6, ny = (at(x, y + 1) - at(x, y - 1)) * 2.6, l = Math.hypot(nx, ny, 1);
    nor.data[o] = 128 + (127 * nx) / l;
    nor.data[o + 1] = 128 + (127 * ny) / l;
    nor.data[o + 2] = 128 + 127 / l;
    nor.data[o + 3] = 255;
  }
  const tex = (img, srgb) => {
    const c = document.createElement("canvas");
    c.width = c.height = SIZE;
    c.getContext("2d").putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return { map: tex(col, true), normalMap: tex(nor) };
}
// A shader is thrown away with the last material that uses it, and making it again stops the game for a moment. So
// pools give their material back here instead.
const spare = [];
const liquid = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.08, specularIntensity: 0.7, ...o });

/** A pool lying on something flat at (x, y, z), about r across. It spreads slowly, then dries. old: already dried. */
export function pool(parent, x, y, z, r, { dur = 0.8, old = false } = {}) {
  const t = textures()[Math.floor(Math.random() * 4)];
  quad ??= new THREE.PlaneGeometry(1, 1);
  const mat = spare.pop() ?? liquid({ map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(1.4, 1.4), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  mat.map = t.map;
  mat.normalMap = t.normalMap;
  const m = new THREE.Mesh(quad, mat);
  m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.3);
  m.position.set(x, y + Math.random() * 0.0006, z);
  m.receiveShadow = true;
  m.userData.blood = true;
  parent.add(m);
  const dry = (k) => { mat.roughness = 0.07 + 0.4 * k; mat.clearcoat = 1 - 0.8 * k; mat.color.setScalar(1 - 0.45 * k); };
  dry(old ? 1 : 0);
  // it runs out fast and then creeps
  tween(dur * 2.2, (k) => m.scale.setScalar(r * 5 * (0.3 + 0.7 * k)), (k) => 1 - (1 - k) ** 4).then(() => !old && m.userData.blood && tween(24, (k) => m.userData.blood && dry(k), (k) => k));
  return m;
}
/** A falling drop, long as it falls. */
export function drop(parent, at) {
  const geo = (drop.geo ??= new THREE.LatheGeometry([[0, -1], [0.75, -0.7], [1, -0.1], [0.7, 0.7], [0.25, 1.6], [0, 2.6]].map(([a, b]) => new THREE.Vector2(a * 0.0032, b * 0.0032)), 10));
  const m = mesh(geo, (drop.mat ??= liquid({ color: 0x3a0302 })), at.x, at.y, at.z, false);
  parent.add(m);
  return m;
}
/** Gives back what the pools under root hold, before root is thrown away. */
export function release(root) {
  root?.traverse((o) => { if (o.userData.blood) { o.userData.blood = false; spare.push(o.material); } });
}
/** One pool and one drop nobody sees, so that the shaders are ready before the first blood. */
export function ready(parent) {
  const g = new THREE.Group();
  pool(g, 0, 0, 0, 0.01, { dur: 0, old: true });
  drop(g, g.position);
  g.visible = false;
  parent.add(g);
}
