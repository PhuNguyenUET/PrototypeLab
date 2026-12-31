// The five endings, each a place to look at while its lines go by.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as U from "./ui.js";
import * as D from "./data.js";
import * as People from "./people.js";
import * as T from "./table.js";
import * as Film from "./film.js";
import { handShadow } from "./opening.js";
import * as Forest from "./forest.js";
import * as Prints from "./prints.js";
import * as Goods from "./goods.js";
import { chest } from "./box.js";

const { THREE, G, mesh, plain, box, surface, canvasTex, wait, tween } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

let P, app, undo = [];
export function init(parlour, host) { P = parlour; app = host; }
export function end() {
  for (const fn of undo.splice(0).reverse()) fn();
  app?.querySelectorAll(".poster, .photo, .endcard").forEach((e) => e.remove());
}

function stage() {
  const g = new THREE.Group();
  W.scene.add(g);
  undo.push(() => W.scene.remove(g));
  return g;
}
function camera(pos, look, fov) {
  W.rig.manual = false;
  W.rig.sway = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  W.rig.pos.set(...pos);
  W.rig.look.set(...look);
  W.rig.fov = fov;
}
/** Takes the room away and gives the sky a colour. */
function outdoors(sky, density) {
  const back = { bg: W.scene.background.clone(), fog: W.scene.fog.color.clone(), density: W.scene.fog.density, hemi: W.lights.hemi.color.clone(), h: W.lights.hemi.intensity, cold: W.lights.cold.intensity };
  P.group.visible = false;
  T.T.root.visible = false;
  W.scene.background.set(sky);
  W.scene.fog.color.set(sky);
  W.scene.fog.density = density;
  W.lights.level = 0;
  W.lights.cold.intensity = 0;
  undo.push(() => {
    P.group.visible = true;
    T.T.root.visible = true;
    W.scene.background.copy(back.bg);
    W.scene.fog.color.copy(back.fog);
    W.scene.fog.density = back.density;
    W.lights.hemi.color.copy(back.hemi);
    W.lights.hemi.intensity = back.h;
    W.lights.cold.intensity = back.cold;
    W.lights.level = 1;
  });
}
function rain(g, n = 1500) {
  const pos = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const x = (Math.random() - 0.5) * 9, y = Math.random() * 4, z = (Math.random() - 0.5) * 8;
    const long = 0.2 + Math.random() * 0.28;
    pos.set([x, y, z, x + long * 0.07, y + long, z], i * 6);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x9aa6b2, transparent: true, opacity: 0.13, depthWrite: false })));
  const off = W.onFrame((dt) => {
    for (let i = 0; i < n; i++) {
      const k = i * 6 + 1;
      pos[k] -= dt * 8;
      pos[k + 3] -= dt * 8;
      if (pos[k] < 0) { pos[k] += 4; pos[k + 3] += 4; }
    }
    geo.attributes.position.needsUpdate = true;
  });
  undo.push(off);
}
const person = (name, h, x, z, ry, tint = 0x8d8278) => {
  const f = M.figure(name, { h, finish: "paint", base: null, tint });
  f.position.set(x, 0, z);
  f.rotation.y = ry;
  return f;
};
async function lines(list, hold) {
  const gen = G.gen;
  for (const l of list) {
    if (gen !== G.gen) return;
    await U.line(l.text ?? l, { cls: "talk", hold: hold ?? 3 + (l.text ?? l).length * 0.05 });
    await wait(0.3);
  }
}
async function light(to, dur = 1.6) {
  const u = W.uniforms(), from = u.black.value;
  await tween(dur, (k) => (u.black.value = from + (to - from) * k));
}

// ---------- A: the box goes into the ground, in the wood behind the lane ----------
/** b.friends: who is there, and who isn't, because of you. */
const NAME = { tobias: "Tobias", ines: "Ines", wren: "Wren" };
async function buried({ how = "", friends = [] } = {}) {
  const cold_ = how === "cold", of = (f) => ["ines", "tobias", "wren"].filter((who) => (friends.find((x) => x.who === who)?.fate || "here") === f), given = cold_ ? of("given") : [], fell = of("fell"), there = ["ines", "wren", "tobias"].filter((n) => !given.includes(n));
  await Promise.all([Forest.load(), People.load()]);
  outdoors(0x262c34, 0.105);
  W.lights.hemi.color.set(0x8fa0b8);
  W.lights.hemi.intensity = 0.62;
  const g = stage();
  const sun = new THREE.DirectionalLight(0xff9f66, 1.15);
  sun.position.set(-4.5, 2.1, -3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 14 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 5;
  // the sky behind the camera
  const face = new THREE.DirectionalLight(0x8fa6c8, 0.62); face.position.set(1.2, 2.2, 4);
  g.add(sun, sun.target, face, face.target);
  const wood = Forest.wood(), kist = chest(), spade = Forest.spade(wood);
  kist.position.set(0, -0.47, 0.15);
  kist.rotation.y = 0.25;
  g.add(wood.group, kist, spade);
  undo.push(W.onFrame(() => wood.tick(G.time)), () => sun.shadow.map?.dispose());
  // the three of them, looking at the box; or those who are left, close together on the far side of it
  const chestAt = V(0, -0.1, 0.15), them = {};
  const stands = cold_ ? (there.length > 1 ? [[there[0], -0.42, -1.25, 0.2], [there[1], 0.3, -1.36, -0.12]] : [[there[0], -0.1, -1.4, 0.05]]) : [["ines", -0.98, -0.3, 1.2], ["wren", -0.12, -1.0, 0.1], ["tobias", 1.3, -0.85, -0.95]];
  for (const [i, [n, x, z, ry]] of stands.entries()) {
    const p = await People.person(n, "stand", i * 0.12); // the still beginning of the clip: arms down
    p.root.position.set(x, wood.height(x, z), z);
    p.root.rotation.y = ry;
    p.calm = p.energy = 0.03;
    p.look = chestAt;
    p.lookK = 1;
    g.add(p.root);
    them[n] = p;
    undo.push(() => p.dispose());
  }
  // a lantern on the ground, for the digging
  const lantern = W.model("Lantern_01", { h: 0.3 }), glow = new THREE.PointLight(0xffa04a, 1.5, 4, 1.5);
  lantern.position.set(-0.82, wood.height(-0.82, 0.62) - 0.01, 0.62); glow.position.set(-0.78, 0.3, 0.6); W.roundShadow(glow, 512); glow.shadow.bias = -0.002; glow.shadow.normalBias = 0.02;
  g.add(lantern, glow);
  undo.push(() => glow.shadow.map.dispose(), W.onFrame(() => { glow.intensity = 1.5 + Math.sin(G.time * 9) * 0.06 + Math.sin(G.time * 23) * 0.04; }));
  rain(g, 900);
  // filmed: cuts, a line under each, no buttons
  const at = (pos, look, fov, to) => () => ({ pos: V(...pos), look: V(...look), fov, to: V(...(to || pos)) });
  const say = (text) => ({ text }), [door, sleeve, dug, pieces, cold] = D.SLIDES.A.map(say);
  const shot = (id, line, cam, more) => ({ id, line, cam, dur: line ? 3.5 + line.text.length * 0.05 : 6, shake: 0.6, ...more });
  A.scene({ rain: 0.12, music: cold_ ? null : "end" }, { up: 5 });
  const reset = () => (W.uniforms().black.value = 0);
  // very far down, one knock
  const under = (line = null) => shot("under", line, at([0.1, 1.62, 2.5], [0, 0.62, -0.1], 50, [0.08, 1.45, 2.2]), { enter: () => { wood.shape(1); kist.visible = false; if (cold_) for (const p of Object.values(them)) p.root.visible = false; A.scene({ rain: 0.04, dull: true, music: null }); }, cues: [[line ? 3.6 : 2.6, () => A.knocks(1, { muffled: true, gain: 0.35 })]] });
  if (cold_) {
    const [a, b] = [there[0], there[1] || there[0]], t = D.SLIDES.cold(NAME[a], NAME[b], given.map((n) => NAME[n])).map(say), pa = them[a], pb = them[b];
    // they look at the box, or at you: you are where the camera is
    const at_ = (you) => ({ frame: () => { for (const p of Object.values(them)) p.look = you ? W.camera.position : chestAt; } });
    const face = (p, side, near, fov) => { const x = p.root.position.x, z = p.root.position.z, y = p === them.tobias ? 1.52 : 1.37; return at([x + side, y + 0.05, z + near], [x, y, z], fov, [x + side * 0.9, y + 0.05, z + near * 0.9]); };
    return Film.play([
      shot("field", t[0], at([0.1, 1.62, 2.3], [0, 0.95, -0.9], 44, [0.08, 1.6, 2.15]), { ...at_(true), cues: [[0.2, () => A.play("crow", { gain: 0.12 })]] }),
      shot("behind", t[1], at([0.55, 1.35, 0.6], [-0.08, 1.2, -1.3], 34, [0.5, 1.35, 0.52]), at_(true)),
      shot("dug", t[2], at([-0.62, 1.3, 1.45], [0.2, -0.22, 0.12], 46, [-0.58, 1.24, 1.38]), at_(false)),
      shot("pieces", t[3], at([0.1, 0.72, 0.98], [0, -0.36, 0.12], 40, [0.08, 0.62, 0.9]), at_(false)),
      shot("hand", t[4], face(pb, 0.28, 1.05, 27), at_(true)),
      shot("game", t[5], at([0.35, 1.52, 1.5], [-0.05, 1.05, -1.2], 40, [0.33, 1.52, 1.55]), at_(true)),
      shot("killed", t[6], face(pa, -0.16, 0.9, 25), at_(true)),
      under(t[7]),
    ], { reset });
  }
  await Film.play([
    shot("field", door, at([0.1, 1.7, 2.6], [0, 0.72, -0.2], 50, [0.1, 1.68, 2.52]), { cues: [[0.2, () => A.play("birds", { gain: 0.14 })]] }),
    shot("sleeve", sleeve, at([0.35, 1.3, 0.25], [-0.14, 1.08, -1.15], 36, [0.31, 1.3, 0.21])),
    shot("dug", dug, at([-0.62, 1.3, 1.45], [0.2, -0.22, 0.12], 46, [-0.58, 1.24, 1.38])),
    shot("pieces", pieces, at([0.1, 0.72, 0.98], [0, -0.36, 0.12], 40, [0.08, 0.62, 0.9])),
    shot("cold", cold, at([-0.55, 1.36, 0.05], [-0.12, 1.31, -1.15], 26, [-0.52, 1.36, 0])),
    ...(fell.length ? [shot("fell", say(D.FELL(fell.map((n) => NAME[n]))), (() => { const p = them[fell[0]].root.position; return at([p.x * 0.72 + 0.1, 1.34, p.z + 1.25], [p.x, 1.2, p.z], 34, [p.x * 0.72 + 0.09, 1.33, p.z + 1.17]); })())] : []),
    // the field again
    under(),
  ], { reset });
}

/** A wet grey morning behind an open door: bare trees in the haze, and rain in three depths, too fine to be counted. */
const morning = () => new THREE.ShaderMaterial({
  uniforms: { t: { value: 0 } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `
    uniform float t; varying vec2 vUv;
    float h1(float n){ return fract(sin(n * 91.17) * 43758.5453); }
    float n1(float x){ float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.), f * f * (3. - 2. * f)); }
    float fall(vec2 p, float cols, float speed, float len){
      p.x += p.y * .035; float c = floor(p.x * cols), r = h1(c + cols), y = fract(p.y * len + t * speed * (.8 + .4 * r) + r * 7.);
      float x = abs(fract(p.x * cols) - .3 - .4 * h1(c * 3.1));
      return smoothstep(.22, 0., x) * smoothstep(0., .25, y) * smoothstep(1., .55, y) * step(.6, h1(c * 7.7 + floor(p.y * len + t * speed * (.8 + .4 * r) + r * 7.) * 3.3));
    }
    void main(){
      float land = .34 + .012 * n1(vUv.x * 9.), far = land + .10 + .09 * n1(vUv.x * 13. + 4.) + .035 * n1(vUv.x * 60.), near = land + .2 * n1(vUv.x * 5. + 9.) + .05 * n1(vUv.x * 90.);
      vec3 c = mix(vec3(.62, .66, .69), vec3(.36, .42, .49), smoothstep(land, 1., vUv.y));
      c = mix(c, vec3(.47, .51, .53), smoothstep(far + .015, far - .015, vUv.y));
      c = mix(c, vec3(.31, .34, .345), smoothstep(near + .01, near - .01, vUv.y) * .8);
      vec3 ground = mix(vec3(.10, .115, .10), vec3(.33, .355, .35), smoothstep(0., land, vUv.y));
      c = mix(c, ground, smoothstep(land + .006, land - .006, vUv.y));
      float r = fall(vUv, 38., 4.2, 3.) * .16 + fall(vUv + .3, 74., 3.6, 5.) * .10 + fall(vUv + .7, 130., 3., 8.) * .06;
      gl_FragColor = vec4(pow(c, vec3(2.2)) * .85 + r * .34, 1.);
    }` });

// ---------- B: the front door, open, and only you ----------
async function onlyYou() {
  const outer = W.buildOuter(0);
  const g = stage();
  g.add(outer.group);
  T.T.board.visible = T.T.side.visible = false;
  W.lights.level = 0;
  W.lights.hemi.intensity = 0.75;
  const h = W.lights.cold.intensity;
  W.lights.cold.intensity = 0;
  undo.push(() => { W.lights.hemi.intensity = 0.35; W.lights.cold.intensity = h; W.lights.level = 1; P.door.set(0); });
  P.door.set(1.5);
  const x = outer.end;
  const sky = morning();
  undo.push(W.onFrame((dt) => { sky.uniforms.t.value += dt; }), () => sky.dispose());
  const gap = mesh(new THREE.PlaneGeometry(3.2, 3.4), sky, x - 1.1, 1.5, -0.3, false);
  gap.rotation.y = Math.PI / 2;
  const step = mesh(new THREE.BoxGeometry(1.1, 0.1, 2.4), new THREE.MeshStandardMaterial({ color: 0x4a4e50, roughness: 0.35 }), x - 0.6, -0.06, -0.3, false);
  undo.push(() => step.material.dispose());
  const day = new THREE.PointLight(0xbfd0ee, 3.4, 6, 1.4);
  day.position.set(x + 0.45, 1.6, -0.3);
  outer.group.add(gap, step, day);
  outer.front.set(1.5);
  camera([x + 3.1, 1.55, -0.12], [x, 1.12, -0.34], 50);
  A.scene({ rain: 0.16, music: "end" }, { up: 6 });
  await light(0, 2.2);
  tween(14, (k) => W.rig.pos.setX(x + 3.1 - k * 0.9), (k) => k);
  await lines(D.SLIDES.B);
}

// ---------- a board won, and still a nail in the door ----------
/** You run for it. The door opens, and behind it is the hall, and at the far end of that somebody has just opened the door. */
export async function shut() {
  const gen = G.gen;
  end();
  const halls = [0, 1, 2].map(() => W.buildOuter(0)), first = halls[0], g = stage(), long = -2.65 - first.end;
  halls.forEach((h, i) => { h.group.position.x = -i * (long + 0.02); g.add(h.group); });
  await People.load();
  if (gen !== G.gen) return;
  const you = await People.person("tobias", "stand", 0.1); // only ever a shape against the light
  you.calm = you.energy = 0.03;
  you.root.position.set(first.end * 2 + 2.65 + 0.75, 0, -0.3);
  you.root.rotation.y = -Math.PI / 2;
  g.add(you.root);
  const door = first.end, lamp = new THREE.PointLight(0xffa552, 0, 7, 1.5), far = new THREE.PointLight(0x9fb4d8, 0, 9, 1.3), cold = W.lights.cold.intensity, hemi = W.lights.hemi.intensity;
  g.add(lamp, far);
  T.T.board.visible = T.T.side.visible = true;
  undo.push(() => { you.dispose(); W.lights.cold.intensity = cold; W.lights.hemi.intensity = hemi; P.door.set(0); W.lights.level = 1; });
  P.door.set(1.5);
  W.lights.level = 0.15; W.lights.cold.intensity = 0; W.lights.hemi.intensity = 0.4;
  far.position.set(first.end * 2 + 2.65 - 0.5, 1.7, -0.2);
  A.scene({ rain: 0.12, music: null });
  const [last, open, behind] = D.NIGHT.shut, step = (t, i, gain = 0.34) => [t, () => A.play("step" + (1 + (i % 4)), { gain, rate: 1.15 })];
  const run = (t, from, to, dur) => { // your own steps
    const k = Math.min(1, t / dur), x = from + (to - from) * k, s = t * 9.2;
    W.rig.pos.set(x, 1.5 + (Film.still() ? 0 : Math.abs(Math.sin(s)) * 0.035), -0.32 + (Film.still() ? 0 : Math.sin(s) * 0.03));
    lamp.position.set(x - 0.3, 1.35, -0.1); lamp.intensity = 3.4;
  };
  await Film.play([
    { id: "run", dur: 3.4, line: { text: last, at: 0.2 }, shake: 1.6, cam: () => ({ pos: V(-2.7, 1.5, -0.32), look: V(door, 1.2, -0.3), fov: 62 }),
      enter() { first.front.set(0); halls[1].front.set(0); far.intensity = 0; you.root.visible = false; }, cues: [0.1, 0.42, 0.75, 1.08, 1.4, 1.72, 2.05, 2.38, 2.7, 3.02].map((t, i) => step(t, i)),
      aim(t) { run(t, -2.7, door + 1.35, 3.4); W.rig.look.set(door, 1.2, -0.3); } },
    { id: "door", dur: 4, line: { text: open, at: 0.9 }, shake: 0.8, cam: () => ({ pos: V(door + 1.35, 1.5, -0.3), to: V(door + 0.95, 1.5, -0.3), look: V(door, 1.22, -0.3), fov: 58 }),
      enter() { you.root.visible = true; }, cues: [[0.15, () => A.play("lock", { gain: 0.4 })], [0.7, () => A.play("creak", { gain: 0.5, rate: 0.8 })], [1.7, () => A.play("creak", { gain: 0.2, rate: 0.62, low: 900, pos: [door - 4, 1, 0] })]],
      frame(t) { const k = Film.span(t, 0.7, 2.8); first.front.set(1.5 * k); halls[1].front.set(1.5 * k); far.intensity = 9 * Film.span(t, 1.2, 3); lamp.position.set(door + 0.9, 1.4, -0.1); lamp.intensity = 3.4; } },
    // it stops when you stop
    { id: "behind", dur: 6.4, line: { text: behind, at: 0.7 }, shake: 0.6, cam: () => ({ pos: V(door + 0.95, 1.5, -0.3), to: V(door - 0.9, 1.5, -0.3), look: V(door - 5, 1.28, -0.3), fov: 48, fovTo: 34 }),
      enter() { you.root.visible = true; first.front.set(1.5); halls[1].front.set(1.5); far.intensity = 9; }, cues: [step(0.4, 0, 0.3), step(1.3, 1, 0.3), step(2.3, 2, 0.25), [2.5, () => A.play("step3", { gain: 0.2, low: 900, pos: [door - 4.2, 0, 0] })], [4.6, () => A.play("doorclose", { gain: 0.5, rate: 0.8 })]],
      frame(t) { lamp.position.set(door + 0.7 - t * 0.2, 1.4, -0.1); you.look = t > 3.3 ? V(door + 0.5, 1.45, 0.9) : null; const k = 1 - Film.span(t, 4.5, 4.62); lamp.intensity = 3.4 * k; far.intensity = 9 * k; W.lights.hemi.intensity = 0.4 * k; W.lights.level = 0.15 * k; } },
  ], { reset: () => { W.uniforms().black.value = 0; } });
  if (gen !== G.gen) return;
  W.uniforms().black.value = 1;
  A.play("woodhit1", { gain: 0.4, rate: 0.6 });
  end();
  await wait(0.8);
}

// ---------- C: the table, the box shut, a school photograph ----------
async function nothingHappened() {
  const gen = G.gen;
  T.T.board.visible = T.T.side.visible = false;
  T.lampOn(true);
  W.lights.level = 1;
  P.tall.visible = true;
  T.T.die.visible = false;
  undo.push(() => (T.T.die.visible = true));
  const g = stage();
  const kist = chest();
  kist.position.set(-0.12, T.TOP, 0.04);
  kist.rotation.y = 0.12;
  g.add(kist);
  camera([-0.05, 1.42, 0.92], [0.08, 0.8, -0.14], 50);
  A.scene({ rain: 0.14, music: "end" }, { up: 6 });
  await light(0, 2);
  const [first, second, ...rest] = D.SLIDES.C;
  await lines([first, second]);
  const photo = await Prints.photograph();
  if (gen !== G.gen) return;
  app.append(photo);
  await lines(rest);
}

// ---------- D: a poster, and a board in an attic ----------
async function poster(nameless) {
  const gen = G.gen, P_ = { ...D.POSTER, names: D.POSTER.names.map((n, i) => (i === 3 && nameless ? "?, 16" : n)) }, c = await Prints.poster(["tobias", "ines", "wren", "you"], P_);
  if (gen !== G.gen) return;
  c.className = "poster__sheet";
  c.setAttribute("role", "img");
  c.setAttribute("aria-label", `${P_.head}. ${P_.since} ${P_.names.join(", ")}. ${P_.body} ${P_.foot}`);
  await new Promise((resolve) => {
    const root = U.el("div", "poster");
    const b = U.button(D.UI.cont, () => { if (gen !== G.gen) return; root.remove(); resolve(); }, "tagbtn tagbtn--big poster__next");
    root.append(c, b);
    app.append(root);
    b.focus({ preventScroll: true });
  });
}
const ATTIC = ["rocker", "mannequin", "wheelchair", "birdcage", "crib"];
/** What a piece sees: the board from a hand's height, a light a long way up, and what comes down in front of it. */
function small() {
  const u = W.uniforms(), L = W.lights, Y = T.BOARD_Y, was = { cold: L.cold.intensity, hemi: L.hemi.intensity, thick: W.air.thick };
  const hand = handShadow(), up = new THREE.PointLight(0xffb878, 0, 7, 1.2);
  hand.material = new THREE.MeshBasicMaterial({ map: hand.material.map, color: 0x000000, alphaTest: 0.35 });
  hand.scale.setScalar(7.4);
  up.position.set(0.06, 2.35, -0.6); up.userData.air = 11;
  W.scene.add(hand, up);
  T.T.root.visible = T.T.board.visible = true;
  L.level = 0; L.cold.intensity = 0.16; L.hemi.intensity = 0.1;
  camera([-0.02, Y + 0.085, 0.36], [0, Y + 0.24, -0.2], 66);
  u.wood.value = G.thinView ? 0.2 : 0.5;
  const from = G.time;
  let lit = 0, at = null;
  const off = W.onFrame((dt) => {
    lit += ((at === null ? 0.05 : 1) - lit) * Math.min(1, dt * 0.45);
    up.intensity = 1.5 * lit;
    const k = at === null ? 0 : Math.min(1, Math.max(0, (G.time - at - 2) / 4.5)), e = k * k * (3 - 2 * k);
    hand.visible = k > 0;
    hand.position.set(0.42 - 0.3 * e, 2.45 - 0.66 * e, -0.6 + 0.12 * e);
    hand.lookAt(W.camera.position); hand.rotateZ(2.95 - 0.2 * e);
    W.rig.look.set(0.02 * Math.sin((G.time - from) * 0.3), Y + 0.27 + 0.13 * lit, -0.2);
  });
  const gone = () => { off(); hand.removeFromParent(); up.removeFromParent(); hand.geometry.dispose(); u.wood.value = 0; L.level = 1; L.cold.intensity = was.cold; L.hemi.intensity = was.hemi; };
  undo.push(gone);
  return { light() { at = G.time; }, gone() { undo.splice(undo.indexOf(gone), 1); gone(); } };
}
async function missing({ nameless } = {}) {
  const gen = G.gen, me = small();
  A.scene({ rain: 0.05, dull: true, music: null });
  light(0, 3.5);
  await wait(1.2);
  await lines(D.SLIDES.D.slice(0, 1));
  if (gen !== G.gen) return;
  me.light();
  A.play("creak", { gain: 0.2, rate: 0.5, low: 800 });
  await lines(D.SLIDES.D.slice(1));
  await wait(1.6);
  if (gen !== G.gen) return;
  await light(1, 0.9);
  me.gone();
  A.scene({ rain: 0.3, music: "end" }, { up: 6 });
  await Goods.need(ATTIC);
  await W.loadModels(null, ["vintage_wooden_drawer_01", "vintage_suitcase", "book_encyclopedia_set_01"]);
  await poster(nameless);
  outdoors(0x040303, 0.14);
  W.lights.hemi.intensity = 0.5;
  const g = stage();
  const floor = mesh(new THREE.PlaneGeometry(10, 10), surface("wood_floor_worn", 0x8a7a68), 0, 0, 0, false);
  floor.rotation.x = -Math.PI / 2;
  // under the roof, with everything else nobody could throw away
  const crate = new THREE.Group(), trunk = W.model("vintage_wooden_drawer_01", { max: 1.5 }), tb = new THREE.Box3().setFromObject(trunk);
  trunk.position.y = 0.5 - tb.max.y; crate.add(trunk);
  const things = [
    [Goods.good("rocker", { h: 1.0 }), -1.15, -1.25, 0.7], [Goods.good("mannequin", { h: 1.62 }), 1.15, -1.75, -0.4], [Goods.good("wheelchair", { h: 0.98 }), 0.2, -2.1, 0.35], [Goods.good("birdcage", { h: 0.66 }), -0.62, -2.3, 0.2],
    [W.model("vintage_suitcase", { h: 0.46 }), 1.35, -0.75, 0.9], [W.model("book_encyclopedia_set_01", { max: 0.42 }), -1.2, -0.35, 0.5], [Goods.good("crib", { h: 0.9 }), -1.95, -2.2, 0.8]];
  for (const [o, x, z, ry] of things) { o.position.x = x; o.position.z = z; o.rotation.y = ry; g.add(o); }
  const planks = surface("dark_wooden_planks", 0x6a5444);
  for (const k of [-1, 1]) { const roof = box(0.06, 3.4, 8, planks, k * 1.75, 1.75, -1, 1.1); roof.rotation.z = k * 0.62; g.add(roof); }
  const gable = box(5, 3.6, 0.06, planks, 0, 1.6, -2.9, 1.1); g.add(gable);
  const board = M.board("wood", 0.9);
  board.position.y = 0.535;
  g.add(floor, crate, board);
  for (const [name, x, z] of [["you", -0.06, 0.2], ["you", 0.12, 0.12], ["guard", -0.26, 0.06], ["wizard", 0.3, -0.06], ["hunter", -0.1, -0.16]]) {
    const f = M.figure(name, { h: 0.13, finish: "oak" });
    f.position.set(x, 0.535, z);
    f.rotation.y = -x;
    g.add(f);
  }
  const sun = new THREE.SpotLight(0xbfcfe8, 9, 5, 0.5, 0.7, 1.4);
  sun.position.set(-1, 2.2, 0.8);
  sun.target = board;
  sun.castShadow = true;
  g.add(sun);
  camera([0.04, 1.14, 0.86], [0, 0.57, 0], 46);
  await light(0, 2.5);
  A.knocks(1, { muffled: true, gain: 0.3, delay: 2 });
  await wait(5);
}

// ---------- E: out by the side door, alone ----------
async function runAway({ how = "" } = {}) {
  await Promise.all([Forest.load(), People.load(), W.loadModels(null, ["old_bed_frame", "alarm_clock_01", "ClassicNightstand_01", "WoodenChair_01"]), W.texturesReady(["dark_wooden_planks", "worn_plaster_wall", "wood_floor_worn"])]);
  outdoors(0x05070a, 0.13);
  W.lights.hemi.color.set(0x7f93b4);
  const g = stage(), night = new THREE.Group(), fence = new THREE.Group(), room = new THREE.Group();
  g.add(night, fence, room);
  // the wood, at night, and behind you one window with a light in it
  const wood = Forest.wood({ clear: (x, z, r) => Math.abs(x) < 1.35 + r || (z > 1.5 && Math.abs(x - 0.5) < 3.2 + r), rows: 2, dug: false }), torch = new THREE.SpotLight(0xffe2b0, 0, 11, 0.6, 1, 1.2), moon = new THREE.DirectionalLight(0x8ea6cc, 0.55);
  moon.position.set(3, 6, -4);
  night.add(wood.group, moon, torch, torch.target);
  // the house itself, by what moon there is; and behind the round window, somebody has a light on
  const lamp = { value: 1 }, sky = { value: 0 }, card = (w, h, frag, uniforms) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms,
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec2 v; " + frag + "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" }));
  const house = new THREE.Group(), front = card(7.13, 7.2, `uniform sampler2D map; uniform float lamp, flash; void main(){ vec3 t = texture2D(map, v).rgb; float a = smoothstep(.35, .7, t.b);
      float mist = 1. - smoothstep(.0, .42, v.y); vec3 c = pow(t.r, 1.5) * (vec3(.020, .029, .045) + flash * vec3(.5, .6, .8)) + vec3(.0012, .0017, .0025);
      c = mix(c, vec3(.0045, .0065, .0095), mist * .75) + pow(t.g, 1.7) * lamp * vec3(1.05, .47, .13);
      gl_FragColor = vec4(c, a * smoothstep(0., .05, v.y));`, { map: { value: W.tex("house_night", true) }, lamp, flash: sky });
  const behind = card(44, 18, `uniform float flash; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      void main(){ vec2 p = v * vec2(9., 5.); float k = n(p) * .5 + n(p * 2.3 + 4.) * .3 + n(p * 5.1) * .2; float up = smoothstep(.1, .75, v.y);
      gl_FragColor = vec4((mix(vec3(.013, .019, .029), vec3(.006, .009, .015), up) * (.45 + 1.2 * k)) * (.12 + .88 * smoothstep(.13, .27, v.y + .04 * n(p * 3.))) * (1. + flash * 16.), 1.);`, { flash: sky });
  behind.position.set(0, 6.4, -1.5); front.position.y = 3.35; front.renderOrder = 1; behind.renderOrder = 0; house.add(behind, front); house.position.set(0.6, 0, 11.5); house.rotation.y = Math.PI;
  night.add(house);
  rain(night, 1100);

  // a fence by the road, and what has been nailed to it
  const planks = surface("dark_wooden_planks", 0x75695c);
  for (let i = 0; i < 17; i++) { const b = box(0.2, 1.9 + ((i * 37) % 11) * 0.012, 0.028, planks, -1.68 + i * 0.21, 0.95, ((i * 53) % 7) * 0.0022, 1.3); b.rotation.z = (((i * 29) % 9) - 4) * 0.0022; fence.add(b); }
  const sheets = [];
  for (const [i, n] of ["ines", "tobias", "wren"].entries()) {
    const c = await Prints.poster([n], { head: D.POSTER.head, foot: D.POSTER.foot, ...D.RUN.posters[n], strange: how === "strange" }), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(0.42, 0.56, 24, 30), p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k) / 0.21, y = p.getY(k) / 0.28; p.setZ(k, 0.004 + 0.003 * Math.sin(x * 4 + y * 3 + i) + 0.028 * Math.max(0, x * (i % 2 ? 1 : -1) * 0.6 - y * 0.6 - 0.55) ** 1.5 * 4); }
    geo.computeVertexNormals();
    const s = mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 0.72, side: THREE.DoubleSide }), (i - 1) * 0.56, 1.36 + (i === 1 ? 0.035 : 0), 0.03, true);
    s.rotation.z = [0.03, -0.022, 0.045][i]; fence.add(s); sheets.push(s);
    for (const [dx, dy] of [[-0.18, 0.25], [0.18, 0.25]]) { const nail = mesh(new THREE.SphereGeometry(0.006, 16, 12), plain(0x3b342c, { metalness: 0.8, roughness: 0.5 }), dx, dy, 0.008); s.add(nail); }
    undo.push(() => t.dispose());
  }
  const street = new THREE.SpotLight(0xffc27c, 0, 7, 0.6, 0.8, 1.2); street.position.set(0.9, 3.1, 1.9); street.target = sheets[1]; street.castShadow = true; street.shadow.bias = -0.0005; fence.add(street);
  rain(fence, 700);

  // your own room, from the pillow
  const plaster = surface("worn_plaster_wall", 0x6f7683), boards = surface("wood_floor_worn", 0x6d5c4c);
  room.add(box(5, 0.06, 5, boards, 0, -0.03, 0, 1.2), box(5, 2.7, 0.06, plaster, 0, 1.35, -2.1, 1), box(0.06, 2.7, 5, plaster, 1.95, 1.35, 0, 1), box(0.06, 2.7, 5, plaster, -1.95, 1.35, 0, 1));
  const win = W.makeWindow({ y: 1.5, scale: 1.45 }); win.position.set(0.0, 1.5, -2.062); room.add(win);
  const bed = W.model("old_bed_frame", { h: 1.02 }), size = new THREE.Box3().setFromObject(bed).getSize(V(0, 0, 0));
  if (size.x > size.z) bed.rotation.y = Math.PI / 2;
  bed.position.set(0, 0, 0.35); room.add(bed);
  const cloth = new THREE.PlaneGeometry(1.0, 2.0, 90, 180).rotateX(-Math.PI / 2), cp = cloth.attributes.position;
  for (let i = 0; i < cp.count; i++) { // knees, feet, and the folds between them
    const x = cp.getX(i), z = cp.getZ(i), leg = (o) => Math.exp(-(((x - o) / 0.1) ** 2)), foot = Math.exp(-(((z + 0.72) / 0.1) ** 2)), side = Math.max(0, Math.abs(x) - 0.4);
    cp.setY(i, 0.57 + (leg(-0.12) + leg(0.13)) * (0.08 + 0.09 * foot) * Math.min(1, (z + 0.95) * 5) + 0.012 * Math.sin(z * 17 + x * 9 + Math.sin(x * 11) * 2) + 0.006 * Math.sin(x * 31 - z * 23) - side * side * 14);
  }
  cloth.computeVertexNormals();
  const blanket = mesh(cloth, new THREE.MeshStandardMaterial({ color: 0x3c4350, roughness: 0.95, side: THREE.DoubleSide }), 0, 0, 0.3, true); room.add(blanket);
  const stand = W.model("ClassicNightstand_01", { h: 0.58 }), clock = W.model("alarm_clock_01", { h: 0.13 }); stand.position.set(-0.98, 0, 0.35); clock.position.set(-0.9, W.heightAt(stand, -0.98, 0.35), 0.36); clock.rotation.y = 0.85; room.add(stand, clock);
  const chair = W.model("WoodenChair_01", { h: 1.75 }); room.add(chair);
  const three = [];
  for (const [i, [n, x, z]] of [["ines", -0.66, -1.46], ["wren", 0.0, -1.58], ["tobias", 0.68, -1.42]].entries()) {
    const p = await People.person(n, "stand", i * 0.17), rough = People.finer(p), back = People.shadowed(p, { color: 0x010102, soft: 0.15 });
    p.root.position.set(x, 0, z); p.calm = p.energy = 0.02; p.look = V(0, 0.95, 1.1); p.lookK = 1; room.add(p.root); three.push(p); undo.push(() => { back(); rough(); p.dispose(); });
  }
  const flash = new THREE.SpotLight(0xb9cdf2, 0, 8, 0.75, 0.6, 1.1); flash.position.set(1.25, 2.0, -2.0); flash.target.position.set(-0.4, 0.4, 0.6); flash.castShadow = true; flash.shadow.bias = -0.0008; flash.shadow.radius = 4; flash.shadow.mapSize.set(1024, 1024);
  const dim = new THREE.PointLight(0x6f86ad, 0.5, 5, 1.2); dim.position.set(0.5, 2.1, -0.6);
  const lampNear = new THREE.PointLight(0xffb060, 0, 2.2, 1.6); lampNear.position.set(-0.75, 1.0, 0.5);
  const wall = new THREE.PointLight(0xb9cdf2, 0, 3.4, 1.1); wall.position.set(0, 1.75, -1.86);
  room.add(flash, flash.target, dim, lampNear, wall);
  undo.push(W.onFrame(() => { if (night.visible) wood.tick(G.time); }));

  const only = (o) => { for (const q of [night, fence, room]) q.visible = q === o; W.scene.fog.density = o === night ? 0.13 : 0.03; W.lights.hemi.intensity = o === night ? 0.5 : o === fence ? 0.32 : 0.16; };
  const bolt = (t, at) => { const k = t - at; return k < 0 ? 0 : Math.exp(-k * 7) + (k > 0.22 ? 0.9 * Math.exp(-(k - 0.22) * 3.6) : 0); };
  const pillow = (more) => () => ({ pos: V(0.03, 1.02, 1.16), look: V(0.0, 0.98, -1.4), fov: 62, ...more });
  const step = (t, i) => [t, () => A.play("step" + (1 + (i % 4)), { gain: 0.32, rate: 1.2, low: 1800 })];
  const own = D.SLIDES[how] || [], [ran, monday, some, first, second, long, notAngry, forget] = D.SLIDES.E.map((l, i) => ({ text: own[i] || l })), len = (l) => 3.2 + l.text.length * 0.052;
  const nights = (where, shown, line, at, extra) => ({ line, dur: len(line) + 0.8, shake: 0.35, cam: pillow(extra), enter() { only(room); chair.visible = !!where; if (where) { chair.position.set(where[0], 0, where[1]); chair.rotation.y = where[2]; } three.forEach((p) => (p.root.visible = shown)); lampNear.intensity = 0; dim.intensity = shown ? 0.5 : 1.3; },
    cues: [[at + 0.5, () => A.play("thunder", { gain: 0.3, rate: 0.8 })]], frame(t) { const k = bolt(t, at); flash.intensity = 34 * k; wall.intensity = shown ? 0.1 + 5 * k : 1.2 * k; } });
  A.scene({ rain: 0.4, music: null }, { up: 0.5 });
  await Film.play([
    { id: "run", dur: 4.6, line: ran, shake: 2, cam: () => ({ pos: V(0, 1.5, 4), look: V(0, 1.2, -6), fov: 66 }),
      enter() { only(night); torch.intensity = 95; }, cues: Array.from({ length: 13 }, (_, i) => step(0.1 + i * 0.34, i)),
      aim(t) { const z = 4 - t * 2.5, s = t * 9.2, calm = Film.still() ? 0 : 1, sx = Math.sin(s) * 0.05 * calm, y = 1.5 + wood.height(0, z, 2) + Math.abs(Math.sin(s)) * 0.05 * calm; W.rig.pos.set(sx, y, z); W.rig.look.set(sx * 2 + Math.sin(t * 1.7) * 0.4, 1.2 + Math.sin(s * 0.5) * 0.05 * calm, z - 6); torch.position.set(sx + 0.2, y - 0.2, z); torch.target.position.set(Math.sin(t * 2.3) * 0.9, 0.5 + 0.2 * Math.sin(t * 3.1), z - 6); } },
    { id: "back", dur: 5.6, line: D.RUN.back, shake: 1, cam: () => ({ pos: V(0.1, 1.5, -0.4), to: V(0.06, 1.5, -0.9), look: V(0.7, 1.9, 11), fov: 44 }), enter() { only(night); torch.intensity = 0; lamp.value = 1; sky.value = 0; },
      cues: [step(0.2, 2), [3.5, () => A.play("woodhit1", { gain: 0.2, rate: 0.6, low: 700 })]], frame(t) { lamp.value = t < 3.5 ? 1 - 0.25 * Math.max(0, Math.sin(t * 13)) * Film.span(t, 2.7, 3.4) : 0; sky.value = 0.55 * bolt(t, 4.1); } },
    { id: "posters", dur: len(monday) + 1, line: monday, shake: 0.6, cam: () => ({ pos: V(-0.62, 1.4, 1.02), to: V(0.56, 1.42, 1.02), look: V(-0.52, 1.36, 0), lookTo: V(0.5, 1.36, 0), fov: 40 }), enter() { only(fence); A.scene({ rain: 0.3, music: "end" }, { up: 5 }); }, frame() { street.intensity = 26 + Math.sin(G.time * 31) * 0.8; } },
    { id: "wet", dur: len(some), line: some, shake: 0.5, cam: () => ({ pos: V(0.5, 1.42, 0.62), to: V(0.52, 1.42, 0.55), look: V(0.56, 1.4, 0), fov: 36 }), enter() { only(fence); }, frame() { street.intensity = 26; } },
    { id: "night1", ...nights([-1.15, -1.45, 0.6], false, first, 1.5) },
    { id: "night2", ...nights([0, -1.2, 0], false, second, 1.2) },
    { id: "clock", dur: len(long), line: long, shake: 0.4, cam: () => ({ pos: V(-0.42, 0.86, 0.72), to: V(-0.46, 0.84, 0.68), look: V(-0.9, 0.66, 0.36), fov: 30 }), enter() { only(room); chair.visible = false; three.forEach((p) => (p.root.visible = false)); dim.intensity = 0.5; lampNear.intensity = 0.7; flash.intensity = 0; }, cues: [0.4, 1.4, 2.4, 3.4, 4.4].map((t) => [t, () => A.play("tick1", { gain: 0.3 })]) },
    { id: "three", ...nights([1.05, -0.2, -0.9], true, notAngry, 1.6, { fovTo: 50 }) },
    { id: "forget", dur: len(forget) + 1.5, line: forget, shake: 0.3, cam: pillow({ fov: 50, fovTo: 44 }), enter() { only(room); chair.visible = true; chair.position.set(1.05, 0, -0.2); chair.rotation.y = -0.9; wall.intensity = 0.1; three.forEach((p) => (p.root.visible = true)); dim.intensity = 0.45; lampNear.intensity = 0; flash.intensity = 0; A.scene({ rain: 0.08, dull: true, music: null }, { up: 2 }); }, cues: [[len(forget) - 0.4, () => A.knocks(1, { muffled: true, gain: 0.4 })]] },
  ], { reset: () => (W.uniforms().black.value = 0) });
}

function card(name) {
  const gen = G.gen;
  return new Promise((resolve) => {
    const el = U.el("div", "endcard");
    const b = U.button(D.UI.done, () => { if (gen !== G.gen) return; el.remove(); resolve(); }, "tagbtn tagbtn--big");
    el.append(U.el("h2", "", name), b);
    app.append(el);
    b.focus({ preventScroll: true });
  });
}

/** which: "A" | "B" | "C" | "D" | "E". b: { how, friends, nameless } (core.lastly). */
export async function ending(which, b = {}) {
  if (G.auto) return;
  const gen = G.gen;
  end();
  U.layers.hud.textContent = "";
  W.uniforms().black.value = 1;
  await ({ A: buried, B: onlyYou, C: nothingHappened, D: missing, E: runAway })[which](b);
  if (gen !== G.gen) return;
  await light(1, 2);
  app.querySelectorAll(".photo").forEach((e) => e.remove());
  // you gave your name away: that is said last, whatever it was that happened
  if (b.nameless) { await wait(0.6); await lines([D.NAMELESS[b.how] || D.NAMELESS[which]], 5.5); if (gen !== G.gen) return; }
  await card(D.ENDINGS[b.how] || D.ENDINGS[which]);
  end();
  T.reset();
  W.uniforms().black.value = 1;
}
