// The girl herself, in the last fight: no statue, but her shadow standing up in her long dress. Black, with the moon on her edges and two pale eyes
// that follow you. There is only one of her: she looks on from between the trees, stands in the dust of the statue, and plays.
import * as W from "./world.js";
import * as People from "./people.js";
import * as Ghost from "./ghost.js";

const { THREE, G } = W;
let me = null, coming = null;
export const load = () => (coming ??= make().catch((e) => { coming = null; throw e; }));
export const ready = () => !!me;

async function make() {
  await Ghost.load();
  const p = Ghost.ghost("stand");
  p.snap();
  const tall = new THREE.Box3().setFromObject(p.root, true).max.y, rim = new THREE.Color(0, 0, 0);
  const dark = People.shadowed(p, { color: 0x020204, soft: 0.05, rim });
  const eye = new THREE.MeshBasicMaterial({ color: 0xf2e6c8, fog: false, transparent: true }), halo = new THREE.SpriteMaterial({ map: glow(), color: 0xd8c49a, fog: false, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  const lids = Ghost.EYES.map(([x, y, z]) => {
    const g = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(0.011, 16, 12), eye), s = new THREE.Sprite(halo);
    s.scale.setScalar(0.085);
    g.add(ball, s);
    g.position.set(x, y, z);
    p.bones.Head.add(g);
    return g;
  });
  p.look = () => W.camera.position;
  const root = new THREE.Group(), inner = new THREE.Group();
  inner.add(p.root);
  root.add(inner);
  const lit = new THREE.Color(0, 0, 0), tint = new THREE.Color(1, 1, 1), moon = new THREE.Color(0x9fb4dc);
  let there = 1, next = 3;
  me = { p, rim, root, inner, tall, moon, set(k) { there = k; dark.there.value = k; eye.opacity = k; halo.opacity = 0.5 * k; root.visible = k > 0.01; } };
  Object.assign(root.userData, { her: true, inner, tint, mats: [], fig: inner, glow: (hex, k = 1) => lit.set(hex).multiplyScalar(k),
    /** Her arms: how far up, and how hard she pulls. */
    arms: (up, shut = 0) => { p.raised = up; p.shut = shut; }, rim,
    /** She isn't broken: her eyes close, and she thins out. */
    goes: async () => { const from = there; await W.tween(2.4, (k) => { for (const l of lids) l.scale.y = Math.max(0.02, 1 - k * 3); me.set(from * (1 - k)); }); for (const l of lids) l.scale.y = 1; } });
  W.onFrame((dt) => {
    if (!root.parent || !root.visible) return;
    rim.copy(moon).multiplyScalar(0.5).add(lit).multiplyScalar(0.4 + 0.6 * tint.r);
    // she blinks, but seldom
    if ((next -= dt) < 0) next = 4 + Math.random() * 7;
    if (there > 0.98) { const k = next < 0.16 ? Math.max(0.05, Math.abs(next - 0.08) / 0.08) : 1; for (const l of lids) l.scale.y = k; }
  });
}
function glow() {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = c.height = 64;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(0.3, "rgba(255,255,255,.28)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
/** Her, h high, for whoever wants her now: whoever had her before is left without. there: how much of her there is. */
export function figure(h, there = 1) {
  me.root.removeFromParent();
  me.root.position.set(0, 0, 0); me.root.rotation.set(0, 0, 0);
  me.inner.scale.setScalar(h / me.tall);
  me.root.userData.h = h;
  me.root.userData.glow(0x000000); me.root.userData.tint.setScalar(1);
  me.root.userData.arms(0);
  me.set(there);
  return me.root;
}
export const there = (k) => me?.set(k);
/** The colour of the light on her edges. */
export const under = (c) => me?.moon.copy(c);
/** How far up her arms are. */
export const up = () => me?.p.raised ?? 0;
export const free = () => !!me && !me.root.parent;
export const release = () => me?.root.removeFromParent();
