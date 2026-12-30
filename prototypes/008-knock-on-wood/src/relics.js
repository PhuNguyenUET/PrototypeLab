// What was taken from you must look taken from somebody: the eye, the finger, the teeth, the Knucklebone and the voice
// as real shapes, and their photographs for every card, tag and list.
import * as W from "./world.js";
import * as U from "./ui.js";
import { photograph } from "./cards.js";
import * as Things from "./things.js";
import { release as drop } from "./make.js";

const { THREE } = W;
/** Which model a relic, keepsake or heirloom is. */
const OF = { eye: "eye", finger: "finger", tooth: "tooth", voice: "voice", milk: "milk", milktooth: "milk", firstDie: "knuckle", knuckle: "knuckle" };
export const has = (id) => !!OF[id] || Things.has(id);

let q = 5;
const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const skinMat = (o) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4, ...o });
const gore = () => new THREE.MeshPhysicalMaterial({ color: 0x3c0504, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.1 });
const put = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const noise = (v, f) => Math.sin(v.x * f + Math.sin(v.y * f * 1.7)) * Math.sin(v.y * f * 1.3 + Math.sin(v.z * f)) * Math.sin(v.z * f * 1.1 + Math.sin(v.x * f * 0.9));
const mix = (a, b, k) => a.clone().lerp(b, Math.min(1, Math.max(0, k)));
const C = (h) => new THREE.Color(h);

/** Paints every vertex by where it is, then recomputes the normals. fn(p) may move p, and returns its colour. */
function shape(geo, fn) {
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v).toArray(col, i * 3); p.setXYZ(i, v.x, v.y, v.z); }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}
/** A round thing drawn along a path, radius(t) thick, coloured by colour(t, around). */
function limb(points, radius, colour, seg = 60, sides = 24) {
  const path = new THREE.CatmullRomCurve3(points), frames = path.computeFrenetFrames(seg, false), pos = [], col = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, at = path.getPointAt(t);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2, n = frames.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a)), r = radius(t, a);
      pos.push(at.x + n.x * r, at.y + n.y * r, at.z + n.z * r);
      colour(t, a, n).toArray(col, col.length);
      if (i < seg && j < sides) { const k = i * (sides + 1) + j; idx.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

let eyeTex = null;
function eye() {
  const g = new THREE.Group(), R = 0.0165;
  // the top of the picture is the front of the eye: pupil, iris, white, and veins that thicken towards the back
  eyeTex ??= W.canvasTex(1024, 512, (x) => {
    const white = x.createLinearGradient(0, 80, 0, 512);
    white.addColorStop(0, "#d9d3c3"); white.addColorStop(0.5, "#d3bfae"); white.addColorStop(1, "#8c3a33");
    x.fillStyle = white; x.fillRect(0, 0, 1024, 512);
    const vein = (px, py, w, depth) => {
      for (let i = 0; i < 9 && w > 0.4; i++) {
        const nx = px + (rnd() - 0.5) * 46, ny = py - 14 - rnd() * 22;
        x.strokeStyle = `rgba(132,16,12,${0.35 + w / 14})`; x.lineWidth = w;
        x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo((px + nx) / 2 + (rnd() - 0.5) * 20, (py + ny) / 2, nx, ny); x.stroke();
        if (depth < 2 && rnd() < 0.45) vein(nx, ny, w * 0.55, depth + 1);
        px = nx; py = ny; w *= 0.8;
        if (py < 150) break;
      }
    };
    for (let i = 0; i < 24; i++) vein((i + rnd()) * 43, 512, 3 + rnd() * 6, 0);
    x.fillStyle = "#56704f"; x.fillRect(0, 0, 1024, 92);
    for (let i = 0; i < 700; i++) { x.strokeStyle = ["#a8a060", "#2c4434", "#7f9a6c", "#8a6a28"][i % 4]; x.lineWidth = 1 + rnd() * 2.5; const a = rnd() * 1024; x.beginPath(); x.moveTo(a, 34 + rnd() * 8); x.lineTo(a + (rnd() - 0.5) * 16, 62 + rnd() * 28); x.stroke(); }
    const rim = x.createLinearGradient(0, 76, 0, 104);
    rim.addColorStop(0, "rgba(14,24,16,0)"); rim.addColorStop(0.55, "rgba(14,22,14,.95)"); rim.addColorStop(1, "rgba(120,90,70,0)");
    x.fillStyle = rim; x.fillRect(0, 76, 1024, 28);
    x.fillStyle = "#030202"; x.fillRect(0, 0, 1024, 36);
  });
  const ball = put(g, new THREE.SphereGeometry(R, 56, 44).rotateX(Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: eyeTex, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 }), 0, R, 0);
  ball.scale.set(1.04, 0.96, 0.98);
  // the clear cornea stands out from it and takes the lamp
  const cornea = put(g, new THREE.SphereGeometry(R * 0.6, 40, 18, 0, Math.PI * 2, 0, 0.98).rotateX(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.14, roughness: 0, clearcoat: 1, specularIntensity: 1, depthWrite: false }), 0, R, R * 0.6);
  cornea.castShadow = false;
  const flesh = gore();
  put(g, limb([V(0.001, R, -R * 0.9), V(0.004, R * 0.7, -R * 1.45), V(0.012, R * 0.4, -R * 1.75), V(0.022, 0.003, -R * 1.8)], (t) => 0.0042 - 0.0016 * t, (t) => mix(C(0xc9a77e), C(0x5a1410), t * 1.3 - 0.3)), skinMat({ clearcoat: 0.8 }));
  for (let i = 0; i < 6; i++) { const a = i * 1.05, m = put(g, new THREE.SphereGeometry(0.0036 + 0.0018 * rnd(), 10, 8), flesh, Math.cos(a) * R * 0.42, R + Math.sin(a) * R * 0.42, -R * 0.84); m.scale.set(1, 0.8, 0.55); }
  return g;
}

function finger() {
  const g = new THREE.Group(), skin = C(0xb4a398), crease = C(0x6e524c), blue = C(0x6a6d82), dirt = C(0x3e3026);
  const path = [V(-0.034, 0.0082, -0.004), V(-0.012, 0.0086, 0.002), V(0.012, 0.0068, 0.0028), V(0.035, 0.0047, -0.0036)];
  const joint = (t, at, w) => Math.exp(-(((t - at) / w) ** 2));
  // thin, tapering to the tip, swelling only at the two joints; the open end is torn, not round
  const radius = (t, a) => (0.0074 - 0.0033 * t + 0.0012 * joint(t, 0.34, 0.06) + 0.0009 * joint(t, 0.67, 0.05)) * (t > 0.9 ? Math.sqrt(Math.max(0.03, 1 - ((t - 0.9) / 0.1) ** 2)) : 1)
    * (t < 0.04 ? 1 + 0.14 * Math.sin(a * 7) * (1 - t / 0.04) : 1);
  const colour = (t, a, n) => {
    const at = V(t * 6, Math.cos(a) * 0.7, Math.sin(a) * 0.7);
    let c = mix(skin, C(0x8d8288), 0.4 + 0.9 * noise(at, 5) + 0.5 * noise(at, 13));
    // knuckle creases, and only on the back of it
    const back = Math.max(0, n.y) ** 2, line = (k) => joint(t + 0.006 * Math.sin(a * 5 + k * 40), k, 0.004);
    c = mix(c, crease, back * (0.9 * (line(0.31) + line(0.34) + line(0.368) + 0.8 * line(0.665) + 0.8 * line(0.692))));
    c = mix(c, blue, (t - 0.66) * 2.6);
    c = mix(c, C(0x5a1c18), (0.09 - t) * 11 + noise(at, 17) * 0.2);
    return mix(c, dirt, (t - 0.95) * 9 + noise(at, 21) * 0.25);
  };
  put(g, limb(path, radius, colour, 120, 30), skinMat({ roughness: 0.6, clearcoat: 0.15 }));
  // the nail: flat, sunk into the skin, dirt all round its edge
  const nail = shape(new THREE.SphereGeometry(1, 40, 20), (p) => {
    const edge = Math.hypot(p.x, p.z), c = mix(C(0xc3b0a6), C(0x7c7690), p.x * 0.8 + 0.2);
    const out = mix(c, C(0x33241a), (edge - 0.8) * 6 + (p.x - 0.72) * 6);
    p.set(p.x * 0.0062, p.y * 0.0005 + 0.0011 * (1 - p.z * p.z), p.z * 0.0036);
    return out;
  });
  const n = put(g, nail, skinMat({ roughness: 0.25, clearcoat: 1 }), 0.0246, 0.0094, -0.0006);
  n.rotation.set(0, 0.3, -0.15);
  // the fold of skin and dirt it sits in
  const rim = put(n, new THREE.TorusGeometry(1, 0.11, 6, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4a362c, roughness: 0.8 }), 0, 0.0001, 0);
  rim.scale.set(0.0061, 0.004, 0.0036);
  // the end: dark wet flesh, ragged, and the bone standing out of it
  const end = new THREE.Group();
  end.position.copy(path[0]);
  end.quaternion.setFromUnitVectors(V(0, 0, 1), path[0].clone().sub(path[1]).normalize());
  const flesh = shape(new THREE.SphereGeometry(0.0072, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), (p) => {
    const k = noise(p, 900);
    p.z = p.z * 0.25 + 0.0012 * k;
    return mix(C(0x5e0806), C(0x1c0202), 0.5 + 1.2 * noise(p, 1400));
  });
  put(end, flesh, skinMat({ roughness: 0.1, clearcoat: 1, side: THREE.DoubleSide }));
  for (let i = 0; i < 5; i++) { const a = i * 1.35 + 0.4, m = put(end, new THREE.ConeGeometry(0.0016, 0.004 + 0.002 * rnd(), 6), gore(), Math.cos(a) * 0.0058, Math.sin(a) * 0.0058, 0.0012); m.rotation.x = Math.PI / 2; m.rotation.z = (rnd() - 0.5) * 0.6; }
  // the bone, snapped off short and stained
  const stub = shape(new THREE.CylinderGeometry(0.0026, 0.0032, 0.0042, 18, 3).rotateX(Math.PI / 2), (p) => {
    const out = Math.max(0, p.z / 0.0021);
    p.z += out * 0.0014 * Math.sin(Math.atan2(p.y, p.x) * 3 + 1);
    return mix(C(0x6e1a10), C(0xc9b78e), out * 1.1 + noise(p, 1500) * 0.6).lerp(C(0x4a1008), Math.hypot(p.x, p.y) < 0.0016 ? 0.85 : 0);
  });
  put(end, stub, skinMat({ roughness: 0.45 }), 0, 0.0002, 0.0022);
  g.add(end);
  return g;
}

const ivory = () => skinMat({ roughness: 0.3, clearcoat: 0.6 });
/** A molar: four cusps and a groove, cream going brown at the neck, two curved roots with dried blood between. */
function tooth(milk = false) {
  const g = new THREE.Group(), in_ = new THREE.Group(), s = milk ? 0.0078 : 0.0105, cream = C(milk ? 0xece4cf : 0xd9c99c), neck = C(milk ? 0xbfa878 : 0x7c5526), dark = C(0x4a3018);
  const crown = shape(new THREE.SphereGeometry(1, 56, 40), (p) => {
    const sq = (v) => Math.sign(v) * Math.abs(v) ** 0.62, x = sq(p.x), z = sq(p.z);
    let y = sq(p.y) * 0.7, groove = 0;
    if (p.y > 0.2) {
      const cusp = Math.exp(-(((Math.abs(x) - 0.5) ** 2 + (Math.abs(z) - 0.5) ** 2) / 0.085));
      groove = Math.max(Math.exp(-((x + 0.12 * Math.sin(z * 5)) ** 2) / 0.006), Math.exp(-((z + 0.1 * Math.sin(x * 6)) ** 2) / 0.006)) * Math.min(1, (p.y - 0.2) * 2);
      y += 0.34 * cusp - 0.13 * groove;
    }
    // it narrows to the neck
    const waist = y < 0 ? 1 + 0.3 * y : 1;
    const c = mix(cream, neck, (-y - 0.05) * 2.4 + 0.16 * noise(p, 7)).lerp(dark, groove * 0.85);
    p.set(x * waist * s, y * s, z * waist * s * 0.92);
    return c;
  });
  put(in_, crown, ivory());
  for (const side of [-1, 1]) {
    const len = milk ? 0.75 : 1.05, pts = [V(side * s * 0.38, -s * 0.45, 0), V(side * s * (milk ? 0.62 : 0.52), -s * (0.45 + len * 0.5), 0.0006), V(side * s * (milk ? 0.55 : 0.56), -s * (0.45 + len * 0.85), 0), V(side * s * (milk ? 0.55 : 0.5), -s * (0.45 + len), -0.0006)];
    const root = limb(pts, (t) => s * (milk ? 0.34 - 0.05 * t : 0.4 - 0.17 * t), (t) => (milk ? mix(neck, C(0xd5c49c), t * 1.4) : mix(mix(neck, C(0xbd9c62), t * 2), C(0x3b2210), (t - 0.55) * 2.6)), 28, 16);
    put(in_, root, ivory());
    // blunt, dark ends
    if (!milk) put(in_, new THREE.SphereGeometry(s * 0.23, 14, 10), skinMat({ vertexColors: false, color: 0x3b2210, roughness: 0.45 }), pts[3].x, pts[3].y, pts[3].z).scale.y = 0.7;
    // the milk tooth's roots are hollow
    if (milk) { const o = put(in_, new THREE.CircleGeometry(s * 0.2, 16), new THREE.MeshStandardMaterial({ color: 0x2a0d08, roughness: 0.4, side: THREE.DoubleSide }), pts[3].x, pts[3].y - 0.0001, pts[3].z); o.rotation.x = Math.PI / 2; }
  }
  if (!milk) {
    const dried = new THREE.MeshPhysicalMaterial({ color: 0x2b0604, roughness: 0.35, clearcoat: 0.7 });
    for (let i = 0; i < 7; i++) { const m = put(in_, new THREE.IcosahedronGeometry(s * (0.16 + 0.14 * rnd()), 1), dried, (rnd() - 0.5) * s * 0.7, -s * (0.66 + 0.3 * rnd()), (rnd() - 0.5) * s * 0.7); m.scale.y = 0.6; m.rotation.set(rnd() * 3, rnd() * 3, 0); }
  }
  const depth = s * (milk ? 1.3 : 1.66);
  in_.position.y = depth;
  g.add(in_);
  return g;
}

function knuckle() {
  const g = new THREE.Group(), bone = C(0xd8c8a0), brown = C(0x6e4c24);
  const geo = shape(new THREE.SphereGeometry(1, 64, 48), (p) => {
    const sq = (v) => Math.sign(v) * Math.abs(v) ** 0.7;
    let x = sq(p.x), y = sq(p.y), z = sq(p.z);
    // a long hollow on top, a ridge below, knobs at the four ends
    const hollow = y > 0 ? 0.5 * Math.exp(-(z * z) / 0.12 - (x * x) / 0.6) : 0, pit = y < 0 ? 0.22 * Math.exp(-((x * x + (z - 0.2) ** 2) / 0.1)) : 0;
    const knob = 1 + 0.42 * Math.exp(-((Math.abs(x) - 0.78) ** 2 + (Math.abs(z) - 0.62) ** 2) / 0.1) + 0.035 * noise(p, 6);
    const waist = 1 - 0.42 * Math.exp(-(x * x) / 0.14); // a knucklebone is pinched in the middle, two knobs at each end
    y = y * (1 - hollow) + pit;
    const c = mix(bone, brown, (hollow + pit) * 1.6 + 0.35 * noise(p, 11) + (Math.abs(noise(p, 4)) < 0.03 ? 0.6 : 0));
    p.set(x * knob * 0.0148, y * knob * waist * 0.0078, z * knob * waist * 0.0098);
    return c;
  });
  put(g, geo, skinMat({ roughness: 0.4 }), 0, 0.0085, 0);
  return g;
}

function voice() {
  const g = new THREE.Group();
  const turn = (pts, mat) => put(g, new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 40), mat);
  // the thing: two pale folds in a pink ring of cartilage, a stub of pipe under it
  const it = new THREE.Group();
  const pink = new THREE.MeshPhysicalMaterial({ color: 0xc9686a, roughness: 0.3, clearcoat: 1, emissive: 0x2a0808 });
  const fold = new THREE.MeshPhysicalMaterial({ color: 0xe7b2a6, roughness: 0.22, clearcoat: 1, emissive: 0x241010 });
  put(it, new THREE.TorusGeometry(0.0105, 0.0038, 12, 36), pink).rotation.x = Math.PI / 2 - 0.55;
  for (const s of [-1, 1]) put(it, limb([V(s * 0.001, 0.0046, 0.0075), V(s * 0.0048, 0.002, 0), V(s * 0.0022, -0.0044, -0.0075)], (t) => 0.0016 + 0.0012 * Math.sin(t * Math.PI), () => C(0xffffff), 24, 12), fold);
  for (let i = 0; i < 4; i++) put(it, new THREE.TorusGeometry(0.0062 - i * 0.0003, 0.0016, 8, 28), pink, 0, -0.006 - i * 0.0036, -0.002).rotation.x = Math.PI / 2 - 0.2;
  it.position.y = 0.029;
  it.rotation.y = 0.4;
  g.add(it);
  const clear = (o) => new THREE.MeshPhysicalMaterial({ transparent: true, depthWrite: false, roughness: 0.04, clearcoat: 1, side: THREE.DoubleSide, ...o });
  turn([[0.0001, 0.001], [0.0215, 0.001], [0.022, 0.006], [0.022, 0.042], [0.0001, 0.042]], clear({ color: 0x8f8a4a, opacity: 0.2 })).renderOrder = 2;
  turn([[0, 0], [0.022, 0], [0.0235, 0.004], [0.0235, 0.046], [0.0175, 0.053], [0.0175, 0.06]], clear({ color: 0xbfd8cf, opacity: 0.16 })).renderOrder = 3;
  turn([[0, 0.057], [0.017, 0.057], [0.0185, 0.068], [0.016, 0.07], [0, 0.07]], new THREE.MeshStandardMaterial({ color: 0x6b4524, roughness: 0.9 }));
  put(g, new THREE.TorusGeometry(0.0182, 0.0011, 8, 40), new THREE.MeshStandardMaterial({ color: 0x5a1a10, roughness: 0.8 }), 0, 0.054, 0).rotation.x = Math.PI / 2;
  // it moves when nobody clicks
  g.userData.update = (t) => {
    const twitch = Math.max(0, Math.sin(t * 1.7) * Math.sin(t * 0.63)) ** 4;
    it.position.y = 0.029 + 0.0022 * Math.sin(t * 1.1);
    it.rotation.set(0.12 * Math.sin(t * 0.8), 0.4 + 0.3 * Math.sin(t * 0.37), twitch * 0.35 * Math.sin(t * 23));
    it.scale.setScalar(1 + 0.12 * twitch);
  };
  return g;
}

const MAKE = { eye, finger, tooth: () => tooth(false), milk: () => tooth(true), knuckle, voice };
/** The thing itself, at its real size (about 4 cm), lying on y = 0. */
export function model(id) {
  if (!OF[id]) return Things.make(id);
  q = 5 + id.length * 131;
  return MAKE[OF[id]]();
}
/** Throws away what a model holds. */
export function release(obj) {
  obj.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
}

// how each one is turned for its photograph, and seen from how high
const POSE = { eye: [0.22, -0.38, 0.35], finger: [0, 1.0, 0.7], tooth: [0.1, 0.45, 0.3], milk: [0.1, 0.45, 0.4], knuckle: [0.25, 0.5, 0.75], voice: [0, 0.2, 0.3] };
const shots = new Map();
export function picture(id) {
  const kind = OF[id] || id;
  if (shots.has(kind)) return shots.get(kind);
  const o = model(id), turned = new THREE.Group();
  turned.add(o);
  const [rx, ry, up] = POSE[kind] || [0, 0.35, 0.85];
  o.rotation.set(rx, ry, 0);
  o.userData.update?.(0.4);
  const url = photograph(turned, 256, 256, (cam) => {
    const box = new THREE.Box3().setFromObject(turned), at = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
    const d = r / Math.tan((cam.fov * Math.PI) / 360) * 0.98;
    cam.near = d / 10; cam.far = d * 4; cam.updateProjectionMatrix();
    cam.position.set(at.x, at.y + d * Math.sin(up), at.z + d * Math.cos(up));
    cam.lookAt(at);
  });
  if (OF[id]) release(o); else drop(o);
  shots.set(kind, url);
  return url;
}
/** The picture of a thing where there is a model of it, its flat icon where there isn't. */
export function ico(id, icon, cls = "") {
  if (!has(id)) return U.ico(icon, cls);
  const i = U.el("img", "ic relicpic " + cls);
  i.src = picture(id);
  i.alt = "";
  return i;
}
