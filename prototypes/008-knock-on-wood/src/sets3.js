// Sets that came with the last rooms: the camera, and what the three of them left (only on the back of the board).
import * as W from "./world.js";
import * as M from "./minis.js";
import * as A from "./audio.js";
import * as T from "./table.js";
import * as St from "./stage.js";
import * as Kit from "./sets.js";
import * as Goods from "./goods.js";
import { plain as matt, rbox, put as lay, wood } from "./make.js";

const { THREE, G, mesh, tween, wait } = W;
const { V, rnd, keepUp, light, stutter, candle, man, carry, goHome, tremble } = St;
const S = () => St.S;
const add = (...a) => Kit.add(...a);
const each = (fn) => Promise.all([...S().men.values()].map((m, i) => wait(i * 0.09).then(() => fn(m, i))));

// ---------- photographs ----------
let rt = null;
const printMat = (map) => new THREE.ShaderMaterial({ uniforms: { map: { value: map }, k: { value: 0 } }, side: THREE.DoubleSide,
  vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  // it comes up slowly out of the paper, as they do
  fragmentShader: `uniform sampler2D map; uniform float k; varying vec2 v; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
    void main(){ vec2 p = (v - .5) * vec2(1.13, 1.17) + .5; vec3 paper = vec3(.60, .55, .44);
      if (!gl_FrontFacing || p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1.) { gl_FragColor = vec4(paper * .34, 1.); return; }
      vec3 c = texture2D(map, p).rgb; float l = dot(c, vec3(.35, .5, .15)); l = 1. - exp(-l * 3.4); l = pow(l, .75) + (h(p * 311.) - .5) * .05;
      vec3 s = mix(vec3(.018, .011, .007), vec3(.56, .46, .32), l); s = mix(paper * .9, s, smoothstep(0., 1., k * 1.5 - .5 * distance(p, vec2(.5))));
      gl_FragColor = vec4(s * .46, 1.); }` });
/** Takes a picture of the table from somewhere: what the camera sees, with whatever else is only there for it. */
function snap(pos, look, fov, { also = [], hide = [], glow = 3 } = {}) {
  rt = new THREE.WebGLRenderTarget(480, 360, { type: THREE.HalfFloatType, samples: 4 });
  const cam = new THREE.PerspectiveCamera(fov, 4 / 3, 0.02, 12), l = new THREE.PointLight(0xfff0d8, glow, 5, 1.3), vis = hide.map((o) => [o, o.visible]);
  cam.position.copy(pos); cam.lookAt(look);
  l.position.copy(pos).add(V(0.05, 0.12, 0)); W.scene.add(l);
  for (const o of also) W.scene.add(o);
  for (const o of hide) o.visible = false;
  W.renderer.setRenderTarget(rt); W.renderer.clear(); W.renderer.render(W.scene, cam); W.renderer.setRenderTarget(null);
  for (const o of also) o.removeFromParent();
  for (const [o, v] of vis) o.visible = v;
  l.removeFromParent();
  const t = rt; S().offs.push(() => t.dispose());
  return t.texture;
}
/** A shape in the dark: a figure with no light on it at all. */
export function shade(name, h, color = 0x040303) { const f = M.figure(name, { h, finish: "paint", base: null }); const m = new THREE.MeshBasicMaterial({ color, fog: false }); f.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = o.receiveShadow = false; } }); return f; }

export const LATER = {

  // ------------------------------------------------ the camera
  camera: {
    models: ["Camera_01"], minis: ["girl"],
    cam: { pos: [0.03, 1.4, 1.1], look: [0, 0.86, 0.0], fov: 36 }, lamp: 0.2, glow: 1.5, color: 0xffb478, at: [0.32, 0.42, 0.2], flick: 0.5,
    build() {
      const s = S();
      add(Kit.cloth(0.62, 0.4, 0x2a1a1c), 0, -0.05);
      const g = new THREE.Group(), cam = W.model("Camera_01", { h: 0.1 }), books = new THREE.Group();
      lay(books, rbox(0.17, 0.028, 0.115, 0.004, 5), wood(0x3a1c18), 0, 0.014, 0, 0, 0.1, 0); lay(books, rbox(0.15, 0.024, 0.1, 0.004, 5), wood(0x23302c), 0.004, 0.04, 0, 0, -0.14, 0);
      cam.position.y = 0.052; g.add(books, cam); s.box = add(g, 0, -0.13); s.lens = V(0, 0.105, -0.06);
      const eye = mesh(new THREE.SphereGeometry(0.004, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff5a20 }), 0.034, 0.142, -0.095, false); s.g.add(eye); s.offs.push(W.onFrame(() => eye.material.color.setScalar(0.4 + 0.3 * Math.sin(G.time * 2)).multiply(new THREE.Color(0xff5a20))));
      s.g.add(candle("mid", 0.1, -0.33, -0.12), candle("low", 0.07, 0.36, -0.08));
      s.prints = [];
      for (const [x, z, r] of [[0.23, 0.0, 0.4], [0.26, 0.035, -0.3]]) { const p = lay(new THREE.Group(), rbox(0.075, 0.0008, 0.06, 0.0003, 2), matt(0x5d5444, { roughness: 0.9 })); add(p, x, z, r, 0.002 + s.prints.length * 0.001); }
      s.flash = new THREE.PointLight(0xfff2dc, 0, 4, 1.2); s.flash.position.set(0, 0.17, -0.04); s.g.add(s.flash);
    },
    place: { pose: { at: [0, 0.12, -0.1], r: 0.08, h: 0.13 }, all: { at: [0, 0.03, 0.05], r: 0.09, h: 0.05 }, develop: { at: [0.24, 0.02, 0.02], r: 0.06, h: 0.05 } },
    async shoot(shot) {
      const s = S();
      for (let i = 0; i < 6; i++) A.play("tick3", { gain: 0.2, rate: 1.5 + i * 0.05, delay: i * 0.09 });
      await wait(0.9);
      const map = snap(...shot);
      A.play("switch", { gain: 0.6, rate: 0.7 }); A.play("noise_01", { gain: 0.16, rate: 2, dur: 0.3 });
      const soft = G.reducedFlicker ? 1.4 : 7;
      await tween(0.05, (k) => (s.flash.intensity = soft * k)); await tween(0.5, (k) => (s.flash.intensity = soft * (1 - k) ** 2)); s.flash.intensity = 0;
      return map;
    },
    /** A print comes out, is held up, comes clear, and is laid with the others. */
    async print(map, { hold = 2.2, i = 0 } = {}) {
      const s = S(), m = new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.179), printMat(map));
      add(m, 0, 0.0, 0, 0.1); m.rotation.x = -0.5; A.play("paper2", { gain: 0.3, rate: 0.8 });
      const to = V(0.02, 0.25, 0.36);
      await tween(0.8, (k) => { m.position.lerpVectors(V(0, 0.1, -0.06), to, k); m.scale.setScalar(0.4 + 0.6 * k); });
      await tween(2, (k) => (m.material.uniforms.k.value = k), (k) => k);
      await wait(hold);
      A.play("paper1", { gain: 0.2 });
      await tween(0.7, (k) => { m.position.lerpVectors(to, V(-0.22 + i * 0.03, 0.004 + i * 0.001, 0.02 + i * 0.02), k); m.rotation.set(-0.5 - (Math.PI / 2 - 0.5) * k, 0, (0.3 - i * 0.25) * k); m.scale.setScalar(1 - 0.5 * k); });
    },
    async all() {
      const s = S(), men = [...s.men.values()], n = men.length;
      await Promise.all(men.map((m, i) => carry(m.g, V((i - (n - 1) / 2) * 0.062, 0, 0.11 + (i % 2) * 0.03), { turn: Math.PI - (i - (n - 1) / 2) * 0.12, dur: 0.6 + i * 0.05 })));
      // one more than there are, behind them
      const extra = shade("girl", 0.17, 0x0a0807); extra.position.copy(s.g.localToWorld(V(((n % 2 ? 0.5 : 0) + 0.4) * 0.062, 0.0, 0.215))); extra.rotation.y = Math.PI;
      const map = await this.shoot([s.g.localToWorld(V(0, 0.115, -0.09)), s.g.localToWorld(V(0, 0.062, 0.13)), 62, { also: [extra], hide: [s.box], glow: 0.55 }]);
      await this.print(map, { hold: 3 });
      await each((m) => goHome(m.id));
    },
    async develop() {
      const s = S(), it = shade("girl", 1.02, 0x050404), P = T.T.parlour; P.tall.visible = true;
      const shots = [[3.2, 0], [2.6, 0.5], [1.9, 1]];
      for (const [i, [d, k]] of shots.entries()) {
        const mat = new THREE.MeshBasicMaterial({ color: 0x050404, transparent: true, opacity: k, fog: false }); it.traverse((o) => { if (o.isMesh) o.material = mat; });
        it.position.set(0, 0.42, -1.36);
        const map = snap(V(0.04, 1.42, -1.4 + d), V(0, 1.02, -1.4), 34, { also: k ? [it] : [], hide: [s.g], glow: 7 });
        await this.print(map, { hold: i === 2 ? 2.6 : 0.8, i });
      }
      await stutter(2);
    },
    async leave() { const s = S(), c = Kit.cloth(0.2, 0.2, 0x191012); add(c, 0, -0.12, 0.2, 0.35); await tween(0.6, (k) => (c.position.y = 0.35 - 0.19 * k * k)); await wait(0.5); A.play("switch", { gain: 0.4, rate: 0.7, low: 900 }); void s; await wait(0.7); },
  },

  // ------------------------------------------------ what they left
  friends: {
    goods: ["jacket", "umbrella"],
    cam: { pos: [0, 1.5, 0.98], look: [0, 0.82, 0.02], fov: 36 }, lamp: 0.3, glow: 2.1, color: 0xffa25a, at: [-0.05, 0.55, 0.28], flick: 0.5,
    build() {
      const s = S();
      add(Kit.cloth(0.8, 0.36, 0x3a3a34), 0, -0.05);
      const jacket = new THREE.Group(), j = Goods.find("tobias"), jb = new THREE.Box3().setFromObject(j), js = jb.getSize(V(0, 0, 0)), jc = jb.getCenter(V(0, 0, 0));
      j.position.sub(jc); jacket.add(j); jacket.scale.setScalar(0.2 / js.y); j.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiplyScalar(4); } }); jacket.rotation.set(-Math.PI / 2 + 0.06, 0, 0.12); jacket.position.set(-0.23, 0.02, -0.07); s.g.add(jacket);
      const umb = new THREE.Group(), u = Goods.find("ines"), ub = new THREE.Box3().setFromObject(u), us = ub.getSize(V(0, 0, 0)), uc = ub.getCenter(V(0, 0, 0)), long = us.x > us.y && us.x > us.z ? "x" : us.z > us.y ? "z" : "y";
      u.position.sub(uc); umb.add(u); umb.scale.setScalar(0.27 / us[long]); if (long === "y") umb.rotation.set(Math.PI / 2, 0, 0.35); else umb.rotation.set(0, 0.6, 0); umb.position.set(0.0, 0.036, -0.05); s.g.add(umb);
      const phone = Goods.find("wren"); phone.scale.multiplyScalar(0.72); add(phone, 0.23, -0.04, -0.25, 0.004);
      s.things = { tobias: jacket, ines: umb, wren: phone };
      for (const o of Object.values(s.things)) { W.rest(o, [0, -1, 0]); }
      s.g.add(candle("mid", 0.1, -0.4, -0.16), candle("low", 0.07, 0.38, -0.15), candle("low", 0.05, 0.1, -0.2));
    },
    place: { tobias: { at: [-0.24, 0.04, -0.04], r: 0.1, h: 0.06 }, ines: { at: [0, 0.05, -0.04], r: 0.09, h: 0.07 }, wren: { at: [0.23, 0.03, -0.03], r: 0.06, h: 0.05 } },
    async up(o, to, dur = 1.6) { const a = o.position.clone(), q = o.quaternion.clone(), e = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.15, 0, 0)); await tween(dur, (k) => { o.position.lerpVectors(a, to, k); o.quaternion.slerpQuaternions(q, e, k); }); },
    async gone(o) { const y = o.position.y; await tween(1.6, (k) => { o.position.y = y - 0.02 * k; o.scale.multiplyScalar(1 - 0.02 * k); }); await stutter(3); o.visible = false; },
    async tobias() {
      const s = S(), o = s.things.tobias; A.play("paper3", { gain: 0.3, rate: 0.5 });
      await this.up(o, V(0, 0.2, 0.12)); light({ lamp: 0.36, glow: 3.4 }, 1);
      // it goes round all of them
      await tween(1.8, (k) => { o.position.set(0, 0.2 - 0.11 * k, 0.12 + 0.08 * k); o.rotation.x = -0.15 - 0.5 * k; keepUp(o); });
      await each((m) => tremble(m.g, 0.3, 0.7)); A.play("breath", { gain: 0.2, rate: 0.7, dur: 1.5 }); await wait(0.8); await this.gone(o); await light({ lamp: 0.3, glow: 2.1 }, 0.6);
    },
    async ines() {
      const s = S(), o = s.things.ines; A.play("paper3", { gain: 0.35, rate: 0.6 });
      await this.up(o, V(0, 0.34, 0.12)); A.play("breath", { gain: 0.35, rate: 1.1, dur: 1 }); A.scene({ rain: 0.02, music: "event" });
      await tween(2.6, (k) => { o.rotation.y = k * 2.4; }); await wait(0.8); A.scene({ rain: 0.16, music: "event" }); await this.gone(o);
    },
    async wren() {
      const s = S(), o = s.things.wren, l = new THREE.PointLight(0x7fb0e0, 0, 1.2, 1.4); l.position.set(0, 0.03, 0.05); o.add(l);
      const y = o.position.y, x = o.position.x;
      for (let r = 0; r < 2; r++) { for (const k of [0, 0.22, 0.44]) A.play("tick2", { gain: 0.25, rate: 2.3, delay: k, low: 2400 }); tween(0.2, (k) => (l.intensity = 0.9 * k)); await tween(0.7, (k) => { o.position.x = x + Math.sin(k * 70) * 0.0016; }); await tween(0.5, (k) => (l.intensity = 0.9 - 0.6 * k)); }
      await tween(0.9, (k) => { o.position.y = y + 0.14 * k; o.rotation.x = 0.9 * k; l.intensity = 0.3 + 0.8 * k; }); A.play("noise_01", { gain: 0.12, rate: 0.9, dur: 3, low: 2200 }); await each((m) => tremble(m.g, 0.25, 0.4)); await wait(2);
      A.play("switch", { gain: 0.4 }); l.intensity = 0; await this.gone(o);
    },
  },
};
