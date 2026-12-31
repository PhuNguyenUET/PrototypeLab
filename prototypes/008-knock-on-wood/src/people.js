// The three friends in the opening and one ending: skinned figures that sit, stand and walk. On top of the recorded motion
// they look at things, reach for things and breathe. Nothing ever snaps: every change is eased in over time.
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { THREE, G, asset, onFrame } from "./world.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const files = {};
/**
 * Every triangle becomes four, and the new corners are pushed out to where the surface curves (as in PN triangles), so that
 * the outline of a head or a shoulder is round and not a row of straight edges. What the bones hold is shared out with it.
 */
function rounded(geo) {
  const at = geo.attributes, idx = geo.index, n = at.position.count, tri = idx.count / 3, key = new Map(), soft = [], same = new Int32Array(n);
  const P = [], N = [], U = [], J = [], K = [], out = new Uint32Array(tri * 12);
  for (let i = 0; i < n; i++) {
    P.push(at.position.getX(i), at.position.getY(i), at.position.getZ(i)); N.push(at.normal.getX(i), at.normal.getY(i), at.normal.getZ(i)); U.push(at.uv.getX(i), at.uv.getY(i));
    J.push(at.skinIndex.getX(i), at.skinIndex.getY(i), at.skinIndex.getZ(i), at.skinIndex.getW(i)); K.push(at.skinWeight.getX(i), at.skinWeight.getY(i), at.skinWeight.getZ(i), at.skinWeight.getW(i));
    const k = [0, 1, 2].map((c) => Math.round(P[i * 3 + c] * 1e5)).join(); // corners that only a seam in the picture splits have one direction
    if (!key.has(k)) { key.set(k, soft.length); soft.push([0, 0, 0]); }
    const s = soft[same[i] = key.get(k)]; for (let c = 0; c < 3; c++) s[c] += N[i * 3 + c];
  }
  for (const s of soft) { const l = Math.hypot(...s) || 1; for (let c = 0; c < 3; c++) s[c] /= l; }
  const mids = new Map();
  const mid = (a, b) => {
    const k = a < b ? a * 1e6 + b : b * 1e6 + a;
    if (mids.has(k)) return mids.get(k);
    const na = soft[same[a]], nb = soft[same[b]], d = [0, 1, 2].map((c) => P[b * 3 + c] - P[a * 3 + c]), turn = na[0] * nb[0] + na[1] * nb[1] + na[2] * nb[2], bend = turn > 0.1 ? 1 : 0;
    const wa = d[0] * na[0] + d[1] * na[1] + d[2] * na[2], wb = -(d[0] * nb[0] + d[1] * nb[1] + d[2] * nb[2]), id = P.length / 3, m = [];
    for (let c = 0; c < 3; c++) { P.push((P[a * 3 + c] + P[b * 3 + c]) / 2 - bend * (wa * na[c] + wb * nb[c]) / 8); m.push(N[a * 3 + c] + N[b * 3 + c]); }
    const l = Math.hypot(...m) || 1; N.push(m[0] / l, m[1] / l, m[2] / l);
    U.push((U[a * 2] + U[b * 2]) / 2, (U[a * 2 + 1] + U[b * 2 + 1]) / 2);
    const w = new Map(); for (const v of [a, b]) for (let c = 0; c < 4; c++) if (K[v * 4 + c]) w.set(J[v * 4 + c], (w.get(J[v * 4 + c]) || 0) + K[v * 4 + c]);
    const top = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((x, y) => x + y[1], 0) || 1;
    for (let c = 0; c < 4; c++) { J.push(top[c]?.[0] || 0); K.push((top[c]?.[1] || 0) / sum); }
    mids.set(k, id);
    return id;
  };
  for (let t = 0; t < tri; t++) { const a = idx.getX(t * 3), b = idx.getX(t * 3 + 1), c = idx.getX(t * 3 + 2), x = mid(a, b), y = mid(b, c), z = mid(c, a); out.set([a, x, z, x, b, y, z, y, c, x, y, z], t * 12); }
  const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute;
  g.setAttribute("position", new F(P, 3)); g.setAttribute("normal", new F(N, 3)); g.setAttribute("uv", new F(U, 2)); g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(J, 4)); g.setAttribute("skinWeight", new F(K, 4));
  g.setIndex(new THREE.BufferAttribute(out, 1));
  return g;
}
export const load = (names = ["ines", "wren", "tobias"]) => Promise.all(names.map(async (n) => {
  files[n] ??= new GLTFLoader().loadAsync(asset(`people/${n.replace(/\d$/, "")}.glb`) /* "wren2": somebody of her own, for when she is wanted in two places; "wren3": only as a small picture, as she comes */).then((f) => { f.scene.traverse((o) => { if (o.isSkinnedMesh && !n.endsWith("3")) o.geometry = rounded(o.geometry); }); return f; });
  await files[n];
}));
/** One step finer still, for when only the outline of somebody is to be seen. Returns the way back. */
export function finer(p) {
  const was = [];
  p.root.traverse((o) => { if (o.isSkinnedMesh) { was.push([o, o.geometry]); o.geometry = rounded(o.geometry); } });
  return () => { for (const [o, g] of was) { o.geometry.dispose(); o.geometry = g; } };
}
/** Somebody made of dark: no face and no colour, thin at the edges like a shadow in the air. Returns the way back. */
export function shadowed(p, { color = 0x020203, soft = 0.5, rim } = {}) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, fog: false }), was = [], u = { value: 1 };
  m.onBeforeCompile = (s) => {
    s.uniforms.there = u; if (rim) s.uniforms.rim = { value: rim }; // rim: light on the edges
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vN; varying vec3 vE;").replace("#include <project_vertex>", "vec3 n0 = normal;\n#ifdef USE_SKINNING\n{ mat4 bx = getBoneMatrix(skinIndex.x), by = getBoneMatrix(skinIndex.y); mat4 sm = bx * skinWeight.x + by * skinWeight.y; n0 = (bindMatrixInverse * sm * bindMatrix * vec4(n0, 0.)).xyz; }\n#endif\n#include <project_vertex>\nvN = normalMatrix * n0; vE = -mvPosition.xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vN; varying vec3 vE; uniform float there;" + (rim ? " uniform vec3 rim;" : "")).replace("#include <opaque_fragment>", `#include <opaque_fragment>\ngl_FragColor.a = there * smoothstep(0., ${soft.toFixed(2)}, abs(dot(normalize(vN), normalize(vE))));${rim ? "\ngl_FragColor.rgb += rim * pow(1. - abs(dot(normalize(vN), normalize(vE))), 3.2);" : ""}`);
  };
  p.root.traverse((o) => { if (o.isMesh) { was.push([o, o.material, o.castShadow]); o.material = m; o.castShadow = false; } });
  return Object.assign(() => { for (const [o, k, c] of was) { o.material = k; o.castShadow = c; } m.dispose(); }, { there: u });
}

const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), d = V(0, 0, 0);
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

/** Turns a bone in the world, keeping what its parents do. */
function setWorld(bone, q) {
  bone.parent.getWorldQuaternion(q2).invert();
  bone.quaternion.copy(q2.multiply(q));
  bone.updateWorldMatrix(false, true);
}

/**
 * The bought figures are bright and clean, as if made for another game. This takes most of the colour out of them, sinks the
 * shadows, lays lamp-black into what faces away, and lets grain show, so that they sit in the same picture as the house.
 */
function grade(m) {
  if (m.userData.graded) return;
  m.userData.graded = true;
  m.roughness = 1;
  m.envMapIntensity = 0.25;
  const eye = /eye/i.test(m.name) ? "1." : "0.";
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vRest;
      float gh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float gn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(mix(gh(i), gh(i+vec3(1,0,0)), f.x), mix(gh(i+vec3(0,1,0)), gh(i+vec3(1,1,0)), f.x), f.y), mix(mix(gh(i+vec3(0,0,1)), gh(i+vec3(1,0,1)), f.x), mix(gh(i+vec3(0,1,1)), gh(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
      { vec3 c = diffuseColor.rgb; float l = dot(c, vec3(.3, .59, .11));
        c = mix(vec3(l), c, .42);
        c = pow(max(c, 0.), vec3(1.28)) * vec3(.60, .535, .47);
        float dirt = gn(vRest * 26.) * .55 + gn(vRest * 90.) * .45;
        c *= .72 + .4 * dirt;
        diffuseColor.rgb = mix(c, c * .55, ${eye}); }`)
      .replace("#include <opaque_fragment>", `{ float f = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.);
        outgoingLight *= mix(.30, 1., smoothstep(.05, .8, abs(f)));
        float l = dot(outgoingLight, vec3(.3, .59, .11));
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(.72, .84, 1.02), (1. - smoothstep(.0, .09, l)) * .7);   // cold in the dark
        outgoingLight *= .55 + .45 * smoothstep(.0, .16, l); }                                                          // and deeper
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "graded" + eye;
  m.needsUpdate = true;
}
/** The finger joints of the right hand and the way each of them closes, read off the hand itself before anything moves it. */
function fist(bones) {
  const at = (n) => bones[n].getWorldPosition(new THREE.Vector3()), F = ["Index", "Middle", "Ring", "Pinky"], H = "RightHand";
  bones[H].updateWorldMatrix(true, true);
  const wrist = at(H), palm = at(H + "Index1").sub(wrist).cross(at(H + "Pinky1").sub(wrist)).normalize(), bend = new THREE.Vector3();
  for (const f of F) { const [x, y, z] = [1, 2, 3].map((i) => at(H + f + i)); bend.add(z.sub(y).normalize().sub(y.clone().sub(x).normalize())); }
  if (bend.dot(palm) < 0) palm.negate(); // fingers at rest are bent a little towards the palm
  const out = [], heart = at(H + "Middle1").addScaledVector(palm, 0.045);
  const joint = (n, next, axis, j, share) => { const b = bones[n], inv = b.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); out.push({ bone: b, rest: b.quaternion.clone(), axis: axis.applyQuaternion(inv).normalize(), joint: j, share }); };
  F.forEach((f, k) => { for (let i = 1; i <= 3; i++) { const d = i < 3 ? at(H + f + (i + 1)).sub(at(H + f + i)) : at(H + f + 3).sub(at(H + f + 2)); joint(H + f + i, null, d.normalize().cross(palm), i - 1, 0.92 + 0.06 * k); } });
  for (let i = 1; i <= 3; i++) { const p = at(H + "Thumb" + i), d = (i < 3 ? at(H + "Thumb" + (i + 1)).sub(p) : p.clone().sub(at(H + "Thumb2"))).normalize(); joint(H + "Thumb" + i, null, d.cross(heart.clone().sub(p).normalize()), 3, i === 1 ? 0.5 : 0.8); }
  const inv = bones[H].getWorldQuaternion(new THREE.Quaternion()).invert();
  out.palm = palm.clone().applyQuaternion(inv); // which way the palm looks, in the hand's own space
  return out;
}
/** await load() first. A figure standing at the origin of its group, facing +z. */
export async function person(name, clip = "sit", at = 0) {
  const file = await files[name], root = new THREE.Group(), body = file.scene, bones = {};
  root.add(body);
  body.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.castShadow = o.receiveShadow = true;
    o.material.side = THREE.DoubleSide;
    grade(o.material);
  });
  const hand = fist(bones), hq = new THREE.Quaternion();
  const mixer = new THREE.AnimationMixer(body), acts = {};
  for (const k of file.animations) acts[k.name] = mixer.clipAction(k);
  const p = { name, root, bones, energy: 0.4, calm: 0.4, playing: null, look: null, lookK: 0, reach: null, reachK: 0, grip: 0, gripTo: 0, curl: [0.95, 1.25, 0.8, 0.8] };
  p.play = (id, fade = 1, start) => {
    const next = acts[id], was = acts[p.playing];
    if (next === was || !next) return;
    next.reset();
    if (start !== undefined) next.time = start;
    next.enabled = true;
    next.play();
    if (was) was.crossFadeTo(next, fade, false); else next.setEffectiveWeight(1);
    p.playing = id;
  };
  p.play(clip, 0, at);
  const turned = new THREE.Quaternion(), arm = ["RightArm", "RightForeArm", "RightHand"].map((n) => bones[n]);
  const lenA = arm[1].position.length(), lenB = arm[2].position.length(), hold = V(0, 0, 0);
  const reachAt = V(0, 0, 0);
  let known = false;

  const m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4();
  /** Where the fingers point and the palm looks now, square to each other. */
  const facing = () => { const w = arm[2], at = w.getWorldPosition(new THREE.Vector3()), f = bones.RightHandMiddle1.getWorldPosition(new THREE.Vector3()).sub(at).normalize(), n = hand.palm.clone().applyQuaternion(w.getWorldQuaternion(q1)); return [f, n.addScaledVector(f, -f.dot(n)).normalize()]; };
  /** hold: { fingers, palm }, directions in the world, while it reaches. carries(wrist, fingers, palm): told where the hand is, once it is there. */
  p.hold = p.carries = null;
  p.update = (dt, snap = false) => {
    const damp = snap ? () => 1 : (rate, d) => 1 - Math.exp(-rate * d);
    p.energy += (p.calm - p.energy) * damp(2.2, dt);
    mixer.timeScale = p.playing === "walk" ? p.pace || 1 : p.energy;
    mixer.update(snap ? 0 : dt);
    root.updateWorldMatrix(true, true);
    // the head follows what it is told to look at, the chest a little
    p.lookK += ((p.look ? 1 : 0) - p.lookK) * damp(2.4, dt);
    const head = bones.Head, neck = bones.Neck;
    if (p.look || p.lookK > 0.01) {
      head.getWorldPosition(a);
      if (p.look) {
        b.copy(p.look.isVector3 ? p.look : p.look()).sub(a).normalize();
        root.getWorldQuaternion(q0);
        c.set(0, 0, 1).applyQuaternion(head.getWorldQuaternion(q1));
        // not further round than a neck goes
        d.set(0, 0, 1).applyQuaternion(q0);
        const far = d.angleTo(b);
        if (far > 1.05) b.copy(d).applyQuaternion(q2.identity().slerp(q1.setFromUnitVectors(d, b), 1.05 / far));
        q1.setFromUnitVectors(c, b);
        turned.slerp(q1, damp(3.2, dt));
      }
      for (const [bone, share] of [[bones.Spine2, 0.14], [neck, 0.36], [head, 0.5]]) {
        q0.identity().slerp(turned, share * p.lookK);
        bone.getWorldQuaternion(q1);
        setWorld(bone, q0.multiply(q1));
      }
    }
    // the right hand goes where it is told, elbow down and out
    p.reachK += ((p.reach ? 1 : 0) - p.reachK) * damp(p.reach ? 3 : 2.2, dt);
    if (p.reach) { if (!known) { arm[2].getWorldPosition(reachAt); known = true; } reachAt.lerp(p.reach, damp(p.haste || 3.4, dt)); } else if (p.reachK < 0.02) known = false;
    if (known && p.reachK > 0.004) {
      arm[0].getWorldPosition(a);
      b.copy(reachAt).sub(a);
      const far = Math.min(b.length(), (lenA + lenB) * 0.985), up = (lenA * lenA + far * far - lenB * lenB) / (2 * far), out = Math.sqrt(Math.max(0, lenA * lenA - up * up));
      b.normalize();
      root.getWorldQuaternion(q0);
      c.set(-0.55, -0.8, -0.15).applyQuaternion(q0);
      c.addScaledVector(b, -c.dot(b)).normalize();
      d.copy(b).multiplyScalar(up).addScaledVector(c, out); // shoulder to elbow
      const elbow = hold.copy(a).add(d), aim = [d.clone().normalize(), a.clone().addScaledVector(b, far).sub(elbow).normalize()], k = p.reachK * p.reachK * (3 - 2 * p.reachK);
      for (const i of [0, 1]) {
        arm[i].getWorldQuaternion(q1);
        c.copy(arm[i + 1].position).normalize().applyQuaternion(q1);
        q0.setFromUnitVectors(c, aim[i]).multiply(q1);
        setWorld(arm[i], q1.slerp(q0, k));
      }
    }
    // how the hand itself is held: which way the fingers point, and which way the palm looks
    if (p.hold && known) {
      const w = arm[2], [f, n] = facing(), s = new THREE.Vector3().crossVectors(f, n), F = p.hold.fingers.clone().normalize(), M = p.hold.palm.clone().addScaledVector(F, -F.dot(p.hold.palm)).normalize();
      const now = m0.makeBasis(f, n, s).invert(), to = m1.makeBasis(F, M, new THREE.Vector3().crossVectors(F, M)).multiply(now);
      w.getWorldQuaternion(q1); q0.setFromRotationMatrix(to).multiply(q1);
      setWorld(w, q1.slerp(q0, p.reachK * p.reachK * (3 - 2 * p.reachK)));
    }
    p.grip += (p.gripTo - p.grip) * damp(7, dt);
    if (p.grip > 0.01) for (const f of hand) f.bone.quaternion.slerp(hq.setFromAxisAngle(f.axis, p.curl[f.joint] * f.share).multiply(f.rest), Math.min(1, p.grip));
    // breath, whatever else they do
    const t = G.time * 1.5 + name.length;
    bones.Spine1.quaternion.multiply(q0.setFromAxisAngle(a.set(1, 0, 0), Math.sin(t) * 0.012));
    if (p.carries) { root.updateWorldMatrix(true, true); const [f, n] = facing(); arm[2].getWorldPosition(d); p.carries(d, f, n); }
  };
  /** For a cut: that clip at that moment, and everything already where it is told to be. */
  p.pose = (clip, at = 0) => {
    mixer.stopAllAction();
    const act = acts[clip];
    act.reset().play();
    act.time = at;
    act.setEffectiveWeight(1);
    p.playing = clip;
    turned.identity();
    p.lookK = 0;
    p.reachK = 0;
    known = false;
    p.grip = p.gripTo;
    p.energy = p.calm;
    mixer.update(0);
  };
  p.snap = () => p.update(0, true);
  /** The palm, in the world. */
  p.palm = (out = V(0, 0, 0)) => { const m = bones.RightHandMiddle1 || arm[2]; m.getWorldPosition(out); arm[2].getWorldPosition(a); return out.lerp(a, 0.25).addScaledVector(b.set(0, -1, 0), 0.028); };
  /** Walks along points [x, z], turning into every bend. Resolves at the end. */
  p.walk = (points, { speed = 1.02, onStep } = {}) => new Promise((resolve) => {
    const gen = G.gen, curve = new THREE.CatmullRomCurve3([root.position.clone(), ...points.map(([x, z]) => V(x, 0, z))], false, "centripetal"), length = curve.getLength();
    let s = 0, v = 0, foot = 0;
    p.pace = speed / 1.12;
    p.play("walk", 0.7);
    const stop = onFrame((dt) => {
      if (gen !== G.gen || !root.parent) return stop();
      v += (speed - v) * damp(2.6, dt);
      s = Math.min(length, s + v * dt);
      curve.getPointAt(s / length, a);
      root.position.set(a.x, 0, a.z);
      curve.getTangentAt(Math.min(1, (s + 0.12) / length), b);
      let turn = Math.atan2(b.x, b.z) - root.rotation.y;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      root.rotation.y += turn * damp(4.5, dt);
      if ((foot += v * dt) > 0.62) { foot = 0; onStep?.(root.position); }
      if (s >= length) { stop(); resolve(); }
    });
  });
  const off = onFrame((dt) => { if (!root.parent) return; p.update(Math.min(dt, 0.1)); });
  p.dispose = () => { off(); mixer.stopAllAction(); root.removeFromParent(); };
  return p;
}
