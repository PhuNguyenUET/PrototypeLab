// The three friends in the opening and one ending: skinned figures that sit, stand and walk. On top of the recorded motion
// they look at things, reach for things and breathe. Nothing ever snaps: every change is eased in over time.
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { THREE, G, asset, onFrame } from "./world.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const files = {};
export const load = (names = ["ines", "wren", "tobias"]) => Promise.all(names.map(async (n) => { files[n] ??= new GLTFLoader().loadAsync(asset(`people/${n}.glb`)); await files[n]; }));

const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), d = V(0, 0, 0);
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

/** Turns a bone in the world, keeping what its parents do. */
function setWorld(bone, q) {
  bone.parent.getWorldQuaternion(q2).invert();
  bone.quaternion.copy(q2.multiply(q));
  bone.updateWorldMatrix(false, true);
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
  });
  const mixer = new THREE.AnimationMixer(body), acts = {};
  for (const k of file.animations) acts[k.name] = mixer.clipAction(k);
  const p = { name, root, bones, energy: 0.4, calm: 0.4, playing: null, look: null, lookK: 0, reach: null, reachK: 0, grip: 0, gripTo: 0 };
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
  const fingers = Object.keys(bones).filter((n) => /^RightHand(Index|Middle|Ring|Pinky)\d/.test(n)), reachAt = V(0, 0, 0);
  let known = false;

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
    p.grip += (p.gripTo - p.grip) * damp(7, dt);
    if (p.grip > 0.01) for (const n of fingers) bones[n].quaternion.slerp(q0.setFromAxisAngle(a.set(0, 0, 1), n.endsWith("1") ? 0.75 : 1.05), p.grip);
    // breath, whatever else they do
    const t = G.time * 1.5 + name.length;
    bones.Spine1.quaternion.multiply(q0.setFromAxisAngle(a.set(1, 0, 0), Math.sin(t) * 0.012));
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
