// One liquid for the whole game. Not a stain that is scaled up: every pool has a field that says when each spot of it is
// reached, and it runs out along that field, with a raised round edge that moves with it. Nearly black where it is deep, red
// and see-through where it is thin, and a wet highlight that dulls as it dries.
import * as W from "./world.js";

const { THREE, mesh, tween } = W;
let quad = null;
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
/** Soft noise from 0 to 1, always the same for one seed. */
export function noise(seed) {
  const r = seeded(seed), g = Float32Array.from({ length: 4096 }, r), at = (x, y) => g[(((y & 63) << 6) | (x & 63))], s = (t) => t * t * (3 - 2 * t);
  const one = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = s(x - i), v = s(y - j); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  return (x, y) => (one(x, y) * 4 + one(x * 2.1 + 9, y * 2.1) * 2 + one(x * 4.3, y * 4.3 + 5)) / 7;
}
/** A field: at(x, y) for x and y from -1 to 1 is the level at which that spot is reached. */
export function field(at, size = 256) {
  const px = new Uint16Array(size * size), half = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) px[j * size + i] = half(Math.max(-2, Math.min(9, at((i / (size - 1)) * 2 - 1, (j / (size - 1)) * 2 - 1))));
  const t = new THREE.DataTexture(px, size, size, THREE.RedFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
/** Where two of them meet they run together. */
export const join = (a, b, k = 0.08) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - (h * h * k) / 4; };
let kinds = null;
/** Seeded pools with their lobes and thrown drops. Made once. */
const pools = () => (kinds ??= [11, 29, 47, 83].map((seed) => {
  const r = seeded(seed), n = noise(seed + 1), drops = [], lobes = [];
  for (let i = 0; i < 5; i++) { const a = r() * 6.28, d = 0.1 + r() * 0.14; lobes.push([Math.cos(a) * d, Math.sin(a) * d, r() * 0.05]); }
  // a few that jumped: mostly specks, thrown one way more than the others, never a ring of them
  const way = r() * 6.28;
  for (let i = 0; i < 13; i++) { const a = way + (r() + r() - 1) * 2.6, d = 0.42 + r() ** 1.4 * 0.5, s = 0.002 + r() ** 3 * 0.02; drops.push([Math.cos(a) * d, Math.sin(a) * d, s, a, 1 + r() * 0.5]); }
  return field((x, y) => {
    const wx = x + 0.1 * (n(x * 3 + 5, y * 3) - 0.5), wy = y + 0.1 * (n(x * 3, y * 3 + 9) - 0.5);
    let f = Math.hypot(wx, wy);
    for (const [a, b, late] of lobes) f = join(f, Math.hypot(wx - a, wy - b) * 1.15 + late, 0.16);
    f += 0.3 * (n(x * 2.2 + 20, y * 2.2) - 0.5) + 0.07 * (n(x * 7 + 3, y * 7 + 31) - 0.5);
    // the drops lie there from the start and hardly grow
    for (const [a, b, s, t, long] of drops) { const dx = x - a, dy = y - b, u = (dx * Math.cos(t) + dy * Math.sin(t)) / long, v = dy * Math.cos(t) - dx * Math.sin(t); f = join(f, (Math.hypot(u, v) - s) * 26, 0.05); }
    return f;
  });
}));
// A shader is thrown away with the last material that uses it, and making it again stops the game for a moment. So
// pools give their material back here instead.
const spare = [];
const liquid = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.08, specularIntensity: 0.7, ...o });
function running() {
  const m = liquid({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), u = (m.userData.u = { field: { value: null }, lvl: { value: 0 }, rim: { value: 0.05 }, high: { value: 0.0012 }, sink: { value: 0.16 }, span: { value: new THREE.Vector2(1, 1) } });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = uv;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec2 vAt; uniform sampler2D field; uniform float lvl, rim, high, sink; uniform vec2 span; uniform mat3 normalMatrix;
      // a round edge, a lip just inside it, and a flat middle
      float swell(vec2 p){ float d = lvl - texture2D(field, p).r, k = clamp(d / rim, 0.0, 1.0), l = (d - rim) / (rim * 0.5); return sqrt(k * (2.0 - k)) + 0.2 * exp(-l * l); }`)
      .replace("#include <map_fragment>", `float reached = texture2D(field, vAt).r, inside = lvl - reached, soft = fwidth(reached) + 1e-5, there = smoothstep(-soft, soft, inside);
      if (there < 0.01) discard;
      float depth = pow(clamp(inside / sink, 0.0, 1.0), 0.6);
      diffuseColor.rgb *= mix(vec3(0.21, 0.0032, 0.0018), vec3(0.016, 0.0004, 0.0004), depth);
      diffuseColor.a *= there * mix(0.78, 0.985, depth);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      { vec2 e = 1.2 / vec2(textureSize(field, 0)); vec2 g = vec2(swell(vAt - vec2(e.x, 0.0)) - swell(vAt + vec2(e.x, 0.0)), swell(vAt - vec2(0.0, e.y)) - swell(vAt + vec2(0.0, e.y))) * high / (2.0 * e * span);
        normal = normalize(normalMatrix * vec3(clamp(g, -2.2, 2.2), 1.0)); }`)
      .replace("#include <clearcoat_normal_fragment_maps>", "#include <clearcoat_normal_fragment_maps>\nclearcoatNormal = normal;");
  };
  m.customProgramCacheKey = () => "blood";
  return m;
}
/** Something that blood runs over: a plane w by d with a field on it. o.userData.u.lvl.value is how far it has come. */
export function sheet(parent, map, w, d, { rim = 0.05, high = 0.0012, sink = 0.16, lvl = 0 } = {}) {
  quad ??= new THREE.PlaneGeometry(1, 1);
  const mat = spare.pop() ?? running(), u = mat.userData.u, m = new THREE.Mesh(quad, mat);
  u.field.value = map; u.lvl.value = lvl; u.rim.value = rim; u.high.value = high; u.sink.value = sink; u.span.value.set(w, d);
  mat.roughness = 0.07; mat.clearcoat = 1; mat.color.setScalar(1);
  m.scale.set(w, d, 1);
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  m.userData.blood = true;
  m.userData.u = u;
  parent.add(m);
  return m;
}
/** A pool lying on something flat at (x, y, z), about r across. It spreads slowly, then dries. old: already dried. */
export function pool(parent, x, y, z, r, { dur = 0.8, old = false } = {}) {
  const m = sheet(parent, pools()[Math.floor(Math.random() * 4)], r * 5, r * 5), mat = m.material, lvl = mat.userData.u.lvl;
  m.rotation.z = Math.random() * 6.3;
  m.position.set(x, y + Math.random() * 0.0006, z);
  const dry = (k) => { mat.roughness = 0.07 + 0.4 * k; mat.clearcoat = 1 - 0.8 * k; mat.color.setScalar(1 - 0.45 * k); };
  dry(old ? 1 : 0);
  // it runs out fast and then creeps
  tween(dur * 2.2, (k) => m.userData.blood && (lvl.value = 0.4 * (0.12 + 0.88 * k)), (k) => 1 - (1 - k) ** 4).then(() => !old && m.userData.blood && tween(24, (k) => m.userData.blood && dry(k), (k) => k));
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
