// What there is to work out in the house: pictures that turn to the wall, wheels with signs, a mirror that answers,
// the door at the side, and looking at something from close by. The rooms that use them: hall.js, upstairs.js.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as U from "./ui.js";
import * as D from "./data.js";
import { drawIcon } from "./icons.js";
import * as People from "./people.js";
import { windowGlass } from "./rain.js";
import { V, rbox, moulding, put, metal, wood, plain, drawn, bend, gloss } from "./make.js";

const { THREE, G, wait, tween } = W;
const PI = Math.PI;

// ---------- pictures ----------
/** The paintings that hang about the house: height by width. All in the public domain (assets/CREDITS.md). */
export const ART = { nightmare: 616 / 760, ophelia: 517 / 760, fiddler: 760 / 614, hammer: 760 / 627, dog: 760 / 448, isle: 405 / 760, abbey: 487 / 760, magdalen: 760 / 545 };
const GILT = [[-0.004, 0], [-0.004, 0.012], [0.004, 0.017], [0.009, 0.013], [0.014, 0.015], [0.027, 0.03], [0.036, 0.034], [0.044, 0.031], [0.049, 0.022], [0.055, 0.022], [0.06, 0.027], [0.066, 0.024], [0.07, 0.01], [0.07, 0]];
const PLAINF = [[-0.003, 0], [-0.003, 0.01], [0.006, 0.014], [0.03, 0.02], [0.034, 0.024], [0.041, 0.024], [0.045, 0.018], [0.046, 0]];
const paints = {};
/** A painting in its frame, its back against z = 0, its middle at the origin. big: its longer side. */
export function painting(name, big = 0.5, { plain: simple = false, shade = 0xc4b8a8 } = {}) {
  const k = ART[name], w = k > 1 ? big / k : big, h = w * k, g = new THREE.Group();
  const gilt = simple ? wood(0x2c1a12) : metal("dull");
  put(g, moulding(w, h, simple ? PLAINF : GILT), gilt, 0, 0, 0.006, PI / 2);
  paints[name] ??= Object.assign(new THREE.MeshPhysicalMaterial({ map: W.tex("art_" + name, true), color: shade, roughness: 0.82, clearcoat: 0.1, clearcoatRoughness: 0.5 }), { userData: { keep: true } });
  put(g, new THREE.PlaneGeometry(w, h), paints[name], 0, 0, 0.012).castShadow = false;
  // the back: brown paper, a stretcher, a label
  const e = simple ? 0.04 : 0.062;
  put(g, new THREE.PlaneGeometry(w + e * 2, h + e * 2).rotateY(PI), drawn("artback", 256, 256, (x) => {
    x.fillStyle = "#5e4a34"; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${i % 2 ? "20,12,6" : "150,120,84"},${Math.random() * 0.12})`; x.fillRect(Math.random() * 256, Math.random() * 256, Math.random() * 26, 1); }
    x.strokeStyle = "rgba(30,20,12,.6)"; x.lineWidth = 3; x.strokeRect(20, 20, 216, 216);
    x.fillStyle = "#b8a47c"; x.fillRect(92, 60, 72, 40); x.strokeStyle = "rgba(40,26,16,.7)"; x.lineWidth = 1.4; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(98, 71 + i * 10); x.lineTo(98 + 50 - i * 12, 70 + i * 10); x.stroke(); }
  }), 0, 0, 0.004);
  g.userData.size = [w + e * 2, h + e * 2];
  return g;
}
/** Turns a picture on the wall about: off its nail, round, and back. hold: the group it hangs in (its z away from the wall). */
export async function turnRound(hold, to, dur = 1.1) {
  const from = hold.rotation.y;
  A.play("wooden_01", { gain: 0.3, rate: 0.75 + Math.random() * 0.1 });
  await tween(dur, (k) => { hold.position.z = 0.012 + Math.sin(k * PI) * hold.userData.size[0] * 0.52 + (to > 1 ? 0.034 * k : 0.034 * (1 - k)); hold.rotation.y = from + (to - from) * k; });
  A.play("woodhit4", { gain: 0.22, rate: 0.8 });
}

// ---------- paper ----------
const HAND = "'IM Fell', Georgia, serif";
/** A sheet with something on it, lying or pinned. draw(x, w, h). */
export function sheet(key, w, h, draw, { tint = "#cbb98f", curl = 0.006 } = {}) {
  const px = 700, m = drawn("sheet" + key, Math.round(px * (w / h)), px, (x, cw, ch) => {
    x.fillStyle = tint; x.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 240; i++) { x.fillStyle = `rgba(96,66,30,${Math.random() * 0.06})`; x.beginPath(); x.ellipse(Math.random() * cw, Math.random() * ch, Math.random() * 60, Math.random() * 34, Math.random() * 3, 0, 7); x.fill(); }
    x.strokeStyle = "rgba(90,64,34,.35)"; x.lineWidth = 2; x.beginPath(); x.moveTo(0, ch / 2); x.lineTo(cw, ch / 2 + 3); x.stroke();
    x.fillStyle = x.strokeStyle = "#2a190c"; x.lineCap = "round"; x.textAlign = "center";
    draw(x, cw, ch);
  }, { roughness: 0.95, side: THREE.DoubleSide });
  const g = new THREE.Group();
  put(g, bend(new THREE.PlaneGeometry(w, h, 30, 40).rotateX(-PI / 2), (p) => { p.y = 0.0015 + curl * ((p.x / w) ** 2 * 1.6 + (p.z / h) ** 2 * 2.2) + curl * 0.3 * Math.sin(p.x * 30 + p.z * 21); }), m);
  return g;
}
/** Lines of handwriting in the middle of a sheet. */
export const written = (list, size = 44, top = 0.2, gap = 1.35) => (x, w, h) => { x.font = `italic ${size}px ${HAND}`; list.forEach((l, i) => { x.save(); x.translate(w / 2, h * top + i * size * gap); x.rotate((((i * 7) % 5) - 2) * 0.006); x.fillText(l, 0, 0); x.restore(); }); };
export const lines = (text, n) => { const out = [""]; for (const w of text.split(" ")) { if ((out[out.length - 1] + w).length > n) out.push(""); out[out.length - 1] += w + " "; } return out.map((l) => l.trim()); };
/** A sheet that can be picked up and read, and is put back. */
export function readable(ctx, r, obj, x, y, z, { ry = 0, label = "A sheet of paper", name = "", text = "", reach = 1.7, first } = {}) {
  r.put(obj, x, y, z, ry);
  return r.thing({ at: V(x, y + 0.02, z), label, reach, fn: async () => { await first?.(); A.play("paper1", { gain: 0.25 }); await ctx.lift(obj, { name, text }); } });
}

// ---------- looking at something from close by ----------
/**
 * Walks your eyes up to something. pos: where they go, look: what at. buttons: [[label, fn], ...]; a fn that gives true ends it.
 * Resolves true when something was solved, false when you stepped back.
 */
export async function closeUp(ctx, pos, look, buttons, { fov = 40, back = D.UI.back, title = "", lamp = true, dim = 0.5 } = {}) {
  const w = ctx.walk, rig = W.rig, gen = G.gen, from = w.pos.clone(), y0 = w.yaw, p0 = w.pitch, f0 = rig.fov;
  w.on = false; w.near = null; w.keys.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  const d = look.clone().sub(pos), turnTo = Math.atan2(-d.x, -d.z), yaw = y0 + Math.atan2(Math.sin(turnTo - y0), Math.cos(turnTo - y0)), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  const shown = ctx.held.visible, L = W.lights, g0 = L.glow, air = (k) => { L.glow = g0 * (1 - (1 - dim) * k); };
  if (!lamp) ctx.held.visible = false;
  await tween(0.8, (k) => { rig.pos.lerpVectors(from, pos, k); rig.yaw = y0 + (yaw - y0) * k; rig.pitch = p0 + (pitch - p0) * k; rig.fov = f0 + (fov - f0) * k; air(k); });
  if (gen !== G.gen) return false;
  let done;
  const over = new Promise((r) => (done = r)), foot = U.el("div", "closeup"), row = U.el("div", "closeup__row");
  if (title) foot.append(U.el("p", "closeup__title", title));
  let busy = false;
  for (const [label, fn] of buttons) row.append(U.button(label, async () => { if (busy) return; busy = true; const r = await fn(); busy = false; if (r) done(true); }, "tagbtn"));
  if (back) { const b = U.button(back, () => { if (!busy) done(false); }, "tagbtn"); b.dataset.back = ""; row.append(b); }
  foot.append(row);
  U.layers.screen.append(foot);
  row.firstChild?.focus({ preventScroll: true });
  const won = await over;
  foot.remove();
  if (gen !== G.gen) return false;
  await tween(0.7, (k) => { rig.pos.lerpVectors(pos, from, k); rig.yaw = yaw + (y0 - yaw) * k; rig.pitch = pitch + (p0 - pitch) * k; rig.fov = fov + (f0 - fov) * k; air(1 - k); });
  ctx.held.visible = shown;
  w.pos.copy(from); w.keys.clear(); w.on = true;
  return won;
}

// ---------- wheels ----------
/** A brass wheel you look at from the front, one field showing. cells: what is on it, draw(x, cell, cx, cy, size). set(i) turns it. */
export function wheel(key, cells, draw, { r = 0.03, w = 0.042, tilt = 0 } = {}) {
  const n = cells.length, g = new THREE.Group(), spin = new THREE.Group(), px = 128;
  const m = drawn("wheel" + key, px * n, px, (x) => {
    x.fillStyle = "#cbb27a"; x.fillRect(0, 0, px * n, px);
    for (let i = 0; i < 500 * n; i++) { x.fillStyle = `rgba(${i % 2 ? "60,40,16" : "240,220,170"},${Math.random() * 0.12})`; x.fillRect(Math.random() * px * n, Math.random() * px, 1 + Math.random() * 16, 1); }
    x.fillStyle = "#1d1108";
    cells.forEach((c, i) => { x.save(); x.translate((i + 0.5) * px, px / 2); x.rotate(PI / 2); draw(x, c, 0, 0, px * 0.7); x.restore(); x.fillRect(i * px - 1.5, 0, 3, px); });
  }, { roughness: 0.42, metalness: 0.5 });
  // u runs round it: field i is in front when it has been turned by i
  put(spin, new THREE.CylinderGeometry(r, r, w, 96, 1, true).rotateZ(PI / 2), m);
  for (const s of [-1, 1]) { put(spin, new THREE.TorusGeometry(r, 0.0022, 14, 80).rotateY(PI / 2), metal("brass"), (s * w) / 2); put(spin, new THREE.CircleGeometry(r, 60).rotateY((s * PI) / 2), metal("dull"), (s * w) / 2); }
  g.add(spin);
  const at = (i) => ((i + 0.5) / n) * 2 * PI - tilt; // tilt: how far from above it is read
  g.userData = { i: 0, set(i, dur = 0.22) { const a = spin.rotation.x, b0 = at(i), b = a + Math.atan2(Math.sin(b0 - a), Math.cos(b0 - a)); g.userData.i = i; if (!dur) { spin.rotation.x = b; return; } A.play("tick3", { gain: 0.3, rate: 0.85 + i * 0.03 }); return tween(dur, (k) => (spin.rotation.x = a + (b - a) * k)); }, turn: () => g.userData.set((g.userData.i + 1) % n) };
  g.userData.set(0, 0);
  return g;
}
export const signDraw = (x, name, cx, cy, s) => drawIcon(x, name, cx, cy, s * 0.92);
export const digitDraw = (x, d, cx, cy, s) => { x.font = `bold ${Math.round(s * 1.1)}px 'Times New Roman', serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(d, cx, cy + s * 0.04); };

// ---------- the mirror ----------
// Who is in the mirrors: you, and you are a shadow; and one more, who only comes when you keep still. They are seen through
// the glass as if there were a room behind it. There is one pair of them, and whichever mirror you stand at has them.
let she = null;
export const EYES = [[-0.031, 0.078, 0.098], [0.031, 0.078, 0.098]];
async function other() {
  if (she) return she;
  she = { ready: false, of: null };
  await People.load(["wren2", "tobias2"]);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(), rt = new THREE.WebGLRenderTarget(384, 512, { samples: 4 });
  const flat = async (name, color) => { // red: her. green: you
    const p = await People.person(name, "stand", 1.2), m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: false });
    People.finer(p);
    p.root.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = false; o.frustumCulled = false; } });
    p.calm = p.energy = 0.35;
    scene.add(p.root);
    return p;
  };
  const p = await flat("wren2", 0xff0000), me = await flat("tobias2", 0x00ff00);
  rt.texture.colorSpace = THREE.NoColorSpace;
  scene.background = new THREE.Color(0x000000);
  me.bones.Head.updateWorldMatrix(true, false);
  const tall = V(0, 0.08, 0.05).applyMatrix4(me.bones.Head.matrixWorld).y;
  return Object.assign(she, { p, me, tall, scene, cam, rt, head: V(0, 0, 0), turn: 0, step: 0, ready: true });
}
/** Draws them as they are seen from `eye` (in the glass's own space: z is towards you) through a glass of w by h that hangs with its middle `up` above the floor. yaw: which way you face. */
function through(eye, w, h, up, yaw, u, dt, moving) {
  const { p, me, tall, scene, cam, rt, head } = she, r = W.renderer, z = Math.max(0.3, eye.z), n = 0.05, k = n / z;
  // straight in front of it you are where you would be; from the side the glass still doesn't let go of you
  const reach = w * 0.24, cx = reach * Math.tanh(eye.x / reach), x = 2 * cx - eye.x, far = Math.max(0.55, z);
  she.turn += Math.atan2(Math.sin(yaw - she.turn), Math.cos(yaw - she.turn)) * (1 - Math.exp(-7 * dt));
  she.step += moving ? dt * 8.5 : 0;
  me.root.scale.setScalar((up + eye.y) / tall);
  me.root.position.set(x + (moving ? 0.012 * Math.sin(she.step) : 0), -up - (moving ? 0.014 * Math.abs(Math.sin(she.step)) : 0), -far);
  me.root.rotation.y = she.turn;
  me.update(dt, false);
  p.root.visible = u.it.value > 0;
  if (p.root.visible) { const side = cx > 0.02 ? -1 : 1; p.root.position.set(x + side * 0.27, -up + 0.13, -far - 0.42); p.root.rotation.y = -side * 0.12; p.update(dt, false); }
  cam.position.set(eye.x, eye.y, z); cam.quaternion.identity(); cam.updateMatrixWorld();
  cam.projectionMatrix.makePerspective((-w / 2 - eye.x) * k, (w / 2 - eye.x) * k, (h / 2 - eye.y) * k, (-h / 2 - eye.y) * k, n, 12, cam.coordinateSystem);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  p.bones.Head.updateWorldMatrix(true, false);
  EYES.forEach((e, i) => { head.set(...e); p.bones.Head.localToWorld(head).project(cam); u.eyes.value[i].set(head.x, head.y); });
  const was = r.getRenderTarget(), shadows = r.shadowMap.autoUpdate;
  r.shadowMap.autoUpdate = false;
  r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.setRenderTarget(was);
  r.shadowMap.autoUpdate = shadows;
}
/**
 * A mirror's glass: the room as a dark reflection, and you in it, as a shadow that does what you do. Keep still, and a second one
 * flickers up behind your shoulder, her head down; then she looks up, at you. Move, and she never was.
 * w, h: its size (an oval). signs: names of icons that come up in the breath.
 */
export function mirrorGlass(w, h, { signs = [], oval = true } = {}) {
  const map = W.canvasTex(512, 256, (x) => { x.fillStyle = "#000"; x.fillRect(0, 0, 512, 256); x.fillStyle = "#fff"; signs.forEach((s, i) => { x.save(); x.translate(512 * ((i + 0.5) / signs.length), 128); x.scale(-1, 1); x.filter = "blur(2px)"; drawIcon(x, s, 0, 0, 128); x.restore(); }); });
  map.colorSpace = THREE.NoColorSpace;
  const u = { t: { value: 0 }, at: { value: new THREE.Vector2(0, 0) }, seen: { value: null }, eyes: { value: [new THREE.Vector2(), new THREE.Vector2()] }, awake: { value: 0 }, it: { value: 0 }, me: { value: 0 }, breath: { value: 0 }, sign: { value: 0 }, lit: { value: 1 }, map: { value: map }, asp: { value: w / h }, oval: { value: oval ? 1 : 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: "varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `
    uniform float t, it, me, awake, breath, sign, lit, asp, oval; uniform vec2 at, eyes[2]; uniform sampler2D map, seen; varying vec2 v;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
    float el(vec2 p, vec2 c, vec2 r){ return length((p - c) / r) - 1.; }
    void main(){
      if (oval > .5 && dot(v, v) > 1.) discard;
      if (oval < .5 && v.y > .36 && length(vec2(v.x, (v.y - .36) / .64)) > 1.) discard;
      vec2 p = vec2(v.x * asp, v.y);
      // the room behind you: a door with light round it, and the dark
      vec2 q = p + at * vec2(.35, .2);
      vec3 c = mix(vec3(.0035, .0028, .0026), vec3(.017, .0125, .009), smoothstep(-1., .7, q.y) * (1. - .5 * abs(q.x)));
      float door = max(abs(q.x - .34) - .13, abs(q.y - .02) - .52);
      c += vec3(.20, .09, .028) * exp(-abs(door) * 46.) * .5 * lit;
      c += vec3(.10, .045, .015) * lit * (.6 + .06 * sin(t * 9.)) * exp(-length(p - vec2(-.55, -.35)) * 2.2);
      // you, and behind you
      vec2 q2 = v * .5 + .5, b = vec2(0.), wide = vec2(0.);
      for (int i = 0; i < 12; i++) { float f = float(i), a = f * 2.4, d = sqrt((f + .5) / 12.); vec2 o = vec2(cos(a) / asp, sin(a)) * d; b += texture2D(seen, q2 + o * .007).rg; wide += texture2D(seen, q2 + o * .035).rg; }
      b /= 12.; wide /= 12.;
      c += vec3(.075, .043, .022) * lit * me * exp(-dot(q2 - vec2(.5, .56), (q2 - vec2(.5, .56)) * vec2(7., 4.))); // what light there is, is behind you
      c = mix(c, vec3(.0006, .0004, .0004), b.r * it * .985);
      c += vec3(.35, .17, .06) * lit * b.r * (1. - wide.r) * (1. - wide.g) * it * .2; // the light, round her edge
      c = mix(c, vec3(.0042, .0032, .0028), b.g * me * .97);
      c += vec3(.35, .19, .08) * lit * b.g * (1. - wide.g) * me * .16;
      vec2 px = vec2(asp, 1.); float gl = 0.;
      for (int i = 0; i < 2; i++) gl += (1. - b.g) * exp(-pow(length((v - eyes[i]) * px / vec2(.0125, .0075)), 2.));
      c += vec3(.62, .5, .36) * gl * awake * it * .3;
      // spots where the silver has gone
      float rot = smoothstep(.62, 1.02, n(p * 4.) * .4 + n(p * 11.) * .3 + n(p * 31.) * .3 + .34 * dot(v, v)); c = mix(c, vec3(.005, .0038, .0026), rot * .6);
      // breath, and what a finger has written in it
      float fog = breath * smoothstep(1., .25, length((v - vec2(0., -.04)) / vec2(.95, .6))) * (.75 + .3 * n(p * 9.));
      float w = texture2D(map, vec2(v.x * .56 + .5, (v.y + .04) * ${((1.12 * h) / w).toFixed(3)} + .5)).r * step(abs(v.x), .88);
      w *= smoothstep(0., .08, sign - (v.x * .56 + .5));
      c = mix(c, vec3(.12, .118, .112), fog * .6 * (1. - .93 * w));
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m), to = V(0, 0, 0);
  const eye = V(0, 0, 0), at = V(0, 0, 0), dir = V(0, 0, 0), turned = new THREE.Quaternion(), up = V(0, 0, 0);
  const last = V(0, 0, 0);
  const patience = () => 27 + Math.random() * 6, visit = () => 4 + Math.random() * 2; // seconds until she comes, and how long she is there
  let looked = 0, wait_ = patience(), stays = visit(), seen = 0, gap = 0;
  const gone = () => { if (seen > 0.4) { wait_ = patience(); stays = visit(); } u.it.value = u.awake.value = 0; looked = seen = gap = 0; if (she?.of === o && she.p) she.p.look = null; return 0; };
  o.userData = { u, step(dt, on = true) {
    u.t.value += dt;
    o.worldToLocal(eye.copy(W.camera.position));
    const d = eye.length(), moved = last.distanceTo(W.camera.position);
    last.copy(W.camera.position);
    u.at.value.set(Math.max(-1, Math.min(1, eye.x / Math.max(0.4, eye.z) * 0.6)), Math.max(-0.6, Math.min(0.6, (eye.y / Math.max(0.4, eye.z)) * 0.6)));
    if (on && d < 3.4 && !she) other();
    o.getWorldPosition(up);
    const high = up.y, walks = moved > dt * 0.25, there = on && she?.ready && d < 3.2 && eye.z > 0.12;
    u.me.value = there ? Math.min(1, u.me.value + dt * 3) : 0;
    const draw = () => {
      if (!there) return;
      if (she.of !== o) { she.of = o; u.seen.value = she.rt.texture; }
      W.camera.getWorldDirection(dir).applyQuaternion(o.getWorldQuaternion(turned).invert());
      through(eye, w, h, high, Math.atan2(dir.x, -dir.z), u, dt, walks);
    };
    // she only comes for somebody who stands in front of it, looks into it and keeps still
    up.project(W.camera);
    const into = on && d < 2.5 && eye.z > 0.25 && Math.abs(eye.x) < eye.z * 0.95 && up.z < 1 && Math.abs(up.x) < 0.8 && Math.abs(up.y) < 0.85;
    if (!into || walks) { gone(); draw(); return 0; } // one step, and there never was anybody
    if (!there || (looked += dt) < wait_) { draw(); return 0; }
    if (!seen) { she.p.pose("stand", 1.2); she.p.look = at.set(0.1, -0.9, 0.2); she.p.lookK = 1; she.p.snap(); }
    seen += dt;
    if (seen >= stays) { gone(); draw(); return 0; }
    // she comes like a bad light: there, not there, there. In between she keeps failing, and she goes the way she came
    const near = Math.min(seen, stays - seen);
    if (G.reducedFlicker) u.it.value = Math.min(1, near / 1.2);
    else {
      if (seen > 1.4 && (gap -= dt) < -0.12) gap = 0.2 + Math.random() * 0.9;
      const COMES = [[0, 0.09, 0.5], [0.22, 0.29, 0.35], [0.5, 0.66, 0.85], [0.78, 0.84, 0.5], [0.98, 99, 1]], k = COMES.find(([a, b]) => near >= a && near < b)?.[2] || 0;
      u.it.value = k * (seen > 1.4 && gap < 0 ? 0.08 + Math.random() * 0.4 : 0.93 + 0.07 * Math.sin(seen * 23) * Math.sin(seen * 7.1));
    }
    const knows = seen > 1.3; // then she looks up, at you
    o.getWorldPosition(up);
    if (knows) { she.p.look = at.lerp(eye, 1 - Math.exp(-4 * dt)); u.awake.value = Math.min(1, u.awake.value + dt * 0.8); }
    draw();
    return u.it.value;
  } };
  return o;
}

// ---------- the door at the side ----------
let street = null;
const outsideNow = () => { street ??= windowGlass(W.tex("outside", true), { open: true }); return street; };
/** Everything behind the side door: the street, very near, and the way to it. r.door made with ajar 0 hangs at [x, z], opening to +z. */
export async function sideDoor(ctx, r, door, at, face) {
  const T = D.CLUE;
  if (!ctx.has("sideKey")) { A.play("lock", { gain: 0.35 }); A.play("rain", { gain: 0.1, dur: 3, low: 900 }); return ctx.say(T.sideShut, { hold: 3.6 }); }
  const gen = G.gen, out = new THREE.Group(), n = V(face[0], 0, face[1]);
  const night = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), outsideNow());
  night.position.set(0, 1.5, -1.3); out.add(night);
  const drops = [], rain = new THREE.BufferGeometry(), N = 260, p = new Float32Array(N * 6);
  for (let i = 0; i < N; i++) drops.push([(Math.random() - 0.5) * 1.6, Math.random() * 2.4, -0.25 - Math.random() * 0.9, 0.1 + Math.random() * 0.16]);
  rain.setAttribute("position", new THREE.BufferAttribute(p, 3));
  const fall = new THREE.LineSegments(rain, new THREE.LineBasicMaterial({ color: 0x9db2c6, transparent: true, opacity: 0.11, fog: false }));
  fall.frustumCulled = false; out.add(fall);
  const moon = new THREE.PointLight(0x8fa9d0, 0, 6, 1.4); moon.position.set(0, 1.7, 0.5); out.add(moon);
  // the ground outside: wet stone
  put(out, rbox(1.1, 0.06, 0.6, 0.01, 4), gloss(0x2b2f33, { roughness: 0.2 }), 0, -0.03, -0.32);
  out.position.set(at.x, 0, at.z); out.rotation.y = Math.atan2(n.x, n.z); r.add(out);
  const off = r.tick((dt) => { night.material.uniforms.wind.value += dt; for (let i = 0; i < N; i++) { const d = drops[i]; d[1] -= dt * 7; if (d[1] < 0) d[1] += 2.4; p.set([d[0], d[1], d[2], d[0] + 0.01, d[1] + d[3], d[2]], i * 6); } rain.attributes.position.needsUpdate = true; });
  door.userData.dark && (door.userData.dark.visible = false);
  A.play("unlock", { gain: 0.45 }); await wait(0.5); A.play("creak", { gain: 0.4, rate: 0.8 });
  A.scene({ rain: 0.5, music: null });
  tween(1.8, (k) => { door.userData.open(-1.9 * k); moon.intensity = 3.2 * k; });
  const eye = V(at.x + n.x * 0.95, 1.52, at.z + n.z * 0.95), look = V(at.x, 1.4, at.z);
  let went = false;
  const beckon = async () => {
    await ctx.say(T.side[0], { hold: 3.6 });
    if (gen !== G.gen) return;
    await ctx.say(T.side[1], { hold: 4 });
    if (gen !== G.gen) return;
    A.scene({ rain: 0.2, music: null });
    A.knocks(3, { pos: [r.length || at.x + 8, 1.1, 0], gap: 0.6, gain: 0.6, muffled: true });
    await wait(1.9);
    await ctx.say(T.side[2], { hold: 4.4 });
  };
  const w = ctx.walk; w.on = false;
  // you are held at the sill until it has been said
  const going = closeUp(ctx, eye, look, [[T.away, () => (went = true)], [T.stay, () => true]], { fov: 58, back: "", dim: 0.8, title: T.unfinished });
  const foot = () => U.layers.screen.querySelector(".closeup");
  const hide = W.onFrame(() => { const f = foot(); if (f) f.hidden = !said; });
  let said = false;
  beckon().then(() => { said = true; const f = foot(); if (f) { f.hidden = false; f.querySelector("button")?.focus({ preventScroll: true }); } });
  await going;
  hide();
  if (gen !== G.gen) return;
  if (went) return ctx.flee();
  A.play("doorclose", { gain: 0.5 });
  await tween(0.35, (k) => { door.userData.open(-1.9 * (1 - k)); moon.intensity = 3.2 * (1 - k); });
  door.userData.dark && (door.userData.dark.visible = true);
  out.removeFromParent();
  const i = r.ticks.indexOf(off); if (i >= 0) r.ticks.splice(i, 1);
  A.scene({ rain: 0.1, music: "walk", ...r.sound });
  await ctx.say(T.stayed, { hold: 3.6 });
}
void plain;
