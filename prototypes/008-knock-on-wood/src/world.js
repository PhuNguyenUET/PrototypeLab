// Renderer, film pass, models, textures, rooms, lights, camera and timing.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as Air from "./air.js";
export const air = Air.air;

export { THREE };
const ROOT = new URL("../assets/", import.meta.url).href;
export const asset = (p) => ROOT + p;

// Opened from disk (thumbnail capture): fetch() cannot read file:, XMLHttpRequest can.
if (location.protocol === "file:") {
  const real = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = new URL(input.url || input, location.href).href;
    if (!url.startsWith("file:")) return real(input, init);
    return new Promise((res, rej) => {
      const x = new XMLHttpRequest();
      x.open("GET", url);
      x.responseType = "blob";
      x.onload = () => res(new Response(x.response, { status: 200 }));
      x.onerror = () => rej(new Error("cannot read " + url));
      x.send();
    });
  };
}

// ---------- timing ----------
export const G = { auto: false, reducedFlicker: false, sensitivity: 1, gen: 0, time: 0 };
const tweens = new Set();
const updates = new Set();
export const onFrame = (fn) => { updates.add(fn); return () => updates.delete(fn); };
const soon = (fn) => { const c = new MessageChannel(); c.port1.onmessage = fn; c.port2.postMessage(0); };
const linear = (k) => k;
export const ease = (k) => k * k * (3 - 2 * k);

/** Calls fn(0..1) over dur seconds. Never resolves if the flow was abandoned. */
export function tween(dur, fn, curve = ease) {
  const gen = G.gen;
  return new Promise((resolve) => {
    if (G.auto || dur <= 0) {
      soon(() => { if (gen !== G.gen) return; fn(1); resolve(); });
      return;
    }
    tweens.add({ t: 0, dur, fn, curve: curve || linear, resolve, gen });
  });
}
export const wait = (s) => tween(s, () => {}, linear);

function step(dt) {
  G.time += dt;
  for (const tw of [...tweens]) {
    if (tw.gen !== G.gen) { tweens.delete(tw); continue; }
    tw.t += dt;
    const k = Math.min(1, tw.t / tw.dur);
    tw.fn(tw.curve(k));
    if (k >= 1) { tweens.delete(tw); tw.resolve(); }
  }
  for (const fn of updates) fn(dt);
}

// ---------- no sparkles ----------
// Fine relief and small bright metal would flash in single pixels as the light moves. Where a surface turns within one pixel it is
// taken for as much rougher (after Tokuyoshi and Kaplanyan, "Improved geometric specular antialiasing"), and no highlight is brighter than white.
{
  const C = THREE.ShaderChunk, P = THREE.ShaderLib.physical;
  C.lights_physical_fragment = C.lights_physical_fragment.replace("material.roughness = min( material.roughness, 1.0 );", `
    { vec3 nx = dFdx( normal ), ny = dFdy( normal ); float turns = min( 0.6 * ( dot( nx, nx ) + dot( ny, ny ) ), 0.3 ), r2 = material.roughness * material.roughness; material.roughness = sqrt( sqrt( r2 * r2 + turns ) ); }
    material.roughness = min( material.roughness, 1.0 );`);
  P.fragmentShader = P.fragmentShader.replace("#include <transmission_fragment>", "{ float hot = max( totalSpecular.r, max( totalSpecular.g, totalSpecular.b ) ); if ( hot > 0.8 ) totalSpecular *= ( 0.8 + 0.4 * ( 1.0 - exp( ( 0.8 - hot ) * 2.5 ) ) ) / hot; }\n\t#include <transmission_fragment>");
}

// ---------- the shadows of lights that shine all round ----------
// three keeps them as a cube of depth. Some graphics cards give back old 8 x 8 blocks of such a cube: shadows with jagged edges, of things that
// stood somewhere else. Here the distance to the light is kept instead, as the colour of an ordinary picture, and compared by hand.
{
  const C = THREE.ShaderChunk, from = C.shadowmap_pars_fragment.indexOf("float getPointShadow( samplerCubeShadow"), to = C.shadowmap_pars_fragment.indexOf("#elif defined( SHADOWMAP_TYPE_BASIC )", from);
  C.shadowmap_pars_fragment = (C.shadowmap_pars_fragment.slice(0, from) + `float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
    float far = length( shadowCoord.xyz ), shadow = 1.0;
    if ( far > shadowCameraNear && far < shadowCameraFar ) {
      vec3 way = shadowCoord.xyz / far, side = normalize( cross( way, abs( way.x ) > abs( way.z ) ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 ) ) ), up = cross( way, side );
      // a hand's breadth away it gives way by a few millimetres, further off by more, as the picture gets coarser
      float at = ( far + shadowBias * ( 1.0 + 4.0 * far ) - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear ), wide = shadowRadius / shadowMapSize.x, turn = interleavedGradientNoise( gl_FragCoord.xy ) * PI2, sum = 0.0;
      for ( int i = 0; i < 12; i ++ ) { vec2 o = vogelDiskSample( i, 12, turn ) * wide; sum += step( at, textureCube( shadowMap, way + side * o.x + up * o.y ).r ); }
      shadow = sum / 12.0;
    }
    return mix( 1.0, shadow, shadowIntensity );
  }
  ` + C.shadowmap_pars_fragment.slice(to)).replace("uniform samplerCubeShadow pointShadowMap", "uniform samplerCube pointShadowMap");
}
const cubes = new WeakMap();
/** Gives such a light its shadow, n pixels to a side. Each size is made once and kept. */
export function roundShadow(light, n) {
  if (!cubes.has(light)) cubes.set(light, new Map());
  const own = cubes.get(light), exact = renderer.extensions.has("EXT_color_buffer_float");
  if (!own.has(n)) own.set(n, new THREE.WebGLCubeRenderTarget(n, { format: THREE.RedFormat, type: exact ? THREE.FloatType : THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }));
  light.castShadow = true;
  light.shadow.mapSize.set(n, n);
  light.shadow.map = own.get(n);
  light.shadow.camera.updateProjectionMatrix();
}

// ---------- renderer ----------
export let renderer, scene, camera, canvas;
let target, postScene, postCam, postMat, host;
export const lights = {};

export const rig = { pos: new THREE.Vector3(0, 1.32, 0.9), look: new THREE.Vector3(0, 0.74, -0.04), fov: 55, sway: true, manual: false, yaw: 0, pitch: 0, roll: 0, breath: 0, sink: 0, mouse: new THREE.Vector2() };

export function init(container) {
  host = container;
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.debug.checkShaderErrors = false; // asking for the errors makes everything wait for each shader; set it to true when writing one
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  canvas = renderer.domElement;
  canvas.className = "view";
  host.appendChild(canvas);
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030202);
  scene.fog = new THREE.FogExp2(0x030202, 0.13);
  camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.05, 40);
  camera.position.copy(rig.pos);

  target = new THREE.WebGLRenderTarget(1280, 720, { type: THREE.HalfFloatType, samples: 4 });
  target.depthTexture = new THREE.DepthTexture(1280, 720, THREE.UnsignedIntType);
  Air.init();
  postScene = new THREE.Scene();
  postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  postMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: target.texture }, tAir: { value: Air.texture() }, airy: { value: 1 }, res: { value: new THREE.Vector2(854, 480) }, time: { value: 0 }, black: { value: 0 }, exposure: { value: 1.15 }, eye: { value: 0 }, thin: { value: 0 }, blood: { value: 0 }, red: { value: 0 }, wood: { value: 0 }, mood: { value: 0 }, amt: { value: 0 }, deep: { value: 0 }, drain: { value: 0 }, tone: { value: new THREE.Vector3(1, 1, 1) }, cut: { value: null }, blink: { value: 0 }, sun: { value: new THREE.Vector2(0.5, 0.8) } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `
      uniform sampler2D tDiffuse, tAir; uniform float airy; uniform vec2 res; uniform float time, black, exposure, eye, thin, blood, red, wood, mood, amt, deep, drain; uniform vec3 tone; uniform sampler2D cut; uniform float blink; uniform vec2 sun; varying vec2 vUv;
      float hash(vec2 p);
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      bool is(float n){ return abs(mood - n) < 0.5; }
      vec3 pic(vec2 uv, vec2 off){ return vec3(texture2D(tDiffuse, uv + off).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - off).b); }
      // the looks of the great enemies (mood.js): shadows, and the light going
      vec3 seen(vec2 uv, vec2 off){
        float rim = smoothstep(0.22, 0.75, length(uv - 0.5)) * amt, water = is(8.0) ? 1.0 : 0.0; vec3 o = vec3(0.0);
        float under = water * amt * smoothstep(0.05, -0.05, uv.y - (0.03 + 0.24 * deep + 0.012 * sin(uv.x * 7.0 + time * 0.6))); // the Ferryman: it is rising
        uv += water * amt * (0.0008 + 0.0045 * under + 0.0016 * rim) * vec2(sin(uv.y * 27.0 + time * 0.8), cos(uv.x * 19.0 + time * 0.6));
        if (is(9.0)) { float a = (0.0009 + 0.0075 * rim + 0.002 * deep) * amt; for (int i = 0; i < 3; i++) { float f = float(i) * 2.0944; o += pic(uv + vec2(cos(f + time * 0.25), sin(f + time * 0.25)) * a * (0.88 + 0.12 * sin(time * (4.0 + float(i)) + f)), off) / 3.0; } } // the Choir: three who don't agree
        else o = pic(uv, off);
        return o * mix(vec3(1.0), vec3(0.24, 0.40, 0.38), under);
      }
      vec3 felt(vec3 c, vec2 uv){
        float l = dot(c, vec3(0.299, 0.587, 0.114)), flame = smoothstep(0.16, 0.42, c.r - c.b) * smoothstep(0.35, 0.8, l), wide = res.x / res.y, dark = 0.0;
        c = mix(c, l * tone, drain * (1.0 - 0.85 * flame));
        vec2 d = uv - 0.5; float r = length(d);
        if (is(2.0)) {                                   // the Sleeper: lids. They sink now and then, but only from above and below: the middle always stays clear
          float shut = amt * (0.06 + 0.02 * deep + 0.01 * sin(time * 0.27) + 0.05 * blink), lid = 0.5 - shut - 0.16 * d.x * d.x;
          dark = smoothstep(lid - 0.09, lid + 0.02, abs(d.y));
        } else if (is(3.0)) {                             // the Gamekeeper: boughs that close behind you
          float open = 0.42 - 0.13 * deep, side = uv.x < 0.5 ? uv.x : 1.0 - uv.x, y = uv.y + 0.006 * sin(time * 0.45 + uv.x * 6.0);
          float b1 = texture2D(cut, vec2(0.995 - side * 1.05, 0.30 + y * 0.70)).b, b2 = texture2D(cut, vec2(0.93 - side * 1.35, 0.42 + y * 0.58 + 0.006 * sin(time * 0.6))).b;
          float at = smoothstep(open, open - 0.17, side);
          c *= 1.0 - 0.72 * smoothstep(open + 0.08, 0.0, side) * amt;
          dark = max(b2 * at * 0.8, b1 * at);
        } else if (is(5.0)) {                             // Our Lady: a mourning veil
          vec2 q = vec2(d.x * wide, d.y) * 46.0; q += 0.9 * vec2(noise(uv * 5.0 + time * 0.04), noise(uv * 5.0 + 9.0));
          float hang = smoothstep(0.16 - 0.10 * deep, 0.56, max(abs(d.x) * 1.05, d.y + 0.10)), net = max(smoothstep(0.90, 0.99, abs(sin(q.x + q.y))), smoothstep(0.90, 0.99, abs(sin(q.x - q.y))));
          vec2 f = fract(q / 9.42) - 0.5; float rose = smoothstep(0.23, 0.19, length(f) * (1.0 + 0.22 * cos(atan(f.y, f.x) * 5.0)));
          dark = hang * (0.62 + 0.36 * max(net, rose * 0.8));
        } else if (is(10.0)) {                            // the Midwife: something warm and close
          float b = pow(0.5 + 0.5 * sin(time * 1.1), 6.0), k = 0.53 - 0.10 * deep - 0.022 * b + 0.03 * (noise(vec2(atan(d.y, d.x) * 2.5, time * 0.2)) - 0.5);
          float o = smoothstep(k - 0.20, k + 0.06, length(d * vec2(0.92, 1.18)));
          c = mix(c, vec3(0.060, 0.032, 0.017) * (0.6 + 0.8 * noise(uv * vec2(9.0, 26.0) + time * 0.03)) * (1.0 - 0.8 * smoothstep(k, k + 0.3, r)), o * amt * 0.94);
        } else if (is(6.0)) {                             // the Saint: one cold light from above, and nothing past it
          float s = 0.5 + 0.5 * sin(time * 0.35), h = length((uv - vec2(0.5, 0.80)) * vec2(wide * 0.62, 1.0));
          c = mix(c, 1.0 - (1.0 - c) * (1.0 - vec3(0.42, 0.42, 0.36) * exp(-h * h * 8.0)), amt * (0.30 + 0.10 * s + 0.25 * deep));
          dark = smoothstep(0.34 - 0.08 * deep, 0.95, h) * 0.80;
        } else if (is(8.0)) {
          dark = smoothstep(0.30, 0.80, r) * 0.55;
        }
        return mix(c, vec3(0.006, 0.005, 0.006), clamp(dark * amt, 0.0, 1.0));
      }
      void main(){
        vec2 p = floor(vUv * res);
        vec2 off = (vUv - 0.5) * dot(vUv - 0.5, vUv - 0.5) * 0.006;
        vec3 c = seen(vUv, off);
        // a point brighter than everything round it is a spark of the drawing, not a thing: it is brought down to what is round it
        if (mood < 0.5) {
          vec2 e = 1.0 / res; vec3 m = vec3(0.0);
          for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; m = max(m, texture2D(tDiffuse, vUv + e * 1.9 * vec2(cos(a), sin(a))).rgb); }
          c = min(c, m * 1.12 + 0.002);
        }
        // the clearing: the moon's light comes between the trunks towards you
        if (is(12.0)) {
          vec2 way = (sun - vUv) / 26.0, q = vUv + way * hash(p + fract(time)); vec3 s = vec3(0.0); float w = 1.0;
          for (int i = 0; i < 26; i++) { vec3 k = texture2D(tDiffuse, clamp(q, 0.001, 0.999)).rgb; vec2 in_ = smoothstep(vec2(-0.02), vec2(0.06), q) * smoothstep(vec2(1.02), vec2(0.94), q); s += max(k - 0.3, 0.0) * w * in_.x * in_.y; w *= 0.965; q += way; }
          c += min(s / 26.0, 0.5) * 0.7 * amt * smoothstep(1.1, 0.1, length((vUv - sun) * vec2(1.0, 0.8))) * (1.0 - smoothstep(0.1, 0.5, max(c.r, c.g)));
        }
        // corners and undersides, and what hangs in the light
        vec4 hang = texture2D(tAir, vUv);
        c = c * mix(1.0, hang.a, airy * (1.0 - smoothstep(0.45, 1.1, max(c.r, c.g)))) + hang.rgb * airy;
        c *= exposure;
        c = clamp((c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14), 0.0, 1.0);
        c = pow(c, vec3(1.0/2.2));
        float l = dot(c, vec3(0.299,0.587,0.114));
        c = mix(c, l * vec3(1.12, 0.98, 0.78), 0.18);
        vec2 d = (vUv - 0.5) * vec2(1.05, 0.95);
        c *= 1.0 - smoothstep(0.36, 0.80, length(d)) * 0.72;
        if (mood > 0.5) c = felt(c, vUv);
        // low Pulse: a dark red rim that beats
        float beat = pow(0.5 + 0.5 * sin(time * 5.2), 4.0);
        c = mix(c, vec3(0.34, 0.02, 0.015) * (0.8 + 0.5 * beat), clamp(smoothstep(0.24, 0.68, length(d)) * blood * (0.85 + 0.3 * beat), 0.0, 1.0));
        // everything goes red (losing)
        if (red > 0.0) c = mix(c, vec3(0.62, 0.022, 0.014) * (0.10 + 1.15 * dot(c, vec3(0.35, 0.5, 0.15))) * (1.0 - 0.55 * red * smoothstep(0.15, 0.75, length(d))), red);
        // the eye that was taken: the left of the view is gone
        if (eye > 0.0) {
          float beat = 0.5 + 0.5 * sin(time * 1.3);
          float wob = (noise(vec2(vUv.y * 5.0, time * 0.12)) - 0.5) * 0.09 + (noise(vec2(vUv.y * 17.0, 7.0 - time * 0.2)) - 0.5) * 0.03;
          float edge = mix(0.2, 0.045, thin) * max(eye, 1.0) + wob + 0.006 * beat - 0.04 * pow(abs(vUv.y - 0.5) * 2.0, 2.0);
          float x = vUv.x - edge;
          // black, then a soft dark, then the room
          float wet = smoothstep(-0.11, -0.015, x) * (1.0 - smoothstep(-0.015, 0.07, x));
          vec3 red = vec3(0.012, 0.008, 0.007) * (0.75 + 0.5 * noise(vUv * vec2(40.0, 9.0))) * (0.85 + 0.3 * beat);
          c = mix(c, red, clamp(wet * 1.1, 0.0, 0.92));
          c = mix(c, vec3(0.008, 0.001, 0.001), (1.0 - smoothstep(-0.12, 0.0, x)) * mix(1.0, 0.85, thin));
          // a few thin runs, creeping down, none the same
          for (int i = 0; i < 4; i++) {
            float n = float(i);
            float rx = edge * (0.82 + 0.07 * n) + (noise(vec2(vUv.y * 9.0, n * 3.1)) - 0.5) * 0.018 + 0.012 * sin(n * 5.0);
            float len = 0.18 + 0.5 * hash(vec2(n, 4.0));
            float top = 1.02 - len * (0.85 + 0.15 * sin(time * 0.07 + n));
            float d2 = abs(vUv.x - rx) - (vUv.y < top + 0.02 ? 0.0024 : 0.0);
            float run = (1.0 - smoothstep(0.0, 0.004, d2)) * smoothstep(top - 0.01, top + 0.03, vUv.y);
            c = mix(c, red * 1.25, run * 0.75 * (1.0 - thin));
          }
        }
        // turning to wood: grain comes in from the edges of what you see
        if (wood > 0.0) {
          vec2 q = vUv - 0.5; q.x *= res.x / res.y;
          float r = length(q / vec2(res.x / res.y, 1.0)) * 1.4;
          float creep = noise(q * 9.0) * 0.16 + noise(q * 31.0) * 0.06;
          float k = smoothstep(1.02 - wood * 0.72, 1.14 - wood * 0.72, r + creep);
          float g = q.x * 3.0 + noise(q * vec2(1.5, 1.1)) * 1.1 + noise(q * vec2(5.0, 2.2)) * 0.22;
          float ring = smoothstep(0.55, 1.0, sin(g * 30.0 + noise(q * vec2(9.0, 5.0)) * 1.6));
          vec3 oak = mix(vec3(0.2, 0.118, 0.055), vec3(0.115, 0.062, 0.028), ring) * (0.55 + 0.6 * noise(q * vec2(150.0, 7.0)) + 0.3 * noise(q * vec2(420.0, 16.0))) * (0.45 + 0.55 * (1.0 - smoothstep(0.55, 1.0, r)));
          c = mix(c, oak, k);
        }
        c += (hash(p + fract(time) * 71.0) - 0.5) * 0.026;
        gl_FragColor = vec4(c * (1.0 - black), 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));
  setupLights();
  new ResizeObserver(resize).observe(host);
  resize();
  let last = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.7, (now - last) / 1000);
    if (dt <= 0) return;
    last = now;
    step(dt);
    updateCamera(dt);
    render();
  };
  requestAnimationFrame(frame);
}

export const uniforms = () => postMat.uniforms;

function resize() {
  const w = Math.max(2, host.clientWidth), h = Math.max(2, host.clientHeight);
  renderer.setSize(w, h, false);
  // Full resolution, but never more than about 1080 lines: enough for the carving, kind to small machines.
  const th = Math.min(1080, Math.round(h * Math.min(devicePixelRatio || 1, 1.5)));
  const tw = Math.round((th * w) / h);
  target.setSize(tw, th);
  Air.size(tw, th);
  postMat.uniforms.res.value.set(tw, th);
  camera.aspect = w / h;
  lens();
}
/** The lens follows rig.fov, wider on narrow windows so that the whole table stays in view. */
function lens() {
  const k = Math.max(1, 1.55 / camera.aspect);
  camera.fov = (2 * Math.atan(Math.tan(((rig.fov + rig.breath) * Math.PI) / 360) * k) * 180) / Math.PI;
  camera.updateProjectionMatrix();
}

const tmpLook = new THREE.Vector3();
function updateCamera() {
  const t = G.time;
  if (rig.fov + rig.breath !== rig.lens) { rig.lens = rig.fov + rig.breath; lens(); }
  camera.position.copy(rig.pos);
  if (rig.manual) {
    camera.rotation.set(rig.pitch, rig.yaw, 0, "YXZ");
    rig.warp?.(camera); // a place that is not flat: where you are and which way is up
    rig.after?.(camera);
    return;
  }
  tmpLook.copy(rig.look);
  if (rig.sway) {
    camera.position.y += Math.sin(t * 0.9) * 0.0035;
    camera.position.x += Math.sin(t * 0.43) * 0.0025;
    tmpLook.x += rig.mouse.x * 0.05;
    tmpLook.y += rig.mouse.y * 0.03;
  }
  camera.position.y -= rig.sink;
  camera.lookAt(tmpLook);
  if (rig.roll) camera.rotateZ(rig.roll);
}

/** A full-screen picture drawn instead of the room (the opening's nights). Give it a material, or null. */
let backdrop = null;
export function setBackdrop(material) {
  if (!material) { backdrop = null; return; }
  const sc = new THREE.Scene();
  sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  backdrop = sc;
}
/** The picture is drawn into a target first, and a shader made for the screen would be the wrong one. */
function compile(...what) {
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  try { return renderer.compile(...what); } finally { renderer.setRenderTarget(was); }
}
/** Prepares the materials of a scene. three's own compileAsync never finishes when a set is thrown away in the meantime; this one always does. begun: what has been started already. */
export async function ready(sc, cam, begun = null) {
  let left = begun || [];
  if (!begun) try { left = [...compile(sc, cam)]; } catch { return; }
  const program = (m) => renderer.properties.get(m).currentProgram;
  const end = performance.now() + 8000;
  do {
    await new Promise((r) => setTimeout(r, 10));
    left = left.filter((m) => { const p = program(m); return p && !p.isReady(); });
  } while (left.length && performance.now() < end);
}
/** Compiles a full-screen picture before it is needed. */
export function warm(material) {
  const sc = new THREE.Scene();
  sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  return ready(sc, postCam);
}
export function render() {
  if (backdrop) {
    renderer.setRenderTarget(null);
    renderer.render(backdrop, postCam);
    return;
  }
  postMat.uniforms.time.value = G.time;
  // the mirrors and the water turn the shadows off for their own pictures: whatever goes wrong there, here they always follow their lights
  renderer.shadowMap.autoUpdate = true;
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  postMat.uniforms.airy.value = Air.air.k;
  if (Air.air.k > 0) Air.draw(renderer, scene, camera, target.depthTexture, G.time);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCam);
}

/** The same for things that aren't in sight yet, in the light there is now: a little in each frame, so that nothing stutters meanwhile. go(): still wanted? */
export async function readyLater(things, go) {
  const list = new Map(), begun = new Set();
  for (const o of things) o.traverse((m) => { if (m.material) for (const x of [m.material].flat()) list.set([x.uuid, m.receiveShadow, m.type, !!m.geometry?.attributes.color].join(), m); });
  for (const m of list.values()) {
    if (!go()) return;
    try { const kids = m.children; m.children = []; for (const x of compile(m, camera, scene)) begun.add(x); m.children = kids; } catch { /* then it is made when it is seen */ }
    await new Promise((r) => requestAnimationFrame(r));
  }
  await ready(null, null, [...begun]);
}
/** Compiles the materials for the light of the events' sets while nothing else is going on. hide: what is away then. */
export function warmStage(hide) {
  const was = hide.map((o) => o.visible);
  ready(scene, camera); // what is hidden now, in the ordinary light
  hide.forEach((o) => { o.visible = false; });
  lights.stage.visible = true;
  const p = ready(scene, camera);
  lights.stage.visible = false;
  hide.forEach((o, i) => { o.visible = was[i]; });
  return p;
}
/** Dev: milliseconds of GPU and CPU work per frame for the current view. */
export function bench(n = 120) {
  const gl = renderer.getContext(), px = new Uint8Array(4);
  render();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const t = performance.now();
  for (let i = 0; i < n; i++) render();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return { msPerFrame: +((performance.now() - t) / n).toFixed(2), calls: renderer.info.render.calls, size: [target.width, target.height] };
}

export function camTo(pos, look, dur = 0.7, fov = 55) {
  const f0 = rig.fov;
  const p0 = rig.pos.clone(), l0 = rig.look.clone();
  const p1 = new THREE.Vector3(...pos), l1 = new THREE.Vector3(...look);
  return tween(dur, (k) => { rig.pos.lerpVectors(p0, p1, k); rig.look.lerpVectors(l0, l1, k); rig.fov = f0 + (fov - f0) * k; });
}

/** Screen position of a world point in CSS pixels of the stage. */
const proj = new THREE.Vector3();
export function project(v) {
  camera.updateMatrixWorld();
  proj.copy(v).project(camera);
  return { x: ((proj.x + 1) / 2) * host.clientWidth, y: ((1 - proj.y) / 2) * host.clientHeight, behind: proj.z > 1 };
}

// ---------- lights ----------
function setupLights() {
  const hemi = new THREE.AmbientLight(0x4a3c30, 0.35);
  const spot = new THREE.SpotLight(0xffc68c, 3.7, 8, 1.15, 0.65, 1.6);
  spot.position.set(-0.3, 1.95, 0.25);
  spot.target.position.set(0.03, 0.76, -0.1);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.camera.near = 0.2;
  spot.shadow.camera.far = 6;
  spot.shadow.bias = -0.0006;
  spot.shadow.normalBias = 0.012;
  const fill = new THREE.PointLight(0xff9a45, 1.1, 7, 1.6);
  fill.position.set(-0.46, 1.06, -0.3);
  const cold = new THREE.PointLight(0x5a78a8, 2.2, 6, 1.6);
  cold.position.set(2.25, 1.75, -0.2);
  const lantern = new THREE.PointLight(0xffa552, 0, 9, 1.5);
  // Two small lights for a fight: one on their half, one behind it to cut the figures out of the dark.
  const foe = new THREE.SpotLight(0xffd2a0, 0, 3.4, 0.72, 0.85, 1.5);
  foe.position.set(0.4, 1.8, 0.5);
  foe.target.position.set(0, 0.86, -0.26);
  const back = new THREE.PointLight(0x86a6d4, 0, 1.8, 1.4);
  back.position.set(-0.5, 1.2, -0.72);
  // The light of an event's set: a fire, candles, a blade's cold gleam. Hidden (and free) unless a set stands.
  const stage = new THREE.PointLight(0xff8a30, 0, 4.5, 1.5);
  roundShadow(stage, 512);
  stage.shadow.camera.near = 0.03;
  stage.shadow.bias = -0.002;
  stage.shadow.normalBias = 0.006;
  stage.shadow.radius = 3;
  stage.visible = false;
  scene.add(hemi, spot, spot.target, fill, cold, lantern, foe, foe.target, back, stage);
  Object.assign(lights, { hemi, spot, fill, cold, lantern, foe, back, stage });
  lights.glow = 0; lights.flick = 0; lights.sink = 0; // the set's light, and how restless it is
  lights.fight = 0; // 0..1
  lights.base = { spot: 3.7, fill: 0.9, cold: 2.6, hemi: 0.35 };
  lights.level = 1; // the table lamp, 0..1
  onFrame(() => {
    const t = G.time;
    const f = G.reducedFlicker ? 1 : 1 + Math.sin(t * 2.3) * 0.035 + Math.sin(t * 5.7 + 1.3) * 0.022 + Math.sin(t * 11.9) * 0.012;
    spot.intensity = lights.base.spot * lights.level * f;
    fill.intensity = lights.base.fill * lights.level * f;
    foe.intensity = 2.6 * lights.fight * lights.level * f;
    back.intensity = 0.6 * lights.fight * lights.level;
    const r = G.reducedFlicker ? 0 : lights.flick;
    stage.intensity = lights.glow * (1 - lights.sink) * (1 + r * (Math.sin(t * 9.1) * 0.1 + Math.sin(t * 23.7 + 1) * 0.07 + Math.sin(t * 4.3) * 0.08));
    if (lights.lanternLevel) lantern.intensity = lights.lanternLevel * f;
    else lantern.intensity = 0;
  });
}

// ---------- textures and materials ----------
// Small local servers sometimes refuse a request while busy: models, their textures and sounds (all fetched) try again.
const fetchOnce = window.fetch.bind(window);
window.fetch = async (...a) => {
  for (let i = 0; ; i++) {
    try { return await fetchOnce(...a); } catch (e) {
      if (i > 5 || e.name === "AbortError") throw e;
      await new Promise((r) => setTimeout(r, 200 * 1.6 ** i));
    }
  }
};
const texLoader = new THREE.TextureLoader();
/** The same for pictures: every loader of three goes through this one. */
const loadOnce = THREE.ImageLoader.prototype.load;
THREE.ImageLoader.prototype.load = function (url, done, progress, failed) {
  let i = 0;
  const go = () => loadOnce.call(this, url, done, progress, (e) => { if (i > 5) failed?.(e); else setTimeout(go, 200 * 1.6 ** i++); });
  return go();
};
export const loadTexture = (url) => texLoader.load(url);
/** Resolves when these pictures (with their _diff, _nor and _arm) are there. */
export const texturesReady = (names) => Promise.all(names.flatMap((n) => [tex(n + "_diff", true), tex(n + "_nor"), tex(n + "_arm")]).map((t) => new Promise((done) => { let left = 200; const look = () => (t.image?.width || --left < 0 ? done() : setTimeout(look, 40)); look(); })));
const texCache = new Map();
export function tex(name, srgb = false) {
  if (!texCache.has(name)) {
    const t = loadTexture(asset(`textures/${name}.webp`));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    texCache.set(name, t);
  }
  return texCache.get(name);
}
const matCache = new Map();
export function surface(name, color = 0xffffff) {
  const key = name + color;
  if (!matCache.has(key)) {
    const arm = tex(name + "_arm");
    matCache.set(key, new THREE.MeshStandardMaterial({ map: tex(name + "_diff", true), normalMap: tex(name + "_nor"), roughnessMap: arm, color }));
  }
  return matCache.get(key);
}
export function plain(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...opts }));
  return matCache.get(key);
}
export function canvasTex(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function mesh(geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

/** A box whose texture coordinates follow its size in metres. */
export function box(w, h, d, mat, x = 0, y = 0, z = 0, tile = 1.6) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    const u = nx > 0.5 ? p.getZ(i) + z : p.getX(i) + x;
    const v = ny > 0.5 ? p.getZ(i) + z : p.getY(i) + y;
    uv.setXY(i, u / tile, v / tile);
  }
  return mesh(g, mat, x, y, z, false);
}

// ---------- models ----------
export const MODELS = ["gothic_table", "round_wooden_table_01", "dining_chair_02", "WoodenChair_01", "Lantern_01", "GothicCabinet_01", "vintage_grandfather_clock_01", "Shelf_01", "fancy_picture_frame_01", "hanging_picture_frame_01", "GothicCommode_01", "handsaw_wood", "Television_01", "ClassicNightstand_01", "Rockingchair_01", "cassette_player", "GothicBed_01", "old_bed_frame", "ornate_mirror_01", "standing_picture_frame_01", "wooden_bookshelf_worn", "korean_public_payphone_01", "rusted_spade_01", "carved_wooden_plate", "brass_goblets", "ornate_medieval_dagger", "small_oil_can_01", "fancy_picture_frame_02", "round_spectacles", "vintage_pocket_watch", "magnifying_glass_01"];
const gltf = {};

/** ids: only these, if they aren't there yet (a room of the house asks for its own). */
export async function loadModels(onProgress, ids = MODELS) {
  const loader = new GLTFLoader();
  let done = 0;
  const queue = ids.filter((id) => !gltf[id]);
  const one = async (id) => {
    const url = asset(`models/${id}/${id}.gltf`);
    const g = await loader.loadAsync(url);
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.receiveShadow = true;
      if (o.material.transmission) o.material.transmission = 0;
      // the glass over a clock face loses its alpha in conversion and hides the hands
      if (/clock/.test(id) && /glass/i.test(o.material.name)) o.material = new THREE.MeshPhysicalMaterial({ color: 0x000000, transparent: true, opacity: 0.08, depthWrite: false, roughness: 0.08, metalness: 0 });
      o.geometry.userData.keep = o.material.userData.keep = true; // copies share them
    });
    gltf[id] = g.scene;
    onProgress?.(++done / ids.length);
  };
  // A few at a time: small local servers refuse a flood of requests.
  await Promise.all([0, 1, 2].map(async () => { while (queue.length) await one(queue.shift()); }));
}

/**
 * A copy of a model, scaled to size and standing on y=0, centred on x/z.
 * opts: h (height) | max (largest side), node (child name), shadow, cut (fraction of height removed from below)
 */
export function model(id, opts = {}) {
  const src = opts.node ? gltf[id].getObjectByName(opts.node) : gltf[id];
  const obj = src.clone(true);
  if (opts.node) obj.position.set(0, 0, 0);
  const inner = new THREE.Group();
  inner.add(obj);
  const wrap = new THREE.Group();
  wrap.add(inner);
  wrap.updateMatrixWorld(true);
  let b = new THREE.Box3().setFromObject(inner);
  const size = b.getSize(new THREE.Vector3());
  const s = opts.h ? opts.h / size.y : opts.max ? opts.max / Math.max(size.x, size.y, size.z) : 1;
  inner.scale.setScalar(s);
  wrap.updateMatrixWorld(true);
  b = new THREE.Box3().setFromObject(inner);
  const c = b.getCenter(new THREE.Vector3());
  inner.position.set(-c.x, -b.min.y, -c.z);
  wrap.updateMatrixWorld(true);
  if (opts.cut) cutBelow(wrap, (b.max.y - b.min.y) * opts.cut);
  const shadow = opts.shadow !== false;
  wrap.traverse((o) => { if (o.isMesh) { o.castShadow = shadow && !o.material.transparent; o.receiveShadow = true; } });
  wrap.userData.size = b.getSize(new THREE.Vector3());
  return wrap;
}

function cutBelow(wrap, y) {
  const v = new THREE.Vector3();
  wrap.traverse((o) => {
    if (!o.isMesh) return;
    const src = o.geometry, pos = src.attributes.position;
    const idx = src.index ? src.index.array : [...Array(pos.count).keys()];
    const keep = [];
    for (let i = 0; i < idx.length; i += 3) {
      let ok = true;
      for (let j = 0; j < 3; j++) if (v.fromBufferAttribute(pos, idx[i + j]).applyMatrix4(o.matrixWorld).y < y) { ok = false; break; }
      if (ok) keep.push(idx[i], idx[i + 1], idx[i + 2]);
    }
    const g = new THREE.BufferGeometry();
    for (const k of Object.keys(src.attributes)) g.setAttribute(k, src.attributes[k]);
    g.setIndex(keep);
    g.computeBoundingSphere();
    o.geometry = g;
  });
}

// ---------- rooms ----------
const H = 2.7;
export const FRIEND_SEATS = {
  tobias: { pos: [-0.95, 0, 0.02], turn: Math.PI / 2 },
  ines: { pos: [0.95, 0, 0.02], turn: -Math.PI / 2 },
  wren: { pos: [-0.63, 0, -0.73], turn: Math.atan2(0.63, 0.73) },
};

const feeler = new THREE.Raycaster();
/** How high o is at x, z (o must already stand where it belongs, or be turned the way it will). */
export function heightAt(o, x, z) {
  o.updateMatrixWorld(true);
  feeler.camera = camera; feeler.far = 9; feeler.set(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0));
  return feeler.intersectObject(o, true)[0]?.point.y ?? 0;
}
/**
 * Moves a thing along dir (in its parent's space; default: down) until it touches what is there, or back out if it is stuck in it.
 * among: what it may touch (default: everything else its parent holds). Nothing near: it stays. key: the answer is kept under this
 * name, for what is built again the same way each time: looking for it takes long.
 */
// (the front door's are written down: feeling for them takes two seconds, and that is two seconds of the dark after a game)
const rested = new Map([["lock", 0.0419], ["nail0", 0.255], ["nail1", 0.264], ["nail2", 0.2455], ["nail3", 0.143]]);
export function rest(o, dir = [0, -1, 0], { far = 0.3, among = null, sink = 0.0012, key = null } = {}) {
  if (rested.has(key)) { o.position.addScaledVector(new THREE.Vector3(...dir).normalize(), rested.get(key)); return o; }
  let top = o;
  while (top.parent) top = top.parent;
  top.updateMatrixWorld(true);
  const d = new THREE.Vector3(...dir).applyQuaternion(o.parent.getWorldQuaternion(new THREE.Quaternion())).normalize(), v = new THREE.Vector3(), all = [];
  o.traverse((m) => { if (!m.isMesh || !m.visible) return; const p = m.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 5000)); for (let i = 0; i < p.count; i += step) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); all.push([v.dot(d), v.x, v.y, v.z]); } });
  if (!all.length) return o;
  all.sort((a, b) => b[0] - a[0]);
  const edge = all.filter((q) => q[0] > all[0][0] - 0.012), next = all.filter((q) => q[0] <= all[0][0] - 0.012 && q[0] > all[0][0] - 0.07), some = (l, n) => l.filter((_, i) => i % Math.max(1, Math.floor(l.length / n)) === 0).slice(0, n);
  const hit = [], what = among || o.parent.children.filter((c) => c !== o && c.visible), back = 0.08;
  let move = Infinity;
  feeler.camera = camera; feeler.far = far + back + 0.02;
  for (const [, x, y, z] of [...some(edge, 14), ...some(next, 10)]) {
    feeler.set(v.set(x, y, z).addScaledVector(d, -back), d);
    hit.length = 0;
    feeler.intersectObjects(what, true, hit);
    const h = hit.find((k) => k.object.isMesh && !k.object.isInstancedMesh && k.object.visible);
    if (h) move = Math.min(move, h.distance - back);
  }
  const by = move < far ? move + sink : 0;
  if (key) rested.set(key, by);
  if (by) o.position.addScaledVector(v.set(...dir).normalize(), by);
  return o;
}

function builder(group, colliders) {
  const add = (o) => { group.add(o); return o; };
  const solid = (x0, x1, z0, z1) => { const c = { x0, x1, z0, z1 }; colliders.push(c); return c; };
  const wallAt = (...a) => { solid(...a).wall = true; }; // walls also stop what can be reached
  /** A wall along x (at z) or along z (at x), with door openings. */
  function wall(axis, at, a0, a1, mat, openings = [], tile = 2.2) {
    let start = a0;
    const piece = (from, to, y0 = 0, y1 = H) => {
      if (to - from < 0.01) return;
      const len = to - from, mid = (from + to) / 2;
      add(axis === "x" ? box(len, y1 - y0, 0.1, mat, mid, (y0 + y1) / 2, at, tile) : box(0.1, y1 - y0, len, mat, at, (y0 + y1) / 2, mid, tile));
      if (y0 < 1) axis === "x" ? wallAt(from, to, at - 0.05, at + 0.05) : wallAt(at - 0.05, at + 0.05, from, to);
    };
    for (const o of openings.sort((p, q) => p.at - q.at)) {
      piece(start, o.at - o.w / 2);
      piece(o.at - o.w / 2, o.at + o.w / 2, o.h, H);
      start = o.at + o.w / 2;
    }
    piece(start, a1);
  }
  function floor(x0, x1, z0, z1) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    add(box(w, 0.1, d, surface("wood_floor_worn", 0xb8a898), cx, -0.05, cz, 1.8));
    add(box(w, 0.1, d, surface("worn_plaster_wall", 0x5a5048), cx, H + 0.05, cz, 2.5));
  }
  /** Stands a model on the floor (or at y), optionally as something to walk into. */
  function put(obj, x, y, z, ry = 0, hard = true) {
    obj.position.set(x, y, z);
    obj.rotation.y = ry;
    add(obj);
    if (hard) {
      obj.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(obj);
      solid(b.min.x + 0.04, b.max.x - 0.04, b.min.z + 0.04, b.max.z - 0.04);
    }
    return obj;
  }
  /** A plank door hinged at one side of an opening. */
  function door(axis, at, center, w, h, swing = 1, lever = false) {
    const pivot = new THREE.Group();
    if (lever && doorFront) {
      const f = doorFront(h + 0.3), c = { x0: at - 0.05, x1: at + 0.05, z0: center - w / 2, z1: center + w / 2 }, d = { pivot, collider: c, angle: 0, open: false, handle: f.handle, leaf: f.right };
      pivot.position.set(at + 0.05, 0, center);
      pivot.add(f.group);
      add(pivot);
      colliders.push(c);
      d.set = (angle) => { d.angle = angle; f.set(Math.min(1, angle / 1.5)); d.open = angle > 1; c.off = d.open; };
      return d;
    }
    if (doorLeaf) pivot.add(doorLeaf(w - 0.04, h - 0.02));
    const base = axis === "x" ? 0 : -Math.PI / 2;
    if (axis === "x") pivot.position.set(center - w / 2, 0, at);
    else pivot.position.set(at, 0, center - w / 2);
    pivot.rotation.y = base;
    add(pivot);
    const c = axis === "x" ? { x0: center - w / 2, x1: center + w / 2, z0: at - 0.05, z1: at + 0.05 } : { x0: at - 0.05, x1: at + 0.05, z0: center - w / 2, z1: center + w / 2 };
    colliders.push(c);
    const d = { pivot, collider: c, angle: 0, open: false };
    d.set = (angle) => { d.angle = angle; pivot.rotation.y = base + angle * swing; d.open = angle > 1; c.off = d.open; };
    return d;
  }
  return { add, solid, wall, floor, put, door };
}

/** box.js makes the doors (it needs this file first). */
let doorLeaf = null, doorFront = null;
export const doorsBy = (leaf, front) => { doorLeaf = leaf ?? doorLeaf; doorFront = front ?? doorFront; };

/** The window: water on cold glass, a lane behind it, now and then lightning. state: rain 0..1, beat, day, red */
let sash = null; // window.js needs this module, so it hands itself in
export const useWindow = (make) => { sash = make; };
export const makeWindow = (o) => sash(o);

/** A picture that lies on the bulging glass of a screen, inside its frame. at: x0, x1, y0, y1 of the glass, in the measures of the model itself. */
function onGlass(tv, [x0, x1, y0, y1], mat) {
  let body = null;
  tv.traverse((o) => { if (o.isMesh && !body) body = o; });
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0, 20, 16).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), p = g.attributes.position, look = new THREE.Raycaster(), probe = new THREE.Mesh(body.geometry, new THREE.MeshBasicMaterial());
  for (let i = 0; i < p.count; i++) {
    look.set(new THREE.Vector3(p.getX(i), p.getY(i), 1), new THREE.Vector3(0, 0, -1));
    p.setZ(i, (look.intersectObject(probe)[0]?.point.z ?? 0.172) + 0.0012);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  body.add(m);
  return m;
}
/** The room with the table. Built once. */
export function buildParlour() {
  const group = new THREE.Group(), colliders = [];
  const b = builder(group, colliders);
  const paper = surface("decrepit_wallpaper", 0xb0a090);
  b.floor(-2.6, 2.6, -2.8, 2.4);
  b.wall("x", -2.8, -2.65, 2.65, paper);
  b.wall("x", 2.4, -2.65, 2.65, paper);
  b.wall("z", 2.6, -2.8, 2.4, paper);
  b.wall("z", -2.6, -2.8, 2.4, paper, [{ at: -0.4, w: 1.0, h: 2.15 }]);
  for (const [w, d, x, z] of [[5.2, 0.04, 0, -2.72], [0.04, 5.2, 2.52, -0.2]]) b.add(box(w, 0.9, d, surface("wood_cabinet_worn_long", 0x8a7260), x, 0.45, z, 1.4));
  const P = { group, colliders };
  P.door = b.door("z", -2.6, -0.4, 1.0, 2.15, -1);

  const table = model("gothic_table"); // made to size: 0.768 to the panel, inside a rim 34 mm high
  // Worn varnish: without this the lamp shows as a bright blob in the middle of the table.
  table.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.metalnessMap = null; o.material.metalness = 0; o.material.roughnessMap = null; o.material.roughness = 0.74; if (o.name.endsWith("top")) { o.material.color.setRGB(1.42, 1.5, 1.42); o.material.normalScale.setScalar(1.8); } else o.material.color.setScalar(1.5); for (const t of [o.material.map, o.material.normalMap]) if (t) t.anisotropy = 16; } });
  P.table = b.put(table, 0, 0, 0, 0, false);
  b.solid(-0.62, 0.62, -0.62, 0.62);

  P.chairs = {};
  for (const [id, s] of Object.entries(FRIEND_SEATS)) {
    const chair = model("dining_chair_02", { h: 0.97 });
    const back = 0.07;
    P.chairs[id] = b.put(chair, s.pos[0] - Math.sin(s.turn) * back, 0, s.pos[2] - Math.cos(s.turn) * back, s.turn);
  }
  P.playerChair = b.put(model("dining_chair_02", { h: 0.97 }), 0, 0, 1.12, Math.PI);
  P.tall = b.put(model("WoodenChair_01", { h: 1.95 }), 0, 0, -1.45, 0);
  P.shelf = b.put(model("Shelf_01", { h: 2.0 }), -0.88, 0, -2.6, 0);
  P.cabinet = b.put(model("GothicCabinet_01", { h: 2.4 }), 1.62, 0, -2.38, 0);
  P.cabinetDoors = [1, 2, 3, 4].map((i) => P.cabinet.getObjectByName("GothicCabinet_01_door" + i));
  P.clock = b.put(model("vintage_grandfather_clock_01", { h: 2.15 }), -1.95, 0, -2.45, 0.35);
  P.hourHand = P.clock.getObjectByName("vintage_grandfather_clock_01_HourHand");
  P.minuteHand = P.clock.getObjectByName("vintage_grandfather_clock_01_MinuteHand");

  const portrait = model("fancy_picture_frame_02", { h: 0.52 });
  const canvasNode = portrait.getObjectByName("fancy_picture_frame_02_canvas");
  const painted = loadTexture(asset("textures/portrait.webp"));
  painted.colorSpace = THREE.SRGBColorSpace;
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.396, 0.504), new THREE.MeshStandardMaterial({ map: painted, roughness: 1, envMapIntensity: 0, emissive: 0xffffff, emissiveMap: painted, emissiveIntensity: 0.035 }));
  pic.userData.painted = true;
  pic.position.set(0, -0.004, 0.0098);
  canvasNode.parent.add(pic);
  canvasNode.visible = false;
  // gilding gone brown
  const frame = portrait.getObjectByName("fancy_picture_frame_02");
  frame.material = frame.material.clone();
  frame.material.color.set(0x8f7448);
  P.painted = painted;
  P.portrait = b.put(portrait, 0.585, 1.46, -2.72, 0, false);

  P.picture = b.put(model("hanging_picture_frame_01", { h: 0.7 }), -2.5, 1.25, -1.75, Math.PI / 2, false);
  P.picture2 = b.put(model("ornate_mirror_01", { h: 0.7 }), 2.5, 1.2, 0.95, -Math.PI / 2, false);
  rest(P.picture, [-1, 0, 0]); rest(P.picture2, [1, 0, 0]);
  P.window = b.put(makeWindow(), 2.548, 1.55, -0.35, -Math.PI / 2, false);
  P.stand = b.put(model("ClassicNightstand_01", { h: 0.66 }), 2.28, 0, -1.65, -Math.PI / 2);
  P.tv = b.put(model("Television_01", { h: 0.42 }), 2.24, 0.66, -1.65, -1.2, false);
  P.tvScreen = onGlass(P.tv, [-0.243, 0.128, 0.118, 0.403], new THREE.MeshBasicMaterial({ color: 0x050706 }) /* its picture: telly.js */);
  P.tvScreen.visible = false;
  P.rocking = b.put(model("Rockingchair_01", { h: 0.99 }), 1.95, 0, 1.65, -2.3);
  P.extraChair = b.put(model("dining_chair_02", { h: 0.97 }), -2.05, 0, -1.4, 1.2);
  P.extraChair.visible = false;

  // Footprints from the door towards the player's chair.
  const foot = canvasTex(64, 128, (x) => {
    x.clearRect(0, 0, 64, 128);
    x.fillStyle = "rgba(10,14,20,0.9)";
    x.beginPath(); x.ellipse(32, 46, 20, 34, 0, 0, 7); x.fill();
    x.beginPath(); x.ellipse(32, 104, 13, 17, 0, 0, 7); x.fill();
  });
  const footMat = new THREE.MeshStandardMaterial({ map: foot, transparent: true, roughness: 0.12, metalness: 0.4, depthWrite: false });
  P.prints = [...Array(7)].map((_, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.27), footMat);
    m.rotation.set(-Math.PI / 2, 0, -Math.PI / 2 - 0.2);
    m.position.set(-2.3 + i * 0.3, 0.004 + i * 0.0002, -0.42 + i * i * 0.028 + (i % 2) * 0.14);
    m.visible = false;
    group.add(m);
    return m;
  });
  const shade = canvasTex(128, 256, (x) => {
    x.filter = "blur(6px)";
    x.fillStyle = "#000";
    x.beginPath(); x.ellipse(64, 56, 25, 32, 0, 0, 7); x.fill();
    x.beginPath(); x.moveTo(8, 256); x.quadraticCurveTo(14, 96, 64, 94); x.quadraticCurveTo(114, 96, 120, 256); x.fill();
  });
  P.shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.5), new THREE.MeshBasicMaterial({ map: shade, transparent: true, opacity: 0.82, depthWrite: false }));
  P.shadow.position.set(-0.35, 1.4, -2.74);
  P.shadow.visible = false;
  group.add(P.shadow);
  return P;
}

/** The hall, bedroom and study. visit: 0 prologue, 1, 2. */
export function buildOuter(visit, longer = 0) {
  const group = new THREE.Group(), colliders = [];
  const b = builder(group, colliders);
  const plaster = surface("worn_plaster_wall", 0x93877a), paper = surface("decrepit_wallpaper", 0x968a80), dark = surface("wood_cabinet_worn_long", 0x9a7a62);
  const end = (visit === 2 ? -12.6 : -7.6) - longer;
  const R = { group, colliders, end, visit };

  b.floor(end, -2.65, -1.3, 0.7);
  b.wall("x", -1.3, end, -2.65, plaster, [{ at: -4.8, w: 1.0, h: 2.15 }]);
  b.wall("x", 0.7, end, -2.65, plaster, [{ at: -5.8, w: 1.0, h: 2.15 }]);
  b.wall("z", end, -1.3, 0.7, plaster, [{ at: -0.3, w: 0.96, h: 2.4 }]);
  const front = b.door("z", end + 0.08, -0.3, 1.1, 2.3, 1, true);
  R.front = front;
  for (const z of [-1.23, 0.63]) for (const [x0, x1] of [[end, z < 0 ? -5.3 : -6.3], [z < 0 ? -4.3 : -5.3, -2.65]]) b.add(box(x1 - x0, 0.95, 0.04, dark, (x0 + x1) / 2, 0.475, z, 1.4));

  R.commode = b.put(model("GothicCommode_01", { h: 0.92 }), -3.5, 0, 0.36, Math.PI);
  R.hallPicture = rest(b.put(model("hanging_picture_frame_01", { h: 0.62 }), -6.9, 1.3, -1.22, 0, false), [0, 0, -1]);
  if (visit === 2) {
    for (let x = -7.9; x > end + 1.2; x -= 1.6) rest(b.put(model("hanging_picture_frame_01", { h: 0.62 }), x, 1.3, x % 3.2 < -1.6 ? -1.22 : 0.62, x % 3.2 < -1.6 ? 0 : Math.PI, false), [0, 0, x % 3.2 < -1.6 ? -1 : 1]);
    R.phone = b.put(model("korean_public_payphone_01", { h: 0.72 }), end + 0.22, 0.9, 0.42, Math.PI / 2, false);
    R.phoneShelf = b.add(box(0.4, 0.9, 0.34, dark, end + 0.25, 0.45, 0.42));
    b.solid(end, end + 0.5, 0.2, 0.7);
  }

  // Bedroom
  b.floor(-6.8, -2.9, -5.0, -1.35);
  b.wall("x", -5.0, -6.8, -2.9, paper);
  b.wall("z", -6.8, -5.0, -1.3, paper);
  b.wall("z", -2.9, -5.0, -1.3, paper);
  R.bedDoor = b.door("x", -1.3, -4.8, 1.0, 2.15, 1);
  const up = visit === 2;
  const furn = (obj, x, z, ry, hard = true) => {
    b.put(obj, x, up ? H : 0, z, ry, hard && !up);
    if (up) { obj.rotation.set(Math.PI, ry, 0, "YXZ"); }
    return obj;
  };
  R.bed = furn(model("GothicBed_01", { h: 1.45 }), -6.0, -3.9, Math.PI / 2);
  R.oldBed = furn(model("old_bed_frame", { h: 1.2 }), -3.6, -4.1, 0);
  R.nightstand = furn(model("ClassicNightstand_01", { h: 0.66 }), -5.0, -4.65, 0);
  R.photo = b.add(model("standing_picture_frame_01", { h: 0.25 }));
  R.photo.position.set(-5.16, up ? H - 0.91 : 0.66, -4.6);
  if (up) R.photo.position.y = H - 0.66 - 0.25;
  if (up) R.photo.rotation.z = Math.PI, R.photo.position.y = H - 0.66;
  R.bedCommode = furn(model("GothicCommode_01", { h: 0.95 }), -3.3, -2.3, -Math.PI / 2);
  R.mirror = b.add(model("ornate_mirror_01", { h: 0.74 }));
  R.mirror.position.set(-6.72, 1.1, -2.2);
  R.mirror.rotation.y = Math.PI / 2;

  // Study
  b.floor(-7.4, -3.6, 0.75, 4.4);
  b.wall("x", 4.4, -7.4, -3.6, dark, [], 1.5);
  b.wall("z", -7.4, 0.7, 4.4, dark, [], 1.5);
  b.wall("z", -3.6, 0.7, 4.4, dark, [], 1.5);
  R.studyDoor = b.door("x", 0.7, -5.8, 1.0, 2.15, -1);
  R.bookshelf = b.put(model("wooden_bookshelf_worn", { h: 2.0 }), -6.9, 0, 4.02, Math.PI);
  R.bookshelf2 = b.put(model("wooden_bookshelf_worn", { h: 2.0 }), -4.1, 0, 4.02, Math.PI);
  R.desk = b.put(model("GothicCommode_01", { h: 0.85 }), -7.0, 0, 2.2, Math.PI / 2);
  R.studyChair = b.put(model("Rockingchair_01", { h: 0.99 }), -4.3, 0, 2.6, -2.0);
  R.cassette = b.add(model("cassette_player", { max: 0.26 }));
  R.cassette.position.set(-7.0, 0.86, 2.55);
  R.cassette.rotation.y = 1.3;
  rest(R.cassette);
  return R;
}

// ---------- lantern glass ----------
let glowTex = null;
/** Clear glass and a soft glow, so a lit lantern looks lit. Returns the glow sprite. */
export function lightLantern(lamp, size) {
  lamp.traverse((o) => {
    if (o.isMesh && /glass/i.test(o.name)) o.material = new THREE.MeshBasicMaterial({ color: 0xffa245, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending });
  });
  if (!glowTex) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    // falls off as a square, so the edge of the disc is never seen
    for (let i = 0; i <= 10; i++) { const r = i / 10, a = (1 - r) ** 3; g.addColorStop(r, `rgba(255,${Math.round(205 - 90 * r)},${Math.round(130 - 90 * r)},${(a * 0.62).toFixed(3)})`); }
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    glowTex = new THREE.CanvasTexture(c);
    glowTex.colorSpace = THREE.SRGBColorSpace;
  }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true }));
  glow.scale.setScalar(size);
  return glow;
}
