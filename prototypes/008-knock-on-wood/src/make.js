// Tools for building small objects that are looked at closely: rounded edges, turned and swept shapes, old metal.
import * as W from "./world.js";

const { THREE } = W;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const TAU = Math.PI * 2;

// ---------- shapes ----------
/** A box with rounded edges; each face keeps the whole picture. Groups as in BoxGeometry: +x −x +y −y +z −z. */
export function rbox(w, h, d, r = 0.002, k = 4) {
  const n = 2 * k + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  const size = [w, h, d];
  r = Math.min(r, w / 2, h / 2, d / 2);
  const at = (u, s) => { const i = Math.round(u * n); return i <= k ? r * (i / k) : s - r * ((n - i) / k); };
  const v = V(0, 0, 0), c = V(0, 0, 0), half = V(w / 2 - r, h / 2 - r, d / 2 - r), lo = half.clone().negate();
  const across = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]], per = p.count / 6;
  for (let i = 0; i < p.count; i++) {
    const [a, b] = across[Math.floor(i / per)];
    uv.setXY(i, at(uv.getX(i), size[a]) / size[a], at(uv.getY(i), size[b]) / size[b]);
    v.set(at(p.getX(i) + 0.5, w) - w / 2, at(p.getY(i) + 0.5, h) - h / 2, at(p.getZ(i) + 0.5, d) - d / 2);
    c.copy(v).clamp(lo, half);
    v.sub(c).normalize();
    nor.setXYZ(i, v.x, v.y, v.z);
    v.multiplyScalar(r).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeBoundingSphere();
  return g;
}
/** Turned on a lathe. pts: [radius, height] from below; round: a smooth curve through them instead of corners. */
export function turn(pts, { round = false, seg = 48 } = {}) {
  let p = pts.map(([x, y]) => new THREE.Vector2(Math.max(0.00001, x), y));
  if (round) p = new THREE.SplineCurve(p).getPoints(pts.length * 8).map((q) => q.setX(Math.max(0.00001, q.x)));
  return new THREE.LatheGeometry(p, seg);
}
/** Something drawn along a path. radius(t, a): how far out at angle a; a number for a plain wire. */
export function sweep(points, radius, { seg = 80, sides = 20, closed = false, ends = true } = {}) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => (Array.isArray(p) ? V(...p) : p)), closed), f = path.computeFrenetFrames(seg, closed), pos = [], uv = [], idx = [];
  const R = typeof radius === "number" ? () => radius : radius, long = path.getLength();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, at = path.getPointAt(t), n = f.normals[i], b = f.binormals[i];
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU, r = R(t, a), c = Math.cos(a) * r, s = Math.sin(a) * r;
      pos.push(at.x + n.x * c + b.x * s, at.y + n.y * c + b.y * s, at.z + n.z * c + b.z * s);
      uv.push(j / sides, t * long * 20);
      if (i < seg && j < sides) { const k = i * (sides + 1) + j; idx.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1); }
    }
  }
  if (ends && !closed) for (const i of [0, seg]) {
    const at = path.getPointAt(i / seg), m = pos.length / 3, row = i * (sides + 1);
    pos.push(at.x, at.y, at.z); uv.push(0.5, 0);
    for (let j = 0; j < sides; j++) idx.push(...(i ? [m, row + j, row + j + 1] : [m, row + j + 1, row + j]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** A flat shape cut out of a sheet, its edges rounded. draw(shape, Path) */
export function cut(draw, thick, bevel = 0.0008, { seg = 32, steps = 3 } = {}) {
  const s = new THREE.Shape();
  draw(s, THREE.Path);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.00005, thick - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: steps, curveSegments: seg });
  g.translate(0, 0, bevel);
  return g;
}
/** A moulding run round a rectangle w × d, its corners mitred. profile: [out, up], from either side to the other: its outside is found out here. */
export function moulding(w, d, profile) {
  const pts = new THREE.SplineCurve(profile.map((p) => new THREE.Vector2(...p))).getPoints(profile.length * 5), pos = [], uv = [], idx = [];
  const corner = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  for (let s = 0; s < 4; s++) {
    const a = corner[s], b = corner[(s + 1) % 4], base = pos.length / 3, len = s % 2 ? d : w;
    pts.forEach((p, i) => {
      for (const [c, u] of [[a, 0], [b, len]]) { pos.push(c[0] * (w / 2 + p.x), p.y, c[1] * (d / 2 + p.x)); uv.push(u * 4, i * 0.02); }
      if (i) { const k = base + i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  // the outside is what looks away from the profile's middle
  let area = 0;
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p.x * q.y - q.x * p.y; });
  g.setIndex(area < 0 ? idx.reverse() : idx);
  g.computeVertexNormals();
  return g;
}
/** Lays the picture over a shape from its three sides, `scale` pictures to the metre. */
export function wrap(geo, scale = 8) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    let x = 0, y = 0, z = 0;
    for (let j = 0; j < 3; j++) { x += Math.abs(n.getX(i + j)); y += Math.abs(n.getY(i + j)); z += Math.abs(n.getZ(i + j)); }
    for (let j = i; j < i + 3; j++) {
      const q = y >= x && y >= z ? [p.getX(j), p.getZ(j)] : z >= x ? [p.getX(j), p.getY(j)] : [p.getZ(j), p.getY(j)];
      uv[j * 2] = q[0] * scale; uv[j * 2 + 1] = q[1] * scale;
    }
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}
/** Moves every point: fn(v) changes v. */
export function bend(geo, fn) {
  const p = geo.attributes.position, v = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals();
  return geo;
}
export function put(g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}

// ---------- materials: made once, shared. userData.keep: not thrown away with the things made of them ----------
const mats = {};
const kept = (key, make) => { if (!mats[key]) { mats[key] = make(); mats[key].userData.keep = true; } return mats[key]; };
export const METAL = { brass: [0xa8803c, 1], dull: [0x7a5f34, 1.1], iron: [0x6a645e, 1.35], silver: [0xc9c4b8, 0.85], gold: [0xd9a441, 0.8], copper: [0x9a5a36, 1.05] };
/** Old metal. wear: more of it is rougher. */
export const metal = (kind) => kept("metal" + kind, () => {
  const [color, rough] = METAL[kind], arm = W.tex("metal_arm");
  return new THREE.MeshStandardMaterial({ color, map: W.tex("metal_diff", true), normalMap: W.tex("metal_nor"), normalScale: new THREE.Vector2(0.55, 0.55), roughnessMap: arm, metalnessMap: arm, roughness: rough, metalness: 1, envMapIntensity: 1.3 });
});
export const wood = (color = 0x6a4a34) => kept("wood" + color, () => {
  const arm = W.tex("wood_cabinet_worn_long_arm");
  return new THREE.MeshStandardMaterial({ color, map: W.tex("wood_cabinet_worn_long_diff", true), normalMap: W.tex("wood_cabinet_worn_long_nor"), roughnessMap: arm, roughness: 1 });
});
/** Pale, raw wood: pine, lime, a splinter. */
export const pine = (color = 0xffffff) => kept("pine" + color, () => { const map = W.canvasTex(256, 256, (x) => {
  x.fillStyle = "#c49a62"; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 110; i++) { x.strokeStyle = i % 4 ? `rgba(110,66,28,${0.1 + (i % 5) * 0.05})` : "rgba(240,214,164,.3)"; x.lineWidth = 0.7 + (i % 3); const y = i * 2.4; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(85, y + 7, 170, y - 7, 256, y); x.stroke(); }
}); map.wrapS = map.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ color, map, roughness: 0.75 }); });
export const plain = (color, o = {}) => kept("p" + color + JSON.stringify(o), () => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o }));
export const gloss = (color, o = {}) => kept("g" + color + JSON.stringify(o), () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25, ...o }));
export const glass = (color = 0xb9cfc8, opacity = 0.2) => kept("glass" + color + opacity, () => new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, depthWrite: false, roughness: 0.05, clearcoat: 1, side: THREE.DoubleSide }));
/** A picture drawn once: paper, cloth, a label. */
export const drawn = (key, w, h, draw, o = {}) => kept("d" + key, () => new THREE.MeshStandardMaterial({ map: W.canvasTex(w, h, draw), roughness: 0.9, side: THREE.DoubleSide, ...o }));
/** Throws away what was made for one thing; what is shared stays. */
export function release(obj) {
  obj.traverse((o) => { if (o.isMesh) { if (!o.geometry.userData.keep) o.geometry.dispose(); for (const m of [o.material].flat()) if (!m.userData.keep) m.dispose(); } });
}
