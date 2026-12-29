// Renderer, film pass, models, textures, rooms, lights, camera and timing.
import * as THREE from "three";
import { windowGlass } from "./rain.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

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

// ---------- renderer ----------
export let renderer, scene, camera, canvas;
let target, postScene, postCam, postMat, host;
export const lights = {};

export const rig = { pos: new THREE.Vector3(0, 1.32, 0.9), look: new THREE.Vector3(0, 0.74, -0.04), fov: 55, sway: true, manual: false, yaw: 0, pitch: 0, mouse: new THREE.Vector2() };

export function init(container) {
  host = container;
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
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
  postScene = new THREE.Scene();
  postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  postMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: target.texture }, res: { value: new THREE.Vector2(854, 480) }, time: { value: 0 }, black: { value: 0 }, exposure: { value: 1.15 }, eye: { value: 0 }, thin: { value: 0 }, blood: { value: 0 }, wood: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform vec2 res; uniform float time, black, exposure, eye, thin, blood, wood; varying vec2 vUv;
      float hash(vec2 p);
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){
        vec2 p = floor(vUv * res);
        vec2 off = (vUv - 0.5) * dot(vUv - 0.5, vUv - 0.5) * 0.006;
        vec3 c = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b) * exposure;
        c = clamp((c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14), 0.0, 1.0);
        c = pow(c, vec3(1.0/2.2));
        float l = dot(c, vec3(0.299,0.587,0.114));
        c = mix(c, l * vec3(1.12, 0.98, 0.78), 0.18);
        vec2 d = (vUv - 0.5) * vec2(1.05, 0.95);
        c *= 1.0 - smoothstep(0.36, 0.80, length(d)) * 0.72;
        // low Pulse: a dark red rim that beats
        float beat = pow(0.5 + 0.5 * sin(time * 5.2), 4.0);
        c = mix(c, vec3(0.34, 0.02, 0.015) * (0.8 + 0.5 * beat), clamp(smoothstep(0.24, 0.68, length(d)) * blood * (0.85 + 0.3 * beat), 0.0, 1.0));
        // the eye that was taken: the left of the view is gone, its edge wet
        if (eye > 0.0) {
          float beat = 0.5 + 0.5 * sin(time * 1.3);
          float wob = (noise(vec2(vUv.y * 5.0, time * 0.12)) - 0.5) * 0.09 + (noise(vec2(vUv.y * 17.0, 7.0 - time * 0.2)) - 0.5) * 0.03;
          float edge = mix(0.2, 0.045, thin) + wob + 0.006 * beat - 0.04 * pow(abs(vUv.y - 0.5) * 2.0, 2.0);
          float x = vUv.x - edge;
          // black, then a soft wet dark red, then the room
          float wet = smoothstep(-0.11, -0.015, x) * (1.0 - smoothstep(-0.015, 0.07, x));
          vec3 red = vec3(0.23, 0.02, 0.016) * (0.75 + 0.5 * noise(vUv * vec2(40.0, 9.0))) * (0.85 + 0.3 * beat);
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
          float g = q.x * 3.0 + noise(q * vec2(2.0, 5.0)) * 2.2;
          float ring = smoothstep(0.55, 1.0, sin(g * 17.0 + noise(q * vec2(6.0, 24.0)) * 3.0));
          vec3 oak = mix(vec3(0.36, 0.22, 0.1), vec3(0.17, 0.09, 0.035), ring) * (0.75 + 0.5 * noise(q * vec2(90.0, 6.0))) * (0.45 + 0.55 * (1.0 - smoothstep(0.55, 1.0, r)));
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
  postMat.uniforms.res.value.set(tw, th);
  camera.aspect = w / h;
  lens();
}
/** The lens follows rig.fov, wider on narrow windows so that the whole table stays in view. */
function lens() {
  const k = Math.max(1, 1.55 / camera.aspect);
  camera.fov = (2 * Math.atan(Math.tan((rig.fov * Math.PI) / 360) * k) * 180) / Math.PI;
  camera.updateProjectionMatrix();
}

const tmpLook = new THREE.Vector3();
function updateCamera() {
  const t = G.time;
  if (rig.fov !== rig.lens) { rig.lens = rig.fov; lens(); }
  camera.position.copy(rig.pos);
  if (rig.manual) {
    camera.rotation.set(rig.pitch, rig.yaw, 0, "YXZ");
    return;
  }
  tmpLook.copy(rig.look);
  if (rig.sway) {
    camera.position.y += Math.sin(t * 0.9) * 0.0035;
    camera.position.x += Math.sin(t * 0.43) * 0.0025;
    tmpLook.x += rig.mouse.x * 0.05;
    tmpLook.y += rig.mouse.y * 0.03;
  }
  camera.lookAt(tmpLook);
}

/** A full-screen picture drawn instead of the room (the opening's nights). Give it a material, or null. */
let backdrop = null;
export function setBackdrop(material) {
  if (!material) { backdrop = null; return; }
  const sc = new THREE.Scene();
  sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  backdrop = sc;
}
/** Compiles a full-screen picture before it is needed. */
export function warm(material) {
  const sc = new THREE.Scene();
  sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  return renderer.compileAsync(sc, postCam).catch(() => {});
}
export function render() {
  if (backdrop) {
    renderer.setRenderTarget(null);
    renderer.render(backdrop, postCam);
    return;
  }
  postMat.uniforms.time.value = G.time;
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCam);
}

/** Compiles the materials for the light of the events' sets while nothing else is going on. hide: what is away then. */
export function warmStage(hide) {
  const was = hide.map((o) => o.visible);
  renderer.compileAsync(scene, camera).catch(() => {}); // what is hidden now, in the ordinary light
  hide.forEach((o) => { o.visible = false; });
  lights.stage.visible = true;
  const p = renderer.compileAsync(scene, camera).catch(() => {});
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
  stage.castShadow = true;
  stage.shadow.mapSize.set(512, 512);
  stage.shadow.camera.near = 0.03;
  stage.shadow.bias = -0.002;
  stage.shadow.normalBias = 0.006;
  stage.shadow.radius = 3;
  stage.visible = false;
  scene.add(hemi, spot, spot.target, fill, cold, lantern, foe, foe.target, back, stage);
  Object.assign(lights, { hemi, spot, fill, cold, lantern, foe, back, stage });
  lights.glow = 0; lights.flick = 0; // the set's light, and how restless it is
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
    stage.intensity = lights.glow * (1 + r * (Math.sin(t * 9.1) * 0.1 + Math.sin(t * 23.7 + 1) * 0.07 + Math.sin(t * 4.3) * 0.08));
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
      if (i > 3 || e.name === "AbortError") throw e;
      await new Promise((r) => setTimeout(r, 200 * 2 ** i));
    }
  }
};
const texLoader = new THREE.TextureLoader();
function loadTexture(url) {
  const again = () => setTimeout(() => texLoader.load(url, (n) => { t.image = n.image; t.needsUpdate = true; }), 600);
  const t = texLoader.load(url, undefined, undefined, again);
  return t;
}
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
export const MODELS = ["round_wooden_table_01", "dining_chair_02", "WoodenChair_01", "Lantern_01", "GothicCabinet_01", "vintage_grandfather_clock_01", "Shelf_01", "fancy_picture_frame_01", "hanging_picture_frame_01", "GothicCommode_01", "handsaw_wood", "Television_01", "ClassicNightstand_01", "Rockingchair_01", "cassette_player", "GothicBed_01", "old_bed_frame", "ornate_mirror_01", "standing_picture_frame_01", "wooden_bookshelf_worn", "korean_public_payphone_01", "rusted_spade_01", "carved_wooden_plate", "brass_goblets", "ornate_medieval_dagger", "small_oil_can_01"];
const gltf = {};

export async function loadModels(onProgress) {
  const loader = new GLTFLoader();
  let done = 0;
  const queue = [...MODELS];
  const one = async (id) => {
    const url = asset(`models/${id}/${id}.gltf`);
    const g = await loader.loadAsync(url);
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.receiveShadow = true;
      if (o.material.transmission) o.material.transmission = 0;
      // the glass over a clock face loses its alpha in conversion and hides the hands
      if (/clock/.test(id) && /glass/i.test(o.material.name)) o.material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending });
    });
    gltf[id] = g.scene;
    onProgress?.(++done / MODELS.length);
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
  function door(axis, at, center, w, h, swing = 1) {
    const pivot = new THREE.Group();
    const leaf = box(w - 0.04, h - 0.02, 0.055, surface("dark_wooden_planks", 0x9a8068), 0, 0, 0, 1.2);
    leaf.position.set((w - 0.04) / 2, (h - 0.02) / 2, 0);
    leaf.castShadow = true;
    const knob = mesh(new THREE.SphereGeometry(0.035, 12, 8), plain(0x8a6a30, { metalness: 0.8, roughness: 0.35 }), w - 0.14, 1.0, 0.055);
    const knob2 = knob.clone(); knob2.position.z = -0.055;
    pivot.add(leaf, knob, knob2);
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

/** The window: water on cold glass, a lane behind it, now and then lightning. state: rain 0..1, beat, day, red */
function makeWindow() {
  const g = new THREE.Group();
  const state = { rain: 1, beat: 0, day: 0, red: 0, flash: 0 };
  const glass = windowGlass(), u = glass.uniforms;
  onFrame((dt) => {
    const falls = state.rain && (!state.beat || Math.sin(G.time * 4.2) > 0.2) ? 1 : 0;
    u.t.value += dt * falls;
    u.wind.value += dt * falls;
    u.amount.value += (state.rain - u.amount.value) * Math.min(1, dt * 1.5);
    u.day.value = state.day ? 1 : 0;
    u.red.value += (state.red - u.red.value) * Math.min(1, dt * 0.8);
    u.flash.value = state.flash;
  });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.2), glass);
  g.add(pane);
  const frame = surface("dark_wooden_planks", 0x6a5444);
  for (const [w, h, px, py] of [[1.02, 0.08, 0, 0.64], [1.08, 0.09, 0, -0.64], [0.08, 1.3, -0.47, 0], [0.08, 1.3, 0.47, 0], [0.04, 1.2, 0, 0], [0.86, 0.04, 0, 0]]) g.add(box(w, h, 0.07, frame, px, py, 0.02));
  g.state = state;
  return g;
}

function portraitTexture(stage) {
  return canvasTex(256, 192, (x) => {
    const bg = x.createRadialGradient(128, 80, 10, 128, 96, 170);
    bg.addColorStop(0, "#6b5637"); bg.addColorStop(1, "#1d150d");
    x.fillStyle = bg; x.fillRect(0, 0, 256, 192);
    if (stage >= 3) return;
    const s = stage === 0 ? 1 : 1.55, cx = 128, cy = stage === 0 ? 82 : 86;
    x.save(); x.translate(cx, cy); x.scale(s, s);
    x.fillStyle = "#15100c";
    x.beginPath(); x.moveTo(-58, 120); x.quadraticCurveTo(-42, 24, 0, 22); x.quadraticCurveTo(42, 24, 58, 120); x.fill();
    x.fillStyle = "#2b1d12"; x.beginPath(); x.ellipse(0, -10, 31, 36, 0, 0, 7); x.fill();
    if (stage < 2) {
      x.fillStyle = "#c7a981"; x.beginPath(); x.ellipse(0, -4, 21, 28, 0, 0, 7); x.fill();
      x.strokeStyle = "#3a2616"; x.lineWidth = 2;
      for (const dx of [-8, 8]) { x.beginPath(); x.arc(dx, -8, 4, 0.2, Math.PI - 0.2); x.stroke(); }
      x.beginPath(); x.moveTo(-6, 12); x.lineTo(6, 12); x.stroke();
    }
    x.restore();
  });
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

  const table = model("round_wooden_table_01", { max: 1.4 });
  // Worn varnish: without this the lamp shows as a bright blob in the middle of the table.
  table.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.roughnessMap = null; o.material.metalnessMap = null; o.material.metalness = 0; o.material.roughness = 0.82; o.material.color.set(0x8f7f74); } });
  const sy = 0.76 / table.userData.size.y;
  table.scale.y = sy;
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

  const portrait = model("fancy_picture_frame_01", { h: 0.52 });
  const canvasNode = portrait.getObjectByName("fancy_picture_frame_01_canvas");
  const portraitMats = [0, 1, 2, 3].map((i) => new THREE.MeshStandardMaterial({ map: portraitTexture(i), roughness: 0.8, emissive: 0xffffff, emissiveMap: portraitTexture(i), emissiveIntensity: 0.05 }));
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.4), portraitMats[0]);
  if (canvasNode) canvasNode.visible = false;
  pic.position.set(0, 0.26, 0.022);
  portrait.add(pic);
  P.portrait = b.put(portrait, 0.55, 1.36, -2.72, 0, false);
  P.setPortrait = (i) => { pic.material = portraitMats[i]; };

  P.picture = b.put(model("hanging_picture_frame_01", { h: 0.7 }), -2.5, 1.25, -1.75, Math.PI / 2, false);
  P.picture2 = b.put(model("ornate_mirror_01", { h: 0.7 }), 2.5, 1.2, 0.95, -Math.PI / 2, false);
  P.window = b.put(makeWindow(), 2.53, 1.55, -0.35, -Math.PI / 2, false);
  P.stand = b.put(model("ClassicNightstand_01", { h: 0.66 }), 2.28, 0, -1.65, -Math.PI / 2);
  P.tv = b.put(model("Television_01", { h: 0.42 }), 2.24, 0.66, -1.65, -1.2, false);
  const scr = canvasTex(128, 96, (x) => {
    x.fillStyle = "#1a2420"; x.fillRect(0, 0, 128, 96);
    x.fillStyle = "#6f8a80";
    x.beginPath(); x.ellipse(64, 66, 30, 15, 0, 0, 7); x.fill();
    for (const [cx, cy] of [[20, 52], [108, 52], [40, 32]]) { x.beginPath(); x.arc(cx, cy, 8, 0, 7); x.fill(); x.fillRect(cx - 9, cy + 8, 18, 20); }
    x.fillStyle = "#93ab9f"; x.beginPath(); x.arc(66, 92, 17, 0, 7); x.fill();
  });
  P.tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.362, 0.285), new THREE.MeshBasicMaterial({ map: scr }));
  P.tvScreen.position.set(-0.03, 0.24, 0.247);
  P.tvScreen.visible = false;
  P.tv.add(P.tvScreen);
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
  b.wall("z", end, -1.3, 0.7, plaster);
  const front = b.door("z", end + 0.08, -0.3, 1.1, 2.3, 1);
  R.front = front;
  for (const z of [-1.23, 0.63]) for (const [x0, x1] of [[end, z < 0 ? -5.3 : -6.3], [z < 0 ? -4.3 : -5.3, -2.65]]) b.add(box(x1 - x0, 0.95, 0.04, dark, (x0 + x1) / 2, 0.475, z, 1.4));

  R.commode = b.put(model("GothicCommode_01", { h: 0.92 }), -3.5, 0, 0.36, Math.PI);
  R.hallPicture = b.put(model("hanging_picture_frame_01", { h: 0.62 }), -6.9, 1.3, -1.22, 0, false);
  if (visit === 2) {
    for (let x = -7.9; x > end + 1.2; x -= 1.6) b.put(model("hanging_picture_frame_01", { h: 0.62 }), x, 1.3, x % 3.2 < -1.6 ? -1.22 : 0.62, x % 3.2 < -1.6 ? 0 : Math.PI, false);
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
