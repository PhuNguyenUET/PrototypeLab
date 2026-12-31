// The hall after a game, longer each time, with a door for every room that has opened, and the cabinet of what you have found.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as U from "./ui.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import * as T from "./table.js";
import * as Goods from "./goods.js";
import { aboutRole, nameOf } from "./night.js";
import { V, rbox, turn, sweep, put, metal, wood, plain, drawn } from "./make.js";
import { room, rnd, motes, seen } from "./rooms.js";
import { painting, turnRound, sideDoor } from "./clues.js";
import * as Diary from "./diary.js";
import { show } from "./oldroom.js";

const { THREE, G, surface, model, wait, tween } = W;
const LOW = () => surface("wood_cabinet_worn_long", 0x7a5a44), PAPER = () => surface("decrepit_wallpaper", 0x8f8674);
let opened = false; // the parlour, from the hall
const NICHE_R = 2.25; // the cabinet: from its middle to its niches
const HALF = 1.02, HIGH = 2.72, SIDE = 4.35;

/** A carpet the length of the hall: worn down the middle, a border on both sides. */
let carpet = null;
const runner = () => { if (!carpet) { carpet = woven(); const m = carpet.map; m.wrapS = m.wrapT = THREE.RepeatWrapping; m.rotation = Math.PI / 2; m.repeat.set(1, 0.6); m.anisotropy = 8; } return carpet; };
const woven = () => drawn("runner", 256, 512, (x) => {
  x.fillStyle = "#4a1512"; x.fillRect(0, 0, 256, 512);
  for (const [a, w, c] of [[8, 10, "#a3814a"], [24, 4, "#1c0d0a"], [34, 3, "#a3814a"]]) { x.fillStyle = c; x.fillRect(a, 0, w, 512); x.fillRect(256 - a - w, 0, w, 512); }
  for (let j = 0; j < 4; j++) for (const s of [0, 1]) {
    const cy = j * 128 + (s ? 64 : 0) + 32, cx = s ? 80 : 176;
    x.strokeStyle = "#a3814a"; x.lineWidth = 3; x.beginPath(); x.moveTo(cx, cy - 44); x.lineTo(cx + 26, cy); x.lineTo(cx, cy + 44); x.lineTo(cx - 26, cy); x.closePath(); x.stroke();
    x.fillStyle = "#6d2119"; x.fill(); x.fillStyle = "#1c0d0a"; x.beginPath(); x.ellipse(cx, cy, 8, 13, 0, 0, 7); x.fill(); x.fillStyle = "#b39358"; x.beginPath(); x.ellipse(cx, cy, 3, 6, 0, 0, 7); x.fill();
  }
  for (let i = 0; i < 16000; i++) { x.strokeStyle = i % 2 ? "rgba(230,190,140,.09)" : "rgba(0,0,0,.2)"; const a = Math.random() * 256, b = Math.random() * 512; x.beginPath(); x.moveTo(a, b); x.lineTo(a, b + 4); x.stroke(); }
  const g = x.createLinearGradient(50, 0, 206, 0); g.addColorStop(0, "rgba(120,96,70,0)"); g.addColorStop(0.5, "rgba(120,96,70,.34)"); g.addColorStop(1, "rgba(120,96,70,0)"); x.fillStyle = g; x.fillRect(0, 0, 256, 512);
}, { roughness: 1 });
/** A slip of wall with a name in pencil. */
const pencil = (word) => drawn("pencil" + word, 256, 96, (x) => { x.clearRect(0, 0, 256, 96); x.font = "italic 64px 'IM Fell', Georgia, serif"; x.textAlign = "center"; for (let i = 0; i < 4; i++) { x.fillStyle = `rgba(14,10,9,${0.8 - i * 0.12})`; x.fillText(word, 128 + i * 0.8, 60 - i * 0.6); } }, { transparent: true, depthWrite: false });

export function hall(ctx) {
  const { meta } = ctx, doors = meta.rooms.filter((id) => id !== "hall"), r = room({ H: HIGH });
  r.id = "hall";
  // lengths: the vestibule, a stretch for every door, the part that turns over, the end
  const gap = 3.3, twist = doors.length >= 2, T0 = 4.4 + Math.min(2, doors.length) * gap, T1 = twist ? T0 + 9.5 : T0, at = doors.map((id, i) => ({ id, x: 6 + i * gap + (i > 1 ? 9.5 : 0), side: i % 2 ? 1 : -1 }));
  const L = (at.length ? at[at.length - 1].x : 4.4) + (twist && at.length === 2 ? 9.5 : 0) + 3.6, mid = HIGH / 2;
  const angle = (x) => { if (!twist) return 0; const k = Math.max(0, Math.min(1, (x - T0) / (T1 - T0))); return Math.PI * 2 * k * k * (3 - 2 * k); };
  const roll = (v) => { const a = angle(v.x); if (a) { const y = v.y - mid, c = Math.cos(a), s = Math.sin(a), z = v.z; v.y = mid + y * c - z * s; v.z = y * s + z * c; } return v; };
  const Q = new THREE.Quaternion(), X = V(1, 0, 0);
  r.bendCamera = (cam) => { const a = angle(cam.position.x); if (!a) return; roll(cam.position); cam.quaternion.premultiply(Q.setFromAxisAngle(X, a)); };
  /** Puts something in the hall as it would stand there, had the hall not turned. */
  const stand = (o, x, y, z, ry = 0, rz = 0) => { const p = roll(V(x, y, z)); o.position.copy(p); o.quaternion.setFromEuler(new THREE.Euler(0, ry, rz)).premultiply(Q.setFromAxisAngle(X, angle(x))); r.add(o); return o; };

  // ---- walls, in stretches: only the part that turns is cut fine
  const trim = wood(0x4c3526), low = LOW(), paper = PAPER();
  const cab = { at: 2.1, w: 1.16, h: 2.14, deep: 0.5 };
  const openings = (side) => at.filter((d) => d.side === side).map((d) => ({ at: d.x, w: 0.92, h: 2.06 }));
  const north = [cab, ...(meta.rooms.includes("study") && at.length > 1 ? [{ at: SIDE, w: 0.78, h: 1.98 }] : []), ...openings(-1)], south = openings(1);
  const parts = twist ? [[0, T0, false], [T0, T1, true], [T1, L, false]] : [[0, L, false]];
  for (const [a, b, bends] of parts) {
    r.warp = bends ? roll : null;
    const cut = (list) => list.filter((o) => o.at > a && o.at < b).map((o) => ({ ...o, at: o.at - a }));
    r.wall([a, -HALF], [1, 0], [0, 1], b - a, { low, paper, trim, holes: cut(north) });
    r.wall([a, HALF], [1, 0], [0, -1], b - a, { low, paper, trim, holes: cut(south) });
    r.strip([a, -HALF], [1, 0], [0, 1], [[0, 2 * HALF], [0, 0]], surface("wood_floor_worn", 0x9a8474), [[0, b - a]], { tile: 1.7 });
    r.strip([a, -HALF], [1, 0], [0, 1], [[HIGH, 0], [HIGH, 2 * HALF]], surface("worn_plaster_wall", 0x5d554c), [[0, b - a]], { tile: 2.4 });
    if (b > 2.6) { const f = Math.max(a, 2.6), e = Math.min(b, L - 0.7); r.strip([f, -0.42], [1, 0], [0, 1], [[0.008, 0.84], [0.008, 0]], runner(), [[0, e - f]], { tile: 0.84 }).material = runner(); }
    r.warp = null;
  }
  // the two ends
  r.wall([0, HALF], [0, -1], [1, 0], 2 * HALF, { low, paper, trim, panels: false, rail: false });
  r.wall([L, -HALF], [0, 1], [-1, 0], 2 * HALF, { low, paper, trim, holes: [{ at: HALF, w: 0.98, h: 2.1 }] });
  r.solid(-0.2, 0.18, -HALF, HALF, true);
  r.solid(L - 0.02, L + 0.3, -HALF, HALF, true);

  // ---- the front door, and what holds it
  const front = Goods.frontDoor(2.6);
  stand(front.group, 0.13, 0, 0);
  const NAIL_AT = [[1.72, -0.32], [1.5, 0.35], [0.86, -0.36], [1.2, 0.05]], left = R.nailsLeft(meta), nails = [];
  for (let i = 0; i < 4; i++) {
    const g = Goods.longNail(), [y, z] = NAIL_AT[i];
    g.rotation.z = -Math.PI / 2;
    const h = new THREE.Group();
    h.add(g);
    h.position.set(i === 3 ? 0.29 : 0.4, y, z);
    h.rotation.set(0, rnd(-0.25, 0.25), rnd(-0.16, 0.16));
    // a plank over each of the first three; the last went straight in
    h.visible = i >= meta.hung.length;
    r.add(h);
    if (h.visible) W.rest(h, [-1, 0, 0], { among: [front.group], sink: 0.045, key: "nail" + i });
    nails.push(h);
    if (!h.visible) { // it lies where it fell
      const f = Goods.longNail();
      f.rotation.set(Math.PI / 2, 0, i * 1.9);
      r.put(f, 0.42 + i * 0.13, 0.018, -0.3 + i * 0.22);
    }
  }
  const doorThing = r.thing({ at: V(0.2, 1.25, 0), label: "The front door", reach: 1.7, fn: async () => {
    const n = R.nailsLeft(meta);
    if (n === 1 && R.hangable(meta).includes("pliers")) return pull();
    if (n) A.knocks(2, { pos: [0, 1.2, 0], gain: 0.4 }); else A.play("lock", { gain: 0.3 });
    await ctx.say(n ? D.NIGHT.nails[4 - n] : D.NIGHT.free, { hold: 3.2 });
  } });
  async function pull() {
    const n = nails[3], from = n.position.x;
    R.hang(meta, "pliers"); ctx.commit();
    A.play("squeak1", { gain: 0.4, rate: 0.5, pos: [0.2, 1.2, 0] });
    await tween(3.2, (k) => { n.position.x = from + 0.62 * k; n.rotation.x = k * 5; });
    A.play("squeak2", { gain: 0.35, rate: 0.45 });
    await fall(n);
    await ctx.say(D.NIGHT.pull, { hold: 4 });
  }
  async function fall(n) {
    const p = n.position.clone(), rz = n.rotation.z;
    await tween(0.5, (k) => { n.position.set(p.x + 0.12 * k, p.y + (0.02 - p.y) * k * k, p.z); n.rotation.z = rz - 1.4 * k; }, (k) => k);
    A.play("metal2", { gain: 0.35, rate: 0.6, low: 2200, pos: [0.4, 0, 0] });
    A.play("tick3", { gain: 0.3, rate: 0.6, delay: 0.16 });
  }

  // ---- three hooks with a name over each
  const NAMES = { wren: "wren", tobias: "tobias", ines: "ines" }, HOOK = { wren: 3.55, tobias: 2.75, ines: 1.95 };
  const rail = r.put(new THREE.Group(), 2.75, 1.62, HALF - 0.012);
  put(rail, rbox(2.3, 0.13, 0.024, 0.006, 5), trim);
  for (const id of ["wren", "tobias", "ines"]) {
    const x = HOOK[id], g = new THREE.Group(), brass = metal("dull");
    put(g, turn([[0, 0], [0.024, 0], [0.024, 0.004], [0.012, 0.008], [0, 0.009]], { round: true, seg: 36 }), brass, 0, 0, 0, -Math.PI / 2);
    put(g, sweep([[0, 0, 0], [0, 0.012, -0.035], [0, 0.04, -0.07], [0, 0.068, -0.076]], (t) => 0.0052 + (t > 0.93 ? 0.004 : 0), { seg: 40, sides: 16 }), brass);
    put(g, sweep([[0, -0.006, -0.004], [0, -0.05, -0.03], [0, -0.05, -0.062], [0, -0.022, -0.068]], (t) => 0.0048 + (t > 0.93 ? 0.0035 : 0), { seg: 40, sides: 16 }), brass);
    r.put(g, x, 1.62, HALF - 0.0235);
    const word = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.11), pencil(NAMES[id]));
    word.rotation.y = Math.PI; word.rotation.z = rnd(-0.06, 0.06);
    word.position.set(x, 1.83, HALF - 0.002);
    r.add(word);
    const show = () => {
      const o = Goods.find(id);
      if (id === "tobias") { o.position.set(x, 0.83, HALF - 0.15); o.rotation.y = Math.PI; }
      else if (id === "ines") { o.rotation.z = Math.PI; o.position.set(x, 1.58, HALF - 0.12); }
      else { o.rotation.set(-Math.PI / 2, 0, 0); o.position.set(x, 1.5, HALF - 0.075); }
      if (id === "ines") { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); o.position.y += 1.63 - b.max.y; o.position.z += HALF - 0.03 - b.max.z; o.position.x += x - (b.min.x + b.max.x) / 2; }
      r.add(o);
      return o;
    };
    if (meta.hung.includes(id)) { show(); continue; }
    const t = r.thing({ at: V(x, 1.6, HALF - 0.08), label: R.hangable(meta).includes(id) ? `Hang up ${nameOf(id)}` : "A hook", reach: 1.6, fn: async () => {
      if (!R.hangable(meta).includes(id)) return ctx.say(D.NIGHT.hook, { hold: 3 });
      r.drop(t);
      const n = meta.hung.length;
      R.hang(meta, id); ctx.commit();
      const o = show(), y = o.position.y;
      A.play("paper1", { gain: 0.3, rate: 0.6 });
      await tween(0.5, (k) => (o.position.y = y + 0.1 * (1 - k)));
      await wait(0.7);
      A.play("squeak1", { gain: 0.45, rate: 0.55, pos: [0.2, 1.5, 0] });
      const N = nails[n], from = N.position.x;
      await tween(1.4, (k) => { N.position.x = from + 0.42 * k; N.rotation.x = k * 3; });
      await fall(N);
      await ctx.say(D.NIGHT.hung[Math.min(2, n)], { hold: 4.2 });
    } });
  }

  // ---- the way into the cabinet: an arch, and behind it the room itself, with its candles burning
  const inner = cabinet(ctx, true);
  inner.group.position.set(cab.at, 0, -HALF - cab.deep - NICHE_R - 0.02);
  r.add(inner.group);
  r.offs.push(() => inner.dispose());
  r.tick((dt, w) => { inner.group.visible = w.pos.x < 7.5; if (inner.group.visible) for (const f of inner.ticks) f(dt, w); });
  for (const f of inner.near) { f.light = true; r.fires.push(f); }
  const c1 = r.sconce({ h: 0.06, rad: 0.013 }); stand(c1, cab.at - 0.95, 1.62, -HALF - 0.001);
  for (const s of [-1, 1]) { const c = curtain(s, cab.w); c.castShadow = c.receiveShadow = true; r.put(c, cab.at, 0.02, -HALF - 0.12); }
  r.solid(cab.at - cab.w / 2, cab.at + cab.w / 2, -HALF - 0.6, -HALF - 0.1);
  r.thing({ at: V(cab.at, 1.4, -HALF), label: D.NIGHT.cabinet, reach: 1.7, fn: () => ctx.go("cabinet") });

  // ---- a door for every room
  const knobs = [];
  for (const d of at) {
    const open = R.placeOpen(meta, d.id), z = d.side * HALF, fresh = meta.between?.changed?.place === d.id, rest = R.lootIn(meta, d.id).length;
    const g = r.door([d.x, z], [0, -d.side], { upside: d.id === "dining", ajar: d.id === "workshop" ? -0.3 : 0, sill: { dining: 0xff9c4a, nursery: 0xf0a060, cellar: 0x35606a, garden: 0x7f98c8, workshop: 0xffb060, study: 0xffa860, bedroom: 0xd8a070, attic: 0x9fb0d0 }[d.id] && (rest || fresh) ? { dining: 0xff9c4a, nursery: 0xf0a060, cellar: 0x35606a, garden: 0x7f98c8, workshop: 0xffb060, study: 0xffa860, bedroom: 0xd8a070, attic: 0x9fb0d0 }[d.id] : null, trim });
    if (angle(d.x)) { const p = roll(g.position.clone()); g.position.copy(p); g.quaternion.premultiply(Q.setFromAxisAngle(X, angle(d.x))); }
    r.solid(d.x - 0.5, d.x + 0.5, z - 0.05 * d.side, z + 0.3 * d.side);
    if (g.userData.light) { // something goes past behind it, now and then
      let t = rnd(3, 8);
      r.tick((dt, w) => { t -= dt; const k = t < 0.5 && t > 0 ? 1 - Math.sin((t / 0.5) * Math.PI) * 0.85 : 1; g.userData.light(k); if (t < 0) { t = rnd(6, 16); if (Math.abs(w.pos.x - d.x) < 4) A.play("step2", { gain: 0.12, low: 500, pos: [d.x, 0, z] }); } });
    }
    if (d.id === "study") for (const k of g.userData.pivot.children[0].children.slice(2)) { knobs.push(k); k.visible = open; }
    if (d.id === "cellar" && !open) wetFloor(r, d.x, z);
    r.thing({ at: V(d.x, 1.15, z), label: D.PLACES[d.id].name, reach: 1.7, fn: async () => {
      if (open) return ctx.go(d.id);
      if (R.placeOpen(meta, d.id)) return ctx.go(d.id);
      if (d.id === "study") { A.play("wooden_03", { gain: 0.3 }); return ctx.say(D.NIGHT.noKnob, { hold: 3.4 }); }
      A.play("lock", { gain: 0.35 });
      A.play("water", { gain: 0.3, low: 700, dur: 3 });
      await ctx.say(D.NIGHT.locked, { hold: 3 });
    } });
  }

  // ---- the end: the parlour, and the lamp still on
  const end = r.door([L, 0], [-1, 0], { w: 0.98, h: 2.1, trim });
  end.userData.dark.visible = false;
  const OFF = [L + 2.72, 0.4];
  let gone = false;
  r.offs.push(show(ctx.P, OFF), () => (gone = true));
  const lamp = new THREE.Object3D(); lamp.position.set(OFF[0] - 0.4, 1.35, OFF[1] - 0.1); r.add(lamp);
  const glow = { lamp, on: 0, light: true, at: V(0, 0, 0), set() {} };
  r.fires.push(glow);
  // the parlour's own door takes the place of this one, and stands open. The first time the room behind it has to be made ready:
  // until then it is shut, and then somebody opens it
  const inSight = (yes) => { ctx.P.group.visible = T.T.root.visible = yes; end.userData.pivot.visible = !yes; glow.on = yes ? 1 : 0; };
  inSight(opened);
  ctx.P.door.set(opened ? 1.35 : 0);
  const opens = async () => {
    if (opened) return;
    await wait(1.6);
    await W.readyLater([ctx.P.group, T.T.root], () => !gone);
    if (gone) return;
    // behind the shut door it is put there a thing at a time: all at once would hold everything up for a moment
    const parts = [ctx.P.group, T.T.root].flatMap((o) => o.children).filter((o) => o.visible), all = () => parts.forEach((o) => { o.visible = true; });
    parts.forEach((o) => { o.visible = false; });
    ctx.P.group.visible = T.T.root.visible = true;
    r.offs.unshift(all);
    for (const o of parts) { if (gone) return; o.visible = true; await wait(0.03); }
    if (gone) return;
    opened = true;
    inSight(true);
    A.play("creak", { gain: 0.35, rate: 0.6, pos: [L, 1, 0] });
    await tween(3.2, (k) => { if (!gone) ctx.P.door.set(1.35 * k); });
  };
  r.thing({ at: V(L, 1.2, 0), label: D.NIGHT.parlour, reach: 1.8, fn: () => ctx.go("parlour") });

  // ---- candles; they go out behind you
  for (let x = 4.3, i = 0; x < L - 0.8; x += 3.3, i++) {
    if (twist && x > T0 + 0.4 && x < T1 - 0.4) continue;
    const s = i % 2 ? 1 : -1, z = s * (HALF + 0.001), near = at.some((d) => d.side === s && Math.abs(d.x - x) < 0.85), px = near ? x + 1.1 : s < 0 && x < 5 && meta.rooms.includes("study") ? 5.12 : x;
    const g = r.sconce({ h: rnd(0.03, 0.08), rad: 0.013 });
    stand(g, px, 1.66, z, s > 0 ? Math.PI : 0);
    g.userData.x = px;
    let out = 1;
    r.tick((dt, w) => { const want = w.pos.x - px > 5.5 && meta.rooms.length > 1 ? 0 : 1; if (want !== out) { out = want; g.fire.set(want, want ? 0.6 : 0.25); if (!want) A.play("breath", { gain: 0.09, rate: 2.2, dur: 0.3, pos: [px, 1.7, z] }); } });
  }
  // ---- pictures, each a little further from straight. Once the study is there, four of them mean something
  const crooked = Math.min(0.5, 0.05 + meta.runs * 0.03), asked = meta.rooms.includes("study") && at.length > 1, others = asked ? ["isle", "dog", "magdalen", "abbey"] : ["isle", "hammer", "dog", "nightmare", "abbey", "fiddler", "magdalen", "ophelia"];
  const spots = asked ? [[at[0].x - 0.52, 1, "hammer"], [at[0].x + 0.32, 1, "ophelia"], [at[1].x - 0.62, -1, "nightmare"], [at[1].x + 0.22, -1, "fiddler"]] : [];
  for (let x = 5.0, i = 0; x < L - 1; x += 1.65, i++) {
    if (at.some((d) => Math.abs(d.x - x) < 0.95)) continue;
    const s = i % 2 ? -1 : 1;
    if (Math.abs(((x - 4.3) % 3.3)) < 0.5 && s === (Math.round((x - 4.3) / 3.3) % 2 ? 1 : -1)) continue;
    if (spots.some((q) => q[1] === s && Math.abs(q[0] - x) < 0.8) || (s > 0 && x < 5.2 && doors.length)) continue;
    const inTurn = angle(x) > 0.2 && angle(x) < 6;
    stand(painting(others[i % others.length], 0.5), x, 1.45, s * (HALF - 0.002), s > 0 ? Math.PI : 0, rnd(-1, 1) * (inTurn ? 0.9 : crooked * 0.5));
  }
  if (asked) {
    let order = [];
    const solved = ctx.has("studyKey"), all = spots.map(([x, s, id]) => {
      const nail = new THREE.Group(), hold = painting(id, id === "ophelia" ? 0.56 : 0.54);
      nail.position.set(x, 1.47, s * HALF); nail.rotation.y = s > 0 ? Math.PI : 0;
      nail.add(hold); r.add(nail);
      hold.position.z = solved ? 0.046 : 0.012; hold.rotation.y = solved ? Math.PI : 0;
      const p = { id, hold, turned: solved, x, s };
      if (!solved) p.thing = r.thing({ at: V(x, 1.47, s * (HALF - 0.04)), label: D.CLUE.turnIt, reach: 1.6, fn: () => turn_(p) });
      return p;
    });
    const turn_ = async (p) => {
      if (p.turned) return;
      p.turned = true; p.thing.hidden = true;
      order.push(p.id);
      await turnRound(p.hold, Math.PI);
      if (order.length < 4) return;
      if (order.join() === D.HUNG.order.join()) {
        await wait(0.5);
        A.play("wood_falling_01", { gain: 0.3, rate: 1.3, pos: [p.x, 1, p.s * HALF] }); A.play("metal2", { gain: 0.3, rate: 0.8, delay: 0.7, pos: [p.x, 0, p.s * HALF] });
        for (const q of all) r.drop(q.thing);
        ctx.lay(r, "studyKey", p.x, 0.012, p.s * (HALF - 0.32), { ry: 0.6, reach: 2.1, then: () => { for (const d of knobs) d.visible = true; } });
        return ctx.say(D.CLUE.knob, { hold: 3.4 });
      }
      await wait(0.9);
      order = [];
      // nobody touches them
      await Promise.all(all.map((q, i) => wait(i * 0.16).then(() => turnRound(q.hold, 0, 0.5))));
      for (const q of all) { q.turned = false; q.thing.hidden = false; }
      const lamp = r.fires.filter((f) => f.on > 0.5).sort((m, n) => m.at.distanceTo(W.camera.position) - n.at.distanceTo(W.camera.position))[0];
      lamp?.set(0, 0.2); A.play("breath", { gain: 0.16, rate: 2 }); if (lamp) wait(7).then(() => ctx.alive() && lamp.set(1, 0.8));
      await ctx.say(D.CLUE.wrong[meta.runs % 2], { hold: 3.4 });
    };
    // how often you have been here, scratched into the wall by the front door
    const n = meta.runs, marks = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.42), new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, map: W.canvasTex(620, 420, (c) => {
      c.clearRect(0, 0, 620, 420); c.lineCap = "round";
      for (let i = 0; i < n; i++) { const five = Math.floor(i / 5), k = i % 5, col = five % 4, row = Math.floor(five / 4), px = 22 + col * 150, py = 22 + row * 78, d = () => (Math.random() - 0.5) * 7;
        for (const [w, tint, off] of [[6, "rgba(20,12,8,.75)", 1.6], [3, "rgba(208,192,160,.95)", 0]]) { c.lineWidth = w; c.strokeStyle = tint; c.beginPath(); if (k < 4) { c.moveTo(px + k * 24 + d() + off, py + off); c.lineTo(px + k * 24 + d() + off, py + 54 + off); } else { c.moveTo(px - 14 + off, py + 44 + off); c.lineTo(px + 92 + off, py + 10 + off); } c.stroke(); } }
    }) }));
    marks.position.set(0.62, 1.32, -HALF + 0.002); r.add(marks);
    r.thing({ at: V(0.62, 1.32, -HALF + 0.02), label: D.CLUE.tallies, reach: 1.5, fn: () => ctx.say(D.CLUE.talliesText(n), { hold: 4 }) });
    // the door at the side, narrower than the others
    const side = r.door([SIDE, -HALF], [0, 1], { w: 0.78, h: 1.98 });
    r.solid(SIDE - 0.42, SIDE + 0.42, -HALF - 0.3, -HALF + 0.05);
    r.thing({ at: V(SIDE, 1.15, -HALF), label: D.CLUE.sideDoor, reach: 1.6, fn: () => sideDoor(ctx, r, side, V(SIDE, 0, -HALF), [0, 1]) });
  }

  // ---- what lies here
  // a commode with the tin; behind a hanging frame, a hole in the wall with the soldier in it
  const commode = r.put(model("GothicCommode_01", { h: 0.86 }), 4.55, 0, HALF - 0.27, Math.PI, true);
  const top = new THREE.Box3().setFromObject(commode).max.y;
  ctx.lay(r, "tin", 4.5, top, HALF - 0.28, { ry: 0.4 });
  Diary.bundle(ctx, r, 4.86, top, HALF - 0.3, 2.9);
  const end1 = doors.length ? at[0].x + 1.05 : 5.9;
    r.candle(4.28, top, HALF - 0.24, { h: 0.12, rad: 0.015, dish: true });
  if (ctx.left("hall").includes("knocker")) {
    const x = Math.min(L - 1.2, 3.45), z = -HALF;
    const t = ctx.lay(r, "knocker", x, 1.3, z + 0.012, { obj: Goods.good("knocker", { h: 0.24 }), reach: 1.8 });
    let n = 5;
    r.tick((dt, w) => { if (!ctx.has("knocker") && (n -= dt) < 0) { n = 9; A.knocks(3, { pos: [x, 1.4, z], gap: 0.42, gain: 0.45 }); const o = t.obj; tween(0.12, (k) => (o.position.z = z + 0.012 + 0.02 * Math.sin(k * Math.PI))); } });
  }
  if (ctx.left("hall").includes("soldier")) {
    const x = Math.min(end1, L - 0.9), g = new THREE.Group(), dark = plain(0x0a0706, { roughness: 1, side: THREE.DoubleSide });
    // the hole: bricks, a ledge, and he
    put(g, new THREE.BoxGeometry(0.34, 0.5, 0.004), plain(0x0a0706), 0, 0, 0.004);
    const fig = Goods.find("soldier", 0.27), f = painting("magdalen", 0.6), cover = new THREE.Group();
    void dark;
    f.position.y = -f.userData.size[1] / 2;
    cover.add(f);
    cover.position.set(x, 1.84, HALF - 0.012);
    cover.rotation.set(0, Math.PI, 0.16);
    g.position.set(x, 1.5, HALF); g.rotation.y = Math.PI;
    r.add(cover);
    const sill = put(g, rbox(0.36, 0.03, 0.12, 0.004), trim, 0, -0.25, 0.05);
    void sill;
    let shown = false;
    const look = r.thing({ at: V(x, 1.5, HALF - 0.05), label: "Straighten the picture", reach: 1.7, fn: async () => {
      r.drop(look);
      A.play("wooden_01", { gain: 0.35, rate: 0.8 });
      await tween(0.6, (k) => (cover.rotation.z = 0.16 * (1 - k)));
      await wait(0.5);
      // it goes on turning, and then it falls
      await tween(0.7, (k) => (cover.rotation.z = -0.5 * k * k), (k) => k);
      r.add(g);
      shown = true;
      const y = cover.position.y;
      await tween(0.42, (k) => { cover.position.y = y - (y - 0.62) * k * k; cover.position.z = HALF - 0.012 - 0.12 * k; cover.rotation.z = -0.5 - 0.9 * k; }, (k) => k);
      A.play("woodhit4", { gain: 0.4 });
      cover.position.y = 0.42; cover.rotation.x = 0.35;
      ctx.lay(r, "soldier", x, 1.265, HALF - 0.055, { obj: fig, ry: Math.PI, reach: 1.9 });
      if (shown) r.fires.length;
    } });
  }
  // the coat with the deep pockets hangs where there was nothing; other small things lie on the commode
  for (const d of meta.drift.filter((d) => d.place === "hall")) {
    if (d.id === "jewel2") ctx.lay(r, d.id, L - 1.6, 0.62, -HALF + 0.13, { reach: 1.8 });
    else ctx.lay(r, d.id, 4.7, top, HALF - 0.16, { ry: Math.PI });
  }

  r.lights(4, { power: 3.4, dist: 7 });
  motes(r, [0.4, Math.min(L, 12), 0.4, 2.4, -0.9, 0.9], 150);
  r.air = { glow: 6.5, hemi: 0.8, density: 0.075 };
  r.start = (from) => {
    if (from === "parlour") return { x: L - 0.95, z: 0, yaw: Math.PI / 2 };
    if (from === "cabinet") return { x: cab.at, z: 0.1, yaw: Math.PI };
    const d = at.find((q) => q.id === from);
    if (d) return { x: d.x, z: d.side * (HALF - 0.55), yaw: d.side > 0 ? 0 : Math.PI };
    return { x: 0.95, z: 0.1, yaw: -Math.PI / 2 };
  };
  r.enter = () => { opens(); };
  // something that is only ever at the far end, and only while you don't walk towards it
  if (meta.runs >= 3) {
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.9), new THREE.MeshBasicMaterial({ map: shadow(), transparent: true, depthWrite: false, fog: false }));
    shade.rotation.y = -Math.PI / 2; shade.position.set(L - 0.25, 0.96, -0.2); r.add(shade);
    let gone = false;
    r.tick((dt, w) => { if (gone) return; const d = L - w.pos.x; shade.visible = d > 6; if (d < 7) { gone = true; shade.removeFromParent(); A.play("doorclose", { gain: 0.25, pos: [L, 1, 0] }); } });
  }
  void seen;
  r.length = L;
  return r;
}
let shadowTex = null;
const shadow = () => (shadowTex ??= W.canvasTex(128, 400, (x) => { x.clearRect(0, 0, 128, 400); x.filter = "blur(7px)"; x.fillStyle = "rgba(0,0,0,.93)"; x.beginPath(); x.ellipse(64, 52, 19, 27, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(52, 70); x.bezierCurveTo(12, 96, 22, 190, 26, 270); x.lineTo(36, 396); x.lineTo(92, 396); x.lineTo(102, 270); x.bezierCurveTo(106, 190, 116, 96, 76, 70); x.fill(); }));
function wetFloor(r, x, z) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.75, 60), new THREE.MeshPhysicalMaterial({ color: 0x0a0d0d, roughness: 0.05, transparent: true, opacity: 0.6, clearcoat: 1 }));
  const p = m.geometry.attributes.position; for (let i = 1; i < p.count; i++) { const a = (i / 60) * Math.PI * 2, k = 0.75 + 0.18 * Math.sin(a * 3 + 1) + 0.09 * Math.sin(a * 7); p.setXY(i, p.getX(i) * k, p.getY(i) * k); }
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.011, z - Math.sign(z) * 0.35); r.add(m);
}

// ---------- the cabinet ----------
/** One half of a pair of curtains, tied back; w: how wide the way between the walls is. */
const curtain = (s, w) => { const geo = new THREE.PlaneGeometry(0.5, 2.1, 150, 40), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 0.5 + 0.5, v = p.getY(i) / 2.1 + 0.5, pinch = 0.45 + 0.55 * Math.abs(v - 0.45) ** 0.8 * 1.6; p.setXYZ(i, s * (w / 2 - u * 0.42 * Math.min(1, pinch)), v * 2.08, 0.03 * Math.sin(u * 30 + v * 1.5) + 0.012 * Math.sin(u * 67 + v * 4)); } geo.computeVertexNormals(); return new THREE.Mesh(geo, plain(0x3a0e10, { roughness: 1, side: THREE.DoubleSide })); };
/** A round room of niches: a statue in each that is yours, a ring in the dust in each that isn't. On its table: the three that come to the next game. seenOnly: as it is seen from the hall. */
export function cabinet(ctx, seenOnly = false) {
  const { meta } = ctx, r = room({ H: 3.3 }), N = D.NICHES.length + 1, RAD = NICHE_R, wide = 2 * RAD * Math.tan(Math.PI / N), trim = wood(0x5a3d28), face = wood(0x37443c); // painted, a long time ago
  const owned = R.statuesOf(meta), three = [...R.bringing(meta)], niche = {}, half = wide / 2, NW = 0.24, y0 = 1.02, y1 = 1.56, deep = 0.3;
  // one side of the room: a panel with an arched niche, made once
  const shape = new THREE.Shape([[-half, 0], [half, 0], [half, 3.3], [-half, 3.3]].map((p) => new THREE.Vector2(...p))), hole = new THREE.Path();
  hole.moveTo(-NW, y0); hole.lineTo(NW, y0); hole.lineTo(NW, y1); hole.absarc(0, y1, NW, 0, Math.PI, false); hole.lineTo(-NW, y0);
  shape.holes.push(hole);
  const panel = new THREE.ShapeGeometry(shape, 24), uv = panel.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.8, uv.getY(i) * 0.8);
  // the inside of the niche: half a cylinder, closed above by a quarter of a ball
  const shaft = new THREE.CylinderGeometry(NW, NW, y1 - y0, 40, 1, true, Math.PI / 2, Math.PI).scale(1, 1, deep / NW).translate(0, (y0 + y1) / 2, 0), dome = new THREE.SphereGeometry(NW, 40, 20, Math.PI, Math.PI, 0, Math.PI / 2).scale(1, 1, deep / NW).translate(0, y1, 0);
  const arch = []; for (let i = 0; i <= 24; i++) { const a = Math.PI * (1 - i / 24); arch.push([Math.cos(a) * (NW + 0.02), y1 + Math.sin(a) * (NW + 0.02), 0.012]); }
  const frame = sweep([[-NW - 0.02, y0, 0.012], [-NW - 0.02, (y0 + y1) / 2, 0.012], ...arch, [NW + 0.02, (y0 + y1) / 2, 0.012], [NW + 0.02, y0, 0.012]], (t, a) => 0.017 + 0.005 * Math.cos(a * 3), { seg: 160, sides: 18 });
  const inside = surface("worn_plaster_wall", 0x6d5a4a).clone(); inside.side = THREE.DoubleSide; inside.emissive = new THREE.Color(0x2c1608);
  const sill = rbox(2 * NW + 0.14, 0.035, 0.12, 0.008, 5), floor = new THREE.CircleGeometry(NW, 40, 0, Math.PI).rotateX(-Math.PI / 2).scale(1, 1, deep / NW).translate(0, y0 + 0.001, 0);
  const pil = rbox(0.09, 3.3, 0.05, 0.012, 4);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, g = new THREE.Group();
    g.position.set(Math.sin(a) * RAD, 0, Math.cos(a) * RAD);
    g.rotation.y = a + Math.PI;
    r.add(g);
    put(g, pil, trim, half, 1.65, 0.015).castShadow = false;
    if (i === 0) { // the way you came
      const lintel = put(g, new THREE.BoxGeometry(wide, 1.16, 0.1), face, 0, 2.72, -0.02); lintel.castShadow = false;
      continue;
    }
    const m = put(g, panel, face); m.castShadow = false;
    put(g, shaft, inside).castShadow = false; put(g, dome, inside).castShadow = false; put(g, floor, inside).castShadow = false;
    put(g, frame, trim); put(g, sill, trim, 0, y0 - 0.018, 0.035);
    const role = D.NICHES[i - 1], here = owned.includes(role), pos = V(0, y0 + 0.2, -0.06);
    g.updateMatrixWorld(true);
    const world = g.localToWorld(pos.clone());
    if (here) {
      const f = M.figure(role, { h: 0.4, base: "disc", finish: "oak" }), six = D.BRING.includes(role), size = new THREE.Box3().setFromObject(f).getSize(V(0, 0, 0)), nook = { g, f, y: y0 + 0.002, wide: Math.max(size.x, size.z) };
      niche[role] = nook;
      f.position.set(0, nook.y, -0.1); g.add(f);
      const c = r.candle(NW * 0.72, y0, 0.02, { h: rnd(0.02, 0.06), rad: 0.011, size: 0.036, parent: g });
      void c;
      const shine = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.8), new THREE.MeshBasicMaterial({ color: 0xc46a20, map: glowTex(), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
      shine.position.set(0.02, y0 + 0.24, -0.2); g.add(shine);
      const seed = i * 7; r.tick(() => { shine.material.opacity = 0.75 + (G.reducedFlicker ? 0 : 0.07 * Math.sin(G.time * 7 + seed) + 0.04 * Math.sin(G.time * 17 + seed)); });
      // one of the six that isn't on the table can be placed there, instead of one of the three. An empty niche only has the name of whose it is
      r.thing({ at: world, label: D.ROLES[role].name, get mute() { return three.includes(role); }, reach: 2, fn: async () => {
        if (three.includes(role)) return;
        let out = null;
        await ctx.lift(f, { ...aboutRole(role), note: six ? D.NIGHT.stays : D.NIGHT.guest, statue: true,
          act: six ? [D.NIGHT.place, null, { title: D.NIGHT.which, options: three.map((id) => [D.ROLES[id].name, () => (out = id)]) }] : null });
        if (out && ctx.alive()) await exchange(role, out);
      } });
    } else {
      const dust = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ring(), transparent: true, depthWrite: false, opacity: 0.5 }));
      dust.position.set(0, y0 + 0.004, -0.1); g.add(dust);
      r.thing({ at: world, label: "?", reach: 1.6, fn: () => ctx.say(D.NIGHT.ring, { hold: 3 }) });
    }
  }
  // round walls to walk against: a ring of posts is enough
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2 + 0.08; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.16) r.post(Math.sin(a) * (RAD + 0.32), Math.cos(a) * (RAD + 0.32), 0.36); }
  r.post(0, RAD + 0.75, 0.35);
  const ground = new THREE.CircleGeometry(RAD + 0.4, 60).rotateX(-Math.PI / 2), guv = ground.attributes.uv; for (let i = 0; i < guv.count; i++) guv.setXY(i, guv.getX(i) * 3, guv.getY(i) * 3);
  put(r.group, ground, surface("wood_floor_worn", 0x8a7464)).castShadow = false;
  // a ceiling that goes up out of the light
  const vault = new THREE.Mesh(new THREE.CylinderGeometry(0.5, RAD + 0.06, 2.6, N, 1, true, Math.PI / N).translate(0, 4.6, 0), new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 1, side: THREE.BackSide }));
  r.add(vault);
  put(r.group, new THREE.TorusGeometry(RAD + 0.02, 0.05, 14, N, Math.PI * 2).rotateX(Math.PI / 2).rotateY(Math.PI / N + Math.PI / 2), trim, 0, 3.28, 0);
  // the table in the middle, and on hangers what has no hook yet. The rest of what you found stands in the parlour
  const table = model("round_wooden_table_01", { h: 0.78 });
  r.put(table, 0, 0, 0); r.post(0, 0, 0.6);
  const tb = new THREE.Box3().setFromObject(table), top = tb.max.y, big = Math.min(0.62, (tb.max.x - tb.min.x) / 2 - 0.09);
  const cloth = put(r.group, new THREE.CircleGeometry(big + 0.02, 90).rotateX(-Math.PI / 2), plain(0x2c0c0d, { roughness: 1 }), 0, top + 0.002, 0); cloth.castShadow = false;
  if (!seenOnly) Object.keys(meta.found).filter((id) => ["ines", "jewel2", "tobias"].includes(id) && !meta.hung.includes(id)).forEach((id, i) => { const o = Goods.find(id); r.put(o, 0.95 + 0.5 * i, id === "ines" ? 0 : 0.4, RAD - 0.35 - 0.3 * i, Math.PI); });
  const chand = [0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2; return r.candle(Math.sin(a) * 0.12, top, Math.cos(a) * 0.12, { h: 0.12 + (i % 3) * 0.05, rad: 0.014, light: i === 0 }); });
  r.near = [chand[0], chand[3]]; // whose light falls out into the hall
  // the three that come with you stand on the table, towards the way in. Another takes the place of one of them, and that one is back in its niche before you have looked up
  const spots = [[-0.27, 0.14], [0, 0.3], [0.27, 0.14]];
  const settle = (role, i) => { const { f, wide } = niche[role]; r.add(f); f.scale.setScalar(Math.min(0.55, 0.17 / wide)); f.position.set(spots[i][0], top + 0.004, spots[i][1]); f.rotation.set(0, 0, 0); };
  if (seenOnly) return r; // from the hall: everybody in the niches, and an empty table
  three.forEach(settle);
  async function exchange(role, out) {
    const i = three.indexOf(out), { g, f, y } = niche[out];
    if (!R.bring(meta, role, out)) return;
    ctx.commit();
    ctx.walk.on = false;
    await ctx.fade(1, 0.16);
    if (!ctx.alive()) return;
    three[i] = role;
    g.add(f); f.scale.setScalar(1); f.position.set(0, y, -0.1); f.rotation.set(0, 0, 0);
    settle(role, i);
    A.play("woodhit1", { gain: 0.35, rate: 0.85 }); A.play("woodhit3", { gain: 0.16, rate: 0.7, delay: 0.45 });
    await ctx.fade(0, 0.5);
    if (ctx.alive()) ctx.walk.on = true;
  }
  spots.forEach(([x, z], i) => r.thing({ at: V(x, top + 0.1, z), reach: 1.7, get label() { return D.ROLES[three[i]].name; }, fn: () => ctx.lift(niche[three[i]].f, { ...aboutRole(three[i]), note: D.NIGHT.brought, statue: true }) }));
  r.enter = () => { if (R.hint(meta, "three")) { ctx.commit(); ctx.say(D.NIGHT.three, { hold: 4.5 }); } };
  // the way back: the hall through the curtains
  for (const s of [-1, 1]) { const c = curtain(s, wide); r.put(c, 0, 0.02, RAD + 0.12); }
  const z = RAD + 0.3, low = LOW(), paper = PAPER(), far = z + 2 * HALF;
  r.wall([2.2, far], [-1, 0], [0, -1], 4.4, { low, paper, trim, solid: false, top: null });
  r.strip([-2.2, z - 0.4], [1, 0], [0, 1], [[-0.001, 2 * HALF + 0.4], [-0.001, 0]], surface("wood_floor_worn", 0x9a8474), [[0, 4.4]], { tile: 1.7 });
  r.strip([-2.2, z + HALF - 0.42], [1, 0], [0, 1], [[0.006, 0.84], [0.006, 0]], runner(), [[0, 4.4]], { tile: 0.84 });
  const pic = painting("isle", 0.5); r.put(pic, 0.12, 1.5, far - 0.002, Math.PI);
  r.put(r.sconce({ h: 0.06, rad: 0.013 }), -0.3, 1.62, far, Math.PI);
  // its light on the paper, seen from in here
  const lit = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: 0xa8662c, map: glowTex(), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  lit.position.set(-0.1, 1.55, far - 0.06); r.add(lit);
  r.thing({ at: V(0, 1.3, RAD), label: D.NIGHT.back, reach: 1.5, fn: () => ctx.go("hall", "cabinet") });
  r.lights(4, { power: 5.5, dist: 6 });
  motes(r, [-2, 2, 0.6, 3, -2, 2], 120);
  r.air = { glow: 5, hemi: 2.4, hemiColor: 0x6a5140, density: 0.03 };
  r.start = () => ({ x: 0, z: RAD - 0.75, yaw: 0 });
  r.sound = { rain: 0.05, dull: true };
  return r;
}
let glowMap = null;
const glowTex = () => (glowMap ??= W.canvasTex(128, 128, (x) => { x.fillStyle = "#000"; x.fillRect(0, 0, 128, 128); const g = x.createRadialGradient(64, 88, 0, 64, 70, 62); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(255,255,255,${((1 - i / 10) ** 1.8).toFixed(3)})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));
let ringTex = null;
const ring = () => (ringTex ??= W.canvasTex(128, 128, (x) => { x.clearRect(0, 0, 128, 128); const g = x.createRadialGradient(64, 64, 30, 64, 64, 63); g.addColorStop(0, "rgba(190,170,140,0)"); g.addColorStop(0.18, "rgba(190,170,140,.75)"); g.addColorStop(1, "rgba(190,170,140,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));
void U; void G;
