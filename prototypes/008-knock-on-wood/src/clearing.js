// Where the last fight is: no table and no board, but the wood behind Alder Lane at the size of a piece. The water has come up between
// the trunks, and a moon that is too near stands over it and in it. Its light throws shadows, and they don't keep still: boughs that
// feel their way over the ground, hands, somebody who goes past and isn't there. The fight itself (field.js) goes on as ever: this
// only changes what is around it.
import * as W from "./world.js";
import * as M from "./minis.js";
import * as A from "./audio.js";
import * as T from "./table.js";
import * as Pocket from "./pocket.js";
import * as Goods from "./goods.js";
import * as People from "./people.js";
import * as Ghost from "./ghost.js";
import * as Her from "./her.js";
import * as Mood from "./mood.js";

const { THREE, G, tween, wait } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Y = T.BOARD_Y, K = 0.094; // a metre of the wood, on the table's scale
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// ---------- the four looks of it ----------
// moon: how large it stands. red: how far the shadow has gone over it (and over the one in the water: they are always the same).
// sway: how much the shadows of the boughs move. reach: how far those of the hands come. past: how many go past. deep: how many stand in the
// water. hers: how far her own shadow has stood up. whirl: the leaves go round. birds: how many are up. The fight glides from one to the next.
const PALE = new THREE.Color(0xa9b8d8);
const LOOKS = {
  sits:  { moon: 1.0, red: 0, sway: 0.5, reach: 0.12, past: 2, deep: 3, hers: 0.3, whirl: 0, birds: 0, spot: 0xc4d6f6, power: 54, fill: 0.42, sky: 0x0a1626, thick: 0.8, music: "last1", at: 0 },
  up:    { moon: 1.22, red: 0.55, sway: 1, reach: 0.6, past: 4, deep: 8, hers: 0.55, whirl: 0.3, birds: 9, spot: 0xc6d6f2, power: 57, fill: 0.38, sky: 0x0c1826, thick: 1.0, music: "last2" },
  asks:  { moon: 1.28, red: 0.62, sway: 0, reach: 0, past: 0, deep: 14, hers: 0, whirl: 0, birds: 0, spot: 0xaebfe0, power: 38, fill: 0.16, sky: 0x070d17, thick: 0.6, music: null },
  risen: { moon: 1.5, red: 1, sway: 1.7, reach: 1, past: 7, deep: 22, hers: 1, whirl: 1, birds: 26, spot: 0xff4a30, power: 60, fill: 0.34, sky: 0x0d0a16, thick: 0.9, music: "last3", at: 6 },
  over:  { moon: 1.1, red: 0, sway: 0.25, reach: 0, past: 0, deep: 0, hers: 0, whirl: 0, birds: 0, spot: 0xd3def5, power: 66, fill: 0.4, sky: 0x101c2c, thick: 0.8, music: null },
};
const GLIDES = ["moon", "red", "sway", "reach", "hers", "power", "fill", "thick", "whirl"];
/** Which look belongs to where the fight stands. */
export const lookOf = (f) => (f.offer ? "asks" : f.foes.some((e) => e.type === "host3") ? "risen" : f.foes.some((e) => e.type === "host2") ? "up" : "sits");
export const isLast = (f) => !!f && (!!f.offer || !!f.foes?.some((e) => e.type.startsWith("host")));

const MOON = V(0.1, Y + 1.27, -9);

// ---------- the ground ----------
const wave = (x, z) => Math.sin(x * 7.4 + 1) * Math.sin(z * 6.4) * 0.011 + Math.sin(x * 19 + z * 8) * Math.sin(z * 23) * 0.004;
const WET = Y - 0.02; // how high the water stands
const shore = (x) => -0.64 + 0.06 * Math.sin(x * 2.3 + 0.5) + 0.035 * Math.sin(x * 5.3 + 2) - 0.1 * smooth(0.5, 1.2, Math.abs(x));
/** Flat where the fight is, uneven round it, and behind her it goes down into the water. */
function height(x, z) {
  const d = Math.hypot(x / 1.1, z / 0.85), out = smooth(0.55, 1.0, d);
  return Y - 0.001 + wave(x, z) * out - smooth(-0.02, 0.5, shore(x) - z) * 0.11 + smooth(0.95, 2.4, Math.abs(x)) * smooth(-1.4, -0.4, z) * 0.14;
}

const NOISE = `
  float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + 17.; a *= .5; } return s; }`;

// ---------- what throws the shadows ----------
// Outlines of real models, drawn once on one sheet. In the moon's light they stand as flat pictures that only the light sees: the light is
// given a picture of them (as one holds something before a projector), so they fall over the ground, the pieces and her as shadows do.
const CELL = 384, SIDE = 4, WHO = ["beech", "deadtree", "beechfar", "claw", "antler", "reaper", "ines3", "wren3", "tobias3", "ines3/", "wren3/", "tobias3/", "her", "her/"];
let sheet = null, coming = null;
const tall = {}; // how much of its cell each one fills from the ground up
/** An arm that reaches up, with fingers that are too long. */
function claw() {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial();
  const limb = (pts, r) => { for (let i = 1; i < pts.length; i++) { const a = V(...pts[i - 1], 0), b = V(...pts[i], 0), m = new THREE.Mesh(new THREE.CylinderGeometry(r[i], r[i - 1], a.distanceTo(b), 14), mat), j = new THREE.Mesh(new THREE.SphereGeometry(r[i] * 1.12, 14, 10), mat); m.position.lerpVectors(a, b, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); j.position.copy(b); g.add(m, j); } };
  limb([[-0.03, 0], [0.012, 0.24], [0, 0.4], [0.004, 0.52]], [0.034, 0.026, 0.02, 0.05]);
  limb([[-0.034, 0.46], [-0.115, 0.53], [-0.16, 0.62], [-0.15, 0.71]], [0.022, 0.015, 0.012, 0.003]);
  limb([[-0.032, 0.52], [-0.075, 0.69], [-0.1, 0.82], [-0.075, 0.92]], [0.02, 0.0135, 0.011, 0.003]);
  limb([[-0.004, 0.53], [-0.012, 0.73], [-0.01, 0.88], [0.022, 0.99]], [0.02, 0.014, 0.011, 0.003]);
  limb([[0.022, 0.53], [0.056, 0.71], [0.085, 0.85], [0.125, 0.935]], [0.019, 0.0135, 0.0105, 0.003]);
  limb([[0.042, 0.5], [0.112, 0.63], [0.158, 0.73], [0.205, 0.785]], [0.017, 0.012, 0.0095, 0.003]);
  return g;
}
async function draw() {
  const rt = new THREE.WebGLRenderTarget(SIDE * CELL, SIDE * CELL, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  rt.texture.anisotropy = 4;
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-0.5, 0.5, 0.99, -0.01, 0.1, 12), r = W.renderer, flat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  cam.position.set(0, 0, 5);
  sc.overrideMaterial = flat;
  const things = WHO.filter((n) => !/3|claw|her/.test(n)), folk = WHO.filter((n) => /3$/.test(n)); // the friends as copies: they themselves may be wanted elsewhere
  await Promise.all([M.load(things.filter((n) => !M.ready(n))), People.load(folk), Ghost.load()]);
  const people = {}, box = new THREE.Box3();
  for (const n of folk) { const p = await People.person(n, "stand", 0.4); p.calm = p.energy = 0; p.pose("stand", 0.4); p.update(0, true); people[n] = p; }
  people.her = Ghost.ghost("stand");
  for (const [i, name] of WHO.entries()) {
    const spin = new THREE.Group(), own = name.replace("/", ""), o = people[own]?.root ?? (own === "claw" ? claw() : M.prop(own, { h: 1 }));
    spin.add(o); sc.add(spin);
    if (name !== own) spin.rotation.y = Math.PI / 2;
    spin.updateMatrixWorld(true);
    box.setFromObject(spin);
    const k = 0.95 / Math.max(box.max.x - box.min.x, box.max.y - box.min.y);
    tall[name] = k * (box.max.y - box.min.y);
    spin.scale.setScalar(k);
    spin.position.set((-(box.min.x + box.max.x) / 2) * k, -box.min.y * k, 0);
    const was = r.getRenderTarget(), auto = r.autoClear, c = new THREE.Color(), a = r.getClearAlpha(), shadows = r.shadowMap.autoUpdate, at = [(i % SIDE) * CELL, Math.floor(i / SIDE) * CELL, CELL, CELL];
    r.getClearColor(c);
    r.shadowMap.autoUpdate = r.autoClear = false;
    r.setClearColor(0x000000, 0);
    rt.scissorTest = i > 0; rt.viewport.set(...at); rt.scissor.set(...at);
    r.setRenderTarget(rt);
    if (!i) r.clear();
    r.render(sc, cam);
    r.setRenderTarget(was); r.autoClear = auto; r.setClearColor(c, a); r.shadowMap.autoUpdate = shadows;
    spin.removeFromParent();
    await new Promise((go) => requestAnimationFrame(go));
  }
  Object.values(people).forEach((p) => p.dispose());
  flat.dispose();
  return rt.texture;
}
/** n pictures out of the sheet, drawn at once. Each has: which one, how much there is of it, how it bends, how its boughs move, how soft it is. */
function pictures(n, frag, more = {}) {
  const geo = new THREE.PlaneGeometry(1, 1, 1, 12).translate(0, 0.5, 0), cell = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), how = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  geo.setAttribute("cell", cell); geo.setAttribute("how", how);
  const mat = new THREE.ShaderMaterial({
    uniforms: { seen: { value: sheet }, t: { value: 0 }, colour: { value: new THREE.Color() }, far: { value: new THREE.Color() }, thick: { value: 0.2 } },
    vertexShader: `attribute vec3 cell; attribute vec4 how; varying vec2 vUv; varying vec3 vCell; varying vec4 vHow; varying float vFar;
      void main(){ vUv = uv; vCell = cell; vHow = how; vec3 q = position; q.x += how.y * uv.y * uv.y; vec4 p = modelViewMatrix * instanceMatrix * vec4(q, 1.); vFar = -p.z; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform sampler2D seen; uniform float t, thick; uniform vec3 colour, far; varying vec2 vUv; varying vec3 vCell; varying vec4 vHow; varying float vFar; ${NOISE}
      float at(vec2 u){ if (u.x < .004 || u.x > .996 || u.y < .003 || u.y > .996) return 0.; if (vCell.z < 0.) u.x = 1. - u.x; return texture2D(seen, (vCell.xy + u) / ${SIDE}.).a; }
      vec2 blown(vec2 u){ float k = vHow.z * smoothstep(.12, .9, u.y); vec2 q = u * 3.2 + vCell.xy * 7.; return u + k * vec2(fbm(q + vec2(t * .22, t * .13)) - .48, .55 * (fbm(q + vec2(9. - t * .17, t * .2)) - .48)); }
      void main(){ ${frag} }`,
    transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, ...more,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.frustumCulled = false;
  return { mesh, cell, how, n, mat, set(i, name, flip = 1) { const k = WHO.indexOf(name); cell.setXYZ(i, k % SIDE, Math.floor(k / SIDE), flip); } };
}
const BOUGHS = 6, HANDS = 7, PAST = 8, HERS = 1, LONE = 1;
/** What stands before the light. */
function theatre() {
  const p = pictures(BOUGHS + HANDS + PAST + HERS + LONE, `vec2 u = blown(vUv); float a = 0., r = vHow.w * mix(.4, 1.6, vUv.y);
    for (int i = 0; i < 13; i++) { float g = float(i) * 2.4, d = sqrt(float(i) / 12.); a += at(u + r * d * vec2(cos(g), sin(g))); }
    gl_FragColor = vec4(0., 0., 0., a / 13. * vHow.x);`), sc = new THREE.Scene(), rt = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false });
  sc.add(p.mesh);
  const boughs = [["beech", -0.6, -1.0, 1.75], ["deadtree", 0.5, -0.95, 0.95], ["beech", 1.15, -1.3, 1.8], ["deadtree", -1.05, -0.9, 1.0], ["beechfar", 0.2, -1.75, 1.6], ["deadtree", -0.12, -1.2, 0.8]];
  const hands = [["claw", -0.34, -0.36], ["claw", 0.42, -0.3], ["claw", 0.2, -0.5], ["claw", -0.6, -0.12], ["claw", 0.62, -0.04], ["claw", -0.16, -0.56], ["claw", -0.72, 0.1]];
  boughs.forEach((b, i) => p.set(i, b[0], i % 2 ? -1 : 1));
  hands.forEach((b, i) => p.set(BOUGHS + i, b[0], b[1] > 0 ? -1 : 1));
  const goes = Array.from({ length: PAST }, (_, i) => ({ who: ["tobias3/", "wren3/", "ines3/", "reaper", "tobias3/", "ines3/", "wren3/", "ines3/"][i], there: 0, k: (i * 0.377) % 1, z: [-0.34, 0.06, 0.24, -0.16, 0.36, -0.42, 0.16, -0.05][i], to: i % 2 ? 1 : -1 }));
  goes.forEach((g, i) => p.set(BOUGHS + HANDS + i, g.who, g.to));
  p.set(BOUGHS + HANDS + PAST, "her");
  p.set(BOUGHS + HANDS + PAST + 1, "her");
  return { p, sc, rt, boughs, hands, goes, lone: 0 };
}
/** One picture: where it stands, how high, and how it is. */
function stands(p, i, x, y, z, h, name, face, there, bend, blow, soft) {
  side.set(face.z, 0, -face.x);
  const s = h / (tall[name] || 1);
  p.mesh.setMatrixAt(i, tmp.compose(pos.set(x, y, z), q.setFromRotationMatrix(basis.makeBasis(side, up, face)), size.set(s, s, 1)));
  p.how.setXYZW(i, there, bend, blow, soft);
}
function play(dt) {
  const { p, sc, rt, boughs, hands, goes } = S.theatre, now = S.now, spot = W.lights.spot, r = W.renderer, t = (S.gone += dt * (0.25 + now.sway)), k = S.kick, soft = G.reducedFlicker ? 0.5 : 1;
  const face = (x, z) => to.set(x - spot.position.x, 0, z - spot.position.z).normalize();
  boughs.forEach(([name, x, z, h], i) => {
    // the moon hangs still, and yet they wander
    x += 0.16 * now.sway * soft * Math.sin(t * 0.21 + i * 1.9);
    stands(p, i, x, Y - 0.1, z, h * (1 + 0.05 * Math.sin(t * 0.3 + i)), name, face(x, z), 0.88 * (1 - 0.55 * (S.look === "over" ? S.clear : 0)), 0.1 * now.sway * soft * Math.sin(t * 0.47 + i * 2.1), (0.05 + 0.09 * now.sway + 0.05 * k) * soft, 0.006);
  });
  hands.forEach(([name, x, z], i) => {
    // each comes and draws back in its own time; a blow makes them all lunge
    const own = Math.max(0, Math.sin(t * (0.33 + 0.05 * (i % 3)) + i * 2.4)), out = now.reach * (0.25 + 0.75 * own) + 0.4 * Math.min(1, k) * now.reach;
    x -= Math.sign(x) * 0.12 * out;
    stands(p, BOUGHS + i, x, Y - 0.02, z, 0.05 + 0.42 * out, name, face(x, z), Math.min(1, out * 2.2) * 0.92, -Math.sign(x) * 0.3 * out + 0.12 * Math.sin(t * 0.8 + i), 0.11 * soft, 0.007);
  });
  goes.forEach((g, i) => {
    const wants = i < LOOKS[S.look].past ? 1 : 0;
    g.k += dt * (0.02 + 0.022 * now.sway) * (0.8 + 0.09 * i) * soft;
    if (g.k > 1) { g.k -= 1; g.z = -0.42 + 0.8 * Math.random(); }
    g.there += Math.max(-dt * 0.9, Math.min(dt * 0.5, wants - g.there));
    const x = g.to * (1.25 - 2.5 * g.k), z = g.z + 0.05 * Math.sin(g.k * 9 + i), h = 0.2 + 0.03 * (i % 3) + 0.07 * now.red;
    stands(p, BOUGHS + HANDS + i, x, Y - 0.004 + 0.003 * Math.abs(Math.sin(g.k * 60)), z, h, g.who, face(x, z), g.there * 0.9 * smooth(0, 0.14, g.k) * smooth(1, 0.86, g.k), 0.03 * Math.sin(g.k * 60), 0.015, 0.007);
  });
  // the shadow of a statue is no statue's: a girl stands in it, and she gets taller
  { const h = (0.32 + 0.3 * now.hers) * (1 + 0.05 * Math.sin(t * 0.6)) + 0.16 * k * now.hers, x = 0.15 - 0.1 * now.hers + 0.04 * Math.sin(t * 0.37); stands(p, BOUGHS + HANDS + PAST, x, Y - 0.01, -0.36, h, "her", face(x, -0.36), Math.min(1, now.hers * 1.6) * 0.95, 0.16 * Math.sin(t * 0.52) * now.hers, 0.07 * soft, 0.012); }
  // when she asks it is only hers
  S.theatre.lone += Math.max(-dt * 0.8, Math.min(dt * 0.5, (S.look === "asks" ? 1 : 0) - S.theatre.lone));
  stands(p, p.n - 1, 0.03, Y, -0.3, 0.3, "her", face(0.03, -0.3), S.theatre.lone, 0, 0, 0.004);
  p.mesh.instanceMatrix.needsUpdate = p.how.needsUpdate = true;
  p.mat.uniforms.t.value = t;
  spot.shadow.updateMatrices(spot);
  const was = r.getRenderTarget(), c = new THREE.Color(), a = r.getClearAlpha(), shadows = r.shadowMap.autoUpdate;
  r.getClearColor(c);
  r.shadowMap.autoUpdate = false; r.setClearColor(0xffffff, 1); r.setRenderTarget(rt);
  r.render(sc, spot.shadow.camera);
  r.setRenderTarget(was); r.setClearColor(c, a); r.shadowMap.autoUpdate = shadows;
}

// ---------- the sky ----------
function sky() {
  const m = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, size: { value: 1 }, red: { value: 0 }, dim: { value: 1 }, ground: { value: new THREE.Color(0x0b1420) } },
    vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 vP; uniform float t, size, red, dim; uniform vec3 ground; ${NOISE}
      void main(){
        float R = 1.05 * size, r = length(vP), e = red * red * (3. - 2. * red);
        vec2 q = vP / R; float rr = length(q);
        vec3 c = mix(ground * .55, ground * .16, smoothstep(0., 7., vP.y + 1.5));
        // stars, few and small
        vec2 g = floor(vP * 9.), f = fract(vP * 9.) - .5; float st = step(.986, h(g)) * smoothstep(.13, .0, length(f - (h(g + 3.) - .5) * .6)); c += st * vec3(.35, .4, .5) * smoothstep(1.3, 2.6, rr) * (1. - .6 * e);
        // the moon: seas, craters and the edge that falls away
        float edge = fwidth(rr) * 1.2, disc = smoothstep(1. + edge, 1. - edge, rr);
        vec2 s = q / sqrt(max(.12, 1. - rr * rr * .82)) * .62;
        float seas = smoothstep(.40, .66, fbm(s * 2.1 + 3.7)), fine = fbm(s * 9. + 11.), pits = 0.;
        for (int i = 0; i < 3; i++) { float k = 4. + float(i) * 5.; vec2 cc = floor(s * k), ff = fract(s * k) - .5; float hh = h(cc + float(i) * 7.); vec2 o = (vec2(hh, h(cc + 5.)) - .5) * .5; float d = length(ff - o) / (.10 + .20 * hh); pits += (smoothstep(1.15, .95, d) * smoothstep(.72, .98, d) * .16 - smoothstep(.9, .5, d) * .07) * step(.45, hh); }
        vec3 face = vec3(1.0, .965, .88) * (.98 - .52 * seas + .34 * (fine - .5) + pits) * (1. - .30 * pow(rr, 5.));
        // the shadow that goes over it, round and brown-red at the edge
        float cover = smoothstep(-.16, .22, 1.52 - length(q - vec2(-2.6, .9) * (1. - e) * 1.05) );
        vec3 blood = vec3(.40, .020, .014) * (.34 + 1.05 * (1. - seas) * (.5 + .9 * fine) + pits) * (.62 + .75 * smoothstep(-.5, 1., dot(q, vec2(.55, -.75))));
        face = mix(face, blood, cover * step(.001, red));
        c = mix(c, face * mix(.74, .82 - .42 * pow(rr, 3.), e), disc);
        // what it does to the air
        float out_ = max(0., rr - 1.);
        vec3 halo = mix(vec3(.40, .52, .74), vec3(.50, .06, .035), e);
        c += halo * (exp(-out_ * 7.) * .22 + exp(-out_ * 1.9) * .075) * (1. - disc * .86) * dim;
        c += vec3(1., .42, .16) * exp(-abs(rr - 1.01) * 60.) * .3 * e;
        // thin clouds that go past, lit from behind
        vec2 w = vP * vec2(.30, .92) + vec2(t * .021, 0.); float cl = smoothstep(.46, .80, fbm(w * 1.25 + fbm(w * 2.4 + t * .008) * .7));
        vec3 lit = halo * (.05 + .52 * exp(-r * .6)) + ground * .3;
        c = mix(c, lit, cl * mix(.74, .42, disc) * smoothstep(-2.8, .2, vP.y + .8));
        gl_FragColor = vec4(c * dim, 1.);
      }`, depthWrite: false, fog: false,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(34, 18), m);
  o.position.copy(MOON);
  o.renderOrder = -10;
  return o;
}

// ---------- all of it ----------
let S = null; // while you are there
const models = ["tree_stump_01", "dead_tree_trunk", "rock_moss_set_01"];
/** Fetches and draws what is needed, in the background: from the moment the last board lies on the table. */
export function prepare() {
  return (coming ??= (async () => {
    await Promise.all([Her.load(), W.loadModels(null, models), Goods.need(["fern"]), M.load(["beech", "beechfar"].filter((n) => !M.ready(n))), W.texturesReady(["brown_mud_leaves_01"])]);
    sheet = await draw();
  })().catch((e) => { coming = null; throw e; }));
}

function wood(g) {
  const N = 220, geo = new THREE.PlaneGeometry(1, 1, N, N), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) { const w = (k) => Math.sign(k) * (Math.abs(k) * 0.3 + Math.abs(k) ** 3 * 0.7) * 5, x = w(p.getX(i) * 2), z = -w(p.getY(i) * 2) - 1.2; p.setXYZ(i, x, height(x, z), z); uv.setXY(i, x * 1.1, -z * 1.1); }
  geo.computeVertexNormals();
  const floor = W.surface("brown_mud_leaves_01", 0xcfc8bc).clone();
  for (const k of ["map", "normalMap", "roughnessMap"]) if (floor[k]) floor[k].wrapS = floor[k].wrapT = THREE.RepeatWrapping;
  const ground = new THREE.Mesh(geo, floor);
  ground.receiveShadow = true;
  g.add(ground);
  const put = (o, x, z, ry = 0, sink = 0.002, cast = true) => { o.position.set(x, height(x, z) - sink, z); o.rotation.y = ry; if (!cast) o.traverse((m) => { m.castShadow = false; }); g.add(o); return o; };
  const bark = [0x6b665c, 0x5d5a52, 0x756d60];
  // the near trunks stand to both sides, like the wings of a stage; the middle belongs to the moon
  for (const [i, [x, z, h, ry]] of [[-0.98, -0.62, 1.5, 0.4], [1.02, -0.55, 1.35, 2.6], [-0.66, -1.12, 1.6, 4.4], [0.86, -1.22, 1.7, 1.4], [-1.32, 0.02, 1.4, 5.2], [1.36, 0.1, 1.5, 3.3], [-1.24, -1.5, 1.7, 0.9], [1.42, -1.7, 1.6, 2]].entries()) put(M.prop("beech", { h, finish: "stone", tint: bark[i % 3] }), x, z, ry, 0.012, false).traverse((o) => o.layers.enable(DOWN));
  const one = M.prop("beechfar", { h: 1 }).userData.parts.body, places = [];
  let s = 41; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 150; i++) { const x = (rnd() - 0.5) * 9, z = -1.25 - rnd() * 4.6; if (Math.abs(x - 0.06 + 0.02 * z) > 0.36 + 0.16 * -z) places.push([x, z, 1.1 + rnd() * 0.9, rnd() * 6.283, (rnd() - 0.5) * 0.09]); }
  for (const [x, z, h] of [[-0.66, -3.1, 1.5], [0.92, -3.4, 1.6]]) places.push([x, z, h, rnd() * 6, (rnd() - 0.5) * 0.06]); // a few that cross it
  places.forEach((o) => { o[2] = Math.max(o[2], 0.62 + 0.25 * (1.08 - o[1])); }); // their tops are out of the picture
  const many = new THREE.InstancedMesh(one.geometry, new THREE.MeshStandardMaterial({ color: 0x23211e, roughness: 1 }), places.length), m = new THREE.Matrix4();
  places.forEach(([x, z, h, ry, lean], i) => many.setMatrixAt(i, m.compose(V(x, height(x, z) - 0.02, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, ry, lean)), V(h * 0.8, h, h * 0.8))));
  many.frustumCulled = false;
  many.layers.enable(DOWN);
  g.add(many);
  put(W.model("dead_tree_trunk", { max: 0.36 }), -0.74, -0.16, 0.9, 0.008);
  put(W.model("rock_moss_set_01", { max: 0.24 }), 0.72, -0.42, 2.2, 0.008);
  put(W.model("rock_moss_set_01", { max: 0.17 }), -0.56, -0.56, 0.4, 0.008);
  const fern = (q) => { q.color.multiplyScalar(0.55); q.side = THREE.DoubleSide; };
  for (const [x, z, h, ry] of [[-0.62, 0.16, 0.05, 1], [0.95, 0.08, 0.06, 2.4], [-0.5, -0.5, 0.06, 4], [0.55, -0.52, 0.07, 0.3], [-0.82, -0.42, 0.075, 5], [0.9, -0.36, 0.07, 3.2], [-0.3, -0.66, 0.055, 2], [0.3, -0.72, 0.05, 1.7], [-0.72, 0.36, 0.05, 3.9], [0.78, 0.3, 0.045, 0.7], [-1.0, -0.2, 0.08, 2.2], [1.06, -0.1, 0.08, 4.6]]) put(Goods.good("fern", { h, mat: fern }), x, z, ry, 0.003);
  // what the bell stands on, and the lantern that somebody brought
  const stump = put(W.model("tree_stump_01", { h: 0.05 }), 0.53, 0.09, 0.7, 0.006);
  const lamp = put(W.model("Lantern_01", { h: 0.105 }), -0.47, 0.2, 0.6, 0.001, false), fire = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 12, 10).scale(1, 2.1, 1), new THREE.MeshBasicMaterial({ color: 0xffd394 })), glow = W.lightLantern(lamp, 0.105);
  fire.position.set(-0.47, Y + 0.037, 0.2);
  glow.position.copy(fire.position);
  g.add(fire, glow);
  const down = new THREE.Raycaster(V(0.53, Y + 0.3, 0.09), V(0, -1, 0));
  g.updateMatrixWorld(true);
  const high = down.intersectObject(stump, true)[0]?.point.y ?? Y;
  salt(g);
  return { ground, lamp, fire, glow, high };
}
/** Somebody has drawn the rows on the ground with salt, by hand. */
function salt(g) {
  const map = W.canvasTex(1024, 192, (c) => {
    c.clearRect(0, 0, 1024, 192);
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const line = (x0, y0, x1, y1) => { const n = Math.hypot(x1 - x0, y1 - y0) * 5; for (let i = 0; i < n; i++) { const k = i / n, thin = 0.35 + 0.65 * Math.abs(Math.sin(k * 9 + x0 + y0)), o = (rnd() + rnd() - 1) * 7 * thin, wob = Math.sin(k * 14 + y0) * 2.5; c.fillStyle = `rgba(255,255,255,${(0.12 + 0.5 * rnd()) * thin})`; const r = 0.6 + rnd() * 1.7; c.beginPath(); c.arc(x0 + (x1 - x0) * k + (x0 === x1 ? o + wob : 0), y0 + (y1 - y0) * k + (y0 === y1 ? o + wob : 0), r, 0, 7); c.fill(); } };
    line(18, 20, 1006, 20); line(1006, 172, 18, 172); line(20, 20, 20, 172); line(1004, 172, 1004, 20);
  });
  for (const z of [0.2536, 0.1134, -0.0945, -0.2306]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.124), new THREE.MeshStandardMaterial({ map, color: 0xcfd3d8, roughness: 1, transparent: true, opacity: z > 0 ? 0.85 : 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.rotation.x = -Math.PI / 2; m.position.set(0.01, Y + 0.0008, z); m.receiveShadow = true; m.renderOrder = 1;
    if (z < 0) m.rotation.z = Math.PI;
    g.add(m);
  }
}
/** Fog that lies on the water and between the trunks. */
function mist(g) {
  const map = W.canvasTex(256, 64, (c) => { const q = c.createRadialGradient(128, 32, 4, 128, 32, 126); q.addColorStop(0, "rgba(255,255,255,.8)"); q.addColorStop(1, "rgba(255,255,255,0)"); c.clearRect(0, 0, 256, 64); c.save(); c.translate(0, 24); c.scale(1, 0.25); c.fillStyle = q; c.fillRect(0, -100, 256, 260); c.restore(); });
  const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, opacity: 0.13, color: 0x8fa6c8, blending: THREE.AdditiveBlending });
  const veils = [[0.3, -1.0, 1.9, 0.12], [-0.5, -1.4, 2.6, 0.2], [0.6, -1.9, 3.2, 0.26], [-0.2, -2.5, 4.6, 0.4], [0.5, -3.3, 6, 0.6], [-0.4, -4.3, 8, 0.9]].map(([x, z, w, h]) => { const v = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); v.position.set(x, WET + h * 0.42, z); v.userData.x = x; v.renderOrder = 4; g.add(v); return v; });
  return { mat, veils };
}

// ---------- the water ----------
const DOWN = 5; // the layer of what is seen in the water. Some of it is in this layer only: it isn't there when you look up
/** Black water among the trunks. It shows the wood and the moon again, and somebody between the trunks who isn't there. */
function water(g) {
  const geo = new THREE.PlaneGeometry(10, 6.5, 140, 90).rotateX(-Math.PI / 2).translate(0, 0, -3.65), at = geo.attributes.position, deep = new Float32Array(at.count);
  for (let i = 0; i < at.count; i++) deep[i] = WET - height(at.getX(i), at.getZ(i));
  geo.setAttribute("deep", new THREE.BufferAttribute(deep, 1));
  const rt = new THREE.WebGLRenderTarget(960, 540, { type: THREE.HalfFloatType }), eye = new THREE.PerspectiveCamera(), project = new THREE.Matrix4();
  eye.layers.set(DOWN);
  const mat = new THREE.ShaderMaterial({
    uniforms: { seen: { value: rt.texture }, project: { value: project }, t: { value: 0 }, stir: { value: 0 }, drop: { value: 9 }, air: { value: new THREE.Color() }, light: { value: new THREE.Color() }, thick: { value: 0.2 } },
    vertexShader: `attribute float deep; uniform mat4 project; varying vec4 vP; varying vec3 vW; varying float vDeep, vFar; void main(){ vDeep = deep; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vP = project * w; vec4 p = viewMatrix * w; vFar = -p.z; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform sampler2D seen; uniform float t, stir, drop, thick; uniform vec3 air, light; varying vec4 vP; varying vec3 vW; varying float vDeep, vFar; ${NOISE}
      float swell(vec2 p){ return fbm(p * vec2(5., 11.) + vec2(t * .10, t * .16)) + .45 * n(p * vec2(17., 40.) - vec2(t * .2, t * .5)); }
      void main(){
        vec2 p = vW.xz, e = vec2(.012, 0.); float s = swell(p); vec2 d = vec2(swell(p + e) - s, swell(p + e.yx) - s);
        // rings, from where she stands at the edge
        vec2 o = p - vec2(.05, -.55); float r = length(o); d += o / r * sin(r * 46. - drop * 9.) * exp(-pow((r - drop * .42) * 2.4, 2.)) * .22 * stir * exp(-drop * .35);
        vec3 look = normalize(cameraPosition - vW); float graze = pow(1. - max(look.y, 0.), 3.);
        vec2 uv = vP.xy / vP.w + d * vec2(.022, .085) * (1. + stir * .5);
        vec3 c = texture2D(seen, clamp(uv, .002, .998)).rgb * mix(.42, .95, graze) + light * .006;
        c = mix(c, air, (1. - exp(-vFar * vFar * thick * thick * 1.2)) * .5);
        float wet = smoothstep(.0, .014, vDeep);
        c += light * .10 * smoothstep(.0, .004, vDeep) * smoothstep(.012, .004, vDeep) * (.4 + .6 * n(p * 60.));
        gl_FragColor = vec4(c, wet * .97);
      }`, transparent: true, depthWrite: true, fog: false,
  });
  const m = new THREE.Mesh(geo, mat), plane = new THREE.Plane(), cut = new THREE.Vector4(), far = V(0, 0, 0), dir = V(0, 0, 0);
  m.position.y = WET;
  m.renderOrder = 3;
  m.onBeforeRender = (r, scene, camera) => {
    if (camera === eye || !S) return;
    // the same eye, as far under the water as you are over it
    camera.getWorldPosition(far); camera.getWorldDirection(dir);
    eye.position.set(far.x, 2 * WET - far.y, far.z);
    eye.up.set(0, 1, 0).applyQuaternion(camera.quaternion); eye.up.y *= -1; eye.up.negate();
    eye.lookAt(far.set(eye.position.x + dir.x, eye.position.y - dir.y, eye.position.z + dir.z));
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.updateMatrixWorld();
    project.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    // only what is over the water
    plane.setFromNormalAndCoplanarPoint(up, far.set(0, WET, 0)).applyMatrix4(eye.matrixWorldInverse);
    cut.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const P = eye.projectionMatrix.elements, x = (Math.sign(cut.x) + P[8]) / P[0], y = (Math.sign(cut.y) + P[9]) / P[5], w = (1 + P[10]) / P[14];
    cut.multiplyScalar(2 / (cut.x * x + cut.y * y - cut.z + cut.w * w));
    P[2] = cut.x; P[6] = cut.y; P[10] = cut.z + 1; P[14] = cut.w;
    const was = r.getRenderTarget(), shadows = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(rt); r.clear(); r.render(scene, eye);
    r.shadowMap.autoUpdate = shadows; r.setRenderTarget(was);
  };
  g.add(m);
  // who stands in it
  const folk = pictures(22, `float a = at(vUv); a = clamp((a - .5) / max(fwidth(a), .03) + .5, 0., 1.) * vHow.x * smoothstep(0., .1, vUv.y); gl_FragColor = vec4(mix(colour, far, (1. - exp(-vFar * vFar * thick * thick)) * .5), a);`, { depthTest: true });
  folk.mesh.layers.set(DOWN);
  folk.mesh.renderOrder = 2;
  g.add(folk.mesh);
  let k = 5; const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
  const them = Array.from({ length: folk.n }, (_, i) => { const z = -0.95 - ((i * 3) % 8) * 0.17 - rnd() * 0.12, name = ["wren3", "tobias3", "ines3", "tobias3", "reaper", "ines3", "wren3"][i % 7]; folk.set(i, name, rnd() > 0.5 ? 1 : -1); return { name, z, x: (i % 2 ? 1 : -1) * (0.098 + 0.034 * (i >> 1) - 0.12 * (i > 13)), h: 0.27 + 0.05 * rnd(), there: 0, w: rnd() * 6 }; });
  return { m, mat, rt, folk, them };
}
/** Grass where nobody has trodden, and reeds along the water. */
function grass(g) {
  const blade = (x, z, h, lean, turn, out) => { const c = Math.cos(turn), d = Math.sin(turn), w = 0.0016; for (let i = 0; i < 4; i++) { const k0 = i / 4, k1 = (i + 1) / 4, P = (k, e) => { const b = lean * k * k, ww = e * w * (1 - k * 0.92); return [x + c * ww + d * b, h * k * (1 - 0.18 * k * Math.abs(lean) / 0.03), z - d * ww + c * b]; }; const a = P(k0, -1), b = P(k0, 1), e = P(k1, -1), f = P(k1, 1); out.push(...a, ...b, ...e, ...e, ...b, ...f); } };
  let s = 91; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const tuft = []; for (let i = 0; i < 11; i++) blade((rnd() - 0.5) * 0.022, (rnd() - 0.5) * 0.022, 0.55 + rnd() * 0.45, (rnd() - 0.3) * 0.035, rnd() * 6.283, tuft);
  const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(tuft, 3)), at = [];
  const add = (x, z, h) => at.push([x, height(x, z) - 0.002, z, h, rnd() * 6.283]);
  for (let i = 0; i < 5200 && at.length < 1700; i++) {
    const x = (rnd() - 0.5) * 3.4, z = -0.95 + rnd() * 1.75, edge = shore(x) - z, wild = smooth(0.46, 0.75, Math.abs(x)) + smooth(0.42, 0.62, z);
    if (edge > 0.13 || Math.hypot(x - 0.53, z - 0.09) < 0.08 || Math.hypot(x + 0.47, z - 0.2) < 0.05) continue;
    if (edge > -0.1) { if (rnd() < 0.75 * (0.25 + smooth(0.12, 0.5, Math.abs(x - 0.08)))) add(x, z, 0.05 + rnd() * 0.09 * (0.4 + smooth(0.2, 0.7, Math.abs(x)))); }
    else if (n2(x * 5, z * 5) * wild > 0.32 && rnd() < wild) add(x, z, 0.018 + rnd() * 0.034);
  }
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, wind: { value: 0 }, light: { value: new THREE.Color() }, air: { value: new THREE.Color() }, thick: { value: 0.2 } },
    vertexShader: `uniform float t, wind; varying float vUp, vFar, vRnd; void main(){ vUp = position.y; vec3 at = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz; vRnd = fract(sin(dot(at.xz, vec2(12.9, 78.2))) * 43758.5); vec4 w = instanceMatrix * vec4(position, 1.); float h = w.y - at.y;
      float g = sin(t * 1.3 + at.x * 5. + at.z * 3.) * .5 + sin(t * 2.9 + at.x * 13.) * .22; w.x += h * position.y * (.10 + .55 * wind) * (g + wind * .5); w.z += h * position.y * .14 * g; vec4 p = modelViewMatrix * w; vFar = -p.z; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform vec3 light, air; uniform float thick; varying float vUp, vFar, vRnd; void main(){ vec3 c = mix(vec3(.006, .010, .009), light * vec3(.10, .125, .10) * (.45 + .8 * vRnd), vUp * vUp); gl_FragColor = vec4(mix(c, air, 1. - exp(-vFar * vFar * thick * thick)), 1.); }`, side: THREE.DoubleSide,
  });
  const m = new THREE.InstancedMesh(geo, mat, at.length);
  at.forEach(([x, y, z, h, a], i) => m.setMatrixAt(i, tmp.compose(pos.set(x, y, z), q.setFromAxisAngle(up, a), size.set(1, h, 1))));
  m.frustumCulled = false;
  g.add(m);
  return m;
}
const n2 = (x, z) => 0.5 + 0.25 * (Math.sin(x * 1.3 + Math.sin(z * 0.9) * 1.7) + Math.sin(z * 1.7 + Math.sin(x * 1.1) * 1.3));
/** Crows. They go up when she does. */
function birds(g, n = 26) {
  const w = [0, 0, 0.5, 0, 0, -0.45, 0.62, 0.02, -0.12, 0.62, 0.02, -0.12, 0, 0, 0.0, 0, 0, 0.5, 0.62, 0.02, -0.12, 0.62, 0.02, 0.22, 0, 0, 0.35, 0.62, 0.02, -0.12, 1.25, 0, 0.34, 0.62, 0.02, 0.22], both = [...w, ...w.map((v, i) => (i % 3 ? v : -v))];
  const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(both, 3)), beat = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  geo.setAttribute("beat", beat);
  const m = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ vertexShader: "attribute float beat; void main(){ vec3 p = position; float k = abs(p.x); p.y += k * beat * .85 - .25 * smoothstep(.6, 1.25, k) * beat; p.x *= 1. - .22 * abs(beat); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.); }", fragmentShader: "void main(){ gl_FragColor = vec4(.004, .005, .008, 1.); }", side: THREE.DoubleSide }), n);
  m.frustumCulled = false;
  m.layers.enable(DOWN);
  g.add(m);
  return { m, beat, all: Array.from({ length: n }, (_, i) => ({ up: 0, a: Math.random() * 6.283, r: 0.4 + Math.random() * 0.9, y: 0.5 + Math.random() * 0.55, v: 0.32 + Math.random() * 0.22, w: Math.random() * 6.283, s: 0.034 + Math.random() * 0.02, wait: (i % 13) * 0.16 })) };
}
/** Leaves: they come down, and when she is up they go round. */
function leaves(g, n = 110) {
  const geo = new THREE.PlaneGeometry(0.011, 0.007, 2, 1), at = geo.attributes.position;
  for (let i = 0; i < at.count; i++) if (Math.abs(at.getX(i)) < 0.001) at.setZ(i, 0.0018); else at.setY(i, at.getY(i) * 0.12); // pointed at both ends
  geo.computeVertexNormals();
  const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x6d4a2a, roughness: 0.9, side: THREE.DoubleSide }), n);
  m.frustumCulled = false;
  g.add(m);
  const all = Array.from({ length: n }, () => ({ a: Math.random() * 6.283, d: 0.22 + Math.random() * 0.95, y: Math.random() * 0.75, s: 0.6 + Math.random() * 0.8, w: Math.random() * 6.283, v: 0.02 + Math.random() * 0.03 }));
  return { m, all };
}

const tint = new THREE.Color(), tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = V(0, 0, 0), to = V(0, 0, 0), side = V(0, 0, 0), up = V(0, 1, 0), size = V(1, 1, 1), basis = new THREE.Matrix4(), e = new THREE.Euler();

function step(dt) {
  if (!S) return;
  const L = W.lights, now = S.now, goal = LOOKS[S.look], t = G.time, calm = G.reducedFlicker ? 0.4 : 1, slow = 1 - Math.exp(-dt * (S.look === "asks" ? 1.6 : 0.55));
  for (const k of GLIDES) now[k] += (goal[k] - now[k]) * slow;
  now.spot.lerp(S.goal.spot, slow); now.sky.lerp(S.goal.sky, slow);
  S.kick *= Math.exp(-dt * 1.7);
  const sky = S.sky.material.uniforms, breath = 1 + (G.reducedFlicker ? 0 : 0.035 * Math.sin(t * 0.7) * (1 + 2 * now.red)) - 0.35 * S.held;
  S.held += (S.hold - S.held) * (1 - Math.exp(-dt * 1.2));
  sky.t.value = t; sky.size.value = now.moon * (1 + 0.012 * S.kick); sky.red.value = now.red; sky.dim.value = breath * (1 - 0.93 * S.shut); sky.ground.value.copy(now.sky).multiplyScalar(1.5);
  W.scene.fog.color.copy(now.sky); W.scene.background.copy(now.sky);
  L.spot.color.copy(now.spot); const lit = 1 - 0.97 * S.shut; L.base.spot = now.power * breath * lit; L.base.fill = now.fill * (1 - 0.6 * S.shut); L.hemi.intensity = (0.5 + 0.35 * now.red) * (0.25 + 0.75 * lit); L.cold.intensity = (1.5 - 0.3 * now.red) * lit; L.fight = lit * 1.25;
  L.back.color.copy(now.spot); L.cold.color.copy(PALE);
  W.air.thick = now.thick;
  S.mist.mat.color.copy(now.spot).lerp(PALE, 0.35 * now.red).multiplyScalar((0.62 - 0.34 * now.red) * breath * lit); S.mist.veils.forEach((v, i) => { v.position.x = v.userData.x + Math.sin(t * 0.06 + i * 1.7) * 0.22; });
  Her.under(tint.copy(now.spot).lerp(PALE, 0.35));
  watches(dt);
  if (S.look === "over") S.clear = Math.min(1, S.clear + dt * 0.3);
  play(dt);

  // the water, and who stands in it
  const w = S.water, wu = w.mat.uniforms, fu = w.folk.mat.uniforms, wind = (now.whirl + 1.6 * S.kick) * calm;
  S.drop += dt;
  wu.t.value = t; wu.stir.value = Math.min(1, now.whirl * 0.5 + S.rings); S.rings *= Math.exp(-dt * 0.35); wu.drop.value = S.drop;
  wu.air.value.copy(now.sky); wu.light.value.copy(now.spot).multiplyScalar(breath * lit); wu.thick.value = W.scene.fog.density;
  fu.colour.value.set(0x010204); fu.far.value.copy(now.sky); fu.thick.value = W.scene.fog.density;
  S.near += ((S.look === "asks" ? 1 : 0) - S.near) * (1 - Math.exp(-dt * 0.5)); // when she asks they come closer together
  w.them.forEach((o, i) => {
    o.there += Math.max(-dt * 0.6, Math.min(dt * 0.35, (i < goal.deep ? 1 : 0) - o.there));
    const x = 0.03 + (o.x + (i > 5 ? 0.02 : 0.008) * Math.sin(t * 0.13 + o.w)) * (1.08 - o.z) * (1 - 0.42 * S.near), k = o.h / tall[o.name];
    to.set(W.camera.position.x - x, 0, W.camera.position.z - o.z).normalize(); side.set(to.z, 0, -to.x);
    w.folk.mesh.setMatrixAt(i, tmp.compose(pos.set(x, WET - 0.004, o.z), q.setFromRotationMatrix(basis.makeBasis(side, up, to)), size.set(k, k, 1)));
    w.folk.how.setXYZW(i, o.there, 0.02 * Math.sin(t * 0.4 + o.w), 0, 0);
  });
  w.folk.mesh.instanceMatrix.needsUpdate = w.folk.how.needsUpdate = true;
  const gu = S.grass.material.uniforms;
  gu.t.value = t; gu.wind.value = Math.min(1.2, wind); gu.light.value.copy(wu.light.value); gu.air.value.copy(now.sky); gu.thick.value = W.scene.fog.density;

  // crows round the moon
  S.birds.all.forEach((b, i) => {
    const want = i < goal.birds;
    if (want && b.wait > 0) b.wait -= dt; else b.up += Math.max(-dt * 0.12, Math.min(dt * 0.3, (want ? 1 : 0) - b.up));
    b.a += dt * b.v * calm; b.w += dt * (9 - 3 * b.up);
    const k = smooth(0, 1, b.up), glide = 0.35 + 0.65 * smooth(-0.4, 0.5, Math.sin(b.a * 1.7 + i));
    pos.set(0.1 + Math.cos(b.a) * b.r * (0.55 + 0.45 * k), WET + 0.25 + k * b.y + 0.05 * Math.sin(b.a * 2.3 + i), -2.7 + Math.sin(b.a) * b.r * 0.7);
    S.birds.beat.array[i] = Math.sin(b.w) * glide + 0.12;
    S.birds.m.setMatrixAt(i, tmp.compose(pos, q.setFromEuler(e.set(0.18, -b.a + Math.PI, 0.35, "YXZ")), size.setScalar(b.up > 0.01 ? b.s * smooth(0, 0.12, b.up) : 1e-5)));
  });
  S.birds.beat.needsUpdate = S.birds.m.instanceMatrix.needsUpdate = true;

  // leaves
  S.leaves.all.forEach((l, i) => {
    l.a += dt * (S.wrong ? -1.6 : 1) * (0.05 + wind * (0.75 - 0.35 * l.d)); l.w += dt * (1.2 + wind * 3.5) * l.s;
    l.y += dt * (wind * 0.16 * Math.sin(l.w * 0.31 + i) - l.v * (1 - 0.85 * now.whirl));
    if (l.y < 0) { l.y = 0.62 + Math.random() * 0.2; l.d = 0.22 + Math.random() * 0.95; }
    if (l.y > 0.85) l.y = 0.85;
    pos.set(Math.cos(l.a) * l.d * 1.15 + 0.02 * Math.sin(l.w), Y + 0.01 + l.y, Math.sin(l.a) * l.d - 0.25);
    S.leaves.m.setMatrixAt(i, tmp.compose(pos, q.setFromEuler(e.set(l.w, l.w * 0.7 + i, l.w * 0.4)), size.setScalar(l.s * smooth(0.25, 0.5, pos.distanceTo(W.camera.position))))); // none right before your eyes
  });
  S.leaves.m.instanceMatrix.needsUpdate = true;
  const k = Math.max(0, Math.min(1, L.level)), burn = 0.9 + 0.1 * Math.sin(t * 7.3) * calm;
  S.set.fire.scale.setScalar(0.6 + 0.4 * k * burn); S.set.glow.material.opacity = 0.75 * k * burn;

  // the last pass: the moon's light comes between the trunks towards you (world.js)
  const u = W.uniforms(), m = to.copy(MOON).project(W.camera);
  u.mood.value = 12; u.amt.value = 0.7 - 0.25 * now.red; u.deep.value = now.red; u.sun.value.set(m.x * 0.5 + 0.5, m.y * 0.5 + 0.5);
  u.tone.value.set(0.58 + 0.40 * now.red, 0.92 - 0.18 * now.red, 1.34 - 0.34 * now.red); u.drain.value = 0.3 - 0.16 * now.red;
}

/** Puts everything of the room away and the wood in its place. It is dark while this happens. */
function build() {
  Mood.settle(); // or the light of the board goes on coming up in here
  const L = W.lights, g = new THREE.Group(), keep = new Set([T.T.die, T.T.bell, T.T.field, Pocket.things]);
  const hidden = [T.T.parlour.group, ...T.T.root.children.filter((o) => !keep.has(o) && o.visible && !(o.isMesh && o.material?.blending === THREE.AdditiveBlending))].filter((o) => o?.visible);
  const was = { bg: W.scene.background.clone(), fog: W.scene.fog.color.clone(), density: W.scene.fog.density, thick: W.air.thick, base: { ...L.base }, hemi: [L.hemi.color.clone(), L.hemi.intensity], cold: [L.cold.color.clone(), L.cold.intensity, L.cold.position.clone()],
    spot: [L.spot.color.clone(), L.spot.position.clone(), L.spot.target.position.clone(), L.spot.angle, L.spot.penumbra, L.spot.decay], fill: [L.fill.color.clone(), L.fill.position.clone()], foe: [L.foe.color.clone(), L.foe.position.clone(), L.foe.target.position.clone(), L.foe.angle], back: [L.back.color.clone(), L.back.position.clone()], fight: L.fight, level: L.level };
  hidden.forEach((o) => { o.visible = false; });
  // other things that belong to the room but hang on the scene itself
  const loose = W.scene.children.filter((o) => o.visible && !o.isLight && o !== T.T.root && o !== T.T.parlour.group && !o.isCamera && o.type !== "Object3D");
  loose.forEach((o) => { o.visible = false; });
  W.scene.add(g);
  document.body.classList.add("wild");
  const set = wood(g), back = sky();
  T.standWild(true, set.high);
  g.add(back);
  back.layers.enable(DOWN);
  const lights = [L.hemi, L.spot, L.fill, L.cold, L.lantern, L.foe, L.back, L.stage];
  lights.forEach((l) => l.layers.enable(DOWN)); // or the wood in the water would need other shaders
  const shown = theatre();
  L.spot.map = shown.rt.texture;
  W.scene.fog.density = 0.2;
  L.hemi.color.set(0x3a4d70); L.hemi.intensity = 0.42;
  L.spot.position.set(0.12, Y + 1.75, -2.55); L.spot.target.position.set(0.02, Y, 0.05); L.spot.angle = 0.6; L.spot.penumbra = 0.6; L.spot.target.updateMatrixWorld();
  L.fill.color.set(0xff9440); L.fill.position.set(-0.38, Y + 0.13, 0.42);
  L.cold.position.set(0.55, Y + 0.7, 1.15); L.cold.intensity = 0.8;
  L.back.position.set(-0.45, Y + 0.4, -0.75);
  L.foe.color.set(0xb4c3e2); L.foe.position.set(0.3, Y + 0.75, 0.75); L.foe.target.position.set(0.02, Y + 0.2, -0.24); L.foe.angle = 0.3; L.foe.target.updateMatrixWorld();
  L.fight = 1;
  S = { g, set, sky: back, lights, theatre: shown, water: water(g), grass: grass(g), birds: birds(g), mist: mist(g), leaves: leaves(g), hidden, loose, was, look: "sits", goal: { spot: new THREE.Color(), sky: new THREE.Color() }, now: null, gone: 0, kick: 0, hold: 0, held: 0, shut: 0, low: false, clear: 0, drop: 9, rings: 0, near: 0, gen: G.gen };
  S.off = W.onFrame((dt) => step(Math.min(dt, 0.1)));
}
/** What it is like from now on. now: at once. */
export function look(name, now = false) {
  if (!S || (S.look === name && S.now)) return;
  const l = LOOKS[name];
  S.look = name;
  S.hold = 0;
  S.goal.spot.set(l.spot); S.goal.sky.set(l.sky);
  if (now || !S.now) {
    S.now = { ...l, spot: new THREE.Color(l.spot), sky: new THREE.Color(l.sky) };
    S.theatre.goes.forEach((g, i) => { g.there = i < l.past ? 1 : 0; });
    S.water.them.forEach((o, i) => { o.there = i < l.deep ? 1 : 0; });
    S.birds.all.forEach((b, i) => { b.up = i < l.birds ? 1 : 0; });
  } else if (name === "risen") { A.play("gong", { gain: 0.5, rate: 0.55 }); A.play("ghostly", { gain: 0.35, rate: 0.6, low: 1400 }); S.kick = 1.6; A.play("crow", { gain: 0.3, rate: 0.8 }); rings(); }
  else if (name === "up") { A.play("ghostly", { gain: 0.24, rate: 0.75, low: 1200 }); A.play("wind", { gain: 0.35, dur: 6 }); S.kick = 1.1; A.play("crow", { gain: 0.22, rate: 0.9 }); rings(); }
  else if (name === "over") A.play("wind", { gain: 0.3, rate: 0.8, dur: 5 });
  A.scene({ rain: 0, music: l.music }, name === "asks" ? { out: 0.5 } : name === "risen" ? { up: 1.2, from: l.at } : { from: l.at });
}
/** A heavy blow: the leaves feel it, the hands on the ground lunge, and if it is for everybody, the water shakes. */
export const stir = (k = 1) => { if (S) { S.kick = Math.max(S.kick, k); if (k > 1) rings(); } };
/** Something has touched the water. */
const rings = () => { S.drop = 0; S.rings = 1; };
/** She draws back: the light goes with her. */
export const hold = (on) => { if (S) S.hold = on ? 1 : 0; };
export const on = () => !!S;
export const peek = () => S; // for looking at it from the console

/** While everything is the wrong way round the leaves go the other way, and faster. */
export const backwards = (on) => { if (!S || !!on === !!S.wrong) return; S.wrong = !!on; if (on) { S.kick = Math.max(S.kick, 1); rings(); A.play("wind", { gain: 0.3, rate: 0.6, dur: 4 }); } };
/**
 * She looks on from between the trees: she flickers in, stands there for a while, and flickers or fades away. Then there is nobody for some time,
 * and after that she is somewhere else. Once the statue has cracked she comes back sooner.
 */
const WATCHES = [[-0.62, -0.62, 0.3], [0.7, -0.5, 0.3], [-0.24, -1.0, 0.34], [0.46, -0.95, 0.34], [-0.55, -0.28, 0.27], [0.58, -0.2, 0.27], [-0.86, -0.9, 0.33], [0.9, -0.85, 0.33]];
/** One visit, to somewhere she wasn't the last time: { at, steps: [[seconds, how much of her there is], ...] }. */
function visit(last) {
  const any = (a, b) => a + Math.random() * (b - a), fade = (from, to, t) => Array.from({ length: 24 }, (_, k) => [t / 24, from + ((to - from) * (k + 1)) / 24]);
  const at = (last + 1 + Math.floor(Math.random() * (WATCHES.length - 1))) % WATCHES.length;
  if (G.reducedFlicker) return { at, steps: [...fade(0, 0.96, 1.4), [any(4, 7), 0.96], ...fade(0.96, 0, 1.4)] };
  const steps = [[any(0.04, 0.07), 0.45], [any(0.1, 0.25), 0], [any(0.05, 0.09), 0.8], [any(0.06, 0.12), 0.1], [any(0.05, 0.1), 0.6], [any(0.04, 0.08), 0.25]];
  // while she stands there she fails once or twice, like a bad lamp
  for (let i = 0, n = 2 + Math.floor(Math.random() * 2); i < n; i++) { if (i) steps.push([any(0.04, 0.08), 0.15], [any(0.06, 0.14), 0.8], [any(0.03, 0.06), 0.3]); steps.push([any(1.6, 3), 0.96]); }
  if (Math.random() < 0.5) steps.push(...fade(0.96, 0, any(1, 1.8)));
  else steps.push([any(0.04, 0.07), 0.2], [any(0.08, 0.16), 0.85], [any(0.05, 0.1), 0.05], [any(0.06, 0.12), 0.5], [0.05, 0]);
  return { at, steps };
}
function watches(dt) {
  const w = (S.watch ??= { wait: 5, i: -1, steps: [], left: 0 }), up = S.look === "up";
  if (w.fig) {
    if (w.fig.parent !== S.g) { w.fig = null; return; } // somebody else has her now
    if ((w.left -= dt) > 0) return;
    const next = w.steps.shift();
    if (!next || !/^(sits|up)$/.test(S.look)) { w.fig.removeFromParent(); w.fig = null; w.wait = up ? 6 + Math.random() * 7 : 9 + Math.random() * 10; return; }
    Her.there(next[1]);
    w.left = next[0];
    return;
  }
  if (!/^(sits|up)$/.test(S.look) || !Her.free() || (w.wait -= dt) > 0) return;
  const v = visit(w.i);
  w.i = v.at; w.steps = v.steps; w.left = 0;
  stood(...WATCHES[v.at]);
  w.fig = S.her;
}
function stood(x, z, h, y = height(x, z), there = 0.01) {
  S.her = Her.figure(h, there);
  S.her.position.set(x, y, z);
  S.her.rotation.y = Math.atan2(W.camera.position.x - x, W.camera.position.z - z);
  S.g.add(S.her);
}
/** The statue is gone, and in what is left of it she stands: she was in there the whole time. */
export function herself(at) {
  if (!S || !Her.ready()) return;
  if (S.watch) S.watch.fig = null; // she isn't looking on any more
  stood(at.x, at.z, 0.27, at.y);
  tween(3.2, (k) => { if (S?.her?.parent === S?.g) Her.there(Math.max(0.01, k)); });
}
/** The light goes for a moment; what happens in the dark is not seen. */
export async function shut(then) {
  const me = S, dim = (to, dur) => { const a = me.shut; return tween(dur, (k) => { me.shut = a + (to - a) * k; }); };
  await dim(1, G.reducedFlicker ? 0.8 : 0.3);
  then();
  A.play("creak", { gain: 0.2, rate: 0.5, dur: 1 });
  await wait(0.7);
  await dim(0, 0.8);
}

/** While things happen the marks on the ground go; the view stays where you can see them all. */
export function eyes(low, dur = 0.9) {
  if (!S || G.auto) return;
  if (S.low === low) return;
  S.low = low;
  document.body.classList.toggle("low", low);
  return T.frameBoard(dur);
}

/** The lamp goes out, and it isn't a table that you are standing at. f: the fight. */
export async function enter(f, stand) {
  if (S) return;
  const u = W.uniforms().black, gen = G.gen, first = f.turn === 1 && !f.shown && !f.offer && lookOf(f) === "sits";
  A.scene({ rain: 0, music: null }, { out: 0.8 });
  A.play("switch", { gain: 0.2, rate: 0.6 });
  await tween(first ? 0.7 : 0.3, (k) => { u.value = Math.max(u.value, k); });
  await prepare();
  if (gen !== G.gen) return;
  build();
  stand();
  if (first) { W.rig.pos.set(0.06, Y + 0.2, 0.9); W.rig.look.set(0.24, Y + 0.62, -4); W.rig.fov = 46; } else { T.frameBoard(0.001); }
  look(lookOf(f), true);
  step(0.016);
  // only what is there is made ready, a little in each frame, and it isn't drawn until then
  const things = [S.g, T.T.die, T.T.bell, T.T.field, Pocket.things].filter((o) => o?.visible), me = S;
  if (Her.free()) stood(0, -1, 0.3, Y, 1);
  things.forEach((o) => { o.visible = false; });
  await Promise.race([W.readyLater(things, () => gen === G.gen && S === me), wait(5)]);
  things.forEach((o) => { o.visible = true; });
  if (S.her?.parent === S.g) Her.release();
  if (gen !== G.gen) return;
  A.play("wind", { gain: 0.3, dur: 7 });
  if (!first) return tween(0.8, (k) => { u.value = 1 - k; });
  tween(2.2, (k) => { u.value = 1 - k; });
  // the moon first, over the water; then down to where you stand
  await wait(1.9);
  if (gen !== G.gen) return;
  await T.frameBoard(3.1);
}
/** She gets up again as something else. The light goes three times, and each time she is nearer. g: her group, where it will stand. */
export async function come(g, f) {
  if (!S) return;
  const at = g.position.clone(), gen = G.gen, me = S, far = [[0.16, -1.45], [-0.05, -0.85], [at.x, at.z]];
  const shut = (to, dur) => { const a = me.shut; return tween(dur, (k) => { me.shut = a + (to - a) * k; }); };
  g.visible = false;
  look(lookOf(f));
  await wait(1.1);
  for (const [i, [x, z]] of far.entries()) {
    if (gen !== G.gen || S !== me) return;
    await shut(G.reducedFlicker ? 0.6 : 1, G.reducedFlicker ? 0.6 : 0.16);
    g.visible = true;
    g.position.set(x, i === 2 ? at.y : height(x, z), z);
    A.play("creak", { gain: 0.16 + 0.07 * i, rate: 0.55, dur: 0.8 });
    await wait(0.22);
    await shut(0, i === 2 ? 0.9 : 0.35);
    if (i < 2) await wait(0.55);
  }
  if (gen !== G.gen || S !== me) return;
  g.position.copy(at);
  S.kick = 1.4;
}
/** What becomes of it: the moon is white again and the shadows lie where they belong; or it gets dark. */
export async function end(won) {
  if (!S) return;
  const gen = G.gen;
  if (won) { eyes(false, 2); look("over"); await wait(4.6); } else { S.hold = 1; await wait(0.8); }
  if (gen === G.gen) await leave(won ? 1.8 : 0.9);
}
/** Out of it again, in the dark. The dark stays: whoever comes next lifts it. */
export async function leave(dur = 1.1) {
  if (!S) return;
  const u = W.uniforms().black, gen = G.gen;
  await tween(dur, (k) => { u.value = Math.max(u.value, k); });
  if (gen === G.gen) drop();
}
/** At once, whatever was going on. */
export function drop() {
  if (!S) return;
  const { was } = S, L = W.lights, u = W.uniforms();
  S.off();
  document.body.classList.remove("low", "wild");
  S.g.removeFromParent();
  Her.release();
  L.spot.map = null;
  S.lights.forEach((l) => l.layers.disable(DOWN));
  for (const c of [S.theatre.p, S.water.folk]) c.mesh.dispose();
  for (const o of [S.sky, S.set.ground, S.leaves.m, S.water.m, S.grass, S.birds.m, S.theatre.p.mesh, S.water.folk.mesh]) { o.geometry.dispose(); o.material.dispose(); }
  S.theatre.rt.dispose(); S.water.rt.dispose();
  S.mist.mat.map.dispose(); S.mist.mat.dispose();
  [...S.hidden, ...S.loose].forEach((o) => { o.visible = true; });
  S = null;
  T.standWild(false);
  W.scene.background.copy(was.bg); W.scene.fog.color.copy(was.fog); W.scene.fog.density = was.density; W.air.thick = was.thick;
  Object.assign(L.base, was.base);
  L.hemi.color.copy(was.hemi[0]); L.hemi.intensity = was.hemi[1];
  L.cold.color.copy(was.cold[0]); L.cold.intensity = was.cold[1]; L.cold.position.copy(was.cold[2]);
  L.spot.color.copy(was.spot[0]); L.spot.position.copy(was.spot[1]); L.spot.target.position.copy(was.spot[2]); L.spot.angle = was.spot[3]; L.spot.penumbra = was.spot[4]; L.spot.target.updateMatrixWorld();
  L.fill.color.copy(was.fill[0]); L.fill.position.copy(was.fill[1]);
  L.foe.color.copy(was.foe[0]); L.foe.position.copy(was.foe[1]); L.foe.target.position.copy(was.foe[2]); L.foe.angle = was.foe[3]; L.foe.target.updateMatrixWorld(); L.back.color.copy(was.back[0]); L.back.position.copy(was.back[1]); L.fight = was.fight;
  u.mood.value = u.amt.value = u.deep.value = u.drain.value = 0;
}
T.onReset(drop);
