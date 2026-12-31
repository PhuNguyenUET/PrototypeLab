// The girl who never went home, wherever she is seen: long loose hair and a plain long dress. Two poses,
// one mesh each: she stands, or sits with her hands in her lap. Her head turns, slowly, and when she stands she can raise her arms. She is never seen but as a shadow.
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { THREE, G, asset, onFrame } from "./world.js";

/** Where her neck turns, by pose, and her eyes as seen from there. */
const NECK = { stand: [0, 1.4, 0], sit: [0, 0.97, 0] };
export const EYES = [[-0.031, 0.114, 0.067], [0.031, 0.114, 0.067]];
/** Her arm on the one side, when she stands: shoulder, elbow, wrist. */
const ARM = [[0.112, 1.29, -0.006], [0.192, 1.06, -0.014], [0.206, 0.84, 0.03]];
const made = {};
/** One of the shapes in the file as it is: "arm" is the one that comes out of the ground. */
export const shape = (name) => made[name];
let file = null;
export const load = () => (file ??= new GLTFLoader().loadAsync(asset("people/her.glb")).then((f) => {
  f.scene.updateMatrixWorld(true);
  f.scene.traverse((o) => { if (o.isMesh) made[o.name] = skin(o); });
}).catch((e) => { file = null; throw e; }));
/** How much of a point goes with the head is kept in its fourth colour; the first is how far down an arm it is, the second which arm. */
function skin(o) {
  const at = o.geometry.attributes, n = at.position.count, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), I = new Uint8Array(n * 4), K = new Float32Array(n * 4), v = new THREE.Vector3(), paint = at._paint;
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(at.position, i).applyMatrix4(o.matrixWorld).toArray(P, i * 3);
    v.fromBufferAttribute(at.normal, i).normalize().toArray(N, i * 3);
    const down = paint.getX(i) * 3, j = Math.min(2, Math.floor(down + 0.002)), side = paint.getY(i) > 0.5 ? 4 : 1;
    if (down > 0.01) { I[i * 4] = j ? side + j : 0; I[i * 4 + 1] = side + j + 1; K[i * 4] = 1 - (K[i * 4 + 1] = Math.min(1, Math.max(0, down - j))); continue; }
    I[i * 4 + 1] = 1;
    K[i * 4] = 1 - (K[i * 4 + 1] = paint.getW(i));
  }
  g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(I, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(K, 4));
  g.setIndex(o.geometry.index);
  return g;
}
const a = new THREE.Vector3(), b = new THREE.Vector3(), ahead = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), none = new THREE.Quaternion();
/** One of her. The same handles as anybody's in people.js: root, bones.Head, look, update, pose, snap, dispose. load() first. */
export function ghost(pose = "stand") {
  const root = new THREE.Group(), body = new THREE.Bone(), head = new THREE.Bone(), m = new THREE.SkinnedMesh(made[pose], new THREE.MeshBasicMaterial({ color: 0x020203 }));
  head.position.set(...NECK[pose]);
  body.add(head);
  const arms = pose === "stand" ? [1, -1].map((s) => ARM.map(([x, y, z], i) => { const b = new THREE.Bone(), o = i ? ARM[i - 1] : [0, 0, 0]; b.position.set(s * (x - o[0]), y - o[1], z - o[2]); b.userData.s = s; return b; })) : [];
  for (const [a, b, c] of arms) { body.add(a); a.add(b); b.add(c); }
  m.add(body);
  m.frustumCulled = false;
  root.add(m);
  root.updateMatrixWorld(true);
  m.bind(new THREE.Skeleton([body, head, ...arms.flat()]));
  const p = { root, bones: { Head: head }, look: null, lookK: 0, raised: 0, shut: 0 };
  p.update = (dt, snap = false) => {
    q.identity();
    if (p.look) {
      root.updateWorldMatrix(true, true);
      a.copy(p.look.isVector3 ? p.look : p.look());
      b.copy(head.position); root.worldToLocal(a).sub(b).normalize();
      q.setFromUnitVectors(ahead, a);
      const far = none.angleTo(q);
      if (far > 0.8) q.slerpQuaternions(none, q, 0.8 / far); // not further round than a neck goes
    }
    head.quaternion.slerp(q, snap ? 1 : 1 - Math.exp(-2.6 * dt));
    // she hangs there a little, like something on a thread
    const t = G.time;
    // raised: her arms, from her sides to over her head, the hands hanging from the wrists as if they held strings. shut: she pulls them down
    const up = p.raised, pull = p.shut;
    for (const [i, [a, b, c]] of arms.entries()) {
      const s = a.userData.s, w = up * 0.05 * Math.sin(t * 1.3 + i * 2);
      a.rotation.set(-0.3 * up - 0.25 * pull * up, 0, s * (up * (1.72 - 0.42 * pull) + w));
      b.rotation.set(-0.12 * up, 0, s * (up * (1.0 - 0.5 * pull) - w));
      c.rotation.set(-0.2 * up, 0, s * up * (-0.75 - 0.7 * pull));
    }
    if (pose === "stand") body.rotation.set(0.006 * Math.sin(t * 0.7), 0, 0.009 * Math.sin(t * 0.53 + 1));
  };
  p.snap = () => p.update(0, true);
  p.pose = () => { head.quaternion.identity(); };
  const off = onFrame((dt) => { if (root.parent) p.update(Math.min(dt, 0.1)); });
  p.dispose = () => { off(); root.removeFromParent(); };
  return p;
}
