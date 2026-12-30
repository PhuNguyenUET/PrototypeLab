// The rooms that open in the changed house. Each: (ctx) => a room (rooms.js) with start(), air, and what lies in it.
// ctx.lay puts a find somewhere if it hasn't been found yet; what is found is kept in meta.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as D from "./data.js";
import * as Goods from "./goods.js";
import * as Relics from "./relics.js";
import { moonlight } from "./haunt.js";
import { V, rbox, turn, sweep, put, metal, wood, pine, plain, glass, drawn, bend, wrap } from "./make.js";
import * as People from "./people.js";
import { room, rnd, motes, seen, spillTex, cornice } from "./rooms.js";
import { curlShape } from "./things.js";
import { mergeVertices } from "../vendor/addons/utils/BufferGeometryUtils.js";

import { painting, sheet, written, lines, readable, closeUp } from "./clues.js";

const { THREE, G, surface, model, wait, tween } = W;
const PI = Math.PI;
/** Where a small thing that has been moved about the house lies in this room. */
export const drifted = (ctx, r, x, y, z, o) => { for (const d of ctx.meta.drift.filter((d) => d.place === r.id)) ctx.lay(r, d.id, x, y, z, o); };
export const way = (ctx, r, at, x, z) => { r.thing({ at, label: D.NIGHT.back, reach: 1.7, fn: () => ctx.go("hall") }); void x; void z; };
let pane = null; // one window for every room that has one: its rain goes on
export const window_ = (scale, color) => { if (!pane) moonlight(pane = W.makeWindow({ y: 1.62, scale: 1.2 })); pane.removeFromParent(); pane.scale.set(scale, scale, 1); pane.userData.cloth.color.set(color); pane.userData.wind(0); return pane; };
export const topOf = (o) => { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o).max.y; };

// ---------------------------------------------------------------- the dining room: you walk on its ceiling
function dining(ctx) {
  const H = 3.1, r = room({ H }), u = room({ H }), whole = new THREE.Group(), inner = new THREE.Group(), trim = wood(0x4a3022);
  r.id = "dining";
  whole.position.y = H / 2; inner.position.y = -H / 2;
  whole.add(inner); inner.add(u.group); r.add(whole);
  r.offs.push(() => u.dispose());
  u.shell({ x0: -2.5, x1: 2.5, z0: -3.3, z1: 3.3, low: surface("wood_cabinet_worn_long", 0x6f4d3a), paper: surface("decrepit_wallpaper", 0x7a4a40), trim, floor: surface("wood_floor_worn", 0xa08a78), ceil: surface("worn_plaster_wall", 0x8d8272) });
  // the plaster on the ceiling: a rose and a border, which are now the floor
  const plaster = surface("worn_plaster_wall", 0xa1968a), rose = turn([[0, 0], [0.16, 0], [0.2, 0.02], [0.28, 0.035], [0.34, 0.03], [0.4, 0.045], [0.52, 0.04], [0.56, 0.02], [0.6, 0.018], [0.63, 0]], { round: true, seg: 96 });
  const petals = bend(rose, (p) => { const a = Math.atan2(p.z, p.x), d = Math.hypot(p.x, p.z); if (d > 0.2) { const k = 1 + 0.045 * Math.cos(a * 12) * Math.min(1, (d - 0.2) / 0.3); p.x *= k; p.z *= k; p.y *= 1 + 0.3 * Math.cos(a * 12); } });
  put(u.group, petals, plaster, 0, H, 0, PI);
  for (const [w, d] of [[4.1, 5.7], [3.7, 5.3]]) { const g = new THREE.Group(); for (const s of [-1, 1]) { put(g, rbox(w, 0.024, 0.045, 0.01, 4), plaster, 0, 0, (s * d) / 2); put(g, rbox(0.045, 0.024, d, 0.01, 4), plaster, (s * w) / 2, 0, 0); } g.position.y = H - 0.012; u.add(g); }
  // the table, laid for four; one place is empty
  const table = Goods.good("dtable", { h: 0.78 }), ts = table.userData.size;
  table.rotation.y = PI / 2;
  const top = W.heightAt(table, 0.05, 0.25) + 0.001; // its rim stands higher
  u.put(table, 0, 0, 0, PI / 2);
  const half = ts.x / 2;
  const chair = () => model("dining_chair_02", { h: 1.02 });
  const side = ts.z / 2 + 0.28;
  u.put(chair(), side, 0, -0.35, -PI / 2 + 0.06); u.put(chair(), -side, 0, 0.3, PI / 2 - 0.1);
  u.put(chair(), 0, 0, -half - 0.42, 0.04);
  u.put(chair(), side + 0.1, 0, 0.55, -PI / 2 - 0.5);
  const plate = (x, z, a) => { const p = model("carved_wooden_plate", { max: 0.25 }); u.put(p, x, top + 0.006, z, a); return W.rest(p, [0, -1, 0], { among: [table] }); };
  plate(side - 0.52, -0.35, 1); plate(-side + 0.52, 0.3, 2); plate(0, -half + 0.2, 0); plate(0, half - 0.2, 0);
  for (const [x, z] of [[side - 0.5, -0.12], [-side + 0.5, 0.52], [0.24, -half + 0.24], [0.24, half - 0.22]]) { const q = u.put(model("brass_goblets", { h: 0.17 }), x, top + 0.005, z, rnd(0, 6)); W.rest(q, [0, -1, 0], { among: [table], sink: 0.004 }); }
  const cs = Goods.good("candelabra2", { h: 0.46 });
  u.put(cs, 0, top + 0.004, 0.02);
  for (const [x, z] of [[-0.3, -0.5], [0.3, 0.45], [-0.28, 0.62]]) u.candle(x, top - 0.002, z, { h: rnd(0.1, 0.17), rad: 0.012, dish: true, size: 0.045 });
  u.put(Goods.good("teaset", { w: 0.62 }), 0.02, top, -0.42, 0.2);
  // along the walls
  u.put(model("GothicCabinet_01", { h: 2.05 }), -2.13, 0, -1.3, PI / 2);
  const board = u.put(model("GothicCommode_01", { h: 0.92 }), 2.2, 0, 1.0, -PI / 2);
  const b0 = topOf(board);
  u.put(Goods.good("candelabra", { h: 0.5 }), 2.2, b0, 1.0, PI / 2);
  u.put(model("mantel_clock_01" in {} ? "" : "standing_picture_frame_01", { h: 0.24 }), 2.2, b0, 1.4, -PI / 2);
  u.put(model("vintage_grandfather_clock_01", { h: 2.15 }), -2.22, 0, 1.55, PI / 2);
  for (const [n, big, x, z, ry] of [["magdalen", 0.86, 2.488, -1.6, -PI / 2], ["abbey", 0.8, -2.488, 0.3, PI / 2], ["dog", 0.74, 1.35, -3.288, 0]]) u.put(painting(n, big), x, 1.62, z, ry);
  u.put(window_(1.2, 0x5a1f1c), -0.4, 1.62, -3.292, 0);
  const lamp = Goods.good("chandelier", { h: 1.28 });
  u.put(lamp, 0, H - 1.288, 0);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.3; u.candle(Math.sin(a) * 0.4, H - 0.86, Math.cos(a) * 0.4, { h: 0.06, rad: 0.011, size: 0.045 }); }
  // the finds that wait for the turn hang overhead with everything else
  const waiting = {};
  const hangUp = (id, x, y, z, ry, o) => { if (!ctx.left("dining").includes(id)) return; const g = Goods.find(id, o?.h); waiting[id] = { g, x, y, z, ry }; u.put(g, x, y, z, ry); };
  hangUp("gambler", 0, top + 0.006, -half + 0.42, 0, { h: 0.3 });
  hangUp("baize", 0.27, top + 0.006, 0.14, 0.5);
  hangUp("cellarKey", 0, top + 0.03, half - 0.2, 0.8);
  if (waiting.gambler) for (let i = 0; i < 9; i++) { // the hands he has dealt
    const c = put(u.group, rbox(0.062, 0.0007, 0.088, 0.0003, 2), drawn("cardback", 128, 180, (x) => { x.fillStyle = "#d8c9a4"; x.fillRect(0, 0, 128, 180); x.fillStyle = "#6a1a16"; x.fillRect(9, 9, 110, 162); x.strokeStyle = "#c9a45c"; for (let k = -10; k < 14; k++) { x.beginPath(); x.moveTo(k * 14, 9); x.lineTo(k * 14 + 162, 171); x.moveTo(k * 14 + 162, 9); x.lineTo(k * 14, 171); x.stroke(); } }), 0, 0, 0);
    const who = [[0.28, -0.32], [-0.3, 0.3], [0, half - 0.42]][Math.floor(i / 3)]; c.position.set(who[0] + (i % 3) * 0.022, top + 0.007 + (i % 3) * 0.001, who[1]); c.rotation.y = i * 0.12 + 0.2;
  }
  whole.rotation.z = PI;
  r.fires.push(...u.fires);

  // ---- as you come in: what lies on the ceiling
  const wall = (o = {}) => { r.colliders.length = 0; r.solid(-2.7, -2.4, -3.4, 3.4, true); r.solid(2.4, 2.7, -3.4, 3.4, true); r.solid(-2.6, 2.6, -3.5, -3.12, true); r.solid(-2.6, 2.6, 3.24, 3.5, true); o.more?.(); };
  wall({ more: () => { r.post(0, 0, 0.42); } });
  const seat = r.put(chair(), 0, 0, half + 0.5, PI, false);
  r.solid(-0.2, 0.2, half + 0.32, half + 0.7);
  const spoon = Goods.find("spoon"); spoon.rotation.z = 0.5;
  const spoonAt = ctx.lay(r, "spoon", 0.3, 0.92, 0.16, { obj: spoon, reach: 1.7, scale: 1.4 });
  ctx.lay(r, "bellows", -1.75, 0, -2.3, { ry: 0.7 });
  drifted(ctx, r, 1.9, 0.02, -2.5, { ry: 1 });
  const door = r.door([2.42, 2.3], [-1, 0], { trim });
  r.thing({ at: V(2.4, 1.15, 2.3), label: D.NIGHT.back, reach: 1.7, fn: () => ctx.go("hall") });
  void door;

  // ---- sitting down: the room comes round to where the chair is
  const sit = r.thing({ at: V(0, 0.8, half + 0.5), label: D.NIGHT.chair, reach: 1.9, fn: async () => {
    r.drop(sit);
    const w = ctx.walk, from = w.pos.clone(), y0 = w.yaw, p0 = w.pitch, to = V(0, 1.22, half + 0.5), turnTo = Math.round(y0 / (2 * PI)) * 2 * PI;
    w.on = false; w.near = null; ctx.held.visible = false;
    A.play("creak", { gain: 0.35 });
    const rig = W.rig, gen = G.gen;
    await tween(1.3, (k) => { rig.pos.lerpVectors(from, to, k); rig.yaw = y0 + (turnTo - y0) * k; rig.pitch = p0 + (0.16 - p0) * k; });
    await wait(0.9);
    if (gen !== G.gen) return;
    // a cup slides; then all of it goes
    A.play("dishes", { gain: 0.3, rate: 0.6, low: 1600, pos: [0, 2.4, 0] });
    await wait(0.8);
    A.play("noise_02", { gain: 0.5, rate: 0.42 }); A.play("woodmisc4", { gain: 0.5, rate: 0.5, delay: 0.5 }); A.play("woodmisc7", { gain: 0.45, rate: 0.45, delay: 2.4 }); A.play("dishes", { gain: 0.35, rate: 0.55, low: 1600, delay: 1.8 }); A.play("ghostly", { gain: 0.18, rate: 0.7, delay: 0.4, dur: 5 });
    const dust = r.fires, lit = W.lights.glow;
    void dust;
    await tween(6.2, (k) => {
      whole.rotation.z = PI * (1 - k);
      rig.pitch = 0.16 - 0.34 * k + 0.05 * Math.sin(k * 9);
      const s = Math.sin(k * PI);
      rig.pos.set(to.x + 0.012 * s * Math.sin(k * 40), to.y - 0.05 * s, to.z);
      cam = 0.16 * s;
      W.lights.glow = lit * (1 - 0.5 * s);
    }, (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2));
    cam = 0;
    W.lights.glow = lit;
    A.play("woodhit2", { gain: 0.5, rate: 0.5 }); A.play("dishes", { gain: 0.2, rate: 0.5, delay: 0.2, low: 1600 });
    await wait(0.9);
    if (gen !== G.gen) return;
    settled();
    await tween(1.1, (k) => { rig.pos.set(0.62 * k, to.y + (1.55 - to.y) * k, to.z + 0.12 * k); rig.yaw = turnTo + 0.35 * k; });
    w.pos.set(0.62, 1.55, to.z + 0.12); w.yaw = turnTo + 0.35; w.pitch = rig.pitch;
    ctx.held.visible = true;
    w.keys.clear();
    w.on = true;
  } });
  let cam = 0;
  r.bendCamera = (c) => { if (cam) c.rotateZ(cam); };
  function settled() {
    whole.rotation.z = 0;
    wall({ more: () => { r.solid(-ts.z / 2 + 0.06, ts.z / 2 - 0.06, -half + 0.06, half - 0.06); r.solid(-0.2, 0.2, half + 0.36, half + 0.66); r.solid(side - 0.2, side + 0.3, -0.55, -0.15); r.solid(-side - 0.2, -side + 0.2, 0.1, 0.5); r.solid(-0.22, 0.22, -half - 0.6, -half - 0.22); r.solid(-2.5, -1.85, -1.85, -0.75); r.solid(1.95, 2.5, 0.45, 1.55); r.solid(-2.5, -1.95, 1.25, 1.85); } });
    for (const [id, o] of Object.entries(waiting)) { o.g.removeFromParent(); ctx.lay(r, id, o.x, o.y, o.z, { obj: o.g, ry: o.ry, reach: 2.1 }); }
    r.turned = true;
    if (ctx.meta.rooms.includes("study") && !ctx.has("studyKey")) { // who hung them again has left word of it
      const v = D.HUNG.verse, card = sheet("verse", 0.13, 0.17, (x, w, h) => { written(["For the hall.", "", ...v.flatMap((l) => lines(l, 26))], 40, 0.16, 1.5)(x, w, h); });
      readable(ctx, r, card, side - 0.42, top + 0.012, -0.62, { ry: 0.5, label: D.CLUE.card, text: v.join(" "), reach: 2.1 });
    }
    if (spoonAt) { spoonAt.obj.position.set(-side + 0.68, top + 0.008, 0.16); spoonAt.obj.rotation.set(0, 0.8, 0); spoonAt.at.set(-side + 0.68, top + 0.03, 0.16); }
  }
  r.lights(3, { power: 3.6, dist: 6.5 });
  motes(r, [-2.3, 2.3, 0.3, 2.8, -3, 3], 160);
  r.air = { glow: 4.6, hemi: 0.85, density: 0.055, fog: 0x050201 };
  r.start = () => ({ x: 1.85, z: 2.35, yaw: 0.75 });
  r.sound = { rain: 0.22 };
  r.devTurn = () => settled();
  return r;
}

// ---------------------------------------------------------------- the nursery: somebody is playing with a house
function nursery(ctx) {
  const H = 2.7, r = room({ H }), trim = wood(0x6a5548), left = ctx.left("nursery");
  r.id = "nursery";
  const paper = drawn("nurserypaper", 512, 512, (x) => {
    x.fillStyle = "#8b8a74"; x.fillRect(0, 0, 512, 512);
    // rabbits in a ring, and one that has been scratched out
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const cx = i * 128 + (j % 2 ? 96 : 32), cy = j * 128 + 60; x.save(); x.translate(cx, cy); x.scale(i % 2 ? -0.8 : 0.8, 0.8); x.fillStyle = "#5f5a48";
      x.beginPath(); x.ellipse(0, 12, 20, 14, 0, 0, 7); x.ellipse(18, -4, 10, 9, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(16, -22, 3.6, 13, -0.15, 0, 7); x.fill(); x.beginPath(); x.ellipse(24, -21, 3.4, 12, 0.2, 0, 7); x.fill(); x.beginPath(); x.arc(-20, 8, 5, 0, 7); x.fill();
      if (i === 2 && j === 1) { x.strokeStyle = "#2a201a"; x.lineWidth = 2; for (let k = 0; k < 22; k++) { x.beginPath(); x.moveTo(-30 + Math.random() * 20, -36 + Math.random() * 64); x.lineTo(20 + Math.random() * 20, -36 + Math.random() * 64); x.stroke(); } }
      x.restore();
    }
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(50,38,24,${Math.random() * 0.1})`; x.beginPath(); x.ellipse(Math.random() * 512, Math.random() * 512, Math.random() * 40, Math.random() * 70, Math.random() * 3, 0, 7); x.fill(); }
  }, { roughness: 0.95 });
  paper.map.wrapS = paper.map.wrapT = THREE.RepeatWrapping;
  paper.color.set(0xa9a6aa); // it has hung here since before anybody was small
  r.shell({ x0: -2.3, x1: 2.3, z0: -2.6, z1: 2.6, low: surface("wood_cabinet_worn_long", 0x97897a), paper, trim, tile: 1.35, holes: { n: [{ at: 2.5, w: 1.0, y0: 1.0, h: 2.42, deep: 0.1 }] }, ceil: surface("worn_plaster_wall", 0x7c7568) });
  const rug = put(r.group, new THREE.CircleGeometry(1.15, 90).rotateX(-PI / 2), drawn("rug", 512, 512, (x) => { x.fillStyle = "#3c3a44"; x.fillRect(0, 0, 512, 512); for (let i = 17; i > 0; i--) { x.fillStyle = ["#6d2c26", "#a08a5a", "#39484a", "#57453a"][i % 4]; x.beginPath(); x.arc(256, 256, i * 15, 0, 7); x.fill(); } for (let i = 0; i < 9000; i++) { const a = Math.random() * 7, d = Math.random() * 256; x.strokeStyle = i % 2 ? "rgba(255,230,190,.10)" : "rgba(0,0,0,.24)"; x.beginPath(); x.arc(256, 256, d, a, a + 0.05); x.stroke(); } }, { roughness: 1 }), 0.15, 0.006, 0.3);
  rug.castShadow = false;
  const win = r.put(window_(1.2, 0x6d5a40), 0.2, 1.62, -2.592, 0);
  // the bed, with somebody's shape still in it
  const bed = r.put(model("GothicBed_01", { h: 1.35 }), -1.55, 0, -1.35, 0, true), bb = new THREE.Box3().setFromObject(bed);
  const pillow = put(r.group, bend(new THREE.SphereGeometry(1, 60, 40), (p) => { p.set(Math.sign(p.x) * Math.abs(p.x) ** 0.55 * 0.27, p.y * 0.075 * (1 - 0.35 * Math.exp(-((p.x / 0.4) ** 2 + (p.z / 0.4) ** 2) * 3)), Math.sign(p.z) * Math.abs(p.z) ** 0.55 * 0.18); }), plain(0x9c9484, { roughness: 1 }), (bb.min.x + bb.max.x) / 2, 0.64, bb.min.z + 0.42);
  // crib, horse, train, a bear
  r.put(Goods.good("crib", { h: 0.95 }), 1.55, 0, -1.55, -PI / 2, true);
  const horse = Goods.good("rocker", { h: 0.98 }), rock = new THREE.Group(); rock.add(horse);
  W.rest(r.put(rock, -1.35, 0, 1.55, 2.3)); r.post(-1.35, 1.55, 0.42);
  // it stands on its runners at every angle
  const low = [], hv = V(0, 0, 0), hp = []; horse.updateMatrixWorld(true); const inv = horse.matrixWorld.clone().invert();
  horse.traverse((m) => { if (m.isMesh) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 2) { hv.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv); if (hv.y < 0.3) hp.push([hv.y, hv.z]); } } });
  for (let i = 0; i <= 12; i++) { const a = -0.13 + (i * 0.26) / 12, c = Math.cos(a), s = Math.sin(a); low.push(-hp.reduce((q, [y, z]) => Math.min(q, y * c - z * s), 9)); }
  const lift = (a) => { const k = Math.max(0, Math.min(11.999, ((a + 0.13) / 0.26) * 12)), i = Math.floor(k); return low[i] + (low[i + 1] - low[i]) * (k - i); };
  let swing = 1, creak = 0;
  r.tick((dt, w) => { // it stops when you touch it, and begins again
    const near = Math.hypot(w.pos.x + 1.35, w.pos.z - 1.55) < 1.15; swing += ((near ? 0 : 1) - swing) * Math.min(1, dt * (near ? 3 : 0.35));
    const s = Math.sin(G.time * 2.1); horse.rotation.x = s * 0.13 * swing; horse.position.y = lift(horse.rotation.x); if (swing > 0.3 && s * creak < 0) A.play("wooden_03", { gain: 0.09 * swing, rate: 0.7, pos: [-1.35, 0.2, 1.55] }); creak = s;
  });
  W.rest(r.put(Goods.good("train", { max: 0.72 }), 0.62, 0.008, 1.55, 0.5));
  ctx.lay(r, "minstrel", 0.2, 0.01, 1.32, { h: 0.34, ry: 1.9, reach: 2.2 });
  const bear = M.prop("teddy", { h: 0.34 });
  r.put(bear, 1.52, 0.42, -1.5, -0.7);
  r.put(model("ClassicNightstand_01", { h: 0.55 }), -0.62, 0, -2.3, 0, true);
  r.candle(-0.62, 0.55, -2.28, { h: 0.09, rad: 0.014, dish: true });
  const chest = r.put(model("Rockingchair_01", { h: 1.0 }), 1.75, 0, 0.1, -1.2, true); void chest;
  // blocks on the floor
  const letters = "WRENTOBY"; for (let i = 0; i < 7; i++) { const c = letters[i], tex = drawn("block" + c, 128, 128, (x) => { x.fillStyle = "#a98a5c"; x.fillRect(0, 0, 128, 128); x.strokeStyle = ["#6d2119", "#2c4a50", "#7a5a1e"][i % 3]; x.lineWidth = 9; x.strokeRect(10, 10, 108, 108); x.fillStyle = x.strokeStyle; x.font = "84px 'IM Fell', Georgia, serif"; x.textAlign = "center"; x.fillText(c, 64, 94); }, { roughness: 0.7 }); r.put(new THREE.Group().add(put(new THREE.Group(), rbox(0.062, 0.062, 0.062, 0.005, 4), tex, 0, 0.031, 0)), 0.1 + Math.cos(i * 2.4) * (0.15 + i * 0.04), 0.008, 0.75 + Math.sin(i * 2.4) * (0.15 + i * 0.03), i * 1.3); }

  // ---- the doll's house, one window lit
  const HX = 0.95, HZ = -2.16, house = dolls(), hs = house.userData.size, stand_ = 0.42;
  r.put(house, HX, stand_, HZ, 0); put(r.group, rbox(hs.x + 0.1, stand_, hs.z + 0.08, 0.01, 4), wood(0x5a4636), HX, stand_ / 2, HZ);
  r.solid(HX - hs.x / 2 - 0.04, HX + hs.x / 2 + 0.04, HZ - hs.z / 2, HZ + hs.z / 2 + 0.02);
  const lit = V(HX - hs.x * 0.3, stand_ + 0.76, HZ + hs.z / 2 + 0.01), glow = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ color: 0xffa040, map: dot(), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.copy(lit); glow.position.z += 0.03; r.add(glow);
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.24), new THREE.MeshBasicMaterial({ color: 0xffb35a })); lamp.position.set(lit.x, lit.y, HZ + hs.z / 2 - 0.27); r.add(lamp);
  r.tick(() => { glow.material.opacity = 0.62 + 0.12 * Math.sin(G.time * 5) * Math.sin(G.time * 3.1); });
  let looked = !left.some((id) => ["wren", "milktooth", "toykey"].includes(id)) || !!ctx.meta.seen.eye;
  if (!looked) { const t = r.thing({ at: lit, label: D.NIGHT.eye, reach: 1.7, fn: async () => { r.drop(t); await look(); } }); }
  /** Through the little window: this room, and somebody small in it, bending down to a little house. */
  async function look() {
    const gen = G.gen, w = ctx.walk, rig = W.rig, from = w.pos.clone(), y0 = w.yaw, p0 = w.pitch;
    w.on = false; w.near = null;
    const to = lit.clone().add(V(0.02, 0, 0.3));
    A.play("musicbox", { gain: 0.12, rate: 0.5, low: 1300, dur: 9 });
    const yawTo = Math.round(y0 / (2 * PI)) * 2 * PI;
    await tween(2.2, (k) => { rig.pos.lerpVectors(from, to, k); rig.yaw = y0 + (yawTo - y0) * k; rig.pitch = p0 * (1 - k); });
    ctx.held.visible = false;
    await tween(0.9, (k) => { rig.pos.z = to.z - 0.2 * k; W.uniforms().black.value = k; });
    if (gen !== G.gen) return;
    // the same room from up in its corner: the size of a toy
    const me = M.figure("you", { h: 1.5, base: null, finish: "oak" }), air = { g: W.lights.glow, d: W.scene.fog.density, after: rig.after, fov: rig.fov };
    r.put(me, HX - 0.1, 0, HZ + hs.z / 2 + 0.5, PI); me.rotation.set(0.26, PI, 0, "YXZ");
    const lantern = r.put(model("Lantern_01", { h: 0.3 }), HX + 0.36, 0, HZ + 0.95); void lantern;
    rig.after = null; rig.fov = 40;
    rig.pos.set(-1.95, 2.42, 2.3); rig.yaw = -0.62; rig.pitch = -0.4;
    W.lights.stage.position.set(HX + 0.3, 0.42, HZ + 0.95); W.scene.fog.density = 0.02;
    await tween(1.4, (k) => (W.uniforms().black.value = 1 - k));
    await tween(2.6, (k) => { rig.pos.set(-1.95 + 0.3 * k, 2.42 - 0.1 * k, 2.3 - 0.3 * k); });
    if (gen !== G.gen) return;
    ctx.say(D.NIGHT.tiny, { hold: 3.2 });
    await wait(1.8);
    // it lifts its head
    A.play("woodmisc2", { gain: 0.3, rate: 0.6 });
    await tween(1.6, (k) => { me.rotation.x = 0.26 * (1 - k); });
    await wait(1.0);
    await tween(0.25, (k) => (W.uniforms().black.value = k));
    if (gen !== G.gen) return;
    me.removeFromParent(); lantern.removeFromParent();
    rig.after = air.after; rig.fov = air.fov; W.scene.fog.density = air.d;
    // and something is looking in at your window
    const eye = giant(); r.put(eye.g, 0.2, 1.7, -3.44, 0); win.children[0].visible = false; win.visible = true;
    const at = V(0.35, 1.55, -0.55);
    rig.pos.copy(at); rig.yaw = yawTo + 0.05; rig.pitch = 0.0; ctx.held.visible = true;
    A.scene({ rain: 0, music: null });
    await wait(0.8);
    A.play("breath", { gain: 0.4, rate: 0.32, dur: 3.5, pos: [0.2, 1.6, -3] });
    await tween(0.9, (k) => (W.uniforms().black.value = 1 - k));
    await eye.stare(at);
    win.children[0].visible = true; eye.g.removeFromParent();
    A.play("woodhit6", { gain: 0.35, rate: 0.35 }); A.play("noise_02", { gain: 0.35, rate: 0.35, low: 300 });
    A.scene({ rain: 0.2, music: "walk" });
    if (gen !== G.gen) return;
    w.pos.copy(at); w.yaw = rig.yaw; w.pitch = 0; w.keys.clear(); w.on = true;
    looked = true;
    ctx.meta.seen.eye = true; ctx.commit();
    after();
  }
  /** What you find once it has seen you. */
  function after() {
    ctx.lay(r, "toykey", 1.36, 0.62, -1.36, { ry: 1.2, reach: 1.9 });
    const px = pillow.position.x, pz = pillow.position.z;
    if (left.includes("wren") && !ctx.has("wren")) {
      let n = 0.5;
      const ring = r.tick((dt) => { if (ctx.has("wren")) return; if ((n -= dt) < 0) { n = 3.4; for (const k of [0, 0.22, 0.44, 1.1, 1.32, 1.54]) A.play("tick2", { gain: 0.16, rate: 2.3, delay: k, pos: [px, 0.6, pz], low: 1800 }); } }); void ring;
      const shine = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.42).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x7fa6c8, map: dot(), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); shine.position.set(px, 0.63, pz + 0.12); r.add(shine);
      const lift = r.thing({ at: V(px, 0.7, pz), label: "Lift the pillow", reach: 2.1, fn: async () => {
        r.drop(lift); A.play("paper1", { gain: 0.25, rate: 0.5 });
        const y = pillow.position.y; await tween(0.8, (k) => { pillow.position.set(px - 0.2 * k, y + 0.12 * Math.sin(k * PI) + 0.03 * k, pz - 0.14 * k); pillow.rotation.set(-0.5 * k, 0, 0.35 * k); });
        shine.removeFromParent();
        ctx.lay(r, "wren", px + 0.03, 0.6, pz + 0.06, { ry: 0.3, reach: 2.2 }); ctx.lay(r, "milktooth", px - 0.16, 0.6, pz + 0.16, { reach: 2.2 });
      } });
    } else ctx.lay(r, "milktooth", px + 0.1, 0.72, pz + 0.24, { reach: 2.2 });
  }
  if (looked) after();

  // low on the wall: one drawing, over and over
  const drawing = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.62), drawn("crayons", 1024, 552, (x) => {
    x.clearRect(0, 0, 1024, 552); x.strokeStyle = "rgba(120,20,14,.85)"; x.lineCap = "round";
    const line = (pts) => { for (let k = 0; k < 3; k++) { x.lineWidth = 4 + Math.random() * 4; x.beginPath(); pts.forEach(([a, b], i) => { const q = [a + Math.random() * 5, b + Math.random() * 5]; i ? x.lineTo(...q) : x.moveTo(...q); }); x.stroke(); } };
    for (let i = 0; i < 6; i++) { const ox = 40 + i * 165, s = 0.7 + i * 0.09, oy = 500; line([[ox, oy], [ox, oy - 150 * s], [ox + 60 * s, oy - 220 * s], [ox + 120 * s, oy - 150 * s], [ox + 120 * s, oy], [ox, oy]]); line([[ox + 45 * s, oy - 60 * s], [ox + 75 * s, oy - 60 * s], [ox + 75 * s, oy - 95 * s], [ox + 45 * s, oy - 95 * s], [ox + 45 * s, oy - 60 * s]]); if (i > 1) { x.lineWidth = 6; x.beginPath(); x.ellipse(ox + 60 * s, oy - 77 * s, (i - 1) * 6, (i - 1) * 4, 0, 0, 7); x.stroke(); } }
  }, { transparent: true, depthWrite: false }));
  drawing.position.set(2.292, 0.62 + 0.62, 1.35); drawing.rotation.y = -PI / 2; r.add(drawing);
  // the time, once there is a clock that wants to know it
  if (ctx.meta.rooms.includes("study")) {
    const [hh, mm] = D.HALFPAST, clock = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), drawn("crayonclock", 512, 512, (x) => {
      x.clearRect(0, 0, 512, 512); x.lineCap = "round"; x.strokeStyle = "rgba(34,40,70,.85)";
      const wob = (n, f) => { for (let k = 0; k < 3; k++) { x.lineWidth = 5 + Math.random() * 3; x.beginPath(); for (let i = 0; i <= n; i++) { const [a, b] = f(i / n); x.lineTo(a + Math.random() * 6, b + Math.random() * 6); } x.stroke(); } };
      wob(40, (t) => [256 + Math.cos(t * 6.4) * 186, 256 + Math.sin(t * 6.4) * 180]);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI; wob(2, (t) => [256 + Math.sin(a) * (150 + 20 * t), 256 - Math.cos(a) * (146 + 20 * t)]); }
      x.strokeStyle = "rgba(140,24,16,.9)"; const a = ((hh + mm / 60) / 12) * 2 * PI, b = (mm / 60) * 2 * PI; for (let k = 0; k < 2; k++) wob(4, (t) => [256 + Math.sin(a) * 84 * t, 256 - Math.cos(a) * 84 * t]); wob(6, (t) => [256 + Math.sin(b) * 138 * t, 256 - Math.cos(b) * 134 * t]);
      // a little one in bed under it, with its eyes open
      x.strokeStyle = "rgba(34,40,70,.85)"; wob(3, (t) => [196 + 120 * t, 372]); wob(8, (t) => [214 + 16 * Math.cos(t * 6.4), 352 + 14 * Math.sin(t * 6.4)]);
    }, { transparent: true, depthWrite: false }));
    clock.position.set(-2.292, 1.27, 0.3); clock.rotation.y = PI / 2; r.add(clock);
    r.thing({ at: V(-2.28, 1.27, 0.3), label: D.CLUE.drawing, reach: 1.7, fn: () => ctx.say(D.CLUE.drawingText, { hold: 3.6 }) });
  }
  // the window has a winder that is missing its handle
  if (ctx.meta.rooms.includes("study") && !ctx.has("smallKey")) {
    const winder = put(r.group, turn([[0, 0], [0.02, 0], [0.021, 0.006], [0.013, 0.01], [0.009, 0.026], [0, 0.027]], { round: true, seg: 40 }), metal("brass"), 0.79, 1.32, -2.57, PI / 2);
    void winder;
    const wind = r.thing({ at: V(0.5, 1.4, -2.5), label: D.CLUE.window, reach: 1.9, fn: async () => {
      if (!ctx.has("crank")) return ctx.say(D.CLUE.windowShut, { hold: 3.4 });
      r.drop(wind);
      const crank = Goods.find("crank"), hub = new THREE.Group(); crank.rotation.x = PI / 2; hub.add(crank); hub.position.set(0.79, 1.32, -2.545); r.add(hub);
      A.scene({ rain: 0.55, music: null });
      for (let i = 0; i < 6; i++) A.play("squeak" + (1 + (i % 2)), { gain: 0.2, rate: 0.7, delay: i * 0.42, pos: [0.5, 1.3, -2.5] });
      await tween(2.8, (k) => { win.userData.wind(k); hub.rotation.z = -k * 13; });
      ctx.lay(r, "smallKey", 0.08, 0.905, -2.5, { ry: 0.6, reach: 2.1, then: async () => { A.play("breath", { gain: 0.2, rate: 0.5, dur: 2 }); await tween(0.5, (k) => win.userData.wind(1 - k)); A.play("woodhit3", { gain: 0.5, rate: 0.7, pos: [0.2, 1.1, -2.5] }); A.scene({ rain: 0.2, music: "walk" }); } });
      await ctx.say(D.CLUE.windowOpen, { hold: 3.4 });
    } });
  }
  ctx.lay(r, "wax2", 2.05, 0, 1.3, { ry: 2, reach: 2 });
  ctx.lay(r, "shield", bb.max.x + 0.24, 0, -0.75, { h: 0.42, ry: 0.5, reach: 2.2 });
  drifted(ctx, r, -0.55, 0.555, -2.12, { ry: 0.5, reach: 2 });

  r.door([1.55, 2.6 - 0.17], [0, -1], { trim });
  r.solid(-2.3, 2.3, 2.46, 2.7, true);
  way(ctx, r, V(1.55, 1.15, 2.42));
  r.lights(2, { power: 3, dist: 6 });
  motes(r, [-2, 2, 0.3, 2.4, -2.3, 2.3], 110, 0xbfd0ff);
  r.air = { glow: 6, hemi: 0.95, hemiColor: 0x40424a, density: 0.07, fog: 0x030304 };
  r.start = () => ({ x: 1.45, z: 1.75, yaw: 0.35 });
  r.sound = { rain: 0.2 };
  r.devLook = look;
  return r;
}
/** The doll's house, painted like this one: old plaster, a dark roof. */
function dolls() {
  const g = Goods.good("rigg", { h: 1.12 }), walls = surface("worn_plaster_wall", 0x8d7a66);
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry.toNonIndexed(), p = geo.attributes.position, out = new Float32Array(p.count * 3), col = new Float32Array(p.count * 3), v = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); v.toArray(out, i * 3); }
    const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.BufferAttribute(out, 3)); q.computeVertexNormals();
    const n = q.attributes.normal;
    for (let i = 0; i < p.count; i++) { const y = out[i * 3 + 1], in_ = Math.max(0, 0.2 - out[i * 3 + 2]) * 2.2, roof = y > 0.99 ? 0.35 : 1, edge = 0.75 + 0.25 * Math.max(0, n.getZ(i)), k = roof * edge * Math.max(0.12, 1 - in_) * (0.72 + 0.28 * Math.min(1, y * 2.4)); col[i * 3] = k; col[i * 3 + 1] = k * (y > 0.99 ? 0.8 : 1); col[i * 3 + 2] = k * (y > 0.99 ? 0.75 : 0.96); }
    q.setAttribute("color", new THREE.BufferAttribute(col, 3));
    o.geometry = wrap(q, 1.6);
    o.material = walls.clone(); o.material.vertexColors = true;
    o.matrixAutoUpdate = false; o.parent.updateMatrixWorld(true); o.matrix.copy(o.parent.matrixWorld).invert();
  });
  return g;
}
let dotTex = null;
const dot = () => (dotTex ??= W.canvasTex(128, 128, (x) => { x.fillStyle = "#000"; x.fillRect(0, 0, 128, 128); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(255,255,255,${((1 - i / 10) ** 2).toFixed(3)})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));
/** An eye as large as the window it looks in at: a wet ball, lids that close over it. */
function giant() {
  const g = new THREE.Group(), R = 0.78;
  const iris = W.canvasTex(1024, 512, (x) => {
    x.fillStyle = "#a89a86"; x.fillRect(0, 0, 1024, 512);
    x.lineCap = "round"; for (let i = 0; i < 90; i++) { const a = Math.random() * 7; let px = 512 + Math.cos(a) * 300, py = 256 + Math.sin(a) * 300; x.strokeStyle = `rgba(120,22,16,${0.25 + Math.random() * 0.4})`; x.lineWidth = 0.6 + Math.random() * 2.2; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 7; k++) { px += (512 - px) * 0.09 + rnd(-16, 16); py += (256 - py) * 0.09 + rnd(-16, 16); x.lineTo(px, py); } x.stroke(); }
    const cx = 512, cy = 256, r1 = 92; const o = x.createRadialGradient(cx, cy, 30, cx, cy, r1); o.addColorStop(0, "#c08a3a"); o.addColorStop(0.45, "#6f5a2c"); o.addColorStop(0.85, "#2c2a1c"); o.addColorStop(1, "#0c0a08"); x.fillStyle = o; x.beginPath(); x.arc(cx, cy, r1, 0, 7); x.fill();
    for (let i = 0; i < 260; i++) { const a = Math.random() * 7, r0 = 38 + Math.random() * 14, r2 = r1 - Math.random() * 26; x.strokeStyle = i % 3 ? "rgba(20,14,6,.35)" : "rgba(230,190,110,.35)"; x.lineWidth = 1 + Math.random() * 1.6; x.beginPath(); x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); x.lineTo(cx + Math.cos(a + rnd(-0.05, 0.05)) * r2, cy + Math.sin(a + rnd(-0.05, 0.05)) * r2); x.stroke(); }
    x.fillStyle = "#020101"; x.beginPath(); x.arc(cx, cy, 40, 0, 7); x.fill();
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 90, 60), new THREE.MeshPhysicalMaterial({ map: iris, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.04, emissive: 0xffffff, emissiveMap: iris, emissiveIntensity: 0.05 }));
  ball.geometry.rotateY(-PI / 2); // the middle of the picture looks at +z
  const skin = drawn("lid", 512, 512, (x) => { x.fillStyle = "#4a332a"; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 700; i++) { x.strokeStyle = i % 2 ? "rgba(20,8,6,.3)" : "rgba(160,110,90,.14)"; const y = Math.random() * 512, a = Math.random() * 512; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); x.moveTo(a, y); x.bezierCurveTo(a + 40, y + 6, a + 80, y - 6, a + 120, y + 2); x.stroke(); } }, { roughness: 0.75 });
  const lids = [1, -1].map((s) => { const m = new THREE.Mesh(new THREE.SphereGeometry(R * 1.05, 80, 30, 0, PI * 2, 0, PI / 2), skin), p = new THREE.Group(); if (s < 0) m.rotation.z = PI; p.add(m); g.add(p); for (let i = 0; i < 26; i++) { const a = -0.95 + (i / 25) * 1.9, len = rnd(0.13, 0.22); put(p, sweep([[Math.sin(a) * R * 1.05, 0, Math.cos(a) * R * 1.05], [Math.sin(a) * (R + 0.11), s * -0.01, Math.cos(a) * (R + 0.11)], [Math.sin(a) * (R + len), s * 0.07, Math.cos(a) * (R + len)]], (t) => 0.0075 * (1 - t * 0.92), { seg: 12, sides: 8 }), plain(0x120a08)); } return p; });
  g.add(ball);
  const open = (k) => { lids[0].rotation.x = -0.18 - 0.62 * k; lids[1].rotation.x = 0.14 + 0.5 * k; };
  open(0.75);
  return { g, async stare(to) {
    const look = (x, y, dur) => { const a = ball.rotation.y, b = ball.rotation.x; A.play("wet1", { gain: 0.12, rate: 0.4, pos: [0, 1.6, -3] }); return tween(dur, (k) => { ball.rotation.y = a + (x - a) * k; ball.rotation.x = b + (y - b) * k; }); };
    ball.rotation.y = -0.5; ball.rotation.x = 0.1;
    await wait(0.8); await look(0.42, -0.05, 0.25); await wait(0.9);
    const d = to.clone().sub(g.position); await look(Math.atan2(d.x, d.z), -Math.atan2(d.y, d.z), 0.18);
    await wait(0.5);
    const p0 = ball.material.map; void p0;
    await tween(0.8, (k) => open(0.75 + 0.25 * k)); await wait(1.2);
    await tween(0.16, (k) => open(1 - 1.15 * k)); await wait(0.1); await tween(0.26, (k) => open(-0.15 + 1.1 * k)); await wait(1.1);
    await tween(0.9, (k) => { g.position.z -= 0.02 * k; g.position.y += 0.012 * k; }, (k) => k * k); await tween(0.5, (k) => { g.position.y += 0.05 * k; });
  } };
}

// ---------------------------------------------------------------- the cellar: water to the knee, and things floating on it
/** Black water: what stands above it upside down in it, broken by rings. */
function water(r, w, d, y) {
  const size = 768, rt = new THREE.WebGLRenderTarget(size, Math.round(size * 0.6), { type: THREE.HalfFloatType, samples: 2 }), cam = new THREE.PerspectiveCamera(), rings = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)), vp = new THREE.Matrix4();
  const m = new THREE.ShaderMaterial({ transparent: true, uniforms: { pic: { value: rt.texture }, vp: { value: vp }, t: { value: 0 }, rings: { value: rings }, eye: { value: V(0, 0, 0) }, lamp: { value: V(0, 0, 0) } },
    vertexShader: "varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: `varying vec3 w; uniform sampler2D pic; uniform mat4 vp; uniform float t; uniform vec4 rings[6]; uniform vec3 eye, lamp;
      vec2 slope(vec2 p){ vec2 s = vec2(0.);
        for (int i = 0; i < 5; i++) { float a = float(i) * 1.9 + .4, f = 2.1 + float(i) * 1.7; vec2 d = vec2(cos(a), sin(a)); s += d * cos(dot(p, d) * f + t * (.5 + .22 * float(i))) * .011; }
        for (int i = 0; i < 6; i++) { vec4 q = rings[i]; float age = t - q.z; if (age < 0. || age > 5.) continue; vec2 d = p - q.xy; float l = length(d) + 1e-4, x = l - age * .75; s += d / l * sin(x * 22.) * exp(-x * x * 14.) * exp(-age * .9) * .16 * q.w; }
        return s; }
      void main(){ vec2 s = slope(w.xz); vec3 v = normalize(eye - w), n = normalize(vec3(-s.x, 1., -s.y));
        vec4 c = vp * vec4(w, 1.); vec2 uv = c.xy / c.w * .5 + .5 + s * vec2(.55, .9);
        vec3 r = texture2D(pic, uv).rgb; float f = .16 + .84 * pow(1. - max(dot(n, v), 0.), 2.4);
        vec3 h = normalize(normalize(lamp - w) + v); float spec = pow(max(dot(n, h), 0.), 220.) / (1. + dot(lamp - w, lamp - w) * .4);
        float dl = length(eye.xz - w.xz), fog = exp(-pow(length(eye - w) * .07, 2.));
        vec3 deep = vec3(.0035, .0042, .0028);
        gl_FragColor = vec4((deep + r * f * 1.15) * fog + vec3(1., .7, .4) * spec * 1.4, mix(.42, .97, clamp(f * 1.4 + dl * .16, 0., 1.))); }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), m);
  mesh.position.y = y; mesh.renderOrder = 2;
  r.add(mesh);
  const p = V(0, 0, 0), look = V(0, 0, 0), up = V(0, 0, 0), bias = new THREE.Matrix4();
  void bias;
  let busy = false;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    if (busy || camera === cam) return;
    busy = true;
    camera.getWorldPosition(p); m.uniforms.eye.value.copy(p); m.uniforms.lamp.value.copy(W.lights.stage.position); m.uniforms.t.value = G.time;
    look.set(0, 0, -1).applyQuaternion(camera.quaternion).add(p); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    cam.position.set(p.x, 2 * y - p.y, p.z); cam.up.set(up.x, -up.y, up.z).negate(); cam.lookAt(look.x, 2 * y - look.y, look.z);
    cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse); cam.updateMatrixWorld();
    vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const was = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false; renderer.clippingPlanes = [clip];
    renderer.setRenderTarget(rt); renderer.clear(); mesh.visible = false; renderer.render(scene, cam); mesh.visible = true;
    renderer.clippingPlanes = []; renderer.shadowMap.autoUpdate = auto; renderer.setRenderTarget(was);
    busy = false;
  };
  const clip = new THREE.Plane(V(0, 1, 0), -y + 0.01);
  r.offs.push(() => { rt.dispose(); m.dispose(); });
  let i = 0;
  return { mesh, ring: (x, z, k = 1) => { rings[i++ % 6].set(x, z, G.time, k); } };
}
function cellar(ctx) {
  const H = 2.55, r = room({ H }), Y = 0.46, stone = surface("worn_plaster_wall", 0x565b52), old = surface("dark_wooden_planks", 0x6a5c4c);
  r.id = "cellar";
  const X0 = -4.2, X1 = 3.4, Z0 = -3.1, Z1 = 3.1;
  r.shell({ x0: X0, x1: X1, z0: Z0, z1: Z1, paper: stone, trim: old, rail: false, panels: false, top: null, floor: surface("worn_plaster_wall", 0x30302a), ceil: surface("dark_wooden_planks", 0x4a3e34), tile: 1.9 });
  // the damp has drawn a line round all of it
  for (const [f, d, n, l] of [[[X0, Z0], [1, 0], [0, 1], X1 - X0], [[X0, Z1], [1, 0], [0, -1], X1 - X0], [[X0, Z0], [0, 1], [1, 0], Z1 - Z0], [[X1, Z0], [0, 1], [-1, 0], Z1 - Z0]]) r.strip(f, d, n, [[0, 0.004], [Y + 0.16, 0.004]], drawn("tide", 64, 256, (x) => { const g = x.createLinearGradient(0, 256, 0, 0); g.addColorStop(0, "rgba(8,14,10,.96)"); g.addColorStop(0.75, "rgba(12,18,12,.7)"); g.addColorStop(1, "rgba(12,18,12,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 256); }, { transparent: true, depthWrite: false }), [[0, l]], { tile: Y + 0.16 });
  // beams, posts
  for (let x = X0 + 0.6; x < X1; x += 1.45) { const b = put(r.group, rbox(0.17, 0.2, Z1 - Z0, 0.012, 3), old, x, H - 0.1, 0); b.castShadow = false; }
  for (const [x, z] of [[-1.6, -0.9], [-1.6, 1.4], [1.3, -0.9]]) { put(r.group, rbox(0.2, H, 0.2, 0.016, 4), old, x, H / 2, z); r.solid(x - 0.1, x + 0.1, z - 0.1, z + 0.1); put(r.group, rbox(0.5, 0.12, 0.12, 0.01, 3), old, x, H - 0.28, z); }
  // the stair down: you stand on its foot
  const steps = 7; for (let i = 0; i < steps; i++) put(r.group, rbox(0.3, 0.06, 1.15, 0.008, 3), old, X1 - 0.12 - i * 0.24, 1.5 - i * 0.21, 1.9);
  for (const z of [1.36, 2.44]) { const s = put(r.group, rbox(2.2, 0.2, 0.05, 0.006, 3), old, X1 - 0.85, 0.78, z); s.rotation.z = 0.72; }
  r.solid(X1 - 0.62, X1, 1.3, 2.5); r.solid(X1 - 1.7, X1, 1.28, 1.36); r.solid(X1 - 1.7, X1, 2.44, 2.52);
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({ color: 0x3a2412, map: dot() })); shaft.rotation.y = -PI / 2; shaft.position.set(X1 - 0.03, 2.05, 1.9); r.add(shaft);
  const wet = water(r, X1 - X0 + 0.4, Z1 - Z0 + 0.4, Y);
  // what floats
  const afloat = [];
  const float = (o, x, z, { dy = 0, tilt = 0, k = 1, ry = rnd(0, 6), drift = 0.1 } = {}) => { const g = new THREE.Group(); g.add(o); o.position.y += dy; g.rotation.set(0, ry, tilt); r.add(g); g.position.set(x, Y, z); const s = rnd(0, 9); afloat.push(() => { const t = G.time + s; g.position.set(x + Math.sin(t * 0.13) * drift, Y + Math.sin(t * 0.9) * 0.012 * k, z + Math.cos(t * 0.11) * drift); g.rotation.x = Math.sin(t * 0.7) * 0.05 * k; g.rotation.z = tilt + Math.cos(t * 0.8) * 0.05 * k; }); return g; };
  r.tick(() => { for (const f of afloat) f(); });
  float(Goods.good("barrel", { h: 0.85 }), -3.3, 1.9, { dy: -0.45, tilt: 1.35, k: 1.4 }); float(Goods.good("bucket", { h: 0.32 }), 0.5, -2.2, { dy: -0.12, tilt: 0.3 });
  r.put(Goods.good("barrel", { h: 0.98 }), -3.65, 0, -2.5, 0.4, true); r.put(Goods.good("barrel", { h: 0.98 }), -2.75, 0, -2.62, 1.7, true);
  for (const [x, z] of [[-0.6, 0.9], [-2.6, 0.4], [0.3, -1.1], [-3.4, -0.9], [-0.9, -2.3], [2.1, -0.4]]) { const d = put(new THREE.Group(), turn([[0, 0], [0.05, 0], [0.075, 0.008], [0.09, 0.022], [0.087, 0.024], [0.07, 0.013], [0, 0.009]], { round: true, seg: 50 }), wood(0x6a4a34)), h = rnd(0.04, 0.12), g = float(new THREE.Group().add(d), x, z, { drift: 0.25, dy: -0.004 }); r.candle(0, 0.008, 0, { h, rad: 0.016, size: 0.055, parent: g }); }
  // shelves, and somebody sitting under them
  const rack = r.put(model("wooden_bookshelf_worn", { h: 1.9 }), 0.2, 0, Z1 - 0.24, PI, true);
  rack.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.set(0x5a5248); } }); // it has stood in the water
  const diver = Goods.good("diver", { h: 1.28 }), sat = new THREE.Group(); sat.add(diver); r.put(sat, -3.72, 0.0, 0.3, PI / 2); r.post(-3.72, 0.3, 0.4);
  if (ctx.left("cellar").includes("knuckle")) {
    const k = Goods.find("knuckle");
    ctx.lay(r, "knuckle", -3.3, Y + 0.05, 0.52, { obj: k, scale: 1.5, reach: 1.7, then: async () => { // it was being held out to you
      await wait(0.7); A.play("creak", { gain: 0.35, rate: 0.6, pos: [-3.7, 1, 0.3] }); wet.ring(-3.4, 0.3, 1.6);
      await tween(2.4, (q) => { sat.rotation.z = -0.13 * q; sat.rotation.y = PI / 2 + 0.22 * q; });
      A.play("water", { gain: 0.4, dur: 2.5, pos: [-3.7, 0.4, 0.3] }); await ctx.say(D.NIGHT.diver, { hold: 3 });
    } });
  }
  // the boat, and who rowed it
  if (ctx.left("cellar").includes("doctor")) {
    const boat = M.prop("boat", { h: 0.5, finish: "paint" }), g = float(boat, -2.35, -1.25, { dy: -0.1, k: 0.8, ry: 0.7, drift: 0.05 }), fig = Goods.find("doctor", 0.42);
    const t = ctx.lay(r, "doctor", -2.35, Y + 0.02, -1.25, { obj: fig, ry: 0.9, reach: 2 }); void g;
    r.tick(() => { if (!ctx.has("doctor")) { fig.position.y = Y + 0.02 + Math.sin(G.time * 0.9) * 0.01; } }); void t;
  }
  // the last one to have had the oar
  if (ctx.left("cellar").includes("headsman")) { ctx.lay(r, "headsman", 0.9, 0.1, 2.3, { h: 1.05, ry: 2.2, reach: 2.2, at: V(0.9, 0.95, 2.3) }); r.post(0.9, 2.3, 0.24); }
  // his jacket, face down on the water
  const j = Goods.find("tobias"); j.rotation.x = -PI / 2; const raft = new THREE.Group(); raft.add(j); j.position.set(0, 0.0, 0.4);
  const tj = ctx.lay(r, "tobias", 0.35, Y - 0.05, 1.35, { obj: raft, ry: 2.2, reach: 1.9, at: V(0.35, Y + 0.05, 1.35) });
  if (tj) r.tick(() => { if (raft.parent === r.group) { raft.position.y = Y - 0.055 + Math.sin(G.time * 0.8) * 0.01; raft.rotation.z = Math.sin(G.time * 0.6) * 0.02; } });
  const nail_ = (x, y, z) => { const n = Goods.longNail(); n.rotation.x = PI / 2; r.put(n, x, y, z); };
  nail_(1.3, 1.52, -0.79);
  const tw = ctx.lay(r, "watch", 1.3, 1.36, -0.775, { reach: 1.8, scale: 1.5 }); if (tw) { tw.obj.rotation.x = PI / 2; let n = 0; r.tick((dt) => { if (!ctx.has("watch") && (n -= dt) < 0) { n = 1; A.play("tick1", { gain: 0.35, rate: 0.7, pos: [1.3, 1.4, -0.8] }); } }); }
  r.put(Goods.good("stool", { h: 0.62 }), 2.75, 0, -2.3, 0.4, true);
  ctx.lay(r, "whetstone", 2.75, 0.615, -2.3, { ry: 0.6, reach: 1.9 });
  ctx.lay(r, "oilcan", 0.2, 1.02, Z1 - 0.28, { ry: 2.6, reach: 1.9 });
  drifted(ctx, r, -0.1, 0.62, Z1 - 0.28, { reach: 1.9 });
  // drops from the beams; wading
  let n = 1, step = 0;
  r.tick((dt, w) => { if ((n -= dt) < 0) { n = rnd(0.8, 2.6); const x = rnd(X0, X1), z = rnd(Z0, Z1); wet.ring(x, z, 0.5); A.play("wet" + (1 + Math.floor(Math.random() * 3)), { gain: 0.09, rate: rnd(1.6, 2.3), pos: [x, Y, z] }); }
    if (w.moving && w.on && (step -= dt) < 0) { step = 0.42; wet.ring(w.pos.x, w.pos.z, 0.9); } });
  r.step = () => A.play("water", { gain: 0.24, rate: rnd(1.1, 1.5), dur: 0.55 });
  r.pace = 1.25;
  r.eye = (x, z) => (x > X1 - 1.7 && z > 1.3 && z < 2.5 ? 1.55 + Math.max(0, (x - (X1 - 1.7)) * 0.85) : 1.5);
  way(ctx, r, V(X1 - 0.4, 1.7, 1.9)); r.things[r.things.length - 1].label = D.NIGHT.up;
  r.lights(3, { power: 3.4, dist: 7, up: 0.16 });
  r.air = { glow: 13, dist: 18, hemi: 1.7, hemiColor: 0x3c463e, density: 0.04, fog: 0x040504 };
  r.start = () => ({ x: X1 - 1.05, z: 1.9, yaw: PI / 2 });
  r.sound = { rain: 0.03, dull: true };
  r.enter = () => { A.play("water", { gain: 0.35, dur: 2 }); };
  return r;
}

// ---------------------------------------------------------------- the garden room: glass, dead trees, and statues that prefer not to be seen moving
function garden(ctx) {
  const r = room({ H: 4.2 }), X = 4, Z = 4.6, iron = plain(0x1c2420, { roughness: 0.55, metalness: 0.6 }), earth = surface("brown_mud_leaves_01", 0x8a8478);
  r.id = "garden";
  const floor = new THREE.PlaneGeometry(34, 34, 130, 130).rotateX(-PI / 2), fp = floor.attributes.position, fu = floor.attributes.uv; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getZ(i); fp.setY(i, 0.03 * Math.sin(x * 2.1 + 1) * Math.cos(z * 1.7) + 0.018 * Math.sin(x * 5 + z * 4)); fu.setXY(i, x * 0.42, z * 0.42); } floor.computeVertexNormals();
  put(r.group, floor, earth).castShadow = false;
  // ribs of iron: walls to 2.4, a roof that leans in
  const pane_ = new THREE.MeshPhysicalMaterial({ color: 0x9fb6bd, roughness: 0.25, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }), W0 = 2.5, TOP = 4.1;
  const bar = (a, b, rad = 0.02) => { const d = V(...b).sub(V(...a)), l = d.length(), m = put(r.group, new THREE.CylinderGeometry(rad, rad, l, 10), iron, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m; };
  for (let i = 0; i <= 8; i++) { const z = -Z + (i / 8) * 2 * Z; for (const s of [-1, 1]) { bar([s * X, 0, z], [s * X, W0, z], 0.026); bar([s * X, W0, z], [0, TOP, z], 0.026); } }
  for (const s of [-1, 1]) { for (const y of [0.5, 1.5, W0]) bar([s * X, y, -Z], [s * X, y, Z], y === W0 ? 0.03 : 0.013); for (const k of [0.33, 0.66]) bar([s * X * (1 - k), W0 + (TOP - W0) * k, -Z], [s * X * (1 - k), W0 + (TOP - W0) * k, Z], 0.013);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(2 * Z, W0), pane_); g.rotation.y = PI / 2; g.position.set(s * X, W0 / 2, 0); r.add(g); const rf = new THREE.Mesh(new THREE.PlaneGeometry(2 * Z, Math.hypot(X, TOP - W0)), pane_); rf.rotation.order = "YXZ"; rf.rotation.set(s > 0 ? -PI / 2 + Math.atan2(TOP - W0, X) : -PI / 2 + Math.atan2(TOP - W0, X), s * PI / 2, 0); rf.position.set(s * X / 2, (W0 + TOP) / 2, 0); r.add(rf); }
  bar([0, TOP, -Z], [0, TOP, Z], 0.04);
  for (const s of [-1, 1]) { for (let i = -3; i <= 3; i++) { const x = (i / 4) * X; bar([x, 0, s * Z], [x, TOP - (TOP - W0) * Math.abs(x) / X, s * Z], 0.018); } for (const y of [0.5, 1.5, W0]) bar([-X, y, s * Z], [X, y, s * Z], 0.018); }
  r.solid(-X - 0.3, -X + 0.1, -Z, Z, true); r.solid(X - 0.1, X + 0.3, -Z, Z, true); r.solid(-X, X, -Z - 0.3, -Z + 0.1, true); r.solid(-X, X, Z - 0.1, Z + 0.3, true);
  // the night outside
  const sky = new THREE.Mesh(new THREE.SphereGeometry(17, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 d; uniform float t; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      float fb(vec2 p){ return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*9.)*.08; }
      void main(){ vec3 v = normalize(d); vec3 m = normalize(vec3(-.42, .62, -.66)); float a = acos(clamp(dot(v, m), -1., 1.)); vec2 q = v.xz / max(.12, v.y + .25);
        float c = fb(q * 1.6 + t * .012), up = smoothstep(-.02, .5, v.y); vec3 k = mix(vec3(.012,.018,.026), vec3(.02,.034,.058), up);
        k += vec3(.32,.40,.52) * exp(-a * 5.) * (.35 + c); float disc = smoothstep(.058, .054, a); float mark = .75 + .35 * n(v.xy * 34.) ; k += disc * vec3(.95,.93,.82) * mark * smoothstep(.75, .35, c * .9);
        k *= .55 + .9 * c; float tr = fb(vec2(atan(v.z, v.x) * 7., 1.)) * .32 + .025 * n(vec2(atan(v.z, v.x) * 60., 3.)); k = mix(k, vec3(.004,.006,.007), smoothstep(.012, -.012, v.y - tr * .8 + .03)); gl_FragColor = vec4(k, 1.); }` }));
  sky.position.y = 1; r.add(sky); r.tick(() => { sky.material.uniforms.t.value = G.time; });
  const moon = new THREE.DirectionalLight(0xa8bede, 3.4); moon.position.set(-4.2, 6.2, -6.6); moon.target.position.set(0, 0, 0); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 18 }); moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.02; r.group.add(moon, moon.target);
  r.offs.push(() => moon.shadow.map?.dispose());
  // trees, ferns, pots
  const TX = -1.5, TZ = -1.9, tree = r.put(Goods.good("quiver", { h: 3.7 }), TX, -0.05, TZ, 0.6); void tree; r.post(TX, TZ, 0.24);
  const bark = surface("dark_wooden_planks", 0x6d6458);
  const limb = (a, b, c, r0) => put(r.group, sweep([a, b, c].map((p) => V(...p)), (t, q) => r0 * (1 - 0.8 * t) * (1 + 0.12 * Math.sin(q * 3 + t * 9)), { seg: 40, sides: 14 }), bark);
  limb([TX, 2.0, TZ], [TX + 0.7, 2.9, TZ + 0.35], [TX + 1.5, 3.05, TZ + 0.6], 0.07); limb([TX, 2.4, TZ], [TX - 0.6, 3.1, TZ + 0.3], [TX - 1.1, 3.3, TZ + 0.9], 0.055); limb([TX + 0.7, 2.86, TZ + 0.34], [TX + 0.95, 3.2, TZ], [TX + 1.2, 3.35, TZ - 0.4], 0.032); limb([TX, 2.7, TZ], [TX + 0.1, 3.3, TZ - 0.5], [TX + 0.4, 3.55, TZ - 1.1], 0.045); limb([TX - 0.6, 3.05, TZ + 0.3], [TX - 0.75, 3.3, TZ - 0.1], [TX - 1.1, 3.5, TZ - 0.4], 0.028);
  r.put(Goods.good("trunk", { max: 2.6 }), 2.4, -0.04, -3.1, 0.35); r.solid(1.2, 3.6, -3.5, -2.7);
  for (const [x, z, s] of [[-3.3, -3.6, 1], [-3.2, 0.6, 1.1], [3.3, -1.2, 1], [3.2, 2.6, 1.2], [-3.4, 3.4, 0.9], [0.6, -4.0, 1.1], [-1.9, -2.6, 0.7]]) { const f = Goods.good("fern", { w: 1.05 * s }); r.put(f, x, 0, z, rnd(0, 6)); }
  for (const [x, z] of [[3.35, 0.6], [-3.45, 2.0]]) { r.put(Goods.good("plant", { h: 1.15, mat: (m) => m.color.set(0x8d7a62) }), x, 0, z, rnd(0, 6)); r.post(x, z, 0.3); }
  r.put(Goods.good("gate", { h: 2.3 }), 0.9, 0, -Z + 0.1, 0.02);
  r.put(Goods.good("wheelchair", { h: 1.0 }), -2.6, 0, 3.1, 2.4, true);
  // leaves that lie about, and a few that fall
  const leafGeo = new THREE.PlaneGeometry(0.06, 0.045, 4, 2), lp = leafGeo.attributes.position; for (let i = 0; i < lp.count; i++) lp.setZ(i, 0.012 * Math.cos(lp.getX(i) * 60)); leafGeo.computeVertexNormals();
  const leaves = new THREE.InstancedMesh(leafGeo, plain(0x5a3a20, { side: THREE.DoubleSide, roughness: 0.9 }), 420), mm = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), one = V(1, 1, 1); for (let i = 0; i < 420; i++) { mm.compose(V(rnd(-X, X), 0.02 + Math.random() * 0.03, rnd(-Z, Z)), q.setFromEuler(e.set(-PI / 2 + rnd(-0.5, 0.5), rnd(-0.4, 0.4), rnd(0, 6))), one.setScalar(rnd(0.6, 1.4))); leaves.setMatrixAt(i, mm); leaves.setColorAt(i, new THREE.Color().setHSL(rnd(0.04, 0.09), 0.4, rnd(0.25, 0.6))); } leaves.receiveShadow = true; r.add(leaves);
  const falling = Array.from({ length: 9 }, () => { const m = new THREE.Mesh(leafGeo, plain(0x6b4526, { side: THREE.DoubleSide })); r.add(m); return { m, t: rnd(0, 9), x: rnd(-3, 1), z: rnd(-3.5, 0) }; });
  r.tick((dt) => { for (const f of falling) { f.t += dt; const k = (f.t % 9) / 6; if (k > 1) { f.m.visible = false; continue; } f.m.visible = true; f.m.position.set(f.x + Math.sin(f.t * 2) * 0.3, 3.4 * (1 - k), f.z + Math.cos(f.t * 1.4) * 0.2); f.m.rotation.set(f.t * 2, f.t, Math.sin(f.t * 3)); } });

  // ---- the statues. They only move while you can't see it.
  const men = [];
  const statue = (name, h, x, z) => { const g = new THREE.Group(), f = M.figure(name, { h, base: null, finish: "stone", tint: 0x9a9a90 }), pl = 0.2; put(g, rbox(0.52, pl, 0.52, 0.02, 4), surface("worn_plaster_wall", 0x7a7a70), 0, pl / 2, 0); f.position.y = pl; g.add(f); r.put(g, x, 0, z, Math.atan2(-x, 3.4 - z)); const c = r.post(x, z, 0.34); const s = { g, f, c, h: h + pl, x, z, moved: 0 }; men.push(s); return s; };
  statue("angel", 1.6, 0.9, -2.3); statue("lady", 1.5, 2.4, 0.4); statue("saint", 1.55, -2.7, -0.6); statue("reaper" in {} ? "" : "effigy", 1.4, -0.4, -3.5); statue("daughter", 1.25, 1.7, 2.2); statue("thinker", 1.05, -2.6, 1.7);
  let gather = null;
  r.tick((dt, w) => { for (const s of men) {
    const at = V(s.g.position.x, s.h * 0.55, s.g.position.z), d = Math.hypot(w.pos.x - at.x, w.pos.z - at.z);
    if (seen(at, s.h * 0.62) || (s.wait = (s.wait || 0) - dt) > 0) continue;
    s.wait = rnd(0.5, 1.4);
    if (gather) { const [gx, gz] = gather[men.indexOf(s)]; if (Math.hypot(gx - at.x, gz - at.z) < 0.02) continue; s.g.position.set(gx, 0, gz); s.c.x = gx; s.c.z = gz; s.g.rotation.y = Math.atan2(TX + 0.9 - gx, TZ + 0.7 - gz); s.f.rotation.x = -0.1; A.play("woodhit8", { gain: 0.16, rate: 0.35, pos: [gx, 0, gz] }); continue; }
    s.g.rotation.y = Math.atan2(w.pos.x - at.x, w.pos.z - at.z);
    if (d > 1.7 && s.moved < 5) { // a step nearer
      const k = Math.min(0.45, d - 1.5), nx = at.x + ((w.pos.x - at.x) / d) * k, nz = at.z + ((w.pos.z - at.z) / d) * k;
      if (r.colliders.some((c) => c !== s.c && (c.r !== undefined ? Math.hypot(nx - c.x, nz - c.z) < c.r + 0.36 : nx > c.x0 - 0.36 && nx < c.x1 + 0.36 && nz > c.z0 - 0.36 && nz < c.z1 + 0.36))) continue;
      s.g.position.set(nx, 0, nz); s.c.x = nx; s.c.z = nz; s.moved++; A.play("woodhit8", { gain: 0.13, rate: 0.38, pos: [nx, 0, nz] });
    }
  } });
  if (ctx.left("garden").includes("mourner")) { const pl = rbox(0.42, 0.22, 0.42, 0.02, 4); put(r.group, pl, surface("worn_plaster_wall", 0x7a7a70), 3.0, 0.11, -0.3); const c = r.post(3.0, -0.3, 0.3); void c; ctx.lay(r, "mourner", 3.0, 0.22, -0.3, { h: 0.95, ry: -1.0, reach: 2.1 }); }

  if (ctx.left("garden").includes("chieftain")) { ctx.lay(r, "chieftain", 1.7, 0.02, 1.3, { h: 0.98, ry: -0.6, reach: 2.2 }); r.post(1.7, 1.3, 0.28); }

  // ---- in the tree
  if (ctx.left("garden").includes("ines")) {
    const um = Goods.good("umbrella", { max: 0.95 }), hang = new THREE.Group(); hang.add(um); um.position.y = -0.4; hang.rotation.set(0.5, 0.6, 0.3); hang.position.set(TX + 1.15, 2.78, TZ + 0.55); r.add(hang); r.tick(() => { hang.rotation.z = 0.3 + 0.06 * Math.sin(G.time * 0.9); });
    const ladder = r.put(Goods.good("ladder", { h: 2.5 }), TX + 0.95, 0, TZ + 1.1, PI); ladder.rotation.x = -0.02; const lc = r.post(TX + 0.95, TZ + 1.1, 0.34); void lc;
    const climb = r.thing({ at: V(TX + 0.95, 1.3, TZ + 1.1), label: D.NIGHT.climb, reach: 1.9, fn: async () => {
      r.drop(climb);
      const gen = G.gen, w = ctx.walk, rig = W.rig, from = w.pos.clone(), y0 = w.yaw, p0 = w.pitch, foot = V(TX + 0.95, 1.55, TZ + 1.75), top = V(TX + 0.98, 2.75, TZ + 1.35);
      w.on = false; w.near = null;
      const yawTo = Math.round(y0 / (2 * PI)) * 2 * PI;
      await tween(0.8, (k) => { rig.pos.lerpVectors(from, foot, k); rig.yaw = y0 + (yawTo - y0) * k; rig.pitch = p0 + (0.3 - p0) * k; });
      for (let i = 0; i < 4; i++) { const a = foot.clone().lerp(top, i / 4), b = foot.clone().lerp(top, (i + 1) / 4); A.play("wooden_0" + (1 + (i % 3)), { gain: 0.25, rate: 0.8 }); await tween(0.5, (k) => { rig.pos.lerpVectors(a, b, k); rig.pitch = 0.3 - 0.2 * ((i + k) / 4); }); }
      if (gen !== G.gen) return;
      await wait(0.4);
      // while you reach for it, they come
      const ring = [[1.9, 0.9], [0.4, 1.9], [2.4, 2.0], [-0.6, 1.0], [1.3, 2.7], [0.0, 2.9]]; gather = ring.map(([a, b]) => [TX + a, TZ + b]);
      hang.removeFromParent();
      ctx.walk.pos.copy(top); ctx.walk.yaw = yawTo; ctx.walk.pitch = 0.1;
      const o = Goods.find("ines"); o.position.copy(hang.position); r.add(o);
      await ctx.take("ines", o);
      w.on = false;
      await wait(0.3);
      A.play("breath", { gain: 0.2, rate: 0.6, dur: 1.2 });
      // look down
      await tween(1.8, (k) => { rig.pos.copy(top); rig.yaw = yawTo + PI * k; rig.pitch = 0.1 - 0.85 * k; });
      await wait(0.9);
      await ctx.say(D.NIGHT.below, { hold: 3 });
      await tween(1.6, (k) => { rig.pos.set(top.x + 0.65 * k, top.y + (1.55 - top.y) * k, top.z + 0.12 * k); rig.pitch = -0.75 + 0.65 * k; });
      w.pos.copy(rig.pos); w.yaw = rig.yaw; w.pitch = rig.pitch; w.keys.clear(); w.on = true;
      A.play("doorclose", { gain: 0.3, pos: [0, 1, Z] });
    } });
  }
  // ---- smaller things
  const cage = r.put(Goods.good("birdcage", { h: 0.72 }), 3.3, 0.72, 1.6, 0.4); void cage;
  r.put(Goods.good("stool", { h: 0.72 }), 3.3, 0, 1.6, 0.2); r.post(3.3, 1.6, 0.28);
  ctx.lay(r, "page", 3.3, 0.83, 1.6, { ry: 0.3, reach: 1.9 });
  r.put(Goods.good("pot", { h: 0.42 }), -3.35, 0, -1.9, 0); r.post(-3.35, -1.9, 0.26); ctx.lay(r, "lens", -3.33, 0.42, -1.88, { ry: 0.7, reach: 1.9 });
  ctx.lay(r, "wax3", 2.15, 0.6, -2.95, { reach: 2 });
  const tb = ctx.lay(r, "beak", TX - 0.02, 1.35, TZ + 0.27, { ry: PI, reach: 1.9 });
  if (tb) { let n = 4; r.tick((dt) => { if (ctx.has("beak")) return; if ((n -= dt) < 0) { n = rnd(5, 9); for (let i = 0; i < 6; i++) A.play("knock2", { gain: 0.2, rate: 1.7, delay: i * 0.075, pos: [TX, 1.5, TZ] }); tween(0.5, (k) => { tb.obj.rotation.x = 0.09 * Math.abs(Math.sin(k * PI * 6)); }); } }); }
  drifted(ctx, r, 0.6, 0.03, 3.4, { reach: 2 });

  r.door([0, Z - 0.05], [0, -1], { trim: wood(0x3d4038) }); way(ctx, r, V(0, 1.15, Z - 0.05));
  r.air = { glow: 9, dist: 14, hemi: 2.1, hemiColor: 0x34404e, density: 0.035, fog: 0x080c12 };
  r.start = () => ({ x: 0, z: Z - 0.9, yaw: 0 });
  r.sound = { rain: 0.02 };
  let gust = 2; r.tick((dt) => { if ((gust -= dt) < 0) { gust = rnd(7, 13); A.play("wind", { gain: 0.16, dur: 6 }); } });
  r.step = () => { A.play("paper" + (1 + Math.floor(Math.random() * 4)), { gain: 0.1, rate: rnd(0.55, 0.8) }); };
  return r;
}

// ---------------------------------------------------------------- the workshop: where they are made
function workshop(ctx) {
  const H = 2.7, r = room({ H }), planks = surface("dark_wooden_planks", 0x9a7c60), trim = wood(0x5a4030), left = ctx.left("workshop");
  r.id = "workshop";
  r.shell({ x0: -3, x1: 3, z0: -2.5, z1: 2.5, paper: planks, trim, rail: false, panels: false, top: cornice(H).slice(0, 5), floor: surface("wood_floor_worn", 0xb59a7c), ceil: surface("dark_wooden_planks", 0x5e4a3a), tile: 1.6 });
  const bench = (x, z, ry) => { const b = Goods.good("workbench", { h: 0.88, mat: (m) => m.color.set(0x8f7050) }); r.put(b, x, 0, z, ry, true); return new THREE.Box3().setFromObject(b); };
  const b1 = bench(-1.45, 0.95, 0.35), top = 0.8;
  const surfaceY = (x, z) => { const ray = new THREE.Raycaster(V(x, 2, z), V(0, -1, 0)); const hits = ray.intersectObject(r.group, true).filter((h) => h.object.isMesh && h.point.y < 1.2); return hits.length ? hits[0].point.y : top; };
  r.group.updateMatrixWorld(true);
  // a long board along the wall that everything stands on, at one height
  const deskY = 0.8, desk = put(r.group, rbox(3.7, 0.045, 0.66, 0.006, 4), surface("wood_cabinet_worn_long", 0x9a7c5c), -0.2, deskY + 0.025, -2.08); void desk;
  r.solid(-2.1, 1.7, -2.5, -1.72); const Y = deskY + 0.048;
  for (const x of [-1.95, 1.55]) put(r.group, rbox(0.09, deskY, 0.5, 0.008, 3), trim, x, deskY / 2, -2.1);
  // four blocks of the same wood. In three of them there is somebody already
  ["guard", "wizard", "hunter"].forEach((role, i) => {
    const g = new THREE.Group(), face = carvedFace(["tobias", "ines", "wren"][i]), tall = [0.3, 0.27, 0.24][i];
    put(g, wrap(rbox(0.2, tall, 0.17, 0.006, 5), 5), pine(0xc49a68), 0, tall / 2, -0.055);
    if (face) { face.scale.setScalar(0.8); face.position.set(0, tall * 0.56, 0.018); face.rotation.x = [-0.45, -0.95, -0.9][i]; g.add(face); }
    r.put(g, -1.62 + i * 0.5, Y, -2.12, (i - 1) * -0.14 + 0.05);
  });
  if (left.includes("offcut")) { ctx.lay(r, "offcut", 0.0, Y, -2.08, { ry: 0.15, scale: 1.5, reach: 2 }); }
  { const tag = put(r.group, new THREE.PlaneGeometry(0.085, 0.042).rotateX(-PI / 2 + 0.1), drawn("tagyou", 200, 100, (c) => { c.fillStyle = "#cdbd98"; c.fillRect(0, 0, 200, 100); c.fillStyle = "#2a1c12"; c.font = "italic 44px 'IM Fell', Georgia, serif"; c.textAlign = "center"; c.fillText("you", 100, 64); }), 0.0, Y + 0.004, -1.9); void tag; }
  // his tools: some on the bench, the rest on the wall in their own shadows
  r.put(Goods.good("chisels", { max: 0.42 }), 0.55, Y, -2.12, PI / 2 + 0.05); r.put(Goods.good("plane", { max: 0.27 }), 0.95, Y, -1.95, 0.7);
  ctx.lay(r, "gouge", 0.3, Y, -1.88, { ry: 0.25, reach: 2 });
  r.put(Goods.good("vice", { max: 0.36 }), 1.35, Y, -1.92, 0);
  ctx.lay(r, "ring", 1.32, Y + 0.262, -1.9, { reach: 2, scale: 1.4 });
  const jar = (x) => { put(r.group, turn([[0, 0], [0.042, 0], [0.046, 0.004], [0.046, 0.1], [0.038, 0.112], [0.038, 0.125]], { round: true, seg: 60 }), glass(0xc8d8d0, 0.2), x, Y, -2.28).castShadow = false; };
  jar(-0.35); jar(0.24); ctx.lay(r, "milktooth2", -0.35, Y + 0.006, -2.28, { reach: 2 }); ctx.lay(r, "knuckle2", 0.24, Y + 0.006, -2.28, { reach: 2 });
  for (let i = 0; i < 4; i++) { const n = Goods.longNail(); n.rotation.x = PI / 2; r.put(n, 1.9 + i * 0.22, 1.55, -2.44); }
  { const by = surfaceY(-1.45, 0.95); void b1; void top; ctx.lay(r, "pliers", -1.4, by + 0.004, 0.98, { ry: 0.9, reach: 2 }); const [mx, mz] = [[-1.2, 1.1], [-1.25, 1], [-1.3, 0.88], [-1.55, 1.1], [-1.62, 1]].find(([x, z]) => surfaceY(x, z) > 0.6) || [-1.4, 1.12]; ctx.lay(r, "monk", mx, surfaceY(mx, mz) + 0.002, mz, { h: 0.36, ry: 0.6, reach: 2.1 }); r.candle(-1.75, by, 0.85, { h: 0.08, rad: 0.018, dish: true, size: 0.055 }); }
  r.put(model("handsaw_wood", { max: 0.55 }), 2.42, 1.3, -2.45).rotation.set(0, 0, PI / 2);
  // they hang where he hangs what isn't finished
  for (const [x, z, ry, h] of [[-2.5, 2.05, 2.2, 1.5], [-2.45, -0.5, 1.7, 1.42], [2.4, 0.35, -1.5, 1.5], [1.7, 1.75, 2.8, 1.46]]) {
    const m = Goods.good("mannequin", { h }), g = new THREE.Group(), crown = V(0, -9, 0), cv = V(0, 0, 0); m.updateMatrixWorld(true); m.traverse((o) => { if (o.isMesh) for (let i = 0, p = o.geometry.attributes.position; i < p.count; i++) { cv.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (cv.y > crown.y) crown.copy(cv); } });
    m.position.set(-crown.x, -crown.y, -crown.z); g.add(m); put(g, new THREE.CylinderGeometry(0.006, 0.006, 0.7, 10), plain(0x3a2c1e), 0, 0.345, 0); // from the top of its head r.put(g, x, 2.02, z, ry); r.post(x, z, 0.26); const s = rnd(0, 6); r.tick(() => { g.rotation.z = Math.sin(G.time * 0.6 + s) * 0.022; g.rotation.y = ry + Math.sin(G.time * 0.21 + s) * 0.12; });
  }
  // a shelf of the ones who came before, in pale wood, not painted yet
  const shelf = (x, y, z, w, ry) => { const g = new THREE.Group(); put(g, rbox(w, 0.03, 0.24, 0.005, 3), trim); for (const s of [-1, 1]) put(g, rbox(0.03, 0.16, 0.18, 0.005, 3), trim, s * (w / 2 - 0.1), -0.09, -0.02); r.put(g, x, y, z, ry); };
  shelf(-0.2, 1.68, -2.36, 3.6, 0); ["priest", "brute", "knight", "soldier", "gambler", "shield", "doctor", "mourner", "guard", "hunter"].forEach((n, i) => { const f = M.figure(n, { h: 0.27, base: "disc", finish: "pale" }); r.put(f, -1.85 + i * 0.37, 1.697, -2.35, rnd(-0.3, 0.3)); });
  shelf(-2.88, 1.5, 0.3, 2.4, PI / 2); for (let i = 0; i < 6; i++) { const h = M.looseHead(["knight", "priest", "brute", "gambler", "doctor", "soldier"][i], { h: 0.15, finish: "pale" }); r.put(h, -2.85, 1.517, -0.72 + i * 0.4, PI / 2 + rnd(-0.4, 0.4)); }
  // his stool, still warm; the lamp; what he took off
  r.put(Goods.good("stool", { h: 0.6 }), 0.1, 0, -1.25, 0.3); r.post(0.1, -1.25, 0.2);
  const curl = curlShape(), pale = new THREE.MeshStandardMaterial({ color: 0xd9b98a, roughness: 0.75, side: THREE.DoubleSide });
  const curls = new THREE.InstancedMesh(curl, pale, 340), mm = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = V(1, 1, 1); for (let i = 0; i < 340; i++) { const a = rnd(0, 7), d = Math.abs(rnd(-1, 1) * rnd(0, 1)) * 2.2; mm.compose(V(Math.max(-2.9, Math.min(2.9, 0.1 + Math.cos(a) * d * 1.3)), 0.012, Math.max(-2.4, Math.min(2.4, -1.2 + Math.sin(a) * d))), q.setFromEuler(e.set(rnd(0, 6), rnd(0, 6), rnd(0, 6))), sc.setScalar(rnd(1.2, 3.2))); curls.setMatrixAt(i, mm); } curls.castShadow = curls.receiveShadow = true; r.add(curls);
  for (let i = 0; i < 26; i++) { const c = new THREE.Mesh(curl, pale); c.scale.setScalar(rnd(1, 2.2)); c.castShadow = true; r.put(c, rnd(-1.6, 1.3), Y + 0.01, rnd(-2.0, -1.78), rnd(0, 6)); }
  r.candle(-1.0 + 0.0, Y, -1.86, { h: 0.1, rad: 0.018, dish: true, size: 0.055 }); r.candle(0.75, Y, -2.3, { h: 0.15, rad: 0.018, dish: true, size: 0.055 }); r.candle(2.4, 0, 2.1, { h: 0.12, rad: 0.018, dish: true });
  drifted(ctx, r, -1.25, Y, -1.88, { ry: 0.4, reach: 2 });
  // somebody was sanding until you came in
  let t = 0, quiet = false;
  r.tick((dt) => { if (quiet) return; if ((t -= dt) < 0) { t = 0.62; A.play("chalk", { gain: 0.2, rate: 0.5, dur: 0.4, pos: [0, 1, -1.8] }); } });
  r.enter = async () => { await wait(1.5); quiet = true; A.play("tick3", { gain: 0.3, rate: 0.6, pos: [0, 0.9, -1.9] }); };
  r.door([2.05, 2.5 - 0.17], [0, -1], { trim }); r.solid(1.4, 2.7, 2.36, 2.6, true); way(ctx, r, V(2.05, 1.15, 2.33));
  r.lights(3, { power: 4.2, dist: 7, up: 0.1 });
  motes(r, [-2.6, 2.6, 0.4, 2.4, -2.2, 2], 260, 0xffe0b0, 0.007);
  r.air = { glow: 5, hemi: 0.95, density: 0.055, fog: 0x060302 };
  r.start = () => ({ x: 1.95, z: 1.7, yaw: 0.45 });
  r.sound = { rain: 0.06, dull: true };
  return r;
}

/** A friend's face, cut out of the figure and turned to wood. The figures must have been loaded (ready). */
const carved = {};
export async function ready() {
  await People.load();
  for (const n of ["tobias", "ines", "wren"]) {
    if (carved[n]) continue;
    const p = await People.person(n), pos = [], v = V(0, 0, 0); p.look = V(0, 1.45, 6); p.lookK = 1; for (let i = 0; i < 4; i++) p.update(0, true); p.root.updateMatrixWorld(true);
    const at = p.bones.Neck.getWorldPosition(V(0, 0, 0)), head = p.bones.Head.getWorldPosition(V(0, 0, 0));
    p.root.traverse((o) => { if (!o.isMesh) return; o.updateMatrixWorld(true); const ix = o.geometry.index, n_ = ix ? ix.count : o.geometry.attributes.position.count, tri = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
      for (let i = 0; i < n_; i += 3) { let ok = true; for (let j = 0; j < 3; j++) { const k = ix ? ix.getX(i + j) : i + j; o.getVertexPosition(k, v); tri[j].copy(v).applyMatrix4(o.matrixWorld); if (tri[j].y < at.y + 0.02 || Math.hypot(tri[j].x - head.x, tri[j].z - head.z) > 0.2) ok = false; } if (ok) for (const t of tri) pos.push(t.x, t.y, t.z); } });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(V(0, 0, 0)); g.translate(-c.x, -c.y, -c.z); g.scale(0.92, 0.92, 0.92);
    const m = mergeVertices(g, 0.0004); m.computeVertexNormals(); carved[n] = wrap(m, 5); smooth(carved[n], m); carved[n].userData.keep = true;
    p.dispose?.();
  }
}
/** wrap() leaves the corners apart: gives them back the soft normals of the whole. */
function smooth(flat, whole) { const n = whole.attributes.normal, ix = whole.index, out = new Float32Array(ix.count * 3), v = V(0, 0, 0); for (let i = 0; i < ix.count; i++) v.fromBufferAttribute(n, ix.getX(i)).toArray(out, i * 3); flat.setAttribute("normal", new THREE.BufferAttribute(out, 3)); }
const carvedFace = (n) => { if (!carved[n]) return null; const m = new THREE.Mesh(carved[n], pine(0xc49a68)); m.castShadow = m.receiveShadow = true; return m; };

export const PLACES = { dining, nursery, cellar, garden, workshop };
void Relics; void metal; void spillTex;
