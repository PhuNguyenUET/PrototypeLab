// How a die really falls. The throw is worked out in full before it is shown (corners, bounces, friction), many throws are
// tried, and the one that ends well (near the target, clear of the figures) is played back. Which face is up is then painted on.
import * as THREE from "three";

const G = 9.81, STEP = 1 / 240;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// Shapes as corner points (unit: the die's half size) and the outward normals of the faces.
const CUBE = [];
for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) CUBE.push(V(x, y, z).multiplyScalar(0.96));
const T = 1.55 / Math.sqrt(3);
const TETRA = [V(T, T, T), V(T, -T, -T), V(-T, T, -T), V(-T, -T, T)];
export const SHAPES = {
  6: { corners: CUBE, faces: [V(1, 0, 0), V(-1, 0, 0), V(0, 1, 0), V(0, -1, 0), V(0, 0, 1), V(0, 0, -1)], inertia: 1 / 6 * 4 },
  4: { corners: TETRA, faces: TETRA.map((c) => c.clone().negate().normalize()), inertia: 0.42 },
};

/** One throw. from, vel, spin: Vector3. floor(x, z) is the height under a point. Returns frames [[x,y,z,qx,qy,qz,qw]] at 60/s, and hits [{t, v, x, z}]. */
export function simulate({ sides = 6, half, from, vel, spin, turn, floor, walls = [], posts = [], seconds = 3.2 }) {
  const { corners, faces, inertia } = SHAPES[sides], p = from.clone(), v = vel.clone(), w = spin.clone(), q = turn.clone();
  const inv = 1 / (inertia * half * half), frames = [], hits = [], r = V(0, 0, 0), cv = V(0, 0, 0), j = V(0, 0, 0), n = V(0, 1, 0), tmp = V(0, 0, 0), dq = new THREE.Quaternion();
  let calm = 0, lastHit = -1;
  const push = (normal, bounce, grip) => {
    // velocity of the touching point, then an impulse along the normal and friction across it
    cv.crossVectors(w, r).add(v);
    const vn = cv.dot(normal);
    if (vn >= 0) return 0;
    tmp.crossVectors(r, normal);
    const jn = (-(1 + (vn < -0.35 ? bounce : 0)) * vn) / (1 + tmp.lengthSq() * inv);
    j.copy(cv).addScaledVector(normal, -vn);
    const slip = j.length();
    if (slip > 1e-5) {
      j.divideScalar(slip);
      tmp.crossVectors(r, j);
      const jt = Math.min(grip * jn, slip / (1 + tmp.lengthSq() * inv));
      j.multiplyScalar(-jt);
    }
    j.addScaledVector(normal, jn);
    v.add(j);
    w.addScaledVector(tmp.crossVectors(r, j), inv);
    return -vn;
  };
  for (let i = 0; i < seconds / STEP; i++) {
    const t = i * STEP;
    v.y -= G * STEP;
    p.addScaledVector(v, STEP);
    dq.set(w.x * STEP * 0.5, w.y * STEP * 0.5, w.z * STEP * 0.5, 0).multiply(q);
    q.set(q.x + dq.x, q.y + dq.y, q.z + dq.z, q.w + dq.w).normalize();
    let deep = 0, hard = 0;
    for (const c of corners) {
      r.copy(c).multiplyScalar(half).applyQuaternion(q);
      const under = floor(p.x + r.x, p.z + r.z) - (p.y + r.y);
      if (under > 0) { deep = Math.max(deep, under); hard = Math.max(hard, push(n, 0.5, 0.36)); }
      for (const [axis, at, side] of walls) {
        if (((axis ? p.z + r.z : p.x + r.x) - at) * side > 0) continue;
        push(axis ? V(0, 0, side) : V(side, 0, 0), 0.5, 0.2);
      }
    }
    for (const o of posts) {
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + half * 1.15;
      if (d < m && p.y < o.h) { const a = V(dx / d, 0, dz / d); r.copy(a).multiplyScalar(-half); hard = Math.max(hard, push(a, 0.4, 0.2)); p.x += a.x * (m - d) * 0.4; p.z += a.z * (m - d) * 0.4; }
    }
    p.y += deep * 0.6;
    if (hard > 0.12 && t - lastHit > 0.035) { hits.push({ t, v: hard, x: p.x, z: p.z }); lastHit = t; }
    if (deep) { const slow = v.lengthSq() < 0.02 && w.lengthSq() < 30 ? 0.975 : 1; v.x *= 0.9985 * slow; v.z *= 0.9985 * slow; w.multiplyScalar(0.996 * slow); }
    if (i % 4 === 0) frames.push([p.x, p.y, p.z, q.x, q.y, q.z, q.w]);
    // still enough and lying on a face: the last trembling is not shown
    const quiet = v.lengthSq() < 0.012 && w.lengthSq() < 40 && faces.some((f) => Math.abs(tmp.copy(f).applyQuaternion(q).y) > 0.993);
    calm = quiet ? calm + 1 : 0;
    if (calm > 26) break;
  }
  // the face that ended uppermost (a cube) or underneath (four sides)
  const up = V(0, sides === 6 ? 1 : -1, 0);
  let best = 0, top = -1;
  SHAPES[sides].faces.forEach((f, i) => { const d = tmp.copy(f).applyQuaternion(q).dot(up); if (d > best) { best = d; top = i; } });
  return { frames, hits, top, flat: best, calm: calm > 26, end: p.clone(), length: frames.length / 60 };
}

/** The best of many throws: flat, near `target`, not leaning on a post, neither too short nor too long. */
export function plan({ sides = 6, half, from, target, floor, walls, posts = [], power = 1, ideal = 1.35, tries = 46 }) {
  let best = null;
  for (let i = 0; i < tries; i++) {
    const aim = V(target.x - from.x, 0, target.z - from.z), far = aim.length();
    aim.normalize();
    const side = (Math.random() - 0.5) * 0.7, speed = (0.95 + Math.random() * 0.75) * power * (0.55 + far);
    const vel = V(aim.x * speed - aim.z * side * 0.6, 0.35 + Math.random() * 0.7 * power, aim.z * speed + aim.x * side * 0.6);
    // it tumbles forward, the way it was thrown
    const spin = V(aim.z, 0, -aim.x).multiplyScalar(14 + Math.random() * 16).add(V((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 14));
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3));
    const s = simulate({ sides, half, from, vel, spin, turn, floor, walls, posts });
    if (!s.calm || s.flat < 0.985) continue;
    const near = posts.reduce((a, o) => Math.max(a, o.r + half * 1.5 - Math.hypot(s.end.x - o.x, s.end.z - o.z)), 0);
    const score = Math.hypot(s.end.x - target.x, s.end.z - target.z) * 2 + near * 14 + Math.abs(s.length - ideal) * 0.16 - Math.min(5, s.hits.length) * 0.012;
    if (!best || score < best.score) best = Object.assign(s, { score });
    if (i > 14 && best.score < 0.09) break;
  }
  return best;
}
