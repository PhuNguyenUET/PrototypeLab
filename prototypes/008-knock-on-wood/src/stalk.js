// The great ones of the later boards don't wait at the end of the path. Now and then the shadow of whoever leads the board falls
// across it from behind your chair, stays for a moment, and leaves something for the next fight. What it does is in the rules (stalk).
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as U from "./ui.js";
import * as D from "./data.js";
import * as T from "./table.js";
import { toast } from "./choices.js";

const { THREE, G, tween, wait } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HEARD = {
  saint: () => { A.play("toll", { gain: 0.16, rate: 0.5, low: 900 }); A.play("breath", { gain: 0.14, rate: 0.6, dur: 5, low: 900, delay: 0.8 }); },
  mouths: () => [0.5, 0.62, 0.78].forEach((rate, i) => A.play("breath", { gain: 0.16, rate, dur: 4.5, low: 1100, delay: i * 0.45, pos: [-0.5 + i * 0.5, 1.2, 1.1] })),
  carver: () => { for (let i = 0; i < 4; i++) A.play("wooden_0" + (1 + (i % 3)), { gain: 0.16, rate: 0.55, low: 1200, delay: i * 0.55 }); A.play("creak", { gain: 0.2, rate: 0.6, delay: 2.3 }); },
};
const HIGH = 0.42; // how far down from the lamp it is: the nearer to it, the larger and softer the shadow
const TALL = 1.7, FOOT = [0, 0.66]; // how long its shadow is, and where on the near edge of the table it stands. It never leaves that edge

let here = null;
function gone() { if (here) W.lights.level = 1; here?.removeFromParent(); here = null; }
T.onReset(gone);

/** Something that only the lamp can see. up(k, turn): how much of its shadow has come up over the near edge, and how far it leans over (to the right). */
function caster(type) {
  const g = new THREE.Group(), f = M.figure(D.ENEMIES[type].model || type, { h: 1, finish: "paint", base: null }), m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
  f.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
  f.position.y = -0.5;
  g.add(f);
  g.scale.setScalar(TALL * HIGH);
  const lamp = W.lights.spot.getWorldPosition(V(0, 0, 0)), to = V(0, 0, 0), x = V(0, 0, 0), y = V(0, 0, 0), z = V(0, 0, 0), b = new THREE.Matrix4();
  g.userData.at = (px, pz, turn = 0) => {
    to.set(px, T.TOP, pz);
    g.position.lerpVectors(lamp, to, HIGH);
    z.subVectors(lamp, to).normalize();
    y.set(Math.sin(turn), 0, -Math.cos(turn)).addScaledVector(z, -y.dot(z)).normalize(); // its head is away from you: it stands where you sit
    x.crossVectors(y, z);
    g.quaternion.setFromRotationMatrix(b.makeBasis(x, y, z));
  };
  g.userData.up = (k, turn = 0) => { const d = TALL * (k - 0.5); g.userData.at(FOOT[0] + Math.sin(turn) * d, FOOT[1] - Math.cos(turn) * d, turn); };
  return g;
}

/** {t: "stalk", boss, i, who}: it comes, something is said, and it goes. Resolves when it has gone. */
export async function come(e) {
  const s = D.STALK[e.boss], what = s[e.i], name = e.who ? D.ROLES[e.who].name : "", fill = (t, inside) => t.replace("{name}", name.replace(/^The /, inside ? "the " : ""));
  if (G.auto) return;
  const gen = G.gen, stale = () => gen !== G.gen, g = caster(e.boss), boss = Object.values(T.T.tiles).find((t) => t.node.kind === "boss")?.fig;
  gone();
  W.scene.add(here = g);
  g.userData.up(0);
  HEARD[e.boss]?.();
  // the small one at the end of the path looks round at you
  if (boss) { const a = boss.rotation.y, d = Math.atan2(T.T.statue.position.x - boss.position.x, T.T.statue.position.z - boss.position.z); tween(2.4, (k) => { boss.rotation.y = a + Math.atan2(Math.sin(d - a), Math.cos(d - a)) * k; }); }
  tween(2.4, (k) => { if (here === g) W.lights.level = 1 - 0.12 * k; });
  // it gets up behind your chair: first the head, then the rest of it, until it stands over the whole board
  const sway = (t) => 0.02 * Math.sin(t * 0.9), HEAD = 0.45, over = what.one ? 0.1 : 0.03;
  await tween(3.6, (k) => { g.userData.up(HEAD * k, sway(k * 3.6)); });
  if (stale()) return;
  const said = U.line(fill(what.say, true), { cls: "verse", hold: 4.5 });
  // it bends down to whatever it has come for
  await tween(2.6, (k) => { g.userData.up(HEAD + 0.07 * k, sway(3.6 + k * 2.6) + over * k); });
  if (stale()) return;
  A.clack(undefined, 0.25);
  toast(fill(what.text), what.icon);
  await Promise.race([said, wait(3.4)]);
  if (stale()) return;
  await tween(2.4, (k) => { g.userData.up((HEAD + 0.07) * (1 - k * k), over * (1 - k) + sway(6.2 + k * 2.4)); if (here === g) W.lights.level = 0.88 + 0.12 * k; }, (k) => k);
  if (here === g) gone();
}
