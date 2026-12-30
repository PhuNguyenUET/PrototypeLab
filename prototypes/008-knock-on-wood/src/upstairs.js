// Two more rooms of the changed house, both full of things that want something first: the study, with a desk of six
// drawers, and your own room.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import * as Goods from "./goods.js";
import { V, rbox, turn, put, metal, wood, plain, drawn, bend, gloss } from "./make.js";
import { room, rnd, motes } from "./rooms.js";
import { drifted, way, window_, topOf } from "./places.js";
import { painting, sheet, written, lines, readable, closeUp, wheel, signDraw, digitDraw, mirrorGlass } from "./clues.js";
import { drawIcon } from "./icons.js";

const { THREE, G, surface, model, wait, tween } = W;
const PI = Math.PI;
/** A sign cut into wood: dark in the cut, a light lower lip. */
const carvedSign = (name, s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), drawn("cut" + name, 128, 128, (x) => { x.clearRect(0, 0, 128, 128); x.fillStyle = "rgba(190,140,90,.5)"; drawIcon(x, name, 64, 66.5, 96); x.fillStyle = "rgba(18,8,4,.95)"; drawIcon(x, name, 64, 64, 96); }, { transparent: true, depthWrite: false })); return m; };
const carpet = (key, base, ring) => drawn("carpet" + key, 512, 512, (x) => {
  x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  for (const [a, w, c] of [[14, 14, ring], [40, 5, "#120a08"], [52, 3, ring], [96, 2, ring]]) { x.strokeStyle = c; x.lineWidth = w; x.strokeRect(a, a, 512 - 2 * a, 512 - 2 * a); }
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const cx = 128 + i * 32, cy = 128 + j * 32; x.strokeStyle = (i + j) % 2 ? ring : "#120a08"; x.lineWidth = 2.4; x.beginPath(); x.moveTo(cx, cy - 13); x.lineTo(cx + 10, cy); x.lineTo(cx, cy + 13); x.lineTo(cx - 10, cy); x.closePath(); x.stroke(); }
  for (let i = 0; i < 30000; i++) { x.strokeStyle = i % 2 ? "rgba(230,190,140,.07)" : "rgba(0,0,0,.17)"; const a = Math.random() * 512, b = Math.random() * 512; x.beginPath(); x.moveTo(a, b); x.lineTo(a, b + 4); x.stroke(); }
}, { roughness: 1 });

/** A bookcase with books in it: some shelves full, some half taken out. full: how much of a shelf. */
function library(r, x, z, ry, { h = 2.05, full = [0.95, 0.8, 0.9, 0.6, 0.85], tint = 0x6e4c36, few = false } = {}) {
  const g = new THREE.Group(), shelf = model("wooden_bookshelf_worn", { h }), size = shelf.userData.size;
  shelf.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.set(tint); } });
  g.add(shelf); g.updateMatrixWorld(true);
  // the boards, found from above, a little in front of the middle
  const ray = new THREE.Raycaster(V(0.02, size.y + 0.5, size.z * 0.12), V(0, -1, 0)), boards = [];
  for (const q of ray.intersectObject(shelf, true)) { const y = q.point.y; if (q.face && q.face.normal.clone().transformDirection(q.object.matrixWorld).y > 0.7 && !boards.some((b) => Math.abs(b - y) < 0.09) && y < size.y - 0.18) boards.push(y); }
  const set = model("book_encyclopedia_set_01"), kinds = new Map(), list = [], COVER = [0x7a5a40, 0x6b2f26, 0x3c4a3e, 0x35404e, 0x5a4a34, 0x8a7454];
  set.updateMatrixWorld(true);
  set.traverse((m) => { if (!m.isMesh) return; const id = (m.name.match(/book\d\d/) || m.parent.name.match(/book\d\d/) || ["b"])[0]; if (!kinds.has(id)) kinds.set(id, []); kinds.get(id).push(m); });
  const books = [...kinds.values()].slice(0, 7).map((ms) => { const b = new THREE.Box3(); for (const m of ms) b.expandByObject(m); return { ms, w: b.max.x - b.min.x, b, at: [] }; });
  const wide = size.x / 2 - 0.075;
  boards.slice(few ? 1 : 0).forEach((y, i) => {
    const end = -wide + 2 * wide * full[i % full.length] * rnd(0.85, 1), room_ = (boards[i - 1 + (few ? 1 : 0)] ?? size.y) - y - 0.05;
    let px = -wide, lean = 0;
    while (px < end) {
      const b = books[Math.floor(Math.random() * books.length)], k = Math.min(room_ / 0.237, rnd(0.82, 1.12)), w = b.w * k * 1.03;
      if (px + w > wide) break;
      if (Math.random() < 0.06) { px += rnd(0.05, 0.16); lean = -rnd(0.1, 0.24); continue; }
      const tall = 0.237 * k; if (lean) px += Math.sin(-lean) * tall;
      const m = new THREE.Matrix4().compose(V(px + w / 2, y + 0.001 + (lean ? (w / 2) * Math.sin(-lean) : 0), size.z * 0.06 + rnd(-0.012, 0.012)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -lean)), V(k, k, k));
      b.at.push([m, COVER[Math.floor(Math.random() * COVER.length)]]);
      px += w * (lean ? 1.05 : 1); lean = 0;
    }
  });
  const c = new THREE.Color();
  for (const b of books) for (const src of b.ms) {
    const mesh = new THREE.InstancedMesh(src.geometry, src.material, b.at.length), to = new THREE.Matrix4().makeTranslation(-(b.b.min.x + b.b.max.x) / 2, -b.b.min.y, -(b.b.min.z + b.b.max.z) / 2).multiply(src.matrixWorld), cover = /cover/.test(src.material.name);
    b.at.forEach(([m, col], i) => { mesh.setMatrixAt(i, m.clone().multiply(to)); mesh.setColorAt(i, cover ? c.set(col).multiplyScalar(1.6) : c.set(0xb8a888)); });
    mesh.castShadow = false; mesh.receiveShadow = true; mesh.frustumCulled = false; g.add(mesh);
  }
  void list;
  return r.put(g, x, 0, z, ry, true);
}

// ---------------------------------------------------------------- the study
function study(ctx) {
  const H = 2.9, r = room({ H }), trim = wood(0x3b271b), T = D.CLUE, { meta } = ctx;
  r.id = "study";
  r.shell({ x0: -2.3, x1: 2.3, z0: -2.4, z1: 2.4, low: surface("wood_cabinet_worn_long", 0x5b4030), paper: surface("decrepit_wallpaper", 0x5d6a58), trim, floor: surface("wood_floor_worn", 0x9a8270), ceil: surface("worn_plaster_wall", 0x6b6257), holes: { w: [{ at: 1.7, w: 1.0, y0: 1.0, h: 2.42, deep: 0.1 }] } });
  const win = r.put(window_(1.2, 0x2c3a2c), -2.292, 1.62, -0.7, PI / 2); void win;
  put(r.group, new THREE.PlaneGeometry(2.5, 2.1).rotateX(-PI / 2), carpet("study", "#2a1512", "#8a6a3c"), 0, 0.006, 0.2).castShadow = false;

  // ---- the desk with the six drawers
  const DX = 0.1, desk = model("vintage_wooden_drawer_01", { h: 0.96 }), s = 0.96 / 1.0908, dz = -2.4 + 0.44 * s + 0.03;
  r.put(desk, DX, 0, dz, 0); r.solid(DX - 0.8, DX + 0.8, -2.5, dz + 0.42);
  desk.updateMatrixWorld(true);
  const front = dz + 0.425, top = 0.962;
  const COL = [-0.553, 0, 0.552], ROW = [0.775, 0.346], node = (i) => desk.getObjectByName("vintage_wooden_drawer_01_drawer0" + (i + 1));
  const at = (i) => V(DX + COL[i % 3] * s, ROW[Math.floor(i / 3)] * s, front);
  const pull = async (i, quick) => {
    const o = node(i), z = o.position.z, to = 0.36;
    if (quick) { o.position.z = 0.03 + 0.012 * (i % 3); return; }
    A.play("wooden_02", { gain: 0.35, rate: 0.6, pos: at(i).toArray() }); A.play("creak", { gain: 0.16, rate: 1.2 });
    await tween(0.9, (k) => (o.position.z = z + (to - z) * k));
  };
  for (let i = 0; i < 6; i++) node(i).position.z = 0; // the scan has them all a little open
  const inside = (i, id) => { // what lies in an open drawer
    const p = at(i), y = (ROW[Math.floor(i / 3)] - 0.19) * s + 0.02;
    ctx.lay(r, id, p.x, y, front + 0.13, { ry: 0.5, reach: 2.2, then: () => { A.play("wooden_02", { gain: 0.25, rate: 0.7 }); return tween(0.7, (k) => (node(i).position.z = 0.36 - 0.32 * k)); }, at: V(p.x, y + 0.1, front + 0.13) });
  };
  const can = [() => true, () => ctx.has("smallKey"), () => R.reachable(meta, "penknife"), () => R.reachable(meta, "tack"), () => R.reachable(meta, "photo") && dialled, () => R.reachable(meta, "tile")];
  let dialled = false;
  D.DRAWERS.forEach((d, i) => {
    if (ctx.has(d.what)) return void pull(i, true);
    const t = r.thing({ at: at(i), label: T.drawers[i], reach: 1.75, fn: async () => {
      if (d.dials && R.reachable(meta, d.what) && !dialled) { if (!(await dial())) return; }
      if (!can[i]()) {
        A.play(i === 2 ? "breath" : "lock", { gain: i === 2 ? 0.3 : 0.3, rate: i === 2 ? 0.7 : 1 });
        if (i === 2) A.play("woodhit2", { gain: 0.2, rate: 0.6, delay: 0.3 });
        return ctx.say(d.notches ? T.notches(pins()) : d.shut, { hold: 3.6 });
      }
      r.drop(t);
      if (i === 1) { A.play("keys", { gain: 0.25, rate: 0.7, low: 2400 }); await wait(0.5); A.play("unlock", { gain: 0.35, rate: 1.3 }); await wait(0.3); }
      if (i === 5) await pinsIn();
      await pull(i);
      inside(i, d.what);
    } });
  });
  // the fourth: three marks; the fifth: three wheels; the sixth: five notches
  D.TRIO.forEach((id, k) => { const p = at(3), m = carvedSign(D.ROLES[id].post.icon, 0.075); m.position.set(p.x + (k - 1) * 0.105, p.y + 0.1, front + 0.004); node(3).attach(r.add(m)); });
  const dials = [0, 1, 2].map((k) => { const p = at(4), w = wheel("signs", D.DIALS.signs, signDraw, { tilt: 0.42 }); w.position.set(p.x + (k - 1) * 0.062, p.y + 0.1, front + 0.002); r.add(w); w.userData.set([1, 3, 4][k], 0); return w; });
  put(r.group, rbox(0.215, 0.085, 0.012, 0.004, 5), metal("dull"), at(4).x, at(4).y + 0.1, front + 0.0).castShadow = false;
  if (ctx.has("photo")) dials.forEach((w, k) => w.userData.set(D.DIALS.signs.indexOf(D.DIALS.answer[k]), 0));
  async function dial() {
    const p = at(4), won = await closeUp(ctx, V(p.x, p.y + 0.24, front + 0.5), V(p.x, p.y + 0.08, front), dials.map((w, k) => [T.wheels[k], async () => {
      await w.userData.turn();
      if (dials.every((q, j) => D.DIALS.signs[q.userData.i] === D.DIALS.answer[j])) { A.play("unlock", { gain: 0.4 }); await wait(0.6); return true; }
    }]), { fov: 34 });
    if (won) dialled = true;
    return won;
  }
  const FIVE = D.LOOT.tile.when.found, pins = () => FIVE.filter((id) => ctx.has(id)).length, studs = FIVE.map((id, k) => {
    const p = at(5), x = p.x + (k - 2) * 0.05, y = p.y + 0.12;
    put(r.group, new THREE.CylinderGeometry(0.0085, 0.0085, 0.004, 32).rotateX(PI / 2), plain(0x080403), x, y, front + 0.001);
    const pin = put(r.group, turn([[0, 0], [0.007, 0], [0.007, 0.012], [0.0105, 0.013], [0.0115, 0.017], [0.008, 0.022], [0, 0.0235]], { round: true, seg: 36 }), metal("gold"), x, y, front, PI / 2);
    pin.visible = ctx.has(id);
    return pin;
  });
  const settle = () => { studs.forEach((p, k) => (p.visible = ctx.has(FIVE[k]))); };
  let count = pins();
  r.tick(() => { const n = pins(); if (n !== count) { count = n; settle(); A.play("metal2", { gain: 0.25, rate: 0.7, low: 2000 }); } });
  async function pinsIn() { for (const p of studs) { A.play("tick4", { gain: 0.35 }); await tween(0.18, (k) => (p.position.z = front - 0.012 * k)); } A.play("lock", { gain: 0.3, rate: 0.6 }); await wait(0.4); }
  // on top of it
  r.candle(DX - 0.62, top, dz + 0.05, { h: 0.14, rad: 0.015, dish: true });
  r.candle(DX - 0.5, top, dz - 0.12, { h: 0.07, rad: 0.013, dish: true });
  W.rest(r.put(model("round_spectacles", { max: 0.14 }), DX + 0.08, top, dz + 0.2, 0.4), [0, -1, 0], { among: [desk] });
  r.put(model("standing_picture_frame_01", { h: 0.22 }), DX + 0.6, top, dz - 0.1, -0.4);
  const pages = D.JOURNAL;
  pages.forEach((p, i) => {
    const [x, y, z, ry] = [[DX + 0.3, top + 0.004, dz + 0.12, 0.2], [-1.38, 0.475, 1.25, 1.2], [1.86, 0.004, 0.62, 2.2]][i];
    readable(ctx, r, sheet("journal" + i, 0.15, 0.21, (x2, w, h) => written(lines(p, 25), 38, 0.13, 1.45)(x2, w, h)), x, y, z, { ry, label: T.paper, text: p, reach: 1.8 });
  });
  r.put(painting("isle", 1.05), DX, 1.86, -2.388, 0);

  // ---- the clock, which has stopped
  const clock = r.put(model("vintage_grandfather_clock_01", { h: 2.2 }), 2.04, 0, -0.55, -PI / 2, true), hour = clock.getObjectByName("vintage_grandfather_clock_01_HourHand"), minute = clock.getObjectByName("vintage_grandfather_clock_01_MinuteHand");
  const time = { h: 4, m: 10 }, [h0, m0] = D.HALFPAST;
  if (meta.seen.clock) [time.h, time.m] = [h0, m0];
  const show = () => { hour.rotation.z = -((time.h % 12) + time.m / 60) * (PI / 6) - 0.845; minute.rotation.z = -(time.m / 60) * PI * 2 - 2.39; };
  show();
  const crank = () => ctx.lay(r, "crank", 1.79, 0.92, -0.55, { reach: 2, obj: hung() });
  function hung() { const g = new THREE.Group(), o = Goods.find("crank"); o.rotation.z = -PI / 2; o.position.y = 0.05; g.add(o); return g; }
  if (meta.seen.clock) { crank(); let n = 0; r.tick((dt) => { if ((n -= dt) < 0) { n = 1; A.play(Math.floor(G.time) % 2 ? "tick2" : "tick1", { pos: [2, 1.6, -0.55], gain: 0.25 }); } }); }
  else {
    const t = r.thing({ at: V(1.85, 1.75, -0.55), label: T.clock, reach: 1.9, fn: async () => {
      const right = () => time.h % 12 === h0 && time.m === m0, step = (fn) => async () => { fn(); A.play("tick3", { gain: 0.35 }); show(); if (right()) { await wait(0.7); return true; } };
      const won = await closeUp(ctx, V(1.0, 1.72, -0.55), V(1.9, 1.86, -0.55), [[D.HOUSE.hour, step(() => (time.h = (time.h % 12) + 1))], [D.HOUSE.minute, step(() => (time.m = (time.m + 5) % 60))]], { fov: 36, title: T.clockStill });
      if (!won) return;
      r.drop(t);
      meta.seen.clock = true; ctx.commit();
      A.play("gong", { gain: 0.4, rate: 0.8 }); A.play("creak", { gain: 0.2, delay: 1.2, rate: 1.3 });
      crank();
      await ctx.say(T.clockOpen, { hold: 3.4 });
    } });
  }

  // ---- lived in: books, a chair that has been sat in, a stool with a cup
  library(r, 1.58, -2.12, 0); library(r, -1.6, -2.12, 0, { full: [0.5, 0.9, 0.95, 0.8, 0.4] });
  const arm = r.put(Goods.good("armchair", { h: 1.02 }), -1.55, 0, 0.55, 1.0, true);
  ctx.lay(r, "spear", -1.5, W.heightAt(arm, -1.5, 0.58) + 0.002, 0.58, { h: 0.36, ry: 1.15, reach: 2.1 });
  const stool = Goods.good("stool", { h: 0.47 }); r.put(stool, -1.4, 0, 1.25, 0.3, true);
  r.candle(-1.52, 0.47, 1.33, { h: 0.05, rad: 0.016, dish: true });
  r.put(model("GothicCommode_01", { h: 0.88 }), -0.35, 0, 2.12, PI, true);
  r.put(Goods.good("teaset", { w: 0.42 }), -0.35, 0.885, 2.14, 0.4);
  r.put(painting("fiddler" in meta.found ? "abbey" : "dog", 0.8), -0.4, 1.72, 2.388, PI);
  r.put(painting("abbey", 0.62), 2.288, 1.75, 0.95, -PI / 2);
  stand(r, r.sconce({ h: 0.06, rad: 0.013 }), 2.29, 1.62, 1.75, -PI / 2); stand(r, r.sconce({ h: 0.05, rad: 0.013 }), -2.29, 1.62, 0.55, PI / 2);
  drifted(ctx, r, -0.75, 0.885, 2.1, { ry: 2.6 });

  r.door([1.35, 2.4 - 0.17], [0, -1], { trim }); r.solid(-2.4, 2.4, 2.28, 2.6, true);
  way(ctx, r, V(1.35, 1.15, 2.24));
  r.lights(3, { power: 3.4, dist: 6 });
  motes(r, [-2, 2, 0.3, 2.5, -2, 2], 150);
  r.air = { glow: 5.2, hemi: 0.95, density: 0.06, fog: 0x040302 };
  r.start = () => ({ x: 1.2, z: 1.5, yaw: 0.35 });
  r.sound = { rain: 0.16 };
  r.solve = (what) => { if (what === "dials") dialled = true; }; // tests
  return r;
}
const stand = (r, o, x, y, z, ry) => r.put(o, x, y, z, ry);

// ---------------------------------------------------------------- your room
function bedroom(ctx) {
  const H = 2.55, r = room({ H }), trim = wood(0x574536), T = D.CLUE, { meta } = ctx;
  r.id = "bedroom";
  const paper = drawn("mypaper", 512, 512, (x) => {
    x.fillStyle = "#4f5660"; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? "rgba(30,34,44,.5)" : "rgba(150,140,120,.10)"; x.fillRect(i * 64, 0, 28, 512); x.fillStyle = "rgba(170,150,116,.22)"; x.fillRect(i * 64 + 40, 0, 2, 512); }
    for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(28,20,14,${Math.random() * 0.1})`; x.beginPath(); x.ellipse(Math.random() * 512, Math.random() * 512, Math.random() * 44, Math.random() * 70, Math.random() * 3, 0, 7); x.fill(); }
  }, { roughness: 0.95 });
  paper.map.wrapS = paper.map.wrapT = THREE.RepeatWrapping;
  r.shell({ x0: -2.2, x1: 2.2, z0: -2.2, z1: 2.2, low: surface("wood_cabinet_worn_long", 0x7c6a5a), paper, trim, tile: 1.5, ceil: surface("worn_plaster_wall", 0x757068), holes: { n: [{ at: 3.0, w: 1.0, y0: 1.0, h: 2.42, deep: 0.1 }] } });
  r.put(window_(1.12, 0x39404c), 0.8, 1.6, -2.192, 0);
  put(r.group, new THREE.PlaneGeometry(1.7, 2.3).rotateX(-PI / 2), carpet("mine", "#222a35", "#7a6a50"), 0.55, 0.006, 0.1).castShadow = false;

  // ---- the bed, and what breathes in it
  const bed = r.put(model("GothicBed_01", { h: 1.4 }), -1.42, 0, -1.05, 0, true), bb = new THREE.Box3().setFromObject(bed), mid = (bb.min.x + bb.max.x) / 2, bw = bb.max.x - bb.min.x, high = W.heightAt(bed, mid, bb.min.z + (bb.max.z - bb.min.z) * 0.62);
  const quilt = new THREE.PlaneGeometry(bw * 0.94, 1.25, 90, 110).rotateX(-PI / 2), q0 = quilt.attributes.position.clone(), cloth = drawn("quilt", 512, 512, (x) => {
    x.fillStyle = "#5a2a26"; x.fillRect(0, 0, 512, 512);
    const c = ["#6b2f28", "#3c3f4a", "#7a6242", "#44342c", "#59493a"]; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = c[(i * 3 + j * 5 + ((i * j) % 3)) % 5]; x.fillRect(i * 64, j * 64, 64, 64); x.strokeStyle = "rgba(220,196,150,.35)"; x.setLineDash([5, 4]); x.lineWidth = 1.6; x.strokeRect(i * 64 + 4, j * 64 + 4, 56, 56); }
    for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${i % 2 ? "255,235,200" : "0,0,0"},.05)`; x.fillRect(Math.random() * 512, Math.random() * 512, 3, 1); }
  }, { roughness: 1, side: THREE.DoubleSide });
  const cover = put(r.group, quilt, cloth, mid, high + 0.012, bb.min.z + (bb.max.z - bb.min.z) * 0.62);
  let there = 1, phase = 0;
  const lie = (k, br) => { // somebody on their side, their knees drawn up; k: how much there is of them
    const p = quilt.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = q0.getX(i), z = q0.getZ(i), e = (a, b, rx, rz, h) => h * Math.exp(-(((x - a) / rx) ** 2) - ((z - b) / rz) ** 2);
      const body = e(0.0, -0.36, 0.17, 0.24, 0.2 + 0.018 * br) + e(-0.02, 0.02, 0.18, 0.22, 0.2) + e(0.14, 0.2, 0.13, 0.14, 0.14) + e(0.02, 0.44, 0.09, 0.2, 0.09);
      const fold = 0.006 * Math.sin(x * 26 + z * 9) * Math.sin(z * 17 + x * 4) + 0.004 * Math.sin(x * 61 - z * 33), edge = Math.max(0, Math.abs(x) / (bw * 0.47) - 0.86) / 0.14;
      p.setY(i, body * k + fold + 0.012 - edge * edge * 0.07 + 0.012 * Math.exp(-(((z + 0.6) / 0.05) ** 2)));
    }
    p.needsUpdate = true; quilt.computeVertexNormals();
  };
  lie(1, 0);
  let sighed = false;
  r.tick((dt, w) => {
    const near = Math.hypot(w.pos.x - mid, w.pos.z - cover.position.z) < 1.25;
    if (near && !sighed) { sighed = true; A.play("breath", { gain: 0.22, rate: 0.42, dur: 3, pos: [mid, 0.7, cover.position.z] }); }
    const want = sighed ? 0 : 1;
    if (there === 0 && want === 0) return;
    phase += dt; there += (want - there) * Math.min(1, dt * 0.8); if (there < 0.004) there = 0;
    if (!sighed && Math.sin(phase * 1.5) > 0.995) A.play("breath", { gain: 0.05, rate: 0.6, dur: 2, pos: [mid, 0.7, cover.position.z] });
    lie(there, Math.sin(phase * 1.5));
  });
  if (ctx.left("bedroom").includes("abbess")) { const wz = bb.max.z + 0.3; ctx.lay(r, "abbess", mid, 0.002, wz, { h: 0.86, ry: PI * 0.82, reach: 2.1 }); r.post(mid, wz, 0.2); }
  const pillow = put(r.group, bend(new THREE.SphereGeometry(1, 60, 40), (p) => { p.set(Math.sign(p.x) * Math.abs(p.x) ** 0.55 * 0.29, p.y * 0.075 * (1 - 0.4 * Math.exp(-((p.x / 0.4) ** 2 + (p.z / 0.4) ** 2) * 3)), Math.sign(p.z) * Math.abs(p.z) ** 0.55 * 0.18); }), plain(0x9a958c, { roughness: 1 }), mid, high + 0.055, bb.min.z + 0.38);
  r.thing({ at: V(mid, high + 0.1, cover.position.z), label: T.bed, reach: 1.9, fn: () => ctx.say(T.bedText[there > 0.4 ? 0 : 1], { hold: 3 }) });
  ctx.lay(r, "pyjamas", mid + 0.02, high + 0.1, pillow.position.z + 0.04, { ry: 0.12, reach: 2.1 });
  r.put(painting("nightmare", 0.62, { plain: true }), -2.188, 1.72, -0.95, PI / 2);

  // ---- beside it: a small table, a clock, a candle
  const table = r.put(model("ClassicNightstand_01", { h: 0.56 }), bb.max.x + 0.3, 0, -1.92, 0, true); void table;
  r.candle(bb.max.x + 0.22, 0.56, -1.95, { h: 0.08, rad: 0.014, dish: true });
  W.rest(r.put(model("vintage_pocket_watch", { max: 0.09 }), bb.max.x + 0.4, 0.57, -1.85, 0.6), [0, -1, 0], { among: [table] });

  // ---- the mirror, over a commode with the cassette player
  const com = r.put(model("GothicCommode_01", { h: 0.88 }), 1.92, 0, 0.35, -PI / 2, true), ct = topOf(com);
  const player = r.put(model("cassette_player", { max: 0.3 }), 1.9, ct, 0.78, -PI / 2 - 0.25);
  void player;
  const mg = new THREE.Group(), frame = model("ornate_mirror_01", { h: 0.86 }), mb = new THREE.Box3().setFromObject(frame), ms = mb.getSize(V(0, 0, 0));
  mg.add(frame); frame.position.y = -ms.y / 2;
  const open = meta.rooms.includes("study") && !ctx.has("photo"), glass = mirrorGlass(ms.x * 0.83, ms.y * 0.84, { oval: false, signs: open ? [...D.DIALS.answer].reverse() : [] });
  glass.position.set(0, -ms.y * 0.025, ms.z / 2 + 0.002); mg.add(glass);
  r.put(mg, 2.19 - ms.z / 2, 1.52, 0.3, -PI / 2);
  r.tick((dt) => glass.userData.step(dt, true));
  const u = glass.userData.u;
  r.thing({ at: V(2.12, 1.52, 0.3), label: T.mirror, reach: 1.9, fn: async () => {
    let live = true;
    (async () => {
      await wait(1.2);
      if (!live) return;
      A.play("breath", { gain: 0.3, rate: 0.5, dur: 3 });
      await tween(1.8, (k) => (u.breath.value = k));
      if (!live || !open) return;
      for (let i = 0; i < 3; i++) { if (!live) return; A.play("squeak1", { gain: 0.1, rate: 1.7 }); await tween(1.1, (k) => (u.sign.value = Math.max(u.sign.value, (i + k) / 3 + 0.04))); await wait(0.25); }
    })();
    await closeUp(ctx, V(1.36, 1.5, 0.3), V(2.15, 1.52, 0.3), [], { fov: 44, lamp: true });
    live = false;
    tween(5, (k) => { u.breath.value = Math.min(u.breath.value, 1 - k * 0.75); });
  } });
  const press = r.thing({ at: V(1.9, ct + 0.08, 0.78), label: T.play, reach: 1.7, fn: async () => {
    A.play("switch", { gain: 0.4 });
    if (!ctx.has("tape")) return ctx.say(T.noTape, { hold: 3 });
    A.scene({ rain: 0.08, music: null });
    A.play("noise_01", { gain: 0.1, rate: 0.8, dur: 9 });
    await ctx.say(T.played[0], { hold: 3.4 });
    A.play("switch", { gain: 0.3 });
    await ctx.say(T.played[1], { hold: 3.4 });
    for (let i = 0; i < 3; i++) A.play("dice" + (1 + i), { gain: 0.25, delay: i * 1.3, low: 2600, pos: [1.9, ct, 0.78] });
    await ctx.say(T.played[2], { hold: 4 });
    A.play("switch", { gain: 0.3 });
    A.scene({ rain: 0.2, music: "walk" });
  } }); void press;

  // ---- the suitcase, packed, with a number on it
  const N = "vintage_suitcase_01_", scan = model("vintage_suitcase", { h: 0.5 });
  for (const o of ["bottom", "top", "clasp", "handle"].map((n) => scan.getObjectByName("vintage_suitcase_02_" + n))) o?.removeFromParent();
  scan.updateMatrixWorld(true);
  const sb = new THREE.Box3().setFromObject(scan), ss = sb.getSize(V(0, 0, 0)), sc = sb.getCenter(V(0, 0, 0)), lies = new THREE.Group(), flat = new THREE.Group();
  scan.position.set(-sc.x, -sb.min.y - ss.y / 2, -sc.z); flat.add(scan); flat.rotation.x = -PI / 2; flat.position.y = ss.z / 2; lies.add(flat);
  const chair = r.put(model("WoodenChair_01", { h: 0.92 }), -0.55, 0, 1.75, PI, true); void chair;
  const CX = 1.35, CZ = 1.62; // a low chest under it
  put(r.group, rbox(0.86, 0.42, 0.52, 0.012, 5), surface("dark_wooden_planks", 0x5b4636), CX, 0.21, CZ); r.solid(CX - 0.43, CX + 0.43, CZ - 0.26, CZ + 0.3);
  r.put(lies, CX, 0.42, CZ, PI);
  lies.updateMatrixWorld(true);
  const lb = new THREE.Box3().setFromObject(lies), wheelsAt = V(CX, lb.min.y + (lb.max.y - lb.min.y) * 0.45, lb.min.z - 0.004);
  const digits = "0123456789".split(""), number = [0, 1].map((k) => { const w = wheel("digits", digits, digitDraw, { r: 0.024, w: 0.026, tilt: 0.78 }); w.position.set(wheelsAt.x + (k ? -0.018 : 0.018), wheelsAt.y, wheelsAt.z + 0.012); w.rotation.y = PI; r.add(w); return w; });
  const plate = put(r.group, rbox(0.085, 0.066, 0.01, 0.004, 5), metal("brass"), wheelsAt.x, wheelsAt.y, wheelsAt.z + 0.008); void plate;
  const lid = scan.getObjectByName(N + "top");
  r.suitcase = { lid, lies, scan, number };
  const opened = () => ctx.lay(r, "tape", CX + 0.02, lb.min.y + 0.05, CZ, { ry: PI + 0.3, reach: 2.2, at: V(CX, lb.max.y, CZ) });
  const swing = (k) => { hinge.rotation.x = -1.75 * k; };
  // the lid turns about the far long edge
  const hinge = new THREE.Group(); lies.add(hinge);
  { const b = new THREE.Box3().setFromObject(lid); hinge.position.copy(lies.worldToLocal(V(CX, b.min.y, b.max.z))); hinge.updateMatrixWorld(true); hinge.attach(lid); for (const n of ["handle", "clasp"]) { const o = scan.getObjectByName(N + n); if (o && n === "clasp") hinge.attach(o); } }
  if (ctx.has("tape")) { swing(1); number.forEach((w, k) => w.userData.set(Math.floor((meta.runs % 100) / (k ? 1 : 10)) % 10, 0)); }
  else {
    const want = () => number[0].userData.i * 10 + number[1].userData.i === meta.runs % 100;
    const t = r.thing({ at: wheelsAt.clone().setY(lb.max.y - 0.05), label: T.suitcase, reach: 1.8, fn: async () => {
      const won = await closeUp(ctx, V(CX, 1.0, wheelsAt.z - 0.42), wheelsAt, number.map((w, k) => [T.wheels[k], async () => { await w.userData.turn(); if (want()) { await wait(0.7); return true; } }]), { fov: 34, title: T.suitcaseTitle });
      if (!won) return;
      r.drop(t);
      A.play("unlock", { gain: 0.45, rate: 1.4 }); await wait(0.3); A.play("boxopen", { gain: 0.35, rate: 1.2 });
      await tween(1.3, swing);
      opened();
      await ctx.say(T.suitcaseOpen, { hold: 3.2 });
    } });
  }

  // ---- yours: a coat on the door, what you were reading
  r.put(Goods.good("candelabra", { h: 0.4 }), 1.95, ct, -0.02, -PI / 2);
  library(r, -1.94, 1.15, PI / 2, { h: 1.7, full: [0.3, 0.7, 0.45, 0.2, 0.5], few: true });
  const list = sheet("mylist", 0.14, 0.2, (x, w, h) => written(D.JOURNAL_MINE, 40, 0.15, 1.5)(x, w, h));
  readable(ctx, r, list, -0.55, W.heightAt(chair, -0.55, 1.72) + 0.002, 1.7, { ry: 2.9, label: T.paper, text: D.JOURNAL_MINE.join(" "), reach: 1.8 });
  drifted(ctx, r, 0.1, 0.01, -1.9, { ry: 1 });

  r.door([0.35, 2.2 - 0.17], [0, -1], { trim }); r.solid(-2.3, 2.3, 2.08, 2.4, true);
  way(ctx, r, V(0.35, 1.15, 2.03));
  r.lights(2, { power: 3, dist: 6 });
  motes(r, [-2, 2, 0.3, 2.3, -2, 2], 110, 0xbfd0ff);
  r.air = { glow: 5.4, hemi: 0.95, hemiColor: 0x41454e, density: 0.065, fog: 0x030304 };
  r.start = () => ({ x: 0.35, z: 1.35, yaw: 0.25 });
  r.sound = { rain: 0.2 };
  return r;
}
void gloss; void rnd;
export const UPSTAIRS = { study, bedroom };
