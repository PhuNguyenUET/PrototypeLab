// What the changed house is built from: walls with real mouldings, doors, candles on brackets, and a few lights that
// always belong to the flames nearest to you. A room is { group, colliders, things, ticks }; night.js walks you through it.
import * as W from "./world.js";
import * as A from "./audio.js";
import { V, rbox, turn, sweep, moulding, put, metal, wood, plain } from "./make.js";
import { candle } from "./things.js";
import { flame } from "./stage.js";
import { leaf } from "./box.js";

const { THREE, G, surface } = W;
export const rnd = (a, b) => a + Math.random() * (b - a);
const UP = V(0, 1, 0);

// how the wood stands out from a wall: [height, how far]
export const SKIRT = [[0, 0.03], [0.125, 0.03], [0.138, 0.026], [0.146, 0.017], [0.15, 0.012], [0.158, 0.011], [0.164, 0]];
export const RAIL = [[0.86, 0], [0.864, 0.012], [0.872, 0.018], [0.878, 0.03], [0.886, 0.037], [0.9, 0.038], [0.908, 0.034], [0.914, 0.022], [0.922, 0.016], [0.93, 0]];
export const cornice = (h) => [[h - 0.19, 0], [h - 0.186, 0.012], [h - 0.17, 0.016], [h - 0.15, 0.02], [h - 0.11, 0.032], [h - 0.075, 0.062], [h - 0.05, 0.105], [h - 0.032, 0.12], [h - 0.028, 0.135], [h - 0.006, 0.14], [h, 0.142]];
export const picRail = (y) => [[y, 0], [y + 0.004, 0.01], [y + 0.014, 0.022], [y + 0.028, 0.024], [y + 0.036, 0.014], [y + 0.042, 0]];

export function room({ H = 2.7 } = {}) {
  const group = new THREE.Group(), colliders = [], things = [], ticks = [], offs = [], fires = [], pool = [];
  const r = { group, colliders, things, ticks, offs, H, fires, warp: null };
  r.add = (o) => { group.add(o); return o; };
  r.solid = (x0, x1, z0, z1, wall = false) => { const c = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), wall }; colliders.push(c); return c; };
  r.post = (x, z, rad) => { const c = { x, z, r: rad }; colliders.push(c); return c; };
  r.thing = (t) => { things.push(t); return t; };
  r.drop = (t) => { const i = things.indexOf(t); if (i >= 0) things.splice(i, 1); };
  r.tick = (fn) => { ticks.push(fn); return fn; };
  /** Stands a thing somewhere; hard: something to walk into. */
  r.put = (o, x, y, z, ry = 0, hard = false) => {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    group.add(o);
    if (hard) { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); r.solid(b.min.x + 0.03, b.max.x - 0.03, b.min.z + 0.03, b.max.z - 0.03); }
    return o;
  };
  /**
   * A profile drawn along a wall. from: [x, z] where the wall begins, dir: [x, z] along it, face: [x, z] into the room.
   * poly: [[height, out], ...] from below; ranges: [[t0, t1], ...] along the wall.
   */
  r.strip = (from, dir, face, poly, mat, ranges, { tile = 1.6, step = 0.7, flip = false } = {}) => {
    const pos = [], nor = [], uv = [], idx = [], D = V(dir[0], 0, dir[1]), N = V(face[0], 0, face[1]), hand = D.clone().cross(UP).dot(N) > 0 !== flip;
    const p = V(0, 0, 0), q = V(0, 0, 0), e = V(0, 0, 0), n = V(0, 0, 0), at = (t, [y, out], v) => { v.set(from[0], 0, from[1]).addScaledVector(D, t).addScaledVector(N, out); v.y = y; return r.warp ? r.warp(v) : v; };
    let run = 0;
    for (let j = 0; j + 1 < poly.length; j++) {
      const a = poly[j], b = poly[j + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (const [t0, t1] of ranges) {
        const fine = r.warp ? Math.min(step, 0.14) : step, k = Math.max(1, Math.ceil((t1 - t0) / fine)), wide = r.warp && len > 0.5 ? 8 : 1;
        for (let w = 0; w < wide; w++) {
          const A0 = [a[0] + ((b[0] - a[0]) * w) / wide, a[1] + ((b[1] - a[1]) * w) / wide], B0 = [a[0] + ((b[0] - a[0]) * (w + 1)) / wide, a[1] + ((b[1] - a[1]) * (w + 1)) / wide];
          const base = pos.length / 3;
          for (let i = 0; i <= k; i++) {
            const t = t0 + ((t1 - t0) * i) / k;
            for (const [s, c] of [[A0, w / wide], [B0, (w + 1) / wide]]) {
              at(t, s, p);
              at(t + 0.004, s, q).sub(p);
              at(t, B0, e).sub(at(t, A0, n));
              n.copy(q).cross(e).normalize();
              if (!hand) n.negate();
              pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(t / tile, (run + len * c) / tile);
            }
            if (i) { const m = base + i * 2; hand ? idx.push(m - 2, m, m + 1, m - 2, m + 1, m - 1) : idx.push(m - 2, m + 1, m, m - 2, m - 1, m + 1); }
          }
        }
      }
      run += len;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    return r.add(m);
  };
  /** The parts of a wall between its openings. */
  const between = (len, holes) => { const out = []; let t = 0; for (const o of [...holes].sort((a, b) => a.at - b.at)) { if (o.at - o.w / 2 > t) out.push([t, o.at - o.w / 2]); t = o.at + o.w / 2; } if (len > t) out.push([t, len]); return out; };
  /**
   * One wall with its mouldings. holes: [{ at, w, h }] along it.
   * look: { low, paper, rail, panels, tile }: materials below and above the rail; panels: moulded frames on the lower part.
   */
  r.wall = (from, dir, face, len, { holes = [], low, paper, trim = wood(0x5a4030), panels = true, top = cornice(H), rail = true, tile = 2.2, thick = 0.1, solid = true } = {}) => {
    // a hole with y0 is a window: the wall goes on below it
    const wins = holes.filter((o) => o.y0), open = between(len, holes.filter((o) => !o.y0)), over = wins.length ? between(len, holes) : open, at = (list, mat, ranges, o) => r.strip(from, dir, face, list, mat, ranges, o);
    if (rail) {
      at([[0.16, 0], [0.87, 0]], low, open, { tile: 1.3 });
      at(RAIL, trim, open);
      at([[0.92, 0], [H, 0]], paper, over, { tile });
      for (const o of wins) at([[0.92, 0], [o.y0, 0]], paper, [[o.at - o.w / 2, o.at + o.w / 2]], { tile });
    } else at([[0, 0], [H, 0]], paper, open, { tile });
    at(SKIRT, trim, open);
    if (top) at(top, trim, [[0, len]]);
    for (const o of holes) {
      at([[o.h, 0], [H, 0]], paper, [[o.at - o.w / 2, o.at + o.w / 2]], { tile });
      // the thickness of the wall in the opening
      const jamb = (t, s) => { const c = [from[0] + dir[0] * t, from[1] + dir[1] * t]; r.strip(c, [-face[0], -face[1]], [dir[0] * s, dir[1] * s], [[o.y0 || 0, 0], [o.h, 0]], trim, [[0, o.deep ?? 0.16]]); };
      jamb(o.at - o.w / 2, 1); jamb(o.at + o.w / 2, -1);
      const c = [from[0] + dir[0] * (o.at - o.w / 2), from[1] + dir[1] * (o.at - o.w / 2)];
      r.strip([c[0] - face[0] * (o.deep ?? 0.16), c[1] - face[1] * (o.deep ?? 0.16)], dir, face, [[o.h, 0], [o.h, o.deep ?? 0.16]], trim, [[0, o.w]]);
    }
    if (panels && rail) for (const [t0, t1] of open) {
      const room_ = t1 - t0, n = Math.round(room_ / 0.62);
      if (room_ < 0.4) continue;
      const w = room_ / Math.max(1, n);
      for (let i = 0; i < Math.max(1, n); i++) {
        const geo = moulding(w - 0.16, 0.5, [[0.004, -0.001], [0.004, 0.006], [-0.002, 0.0125], [-0.01, 0.011], [-0.015, 0.0055], [-0.023, 0.0045], [-0.03, 0.0005]]), t = t0 + w * (i + 0.5), m4 = new THREE.Matrix4();
        m4.makeBasis(V(dir[0], 0, dir[1]), V(face[0], 0, face[1]), V(0, -1, 0).multiplyScalar(V(dir[0], 0, dir[1]).cross(V(face[0], 0, face[1])).y > 0 ? -1 : 1));
        m4.setPosition(from[0] + dir[0] * t, 0.515, from[1] + dir[1] * t);
        geo.applyMatrix4(m4);
        if (r.warp) { const p = geo.attributes.position, v = V(0, 0, 0); for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); r.warp(v); p.setXYZ(k, v.x, v.y, v.z); } geo.computeVertexNormals(); }
        const m = new THREE.Mesh(geo, trim);
        m.receiveShadow = true;
        r.add(m);
      }
    }
    if (solid) for (const [t0, t1] of open) { const a = [from[0] + dir[0] * t0, from[1] + dir[1] * t0], b = [from[0] + dir[0] * t1, from[1] + dir[1] * t1]; r.solid(Math.min(a[0], b[0]) - thick / 2, Math.max(a[0], b[0]) + thick / 2, Math.min(a[1], b[1]) - thick / 2, Math.max(a[1], b[1]) + thick / 2, true); }
  };
  /** Four walls, a floor and a ceiling. holes: { n: [...], s: [...], w: [...], e: [...] } (n: z0, looking at +z). */
  r.shell = ({ x0, x1, z0, z1, holes = {}, floor = surface("wood_floor_worn", 0xb8a898), ceil = surface("worn_plaster_wall", 0x6a6058), floorTile = 1.8, ...look }) => {
    const w = x1 - x0, d = z1 - z0;
    r.wall([x0, z0], [1, 0], [0, 1], w, { ...look, holes: holes.n });
    r.wall([x0, z1], [1, 0], [0, -1], w, { ...look, holes: holes.s });
    r.wall([x0, z0], [0, 1], [1, 0], d, { ...look, holes: holes.w });
    r.wall([x1, z0], [0, 1], [-1, 0], d, { ...look, holes: holes.e });
    if (floor) r.strip([x0, z0], [1, 0], [0, 1], [[0, d], [0, 0]], floor, [[0, w]], { tile: floorTile });
    if (ceil) r.strip([x0, z0], [1, 0], [0, 1], [[H, 0], [H, d]], ceil, [[0, w]], { tile: 2.5 });
  };
  /**
   * A door in an opening of a wall: architrave, leaf, and the dark behind it. at: [x, z] middle of the opening, face: into the room.
   * o: { w, h, ajar, upside, colour of light under it, size }
   */
  r.door = (at, face, { w = 0.92, h = 2.06, ajar = 0, upside = false, sill = null, trim = wood(0x5a4030) } = {}) => {
    const g = new THREE.Group(), frame = moulding(w + 0.19, 2 * h + 0.19, [[0, 0], [0, 0.03], [-0.012, 0.036], [-0.03, 0.03], [-0.05, 0.026], [-0.07, 0.024], [-0.082, 0.016], [-0.095, 0.014], [-0.1, 0]]);
    put(g, frame, trim, 0, 0, 0, Math.PI / 2).castShadow = false;
    const pivot = new THREE.Group(), l = leaf(+(w - 0.02).toFixed(2), +(h - 0.015).toFixed(3));
    if (upside) { l.rotation.z = Math.PI; l.position.set(w - 0.02, h - 0.015, 0); }
    pivot.add(l);
    pivot.position.set(-w / 2 + 0.01, 0.006, -0.05);
    pivot.rotation.y = ajar;
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.1, h + 0.05), new THREE.MeshBasicMaterial({ color: sill && ajar ? new THREE.Color(sill).multiplyScalar(0.35) : 0x000000, fog: false }));
    dark.position.set(0, h / 2, -0.155);
    g.add(pivot, dark);
    if (sill) {
      // light under it, lying on the floor in front
      const line = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.04, 0.012), new THREE.MeshBasicMaterial({ color: sill, fog: false }));
      line.position.set(0, 0.007, -0.02);
      const spill = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.5, 1.0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: sill, map: spillTex(), transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }));
      spill.position.set(0, 0.012, 0.48);
      g.add(line, spill);
      g.userData.light = (k) => { line.material.color.set(sill).multiplyScalar(k); spill.material.opacity = 0.42 * k; };
    }
    g.position.set(at[0], 0, at[1]);
    g.rotation.y = Math.atan2(face[0], face[1]);
    g.userData.open = (a) => { pivot.rotation.y = a; };
    g.userData.pivot = pivot;
    g.userData.dark = dark;
    return r.add(g);
  };
  /** A candle with its flame; the lights of the room take it in turn. h: how much is left of it. */
  r.candle = (x, y, z, { h = 0.1, rad = 0.014, dish = false, size = 0.05, parent = group, lit = true, light = true, out = 0 } = {}) => {
    const f = flame(0, 0, 0, size, 0.6, true), c = candle(rad, f, { dish });
    f.material.uniforms.own.value = 1; // it burns away from its candle, also where up is down
    c.userData.set(h);
    c.position.set(x, y, z);
    parent.add(c);
    offs.push(f.userData.stop);
    const lamp = new THREE.Object3D(); // where its light comes from: a little out from the wall
    lamp.position.set(0, h + 0.05, out);
    c.add(lamp);
    const fire = { c, f, lamp, on: lit ? 1 : 0, light, at: V(0, 0, 0) };
    f.userData.set(fire.on);
    fire.set = (k, dur = 0.5) => { const a = fire.on; return W.tween(dur, (q) => { fire.on = a + (k - a) * q; f.userData.set(fire.on); }); };
    fires.push(fire);
    return fire;
  };
  /** A brass bracket on a wall, with a candle. */
  r.sconce = (o) => {
    const g = new THREE.Group(), brass = metal("brass");
    put(g, turn([[0, 0], [0.052, 0], [0.054, 0.003], [0.05, 0.007], [0.038, 0.009], [0.034, 0.014], [0.018, 0.018], [0.012, 0.026], [0, 0.027]], { round: true, seg: 56 }), brass, 0, 0, 0, Math.PI / 2).scale.set(0.8, 1, 1.5);
    put(g, sweep([[0, -0.03, 0.02], [0, -0.06, 0.05], [0, -0.055, 0.1], [0, -0.01, 0.125], [0, 0.03, 0.12]], (t) => 0.0065 - 0.002 * Math.sin(t * Math.PI), { seg: 60, sides: 18 }), brass);
    put(g, sweep([[0, -0.052, 0.09], [0.012, -0.075, 0.085], [0.004, -0.09, 0.07], [-0.006, -0.08, 0.066]], (t) => 0.004 * (1 - t * 0.7), { seg: 40, sides: 14 }), brass);
    put(g, turn([[0, 0.028], [0.012, 0.028], [0.016, 0.034], [0.038, 0.04], [0.043, 0.046], [0.041, 0.047], [0.02, 0.042], [0.0165, 0.044], [0.0165, 0.066], [0.0135, 0.067], [0.013, 0.045]], { round: true, seg: 60 }), brass, 0, 0, 0.12);
    const fire = r.candle(0, 0.05, 0.12, { out: 0.16, ...o, parent: g });
    return Object.assign(g, { fire });
  };
  /** n lights that jump to the nearest flames. */
  r.lights = (n, { color = 0xffa858, power = 1.6, dist = 5.5, up = 0.06 } = {}) => {
    for (let i = 0; i < n; i++) { const l = new THREE.PointLight(color, 0, dist, 1.7); group.add(l); pool.push({ l, fire: null, k: 0 }); }
    r.tick((dt) => {
      const cam = W.camera.position;
      for (const f of fires) { f.lamp.getWorldPosition(f.at); f.d = f.at.distanceTo(cam) + (f.on > 0.05 ? 0 : 1e3); }
      const near = fires.filter((f) => f.light).sort((a, b) => a.d - b.d).slice(0, n), free = near.filter((f) => !pool.some((p) => p.fire === f));
      for (const p of pool) {
        if (p.fire && !near.includes(p.fire)) { p.k = Math.max(0, p.k - dt * 5); if (p.k === 0) p.fire = null; }
        if (!p.fire && free.length) p.fire = free.shift();
        else if (p.fire && near.includes(p.fire)) p.k = Math.min(1, p.k + dt * 2.5);
        if (p.fire) { p.l.position.copy(p.fire.at).addScaledVector(UP, up); }
        const t = G.time * 7 + pool.indexOf(p) * 9;
        p.l.intensity = p.fire && p.fire.d < 900 ? power * p.k * p.fire.on * (G.reducedFlicker ? 1 : 1 + 0.09 * Math.sin(t * 1.3) + 0.06 * Math.sin(t * 2.9)) : 0;
      }
    });
  };
  r.dispose = () => {
    for (const fn of offs) fn();
    group.removeFromParent();
    group.traverse((o) => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); });
  };
  return r;
}
let spillTexture = null;
export function spillTex() {
  return (spillTexture ??= W.canvasTex(128, 128, (x) => { x.fillStyle = "#000"; x.fillRect(0, 0, 128, 128); x.save(); x.translate(64, 0); x.scale(0.52, 1); const g = x.createRadialGradient(0, 0, 4, 0, 0, 122); for (let i = 0; i <= 10; i++) { const r = i / 10; g.addColorStop(r, `rgba(255,255,255,${(0.9 * (1 - r) ** 2.2).toFixed(3)})`); } x.fillStyle = g; x.fillRect(-130, 0, 260, 128); x.restore(); }));
}
/** Dust that hangs in the light and moves with nothing. */
export function motes(r, box, n = 160, color = 0xffd9a0, size = 0.006) {
  const p = new Float32Array(n * 3), s = [], g = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { p[i * 3] = rnd(box[0], box[1]); p[i * 3 + 1] = rnd(box[2], box[3]); p[i * 3 + 2] = rnd(box[4], box[5]); s.push([rnd(0, 9), rnd(0.02, 0.07), p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]); }
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: spillDot(), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.frustumCulled = false;
  r.add(m);
  r.tick(() => { for (let i = 0; i < n; i++) { const [a, v, x, y, z] = s[i], t = G.time * v + a; p[i * 3] = x + Math.sin(t * 3) * 0.2; p[i * 3 + 1] = y + Math.sin(t * 2.3 + a) * 0.16; p[i * 3 + 2] = z + Math.cos(t * 2.7) * 0.2; } g.attributes.position.needsUpdate = true; });
}
let dotTexture = null;
const spillDot = () => (dotTexture ??= W.canvasTex(32, 32, (x) => { const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, "#fff"); g.addColorStop(1, "#000"); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }));
/** Is any of it in view? */
const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), ball = new THREE.Sphere();
export function seen(at, rad = 0.6) {
  frustum.setFromProjectionMatrix(pm.multiplyMatrices(W.camera.projectionMatrix, W.camera.matrixWorldInverse));
  ball.center.copy(at); ball.radius = rad;
  return frustum.intersectsSphere(ball);
}
export { put, rbox, plain, A };
