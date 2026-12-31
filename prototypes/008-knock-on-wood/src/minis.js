// Figures, heads and boards: loading, wood and paint, turned bases, splitting in two.
import { loadTexture, G } from "./world.js";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { PATHS } from "./paths.js";
import { drawIcon } from "./icons.js";

const ROOT = new URL("../assets/", import.meta.url).href;
export const ROLE_MINIS = ["guard", "wizard", "hunter", "priest", "brute", "knight", "gambler", "soldier", "doctor", "shield", "mourner", "minstrel", "spear", "chieftain", "abbess", "headsman", "monk", "you"];
export const HEAD_MINIS = ["skull", "goatskull", "deerskull", "dollhead"];
export const FOE_MINIS = ["hare", "boar", "owl", "sheep", "wolf", "effigy", "deer", "hound", "thinker", "antler", "cat", "gargoyle", "nutcracker", "doll", "daughter", "flagman", "lady", "saint",
  "horned", "highlander", "eagle", "lioness", "howl", "urchin", "weaver", "reaper", "mouths", "midwife", "carver", "host", "risen",
  "goatman", "rootling", "troll", "watchcap", "deserter", "shroud", "warden", "anubis", "beast", "tallow", "golem", "longdoll", "demon", "bull", "gorgon", "skipper", "grub", "mantis", "watcher", "throat", "zombie"];
export const SCENERY = ["oldtree", "deadtree", "stump", "mushroom", "well", "chapel", "angel", "grave1", "grave2", "grave3", "grave4", "coffin", "teddy", "boat", "lighthouse", "drowned"];
export const PEOPLE = ["hand", "neighbour", "pedlar"];
export const PROPS = ["instruments", "candles", "campfire", "ironpliers", "olddoll"]; // for the events' sets
const PARTS = ["blade", "logs", "low", "mid", "tall", "clamp", "clamp2", "scalpel", "shears", "snips", "tweezers", "tweezers2"];
export const ALL = [...ROLE_MINIS, ...HEAD_MINIS, ...FOE_MINIS, ...SCENERY, ...PEOPLE, ...PROPS];
// Models that look sideways, turned to face +z.
const ON_FEET = ["monk", "gambler", "knight", "abbess", "mourner"];
const YAW = { sheep: -0.5, deer: -0.9, hare: 0.7, horned: 0.9, flagman: 0.4 };

const lib = {}; // name -> { body: geometry, head?: geometry, neck?, r?, h? }
export async function load(names = ALL, onProgress) {
  const loader = new GLTFLoader(), queue = names.filter((n) => !lib[n]), total = queue.length || 1;
  let done = 0;
  const one = async (n) => {
    const g = await loader.loadAsync(`${ROOT}minis/${n}.glb`), e = {};
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      const isHead = o.name === "head", geo = o.geometry;
      const m = new THREE.Matrix4().makeScale(o.scale.x, o.scale.y, o.scale.z);
      const src = geo.attributes.position, pos = new Float32Array(src.count * 3), v = new THREE.Vector3();
      for (let i = 0; i < src.count; i++) v.fromBufferAttribute(src, i).applyMatrix4(m).toArray(pos, i * 3);
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      if (PARTS.includes(o.name)) { (e.parts ??= {})[o.name] = { geo, at: o.position.clone() }; return; }
      e[isHead ? "head" : "body"] = geo;
      if (!isHead && o.userData.neck) Object.assign(e, { neck: new THREE.Vector3(...o.userData.neck), r: o.userData.r, h: o.userData.h });
    });
    // whatever has its middle at 0 is set on its foot, so that nothing stands half in the table
    if (e.body && !e.neck && !e.head && !e.parts && e.body.boundingBox.min.y < -0.012) { e.body.translate(0, -e.body.boundingBox.min.y, 0); e.body.computeBoundingBox(); e.body.computeBoundingSphere(); }
    // what a cape or a staff draws to one side stands on its feet, in the middle of its base
    if (ON_FEET.includes(n)) {
      const p = e.body.attributes.position, b = new THREE.Box3(), v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) if (v.fromBufferAttribute(p, i).y < 0.06) b.expandByPoint(v);
      b.getCenter(v);
      e.body.translate(-v.x, 0, -v.z); e.body.computeBoundingBox(); e.body.computeBoundingSphere();
      e.neck.x -= v.x; e.neck.z -= v.z;
    }
    const q = e.body?.attributes.position, d = [];
    if (q) for (let i = 0; i < q.count; i += 3) if (q.getY(i) < 0.12) d.push(Math.hypot(q.getX(i), q.getZ(i)));
    d.sort((a, b) => a - b);
    e.foot = d.length ? d[Math.floor(d.length * 0.97)] : 0.3;
    lib[n] = e;
    onProgress?.(++done / total);
  };
  await Promise.all([0, 1, 2, 3].map(async () => { while (queue.length) await one(queue.shift()); }));
}
export const ready = (n) => !!lib[n];

// ---------- material ----------
// One shader. wood: 1 keeps only the light and dark of the paint and draws grain; 0 shows the paint. tint multiplies.
const GLSL_NOISE = `
  float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
  float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
const WOODS = { // dark and light grain
  oak: [[0.27, 0.135, 0.06], [0.46, 0.26, 0.125]], pale: [[0.4, 0.25, 0.13], [0.62, 0.43, 0.25]], ebony: [[0.035, 0.026, 0.022], [0.1, 0.075, 0.06]],
};
const DRIFT = { value: 0 };
export function material({ wood = 1, kind = "oak", tint = 0xffffff, rough = 0.62 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: rough, side: THREE.DoubleSide });
  const u = { uWood: { value: wood }, uA: { value: new THREE.Vector3(...WOODS[kind][0]) }, uB: { value: new THREE.Vector3(...WOODS[kind][1]) }, uTint: { value: new THREE.Color(tint) },
    uRim: { value: new THREE.Color(0x000000) }, uCut: { value: 0 }, uDust: { value: 0 }, uFoot: { value: 0 }, uTall: { value: 1 }, uEmber: { value: new THREE.Color(0x000000) }, uSeed: { value: Math.random() * 40 }, uGrain: { value: 1 }, uSeam: { value: 0 }, uGhost: { value: 0 }, uDrift: DRIFT };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 _paint; varying vec4 vPaint; varying vec3 vObj; varying float vWY;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPaint=_paint; vObj=position; vWY=(modelMatrix*vec4(position,1.)).y;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec4 vPaint; varying vec3 vObj; varying float vWY; uniform float uWood, uCut, uDust, uSeed, uFoot, uTall, uGrain, uSeam, uGhost, uDrift; uniform vec3 uA, uB, uTint, uRim, uEmber;${GLSL_NOISE}`)
      .replace("#include <color_fragment>", `
      float split = vObj.x + (n3(vec3(uSeed, vObj.y * 9., vObj.z * 5.)) - .5) * .11 + (n3(vec3(vObj.z * 26., vObj.y * 34., uSeed)) - .5) * .03;
      if (uCut != 0. && split * uCut < 0.) discard;
      vec3 paint = pow(max(vPaint.rgb, vec3(0.)), vec3(2.2)); float lum = dot(paint, vec3(.3,.59,.11));
      vec3 q = vObj + vec3(n3(vObj * 5. + uSeed) * .05);
      float g = .5 + .5 * sin((q.x * 1.0 + q.z * .7) * 95. + n3(vec3(q.x * 9., q.y * 2.2, q.z * 9.)) * 7.);
      g = mix(g, n3(vec3(q.x * 130., q.y * 5., q.z * 130.)), .45);
      vec3 wd = mix(uA, uB, g) * (.5 + 1.35 * lum);
      vec3 col = mix(paint, wd, uWood) * uTint;
      float ao = clamp(vPaint.a, 0., 1.); col *= mix(.10, 1.2, pow(ao, 1.6));
      // it was in two, and has been put together again: the colour has gone, and there is a dark wet line where it split
      if (uSeam > 0.) { col = mix(col, vec3(dot(col, vec3(.3,.59,.11))) * vec3(.78, .86, .84), .72); float glue = abs(split + .004) + (n3(vObj * 60.) - .5) * .012; col = mix(vec3(.16, .008, .006), col, smoothstep(.007, .017, glue)); }
      if (uCut != 0. && !gl_FrontFacing) col = vec3(.062, .021, .014) * (.6 + .6 * n3(vObj * 40.));
      if (uCut != 0. && abs(split) < .012) col = mix(vec3(.085, .024, .015), col, .25);
      // going to dust: cracks climb from the foot, the colour goes, then it is eaten from the top down
      float ember = 0.;
      if (uDust > 0.) {
        float hN = (vWY - uFoot) / uTall, grit = n3(vObj * 21. * uGrain + uSeed) * .65 + n3(vObj * 70. * uGrain) * .35;
        float front = 1.2 - max(0., uDust - .35) * 2.1, hh = hN + (grit - .5) * .34;
        if (hh > front) discard;
        float grey = dot(col, vec3(.3, .59, .11));
        col = mix(col, vec3(grey * .9 + .02), clamp(uDust * 3.2 - .2, 0., 1.));
        float crack = abs(n3(vObj * 9. + uSeed) - .5) + abs(n3(vObj * 27.) - .5) * .35;
        if (hN < uDust * 3.2 + (grit - .5) * .2 && crack < .055) col *= .08;
        ember = smoothstep(front - .12, front, hh) * step(.36, uDust);
      }
      // Hidden: hardly any colour of its own left
      if (uGhost > 0.) col = mix(col, vec3(dot(col, vec3(.3,.59,.11)) * 1.5 + .02) * vec3(.74, .92, 1.08), uGhost * .85);
      diffuseColor.rgb = col;`)
      // and thin, but for its edge; what is left of it drifts a little, like breath on glass
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>
      if (uGhost > 0.) {
        float edge = pow(clamp(1. - abs(dot(normal, normalize(vViewPosition))), 0., 1.), 1.7), mist = n3(vec3(vObj.x * 3.4, vObj.y * 2.6 - uDrift, vObj.z * 3.4) + uSeed);
        gl_FragColor.rgb += vec3(.10, .16, .20) * edge * uGhost;
        gl_FragColor.a = mix(1., clamp(.12 + .3 * mist + .62 * edge, 0., 1.), uGhost);
      }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nif (uCut != 0. && !gl_FrontFacing) roughnessFactor = .07;")
      // the thin parts of some scans have no normal; without one the pixel would come out as noise
      .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
      if (!(dot(normal, normal) > .5)) normal = vec3(0., 0., 1.);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      totalEmissiveRadiance += uEmber * ember * 0.75 + uRim * pow(clamp(1. - abs(dot(normal, normalize(vViewPosition))), 0., 1.), 2.2) + uRim * .05;`);
  };
  m.customProgramCacheKey = () => "mini";
  return m;
}
const shared = {};
const plainMat = (k, o) => (shared[k] ??= new THREE.MeshStandardMaterial(o));
const stumpTex = () => (shared.stump ??= (() => {
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
  x.fillStyle = "#3a0d09"; x.fillRect(0, 0, 128, 128);
  for (let r = 4; r < 66; r += 4.2) { x.strokeStyle = r % 3 > 1.4 ? "#1d0503" : "#5b1a10"; x.lineWidth = 1.6; x.beginPath(); x.ellipse(62 + Math.sin(r), 66, r, r * 0.93, 0.3, 0, 7); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.32, side: THREE.DoubleSide });
})());

// ---------- bases ----------
const lathe = (pts) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 40);
const BASES = {
  round: () => lathe([[0, 0], [0.4, 0], [0.42, 0.012], [0.415, 0.035], [0.37, 0.046], [0.355, 0.06], [0.37, 0.075], [0.36, 0.092], [0.33, 0.1], [0, 0.1]]),
  disc: () => lathe([[0, 0], [0.38, 0], [0.39, 0.012], [0.365, 0.034], [0.34, 0.038], [0, 0.038]]),
};
const baseGeo = (k) => { const s = "geo" + k; if (!shared[s]) { shared[s] = BASES[k](); shared[s].computeVertexNormals(); } return shared[s]; };

// ---------- figures ----------
/**
 * A figure `h` high, standing on a base, facing +z.
 * back: it was dead and has been brought back. opts: h, finish "oak" | "pale" | "ebony" | "stone" | "paint", base "round" (yours) | "disc" (elites and bosses) | null (statues), head: "own" | role | loose head | "bare", shadow
 */
export function figure(name, { h = 0.1, finish = "oak", base = "round", head = "own", shadow = true, tint, turned, back } = {}) {
  const e = lib[name], root = new THREE.Group(), fig = new THREE.Group();
  const wooden = finish in WOODS;
  const mat = wooden ? material({ kind: finish, tint }) : finish === "stone" ? material({ wood: 0, tint: tint ?? 0xc9c2b4, rough: 0.8 }) : material({ wood: 0, tint: tint ?? 0xffffff, rough: 0.55 });
  const add = (geo, parent) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; };
  const mats = [mat];
  if (back) { mat.userData.u.uSeam.value = 1; mat.userData.u.uSeed.value = 7; }
  // a model made of loose parts (the candles) stands as they lie in it
  const loose = e.body ? null : Object.values(e.parts);
  const box = loose ? loose.reduce((b, p) => b.union(p.geo.boundingBox.clone().translate(p.at)), new THREE.Box3()) : e.body.boundingBox;
  // wide figures shrink a little so that they keep to their base
  const size = box.getSize(new THREE.Vector3()), wide = Math.max(size.x, size.z), fit = base ? Math.min(1, 1.35 / wide) : 1;
  const foot = Math.min(base === "disc" ? 0.4 : 0.33, Math.max(0.2, e.foot * fit * 1.1)), lift = base ? ((base === "disc" ? 0.036 : 0.098) * foot) / 0.36 : 0;
  const inner = new THREE.Group();
  inner.scale.setScalar(fit);
  inner.position.y = lift - (box.min.y < -0.2 ? box.min.y * fit : 0); // some models have their middle at 0
  inner.rotation.y = YAW[name] || 0;
  fig.add(inner);
  if (loose) loose.forEach((p) => add(p.geo, inner).position.copy(p.at));
  else root.userData.body = add(e.body, inner);
  if (e.neck) {
    const neck = new THREE.Group();
    neck.position.copy(e.neck);
    inner.add(neck);
    root.userData.neck = neck;
    if (turned) neck.rotation.y = Math.PI; // it was in the television
    if (head !== "own") {
      const st = new THREE.Mesh(new THREE.CircleGeometry(e.r * 1.02, 24), stumpTex());
      st.rotation.x = -Math.PI / 2 + 0.12;
      st.position.y = 0.004;
      neck.add(st);
    }
    const src = head === "own" ? name : head;
    if (src !== "bare" && lib[src]) {
      const hd = headMesh(src, mat, shadow, head === "own" ? 0 : e.h);
      neck.add(hd);
      root.userData.head = hd;
    }
  } else if (e.head) add(e.head, inner);
  if (base) {
    const bm = (shared["b" + finish] ??= material({ kind: wooden ? finish : "ebony" }));
    const g = baseGeo(base);
    if (!g.attributes._paint) g.setAttribute("_paint", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4).fill(0.72), 4));
    const b = new THREE.Mesh(g, bm);
    b.scale.setScalar(foot / 0.36);
    b.castShadow = b.receiveShadow = true;
    fig.add(b);
    root.userData.base = b;
  }
  fig.scale.setScalar(h);
  root.add(fig);
  const rim = mat.userData.u.uRim.value;
  Object.assign(root.userData, { fig, inner, mats, name, h: h * (1 + lift), glow: (hex, k = 1) => rim.set(hex).multiplyScalar(k), tint: mat.userData.u.uTint.value });
  return root;
}
/** A thing for a set, h high. Its loose parts are in userData.parts; only: just that part, standing by itself. */
export function prop(name, { h = 0.1, finish = "paint", only, tint } = {}) {
  const e = lib[name], root = new THREE.Group(), inner = new THREE.Group(), parts = {};
  const mat = finish in WOODS ? material({ kind: finish, tint }) : material({ wood: 0, tint: tint ?? 0xffffff, rough: finish === "stone" ? 0.85 : finish === "iron" ? 0.35 : 0.6 });
  const add = (k, geo, at) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; if (at && !only) m.position.copy(at); inner.add(m); parts[k] = m; };
  if (e.body && !only) add("body", e.body);
  for (const [k, p] of Object.entries(e.parts || {})) if (!only || only === k) add(k, p.geo, p.at);
  inner.scale.setScalar(h);
  root.add(inner);
  Object.assign(root.userData, { parts, inner, h, glow: (hex, k = 1) => mat.userData.u.uRim.value.set(hex).multiplyScalar(k), tint: mat.userData.u.uTint.value });
  return root;
}
function headMesh(src, mat, shadow, want) {
  const e = lib[src], g = new THREE.Group(), geo = e.head || e.body;
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow; m.receiveShadow = true;
  g.add(m);
  // another figure's head, or a loose one: sized to where it goes
  if (want) {
    const own = e.head ? e.h : 1;
    m.scale.setScalar((want * (e.head ? 1.02 : 1.12)) / own);
    if (!e.head) m.position.y = -0.012;
  }
  return g;
}
/** A head by itself, lying or standing on y = 0. */
export function looseHead(src, { h = 0.04, finish = "oak" } = {}) {
  const e = lib[src], g = new THREE.Group(), mat = finish in WOODS ? material({ kind: finish }) : material({ wood: 0 });
  const m = new THREE.Mesh(e.head || e.body, mat);
  m.castShadow = m.receiveShadow = true;
  const bb = m.geometry.boundingBox, s = h / (bb.max.y - bb.min.y);
  m.scale.setScalar(s);
  m.position.y = -bb.min.y * s;
  g.add(m);
  if (e.head) {
    const st = new THREE.Mesh(new THREE.CircleGeometry(e.r * s, 20), stumpTex());
    st.rotation.x = Math.PI / 2;
    st.position.y = -bb.min.y * s + 0.0004;
    g.add(st);
  }
  g.userData = { h, glow: (hex, k = 1) => mat.userData.u.uRim.value.set(hex).multiplyScalar(k) };
  return g;
}
/**
 * Hidden (k 0..1): the figure can be seen through and throws no shadow. Its nearest surface is laid down first without a colour, so
 * that what shows through it is the room and not its own back.
 */
const VEIL = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, side: THREE.DoubleSide });
export function ghost(root, k) {
  let g = root.userData.ghost;
  if (!g && k <= 0) return;
  if (k <= 0) {
    for (const { o, veil, was, order, shadow } of g) { veil.removeFromParent(); if (o.material !== was) { o.material.dispose(); o.material = was; } else if (was.userData.u) { was.userData.u.uGhost.value = 0; was.transparent = false; } o.renderOrder = order; o.castShadow = shadow; }
    root.userData.ghost = null;
    return;
  }
  if (!g) {
    g = root.userData.ghost = [];
    root.userData.fig.traverse((o) => { if (o.isMesh) g.push({ o, was: o.material, order: o.renderOrder, shadow: o.castShadow }); });
    for (const x of g) {
      const { o, was } = x, own = root.userData.mats.includes(was);
      if (!own) { // the stand and the like are shared with the others
        if (was.userData.u) { const u = was.userData.u; o.material = material({ wood: u.uWood.value, rough: was.roughness }); for (const n of ["uA", "uB", "uTint"]) o.material.userData.u[n].value.copy(u[n].value); o.material.userData.u.uSeed.value = u.uSeed.value; }
        else o.material = was.clone();
      }
      o.material.transparent = true; o.renderOrder = 6; o.castShadow = false;
      x.veil = new THREE.Mesh(o.geometry, VEIL); x.veil.renderOrder = 5; x.veil.raycast = () => {}; o.add(x.veil);
    }
  }
  DRIFT.value = G.reducedFlicker ? 0 : G.time * 0.22;
  for (const { o } of g) if (o.material.userData.u) o.material.userData.u.uGhost.value = k; else o.material.opacity = 1 - 0.7 * k;
}
/** Two halves that can fall apart: returns { left, right } groups to add where the figure stood. The figure is hidden. */
export function split(fig) {
  if (fig.userData.fig) ghost(fig, 0);
  const seed = Math.random() * 40;
  const half = (sign) => {
    const g = fig.clone(true);
    const map = new Map();
    g.traverse((o) => {
      if (!o.isMesh) return;
      const old = o.material;
      if (!old.userData.u) { if (sign > 0) o.visible = false; return; }
      if (!map.has(old)) {
        const u = old.userData.u, m = material({ wood: u.uWood.value });
        for (const k of ["uA", "uB", "uTint"]) m.userData.u[k].value.copy(u[k].value);
        m.userData.u.uCut.value = sign;
        m.userData.u.uSeed.value = seed;
        m.roughness = old.roughness;
        map.set(old, m);
      }
      o.material = map.get(old);
    });
    g.visible = true;
    const w = new THREE.Group(); // turns about the base, whichever way the figure faced
    w.position.copy(fig.position);
    g.position.set(0, 0, 0);
    w.add(g);
    return w;
  };
  const r = { left: half(-1), right: half(1) };
  fig.visible = false;
  return r;
}

// ---------- boards ----------
const boardMats = {};
export function boardMaterial(key) {
  if (!boardMats[key]) {
    const t = (e, srgb) => { const x = loadTexture(`${ROOT}boards/${key}_${e}.webp`); if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 16; return x; };
    const arm = t("arm");
    boardMats[key] = new THREE.MeshStandardMaterial({ map: t("diff", true), normalMap: t("nor"), roughnessMap: arm, metalnessMap: arm, metalness: 1, normalScale: new THREE.Vector2(1.15, 1.15) });
  }
  return boardMats[key];
}
/** A fight board is less deep than it is wide. Rows, from theirs at the back to yours: centres in parts of the side. */
export const ARENA_Z = 0.84;
export const ROW_Z = { foeBack: -0.305, foeFront: -0.125, front: 0.125, back: 0.305 };
const EDGE = { wood: 0x4a3018, chapel: 0x5a4630, deep: 0x1c2224, house: 0x3a1f10, last: 0x1d130b };
/** The slab: side metres square, top at y = 0. key: an act's key, or key + "_arena". */
export function board(key, side = 0.9, thick = 0.035) {
  const g = new THREE.Group();
  if (key.endsWith("_arena")) g.scale.z = ARENA_Z;
  const top = new THREE.PlaneGeometry(side, side);
  top.rotateX(-Math.PI / 2);
  const t = new THREE.Mesh(top, boardMaterial(key));
  t.receiveShadow = true;
  const b = new THREE.Mesh(new THREE.BoxGeometry(side * 0.998, thick, side * 0.998), plainMat("edge" + key, { color: EDGE[key.replace("_arena", "")], roughness: 0.6 }));
  b.position.y = -thick / 2 - 0.0006;
  b.castShadow = b.receiveShadow = true;
  g.add(t, b);
  g.userData = { top: t, side, key };
  return g;
}

// Round bone tiles set into the trail, a picture burnt into each.
export const TILE_ICON = { fight: "fight", elite: "elite", event: "event", tree: "tree", altar: "altar", camp: "camp", saw: "saw", mouth: "mouth", pedlar: "button", book: "book", hand: "hand", chair: "chair", piece: "piece", start: "start" };
const TILE_LOOK = { wood: ["#a98f62", "#6d5532", "#1d1007"], chapel: ["#b9a67f", "#7a6647", "#3d0a07"], deep: ["#6f7f78", "#3b4a48", "#070d0f"], house: ["#a8845a", "#6a4a2c", "#1a0c06"], last: ["#b8a27a", "#5d4a32", "#120805"] };
const tileMats = {};
export function tileMaterial(kind, act) {
  const k = act + (TILE_ICON[kind] || "blank");
  if (!tileMats[k]) {
    // the tree and the altar are cut from dark wood, with the picture in bone: they are seen from across the table
    const own = kind === "tree" || kind === "altar", [lo, hi, ink] = own ? [kind === "altar" ? "#4a1410" : "#2b2015", "#120b07", "#e6cf9a"] : TILE_LOOK[act], c = document.createElement("canvas");
    c.width = c.height = 192;
    const x = c.getContext("2d"), r = kind === "elite" ? "#7c1d12" : null;
    const gr = x.createRadialGradient(84, 78, 10, 96, 96, 98);
    gr.addColorStop(0, lo); gr.addColorStop(0.75, lo); gr.addColorStop(1, hi);
    x.fillStyle = gr; x.fillRect(0, 0, 192, 192);
    for (let i = 0; i < 260; i++) { x.strokeStyle = `rgba(40,22,8,${0.03 + Math.random() * 0.07})`; x.lineWidth = Math.random() * 1.6; const y = Math.random() * 192; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(60, y + 5, 130, y - 5, 192, y + Math.random() * 6 - 3); x.stroke(); }
    x.strokeStyle = r || ink; x.globalAlpha = 0.75; x.lineWidth = 4; x.beginPath(); x.arc(96, 96, 83, 0, 7); x.stroke();
    x.lineWidth = 1.5; x.beginPath(); x.arc(96, 96, 76, 0, 7); x.stroke();
    x.globalAlpha = 1;
    const name = TILE_ICON[kind];
    if (name) {
      x.fillStyle = own ? "rgba(0,0,0,.5)" : "rgba(255,235,190,.35)"; drawIcon(x, name, 97.5, 98, 104);
      x.fillStyle = r || ink; x.globalAlpha = 0.9; drawIcon(x, name, 96, 96, 104); x.globalAlpha = 1;
    } else { x.fillStyle = ink; x.globalAlpha = 0.6; x.beginPath(); x.arc(96, 96, 9, 0, 7); x.fill(); x.globalAlpha = 1; }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    tileMats[k] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.48 });
  }
  return tileMats[k];
}
let tileGeo;
/** One tile, r metres. Its picture is upright for the player. */
export function tile(kind, act, r = 0.0235) {
  if (!tileGeo) {
    tileGeo = new THREE.CylinderGeometry(1, 1.04, 0.16, 32);
    const p = tileGeo.attributes.position, uv = tileGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) * 0.5, 0.5 - p.getZ(i) * 0.5);
  }
  const m = new THREE.Mesh(tileGeo, tileMaterial(kind, act));
  m.scale.setScalar(r);
  m.receiveShadow = true;
  return m;
}
// The wood of the first board: firs out of curled shavings, as they are cut for toys. They stand straight, and off the path.
const WELL = 4; // which free place has the well
let firGeo = null;
function fir() {
  if (firGeo) return firGeo;
  const P = [], C = [], I = [], dark = new THREE.Color(0x26331f), pale = new THREE.Color(0xb49a68), c = new THREE.Color(), quad = (a, b, d, e) => I.push(a, b, d, b, e, d);
  const TIERS = 11;
  for (let t = 0; t < TIERS; t++) {
    const u = t / (TIERS - 1), y = 0.13 + 0.78 * u, long = 0.29 * (1 - u) ** 0.85 + 0.035, many = Math.round(17 - 8 * u);
    for (let j = 0; j < many; j++) {
      const a = ((j + (t % 2) / 2) / many) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), w = 0.021 - 0.009 * u, S = 22, from = P.length / 3;
      // out and a little down, and then the tip rolls up
      let r = 0.012, h = y, dir = -0.42;
      for (let i = 0; i <= S; i++) {
        const k = i / S, step = (long / S) * (k > 0.62 ? 0.62 : 1.18);
        if (i) { dir += k > 0.62 ? 0.62 : 0.028; r += Math.cos(dir) * step; h += Math.sin(dir) * step; }
        const half = w * (0.55 + 0.45 * Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.5)) * (k > 0.9 ? 0.8 : 1);
        c.lerpColors(dark, pale, Math.max(0, k * 1.25 - 0.35));
        for (const q of [-1, 1]) { P.push(ca * r - sa * half * q, h, sa * r + ca * half * q); C.push(c.r, c.g, c.b); }
        if (i) quad(from + i * 2 - 2, from + i * 2 - 1, from + i * 2, from + i * 2 + 1);
      }
    }
  }
  // the stick, its point, and the turned foot
  const prof = [[0.15, 0], [0.15, 0.022], [0.135, 0.034], [0.05, 0.04], [0.026, 0.055], [0.021, 0.1], [0.012, 0.86], [0.009, 0.95], [0.0, 1]], R = 28, first = P.length / 3;
  prof.forEach(([r, h], i) => { for (let j = 0; j <= R; j++) { const a = (j / R) * Math.PI * 2; P.push(Math.cos(a) * r, h, Math.sin(a) * r); c.set(i < 5 ? 0x4a3420 : 0x2c2216); C.push(c.r, c.g, c.b); } if (i) for (let j = 0; j < R; j++) quad(first + (i - 1) * (R + 1) + j, first + i * (R + 1) + j, first + (i - 1) * (R + 1) + j + 1, first + i * (R + 1) + j + 1); });
  firGeo = new THREE.BufferGeometry();
  firGeo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); firGeo.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); firGeo.setIndex(I); firGeo.computeVertexNormals();
  firGeo.userData.keep = true;
  return firGeo;
}
function woodland(g, side) {
  const at = [];
  // a wide place has one tall and two smaller, side by side; a narrow one has one
  for (const [x, z, r] of PATHS.wood.spots.filter((_, i) => i !== WELL)) {
    if (r < 0.022 || z > 0.36) continue; // nothing in front of the first squares
    const h = Math.min(0.074, 0.03 + r * 0.95);
    if (r > 0.034) at.push([x, z - r * 0.25, h], [x - r * 0.72, z + r * 0.38, h * 0.68], [x + r * 0.72, z + r * 0.38, h * 0.76]);
    else at.push([x, z, h * 0.86]);
  }
  const m = new THREE.InstancedMesh(fir(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide }), at.length), o = new THREE.Object3D();
  at.forEach(([x, z, h], i) => { o.position.set(x * side, 0.0005, z * side); o.rotation.set(0, i * 1.9, 0); o.scale.setScalar(h * (side / 0.9)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  g.add(m);
  const [x, z] = PATHS.wood.spots[WELL], well = lib.well && figure("well", { h: 0.05 * (side / 0.9), finish: "paint", base: null });
  if (well) { well.position.set(x * side, 0.001, z * side); g.add(well); }
}
/** Statues and trees on the free places of a board: a group in board units (multiply by side). Seeded, so a board always looks the same. */
export function scenery(act, names, side, seed = 1) {
  const g = new THREE.Group();
  let s = seed * 7919 + 13;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const LOOK = { deadtree: [2.7, "ebony"], oldtree: [1.5, "oak"], stump: [0.8, "oak"], mushroom: [0.75, "paint"], well: [1.25, "paint"], chapel: [2.4, "stone"], angel: [1.7, "stone"], coffin: [0.55, "oak"], bench: [0.55, "oak"], boat: [0.55, "oak"], lighthouse: [2.9, "stone"], drowned: [1.5, "stone"] };
  if (act === "wood") { woodland(g, side); return g; }
  if (names.length) PATHS[act].spots.forEach(([x, z, r], i) => {
    if (r < 0.017) return;
    const n = i < names.length ? names[i] : names[Math.floor(rnd() * names.length)];
    if (i >= names.length && ["chapel", "lighthouse", "boat", "well"].includes(n)) return;
    const e = lib[n];
    if (!e) return;
    const [k, finish] = LOOK[n] || [1.15, "stone"], b = e.body.boundingBox.getSize(new THREE.Vector3());
    const wide = Math.max(b.x, b.z), h = Math.min((r * 1.9 * side) / wide * (n === "deadtree" ? 1.5 : 1), k * 0.045 * (side / 0.9));
    const f = figure(n, { h, finish, base: null });
    f.position.set(x * side, 0.001, z * side);
    f.rotation.y = ["deadtree", "oldtree", "mushroom"].includes(n) || n === "drowned" ? rnd() * 6.3 : (rnd() - 0.5) * 0.7;
    g.add(f);
    // on the wide places small things stand close about it
    if (r < 0.034) return;
    const few = SMALL[act], room = Math.min(r, 0.12), many = Math.round(3 + room * 55), from = rnd() * 6.3;
    for (let j = 0; j < many; j++) {
      const what = few[Math.floor(rnd() * few.length)], it = lib[what];
      if (!it) continue;
      const [kk, fin] = LOOK[what] || [0.8, "stone"], a = from + (j * 6.283) / many + rnd() * 0.5, d = room * (0.72 + 0.3 * rnd());
      const s2 = figure(what, { h: Math.min(kk * 0.045, 0.062) * (0.4 + 0.3 * rnd()) * (act === "chapel" ? 0.7 : 1) * (side / 0.9), finish: what === "stump" ? "ebony" : fin, base: null });
      s2.position.set((x + Math.cos(a) * d) * side, 0.001, (z + Math.sin(a) * d) * side);
      s2.rotation.y = rnd() * 6.3;
      g.add(s2);
    }
  });
  return g;
}
const SMALL = { wood: ["mushroom", "stump", "deadtree", "oldtree"], chapel: ["grave1", "grave2", "grave3", "grave4"], deep: ["drowned"], house: ["skull", "dollhead", "stump"] };
