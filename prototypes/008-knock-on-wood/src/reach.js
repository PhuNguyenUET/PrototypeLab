// How the girl strikes: she doesn't move from her place. She raises her hands, the ground under one of yours goes black, and arms far too
// long come up out of it and close over it. ghost.js load() first.
import * as W from "./world.js";
import * as Ghost from "./ghost.js";

const { THREE, G } = W;
const ARMS = 5, LONG = 0.9;
const disc = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);

/** An arm bends along its own length, towards the side its palm is on, and most of all above the elbow; it never quite holds still.
 * out1: how much of it is above ground. low, curl: how much it bends below the elbow and above. */
function black(u, rim) {
  const m = new THREE.MeshBasicMaterial({ color: 0x020204, fog: false });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { rim: { value: rim } });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 arm; uniform float out1, low, curl, time; varying vec3 vN; varying vec3 vE;")
      .replace("#include <begin_vertex>", `float o = clamp(out1 * 1.25 - arm.y, 0., 1.), top = ${LONG.toFixed(2)} * o * arm.z, y = position.y - ${LONG.toFixed(2)} + top;
        float up = max(y, 0.), ya = min(up, 0.36), yb = up - ya, c = max(0.02, low + 0.25 * sin(arm.x)), d = max(0.03, curl + 0.3 * sin(arm.x * 2.)), a1 = c * ya, a = a1 + d * yb, sway = 0.022 * up * sin(time * 2.1 + up * 7. + arm.x);
        vec3 transformed = vec3((1. - cos(a1)) / c + (cos(a1) - cos(a)) / d + cos(a) * position.x, y > 0. ? sin(a1) / c + (sin(a) - sin(a1)) / d - sin(a) * position.x : y, position.z + sway);
        vec3 n0 = vec3(cos(a) * normal.x + sin(a) * normal.y, cos(a) * normal.y - sin(a) * normal.x, normal.z);`)
      .replace("#include <project_vertex>", "#include <project_vertex>\nvN = normalMatrix * mat3(instanceMatrix) * n0; vE = -mvPosition.xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 rim; varying vec3 vN; varying vec3 vE;")
      .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.rgb += rim * pow(1. - abs(dot(normalize(vN), normalize(vE))), 2.6);");
  };
  return m;
}
/** The black it comes out of: ragged at the edge, with fingers of its own that creep outwards. */
function hole(u) {
  const m = new THREE.MeshBasicMaterial({ color: 0x010102, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = position.xz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float open, time, seed; varying vec2 vP;").replace("#include <opaque_fragment>", `#include <opaque_fragment>
      { float a = atan(vP.y, vP.x), r = length(vP), e = 0.68 + 0.09 * sin(a * 5. + seed + time * 0.7) + 0.07 * sin(a * 9. - seed * 2. - time * 0.9) + 0.11 * pow(abs(sin(a * 3.5 + seed)), 6.);
        gl_FragColor.a = 0.97 * smoothstep(0., 0.16, e * open - r) * step(0.001, open); }`);
  };
  return m;
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
/** Arms for one of yours, h high, standing at `at` on the ground. k: from 0 to 1. */
export function reach(group, at, h, rim) {
  const u = { out1: { value: 0 }, low: { value: 0.8 }, curl: { value: 0.8 }, time: { value: 0 } }, w = { open: { value: 0 }, time: u.time, seed: { value: Math.random() * 6 } };
  const geo = Ghost.shape("arm").clone(), arms = new THREE.InstancedMesh(geo, black(u, rim), ARMS), pool = new THREE.Mesh(disc, hole(w)), own = new Float32Array(ARMS * 3), turn = Math.random() * 6;
  const s = h * 1.62, r = Math.max(0.3 * h, 0.036);
  for (let i = 0; i < ARMS; i++) {
    // none of them right in front, where they would hide it from you
    const a = Math.PI / 2 + 0.62 + (i / (ARMS - 1)) * (Math.PI * 2 - 1.24), big = s * (0.86 + 0.24 * Math.abs(Math.sin(turn + i * 2.4)));
    M4.compose(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r), Q.setFromAxisAngle(UP, Math.PI - a), new THREE.Vector3(big, big, big));
    arms.setMatrixAt(i, M4);
    own.set([turn + i * 1.9, 0.25 * Math.abs(Math.sin(turn * 3 + i * 1.7)), 1], i * 3);
  }
  geo.setAttribute("arm", new THREE.InstancedBufferAttribute(own, 3));
  arms.frustumCulled = false;
  const g = new THREE.Group();
  g.position.set(at.x, at.y + 0.0012, at.z);
  pool.scale.setScalar(r * 2.6);
  g.add(pool, arms);
  group.add(g);
  const off = W.onFrame(() => { u.time.value = G.time; });
  return {
    open(k) { w.open.value = k; },
    out(k) { u.out1.value = k; },
    /** Below 0 they stand open, at 1 they have it. */
    curl(k) { u.low.value = 0.8 - 0.35 * k; u.curl.value = 0.9 + 4.7 * k; },
    done() { off(); g.removeFromParent(); geo.dispose(); arms.material.dispose(); arms.dispose(); pool.material.dispose(); },
  };
}
