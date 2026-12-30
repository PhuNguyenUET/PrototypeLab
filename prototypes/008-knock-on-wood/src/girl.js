// Nobody sits in the tall chair. But when it lightens there is the shadow of a girl on the floor beside it, sitting quite
// still; and now and then, for as long as the light lasts, there is the girl.
import * as W from "./world.js";
import * as People from "./people.js";

const { THREE, G } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** How bright a flash is, t seconds into it: several short beats that don't quite make up their mind. 0 from END on. */
export const END = 1.5;
/** For checks: how fast a flash goes by. */
export const pace = { k: 1 };
const BEATS = [[0, 1, 16], [0.13, 0.55, 22], [0.24, 0.9, 13], [0.46, 0.42, 26], [0.6, 0.75, 4.2]];
export function flicker(t) {
  if (t < 0 || t > END) return 0;
  if (G.reducedFlicker) return 0.3 * Math.sin((t / END) * Math.PI);
  let k = 0;
  for (const [at, how, fast] of BEATS) if (t >= at) k = Math.max(k, how * Math.exp(-(t - at) * fast));
  return k * Math.min(1, (END - t) * 4);
}
/** She sits at (x, 0, z), all shadow. there(k): how much of her there is. */
export async function sitting(z = -1.38) {
  await People.load(["wren"]);
  const p = await People.person("wren", "sit", 6.6), rough = People.finer(p), back = People.shadowed(p, { soft: 0.12 });
  p.root.position.set(0, 0.06, z);
  p.root.scale.setScalar(1.12);
  p.calm = p.energy = 0;
  return { p, root: p.root, there: (k) => { back.there.value = k; p.root.visible = k > 0.01; }, dispose: () => { back(); rough(); p.dispose(); } };
}
/** The shadow that she and the chair throw on the floor when it lightens in the hall. Seen from the light once, then only shown. */
export const FROM = V(-1.75, 2.5, -2.25);
export async function onTheFloor(P, from = FROM) {
  const g = await sitting(), s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(46, 1, 0.1, 9), rt = new THREE.WebGLRenderTarget(1024, 1024, { samples: 4 }), chair = P.tall.clone();
  s.background = new THREE.Color(0xffffff);
  s.overrideMaterial = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  chair.visible = true;
  s.add(chair, g.root);
  g.there(1); g.p.update(0.016, true);
  cam.position.copy(from); cam.lookAt(0, 0.75, -1.4); cam.updateMatrixWorld();
  const r = W.renderer, was = r.getRenderTarget();
  r.setRenderTarget(rt); r.clear(); r.render(s, cam); r.setRenderTarget(was);
  s.overrideMaterial.dispose(); g.root.removeFromParent(); g.dispose();
  const u = { seen: { value: rt.texture }, light: { value: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse) }, there: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.6).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: "uniform mat4 light; varying vec4 vL; varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vL = light * w; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform sampler2D seen; uniform float there; varying vec4 vL; varying vec3 vW;
      void main(){ vec2 c = vL.xy / vL.w * .5 + .5; float far = clamp(length(vW.xz - vec2(0., -1.4)) / 2.2, 0., 1.), r = mix(.0012, .0065, far), a = 0.;
        for (int i = 0; i < 16; i++) { float t = float(i) * 2.4, d = sqrt(float(i) / 15.) * r; a += 1. - texture2D(seen, c + vec2(cos(t), sin(t)) * d).r; }
        a = a / 16. * step(0., min(c.x, c.y)) * step(max(c.x, c.y), 1.);
        gl_FragColor = vec4(0., 0., .002, a * there * mix(.97, .82, far)); }` }));
  m.position.set(0.95, 0.009, -0.75);
  m.renderOrder = 2;
  m.visible = false;
  m.userData.there = (k) => { u.there.value = k; m.visible = k > 0.01; };
  return m;
}
