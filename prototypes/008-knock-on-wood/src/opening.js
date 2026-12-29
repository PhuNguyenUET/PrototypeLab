// The opening, filmed: eighteen shots of an object, a hand or a face at a time. house.js sets the room up, runs this,
// then lays the board and leaves you in the dark.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as D from "./data.js";
import * as People from "./people.js";
import * as Film from "./film.js";
import { lightning } from "./screens.js";
import * as T from "./table.js";

const { THREE, mesh, plain, canvasTex } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { span } = Film;
let q = 11;
const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647);

/** The names inside the lid: many hands, and the last lines empty. */
function names() {
  return canvasTex(1024, 768, (x) => {
    x.fillStyle = "#9a7446"; x.fillRect(0, 0, 1024, 768);
    for (let i = 0; i < 160; i++) { x.strokeStyle = `rgba(60,36,14,${0.08 + rnd() * 0.16})`; x.lineWidth = 1 + rnd() * 3; const y = rnd() * 768; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(340, y + rnd() * 30 - 15, 680, y + rnd() * 30 - 15, 1024, y + rnd() * 20 - 10); x.stroke(); }
    const list = "Ada Tom Ruth Peter Elsie Frank Joan Arthur May George Ivy Harold Nora Alfie June Walter Edith Ron Vera Sid Doreen Ken Olive Len Beryl Stan Hilda Roy Enid Cyril Pearl Eric Mabel Norman Sylvia Clive Janet Derek Carol Brian Susan Keith Linda Gary Tracey Lee Donna Craig Kelly Sean Jodie Ryan Megan Kyle Chloe Liam Shannon Jordan Paige Reece".split(" ");
    const fonts = ["'IM Fell', Georgia, serif", "cursive", "'Courier New', monospace", "'IM Fell', serif", "fantasy"];
    list.forEach((name, i) => {
      const col = i % 6, row = Math.floor(i / 6);
      x.save();
      x.translate(40 + col * 163 + rnd() * 24, 48 + row * 56 + rnd() * 14);
      x.rotate((rnd() - 0.5) * 0.16);
      x.font = `${rnd() < 0.3 ? "italic " : ""}${28 + rnd() * 16}px ${fonts[Math.floor(rnd() * fonts.length)]}`;
      x.fillStyle = "#e8cf9c88"; x.fillText(name, 1.5, 2);
      x.fillStyle = `rgba(30,14,4,${0.6 + rnd() * 0.4})`; x.fillText(name, 0, 0);
      if (rnd() < 0.12) { x.strokeStyle = "#2a1204cc"; x.lineWidth = 3; x.beginPath(); x.moveTo(-4, -10); x.lineTo(name.length * 18, -12); x.stroke(); }
      x.restore();
    });
    // the ruled places still free
    x.strokeStyle = "#5a3a1855"; x.lineWidth = 2;
    for (let y = 634; y < 768; y += 48) { x.beginPath(); x.moveTo(40, y); x.lineTo(984, y); x.stroke(); }
  });
}
/** The box as it was found: a low chest, a lid on a back hinge, nail heads all the way round. */
function makeBox() {
  const g = new THREE.Group(), wood = plain(0x4a2a14, { roughness: 0.62 }), grain = canvasTex(512, 256, (x) => {
    x.fillStyle = "#6a4222"; x.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(30,14,4,${0.15 + rnd() * 0.3})`; x.lineWidth = 1 + rnd() * 3; const y = rnd() * 256; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(170, y - 9, 340, y + 11, 512, y + 2); x.stroke(); }
    const dust = x.createRadialGradient(256, 128, 20, 256, 128, 280);
    dust.addColorStop(0, "#b6ab9a22"); dust.addColorStop(1, "#b6ab9a66");
    x.fillStyle = dust; x.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 1800; i++) { x.fillStyle = `rgba(190,178,160,${rnd() * 0.35})`; x.fillRect(rnd() * 512, rnd() * 256, 1.5, 1.5); }
  });
  const top = new THREE.MeshStandardMaterial({ map: grain, roughness: 0.85 });
  const W2 = 0.36, D2 = 0.27, H = 0.07;
  g.add(mesh(new THREE.BoxGeometry(W2, 0.012, D2), wood, 0, 0.006, 0));
  for (const [w, d, x, z] of [[W2, 0.018, 0, D2 / 2 - 0.009], [W2, 0.018, 0, -D2 / 2 + 0.009], [0.018, D2 - 0.036, W2 / 2 - 0.009, 0], [0.018, D2 - 0.036, -W2 / 2 + 0.009, 0]]) g.add(mesh(new THREE.BoxGeometry(w, H, d), wood, x, H / 2 + 0.008, z));
  const lid = new THREE.Group();
  lid.position.set(0, H + 0.01, -D2 / 2);
  lid.add(mesh(new THREE.BoxGeometry(W2 + 0.008, 0.02, D2 + 0.008), [wood, wood, top, wood, wood, wood], 0, 0.01, D2 / 2));
  const inside = mesh(new THREE.PlaneGeometry(W2 - 0.012, D2 - 0.012), new THREE.MeshStandardMaterial({ map: names(), roughness: 0.8, emissive: 0x140c04 }), 0, -0.0006, D2 / 2, false);
  inside.rotation.x = Math.PI / 2;
  lid.add(inside);
  const iron = plain(0x77706a, { metalness: 0.75, roughness: 0.45 });
  const heads = [];
  for (let i = 0; i < 7; i++) heads.push([-0.165 + i * 0.055, 0.012], [-0.165 + i * 0.055, D2 - 0.012]);
  for (let i = 1; i < 5; i++) heads.push([-0.166, i * 0.054], [0.166, i * 0.054]);
  const nails = heads.map(([x, z]) => { const n = mesh(new THREE.CylinderGeometry(0.0052, 0.0058, 0.004, 7), iron, x, 0.022, z); n.rotation.y = rnd() * 3; lid.add(n); return n; });
  g.add(lid);
  return Object.assign(g, { lid, nails });
}
/** A square-shanked nail, bent as it comes. */
function nailMesh() {
  const g = new THREE.Group(), iron = plain(0x6d655c, { metalness: 0.8, roughness: 0.42 });
  const upper = mesh(new THREE.CylinderGeometry(0.0022, 0.002, 0.022, 6), iron, 0, -0.011, 0), lower = mesh(new THREE.CylinderGeometry(0.002, 0.0006, 0.02, 6), iron, 0.0032, -0.031, 0);
  lower.rotation.z = 0.33;
  g.add(mesh(new THREE.CylinderGeometry(0.0058, 0.0052, 0.004, 7), iron, 0, 0, 0), upper, lower);
  return g;
}
/** A claw hammer, the claw at the origin and the handle going out of the picture. */
function hammer() {
  const g = new THREE.Group(), iron = plain(0x57524d, { metalness: 0.85, roughness: 0.38 }), wood = plain(0x3e2410, { roughness: 0.72 });
  for (const s of [-1, 1]) {
    const prong = mesh(new THREE.TorusGeometry(0.034, 0.0042, 8, 20, 1.25), iron, 0.001, 0.033, s * 0.0068);
    prong.rotation.z = -Math.PI / 2 - 0.05;
    g.add(prong);
  }
  g.add(mesh(new THREE.BoxGeometry(0.052, 0.022, 0.022), iron, 0.056, 0.036, 0));
  const handle = mesh(new THREE.CylinderGeometry(0.0085, 0.0105, 0.34, 10), wood, 0.052, 0.21, 0);
  g.add(handle);
  return g;
}
/** The shadow of a hand, for laying over the lid. */
function handShadow() {
  const tex = canvasTex(256, 256, (x) => {
    x.filter = "blur(4px)";
    x.strokeStyle = x.fillStyle = "#000";
    x.lineCap = "round";
    x.beginPath(); x.ellipse(128, 172, 46, 52, 0, 0, 7); x.fill();
    for (const [x0, y0, x1, y1, w] of [[96, 140, 66, 52, 22], [118, 126, 108, 24, 23], [142, 126, 152, 30, 23], [162, 142, 196, 62, 20], [94, 186, 40, 140, 26], [128, 200, 138, 256, 70]]) { x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); }
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.72, depthWrite: false }));
}
/** Water standing on one side of the lantern's glass. */
function drops(at) {
  const g = new THREE.Group(), water = new THREE.MeshPhysicalMaterial({ color: 0x8a9096, roughness: 0.02, metalness: 0.3, transparent: true, opacity: 0.42, clearcoat: 1 });
  for (let i = 0; i < 60; i++) {
    const a = 0.25 + rnd() * 1.1, y = 0.055 + rnd() * 0.09, r = 0.0005 + rnd() ** 3 * 0.0014;
    const d = mesh(new THREE.SphereGeometry(r, 8, 6), water, at.x + Math.sin(a) * 0.043, at.y + y, at.z + Math.cos(a) * 0.043, false);
    d.scale.y = 1 + rnd();
    g.add(d);
  }
  return g;
}
/** A lever handle on a plate, as on the inside of a front door. */
function lever() {
  const g = new THREE.Group(), brass = plain(0x9a7a3a, { metalness: 0.6, roughness: 0.3, emissive: 0x141006 });
  g.add(mesh(new THREE.BoxGeometry(0.05, 0.19, 0.008), brass, 0, -0.035, 0));
  const arm = new THREE.Group();
  const bar = mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.13, 12), brass, 0.062, 0, 0.034);
  bar.rotation.z = Math.PI / 2;
  const neck = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.036, 12), brass, 0, 0, 0.018);
  neck.rotation.x = Math.PI / 2;
  arm.add(bar, neck, mesh(new THREE.SphereGeometry(0.014, 10, 8), brass, 0.126, 0, 0.034));
  g.add(arm, mesh(new THREE.CircleGeometry(0.008, 12), plain(0x070503), 0, -0.095, 0.0045, false));
  return Object.assign(g, { arm });
}

/** ctx: { P, outer, chairs(back), lampOn(on) }. Resolves when the film is over or skipped. */
export async function play(ctx) {
  const { P, outer, chairs } = ctx, gen = W.G.gen;
  await People.load();
  if (gen !== W.G.gen) return;
  q = 11;
  const set = new THREE.Group();
  W.scene.add(set);
  const die = T.T.die, TOP = T.TOP, half = die.size / 2;

  const cast = {};
  for (const name of ["tobias", "ines", "wren"]) {
    const p = cast[name] = await People.person(name, "sit", 2);
    set.add(p.root);
  }
  if (gen !== W.G.gen) return;
  const { ines, wren, tobias } = cast;
  const sit = (p, at, look) => {
    const s = W.FRIEND_SEATS[p.name];
    p.root.position.set(s.pos[0] - Math.sin(s.turn) * 0.02, 0, s.pos[2] - Math.cos(s.turn) * 0.02);
    p.root.rotation.y = s.turn;
    p.root.visible = true;
    Object.assign(p, { calm: 0.06, look, reach: null, gripTo: 0 });
    p.pose("sit", at);
    p.snap();
  };
  const headOf = (p) => p.bones.Head.getWorldPosition(new THREE.Vector3()).add(V(0, 0.07, 0));
  /** A camera before a face: `round` radians off the way they face, `far` away. */
  const face = (p, far, round, up = 0) => {
    const h = headOf(p), a = p.root.rotation.y + round;
    return { pos: h.clone().add(V(Math.sin(a) * far, up, Math.cos(a) * far)), look: h.clone().add(V(0, -0.035, 0)) };
  };
  const middle = V(0, 0.82, 0.02);

  const box = makeBox();
  box.position.set(0, TOP, -0.02);
  const slab = M.board("wood", 0.9);
  const nail = nailMesh(), claw = hammer(), shade = handShadow(), lamp = T.T.lamp[0];
  lamp.updateMatrixWorld(true);
  const lampBox = new THREE.Box3().setFromObject(lamp), foot = lampBox.getCenter(new THREE.Vector3()).setY(lampBox.min.y);
  const wet = drops(foot);
  const spark = mesh(new THREE.SphereGeometry(0.0055, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), 0, 0, 0, false);
  const front = outer.front, handle = lever();
  handle.position.set(1.1 - 0.17, 1.18, -0.034);
  handle.rotation.y = Math.PI;
  front.pivot.add(handle);
  set.add(box, slab, nail, claw, shade, wet, spark);

  const sky = (k) => { P.window.state.flash = k; W.lights.cold.intensity = 3 + k * 20; };
  const thunder = (gain = 0.3) => () => lightning(sky, gain);
  const sound = (name, o) => () => A.play(name, o);
  const lantern = (pos, level, color) => { W.lights.lantern.position.copy(pos); W.lights.lanternLevel = level; if (color) W.lights.lantern.color.set(color); };
  const lanternColour = W.lights.lantern.color.getHex(), coldAt = W.lights.cold.position.clone();

  /** Everything as it is at the table before anything happened. */
  function reset() {
    W.uniforms().black.value = 0;
    W.lights.level = 1;
    T.lampOn(true);
    W.lights.hemi.intensity = 0.42;
    W.lights.cold.intensity = 3;
    W.lights.cold.position.copy(coldAt);
    lantern(V(0, 1, 0), 0, lanternColour);
    P.group.visible = true;
    P.window.state.flash = 0;
    P.window.state.rain = 1;
    P.tall.visible = true;
    P.door.set(0);
    front.set(0);
    handle.arm.rotation.z = 0;
    chairs(0);
    for (const o of [box, slab, nail, claw, shade, wet, spark, die]) o.visible = false;
    box.lid.rotation.x = 0;
    box.lid.position.set(0, 0.08, -0.135);
    for (const n of box.nails) n.visible = true;
    slab.position.set(0, T.BOARD_Y, 0);
    die.position.set(-0.55, TOP + half, 0.14);
    die.rotation.set(0, 0.5, 0);
    // nobody is in the room until the table is wide
    sit(tobias, 1.6, middle);
    sit(ines, 12.6, middle);
    sit(wren, 6.6, middle);
  }
  const nobody = () => { for (const p of [tobias, ines, wren]) p.root.visible = false; };
  const [l1, l2, l3, l5, l6, l8, l9, l11, l13, l15, l16] = D.OPENING;

  /** The box open, its lid stood back so that the inside faces you. */
  const opened = (k = 1) => { box.visible = true; box.lid.rotation.x = -1.93 * k; for (const n of box.nails) n.visible = false; };
  const lidPoint = (x, up) => V(x, TOP + 0.08 + Math.sin(1.93) * up, -0.155 + Math.cos(1.93) * up);
  const inWall = (x, z) => V(x, TOP + 0.102, z);

  const shots = [
    { id: "match", dur: 5.5, line: { ...l1, at: 2 }, shake: 0.5,
      enter() { nobody(); wet.visible = true; W.lights.level = 0; W.lights.hemi.intensity = 0.02; W.lights.cold.intensity = 0.25; },
      cam: () => ({ pos: foot.clone().add(V(0.13, 0.15, 0.36)), to: foot.clone().add(V(0.11, 0.14, 0.32)), look: foot.clone().add(V(0, 0.1, 0)), fov: 40 }),
      cues: [[0.01, sound("rain", { gain: 0.001 })], [0.7, sound("noise_01", { gain: 0.18, rate: 2.6, dur: 0.3 })], [1.9, sound("switch", { gain: 0.2 })]],
      frame(t) {
        const match = span(t, 0.75, 0.95) * (1 - span(t, 2.0, 2.5)), wick = span(t, 1.8, 3.6), flick = 0.85 + Math.sin(t * 31) * 0.09 + Math.sin(t * 17.3) * 0.06;
        const at = foot.clone().add(V(0.085 - 0.085 * span(t, 1.3, 1.9), 0.09, 0.07 - 0.07 * span(t, 1.3, 1.9)));
        spark.visible = match > 0.05;
        spark.position.copy(at);
        spark.scale.set(match, match * 2.2 * flick, match);
        lantern(at.add(V(0.02, 0.02, 0.05)), match * 0.55 * flick);
        W.lights.level = wick * 0.75 * (0.93 + 0.07 * flick);
      } },
    { id: "window", dur: 5, line: l2,
      enter() { nobody(); W.lights.level = 0.12; W.lights.hemi.intensity = 0.14; W.lights.cold.intensity = 3; },
      cam: () => ({ pos: V(1.2, 1.52, -0.12), to: V(1.26, 1.52, -0.2), look: V(2.53, 1.55, -0.35), fov: 46 }),
      cues: [[1.7, thunder(0.35)]] },
    { id: "box", dur: 5, line: l3,
      enter() { nobody(); box.visible = true; W.lights.level = 0.85; },
      cam: () => ({ pos: V(-0.3, TOP + 0.17, 0.3), to: V(-0.23, TOP + 0.168, 0.31), look: V(0.0, TOP + 0.075, -0.02), lookTo: V(0.05, TOP + 0.075, -0.03), fov: 40 }) },
    { id: "nails", dur: 7.2, shake: 0.4,
      enter() { nobody(); box.visible = true; nail.visible = claw.visible = true; },
      cam: () => ({ pos: V(0.15, TOP + 0.25, 0.34), look: inWall(-0.012, 0.09), fov: 32 }),
      cues: [0.3, 2.1, 3.9, 5.5].map((t, i) => [t, sound(i < 3 ? "squeak" + (1 + (i % 2)) : "metal1", { gain: 0.22, rate: i < 3 ? 0.8 : 1.6 })]).concat([[6.1, sound("metal2", { gain: 0.16, rate: 2 })]]),
      frame(t) {
        // three drawn out, one a cut; the fourth slips the claw, falls and rolls
        const starts = [0, 1.8, 3.6, 5.2], n = t < 1.8 ? 0 : t < 3.6 ? 1 : t < 5.2 ? 2 : 3, s = t - starts[n];
        const x = -0.055 + n * 0.035, z = 0.102, out = span(s, 0.25, 1.45), lidTop = TOP + 0.101;
        for (let i = 0; i < n; i++) box.nails[5 + i * 2].visible = false;
        box.nails[5 + n * 2].visible = false;
        nail.position.set(x + out * 0.012, lidTop + 0.003 + out * 0.04, z);
        nail.rotation.set(0, 0, -out * 0.55);
        claw.position.set(nail.position.x - 0.001, nail.position.y - 0.006, z);
        claw.rotation.z = -0.15 - out * 0.85;
        if (n === 3 && s > 0.55) {
          const fall = Math.min(1, (s - 0.55) / 0.4), roll = span(s, 0.95, 1.9);
          nail.position.set(x + 0.02 + fall * 0.03 + roll * 0.02, lidTop + 0.038 * (1 - fall * fall) + 0.006, z + fall * 0.01 + roll * 0.028);
          nail.rotation.set(roll * 9, 0, -0.55 - fall * 1.0);
        }
      } },
    { id: "lid", dur: 5.6, line: { ...l5, at: 2.4 }, shake: 0.5,
      enter() { nobody(); opened(0); W.lights.hemi.intensity = 0.55; },
      cam: () => ({ pos: V(-0.06, TOP + 0.34, 0.25), to: V(0.07, TOP + 0.31, 0.19), look: lidPoint(-0.05, 0.14), lookTo: lidPoint(0.06, 0.12), fov: 40 }),
      cues: [[0.2, sound("hinge", { gain: 0.3, rate: 0.7 })]],
      frame(t) { opened(span(t, 0.15, 2.2)); lantern(V(0, TOP + 0.3, 0.1), 0.25 * span(t, 1, 2.2)); } },
    { id: "empty", dur: 4, line: { ...l6, at: 1.3 }, shake: 0.5,
      enter() { nobody(); opened(); W.lights.hemi.intensity = 0.55; lantern(V(0.05, TOP + 0.28, 0.1), 0.25); },
      cam: () => ({ pos: lidPoint(0.02, 0.07).add(V(0, 0.07, 0.19)), to: lidPoint(0.02, 0.06).add(V(0, 0.065, 0.175)), look: lidPoint(0.02, 0.055), fov: 38 }),
      frame(t) {
        const k = span(t, 0.7, 2.8);
        shade.visible = t > 0.7;
        const up = -0.05 + 0.1 * k;
        shade.position.copy(lidPoint(0.11 - 0.085 * k, up)).add(V(0, 0.001, 0.003));
        shade.rotation.set(-(1.93 - Math.PI / 2), 0, 0.55 - 0.25 * k);
      } },
    { id: "table", dur: 4.6, shake: 0.6,
      enter() { slab.visible = true; },
      cam: () => ({ pos: V(0, 1.62, 1.5), to: V(0, 1.6, 1.44), look: V(0, 0.93, -0.25), fov: 50 }),
      cues: [[2.15, sound("woodhit1", { gain: 0.45, rate: 0.7 })]],
      frame(t) { const k = span(t, 0.2, 2.15); slab.position.set(0, T.BOARD_Y + (1 - k) * 0.09, (1 - k) * 0.42); } },
    { id: "ines", dur: 4.4, line: l8,
      enter() { slab.visible = true; Object.assign(ines, { calm: 0.25 }); },
      cam: () => { const c = face(ines, 0.66, -0.62); return { ...c, to: c.pos.clone().lerp(c.look, 0.05), fov: 34 }; },
      frame(t) { ines.look = t < 2.3 ? middle : headOf(tobias); } },
    { id: "tobias", dur: 3.4, line: l9,
      enter() { slab.visible = true; tobias.calm = 0.25; },
      cam: () => {
        const me = headOf(ines), him = headOf(tobias), back = me.clone().sub(him).setY(0).normalize(), side = V(-back.z, 0, back.x);
        const pos = me.clone().addScaledVector(back, 0.34).addScaledVector(side, 0.25).add(V(0, 0.09, 0));
        return { pos, to: pos.clone().lerp(him, 0.03), look: him.clone().lerp(me, 0.12).add(V(0, -0.07, 0)), fov: 30 };
      } },
    { id: "wren", dur: 4, shake: 0.7,
      enter() { slab.visible = true; },
      cam: () => { const c = face(wren, 0.62, 0.34, 0.02); return { ...c, to: c.pos.clone().lerp(c.look, 0.06), fov: 34 }; },
      cues: [[2.4, thunder(0.4)]],
      frame(t) { wren.look = t < 0.5 ? middle : t < 2.1 ? headOf(ines) : headOf(tobias); } },
    { id: "leaves", dur: 4.6, line: { ...l11, at: 0.9 }, shake: 0.5,
      enter() { slab.visible = true; },
      cam: () => ({ pos: V(0.2, 0.52, 1.0), look: V(1.05, 0.34, 0.0), fov: 46 }),
      cues: [[0.35, sound("creak", { gain: 0.5, rate: 0.7, pos: [1, 0.3, 0] })], [1.5, sound("step1", { gain: 0.4 })], [2.3, sound("step2", { gain: 0.4 })], [3.1, sound("step3", { gain: 0.35 })]],
      aim(t) {
        if (t < 1.45) return;
        // the cut: the two who stay, and her shape going between them and you
        W.rig.pos.set(-0.05, 1.32, 1.62);
        W.rig.look.set(-0.45, 1.05, -0.3);
        W.rig.fov = 46;
      },
      frame(t) {
        if (t < 1.45) lantern(V(0.55, 0.7, 0.55), 0.6);
        else lantern(V(0, 1, 0), 0);
        const back = span(t, 0.35, 1.0), chair = P.chairs.ines, s = W.FRIEND_SEATS.ines;
        chairs(0);
        chair.position.x -= Math.sin(s.turn) * 0.28 * back;
        chair.rotation.y = s.turn + 0.45 * back;
        if (t < 1.45) {
          ines.look = null;
          ines.root.position.x = s.pos[0] - 0.02 + 0.16 * back;
          if (t > 0.45 && ines.playing !== "stand") ines.play("stand", 0.6, 1.4);
          return;
        }
        const k = span(t, 1.6, 3.9);
        if (ines.playing !== "walk") { ines.pose("walk", 0); ines.pace = 0.95; }
        ines.look = null;
        ines.root.position.set(0.85 - 2.0 * k, 0, 1.0);
        ines.root.rotation.y = -Math.PI / 2;
        ines.root.visible = k < 0.999;
        const dark = span(t, 1.8, 2.4) * (1 - span(t, 3.0, 3.6));
        W.lights.level = 1 - 0.7 * dark;
        W.lights.hemi.intensity = 0.42 - 0.3 * dark;
        wren.look = t > 2.0 ? ines.root.position.clone().setY(1.4) : middle;
        tobias.look = t > 2.4 ? ines.root.position.clone().setY(1.4) : middle;
      } },
    { id: "hall", dur: 4.4, shake: 0.4,
      enter() {
        for (const p of [tobias, wren]) p.root.visible = false;
        P.door.set(1.6);
        W.lights.level = 0.1; W.lights.hemi.intensity = 0.1; W.lights.cold.intensity = 0.3;
        W.lights.cold.position.set(-4.7, 2.1, -0.42);
        ines.pose("stand", 0.1); ines.calm = ines.energy = 0.02; ines.look = null;
        ines.root.position.set(-3.55, 0, -0.42);
        ines.root.rotation.y = -Math.PI / 2 + 0.25;
        ines.root.visible = false;
      },
      cam: () => ({ pos: V(-0.75, 1.38, -0.16), to: V(-0.86, 1.38, -0.18), look: V(-3.4, 1.15, -0.42), fov: 40 }),
      cues: [[1.1, sound("thunder", { gain: 0.3, delay: 0.3 })], [2.9, sound("thunder", { gain: 0.22, delay: 0.4 })]],
      frame(t) {
        const one = t > 1.1 && t < 1.75, two = t > 2.9 && t < 3.35, flash = one || two ? (W.G.reducedFlicker ? 0.6 : Math.sin(t * 47) > -0.35 ? 1 : 0.35) : 0;
        ines.root.visible = t < 2.4;
        W.lights.cold.intensity = 0.3 + flash * 55;
        W.lights.hemi.intensity = 0.1 + flash * 0.9;
      } },
    { id: "listens", dur: 5.4, line: { ...l13, at: 2.6 }, shake: 0.7,
      enter() { slab.visible = true; ines.root.visible = false; chairs(0); },
      cam: () => { const c = face(wren, 0.6, -0.3, -0.02); return { ...c, to: c.pos.clone().lerp(c.look, 0.07), fov: 32 }; },
      cues: [[0.3, sound("step1", { gain: 0.3, low: 900, pos: [-3, 0, -0.4] })], [0.95, sound("step2", { gain: 0.24, low: 800, pos: [-4, 0, -0.4] })], [1.6, sound("step3", { gain: 0.18, low: 700, pos: [-5, 0, -0.4] })], [3.3, sound("lock", { gain: 0.3, low: 1200, pos: [-5, 1, -0.3] })], [3.9, sound("metal1", { gain: 0.35, low: 1200, pos: [-5, 1, -0.3] })], [4.4, sound("lock", { gain: 0.45, pos: [-5, 1, -0.3] })]],
      frame(t) { wren.look = t < 0.7 ? middle : V(-3.2, 1.25, -0.35); } },
    { id: "handle", dur: 3.8, shake: 0.5,
      enter() {
        for (const p of [tobias, ines, wren]) p.root.visible = false;
        W.lights.level = 0; W.lights.hemi.intensity = 0.12; W.lights.cold.intensity = 0;
      },
      cam: () => { handle.updateWorldMatrix(true, true); const at = handle.getWorldPosition(new THREE.Vector3()); return { pos: at.clone().add(V(0.42, 0.1, 0.16)), to: at.clone().add(V(0.33, 0.08, 0.12)), look: at.clone().add(V(0, -0.015, -0.035)), fov: 38 }; },
      cues: [[0.5, sound("lock", { gain: 0.4 })], [1.45, sound("metal2", { gain: 0.4 })], [2.3, sound("lock", { gain: 0.55 })]],
      frame(t) {
        const down = (a, len) => span(t, a, a + len * 0.45) * (1 - span(t, a + len * 0.55, a + len));
        handle.arm.rotation.z = -0.62 * (down(0.4, 0.8) + down(1.35, 0.7) + down(2.2, 0.45) + down(2.7, 0.4) + down(3.15, 0.35));
        const at = handle.getWorldPosition(new THREE.Vector3());
        lantern(at.add(V(0.25, 0.16, 0.18)), 3.5, 0x9fb0cc);
      } },
    { id: "hand", dur: 3.6, line: { ...l15, at: 0.5 }, shake: 0.5,
      enter() { slab.visible = true; die.visible = true; die.position.set(-0.5, TOP + half, 0.2); tobias.look = die.position.clone(); W.lights.hemi.intensity = 0.55; },
      cam: () => ({ pos: V(-0.21, TOP + 0.27, 0.46), to: V(-0.25, TOP + 0.24, 0.43), look: V(-0.51, TOP + 0.045, 0.17), fov: 30 }),
      cues: [[1.6, sound("woodhit1", { gain: 0.15 })]],
      frame(t) {
        const k = span(t, 0.3, 1.5);
        tobias.haste = 30;
        tobias.reach = V(-0.53, TOP + 0.2 - 0.135 * k, 0.19 - 0.01 * k);
        tobias.gripTo = t > 1.45 ? 1 : 0;
      } },
    { id: "dont", dur: 3.8, line: { ...l16, at: 0.3 }, shake: 0.8,
      enter() { slab.visible = true; ines.root.visible = false; tobias.root.visible = false; W.lights.hemi.intensity = 0.6; wren.calm = 0.25; wren.root.rotation.y -= 0.8; },
      cam: () => {
        const h = headOf(wren), chair = V(0, 1.28, -1.45), dir = h.clone().sub(chair).setY(0).normalize();
        const pos = h.clone().addScaledVector(dir, 0.56).add(V(0, 0.03, 0)), look = h.clone().lerp(chair, 0.16).add(V(0, -0.04, 0));
        return { pos, to: pos.clone().lerp(h, 0.09), look, fov: 36 };
      },
      frame(t) { wren.look = t < 1 ? V(-0.95, 0.95, 0.0) : V(-1.05, 0.9, -0.15); lantern(V(0.15, 1.75, -1.15), 0.2); } },
    { id: "throw", dur: 6, shake: 0.6,
      enter() { slab.visible = true; die.visible = true; for (const p of [tobias, ines, wren]) p.root.visible = false; },
      cam: () => ({ pos: V(0.1, T.BOARD_Y + 0.085, 0.47), to: V(0.07, T.BOARD_Y + 0.062, 0.42), look: V(0, T.BOARD_Y + 0.04, 0.05), fov: 36 }),
      cues: [[0.55, sound("wooden_01", { gain: 0.6 })], [1.15, sound("wooden_02", { gain: 0.45 })], [1.6, sound("wooden_03", { gain: 0.3 })], [1.95, sound("dice2", { gain: 0.3, rate: 0.7 })], [3.2, sound("dice3", { gain: 0.18, rate: 0.55 })]],
      frame(t) {
        const k = Math.min(1, t / 2.1), bounce = Math.abs(Math.cos(k * Math.PI * 2.5)) * (1 - k) ** 1.4;
        die.position.set(-0.24 + 0.27 * (1 - (1 - k) ** 2), T.BOARD_Y + half * 1.45 + 0.16 * bounce, -0.26 + 0.44 * (1 - (1 - k) ** 2));
        // and then it goes on turning on one corner, showing nothing
        const spin = t < 2.1 ? t * 9 : 18.9 + (t - 2.1) * 6.5;
        die.rotation.set(0.72 + (1 - k) * spin, spin, 0.62);
        const sink = span(t, 2.4, 5.4);
        W.lights.level = 1 - sink;
        W.lights.hemi.intensity = 0.42 * (1 - sink);
        W.lights.cold.intensity = 3 * (1 - sink);
        W.uniforms().black.value = span(t, 5.2, 5.9);
      } },
    { id: "black", dur: 10.5, shake: 0,
      enter() { W.uniforms().black.value = 1; },
      cam: () => ({ pos: V(0, 1.4, 1.2), look: V(0, 0.9, 0), fov: 50 }),
      cues: [0, 1, 2].map((i) => [0.5 + i * 1.6, sound(i % 2 ? "noise_02" : "noise_01", { gain: 0.3 + i * 0.18, rate: 0.55, low: 800 + i * 350, pos: [-5.5 + i * 2, 0.1, -0.3], dur: 1.4 })]),
      frame(t) {
        W.uniforms().black.value = 1;
        const at = [5.2, 6.8, 8.4], i = at.findLastIndex((s) => t >= s), cap = document.querySelector(".film__cap");
        if (cap && i >= 0 && cap.textContent !== D.AFTER[i]) { cap.className = "film__cap"; cap.textContent = D.AFTER[i]; }
      } },
  ];

  A.scene({ rain: 0.34 });
  const clean = () => {
    W.scene.remove(set);
    front.pivot.remove(handle);
    front.set(0);
    for (const p of [tobias, ines, wren]) p.dispose();
    die.visible = true;
    lantern(V(0, 1, 0), 0, lanternColour);
    W.lights.cold.position.copy(coldAt);
    W.lights.level = 1;
    P.window.state.flash = 0;
    chairs(0);
    P.door.set(0);
  };
  // leaving the game in the middle of it
  const watch = W.onFrame(() => { if (gen !== W.G.gen) { watch(); clean(); } });
  await Film.play(shots, { reset });
  watch();
  W.uniforms().black.value = 1;
  A.scene({});
  clean();
}
