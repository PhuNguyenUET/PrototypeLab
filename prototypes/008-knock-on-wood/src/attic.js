// Under the roof, once the one at the end of the board has been beaten: everything nobody could throw away, a little table
// laid for four, and a box that wants her name spelt before it opens. The five letters lie in the other rooms.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as D from "./data.js";
import * as Goods from "./goods.js";
import { V, rbox, put, metal, wood, plain, pine, drawn, wrap, moulding } from "./make.js";
import { room, rnd, motes } from "./rooms.js";
import { drifted, way, window_ } from "./places.js";
import { closeUp, readable } from "./clues.js";

const { THREE, G, surface, model, wait, tween } = W;
const PI = Math.PI, S = 0.055; // a block's edge

/** Where each letter lies, for whoever looks: [x, y, z, turned by]. */
const LIES = { nursery: ["letterA", 0.72, 0.004, -0.35, 0.5], cellar: ["letterG", 2.32, 0.69, 1.72, 0.4], garden: ["letterN", -0.9, 0.03, 0.4, 0.9], workshop: ["letterE", 1.12, 0.85, -2.14, -0.25], bedroom: ["letterS", 0.95, 0.008, -1.15, 0.35] };
export function letterIn(ctx, r) {
  const at = LIES[r.id];
  if (!at) return;
  const [id, x, y, z, ry] = at;
  ctx.lay(r, id, x, y, z, { ry, scale: 1.25, reach: 2 });
}

/** Cross-stitch: the words are set small, and every dot of them becomes a cross. The moths have had some of it. */
const sampler = () => drawn("sampler", 1040, 1300, (x) => {
  const cols = 104, rows = 130, k = 10, small = document.createElement("canvas"); small.width = cols; small.height = rows;
  const s = small.getContext("2d", { willReadFrequently: true });
  x.fillStyle = "#b9a883"; x.fillRect(0, 0, 1040, 1300);
  for (let i = 0; i < rows * 2; i++) { x.fillStyle = `rgba(70,52,28,${0.05 + 0.05 * (i % 2)})`; x.fillRect(0, i * 5, 1040, 2); }
  for (let i = 0; i < cols * 2; i++) { x.fillStyle = `rgba(255,240,205,${0.04 + 0.05 * (i % 2)})`; x.fillRect(i * 5, 0, 2, 1300); }
  const print = (draw, color) => {
    s.clearRect(0, 0, cols, rows); s.fillStyle = "#000"; s.textAlign = "center"; draw(s);
    const d = s.getImageData(0, 0, cols, rows).data; x.strokeStyle = color; x.lineWidth = 2.7; x.lineCap = "round";
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (d[(j * cols + i) * 4 + 3] > 120) { x.beginPath(); x.moveTo(i * k + 1.5, j * k + 1.5); x.lineTo(i * k + 8.5, j * k + 8.5); x.moveTo(i * k + 8.5, j * k + 1.5); x.lineTo(i * k + 1.5, j * k + 8.5); x.stroke(); }
  };
  print((c) => { for (let i = 4; i < cols - 4; i += 4) for (const y of [4, rows - 7]) { c.fillRect(i, y, 2, 2); c.fillRect(i + 2, y + 2, 1, 1); } for (let i = 8; i < rows - 8; i += 4) for (const q of [4, cols - 7]) c.fillRect(q, i, 2, 2); }, "#5b2a22");
  print((c) => { c.font = "bold 9px Georgia, serif"; c.fillText("ABCDEFGHIJK", 52, 23); c.fillText("LMNOPQRST", 52, 34); c.fillText("UVWXYZ", 52, 45); }, "#4c5a4a");
  print((c) => { c.font = "bold 25px Georgia, serif"; D.HER.forEach((l, i) => c.fillText(l, 16 + i * 18, 76)); }, "#6d1b17");
  print((c) => { c.font = "bold 9px Georgia, serif"; c.fillText("HER WORK", 52, 95); c.fillText("AGED NINE", 52, 106); }, "#3a4356");
  print((c) => { for (const q of [18, 40, 62, 84]) { c.fillRect(q, 112, 3, 6); c.fillRect(q - 1, 110, 5, 2); } }, "#4a3626"); // four little chairs
  // the holes: threads left hanging over the dark
  for (const [cx, cy, r] of [[338, 690, 74], [392, 640, 58], [520, 676, 88], [560, 740, 62], [694, 694, 80], [650, 632, 50], [250, 1010, 22], [800, 420, 17]]) {
    x.beginPath(); for (let a = 0; a <= 48; a++) { const t = (a / 48) * PI * 2, q = r * (1 + 0.13 * Math.sin(t * 5 + cx) + 0.09 * Math.sin(t * 11 + cy)); x[a ? "lineTo" : "moveTo"](cx + Math.cos(t) * q, cy + Math.sin(t) * q); }
    x.fillStyle = "#17100a"; x.fill(); x.strokeStyle = "rgba(214,196,154,.8)"; x.lineWidth = 2;
    for (let a = 0; a < 34; a++) { const t = a * 2.399, q = r * 1.02; x.beginPath(); x.moveTo(cx + Math.cos(t) * q, cy + Math.sin(t) * q); x.quadraticCurveTo(cx + Math.cos(t + 0.2) * q * 0.86, cy + Math.sin(t + 0.2) * q * 0.86, cx + Math.cos(t + 0.12) * q * 0.7, cy + Math.sin(t + 0.12) * q * 0.7 + 7); x.stroke(); }
  }
  for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(74,50,22,${Math.random() * 0.07})`; x.beginPath(); x.ellipse(Math.random() * 1040, Math.random() * 1300, Math.random() * 120, Math.random() * 90, Math.random() * 3, 0, 7); x.fill(); }
}, { roughness: 1 });

/** A child's chair: turned legs, a rush seat, two rails. */
function smallChair() {
  const g = new THREE.Group(), oak = wood(0x6b4a34), leg = (x, z, h) => { const m = put(g, wrap(new THREE.CylinderGeometry(0.0125, 0.0105, h, 24, 6), 6), oak, x, h / 2, z); return m; };
  for (const s of [-1, 1]) { leg(s * 0.125, 0.115, 0.27); leg(s * 0.118, -0.115, 0.56).rotation.x = -0.05; }
  put(g, rbox(0.29, 0.03, 0.27, 0.012, 5), drawn("rush", 256, 256, (x) => { x.fillStyle = "#8d7444"; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 128; i++) { x.strokeStyle = i % 2 ? "rgba(40,26,10,.4)" : "rgba(230,205,150,.25)"; x.beginPath(); x.moveTo(i, i); x.lineTo(256 - i, i); x.lineTo(256 - i, 256 - i); x.lineTo(i, 256 - i); x.closePath(); x.stroke(); } }, { roughness: 1 }), 0, 0.275, 0);
  for (const y of [0.4, 0.51]) put(g, wrap(rbox(0.235, 0.042, 0.013, 0.005, 5), 6), oak, 0, y, -0.118 - (y - 0.27) * 0.05);
  for (const y of [0.09, 0.15]) { put(g, new THREE.CylinderGeometry(0.007, 0.007, 0.24, 16).rotateZ(PI / 2), oak, 0, y, 0.115); for (const s of [-1, 1]) put(g, new THREE.CylinderGeometry(0.007, 0.007, 0.23, 16).rotateX(PI / 2), oak, s * 0.122, y + 0.03, 0); }
  return g;
}

function attic(ctx) {
  const H = 3.1, r = room({ H }), T = D.NIGHT, X = 2.45, Z = 2.7, KNEE = 0.95, { meta } = ctx;
  r.id = "attic";
  const planks = surface("dark_wooden_planks", 0x7a6450), trim = wood(0x46311f), look = { paper: planks, trim, rail: false, panels: false, top: null, tile: 1.5 };
  // ---- the two gables, the knee walls, and the roof that comes down to them
  r.wall([-X, -Z], [1, 0], [0, 1], 2 * X, { ...look, holes: [{ at: X, w: 1.0, y0: 1.0, h: 2.42, deep: 0.1 }] });
  r.wall([-X, Z], [1, 0], [0, -1], 2 * X, look);
  for (const s of [-1, 1]) {
    r.wall([s * X, -Z], [0, 1], [-s, 0], 2 * Z, look);
    r.solid(s * (X - 0.42), s * (X + 0.3), -Z, Z, true); // where you'd have to stoop
    const a = Math.atan2(H - KNEE, X), len = Math.hypot(X, H - KNEE) + 0.12, slope = put(r.group, new THREE.BoxGeometry(len, 0.05, 2 * Z + 0.2), surface("dark_wooden_planks", 0x5b4a3b), s * X / 2, (H + KNEE) / 2 + 0.03, 0, 0, 0, -s * a);
    const uv = slope.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.4, uv.getY(i) * 3.6);
    for (let z = -2.1; z <= 2.2; z += 1.05) put(r.group, wrap(rbox(len, 0.13, 0.075, 0.008, 3), 1.2), trim, s * X / 2, (H + KNEE) / 2 - 0.045, z, 0, 0, -s * a);
  }
  put(r.group, wrap(rbox(0.09, 0.17, 2 * Z, 0.01, 3), 1.2), trim, 0, H - 0.1, 0);
  for (const z of [-2.1, 0]) put(r.group, wrap(rbox(2.3, 0.1, 0.075, 0.008, 3), 1.2), trim, 0, 2.18, z);
  r.strip([-X, -Z], [1, 0], [0, 1], [[0, 2 * Z], [0, 0]], surface("wood_floor_worn", 0x8a7a68), [[0, 2 * X]], { tile: 1.5 });
  r.put(window_(1.12, 0x343a44), 0, 1.66, -Z + 0.008, 0);

  // ---- the little table, laid for four; three chairs by the wall, and hers
  const TX = 0.0, TZ = -0.75, TY = 0.5, oak = surface("wood_cabinet_worn_long", 0x86674c);
  put(r.group, rbox(0.86, 0.03, 0.56, 0.008, 5), oak, TX, TY - 0.015, TZ);
  put(r.group, rbox(0.76, 0.07, 0.46, 0.006, 4), trim, TX, TY - 0.065, TZ);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(r.group, wrap(new THREE.CylinderGeometry(0.021, 0.015, TY - 0.09, 28, 6), 6), trim, TX + sx * 0.36, (TY - 0.09) / 2, TZ + sz * 0.21);
  r.solid(TX - 0.46, TX + 0.46, TZ - 0.3, TZ + 0.3);
  r.put(smallChair(), TX + 0.06, 0, TZ - 0.62, 0.35); r.post(TX + 0.06, TZ - 0.62, 0.17);
  r.thing({ at: V(TX + 0.06, 0.42, TZ - 0.62), label: T.herChair, reach: 1.7, fn: () => { A.play("creak", { gain: 0.16, rate: 1.4 }); return ctx.say(T.herChairText, { hold: 4 }); } });
  for (const [i, z] of [-0.55, 0.15, 0.85].entries()) r.put(smallChair(), 1.86, 0, z, -PI / 2 + (i - 1) * 0.13);
  for (const [x, z] of [[-0.33, 0.17], [-0.33, -0.17], [0.33, 0.17]]) put(r.group, new THREE.CylinderGeometry(0.044, 0.03, 0.007, 60), plain(0xb8b0a0, { roughness: 0.4 }), TX + x, TY + 0.0035, TZ + z);

  // ---- the box: five hollows in the front of its lid, and room for something flat
  const BX = TX, BZ = TZ - 0.02, BW = 0.4, BD = 0.17, BH = 0.075, box = new THREE.Group(), lid = new THREE.Group(), dark = wood(0x3c2417), brass = metal("dull"), wells = [];
  r.put(box, BX, TY, BZ);
  put(box, wrap(rbox(BW, 0.008, BD, 0.002, 4), 5), dark, 0, 0.004, 0);
  for (const s of [-1, 1]) { put(box, wrap(rbox(BW, BH, 0.009, 0.002, 4), 5), dark, 0, BH / 2, s * (BD / 2 - 0.0045)); put(box, wrap(rbox(0.009, BH, BD, 0.002, 4), 5), dark, s * (BW / 2 - 0.0045), BH / 2, 0); }
  put(box, new THREE.PlaneGeometry(BW - 0.02, BD - 0.02).rotateX(-PI / 2), plain(0x3a0d14, { roughness: 1 }), 0, 0.0086, 0);
  lid.position.set(0, BH, -BD / 2); box.add(lid);
  put(lid, wrap(rbox(BW + 0.01, 0.014, BD + 0.01, 0.003, 5), 5), dark, 0, 0.007, BD / 2);
  const STEP = 0.07;
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * STEP, z = BD / 2 + 0.012, w = S + 0.004;
    put(lid, new THREE.PlaneGeometry(w, w).rotateX(-PI / 2), plain(0x070403, { roughness: 1 }), x, 0.0146, z).castShadow = false;
    put(lid, moulding(w, w, [[0, 0], [0, 0.003], [0.002, 0.0042], [0.0045, 0.003], [0.005, 0]]), brass, x, 0.0143, z).castShadow = false;
    wells.push(V(x, 0.0148, z));
  }
  const swing = (k) => { lid.rotation.x = -1.95 * k; };
  const own = D.HER_LETTERS.filter((id) => ctx.has(id)), mixed = [4, 2, 0, 3, 1].map((i) => D.HER_LETTERS[i]).filter((id) => own.includes(id)), blocks = {};
  const rest = (i) => V((i - 2) * 0.078, 0, 0.165); // before the box, on the table
  mixed.forEach((id, i) => { const b = Goods.find(id), p = rest(i); b.rotation.y = [0.2, -0.3, 0.12, -0.1, 0.33][i]; b.position.copy(p); box.add(b); blocks[id] = Object.assign(b, { home: p, turn: b.rotation.y }); });
  const hop = async (b, to, ry, into) => {
    if (into && b.parent !== lid) lid.attach(b); if (!into && b.parent !== box) box.attach(b);
    const a = b.position.clone(), t = b.rotation.y;
    await tween(0.36, (k) => { b.position.lerpVectors(a, to, k); b.position.y += Math.sin(k * PI) * 0.055; b.rotation.y = t + (ry - t) * k; });
    A.play("woodhit" + (1 + Math.floor(rnd(0, 4))), { gain: 0.22, rate: 1.5, pos: [BX, TY, BZ] });
  };
  const lay = () => ctx.lay(r, "card", BX, TY + 0.0095, BZ + 0.012, { reach: 2.1, at: V(BX, TY + 0.12, BZ) });
  if (ctx.has("card")) { D.HER_LETTERS.forEach((id, i) => { const b = blocks[id]; if (b) { lid.attach(b); b.position.copy(wells[i]); b.rotation.set(0, 0, 0); } }); swing(1); }
  else {
    const t = r.thing({ at: V(BX, TY + 0.1, BZ), label: T.attic, reach: 1.9, fn: async () => {
      if (own.length < 5) { A.play("wooden_01", { gain: 0.25 }); return ctx.say(T.atticFew(own.length), { hold: 4 }); }
      const placed = [];
      const back = async () => { for (const id of placed.splice(0).reverse()) { const b = blocks[id]; await hop(b, b.home, b.turn, false); } };
      const won = await closeUp(ctx, V(BX, TY + 0.44, BZ + 0.5), V(BX, TY + 0.03, BZ + 0.06), [...mixed.map((id) => [id.slice(-1), async () => {
        if (placed.includes(id)) return;
        placed.push(id);
        await hop(blocks[id], wells[placed.length - 1], 0, true);
        if (placed.length < 5) return;
        await wait(0.5);
        if (placed.join() === D.HER_LETTERS.join()) { A.play("unlock", { gain: 0.4, rate: 0.8 }); await wait(0.8); return true; }
        ctx.say(T.atticWrong[meta.runs % 2], { hold: 3.6 });
        await back();
      }]), [T.atticBack, async () => { await back(); }]], { fov: 40, title: T.atticTitle });
      if (!won) return void (await back());
      r.drop(t);
      A.play("boxopen", { gain: 0.35, rate: 0.9 }); A.play("breath", { gain: 0.22, rate: 0.5, dur: 3, delay: 0.4 });
      await tween(1.6, swing);
      lay();
      await ctx.say(T.atticRight, { hold: 4 });
    } });
  }
  r.candle(TX - 0.34, TY, TZ - 0.02, { h: 0.09, rad: 0.014, dish: true }); r.candle(TX + 0.35, TY, TZ - 0.19, { h: 0.05, rad: 0.014, dish: true });

  // ---- her sampler, in its frame, leaning on the crib side of the wall
  const frame = new THREE.Group(), sw = 0.4, sh = 0.5;
  put(frame, new THREE.PlaneGeometry(sw, sh), sampler(), 0, 0, 0.006).castShadow = false;
  put(frame, moulding(sw, sh, [[-0.004, 0], [-0.004, 0.012], [0.006, 0.017], [0.028, 0.02], [0.034, 0.014], [0.034, 0]]), trim, 0, 0, 0, PI / 2);
  put(frame, new THREE.PlaneGeometry(sw + 0.06, sh + 0.06).rotateY(PI), plain(0x2a1c12, { roughness: 1 }), 0, 0, 0.001);
  const FY = 1.42;
  readable(ctx, r, frame, -1.15, FY, -Z + 0.022, { label: T.sampler, text: T.samplerText, reach: 1.9 });
  r.put(r.sconce({ h: 0.06, rad: 0.013 }), -0.78, 1.55, -Z + 0.002);

  // ---- everything else
  const stand = (o, x, z, ry, y = 0) => r.put(o, x, y, z, ry, true);
  const chair = stand(Goods.good("rocker", { h: 1.0 }), -1.3, 0.75, 1.1);
  stand(Goods.good("crib", { h: 0.9 }), -1.5, -1.75, 0.12);
  stand(Goods.good("mannequin", { h: 1.62 }), 1.05, 1.95, 2.7);
  stand(Goods.good("wheelchair", { h: 0.98 }), 1.35, -1.9, -0.5);
  stand(model("vintage_suitcase", { h: 0.46 }), -1.55, 1.95, 0.7); r.put(Goods.good("birdcage", { h: 0.6 }), 1.0, 0.0, -2.35, 0.2);
  drifted(ctx, r, -0.6, 0.02, 1.5, { ry: 1 });
  // it rocks, until you come near
  let sway = 1, creak = 0;
  r.tick((dt, w) => { const near = Math.hypot(w.pos.x + 1.3, w.pos.z - 0.75) < 1.5; sway += ((near ? 0 : 1) - sway) * Math.min(1, dt * 1.6); const a = Math.sin(G.time * 1.7); chair.rotation.x = 0.05 * sway * a; if ((creak -= dt) < 0) { creak = 1.85; if (sway > 0.3) A.play("creak", { gain: 0.09 * sway, rate: 1.3, pos: [-1.3, 0.3, 0.75] }); } });

  r.door([0.1, Z - 0.17], [0, -1], { w: 0.8, h: 1.98, trim }); r.solid(-2.4, 2.4, Z - 0.12, Z + 0.3, true);
  way(ctx, r, V(0.1, 1.1, Z - 0.16));
  r.lights(3, { power: 3.2, dist: 6 });
  motes(r, [-2, 2, 0.3, 2.4, -2.4, 2.2], 260, 0xffe0b8, 0.007);
  r.air = { glow: 5, hemi: 0.9, hemiColor: 0x43403c, density: 0.065, fog: 0x040303 };
  r.start = () => ({ x: 0.1, z: 1.95, yaw: 0 });
  r.sound = { rain: 0.34 };
  return r;
}
export const ATTIC = { attic };
