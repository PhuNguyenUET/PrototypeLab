// The fight: two rows each on the carved arena, drag or click to place, click for orders, a red thread to aim.
// The rules hand back events; this plays them one after another. Figures never move on their own.
import * as W from "./world.js";
import * as Blood from "./blood.js";
import { shatter } from "./shatter.js";
import * as M from "./minis.js";
import * as Relics from "./relics.js";
import * as A from "./audio.js";
import * as U from "./ui.js";
import * as T from "./table.js";
import * as Pocket from "./pocket.js";
import * as Keep from "./keep.js";
import { flame } from "./stage.js";
import { candle as waxCandle } from "./things.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import * as Mood from "./mood.js";
import * as Bot from "./bot.js";
import * as Clearing from "./clearing.js";
import * as Her from "./her.js";
import { reach } from "./reach.js";
import { linesNode, linesFor, brewTip } from "./cards.js";
import { said } from "./lines.js";
import { shake } from "./stage.js";

const { THREE, G, mesh, tween, wait } = W;
const Y = T.BOARD_Y;
const Z = { foe: { back: M.ROW_Z.foeBack, front: M.ROW_Z.foeFront }, you: { front: M.ROW_Z.front, back: M.ROW_Z.back } };
const rowZ = (side, row) => Z[side][row] * T.SIDE * M.ARENA_Z * (side === "you" ? (row === "front" ? 1.2 : 1.1) : 1);
const GAP = 0.215;

let F = null; // the fight being shown
const run = () => T.run();
const unit = (key) => F?.units.get(key);
const living = (side) => [...F.units.values()].filter((u) => u.side === side && !u.dead);
const beat = (s) => wait(F?.fast ? s * 0.25 : s);
const move = (dur, fn, curve) => tween(F?.fast ? dur * 0.45 : dur, fn, curve);

// ---------- units ----------
function makeUnit(side, key, info) {
  const g = new THREE.Group();
  let fig, name, h, def = null;
  if (side === "you") {
    const p = run().pieces[key];
    name = D.ROLES[key].name;
    h = 0.148;
    fig = M.figure(key, { h, finish: "oak", head: p.head, turned: p.turned, back: p.back });
  } else {
    def = info.type === "piece" ? { ...D.ROLES[info.pid], h: 1, text: "You know this one.", raised: true } : D.ENEMIES[info.type];
    name = def.name;
    if (info.flags?.copy) { def.trait = "copy"; def.text = D.TEXT.copy; name = D.TEXT.copied.replace("{name}", def.name.replace(/^The /, "")); }
    h = 0.25 * (def.h || 1);
    fig = info.type === "host3" && Her.ready() && !G.auto ? Her.figure(h) : def.raised ? M.figure(info.pid, { h: 0.148, finish: "ebony" }) : M.figure(def.model || info.type, { h, finish: def.finish || (def.kind === "paint" ? "paint" : "stone"), base: def.kind === "paint" ? "disc" : null });
    if (def.raised) h = 0.148;
  }
  g.add(fig);
  h = fig.userData.her ? h : new THREE.Box3().setFromObject(fig).max.y; // what is really seen, for the tags
  const u = { key, side, g, fig, name, def, h, type: info?.type, hp: 0, max: 1, guard: 0, st: {}, row: "front", acted: false, dead: false, intent: null, turnSign: 1 };
  u.hit = T.pickable(g, { r: Math.min(0.085, h * 0.36), h: h * 1.05, kind: side === "you" ? "piece" : "foe", key });
  F.group.add(g);
  F.units.set(key, u);
  return u;
}
/** Read everything from the rules (after an action, or on entering). */
function sync() {
  const f = run().fight;
  if (!f) return;
  for (const [id, q] of Object.entries(f.pieces)) {
    const u = unit(id) || makeUnit("you", id), p = run().pieces[id];
    Object.assign(u, { hp: p.hp, max: p.max, guard: q.guard, st: { ...q.st }, row: q.row, acted: !!(f.ringing && q.acted), swallowed: !!q.swallowed, cds: q.cds });
    setCaptive(u, !!q.captive);
    setStrings(u, !!(q.st.strings || q.hers));
    u.hers = !!q.hers;
  }
  for (const e of f.foes) {
    const u = unit(e.key) || makeUnit("foe", e.key, e);
    Object.assign(u, { hp: e.hp, max: e.max, guard: e.guard, st: { ...e.st }, row: e.row, intent: R.intentOf(run(), e) });
  }
  syncWaiting();
}
/** The one they are holding stands on their side, turned away, with a red cord round it. */
function setCaptive(u, on) {
  if (!!u.captive === on) return;
  u.captive = on;
  if (on) {
    u.cord = new THREE.Group();
    const red = new THREE.MeshStandardMaterial({ color: 0x8c1a10, emissive: 0x3a0603, roughness: 0.8 });
    for (const [y, r] of [[0.04, 0.036], [0.055, 0.033], [0.07, 0.031]]) { const t = mesh(new THREE.TorusGeometry(r, 0.0025, 6, 24), red, 0, y, 0, false); t.rotation.x = Math.PI / 2 + 0.14; u.cord.add(t); }
    u.g.add(u.cord);
  } else { u.cord?.removeFromParent(); u.cord = null; u.placed = true; }
}
/** Whoever is on her strings, or hers: threads go up from it into the dark, and it doesn't quite stand by itself. */
function setStrings(u, on) {
  if (!!u.strings === on) return;
  if (!on) { u.strings.removeFromParent(); u.strings = null; u.fig.rotation.z = 0; return; }
  u.strings = new THREE.Group();
  const geo = new THREE.CylinderGeometry(0.0009, 0.0009, 0.75, 6, 8, true).translate(0, 0.375, 0), p = geo.attributes.position, c = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) c.set([1, 1, 1, Math.max(0, 1 - p.getY(i) / 0.7) ** 1.3], i * 4);
  geo.setAttribute("color", new THREE.BufferAttribute(c, 4));
  const mat = new THREE.MeshBasicMaterial({ color: 0xc02a1c, vertexColors: true, transparent: true, depthWrite: false });
  for (const [x, y, z] of [[-0.03, 0.62, 0.006], [0.03, 0.62, 0.006], [0, 0.97, 0], [-0.012, 0.3, 0.012]]) { const m = new THREE.Mesh(geo, mat); m.position.set(x, u.h * y, z); m.userData.x = x; u.strings.add(m); }
  u.g.add(u.strings);
}
/** The statue she sits in: the more it has lost, the higher the cracks go. */
function crack(u) {
  if (G.auto || !/^host2?$/.test(u.type) || !u.fig.userData.mats) return;
  const k = 1 - u.hp / u.max, d = u.type === "host" ? 0.1 * k : 0.1 + 0.2 * k;
  for (const m of u.fig.userData.mats) { const x = m.userData.u; x.uFoot.value = Y; x.uTall.value = u.h; x.uDust.value = d; }
}
/** The next group of a waves fight stands at the far edge, in the dark. */
function syncWaiting() {
  const next = run().fight?.waves?.[0] || [], key = `${run().fight?.waves?.length}:${next}`;
  if (F.waitingKey === key) return;
  F.waitingKey = key;
  F.waiting?.removeFromParent();
  F.waiting = new THREE.Group();
  next.forEach((type, i) => {
    const def = D.ENEMIES[type], fig = M.figure(def.model || type, { h: 0.2 * (def.h || 1), finish: "stone", base: null, shadow: false, tint: 0x3a342c });
    fig.position.set((i - (next.length - 1) / 2) * 0.17 + 0.03, T.TOP, -0.47);
    F.waiting.add(fig);
  });
  F.group.add(F.waiting);
}
/** A candle that burns down, one mark for each turn still to be held. The lit row, and the number of the rule. */
function syncRule() {
  const f = run().fight;
  if (!f) return;
  const left = f.hold ? Math.max(0, f.hold - f.turn + 1) : 0;
  if (f.hold && F.candleLeft !== left) {
    F.candleLeft = left;
    F.candle?.userData.fire.userData.stop();
    F.candle?.removeFromParent();
    const fire = flame(0, 0, 0, 0.036, 0.6, true);
    F.candle = waxCandle(0.0195, fire, { dish: false });
    F.candle.userData.fire = fire;
    const h = 0.022 * left + 0.008;
    F.candle.userData.set(h);
    for (let i = 1; i < left; i++) { const t = mesh(new THREE.TorusGeometry(0.0205, 0.0015, 14, 72), W.plain(0x5a1710), 0, 0.022 * i + 0.008, 0, false); t.rotation.x = Math.PI / 2; F.candle.add(t); }
    F.candle.position.set(0.53, T.TOP, -0.13);
    F.group.add(F.candle);
    // pointing at the candle says what it is for
    T.unpickable(F.candleHit);
    F.candleHit = T.pickable(F.candle, { r: 0.04, h: h + 0.05, kind: "candle" });
  }
  // the rows that a plan names are lit: get out of it
  const named = new Set(f.foes.filter((e) => !e.hidden && !e.st.held).flatMap((e) => e.plan.filter((m) => m.k === "row" || m.k === "snare").map((m) => m.row)));
  for (const [row, m] of Object.entries(F.lit)) m.visible = named.has(row);
  // the lamp sinks when a fight goes on too long, and is almost out in the dark
  W.lights.level = f.rule === "dark" ? 0.4 : f.turn >= D.LATE ? Math.max(0.45, 1 - (f.turn - D.LATE + 1) * 0.12) : 1;
  ruleIcon(f);
}
function ruleIcon(f) {
  const rule = D.RULE_TEXT[f.rule];
  let n = f.rule === "waves" ? f.waves.length : f.rule === "hold" ? Math.max(0, f.hold - f.turn + 1) : f.rule === "twins" ? Math.round(D.TRAITS.twinHp * 100) : f.rule === "dark" ? f.foes.filter((e) => !e.hidden).length : 0;
  if (f.rule === "captive") { const k = f.captive && f.foes.find((e) => e.key === f.keeper); n = k ? k.hp - Math.floor((k.max * 2) / 3) : 0; }
  const show = rule && !(f.rule === "captive" && !f.captive);
  const key = show ? f.rule + n : "";
  if (F.ruleKey === key && (!key || F.ruleEl?.isConnected)) return;
  F.ruleKey = key;
  F.ruleEl?.remove();
  F.goal = null;
  if (!show) return;
  const b = U.button("", null, "rule"), text = rule.text.replace("{n}", n).replace("{end}", f.hold), words = U.el("span", "rule__words");
  const [at, of] = f.rule === "waves" ? R.waveAt(f) : [0, 0];
  const left = ((n === 1 && rule.one) || (n === 0 && rule.none) || rule.left || "").replace("{n}", n).replace("{at}", at).replace("{of}", of);
  words.append(U.el("b", "", rule.goal));
  if (left) words.append(U.el("span", "rule__left", left));
  if (of) { const row = U.el("span", "rule__waves"); for (let i = 1; i <= of; i++) row.append(U.el("i", i < at ? "past" : i === at ? "now" : "")); words.lastChild.append(row); }
  b.append(U.ico(rule.icon), words);
  b.setAttribute("aria-label", `${rule.goal}. ${left}. ${text}`);
  F.goal = { say: () => [U.el("strong", "", rule.goal), ...(left ? [U.el("p", "", left)] : []), U.el("p", "", text)] };
  U.tipped(b, () => F.goal.say());
  F.ruleEl = b;
  U.layers.screen.append(b);
}
/** What the turn's die says, on a tag that stands by it. big: it has only just been read. */
function dieTag(big) {
  const fight = run().fight, box = U.el("div", "dietag" + (big ? " dietag--told" : ""));
  box.append(U.el("span", "paper dietag__value", "+" + fight.die));
  for (const [from, x] of Object.entries(fight.extra)) { const tag = U.el("span", "dietag__bonus"); tag.append(`+${x.value}`, U.ico(from === "milktooth" ? "sword" : "shield")); box.append(tag); }
  U.pin("die", T.turnDieAt, box, { fixed: true });
}
/** The bell has been rung and the die goes by itself: one throw, and its number counts for every order. */
async function cast() {
  const r = run(), f = F, gen = G.gen, gone = () => gen !== G.gen || F !== f || !r.fight;
  if (r.fight.die !== null) { if (!f.told) { await T.keepDie(r.fight.die, Object.values(r.fight.extra), true); dieTag(); f.told = true; } return; }
  if (!r.fight.queue.length) return;
  if (!G.auto) { await beat(0.35); if (gone()) return; } // the bell is still ringing
  T.T.pace = 1;
  R.throwTurn(r);
  T.T.ctx.commit();
  await T.throwDie(r.fight.die, { extra: Object.values(r.fight.extra) });
  if (gone()) return;
  f.told = true;
  dieTag(true);
  // every order takes the number up
  sync();
  refresh();
  U.root.classList.add("ui--told");
  wait(0.5).then(() => U.root.classList.remove("ui--told"));
  for (const u of living("you")) if (R.orderOf(r, u.key)) u.fig.userData.glow(0xffa850, 0.3);
  await beat(0.75);
  if (gone()) return;
  await T.keepDie(r.fight.die, Object.values(r.fight.extra));
}

// ---------- sums ----------
/** "5 + 3", with a Breath held or an Inhaler as ×2 and Sharp after it. */
const sumText = (a) => (!a.needs ? "" : !a.known ? `${a.base} + ` : `${a.base} + ${a.die}${a.extra ? " + " + a.extra : ""}${a.mult > 1 ? " ×" + a.mult : ""}${a.sharp ? " +" + a.sharp : ""}`);
const sumSay = (a) => (!a.needs ? "" : a.known ? `, ${a.value}, that is ${sumText(a)}` : `, ${a.min} to ${a.max}, that is ${a.base} and the die`);
/** The number of an order, large, and what it is made of under it. Until the throw: from the least to the most. */
const shownOf = (a) => (a.min === a.max ? a.min : `${a.min}–${a.max}`);
const linesOf = (a, pid) => linesFor(run().pieces[pid], a.id, shownOf(a));
function sumNode(a, cls) {
  const box = U.el("span", cls);
  if (!a.needs) return box;
  box.append(U.el("b", "", a.known ? a.value : `${a.min}–${a.max}`));
  const sum = U.el("small", "", sumText(a));
  if (!a.known) sum.append(U.ico("die"), ...(a.extraDie ? [" + ", U.ico(a.extraDie === 4 ? "d4" : "die"), `d${a.extraDie}`] : []), `${a.mult > 1 ? " ×" + a.mult : ""}${a.sharp ? " +" + a.sharp : ""}`);
  box.append(sum);
  return box;
}
function nails(n) {
  const box = U.el("span", "orb__nails");
  for (let i = 0; i < n; i++) box.append(U.el("i"));
  return box;
}
const slowNode = (a) => (a.slow ? U.ico("slow", "orb__slow") : "");
/** What a line is for: red deals damage, green heals, blue is any other help for one of yours, purple only leaves something bad on them. */
const toneOf = (id, target) => {
  const s = D.SKILLS[id], any = (k) => s?.ops.some((o) => o[k]);
  return s?.target === "ally" || unit(target)?.side === "you" ? (any("heal") ? "heal" : "help") : s && !any("dmg") ? "curse" : "hit";
};
const GLOW = { hit: 0xb02818, heal: 0x2f9a34, help: 0x2a62c8, curse: 0x7a2fc0 };
/** Whom an order without a target goes to: the figures, and what for. */
function reaches(u, id) {
  const out = new Map();
  for (const o of D.SKILLS[id]?.ops || []) {
    const foes = o.dmg || o.to === "enemies", who = living(foes ? "foe" : "you").filter((v) => v !== u && !v.captive && !v.swallowed);
    for (const v of ["all", "others", "enemies"].includes(o.to) ? who : ["front", "back"].includes(o.to) ? who.filter((w) => w.row === o.to) : []) out.set(v, toneOf(id, v.key));
  }
  return out;
}

// ---------- places ----------
function slot(u) {
  if (u.captive) return new THREE.Vector3(-0.36, Y, rowZ("foe", "back"));
  const rowOf = (row) => living(u.side).filter((v) => v.row === row && !v.captive);
  const list = rowOf(u.row), i = list.indexOf(u), n = list.length;
  const other = rowOf(u.row === "front" ? "back" : "front").length;
  // the two rows of a side stand in each other's gaps
  const shift = other && other % 2 === n % 2 ? (u.row === "front" ? -0.25 : 0.25) * GAP : 0;
  // your pieces stand a little to the left, so that nobody hides straight behind them
  return new THREE.Vector3((i - (n - 1) / 2) * GAP + shift + (u.side === "you" ? -0.045 : 0.025), Y + (u.swallowed ? -0.3 : 0), rowZ(u.side, u.row));
}
const restYaw = (u, x) => (u.captive ? Math.PI : u.side === "you" ? (x > 0.01 ? -0.42 : 0.42) * u.turnSign : -x * 0.7);
function layout(dur = 0.3) {
  const moves = [];
  for (const u of F.units.values()) {
    if (u.dead || u === F.drag?.u) continue;
    const to = slot(u);
    if (F.lifted === u) to.y += 0.04;
    else if (F.acting === u) { to.y += 0.012; to.z -= 0.03; }
    const from = u.g.position.clone(), yaw0 = u.fig.rotation.y, yaw1 = restYaw(u, to.x) + (u.bend || 0);
    if (from.distanceTo(to) < 0.001 && Math.abs(yaw0 - yaw1) < 0.01) continue;
    if (!u.placed || !dur) { u.g.position.copy(to); u.fig.rotation.y = yaw1; u.placed = true; continue; }
    // carried in a low arc, leaning a little into the way it goes, and set down upright
    const dx = to.x - from.x, dz = to.z - from.z, far = Math.hypot(dx, dz), arc = far > 0.03 ? Math.min(0.05, far * 0.22) : 0, turn = (u.turn = (u.turn || 0) + 1);
    moves.push(move(dur * (1 + Math.min(0.6, far * 1.5)), (k) => {
      if (u.turn !== turn) return;
      const s = Math.sin(k * Math.PI);
      u.g.position.lerpVectors(from, to, k);
      u.g.position.y += arc * s;
      u.g.rotation.x = dz * s * 0.9;
      u.g.rotation.z = -dx * s * 0.9;
      u.fig.rotation.y = yaw0 + (yaw1 - yaw0) * k;
    }));
  }
  return Promise.all(moves);
}

// ---------- tags ----------
const CHIP = { snare: "dmg", strings: "curse", possess: "curse", backwards: "curse", vow: "curse", crowd: "dmg", clock: "dmg", sword: "dmg", far: "dmg", "sword-all": "dmg", "sword-row": "dmg", shield: "guard", shields: "guard", "shield-wall": "guard", ward: "guard", rot: "curse", cracked: "curse", dull: "curse", nail: "curse", hold: "curse", strip: "curse", swallow: "curse", skull: "curse", heal: "heal", sharp: "heal" };
const { fact } = U;
const NO_NUMBER = ["backwards", "silence", "peace", "held", "hidden", "focus", "wall"];
const statusFact = (k, n) => fact(D.STATUS[k].icon, D.STATUS[k].name, D.STATUS[k].text, NO_NUMBER.includes(k) ? undefined : n);
/** What it means to do. Each sign can be pointed at: what it is, and what the statuses it brings do. */
function intentNode(u) {
  const box = U.el("div", "intent" + (F.aim ? " intent--off" : ""));
  for (const i of u.intent?.icons || []) {
    const chip = U.el("span", "chip chip--" + (i.tag === "break" ? "break" : CHIP[i.icon] || "other"));
    chip.append(U.ico(i.icon));
    if (i.n !== undefined) chip.append(U.el("b", "", i.n));
    if (i.x) chip.append(U.el("small", "", "×" + i.x));
    // what comes with a blow
    if (i.st && ["dmg"].includes(CHIP[i.icon])) chip.append(U.ico(D.STATUS[i.st[0]].icon, "chip__with"));
    if (i.shift) chip.append(U.ico("shift", "chip__with"));
    if (i.tag === "fuse") chip.classList.add("chip--fuse");
    U.tipped(chip, () => [U.el("strong", "", i.name), i.text]);
    box.append(chip);
  }
  // its passive shows as an icon; the Angel's eye brightens while something is aimed at it
  const own = D.PASSIVES[u.def?.trait];
  if (own) {
    const chip = U.el("span", "chip chip--trait");
    chip.append(U.ico(own.icon));
    if (u.def.trait === "watched" && run().fight?.queue.some((o) => o.target === u.key)) chip.classList.add("chip--on");
    U.tipped(chip, () => [U.el("strong", "", own.name), U.el("p", "tip__flavour", "Passive"), own.text]);
    box.prepend(chip);
  }
  box.setAttribute("aria-label", u.intent?.text || "");
  return box;
}
function barNode(u, preview) {
  const box = U.el("div", "unit unit--" + u.side + (u.acted ? " unit--acted" : ""));
  if (u.side === "you") {
    const name = U.el("div", "unit__name", u.name.replace(/^The /, "")), o = R.orderOf(run(), u.key);
    if (o && run().fight.pieces[u.key]) {
      const a = R.actionsFor(run(), u.key).find((x) => x.id === o.id), b = U.button("", () => takeBack(u), "order");
      b.append(U.el("b", "order__n", o.i + 1), U.ico(a.icon), sumNode(a, "order__sum"));
      b.setAttribute("aria-label", `${D.UI.order} ${o.i + 1}: ${a.name}${sumSay(a)}. ${D.UI.takeBack}`);
      if (run().fight.ringing) b.disabled = true; else U.tipped(b, () => [U.el("strong", "", a.name), D.UI.takeBack]);
      box.append(b);
    }
    box.append(name);
  } else if (u.def?.called) { // only somebody who knows her name gets this far
    const name = U.el("div", "unit__name unit__name--her", u.name);
    name.style.animationDelay = `${(u.calledAt ??= performance.now()) - performance.now()}ms`; // it comes up once, however often this is drawn again
    box.append(name);
  }
  const row = U.el("div", "unit__row");
  if (u.guard > 0) row.append(U.stat("shield", u.guard, "Guard", "unit__guard"));
  const bar = U.el("div", "hp"), fill = U.el("i");
  fill.style.width = Math.max(0, Math.min(100, (100 * u.hp) / u.max)) + "%";
  bar.append(fill, U.el("span", "", `${u.hp}/${u.max}`));
  bar.setAttribute("aria-label", `${u.name}: ${u.hp} of ${u.max} HP`);
  row.append(bar);
  box.append(row);
  // the two base numbers: what is added to the turn's die
  if (u.side === "you" && !u.captive && run().fight?.pieces[u.key]) {
    const acts = R.actionsFor(run(), u.key), base = U.el("div", "unit__base");
    for (const [i, id, icon] of [[0, "attack", acts[0].reach === "far" ? "far" : "sword"], [1, "guard", "shield"]]) {
      const s = U.stat(icon, acts[i].base, "", "base base--" + id);
      U.tipped(s, () => [U.el("strong", "", `${acts[i].name} ${acts[i].base}, plus the die`), ...R.baseParts(run(), u.key, id).map(([what, n]) => `${what} ${n}`)]);
      base.append(s);
    }
    box.append(base);
  }
  const marks = U.el("div", "unit__marks");
  // what it does of its own where it stands: lit in the right row, dark in the other
  if (u.side === "you" && !u.captive && run().fight?.pieces[u.key]) {
    const post = D.ROLES[u.key]?.post;
    if (post) marks.append(U.tipped(U.ico(post.icon, "pip pip--post" + (R.posted(run(), u.key) ? "" : " pip--resting")), () => [U.el("strong", "", post.name), U.el("p", "tip__flavour", "Passive"), U.el("p", "", post.text)]));
  }
  const own = u.side === "you" && !u.captive && run().pieces[u.key]?.brew;
  if (own) marks.append(U.tipped(U.stat("bottle", own.left, D.BREWS[own.id].cant, "mark mark--brew"), () => brewTip({ ...D.BREWS[own.id], left: own.left })));
  const habit = u.side === "you" && !u.captive && D.HABITS[run().pieces[u.key]?.passive];
  if (habit) marks.append(U.tipped(U.ico(habit.icon, "pip pip--post"), () => [U.el("strong", "", habit.name), U.el("p", "tip__flavour", D.UI.passive), U.el("p", "", habit.text)]));
  // somebody stands before it: nothing can touch it
  if (u.side === "foe" && R.untouchable(run(), u.key)) marks.append(U.ico("shield-wall", "pip pip--safe"));
  for (const [k, n] of Object.entries(u.st)) {
    const s = D.STATUS[k];
    if (s) marks.append(U.stat(s.icon, NO_NUMBER.includes(k) ? "" : n, s.name, "mark mark--" + k));
  }
  if (u.side === "you") {
    for (const a of R.actionsFor(run(), u.key).slice(2)) marks.append(U.ico(a.icon, a.left ? "pip pip--resting" : "pip"));
  }
  box.append(marks);
  if (preview) box.append(U.el("div", "unit__preview", preview));
  return box;
}
function tag(u) {
  U.unpin("i:" + u.key);
  U.unpin("b:" + u.key);
  if (u.dead || u.swallowed || !F) return;
  const head = () => u.g.position.clone().setY(u.g.position.y + u.h * 1.12 + 0.006);
  const base = () => u.g.position.clone().setZ(u.g.position.z + 0.048);
  const preview = F.preview?.[u.key] ?? barred(u);
  if (u.side === "you") U.pin("b:" + u.key, base, barNode(u, preview), { below: true });
  else {
    const both = U.el("div", "stack");
    both.append(intentNode(u), barNode(u, preview));
    U.pin("b:" + u.key, head, both);
  }
}
/** While you aim: why this one can't be reached. */
const outOfReach = (u) => (F.using ? F.using.x.target === "enemy" && u.side === "foe" && !F.using.targets.includes(u.key) : !!F.aim && u.side === "foe" && F.aim.target.startsWith("enemy") && !F.targets?.includes(u.key));
const barred = (u) => (!outOfReach(u) ? undefined : R.untouchable(run(), u.key) ? "Shielded" : "Out of reach");
function tags() { for (const u of F.units.values()) tag(u); }
function mark(u) {
  if (u.dead) return;
  const lifted = F.lifted === u, target = (F.using?.targets || F.targets)?.includes(u.key);
  u.fig.userData.glow(target ? GLOW[F.using?.tone || toneOf(F.aim?.id, u.key)] : lifted ? 0xffa850 : 0x000000, target ? (F.over === u.key ? 0.9 : 0.42) : 0.42);
  u.fig.userData.tint.setScalar((u.side === "you" && u.acted) || outOfReach(u) ? 0.5 : u.def?.raised ? 0.8 : u.side === "foe" && u.def?.kind !== "paint" ? 0.82 : 1);
  if (u.hers) u.fig.userData.tint.setRGB(0.26, 0.2, 0.32);
  crack(u);
}
function refresh() {
  if (!F) return;
  syncRule();
  Clearing.hold(run().fight?.foes.some((e) => e.plan?.some((m) => m.k === "wind")));
  for (const u of F.units.values()) mark(u);
  threads();
  tags();
  if (Clearing.on()) Clearing.backwards(run().fight?.foes.some((e) => e.st.backwards));
}
const describeUnit = (u) => {
  const out = [U.el("strong", "", u.name)];
  if (u.side === "you") {
    const d = R.describe(run(), u.key);
    out.push(U.el("p", "tip__flavour", d.about));
    out.push(U.rule(`{sword}${d.atk}${d.far ? " {far}" : ""}   {shield}${d.guard}   + {die}`, "tip__line"));
    if (d.post) out.push(fact(d.post.icon, d.post.name, d.post.text));
    for (const b of d.backs) out.push(fact(b.icon, b.name, `${b.good} ${b.bad}`.trim()));
    if (u.captive) out.push(u.hers ? D.TEXT.hers : "It is held on their side.");
  } else {
    out.push(U.el("p", "tip__flavour", u.def.text));
    const own = D.PASSIVES[u.def.trait];
    if (own) out.push(fact(own.icon, own.name, own.text));
    if (R.untouchable(run(), u.key)) out.push(fact("shield-wall", "Shielded", "Nothing can hit it while somebody stands before it."));
  }
  for (const [k, n] of Object.entries(u.st)) if (D.STATUS[k]) out.push(statusFact(k, n));
  return out;
};

// ---------- the rows under your pieces ----------
function rowPlanes() {
  const out = {};
  for (const row of ["front", "back"]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.13), new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, Y + 0.002, rowZ("you", row));
    F.group.add(m);
    out[row] = m;
  }
  const ghost = new THREE.Mesh(new THREE.RingGeometry(0.038, 0.05, 32), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.8, depthWrite: false }));
  ghost.rotation.x = -Math.PI / 2;
  ghost.visible = false;
  F.group.add(ghost);
  F.rows = out;
  F.ghost = ghost;
  // the row that is about to be struck
  F.lit = {};
  for (const row of ["front", "back"]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.115), new THREE.MeshBasicMaterial({ color: 0xff6a20, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, Y + 0.003, rowZ("you", row));
    m.visible = false;
    F.group.add(m);
    F.lit[row] = m;
  }
}
/** What a row does for whoever stands in it: a small sign at its end tells. */
const ROW_TIP = {
  you: { front: () => ["Your front row", ["sword", "Attack +" + D.ROW.front, "For whoever stands here."], ["shield-wall", "In the way", "Attacks (not ranged ones) can't get past them."]],
    back: () => ["Your back row", ["shield", "Guard and healing +" + D.ROW.back, "For whoever stands here."], ["shield-wall", "Covered", "Only ranged attacks reach them while your front row is held."], ["far", "Ranged only", "Swords can't strike from here."]] },
  foe: { front: () => ["Their front row", ["sword", "In the way", "Your swords have to deal with this row first."]],
    back: () => ["Their back row", ["far", "Ranged only", "Swords reach it once their front row is empty."]] },
};
function rowSigns() {
  for (const side of ["you", "foe"]) for (const row of ["front", "back"]) {
    const at = new THREE.Vector3(side === "you" ? -0.335 : -0.3, Y + 0.004, rowZ(side, row)), b = U.el("span", "rowsign rowsign--" + side);
    b.append(U.ico("row-" + row));
    b.tabIndex = 0;
    b.setAttribute("aria-label", D.UI["row" + (row === "front" ? "Front" : "Back")]);
    U.tipped(b, () => { const [name, ...lines] = ROW_TIP[side][row](); return [U.el("strong", "", name), ...lines.map((x) => fact(...x))]; });
    U.pin(`row:${side}:${row}`, () => at, b);
  }
}
function lightRows(on, at) {
  for (const [row, m] of Object.entries(F.rows)) m.material.opacity = on ? (at === row ? 0.14 : 0.05) : 0;
}
/** Which of your rows a point on the arena is in. */
const rowAt = (p) => (p && p.z > 0.02 && p.z < 0.36 && Math.abs(p.x) < 0.42 ? (p.z < (rowZ("you", "front") + rowZ("you", "back")) / 2 ? "front" : "back") : null);

// ---------- orders ----------
function actionArc(u) {
  U.unpin("arc");
  const list = R.actionsFor(run(), u.key);
  const arc = U.el("div", "arc");
  const n = list.length;
  F.acts = list;
  const set = R.orderOf(run(), u.key);
  list.forEach((a, i) => {
    const b = U.button("", () => (F.aim?.id === a.id ? unaim() : choose(a)), "orb" + (a.ready ? "" : " orb--off") + (F.aim?.id === a.id ? " orb--on orb--" + toneOf(a.id) : F.aim ? " orb--aside" : "") + (set?.id === a.id ? " orb--set" : ""));
    if (a.reach) b.append(U.ico(a.reach === "far" ? "far" : "sword", "orb__reach"));
    b.append(U.ico(a.icon), a.left ? (a.slow ? U.el("b", "orb__left", a.left) : nails(a.left)) : sumNode(a, "orb__sum"), slowNode(a), U.el("kbd", "", i + 1));
    if (a.left) b.classList.add("orb--resting");
    b.setAttribute("aria-label", U.words(`${a.name}. ${said(linesOf(a, u.key))}${a.slow ? ` ${D.SLOW[1]}. ${D.SLOW[2]}` : ""} ${a.why}`));
    b.setAttribute("aria-disabled", String(!a.ready));
    U.tipped(b, () => [U.el("strong", "", a.name), a.id === "attack" ? U.el("p", "tip__flavour", D.UI.basic) : null, linesNode(linesOf(a, u.key)), a.reach ? fact(...(a.reach === "far" ? D.REACH.far : D.REACH.near)) : null, a.slow ? fact(D.SLOW[0], D.SLOW[1], `${a.cd - 1} turns after use. ${D.SLOW[2]}`) : a.cd ? U.el("p", "tip__flavour", `Rests ${a.cd - 1} ${a.cd === 2 ? "turn" : "turns"} after use.`) : null, a.why]);
    b.addEventListener("pointerdown", (e) => { if (a.ready && a.target !== "none") { F.pull = a; a.at = [e.clientX, e.clientY]; choose(a); } });
    // once the pointer has gone on to look for a target, the chosen one is in nobody's way
    if (F.aim?.id === a.id) {
      const aim = F.aim, through = () => b.classList.add("orb--through");
      const go = () => { aim.left = true; through(); };
      if (aim.left) through();
      else {
        b.addEventListener("pointerleave", go);
        b.addEventListener("pointermove", (e) => { aim.at ??= [e.clientX, e.clientY]; if (Math.hypot(e.clientX - aim.at[0], e.clientY - aim.at[1]) > 9) go(); });
      }
    }
    const angle = (-90 + (i - (n - 1) / 2) * 40) * (Math.PI / 180);
    b.style.transform = `translate(${Math.round(Math.cos(angle) * 108) - 35}px, ${Math.round(Math.sin(angle) * 90) - 35}px)`;
    arc.append(b);
  });
  U.pin("arc", () => u.g.position.clone().setY(u.g.position.y + u.h * 0.72), arc, { fixed: true, below: true }).classList.add("pin--top");
}
function lift(u) {
  if (F.lifted === u) return;
  putDown(false); drop(false);
  F.lifted = u;
  U.tip(null);
  A.clack(u.g.position.toArray(), 0.25);
  layout(0.15);
  lightRows(R.canMove(run(), u.key));
  actionArc(u);
  refresh();
}
/** A string from one figure to another, sagging a little. */
function string(a, b, mat) {
  const m = a.clone().lerp(b, 0.5);
  m.y += 0.02;
  const line = mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 16, 0.0023, 5), mat, 0, 0, 0, false);
  F.group.add(line);
  F.threads.push(line);
}
/** What goes for whom: a row of dots that keeps running from the one who acts to the one it will hit. */
const BEAD = new THREE.SphereGeometry(0.0036, 12, 8).scale(1, 0.55, 1), GAP_ = 0.017;
function dots(a, b, mat) {
  const m = a.clone().lerp(b, 0.5);
  m.y += 0.02;
  const way = new THREE.QuadraticBezierCurve3(a, m, b), long = way.getLength(), n = Math.max(2, Math.floor(long / GAP_));
  const line = new THREE.InstancedMesh(BEAD, mat, n), at = new THREE.Matrix4(), p = new THREE.Vector3();
  line.frustumCulled = false;
  line.userData.run = (t) => {
    const off = G.reducedFlicker ? 0 : (t * 1.5) % 1;
    for (let i = 0; i < n; i++) {
      const k = (i + off) / n, s = Math.min(1, k * 9, (1 - k) * 9); // they come out of one and go into the other
      way.getPoint(k, p);
      line.setMatrixAt(i, at.makeScale(s, s, s).setPosition(p));
    }
    line.instanceMatrix.needsUpdate = true;
  };
  line.userData.run(G.time);
  F.group.add(line);
  F.threads.push(line);
}
function threads() {
  clearThreads();
  const f = run().fight;
  if (G.auto || !f) return;
  // theirs: the Old Doll's to the one she has picked, and the one between twins
  F.pale ??= new THREE.MeshStandardMaterial({ color: 0xd8cfb8, roughness: 0.9, emissive: 0x4a4436 });
  F.tones ??= Object.fromEntries([["hit", 0x8c1a10, 0x3a0603], ["heal", 0x3f8f3c, 0x123d10], ["help", 0x2f66c0, 0x0c2250], ["curse", 0x7a35ad, 0x2f0d4a]].map(([k, color, emissive]) => [k, new THREE.MeshStandardMaterial({ color, emissive, roughness: 0.9 })]));
  F.string ??= new THREE.MeshStandardMaterial({ color: 0x8c1a10, roughness: 0.9, emissive: 0x3a0603 });
  const at = (v, z = 0) => slot(v).add(new THREE.Vector3(0, v.h * 0.55, z));
  for (const u of living("foe")) for (const i of u.intent?.icons || []) if (i.pid && unit(i.pid)) dots(at(u), at(unit(i.pid)), F.pale);
  const pair = (f.twins || []).map(unit).filter((v) => v && !v.dead);
  if (pair.length === 2) string(at(pair[0]), at(pair[1]), F.string);
  if (f.ringing) return;
  for (const u of living("you")) {
    const o = R.orderOf(run(), u.key);
    if (!o || o.target === u.key || u === F.lifted) continue;
    const t = unit(o.target), to = !o.target ? reaches(u, o.id) : new Map((t ? [t] : living("foe").filter((v) => v.row === o.target)).map((v) => [v, toneOf(o.id, o.target)]));
    for (const [v, tone] of to) {
      dots(slot(u).add(new THREE.Vector3(0, 0.012, -0.03)), slot(v).add(new THREE.Vector3(0, 0.012, v.side === "foe" ? 0.045 : 0)), F.tones[tone]);
    }
  }
}
function clearThreads() { for (const m of F?.threads || []) { m.removeFromParent(); if (m.isInstancedMesh) m.dispose(); else m.geometry.dispose(); } if (F) F.threads = []; }
function takeBack(u) {
  if (!canOrder() || !R.clearOrder(run(), u.key)) return;
  putDown(false);
  A.play("wooden_02", { gain: 0.25, rate: 1.4 });
  T.T.ctx.commit();
  sync();
  layout(0.18);
  refresh();
}
/** What is carried: picked up from the edge of the screen, then whoever it is for. It costs no turn, and it can't be taken back. */
const itemTone = (x) => (x.ops[0].heal ? "heal" : x.target === "enemy" ? "curse" : "help");
export function use(i) {
  if (!F || !canOrder()) return;
  if (F.using?.i === i) return drop();
  const targets = R.itemTargets(run(), i), x = D.ITEMS[R.items(run())[i]];
  if (!targets.length) return;
  putDown(false); drop(false);
  A.clack(undefined, 0.22);
  F.using = { i, x, targets, tone: itemTone(x) };
  if (x.target === "none") return void spend(null);
  for (const key of targets) F.markers.push(marker(key, F.using.tone));
  refresh();
}
function drop(redraw = true) {
  if (!F.using) return;
  F.using = F.over = null;
  clearMarkers();
  U.thread(null);
  if (redraw) refresh();
}
async function spend(target) {
  const f = F, go = f.ready, { i } = f.using, id = R.items(run())[i], from = Pocket.at(i);
  f.ready = null; // nothing else until it has done its work
  drop(false);
  const events = R.useItem(run(), i, target);
  T.T.ctx.commit();
  f.hud?.();
  refresh();
  if (events.length) { await shown(id, target, from); await play(events); }
  if (F !== f || !run()?.fight) return;
  f.fast = false;
  sync();
  await layout(0.15);
  f.ready = go;
  refresh();
}
/** It is held over whoever it is for, turned over, and is no more. */
async function shown(id, target, from) {
  const who = target ? [unit(target)] : living("you").filter((u) => !u.swallowed), g = new THREE.Group(), it = Relics.model(id), at = new THREE.Vector3();
  for (const u of who) at.add(chest(u));
  at.divideScalar(who.length).add(new THREE.Vector3(0, 0.1, 0.05));
  it.scale.multiplyScalar(id === "blanket" ? 2.6 : 1.5);
  g.add(it); g.position.copy(at); F.group.add(g);
  A.play({ gauze: "paper2", salts: "glass2", sweet: "paper1", grubs: "metal2", bulb: "switch", blanket: "paper3" }[id], { gain: 0.32, rate: id === "blanket" ? 0.6 : 0.9, pos: at.toArray() });
  from ??= at.clone().setY(at.y + 0.09);
  await tween(0.5, (k) => { g.position.lerpVectors(from, at, k); g.position.y += 0.07 * Math.sin(Math.PI * k); g.scale.setScalar(0.4 + 0.6 * k); g.rotation.y = 0.8 * (1 - k); });
  await beat(0.25);
  if (id === "bulb") { const l = new THREE.PointLight(0xfff2dc, 0, 2.4, 1.3), top = G.reducedFlicker ? 0.8 : 3; l.position.copy(at); F.group.add(l); A.play("noise_01", { gain: 0.14, rate: 2, dur: 0.3 }); await tween(0.06, (k) => (l.intensity = top * k)); await tween(0.5, (k) => (l.intensity = top * (1 - k) ** 2)); l.removeFromParent(); }
  const wide = id === "blanket";
  await tween(0.34, (k) => { g.position.y = at.y - 0.085 * k; g.rotation.x = 0.9 * k; g.scale.set(wide ? 1 + 1.4 * k : 1 - 0.75 * k, 1 - 0.8 * k, wide ? 1 + 0.6 * k : 1 - 0.75 * k); });
  g.removeFromParent();
}
function putDown(redraw = true) {
  if (!F.lifted && !F.aim) return;
  F.lifted = F.aim = F.targets = F.over = F.preview = F.pull = null;
  F.acts = null;
  U.unpin("arc");
  U.thread(null);
  U.tip(null);
  clearMarkers();
  lightRows(false);
  if (redraw) { layout(0.15); refresh(); }
}
function choose(a) {
  if (!a.ready) return;
  if (a.target === "none") return give({ type: "act", pid: F.lifted.key, id: a.id, target: null });
  F.aim = a;
  const targets = R.targetsFor(run(), F.lifted.key, a.id);
  F.rowTargets = a.target === "enemyRow" ? targets : null;
  F.targets = a.target === "enemyRow" ? living("foe").filter((v) => targets.includes(v.row)).map((v) => v.key) : targets;
  actionArc(F.lifted);
  clearMarkers();
  for (const key of F.targets) F.markers.push(marker(key, toneOf(a.id, key)));
  lightRows(false);
  refresh();
}
function unaim() {
  F.aim = F.targets = F.over = F.preview = null;
  U.thread(null);
  clearMarkers();
  actionArc(F.lifted);
  lightRows(R.canMove(run(), F.lifted.key));
  refresh();
}
function marker(key, tone) {
  const m = mesh(new THREE.OctahedronGeometry(0.009), new THREE.MeshBasicMaterial({ color: GLOW[tone] }), 0, 0, 0, false);
  m.position.copy(unit(key).g.position).setY(Y + 0.004).setZ(unit(key).g.position.z + 0.062);
  F.group.add(m);
  return m;
}
function clearMarkers() { for (const m of F.markers) F.group.remove(m); F.markers = []; }
const targetValue = (key) => (F.aim.target === "enemyRow" ? unit(key).row : key);
/** What is said under one of your own while you aim at it. Over an enemy nothing is said: the blow shows what it does. */
function previewFor(key) {
  const a = F.aim, t = unit(key);
  return a && t && t.side !== "foe" ? { [key]: a.needs ? a.name + " " + shownOf(a) : a.name } : null;
}
function aimAt(key) {
  if (F.over === key) return;
  F.over = key;
  F.preview = key ? previewFor(key) : null;
  refresh();
}

/** An order is only noted; the bell hands them all to the fight loop. */
function give(order) {
  const go = F?.ready;
  if (!go) return false;
  putDown(false); drop(false);
  if (order.type !== "bell") {
    if (!R.setOrder(run(), order.pid, order.id, order.target)) { layout(0.18); refresh(); return false; }
    A.clack(unit(order.pid).g.position.toArray(), 0.35);
    T.T.ctx.commit();
    sync();
    layout(0.22);
    refresh();
    if (living("you").filter((u) => !u.swallowed && !u.captive).every((u) => R.orderOf(run(), u.key) || u.st.held) && R.hint(T.meta(), "bell")) U.hint(D.HINTS.bell);
    return true;
  }
  F.ready = null;
  go(order);
  return true;
}
const canOrder = () => !!F?.ready;

// ---------- pointer and keys ----------
const handlers = {
  cursor: (hit) => (F?.using ? canOrder() && F.using.targets.includes(hit.key) : hit.kind === "piece" || hit.kind === "bell" ? canOrder() : !!F?.targets?.includes(hit.key)),
  down(hit, ev) {
    if (!canOrder() || F.aim || F.using || hit?.kind !== "piece" || unit(hit.key)?.captive) return;
    F.press = { u: unit(hit.key), x: ev.clientX, y: ev.clientY };
  },
  move(hit, ev) {
    if (!F) return;
    if (F.press && !F.drag && Math.hypot(ev.clientX - F.press.x, ev.clientY - F.press.y) > 8 && R.canMove(run(), F.press.u.key)) {
      putDown(false);
      F.drag = { u: F.press.u };
      U.tip(null);
    }
    if (F.drag) {
      const p = T.onPlane(ev, Y + 0.07);
      if (p) F.drag.u.g.position.set(Math.max(-0.45, Math.min(0.45, p.x)), Y + 0.06, Math.max(-0.05, Math.min(0.38, p.z)));
      const at = rowAt(T.onPlane(ev, Y));
      lightRows(true, at);
      F.ghost.visible = !!at;
      if (at) F.ghost.position.set(p.x, Y + 0.003, rowZ("you", at));
      return;
    }
    if (F.using) {
      const key = hit && F.using.targets.includes(hit.key) ? hit.key : null;
      if (F.over !== key) { F.over = key; refresh(); }
    } else if (F.aim) {
      const key = hit && F.targets.includes(hit.key) ? hit.key : null;
      aimAt(key);
    } else if (F.lifted) lightRows(R.canMove(run(), F.lifted.key), rowAt(T.onPlane(ev, Y)));
    const u = (hit?.kind === "piece" || hit?.kind === "foe") && unit(hit.key);
    if (u && !F.aim && !F.using && F.lifted !== u) U.tip(u, describeUnit(u));
    else if (hit?.kind === "candle" && F.goal) U.tip(hit, F.goal.say());
    else if (hit?.kind === "bell") U.tip("bell", [U.el("strong", "", D.UI.bell), "Space"]);
    else U.tip(null);
  },
  up(hit, ev) {
    if (!F) return;
    const press = F.press;
    F.press = null;
    if (F.drag) {
      const u = F.drag.u;
      F.drag = null;
      F.ghost.visible = false;
      lightRows(false);
      const other = living("you").find((v) => v !== u && v.g.position.distanceTo(u.g.position.clone().setY(Y)) < 0.07);
      const row = other ? other.row : rowAt(T.onPlane(ev, Y));
      if (row && row !== u.row && canOrder()) {
        if (!R.setRow(run(), u.key, row)) R.setRow(run(), u.key, row, other?.key);
        moved();
      } else { layout(0.15); refresh(); }
      F.swallowClick = true;
      return;
    }
    const pull = F.pull;
    F.pull = null;
    if (pull && F.aim && hit && F.targets.includes(hit.key)) { give({ type: "act", pid: F.lifted.key, id: F.aim.id, target: targetValue(hit.key) }); F.swallowClick = true; return; }
    if (press && !F.swallowClick && canOrder()) { lift(press.u); F.swallowClick = true; }
  },
  click(hit, ev) {
    if (!F) return;
    if (F.swallowClick) { F.swallowClick = false; return; }
    if (!canOrder()) { F.fast = true; return; }
    if (hit?.kind === "item") return use(hit.i);
    if (F.using) return hit && F.using.targets.includes(hit.key) ? void spend(hit.key) : drop();
    if (hit?.kind === "bell") return give({ type: "bell" });
    if (F.aim) {
      if (hit && F.targets.includes(hit.key)) return give({ type: "act", pid: F.lifted.key, id: F.aim.id, target: targetValue(hit.key) });
      return putDown();
    }
    if (hit?.kind === "piece") return lift(unit(hit.key));
    if (F.lifted) {
      const row = rowAt(T.onPlane(ev, Y));
      if (row && row !== F.lifted.row && R.setRow(run(), F.lifted.key, row)) { putDown(false); moved(); }
      else putDown();
    }
  },
  cancel() { if (F) { drop(); putDown(); } },
  wheel() {},
};
function moved() {
  sync();
  A.clack([0, Y, 0.15], 0.35);
  layout(0.22).then(() => refresh());
  refresh();
  T.T.ctx.commit();
}
export function key(e) {
  if (!F) return false;
  if (e.key === " ") {
    if (canOrder()) give({ type: "bell" });
    else F.fast = true;
    return true;
  }
  if (F.using && canOrder()) {
    const list = F.using.targets;
    if (e.key === "Escape") { drop(); return true; }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { F.over = list[(list.indexOf(F.over) + (e.key === "ArrowRight" ? 1 : list.length - 1) + (F.over ? 0 : 1)) % list.length]; refresh(); return true; }
    if (e.key === "Enter" && F.over) { spend(F.over); return true; }
  }
  if (e.key === "Escape") { if (!F.lifted) return false; putDown(); return true; }
  if ((e.key === "Backspace" || e.key === "x") && F.lifted) { takeBack(F.lifted); return true; }
  const n = Number(e.key);
  if (n >= 1 && F.lifted && F.acts?.[n - 1]) { choose(F.acts[n - 1]); return true; }
  if ((e.key === "ArrowUp" || e.key === "ArrowDown") && F.lifted && canOrder()) {
    const u = F.lifted;
    if (R.setRow(run(), u.key, e.key === "ArrowUp" ? "front" : "back")) { putDown(false); moved(); lift(unit(u.key)); }
    return true;
  }
  // with a target to pick and no mouse: Left and Right walk the targets, Enter takes one
  if (F.aim && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
    const list = F.targets;
    aimAt(list[(list.indexOf(F.over) + (e.key === "ArrowRight" ? 1 : list.length - 1) + (F.over ? 0 : 1)) % list.length]);
    return true;
  }
  if (F.aim && e.key === "Enter" && F.over) { give({ type: "act", pid: F.lifted.key, id: F.aim.id, target: targetValue(F.over) }); return true; }
  return false;
}

// ---------- playing what happened ----------
/** What a figure is made of: stone, plaster under paint, or wood. */
const stuff = (u) => (u.side === "you" || u.def?.raised || u.type === "stump" ? "wood" : u.def?.kind === "paint" || u.def?.finish === "paint" ? "paint" : "stone");
const CHIPS = { wood: 0xc99a62, paint: 0xd8d0bd, stone: 0x8f877a };
let chipGeo = null;
/** Splinters of whatever it is made of. */
function chips(u) {
  if (G.auto) return;
  const at = chest(u);
  chipGeo ??= new THREE.TetrahedronGeometry(0.0042);
  for (let i = 0; i < 9; i++) {
    const d = mesh(chipGeo, W.plain(CHIPS[stuff(u)]), at.x, at.y, at.z, false);
    d.scale.set(0.6 + Math.random(), 0.4 + Math.random() * 0.4, 0.5 + Math.random() * 0.8);
    F.group.add(d);
    const vx = (Math.random() - 0.5) * 0.14, vz = (Math.random() - 0.3) * 0.1, vy = Math.random() * 0.05;
    tween(0.45 + Math.random() * 0.25, (k) => {
      d.position.set(at.x + vx * k, Math.max(Y + 0.002, at.y + vy * Math.sin(k * Math.PI) - k * k * (at.y - Y)), at.z + vz * k);
      d.rotation.set(k * 5, k * 7, 0);
    }, (k) => k).then(() => wait(2).then(() => d.removeFromParent()));
  }
}
const chest = (u) => u.g.position.clone().setY(u.g.position.y + u.h * 0.65);
const over = (u) => u.g.position.clone().setY(u.g.position.y + u.h * 0.85);
/** Leans back, goes in low and hard, and stands there. Resolves with the way home. */
async function lunge(a, b) {
  a.turn = (a.turn || 0) + 1;
  const from = a.g.position.clone(), dir = b.g.position.clone().sub(from).setY(0), far = dir.length() || 1;
  dir.divideScalar(far);
  const to = from.clone().addScaledVector(dir, Math.max(0.02, Math.min(far - 0.085, far * 0.72))), pull = from.clone().addScaledVector(dir, -0.026);
  const yaw0 = a.fig.rotation.y, turn = Math.atan2(dir.x, dir.z) - yaw0, d = Math.atan2(Math.sin(turn), Math.cos(turn)), heavy = a.side === "foe" ? 1.15 : 1;
  const lean = (k) => { a.g.rotation.x = dir.z * k; a.g.rotation.z = -dir.x * k; };
  await move(0.24 * heavy, (k) => { a.g.position.lerpVectors(from, pull, k); a.g.position.y = from.y + 0.014 * k; a.fig.rotation.y = yaw0 + d * k; lean(-0.2 * k); });
  const up = a.g.position.y;
  await move(0.15, (k) => { a.g.position.lerpVectors(pull, to, k); a.g.position.y = up + Math.sin(k * Math.PI) * 0.04 - (up - from.y) * k; lean(-0.2 + 0.58 * k); }, (k) => k * k);
  return async () => {
    await move(0.44 * heavy, (k) => { a.g.position.lerpVectors(to, from, k); a.g.position.y = from.y + Math.sin(k * Math.PI) * 0.032; a.fig.rotation.y = yaw0 + d * (1 - k); lean(0.38 * (1 - k) ** 2 - 0.07 * Math.sin(k * Math.PI)); });
    A.clack(from.toArray(), 0.16);
  };
}
/** The girl's hands go up, and stay up as long as it is her turn. */
async function raise(a) {
  if (a.arms) return;
  a.arms = { up: 0 };
  A.play("ghostly", { gain: 0.24, rate: 0.55, low: 1000, dur: 3 });
  Clearing.stir(1);
  const o = a.arms;
  await move(0.75, (k) => { o.up = k; a.fig.userData.arms(k); });
}
async function lower(a) {
  const o = a.arms, h = a.holds;
  if (h) { a.holds = null; await h(); }
  if (!o) return;
  a.arms = null;
  await move(0.5, (k) => { if (!a.arms) a.fig.userData.arms(o.up * (1 - k)); });
}
/** She stays where she is: it comes up from under b, or under all of them at once, and closes when she pulls her hands down. Resolves with how it lets go. */
async function grasp(a, b) {
  const slack = async () => {};
  if (a.holds) return slack; // she has them all already
  await raise(a);
  const at = a.all ? living("you").filter((v) => !v.captive && !v.swallowed) : [b], arms = a.fig.userData.arms, each = (f) => { for (const [v, r] of rs) f(r, v); };
  const rs = at.map((v) => [v, reach(F.group, new THREE.Vector3(v.g.position.x, Y, v.g.position.z), v.h, a.fig.userData.rim)]);
  A.play("creak", { gain: 0.2, rate: 0.5, dur: 0.9, pos: b.g.position.toArray() });
  await move(0.62, (k) => each((r) => { r.open(Math.min(1, k * 1.8)); r.out(Math.max(0, k * 1.25 - 0.25)); r.curl(-0.12 * k); }));
  await beat(0.08);
  A.play("wind", { gain: 0.2, rate: 1.5, dur: 0.6 });
  // what it has it pulls down, a little way into the black
  await move(0.14, (k) => { each((r, v) => { r.curl(-0.12 + 1.12 * k); r.out(1 - 0.2 * k); v.fig.position.y = -0.09 * v.h * k; }); arms(1, k); }, (k) => k * k);
  const loose = async () => {
    move(0.35, (k) => { if (a.arms) arms(1, 1 - k); });
    move(0.7, (k) => each((r, v) => { r.curl(1 - 0.35 * k); r.out(0.8 * (1 - k)); r.open(1 - Math.max(0, k * 2 - 1)); v.fig.position.y = -0.09 * v.h * (1 - k); })).then(() => each((r) => r.done()));
    await beat(0.22);
  };
  if (!a.all) return loose;
  a.holds = loose;
  return slack;
}
const strike = (a, b) => (a.fig.userData.her && !a.dead ? grasp : lunge)(a, b);
/** Knocked by something from a side: it goes over that way and rights itself. */
function rock(u, k = 1, by) {
  if (u.dead) return;
  const dir = by ? u.g.position.clone().sub(by.g.position).setY(0).normalize() : new THREE.Vector3(Math.random() < 0.5 ? 1 : -1, 0, 0), n = (u.rock = (u.rock || 0) + 1);
  move(0.75, (t) => {
    if (u.rock !== n || u.dead) return;
    const s = Math.exp(-4.2 * t) * Math.sin(t * 15) * (1 - t) * 0.42 * k;
    u.g.rotation.x = dir.z * s; u.g.rotation.z = -dir.x * s;
    u.fig.position.x = dir.x * Math.abs(s) * 0.05; u.fig.position.z = dir.z * Math.abs(s) * 0.05;
  }, (t) => t);
}
async function die(u) {
  u.dead = true;
  U.unpin("i:" + u.key);
  U.unpin("b:" + u.key);
  T.unpickable(u.hit);
  const mine = u.side === "you", big = !!(u.def?.elite || u.def?.boss);
  A.clack(u.g.position.toArray(), 0.6);
  A.play("break1", { gain: mine || big ? 0.4 : 0.22, rate: mine ? 1 : 0.7, pos: u.g.position.toArray() });
  shake(mine || big ? 1.1 : 0.4, 0.5);
  if (u.fig.userData.her) { A.play("ghostly", { gain: 0.4, rate: 0.5, low: 900 }); Clearing.stir(1.6); await u.fig.userData.goes(); u.g.visible = false; return; }
  // the first time it only goes dark: it isn't done with
  if (u.type === "host" && Clearing.on()) { u.fig.userData.glow(0x000000); await Clearing.shut(() => { u.g.visible = false; }); return; }
  if (!mine) {
    // theirs break: a statue is only as thick as its shell
    u.fig.userData.glow(0x000000);
    if (big) shake(1.6, 0.9);
    F.dust = await shatter(u.fig, F.group, { stone: stuff(u) === "stone", floor: Y, big, speed: F.fast ? 0.5 : 1 });
    u.g.visible = false;
    return;
  }
  { const x = u.g.rotation.x, z = u.g.rotation.z, n = (u.rock = (u.rock || 0) + 1); await move(0.3, (k) => { if (u.rock === n) { u.g.rotation.x = x * (1 - k); u.g.rotation.z = z * (1 - k) + Math.sin(k * 38) * 0.05 * k; } }); }
  u.g.rotation.set(0, 0, 0);
  u.fig.userData.glow(0x000000);
  const s = M.split(u.fig);
  u.g.add(s.left, s.right);
  chips(u);
    if (!G.auto) {
    // a little of it, under the halves
    const { x, y, z } = u.g.position;
    Blood.pool(F.group, x, y + 0.0015, z, 0.022, { dur: 1.3 });
  }
  await move(0.7, (t) => {
    // falls open, and rocks once where it lies
    const k = t < 0.72 ? (t / 0.72) ** 2 : 1 - 0.05 * Math.sin(((t - 0.72) / 0.28) * Math.PI);
    s.left.rotation.z = k * 1.45; s.right.rotation.z = -k * 1.45;
    s.left.position.x = -k * 0.035; s.right.position.x = k * 0.035;
  }, (k) => k);
  // the last one stays where it fell: the end begins there
  if (living("you").length) vanish(u, s);
}
/** The two halves lie a moment and are gone. The blood stays. Nothing waits for it. */
async function vanish(u, s) {
  const mats = new Set(), f = F;
  for (const h of [s.left, s.right]) h.traverse((o) => { if (o.material?.userData.u) mats.add(o.material); });
  await wait(0.9);
  if (F !== f) return;
  for (const m of mats) { m.userData.u.uFoot.value = Y; m.userData.u.uTall.value = 0.055; }
  A.sift(u.g.position.toArray(), { gain: 0.12, dur: 1.2 });
  await tween(1.3, (k) => { for (const m of mats) m.userData.u.uDust.value = 0.1 + 0.9 * k; });
  s.left.removeFromParent();
  s.right.removeFromParent();
  for (const m of mats) m.dispose();
}

async function play(events) {
  let back = null, mover = null;
  const home = async () => { if (back) { const b = back; back = mover = null; await b(); } };
  const rest = async (but) => { for (const v of F?.units.values() || []) if (v.arms && v !== but) await lower(v); };
  for (const e of events) {
    if (!F || !run()) return;
    const u = unit(e.who), by = unit(e.by);
    switch (e.t) {
      case "hit": {
        if (!u) break;
        if (by && by !== u && !by.dead && mover !== by.key + e.who) { await home(); back = await strike(by, u); mover = by.key + e.who; }
        u.hp = e.hp;
        u.guard = e.guard;
        if (e.n > 0) {
          const k = Math.min(1.5, 0.45 + e.n / 14);
          rock(u, k, by !== u ? by : null);
          if (by && by !== u) shake(k * 0.9, 0.35);
          chips(u);
          A.hop(u.g.position.toArray());
          A.clack(u.g.position.toArray(), 0.55);
          const icon = e.by === "rot" ? "rot" : e.by === "doom" ? "skull" : "sword";
          U.floater(over(u), [U.ico(icon), "−" + e.n, ...(e.mul || []).flatMap(([i, t]) => [U.ico(i), t])], "hurt");
        }
        tag(u);
        await beat(0.3);
        break;
      }
      case "block": {
        if (!u) break;
        if (by && by !== u && !by.dead && mover !== by.key + e.who) { await home(); back = await strike(by, u); mover = by.key + e.who; }
        u.guard = e.guard;
        A.play("knock2", { gain: 0.3, low: 900, pos: u.g.position.toArray() });
        rock(u, 0.35, by !== u ? by : null);
        U.floater(over(u), [U.ico("shield"), e.n], "guard");
        tag(u);
        await beat(0.2);
        break;
      }
      case "lost": if (u) { A.play("creak", { gain: 0.14, rate: 1.2, dur: 0.4, pos: u.g.position.toArray() }); U.floater(over(u), [U.ico("target"), D.UI.lost], "guard"); refresh(); await beat(0.45); } break;
      // the blow comes all the same, whatever stops it
      case "miss": if (u) { if (by && by !== u && !by.dead && mover !== by.key + e.who) { await home(); back = await strike(by, u); mover = by.key + e.who; } if (e.why === "ward") { rock(u, 0.3, by && by !== u ? by : null); A.play("knock2", { gain: 0.3, low: 700, pos: u.g.position.toArray() }); } U.floater(over(u), e.why === "ward" ? [U.ico("ward"), "Ward"] : "nothing", "guard"); await beat(0.3); } break;
      case "heal": if (u) { u.hp = e.hp; if (e.n > 0) { U.floater(over(u), [U.ico("heal"), "+" + e.n], "heal"); tag(u); await beat(0.25); } } break;
      case "guard": if (u) { u.guard = e.guard; tag(u); if (e.n > 0) { A.clack(u.g.position.toArray(), 0.2); U.floater(over(u), [U.ico("shield"), "+" + e.n], "guard"); await beat(0.2); } } break;
      case "status": {
        if (!u) break;
        const s = D.STATUS[e.st];
        const had = u.st[e.st];
        if (e.n > 0) u.st[e.st] = e.n; else delete u.st[e.st];
        if (e.st === "strings") { setStrings(u, e.n > 0); if (e.n > 0) { A.play("creak", { gain: 0.16, rate: 1.7, dur: 0.5, pos: u.g.position.toArray() }); rock(u, 0.35); } }
        tag(u);
        if (e.n > 0 && s) { U.floater(over(u), [U.ico(s.icon), s.name], "curse"); await beat(0.28); }
        else if (had && s) U.floater(over(u), [U.ico(s.icon), s.name + " gone"], "guard");
        break;
      }
      case "max": if (u) { u.hp = e.hp; u.max = e.max; U.floater(over(u), [U.ico("heart"), e.n], "hurt"); tag(u); await beat(0.3); } break;
      case "plan": if (u) { u.intent = { icons: e.icons, text: e.text }; tag(u); } break;
      case "broke": if (u) { A.play("woodhit8", { gain: 0.35, rate: 0.7, pos: u.g.position.toArray() }); rock(u, 1.1); U.floater(over(u), [U.ico("focus"), "Stopped"], "name"); await beat(0.4); } break;
      case "use": {
        if (!u) break;
        const skill = D.SKILLS[e.id];
        const t = unit(e.target);
        const yaw0 = u.fig.rotation.y, yaw1 = t && t.side === "foe" ? Math.atan2(t.g.position.x - u.g.position.x, t.g.position.z - u.g.position.z) : Math.PI;
        await move(0.18, (k) => { u.fig.rotation.y = yaw0 + Math.atan2(Math.sin(yaw1 - yaw0), Math.cos(yaw1 - yaw0)) * k; });
        // its name and its sum in one: what is done is seen a moment later anyway
        const what = skill || (e.id === "attack" ? R.basicOf(run().pieces[e.who]) : e.id === "guard" ? R.guardOf(run().pieces[e.who]) : null), sum = e.die !== null && e.parts ? sumText({ ...e.parts, die: e.parts.die }) : "";
        if (what || sum) { U.floater(over(u), [...(what ? [U.ico(what.icon)] : []), ...(skill ? [skill.name] : []), ...(sum ? [sum] : [])], sum ? "sum" : "name"); await beat(skill ? 0.6 : 0.4); }
        break;
      }
      case "act": await home(); await rest(u); if (u) { if (u.side === "foe") { u.all = e.all; Clearing.stir(e.all ? 1.6 : 0.5); } u.fig.userData.glow(0x803010, 0.5); await beat(0.22); mark(u); if (u.fig.userData.her) await raise(u); } break;
      case "strip": if (u) { u.fig.userData.glow(0x7a35ad, 0.5); rock(u, 0.4); A.play("paper2", { gain: 0.24, rate: 0.6 }); U.floater(over(u), [U.ico("strip"), "Stripped"], "curse"); await beat(0.28); } break;
      case "skip": if (u) { U.floater(over(u), e.why === "watched" ? [U.ico("eye"), "Still"] : e.why === "behind" ? [U.ico("shift"), "Too far"] : [U.ico("held"), "Held"], "curse"); await beat(0.35); } break;
      // a part of you that you gave away: it stirs on the table, and one of them feels it
      case "toll": if (u) { Keep.stir(e.id); u.fig.userData.glow(0x7a2b8a, 0.5); rock(u, 0.35); U.floater(over(u), [U.ico(D.RELICS[e.id].icon), D.TOLL_SAY[e.id]], "curse"); tag(u); await beat(0.6); } break;
      case "buttons": if (e.n && !Clearing.on()) await Keep.buttons({ look: true }); break;
      // one of yours goes over
      case "possess": if (u) {
        await home();
        A.play("ghostly", { gain: 0.3, rate: 0.7, low: 1300 }); Clearing.stir(1.2);
        U.floater(over(u), [U.ico("possess"), D.STATUS.hers.name], "curse");
        u.st.hers = e.n; delete u.st.strings; u.hers = true;
        setStrings(u, true);
        rock(u, 0.8); mark(u);
        await beat(0.7);
        setCaptive(u, true);
        await layout(0.9);
        refresh();
        break;
      }
      case "echo": if (u) { u.fig.userData.glow(0x7a35ad, 0.6); rock(u, 0.5); A.play("murmur3", { gain: 0.3, rate: 0.8, pos: u.g.position.toArray() }); U.floater(over(u), [U.ico("voice"), D.TEXT.echo], "curse"); await beat(0.5); } break;
      case "snared": if (u) { A.play("metal2", { gain: 0.4, rate: 0.8, pos: u.g.position.toArray() }); rock(u, 1.2); U.floater(over(u), [U.ico("snare"), D.TEXT.snared], "name"); await beat(0.6); } break;
      case "vow": if (u) { rock(u, 0.5); U.floater(over(u), [U.ico("vow"), D.TEXT.broken], "curse"); await beat(0.35); } break;
      case "kept": if (u) { await home(); rock(u, 0.9); A.play("crack2", { gain: 0.3, pos: u.g.position.toArray() }); U.floater(over(u), [U.ico("vow"), D.TEXT.kept], "name"); await beat(0.6); } break;
      case "sulks": if (u) { await home(); U.floater(over(u), D.TEXT.sulks, "name"); await beat(0.5); } break;
      case "slack": if (u) { U.floater(over(u), [U.ico("strings"), D.TEXT.slack], "guard"); rock(u, 0.3); await beat(0.4); } break;
      case "freed": if (u) { u.hers = false; delete u.st.hers; setStrings(u, false); setCaptive(u, false); await layout(0.6); refresh(); } break;
      case "flee": if (u && !u.dead) { await home(); await flee(u); } break;
      case "wake": if (u) { U.floater(over(u), "It wakes", "curse"); rock(u, 0.5); await beat(0.35); } break;
      case "row": {
        await home();
        if (!u) break;
        // nothing changes row without saying why
        const why = D.PASSIVES[e.why] && u.side === "foe" ? D.PASSIVES[e.why].name : D.MOVED[e.why];
        if (why) { U.floater(over(u), [U.ico(e.why === "turn" ? "turn" : "shift"), why], "curse"); await beat(0.3); }
        u.row = e.row;
        await layout(0.25);
        refresh();
        break;
      }
      case "call": {
        if (u) break;
        const foe = run().fight?.foes.find((x) => x.key === e.who);
        const n = makeUnit("foe", e.who, foe || { type: e.type });
        n.row = e.row; n.hp = e.hp; n.max = foe?.max || e.hp;
        syncWaiting();
        if (Clearing.on()) { n.g.position.copy(slot(n)); n.placed = true; await Clearing.come(n.g, run().fight); refresh(); break; }
        n.g.position.copy(slot(n)).setY(Y + 0.4);
        n.placed = true;
        await layout(0.4);
        A.clack(n.g.position.toArray(), 0.6);
        refresh();
        break;
      }
      case "die": if (u && !u.dead) { await beat(0.1); await die(u); await home(); await layout(0.25); refresh(); if (u.side === "you") U.line(D.TEXT.lost[0]); } break;
      case "swallow": if (u) { u.swallowed = true; tag(u); await layout(0.5); U.line(D.TEXT.swallowed); } break;
      case "release": if (u) { u.swallowed = false; await layout(0.4); refresh(); } break;
      case "again": if (u) { U.floater(over(u), D.UI.twice, "name"); await beat(0.3); } break;
      case "wave": await beat(0.3); U.line(`Wave ${e.n} of ${e.of}`, { cls: "verse", hold: 2 }); break;
      case "turn":
        await home(); await rest();
        { const f = run().fight, say = D.TEXT.turn, all = living("you").filter((v) => f?.pieces[v.key]?.st.strings).length; const s = f?.foes.some((x) => x.st.backwards) ? say.backwards : f?.vow ? say[f.vow.of] : all > 1 && all === living("you").filter((v) => !v.captive).length ? say.everybody : null; if (s) U.line(s, { hold: 2.4 }); }
        for (const v of living("you")) v.acted = false;
        // now and then one of them has turned a little your way
        { const foes = living("foe"); const v = foes[Math.floor(Math.random() * foes.length)]; if (v && Math.random() < 0.5) v.bend = Math.max(-0.3, Math.min(0.3, (v.bend || 0) + (v.g.position.x < 0 ? 0.06 : -0.06))); }
        break;
      default: break;
    }
  }
  await home(); await rest();
}

/** It steps back into the dark. */
async function flee(u) {
  u.dead = true;
  U.unpin("b:" + u.key);
  T.unpickable(u.hit);
  const z = u.g.position.z, y = u.g.position.y;
  await move(0.6, (k) => { u.g.position.z = z - 0.22 * k; u.g.position.y = y - 0.06 * k * k; u.fig.userData.tint.setScalar(0.8 * (1 - k)); });
  u.g.removeFromParent();
}
// ---------- the flow ----------
/** Orders are given and taken back until the bell is rung. Resolves with the bell. */
function planning() {
  const gen = G.gen;
  F.fast = false;
  return new Promise((resolve) => { F.ready = (o) => { if (gen === G.gen) resolve(o); }; });
}
/** The bell has been rung: you throw, your pieces act in the order you chose, all with that die, then theirs. */
/** She has stopped, and wants to know what you would like. */
async function offered(ask) {
  const r = run(), f = F, gen = G.gen;
  clearThreads();
  F.fast = false;
  Clearing.eyes(false);
  Clearing.look("asks");
  Clearing.herself(new THREE.Vector3(0.025, Y, rowZ("foe", "back")));
  for (const u of living("you")) tag(u);
  const events = await ask(r);
  if (gen !== G.gen || F !== f) return;
  T.T.ctx.commit();
  if (!r.fight) return; // it is over
  await play(events);
  if (gen !== G.gen || F !== f || !r.fight) return;
  sync();
  await layout(0.3);
  refresh();
}
async function ring() {
  const r = run(), f = F, gen = G.gen, commit = T.T.ctx.commit, gone = () => gen !== G.gen || F !== f || !r.fight;
  U.unpin("die");
  if (!r.fight.ringing) {
    A.play("bell1", { gain: 0.5, pos: [0.53, 0.85, 0.09] });
    const bell = T.T.bell;
    tween(1.1, (k) => { bell.rotation.z = Math.sin(k * Math.PI * 7) * (1 - k) ** 2 * 0.3; bell.position.y = f.bellY ??= bell.position.y; });
    const first = R.ringBell(r);
    commit();
    clearThreads();
    refresh();
    await beat(0.45);
    if (gone()) return;
    if (first.length) { await play(first); if (gone()) return; }
  }
  await cast();
  Clearing.eyes(true);
  for (;;) {
    if (gone()) return;
    const lost = [], on = !r.fight.over && (r.roll?.kind === "fight" || R.nextOrder(r, lost));
    if (lost.length) { commit(); await play(lost); if (gone()) return; }
    if (on) {
      commit();
      const roll = r.roll, u = unit(roll.pid);
      F.acting = u;
      A.clack(u.g.position.toArray(), 0.18);
      await layout(0.3);
      refresh();
      u.fig.userData.glow(0xffa850, 0.35);
      const events = R.applyAction(r);
      commit();
      await play(events);
      F.acting = null;
      if (gone() || r.fight.offer) return;
      sync();
      layout(0.3);
      refresh();
      await beat(0.18);
      continue;
    }
    break;
  }
  if (gone() || r.fight.over) return;
  await beat(0.25);
  const events = R.endTurn(r);
  r.roll = null;
  commit();
  await play(events);
  if (gone() || r.fight.offer) return;
  U.unpin("die");
  Clearing.eyes(false);
  f.told = false;
  for (const k in T.T.extra || {}) T.T.extra[k].visible = false;
  sync();
  F.fast = false;
  await layout(0.3);
  refresh();
}

/** Everybody in their places. */
function stand(r, hud) {
  F = { run: r, fight: r.fight, gen: G.gen, units: new Map(), group: new THREE.Group(), markers: [], threads: [], fast: false, hud };
  T.T.field.add(F.group);
  rowPlanes();
  sync();
  layout(0);
}
/** Sets the table for run.fight and plays it out. */
export async function fight({ policy, hud, offer }) {
  const r = run(), act = D.ACTS[r.act];
  if (!F || F.run !== r || F.fight !== r.fight || F.gen !== G.gen) {
    const wild = !G.auto && Clearing.isLast(r.fight);
    if (wild) { await Clearing.enter(r.fight, () => stand(r, hud)); r.fight.shown = 1; }
    else { await T.toArena(act.key, 1.3); stand(r, hud); }
    if (!G.auto && !wild) {
      for (const u of F.units.values()) u.g.position.y += 0.25;
      await layout(0.3);
      A.clack([0, Y, 0], 0.6);
    }
    if (r.fight.title && r.fight.turn === 1 && !r.fight.shown) U.line(r.fight.title, { cls: "verse", hold: 3 });
    r.fight.shown = 1;
    Mood.start(r.fight.foes.map((e) => e.type), () => { const l = F?.run === r && r.fight?.foes.filter((e) => Mood.MOODS[e.type] && D.ENEMIES[e.type]); return l?.length ? 1 - Math.max(...l.map((e) => e.hp / e.max)) : 1; });
    T.dieHome("fight");
  }
  T.handle(handlers);
  rowSigns();
  refresh();
  const unframe = W.onFrame(frame);
  if (R.hint(T.meta(), "fight")) U.hint(D.HINTS.fight);
  else if (R.items(r).length && R.hint(T.meta(), "item")) U.hint(D.HINTS.item);
  else if (r.fight.turn === 1 && r.fight.foes.some((e) => e.row === "back") && R.hint(T.meta(), "rows")) U.hint(D.HINTS.rows);
  const f = F;
  while (F === f && r.fight && !r.fight.over) {
    // the autoplayer can guard for ever: give such a fight up
    if (G.auto && r.fight.turn > 40) { r.over = { won: false, act: r.act, by: ["stall"] }; r.fight = null; F = null; T.handle(null); unframe(); return []; }
    if (r.fight.offer) await offered(offer);
    else if (r.fight.ringing) await ring();
    else if (G.auto) {
      await wait(0.02);
      const o = Bot.decide(r, policy);
      if (o.type === "order") R.setOrder(r, o.pid, o.id, o.target);
      else if (o.type === "moved") { sync(); await layout(0.1); }
      else if (o.type === "item") { R.useItem(r, o.i, o.target); sync(); }
      else await ring();
    } else { refresh(); await planning(); await ring(); }
    hud();
  }
  unframe();
  Mood.end();
  U.thread(null);
  F.ruleEl?.remove();
  W.lights.level = 1;
  U.unpin("arc");
  for (const k of ["you:front", "you:back", "foe:front", "foe:back"]) U.unpin("row:" + k);
  U.unpin("die");
  U.unpinAll("i:");
  U.tip(null);
  T.handle(null);
  T.T.pace = 1;
  T.T.bell.userData.brass.emissive.setRGB(0, 0, 0);
  if (!r.fight) { await Clearing.leave(); return []; }
  const won = r.fight.over === "won";
  // the last one is dust before anybody leaves the table
  if (won) { await Promise.race([F.dust?.dust, wait(3.6)]); await beat(0.6); }
  else await wait(1.2);
  U.unpinAll("b:");
  // whoever doesn't know her name yet sees her only now, and only for a moment
  if (won && !r.named && Clearing.on()) Clearing.herself(new THREE.Vector3(0.025, Y, rowZ("foe", "back")));
  await Clearing.end(won);
  Blood.release(F.group);
  F.candle?.userData.fire.userData.stop();
  T.unpickable(F.candleHit);
  F = null;
  return R.finishFight(r);
}
export function forget() { F = null; Mood.end(0); }

/** The thread, the preview's markers and the bell's glint. */
function frame() {
  if (!F) return;
  for (const m of F.markers) m.rotation.y = G.time * 2;
  for (const u of F.units.values()) if (u.side === "you") { const to = u.st.hidden && !u.dead ? 1 : 0; if (to || u.pale) { u.pale = to > (u.pale || 0) ? Math.min(1, (u.pale || 0) + 0.03) : Math.max(to, u.pale - 0.03); M.ghost(u.fig, u.pale); } }
  for (const m of F.threads) m.userData.run?.(G.time);
  for (const u of F.units.values()) if (u.strings && !u.dead) {
    const s = Math.sin(G.time * 1.1 + u.h * 40 + u.g.position.x * 9);
    u.fig.rotation.z = 0.035 * s;
    u.strings.children.forEach((m, i) => { m.rotation.z = -0.04 * s + m.userData.x * 1.6; m.rotation.x = 0.05 * Math.sin(G.time * 0.8 + i); });
  }
  for (const m of Object.values(F.lit)) m.material.opacity = G.reducedFlicker ? 0.34 : 0.31 + 0.1 * Math.sin(G.time * 2.4);
  Pocket.state(canOrder(), F.using?.i ?? -1);
  const mine = F.using && Pocket.at(F.using.i);
  if (mine) {
    U.thread(W.project(mine), unit(F.over) ? W.project(chest(unit(F.over))) : U.mouse, F.using.tone);
  } else if (F.aim && F.lifted) {
    const from = W.project(chest(F.lifted));
    const to = unit(F.over) ? W.project(chest(unit(F.over))) : U.mouse;
    U.thread(from, to, toneOf(F.aim.id, F.over));
  } else U.thread(null);
  const spent = canOrder() && living("you").every((u) => u.swallowed || u.captive || R.orderOf(run(), u.key) || u.st.held);
  T.T.bell.userData.brass.emissive.setRGB(1, 0.6, 0.2).multiplyScalar(spent ? 0.07 + 0.05 * Math.sin(G.time * 3) : 0);
}
/** For the thumbnail and tests: a piece lifted with its orders, optionally aiming. */
export function show(pid, actionId) {
  const u = unit(pid);
  if (!u || !canOrder()) return;
  lift(u);
  if (actionId) { choose(F.acts.find((a) => a.id === actionId)); if (F.targets?.length) aimAt(F.targets[0]); U.mouse.x = 0; }
}
