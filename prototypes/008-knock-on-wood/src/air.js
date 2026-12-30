// The air in the room: smoke and damp that hang in the light of whatever burns nearby, and the dark that gathers in corners, under
// things and between them. One small picture (at most 480 lines) worked out from how far away everything is, softened, and laid
// over the room in world.js.
import * as THREE from "three";

const MAX = 5, list = [], V = () => new THREE.Vector3();
let mat, soft, sc1, sc2, cam, a, b, seen = 0;
/** k: how much there is of all of it. thick: the smoke. dark: the corners. */
export const air = { k: 1, thick: 1, dark: 1 };
export const texture = () => b.texture;

export function init() {
  const half = () => new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, depthBuffer: false });
  a = half(); b = half();
  cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vertexShader = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const common = `
    varying vec2 vUv; uniform sampler2D tDepth; uniform vec2 px, clip, lens;
    float away(vec2 uv){ float z = texture2D(tDepth, uv).x * 2.0 - 1.0; return 2.0 * clip.x * clip.y / (clip.y + clip.x - z * (clip.y - clip.x)); }`;
  mat = new THREE.ShaderMaterial({
    uniforms: { tDepth: { value: null }, px: { value: new THREE.Vector2() }, clip: { value: new THREE.Vector2() }, lens: { value: new THREE.Vector2() }, world: { value: new THREE.Matrix4() }, time: { value: 0 }, thick: { value: 1 }, dark: { value: 1 }, n: { value: 0 },
      at: { value: Array.from({ length: MAX }, V) }, col: { value: Array.from({ length: MAX }, V) }, dir: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) } },
    vertexShader, depthTest: false, depthWrite: false,
    fragmentShader: `${common}
      uniform mat4 world; uniform float time, thick, dark; uniform int n; uniform vec3 at[${MAX}], col[${MAX}]; uniform vec4 dir[${MAX}];
      vec3 place(vec2 uv){ return vec3((uv * 2.0 - 1.0) * lens, -1.0) * away(uv); }
      float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        vec2 c4 = mod(floor(gl_FragCoord.xy), 4.0); float grain = fract(dot(c4, vec2(5.0, 11.0)) / 16.0 + 0.03);
        vec3 p = place(vUv); float d = -p.z;
        // the dark: how much of what is near stands in the way, from a finger's breadth to an arm's length
        vec3 dx = abs(away(vUv + vec2(px.x, 0.0)) - d) < abs(away(vUv - vec2(px.x, 0.0)) - d) ? place(vUv + vec2(px.x, 0.0)) - p : p - place(vUv - vec2(px.x, 0.0));
        vec3 dy = abs(away(vUv + vec2(0.0, px.y)) - d) < abs(away(vUv - vec2(0.0, px.y)) - d) ? place(vUv + vec2(0.0, px.y)) - p : p - place(vUv - vec2(0.0, px.y));
        vec3 nor = normalize(cross(dx, dy)); float shut = 0.0;
        for (int i = 0; i < 14; i++) {
          float f = (float(i) + grain) / 14.0, ang = (float(i) + grain) * 2.39996, r = mix(0.012, 0.55, f * f);
          vec2 uv = vUv + vec2(cos(ang), sin(ang)) * r / lens / d * 0.5;
          if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) continue;
          vec3 v = place(uv) - p; float l2 = dot(v, v);
          shut += max(0.0, dot(v, nor) / sqrt(l2 + 1e-6) - 0.12) * smoothstep(r * 2.4, r * 0.7, sqrt(l2)) ;
        }
        float open = pow(clamp(1.0 - shut / 14.0 * 1.9, 0.0, 1.0), 1.5);
        // the smoke: a few steps along what you see
        float far = min(length(p), 7.0), step_ = far / 9.0; vec3 ray = normalize(p), sum = vec3(0.0);
        for (int i = 0; i < 9; i++) {
          float t = (float(i) + grain) * step_;
          vec3 w = (world * vec4(ray * t, 1.0)).xyz, q = w * 1.7 + vec3(time * 0.035, -time * 0.05, time * 0.02);
          float dens = smoothstep(0.28, 0.85, noise(q) * 0.62 + noise(q * 2.7 + 5.0) * 0.38) * 1.5 + 0.12;
          vec3 lit = vec3(0.0);
          for (int j = 0; j < ${MAX}; j++) {
            if (j >= n) break;
            vec3 to = at[j] - w; float l2 = dot(to, to), k = 1.0 / (l2 + 0.3);
            if (dir[j].w > -1.0) k *= smoothstep(dir[j].w, mix(dir[j].w, 1.0, 0.7), dot(-to / sqrt(l2 + 1e-5), dir[j].xyz));
            lit += col[j] * k;
          }
          sum += lit * dens * step_ * smoothstep(0.05, 0.6, t);
        }
        sum = 0.0065 * thick * sum;
        gl_FragColor = vec4(sum / (1.0 + max(sum.r, max(sum.g, sum.b)) * 2.2), mix(1.0, open, dark));
      }`,
  });
  // the pattern of the steps is 4 by 4, so a mean over 4 by 4 takes it away; nothing is carried over an edge
  soft = new THREE.ShaderMaterial({
    uniforms: { t: { value: a.texture }, tDepth: { value: null }, px: { value: new THREE.Vector2() }, clip: { value: new THREE.Vector2() }, lens: { value: new THREE.Vector2(1, 1) } },
    vertexShader, depthTest: false, depthWrite: false,
    fragmentShader: `${common} uniform sampler2D t;
      void main(){ float d = away(vUv), w = 0.0; vec4 s = vec4(0.0); vec3 g = vec3(0.0);
        for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) { vec2 uv = vUv + (vec2(float(x), float(y)) - 1.5) * px; vec4 c = texture2D(t, uv); float k = 1e-3 + smoothstep(0.06, 0.0, abs(away(uv) - d) / d); s += c * k; g += c.rgb; w += k; }
        s /= w; gl_FragColor = vec4(g / 16.0, s.a); }`,
  });
  const quad = (m) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); return s; };
  sc1 = quad(mat); sc2 = quad(soft);
}
export function size(w, h) {
  const y = Math.min(480, Math.round(h / 2)), x = Math.round((y * w) / h);
  for (const t of [a, b]) t.setSize(x, y);
  for (const m of [mat, soft]) m.uniforms.px.value.set(1 / x, 1 / y);
}

const pos = V(), to = V(), shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
/** depth: the room's, from the same picture. now: the time. */
export function draw(renderer, scene, camera, depth, now) {
  if (now - seen > 0.6 || now < seen) { seen = now; list.length = 0; scene.traverse((o) => { if (o.isPointLight || o.isSpotLight) list.push(o); }); }
  const u = mat.uniforms, best = [];
  for (const l of list) {
    if (!(l.intensity > 0.02) || l.userData.clear || !shown(l)) continue;
    l.getWorldPosition(pos);
    const k = l.intensity / (0.6 + pos.distanceToSquared(camera.position));
    best.push([k, l]);
  }
  best.sort((x, y) => y[0] - x[0]);
  u.n.value = Math.min(MAX, best.length);
  for (let i = 0; i < u.n.value; i++) {
    const l = best[i][1];
    l.getWorldPosition(u.at.value[i]);
    u.col.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(Math.min(5, l.intensity) * (l.userData.air ?? 1));
    if (l.isSpotLight) { l.target.getWorldPosition(to).sub(u.at.value[i]).normalize(); u.dir.value[i].set(to.x, to.y, to.z, Math.cos(l.angle)); } else u.dir.value[i].set(0, 0, 0, -2);
  }
  const y = Math.tan((camera.fov * Math.PI) / 360);
  for (const m of [mat, soft]) { m.uniforms.tDepth.value = depth; m.uniforms.clip.value.set(camera.near, camera.far); }
  u.lens.value.set(y * camera.aspect, y);
  u.world.value.copy(camera.matrixWorld);
  u.time.value = now; u.thick.value = air.thick; u.dark.value = air.dark;
  renderer.setRenderTarget(a); renderer.render(sc1, cam);
  renderer.setRenderTarget(b); renderer.render(sc2, cam);
}
