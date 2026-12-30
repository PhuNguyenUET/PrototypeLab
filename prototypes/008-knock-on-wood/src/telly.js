// What the television shows: this room, as it is now, from somewhere behind you. A small picture taken through its own
// camera, and a tube that is not well.
import * as W from "./world.js";
import * as T from "./table.js";
import * as M from "./minis.js";

const { THREE, G } = W;
/** A tube that shows what is in rt. uniforms: on 0..1, bad 0..1 (how much snow), t */
export const tube = (rt) => new THREE.ShaderMaterial({ uniforms: { map: { value: rt.texture }, t: { value: 0 }, bad: { value: 1 }, on: { value: 0 } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform float t, bad, on; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){ vec2 u = vUv; float ln = floor(u.y * 120.); u.x += (h(vec2(ln, floor(t * 24.))) - .5) * (.008 + .10 * bad * step(.72, h(vec2(floor(u.y * 9.), floor(t * 7.))))); u.y = fract(u.y + bad * .12 * sin(t * 1.7));
      vec3 c = texture2D(map, u).rgb * 3.4; c = c / (1. + c); float l = dot(c, vec3(.35, .5, .15)); l = pow(l, .72); float n = h(floor(vUv * vec2(160., 120.)) + floor(t * 25.) * 3.1);
      l = mix(l, n, .13 + .45 * bad); l *= .82 + .18 * sin(vUv.y * 754.); l += .05 * smoothstep(.06, .0, abs(fract(vUv.y + t * .11) - .5));
      vec2 q = vUv * 2. - 1.; float v = smoothstep(1.25, .35, length(q * vec2(.8, .85))); float gate = smoothstep(on * 1.02, on * 1.02 - .04, abs(q.y));
      gl_FragColor = vec4(vec3(.72, .95, .92) * l * v * 1.25 * gate + gate * (1. - on) * .8, 1.); }` });
export const target = () => new THREE.WebGLRenderTarget(320, 240, { type: THREE.HalfFloatType });
export function eye() {
  const c = new THREE.PerspectiveCamera(58, 4 / 3, 0.1, 20);
  c.position.set(0.18, 1.78, 2.25);
  c.lookAt(0, 0.82, -0.2);
  return c;
}
/** One picture. show: what is only there for the television; hide: what is not. */
export function take(rt, cam, { show = [], hide = [] } = {}) {
  const L = W.lights, l0 = L.spot.intensity, f0 = L.fill.intensity, was = [...show, ...hide].map((o) => [o, o.visible]);
  L.spot.intensity = 5; L.fill.intensity = 2;
  for (const o of show) o.visible = true;
  for (const o of hide) o.visible = false;
  const r = W.renderer;
  r.setRenderTarget(rt); r.render(W.scene, cam); r.setRenderTarget(null);
  for (const [o, v] of was) o.visible = v;
  L.spot.intensity = l0; L.fill.intensity = f0;
}

// the set in the corner, when it stays on by itself
let own = null;
/** on: it is running. Called every frame; it takes a picture only now and then, and only while it can be seen. */
const box = new THREE.Box3(), fr = new THREE.Frustum(), m4 = new THREE.Matrix4();
export function idle(P, on, dt) {
  const scr = P.tvScreen;
  if (!on) { if (own && scr.material === own.mat) scr.visible = false; return; }
  if (!own) {
    const rt = target(), who = M.figure("pedlar", { h: 1.86, finish: "paint", base: null, tint: 0xb8b0a6, shadow: false });
    who.userData.glow(0xa8b0b0, 0.34);
    who.visible = false;
    W.scene.add(who);
    own = { rt, mat: tube(rt), cam: eye(), who, next: 0, n: 0 };
    own.mat.uniforms.on.value = 1; own.mat.uniforms.bad.value = 0.12;
  }
  scr.material = own.mat; scr.visible = true;
  const u = own.mat.uniforms;
  u.t.value += G.reducedFlicker ? dt * 0.15 : dt;
  fr.setFromProjectionMatrix(m4.multiplyMatrices(W.camera.projectionMatrix, W.camera.matrixWorldInverse));
  if (!fr.intersectsBox(box.setFromObject(scr))) return;
  if ((own.next -= dt) > 0) { u.bad.value = 0.12 + 0.6 * Math.max(0, 1 - own.next / 0.25) + 0.5 * Math.max(0, (own.next - own.wait + 0.3) / 0.3); return; }
  own.next = own.wait = 4 + Math.random() * 5;
  // in the picture somebody is in the room. In the room nobody is
  const at = [[0.95, -1.75, -0.4], [-1.3, -1.2, 0.5], [0.62, -1.5, 0], [-0.98, -0.3, 0.6], [1.4, 0.5, -1.7]][own.n++ % 5];
  own.who.position.set(at[0], 0, at[1]); own.who.rotation.y = at[2];
  take(own.rt, own.cam, { show: [own.who, T.T.board], hide: [scr] });
}
