// The four endings, each a place to look at while its lines go by.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as U from "./ui.js";
import * as D from "./data.js";
import * as People from "./people.js";
import * as T from "./table.js";
import * as Film from "./film.js";

const { THREE, G, mesh, plain, box, surface, canvasTex, wait, tween } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

let P, app, undo = [];
export function init(parlour, host) { P = parlour; app = host; }
export function end() {
  for (const fn of undo.splice(0).reverse()) fn();
  app?.querySelectorAll(".poster, .photo, .endcard").forEach((e) => e.remove());
}

/** The closed box with its name burnt into the lid. */
export function makeBox() {
  const g = new THREE.Group();
  const wood = plain(0x5a3318, { roughness: 0.55 });
  const tex = canvasTex(512, 384, (x) => {
    x.fillStyle = "#8a5a2e"; x.fillRect(0, 0, 512, 384);
    x.strokeStyle = "#3a200c";
    for (let i = 0; i < 40; i++) { x.globalAlpha = 0.25; x.beginPath(); x.moveTo(0, i * 10 + 3); x.bezierCurveTo(170, i * 10 - 8, 340, i * 10 + 14, 512, i * 10); x.stroke(); }
    x.globalAlpha = 1; x.lineWidth = 6; x.strokeRect(24, 24, 464, 336);
    x.fillStyle = "#1c0e04"; x.textAlign = "center";
    x.font = "bold 62px 'IM Fell', Georgia, serif";
    x.fillText("KNOCK ON", 256, 180); x.fillText("WOOD", 256, 256);
  });
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: 0x140c06 });
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.05, 0.26), wood, 0, 0.025, 0));
  g.add(mesh(new THREE.BoxGeometry(0.35, 0.018, 0.27), [wood, wood, top, wood, wood, wood], 0, 0.059, 0));
  for (const x of [-0.16, 0.16]) for (const z of [-0.12, 0.12]) g.add(mesh(new THREE.SphereGeometry(0.006, 8, 6), plain(0x6a6660, { metalness: 0.8, roughness: 0.4 }), x, 0.07, z));
  return g;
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
function rain(g, n = 700) {
  const pos = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const x = (Math.random() - 0.5) * 9, y = Math.random() * 4, z = (Math.random() - 0.5) * 8;
    pos.set([x, y, z, x + 0.015, y + 0.13, z], i * 6);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xc4d2e0, transparent: true, opacity: 0.35 })));
  const off = W.onFrame((dt) => {
    for (let i = 0; i < n; i++) {
      const k = i * 6 + 1;
      pos[k] -= dt * 4.5;
      pos[k + 3] -= dt * 4.5;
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

// ---------- A: the box goes into the field ----------
async function buried() {
  outdoors(0x77808c, 0.1);
  W.lights.hemi.color.set(0xb9c6d8);
  W.lights.hemi.intensity = 1.7;
  const g = stage();
  const sun = new THREE.DirectionalLight(0xffc79a, 2.6);
  sun.position.set(-4, 1.4, -3);
  g.add(sun);
  const ground = mesh(new THREE.PlaneGeometry(30, 30), surface("brown_mud_leaves_01", 0x9a9488), 0, 0, 0, false);
  ground.rotation.x = -Math.PI / 2;
  const earth = new THREE.MeshStandardMaterial({ color: 0x3a281c, roughness: 1 });
  const hole = mesh(new THREE.CircleGeometry(0.4, 40), new THREE.MeshBasicMaterial({ color: 0x0b0706 }), 0, 0.006, 0.15, false);
  const rim = mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 40), earth, 0, 0.0, 0.15);
  hole.rotation.x = rim.rotation.x = -Math.PI / 2;
  const heap = mesh(new THREE.SphereGeometry(0.34, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), earth, 0.78, 0, 0.1);
  heap.scale.y = 0.55;
  const chest = makeBox();
  chest.position.set(0, 0.01, 0.15);
  chest.rotation.y = 0.25;
  const spade = new THREE.Group();
  spade.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.85, 8), plain(0x5a3a1e), 0, 0.55, 0), mesh(new THREE.BoxGeometry(0.17, 0.24, 0.012), plain(0x55524e, { metalness: 0.7, roughness: 0.5 }), 0, 0.1, 0), mesh(new THREE.BoxGeometry(0.12, 0.03, 0.03), plain(0x5a3a1e), 0, 0.98, 0));
  spade.position.set(0.95, 0, 0.15);
  spade.rotation.z = -0.16;
  g.add(ground, hole, rim, heap, chest, spade);
  // the three of them, looking at the box
  await People.load();
  const shade = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(64, 64, (c) => { const q = c.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, "rgba(6,5,4,.8)"); q.addColorStop(1, "rgba(6,5,4,0)"); c.clearRect(0, 0, 64, 64); c.fillStyle = q; c.fillRect(0, 0, 64, 64); }) });
  const chestAt = new THREE.Vector3(0, 0.2, 0.15);
  for (const [i, [n, x, z, ry]] of [["ines", -0.98, -0.3, 1.2], ["wren", -0.12, -1.15, 0.1], ["tobias", 1.12, -0.62, -1.1]].entries()) {
    const p = await People.person(n, "stand", i * 0.12); // the still beginning of the clip: arms down
    p.root.position.set(x, 0.02, z);
    p.root.rotation.y = ry;
    p.calm = p.energy = 0.03;
    const under = mesh(new THREE.PlaneGeometry(0.75, 0.6), shade, x, 0.012, z, false);
    under.rotation.x = -Math.PI / 2;
    g.add(under);
    p.look = chestAt;
    p.lookK = 1;
    g.add(p.root);
    undo.push(() => p.dispose());
  }
  for (const [n, h, x, z] of [["oldtree", 3.2, -3.4, -5], ["oldtree", 2.4, 4.2, -6.5], ["stump", 0.4, 1.9, -1.9]]) g.add(person(n, h, x, z, x, 0x3a3630));
  rain(g);
  // filmed: cuts, a line under each, no buttons
  const at = (pos, look, fov, to) => () => ({ pos: V(...pos), look: V(...look), fov, to: V(...(to || pos)) });
  const [door, sleeve, dug, pieces, cold] = D.SLIDES.A.map((l) => ({ text: l.text }));
  const shot = (id, line, cam, more) => ({ id, line, cam, dur: line ? 3.5 + line.text.length * 0.05 : 6, shake: 0.6, ...more });
  A.scene({ rain: 0.1 });
  await Film.play([
    shot("field", door, at([0.1, 1.7, 2.6], [0, 0.72, -0.2], 50, [0.1, 1.68, 2.52]), { cues: [[0.2, () => A.play("birds", { gain: 0.14 })]] }),
    shot("sleeve", sleeve, at([0.35, 1.3, 0.25], [-0.14, 1.08, -1.15], 36, [0.31, 1.3, 0.21])),
    shot("dug", dug, at([1.55, 0.85, 1.35], [0.35, 0.18, 0.1], 40, [1.49, 0.83, 1.31])),
    shot("pieces", pieces, at([0.12, 0.55, 0.72], [0, 0.04, 0.15], 36, [0.1, 0.5, 0.67])),
    shot("cold", cold, at([-0.55, 1.36, 0.05], [-0.12, 1.31, -1.15], 26, [-0.52, 1.36, 0])),
    // the field again, and then, very far down, one knock
    shot("under", null, at([0.1, 1.5, 2.2], [0, 0.3, 0.1], 46, [0.08, 1.3, 1.9]), { enter: () => A.scene({}), cues: [[2.6, () => A.knocks(1, { muffled: true, gain: 0.35 })]] }),
  ], { reset: () => (W.uniforms().black.value = 0) });
}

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
  const sky = canvasTex(128, 256, (c) => {
    const grad = c.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#8d9db4"); grad.addColorStop(0.62, "#cfd3d6"); grad.addColorStop(0.65, "#39413a"); grad.addColorStop(1, "#1b201c");
    c.fillStyle = grad; c.fillRect(0, 0, 128, 256);
    c.strokeStyle = "rgba(40,48,58,.35)";
    for (let i = 0; i < 90; i++) { const px = (i * 47) % 128, py = (i * 83) % 250; c.beginPath(); c.moveTo(px, py); c.lineTo(px - 2, py + 10); c.stroke(); }
  });
  const gap = mesh(new THREE.PlaneGeometry(1.02, 2.24), new THREE.MeshBasicMaterial({ map: sky, fog: false }), x + 0.062, 1.13, -0.3, false);
  gap.rotation.y = Math.PI / 2;
  const day = new THREE.PointLight(0xbfd0ee, 3.4, 6, 1.4);
  day.position.set(x + 0.45, 1.6, -0.3);
  outer.group.add(gap, day);
  outer.front.set(1.75);
  camera([x + 3.1, 1.55, -0.12], [x, 1.12, -0.34], 50);
  A.scene({ rain: 0.16 });
  await light(0, 2.2);
  tween(14, (k) => W.rig.pos.setX(x + 3.1 - k * 0.9), (k) => k);
  await lines(D.SLIDES.B);
}

// ---------- C: the table, the box shut, a school photograph ----------
function photograph() {
  const c = U.el("canvas", "photo");
  c.width = 460; c.height = 320;
  c.setAttribute("role", "img");
  c.setAttribute("aria-label", "A school photograph with gaps in the rows");
  const x = c.getContext("2d");
  x.fillStyle = "#c9b993"; x.fillRect(0, 0, 460, 320);
  x.fillStyle = "#8d7f62"; x.fillRect(16, 16, 428, 250);
  const gaps = new Set([2, 8, 13]);
  let n = 0;
  for (let row = 0; row < 3; row++) for (let i = 0; i < 6 - (row === 0 ? 1 : 0); i++, n++) {
    if (gaps.has(n)) continue;
    const px = 62 + i * 68 + (row === 0 ? 34 : 0), py = 70 + row * 66;
    x.fillStyle = "#2c2316";
    x.beginPath(); x.moveTo(px - 30, py + 72); x.quadraticCurveTo(px - 26, py + 16, px, py + 14); x.quadraticCurveTo(px + 26, py + 16, px + 30, py + 72); x.fill();
    x.fillStyle = "#d8c49c"; x.beginPath(); x.ellipse(px, py, 13, 17, 0, 0, 7); x.fill();
    x.fillStyle = "#3a2a18"; x.beginPath(); x.ellipse(px, py - 8, 14, 10, 0, Math.PI, 0); x.fill();
  }
  x.fillStyle = "#3a2c18";
  x.font = "26px 'IM Fell', Georgia, serif";
  x.textAlign = "center";
  x.fillText("Year Eleven, Summer", 230, 301);
  return c;
}
async function nothingHappened() {
  T.T.board.visible = T.T.side.visible = false;
  T.lampOn(true);
  W.lights.level = 1;
  P.tall.visible = true;
  T.T.die.visible = false;
  undo.push(() => (T.T.die.visible = true));
  const g = stage();
  const chest = makeBox();
  chest.position.set(-0.12, T.TOP, 0.04);
  chest.rotation.y = 0.12;
  g.add(chest);
  camera([-0.05, 1.42, 0.92], [0.08, 0.8, -0.14], 50);
  A.scene({ rain: 0.14 });
  await light(0, 2);
  const [first, second, ...rest] = D.SLIDES.C;
  await lines([first, second]);
  app.append(photograph());
  await lines(rest);
}

// ---------- D: a poster, and a board in an attic ----------
function poster() {
  const gen = G.gen;
  return new Promise((resolve) => {
    const c = U.el("canvas", "poster__sheet");
    c.width = 720; c.height = 900;
    c.setAttribute("role", "img");
    const P_ = D.POSTER;
    c.setAttribute("aria-label", `${P_.head}. ${P_.since} ${P_.names.join(", ")}. ${P_.body} ${P_.foot}`);
    const x = c.getContext("2d");
    x.fillStyle = "#e3dac2"; x.fillRect(0, 0, 720, 900);
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(110,90,50,${0.04 + (i % 3) * 0.02})`; x.beginPath(); x.arc((i * 197) % 720, (i * 331) % 900, 12 + (i * 7) % 70, 0, 7); x.fill(); }
    x.fillStyle = x.strokeStyle = "#17110b";
    x.textAlign = "center";
    x.font = "bold 138px 'IM Fell', Georgia, serif";
    x.fillText(P_.head, 360, 150);
    x.font = "32px 'IM Fell', Georgia, serif";
    x.fillText(P_.since, 360, 204);
    // small drawn faces
    P_.names.forEach((name, i) => {
      const px = 105 + i * 170, py = 350;
      x.lineWidth = 3; x.strokeRect(px - 72, py - 110, 144, 190);
      x.beginPath(); x.ellipse(px, py - 30, 34, 42, 0, 0, 7); x.stroke();
      x.beginPath(); x.moveTo(px - 56, py + 80); x.quadraticCurveTo(px - 46, py + 18, px, py + 16); x.quadraticCurveTo(px + 46, py + 18, px + 56, py + 80); x.stroke();
      if (i < 3) for (const dx of [-13, 13]) { x.beginPath(); x.arc(px + dx, py - 38, 3, 0, 7); x.fill(); }
      x.beginPath(); x.moveTo(px - 10, py - 8); x.lineTo(px + 10, py - 8); x.stroke();
      if (i === 0) { x.beginPath(); x.arc(px, py - 52, 36, Math.PI, 0); x.fill(); x.fillRect(px + 20, py - 56, 34, 8); }
      if (i === 1) { x.beginPath(); x.arc(px, py - 84, 17, 0, 7); x.fill(); x.fillRect(px - 36, py - 62, 72, 8); }
      if (i === 2) { x.beginPath(); x.moveTo(px - 46, py - 40); x.lineTo(px, py - 96); x.lineTo(px + 46, py - 40); x.stroke(); }
      x.font = "26px 'IM Fell', Georgia, serif";
      x.fillText(name, px, py + 118);
    });
    x.font = "34px 'IM Fell', Georgia, serif";
    let line = "", y = 560;
    for (const word of P_.body.split(" ")) {
      if (x.measureText(line + word).width > 600) { x.fillText(line, 360, y); line = ""; y += 46; }
      line += word + " ";
    }
    x.fillText(line, 360, y);
    x.font = "italic 36px 'IM Fell', Georgia, serif";
    x.fillText(P_.foot, 360, 820);
    for (const [px, py] of [[30, 30], [690, 30], [30, 870], [690, 870]]) { x.fillStyle = "#4b4238"; x.beginPath(); x.arc(px, py, 9, 0, 7); x.fill(); }
    const root = U.el("div", "poster");
    const b = U.button(D.UI.cont, () => { if (gen !== G.gen) return; root.remove(); resolve(); }, "tagbtn tagbtn--big poster__next");
    const wet = U.el("div", "slides__rain");
    wet.setAttribute("aria-hidden", "true");
    root.append(c, wet, b);
    app.append(root);
    b.focus({ preventScroll: true });
  });
}
async function missing() {
  A.scene({});
  W.uniforms().black.value = 1;
  await lines(D.SLIDES.D);
  A.scene({ rain: 0.3 });
  await poster();
  outdoors(0x040303, 0.14);
  W.lights.hemi.intensity = 0.5;
  const g = stage();
  const floor = mesh(new THREE.PlaneGeometry(10, 10), surface("wood_floor_worn", 0x8a7a68), 0, 0, 0, false);
  floor.rotation.x = -Math.PI / 2;
  const crate = box(1.1, 0.5, 1.1, surface("dark_wooden_planks", 0x8a6a50), 0, 0.25, 0, 1.2);
  const board = M.board("wood", 0.9);
  board.position.y = 0.535;
  g.add(floor, crate, board);
  for (const [name, x, z] of [["you", -0.06, 0.2], ["you", 0.12, 0.12], ["guard", -0.26, 0.06], ["wizard", 0.3, -0.06], ["hunter", -0.1, -0.16]]) {
    const f = M.figure(name, { h: 0.13, finish: "oak" });
    f.position.set(x, 0.535, z);
    f.rotation.y = -x;
    g.add(f);
  }
  for (const [x, z, s] of [[-1.3, -0.9, 0.5], [1.4, -1.1, 0.7], [-1.6, 0.4, 0.35]]) g.add(box(s, s, s, surface("dark_wooden_planks", 0x5a4636), x, s / 2, z, 1));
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

/** which: "A" | "B" | "C" | "D". */
export async function ending(which) {
  if (G.auto) return;
  const gen = G.gen;
  end();
  U.layers.hud.textContent = "";
  W.uniforms().black.value = 1;
  await ({ A: buried, B: onlyYou, C: nothingHappened, D: missing })[which]();
  if (gen !== G.gen) return;
  await light(1, 2);
  app.querySelectorAll(".photo").forEach((e) => e.remove());
  await card(D.ENDINGS[which]);
  end();
  T.reset();
  W.uniforms().black.value = 1;
}
