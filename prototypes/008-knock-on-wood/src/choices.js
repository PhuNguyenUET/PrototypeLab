// Everything a square asks of you. What is given after a fight lies there as cards; everything else is a set that
// stands on the table (stage.js, sets.js), with things to take hold of.
import * as W from "./world.js";
import * as M from "./minis.js";
import * as Team from "./team.js";
import * as A from "./audio.js";
import * as U from "./ui.js";
import * as T from "./table.js";
import * as Ahead from "./ahead.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import * as Relics from "./relics.js";
import * as Goods from "./goods.js";
import * as Keep from "./keep.js";
import { heirloomName } from "./things.js";
import * as Bot from "./bot.js";
import * as St from "./stage.js";
import * as Unease from "./unease.js";
import { SETS } from "./sets.js";
import { card, pickPiece, choose, skillCard, swapCard, headCard, bladeCard, face, numbers, openBox, boxOpen, linesNode, defLines } from "./cards.js";

const { THREE, G, mesh, plain, tween, wait } = W;
const run = () => T.run();

// ---------- telling what happened ----------
const nameOf = (id) => D.ROLES[id]?.name || "";
let door = null; // the line about what is behind a door, while it is being read
export function toast(text, icon, id) {
  if (G.auto) return;
  let list = U.layers.lines.parentElement.querySelector(".toasts");
  if (!list) { list = U.el("div", "toasts"); U.layers.lines.parentElement.append(list); }
  const t = U.el("p", "paper toast");
  if (icon) t.append(Relics.ico(id, icon));
  t.append(U.el("span", "", text));
  list.append(t);
  wait(3.2).then(() => t.remove());
}
const STAT = { atk: ["sword", "Attack"], guard: ["shield", "Guard"], hp: ["heart", "HP"], roll: ["die", "All rolls"] };
export async function announce(events, { won = false } = {}) {
  for (const e of events) {
    const who = nameOf(e.who);
    switch (e.t) {
      case "say": await U.line(e.text); break;
      case "verse": { const l = U.line(e.text, { cls: "verse", hold: 4 }); if (D.DOORS[e.kind]) door = l; break; }
      case "move": Ahead.pass(e.from, e.to); await T.hop(e.from, e.to); break;
      case "heal": if (e.n > 0) toast(`${who} +${e.n}`, "heart"); break;
      case "hit": if (e.n > 0) { toast(`${who} −${e.n}`, "heart"); A.clack(undefined, 0.5); } break;
      case "max": toast(`${who} ${e.n > 0 ? "+" : "−"}${Math.abs(e.n)} max HP`, "heart"); break;
      case "allUp": toast(`All pieces ${[e.atk && `Attack +${e.atk}`, e.guard && `Guard +${e.guard}`, e.max && `+${e.max} max HP`].filter(Boolean).join(", ")}`, STAT[e.atk ? "atk" : e.guard ? "guard" : "max"]?.[0] || "heart"); break;
      case "carve": toast(`${who} ${STAT[e.stat][1]} ${e.n < 0 ? "−" : "+"}${Math.abs(e.n)}`, STAT[e.stat][0]); break;
      case "omen": Unease.noticed(e.id); break;
      case "dropped": { const it = D.RELICS[e.id] || D.KEEPSAKES[e.id]; if (it) toast(`${it.name} stays here`, it.icon, e.id); Keep.sync(); break; }
      case "back": if (e.as) { const b = D.BACK[e.as]; await U.line(e.tell ? `${who}: ${b.name}. ${b.good} ${b.bad}` : `${who}. ${b.name}.`, { hold: e.tell ? 5.5 : 2.4 }); T.syncSide(); break; }
        await U.line(D.TAKEN.back.replace("{name}", who), { hold: 4 }); T.syncSide(); break;
      case "join": toast(`${who} ${e.where === "shelf" ? "waits on the shelf" : "stands on the board"}`, "piece"); T.syncSide(); break;
      case "lose": toast(`${who} is gone`, "skull"); T.syncSide(); break;
      case "die": await U.line(`${who}. ${D.TEXT.lost[0]}`); T.syncSide(); break;
      case "item": { const x = D.ITEMS[e.id]; toast(D.ITEM_TEXT.got.replace("{name}", x.name), x.icon, e.id); break; }
      case "small": toast(D.SMALL[e.id].effect, D.SMALL[e.id].icon, "s:" + e.id); Keep.sync(); break;
      case "keepsake": await Keep.found(e.id, D.KEEPSAKES[e.id]); break;
      case "trophy": await Keep.found(e.id, D.TROPHIES[e.id]); break;
      case "relic": await Keep.found(e.id, D.RELICS[e.id]); break;
      case "head": toast(D.HEADS[e.id]?.name || "A head", "skull"); break;
      case "skill": if (!e.out) { toast(`${who}: ${D.SKILLS[e.id].name}`, D.SKILLS[e.id].icon); break; } // falls through: it had to forget one
      case "trade": toast(`${who} lost ${D.SKILLS[e.out].name}, gained ${D.SKILLS[e.id].name}`, "swap"); break;
      case "sharpen": toast(`${who}: ${D.SKILLS[e.id].name} sharpened`, D.SKILLS[e.id].icon); break;
      case "buttons": if (won) await Keep.buttons({ look: true, back: false }); else Keep.buttons(); break;
      case "passive": toast(`${who}: ${D.HABITS[e.id].name}`, D.HABITS[e.id].icon); T.syncSide(); break;
      case "drink": toast(`${who}: ${D.BREWS[e.id].cant}. ${D.UI.brewLeft(D.BREWS[e.id].fights)}`, D.BREWS[e.id].icon); break;
      case "room": toast(`${who} can hold 4 skills`, "book"); break;
      case "taken": if (run().taken === e.who) await U.line(D.TAKEN.gone.replace("{name}", who), { hold: 5 }); break;
      case "gripped": toast("Your hand won't close", "knock"); break;
      case "knocks": if (e.n) toast(`${e.n > 0 ? "+" : "−"}${Math.abs(e.n)} knocks`, "knock"); break;
      case "puzzle": await U.line(e.text); break;
      case "page": await U.line(e.text, { cls: "verse" }); break;
      default: break;
    }
  }
}

/** The table holds only so much: one of the relics stays behind. */
async function full() {
  const r = run();
  const id = await spread(({ put, cards, done }) => {
    put(D.FULL.title, D.FULL.note);
    for (const id of R.leavable(r)) { const k = D.KEEPSAKES[id] || D.RELICS[id]; cards.append(card({ icon: k.icon, pic: id, name: k.name, value: k.effect, text: k.text }, () => done(id))); }
  }, { auto: "bot", cls: "spread--full" });
  return id === "bot" ? bot() : R.leaveRelic(r, id);
}
/** One of the few things that stay with you for good. */
export async function heirloom(h, level) {
  if (G.auto) return;
  const gen = G.gen, veil = U.el("div", "veil heirloom"), paper = U.el("div", "paper heirloom__card");
  paper.append(Relics.ico(heirloomName(h.id), h.icon, "heirloom__icon"), U.el("h3", "", h.name), U.rule(h.effect[level - 1]), U.el("p", "dim", h.text));
  veil.append(U.el("h2", "", level > 1 ? "It has got better at it." : "This one stays with you."), paper);
  A.play("toll", { gain: 0.16 });
  await new Promise((resolve) => {
    const b = U.button("Keep it", () => { if (gen === G.gen) { veil.remove(); resolve(); } });
    b.dataset.back = "1";
    veil.append(b);
    U.layers.over.append(veil);
    b.focus({ preventScroll: true });
  });
}

// ---------- the spread: what lies on the table for the choice ----------
/** title, text, cards (nodes), foot (nodes). Resolves with what a button handed to done(). */
function spread(build, { auto, cls = "" } = {}) {
  const gen = G.gen;
  return new Promise((resolve) => {
    const box = U.el("section", "spread " + cls);
    const done = (v) => { if (gen !== G.gen || !box.isConnected) return; box.remove(); U.tip(null); resolve(v); };
    const head = U.el("header"), cards = U.el("div", "cards"), foot = U.el("div", "spread__foot");
    box.append(head, cards, foot);
    U.layers.screen.textContent = "";
    U.layers.screen.append(box);
    const put = (title, text) => { if (title) head.append(U.el("h2", "", title)); if (text) head.append(U.el("p", "spread__text", text)); };
    build({ put, cards, foot, done });
    if (G.auto) wait(0.02).then(() => done(auto));
    else box.querySelector("button:not(.card--off)")?.focus({ preventScroll: true });
  });
}
const plainButton = (label, fn, back) => { const b = U.button(label, fn); if (back) b.dataset.back = "1"; return b; };

// ---------- a set on the table ----------
const commit = () => T.T.ctx.commit();
async function staged(kind, data = {}) {
  const set = SETS[kind], models = typeof set.models === "function" ? set.models(data) : set.models;
  // the big places bring things that are only fetched when they are needed
  await Promise.all([Goods.need(set.goods || []), W.loadModels(null, models || []), M.load((set.minis || []).filter((n) => !M.ready(n))), W.texturesReady(set.textures || [])]);
  await St.open(kind, set, data);
  return set;
}
const bot = () => { Bot.step(run(), T.meta()); return []; };
const held = () => [...run().party, ...run().shelf];
const LEAVE = -1;

// ---------- forget a skill ----------
async function forgetFor(pid, id) {
  const p = run().pieces[pid];
  if (!R.learnFull(p)) return undefined;
  if (G.auto) return R.slotted(p)[0].id;
  return choose(D.UI.replace(R.slotsOf(p)), R.forgettable(p).map((s) => ({ id: s.id, ...skillCard(s.id, {}, s.up, s.mod) })));
}
/** A consumable, and a hand with three in it already: which one stays here? undefined: there is room. null: not after all. */
const itemCard = (id) => { const x = D.ITEMS[id]; return { icon: x.icon, pic: id, name: x.name, value: x.effect, text: x.text, note: D.ITEM_TEXT.kind }; };
const leaveOne = async () => (R.itemRoom(run()) ? undefined : choose(D.ITEM_TEXT.full, R.items(run()).map((id, i) => ({ id: i, ...itemCard(id) }))));
/** Which of its skills goes, so that another can have its place. Its own one can go too. */
const skillOut = (pid) => choose(D.UI.swapOut, R.skillsOf(run().pieces[pid]).map((s) => ({ id: s.id, ...skillCard(s.id, {}, s.up, s.mod) })));
const canTake = (id) => (pid) => (R.canLearn(run().pieces[pid], id) ? { note: R.learnFull(run().pieces[pid]) ? "Must forget one" : "" } : { off: true });

// ---------- after a fight, and other gifts ----------
/** A card that changes something one of them can do already: whose, and which. */
function putCard(o, fn) {
  const x = (o.kind === "mod" ? D.MODS : D.EDGES)[o.id], s = o.kind === "mod" ? D.SKILLS[o.skill] : { icon: "sword", name: D.UI.attack }, value = U.el("span", "card__value card__whose");
  value.append(U.el("span", "", nameOf(o.pid)), U.stat(s.icon, s.name));
  return card({ art: face(o.pid), icon: x.icon, name: x.name, value, lines: [{ icon: x.icon, text: x.text }], cls: "card--piece card--sharp card--put" }, fn);
}
async function reward(p) {
  const r = run();
  const i = await spread(({ put, cards, foot, done }) => {
    put(p.must ? D.UI.swapFor(D.SKILLS[p.options[0].out].name) : D.UI.takeOne);
    p.options.forEach((o, i) => {
      if (o.kind === "swap") return cards.append(card(swapCard(o), () => done(i)));
      if (o.kind === "item") return cards.append(card(itemCard(o.id), () => done(i)));
      if (o.kind === "mod" || o.kind === "edge") cards.append(putCard(o, () => done(i)));
      else if (o.kind === "skill") cards.append(card(skillCard(o.id, {}, o.up), () => done(i)));
      else if (o.kind === "passive") { const x = D.HABITS[o.id]; cards.append(card({ icon: x.icon, name: x.name, value: D.UI.passive, lines: [{ icon: x.icon, text: x.text }] }, () => done(i))); }
      else if (o.kind === "carve") { const c = D.CARVE[o.stat]; cards.append(card({ icon: c.icon, name: c.name, value: c.text }, () => done(i))); }
      else { const k = D.KEEPSAKES[o.id]; cards.append(card({ icon: k.icon, pic: o.id, name: k.name, value: k.effect, text: k.text }, () => done(i))); }
    });

    if (!p.must) foot.append(plainButton(p.free ? D.UI.leave : `${D.UI.skip}  +${D.BUTTONS.skip}`, () => done(-1), true));
  }, { auto: "bot" });
  if (i === "bot") { Bot.step(r, T.meta()); return []; }

  if (i === -1) return R.chooseReward(r, -1);
  const o = p.options[i];
  if (o.kind === "keepsake" || o.pid) return R.chooseReward(r, i);
  if (o.kind === "item") { const out = await leaveOne(); return out === null ? [] : R.chooseReward(r, i, undefined, out); }
  if (o.kind === "swap") {
    const pid = await pickPiece(D.UI.whichPiece, (id) => ({ off: !R.canTrade(r.pieces[id], o.id) })), out = pid && await skillOut(pid);
    return out ? R.chooseReward(r, i, pid, out) : [];
  }
  const pid = await pickPiece(D.UI.whichPiece, o.kind === "skill" ? canTake(o.id) : o.kind === "passive" ? (id) => { const x = D.HABITS[r.pieces[id].passive]; return x ? { note: D.UI.replaces(x.name), off: r.pieces[id].passive === o.id } : {}; } : () => ({}));
  if (!pid) return [];
  const forget = o.kind === "skill" ? await forgetFor(pid, o.id) : undefined;
  if (forget === null) return [];
  return R.chooseReward(r, i, pid, forget);
}
/** A chest that was not there before: it is opened by hand, and what was in it comes up out of it. */
async function chest(p) {
  const r = run(), X = D.CHEST_TEXT, c = D.CHESTS[p.kind], box = !!D.DARES[p.kind];
  if (G.auto) return bot();
  const fresh = St.on() !== "chest", set = await staged("chest", p);
  if (fresh && R.hint(T.meta(), "chest:" + p.kind)) U.line(X.say[p.kind], { cls: "verse", hold: 3.5 });
  const relics = c.relics && c.relics + (p.kind === "elite" && R.has(r, "coin") ? 1 : 0), n = (t, k) => (k ? t.replace("{n}", k) : "");
  const i = await St.ask({ spots: [{ id: 0, label: box ? X.look : X.open, tip: [n(X.relics, relics), n(c.fine ? X.fine : X.cards, c.cards), c.item && X.item, n(X.buttons, c.buttons)].filter(Boolean).join(". "), ...set.spot(p.kind) }], foot: [{ id: LEAVE, label: box ? X.go : X.leave, back: true }] });
  if (i === LEAVE) return R.openChest(r, false);
  const events = R.openChest(r);
  commit();
  await set.open(p.kind, { relics: r.pending.find((x) => x.type === "keepsake")?.options || [], cards: r.pending.find((x) => x.type === "reward")?.options.length || 0, buttons: !!c.buttons, items: events.filter((e) => e.t === "item").map((e) => e.id) });
  return events;
}
/** What a boss leaves: its head, and three things that come up round it. One of them is yours, the others go back down. */
async function trophy(p) {
  const r = run(), X = D.TROPHY_TEXT;
  if (G.auto) return bot();
  const gen = G.gen, fresh = St.on() !== "trophy", set = await staged("trophy", p);
  if (fresh) { await set.rise(); if (gen !== G.gen) return []; }
  const label = (id) => { const x = D.TROPHIES[id], c = U.el("span", "paper trophy"); c.append(U.el("b", "", x.name), U.rule(x.effect, "", "span"), U.el("i", "", x.text)); return c; };
  const i = await St.ask({ text: X.say, spots: p.options.map((id, i) => ({ id: i, label: D.TROPHIES[id].name, card: label(id), ...set.spot(i) })) });
  const events = R.chooseTrophy(r, i);
  commit();
  await set.taken(i);
  return events;
}
async function keepsake(p) {
  const r = run();
  const i = await spread(({ put, cards, foot, done }) => {
    put(D.UI.takeOne, p.text);
    p.options.forEach((id, i) => { const k = D.KEEPSAKES[id]; cards.append(card({ icon: k.icon, pic: id, name: k.name, value: k.effect, text: k.text }, () => done(i))); });
    foot.append(plainButton(D.UI.leave, () => done(-1), true));
  }, { auto: 0 });
  return R.chooseKeepsake(r, i);
}
async function carve() {
  const r = run();
  const stat = await spread(({ put, cards, done }) => {
    put("A knife, and a steady hand");
    for (const [k, c] of Object.entries(D.CARVE)) cards.append(card({ icon: c.icon, name: c.name, value: c.text }, () => done(k)));
  }, { auto: "atk" });
  const pid = await pickPiece(D.UI.whichPiece);
  return pid ? R.chooseCarve(r, pid, stat) : [];
}
function sharpenPick(title, cancel) {
  const r = run();
  return spread(({ put, cards, foot, done }) => {
    put(title);
    for (const x of R.sharpenable(r)) {
      const mod = r.pieces[x.pid].mods?.[x.id], now = R.skillDef(x.id, false, mod), then = R.skillDef(x.id, true, mod);
      const what = then.cd < now.cd ? "Rests a turn less" : then.base === undefined || then.base === now.base ? "" : `Its number: +${then.base - now.base}`;
      cards.append(card({ art: face(x.pid), icon: now.icon, name: now.name, value: nameOf(x.pid), lines: defLines(then), note: what, cls: "card--piece card--sharp" }, () => done(x)));
    }
    if (cancel) foot.append(plainButton(D.UI.back, () => done(null), true));
  }, { auto: R.sharpenable(r)[0] || null });
}
async function sharpen() {
  const x = await sharpenPick(D.CAMP_TEXT.sharpen, false);
  return x ? R.chooseSharpen(run(), x.pid, x.id) : [];
}
async function piece(p) {
  const r = run();
  if (G.auto) return bot();
  const set = await staged("found", p);
  // any of them can be looked at, and put down again; only leaving is for good
  let i, leave;
  for (;;) {
  i = await St.ask({ text: D.PIECE_TEXT.intro, foot: [{ id: LEAVE, label: D.PIECE_TEXT.go, back: true }],
    spots: p.options.map((id, i) => ({ id: i, label: "Turn it over", at: [(i - (p.options.length - 1) / 2) * 0.18, 0.07, 0.09], r: 0.06, h: 0.06, glow: St.S.lying[i].userData.glow })) });
  if (i < 0) return R.takePiece(r, -1);
  await set.turn(i);
  const id = p.options[i], h = D.ROLES[id], s = D.SKILLS[h.skill], b = D.BASIC[id];
  const yes = await spread(({ cards, foot, done }) => {
    const body = U.el("span", "card__body"), n = U.el("span", "numbers");
    n.append(U.stat("heart", h.hp, "HP"), U.stat("sword", "+" + h.atk, "Attack"), U.stat("shield", "+" + h.guard, "Guard"));
    body.append(n);
    cards.append(card({ name: h.name, value: body, lines: [{ title: b.name, icon: "sword" }, { icon: b.icon, text: b.text }, { title: s.name, icon: s.icon }, ...defLines(s)], note: R.aboutOf(r, id), cls: "card--piece" }, () => done(true)));
    foot.append(plainButton(D.PIECE_TEXT.take, () => done(true)), plainButton(D.PIECE_TEXT.leave, () => done(false), true));
  }, { cls: "spread--side" });
  if (yes) break;
  await set.lay(i);
  }
  if (held().length >= D.PARTY_MAX + D.SHELF_MAX) {
    leave = await pickPiece(D.PIECE_TEXT.full);
    if (!leave) return [];
  }
  return R.takePiece(r, i, leave);
}

// ---------- events ----------
/** Lets an act of an event be done by hand, then lets the set play out what came of it. */
async function event(p) {
  const r = run();
  if (G.auto) return bot();
  const info = R.eventInfo(r), fresh = St.on() !== info.id, set = await staged(info.id, info), leave = info.acts.find((a) => a.do === "leave");
  const say = () => U.line(info.bound ? `${info.text} ${info.bound}` : info.text, { cls: "verse", hold: info.bound ? 7 : 4.5 });
  // after the line about the door, if nothing has been done or said meanwhile
  if (fresh) { const first = door, gen = G.gen; door = null; if (first) first.then(() => { if (gen === G.gen && St.on() === info.id && !U.layers.lines.querySelector(".print:not(.hint)")) say(); }); else say(); }
  const spots = [];
  info.acts.forEach((a, i) => {
    if (a === leave || (a.off && a.why === D.EVENT_WHY.done)) return;
    const at = typeof set.place === "function" ? set.place(a) : set.place[a.do];
    spots.push({ ...at, glow: at.glow, id: i, icon: a.icon, label: a.head ? headCard(a.head).name : a.label, tip: a.note, off: a.off, why: a.off ? a.why : "" });
  });
  const i = await St.ask({ spots, foot: leave ? [{ id: LEAVE, label: leave.label, back: true }] : [] });
  const a = i === LEAVE ? leave : info.acts[i], act = { do: a.do, i: a.i };
  if (a.need === "piece") {
    act.pid = await St.who(a.label, (id) => (a.do === "bury" && !R.canBury(r, id) ? { off: true, tip: D.EVENT_WHY.again } : { tip: a.note }));
    if (!act.pid) return [];
  } else if (a.need === "brew") {
    act.pid = await St.who(a.label, (id) => (R.canDrink(r.pieces[id], a.do) ? { tip: a.note } : { off: true }));
  } else if (a.need === "room") {
    act.pid = await St.who(a.label, (id) => (R.canRoom(r.pieces[id]) ? { tip: a.note } : { off: true, tip: D.UI.room }));
    if (!act.pid) return [];
  } else if (a.need === "skill") {
    act.pid = await St.who(a.label, (id) => (R.canOpen(r, id) ? { tip: a.note } : { off: true }));
    act.out = act.pid && await skillOut(act.pid);
    if (!act.out) return [];
  } else if (a.need === "cross") {
    const T0 = D.EVENTS[info.id][a.do], own = (id) => D.SKILLS[R.ownSkill(r.pieces[id])?.id], says = (id) => ({ tip: `Its own skill: ${own(id).name}` });
    act.a = await St.who(T0.first, (id) => (held().some((x) => R.canCross(r.pieces[id], r.pieces[x])) ? says(id) : { off: true }));
    if (!act.a) return [];
    St.man(act.a).g.userData.glow(0xffb060, 0.5);
    act.b = await St.who(T0.second, (id) => (R.canCross(r.pieces[act.a], r.pieces[id]) ? says(id) : { off: true }));
    if (!act.b) return [];
  } else if (a.need === "two") {
    act.a = await St.who("Which one is given?", () => ({}));
    if (!act.a) return [];
    St.man(act.a).g.userData.glow(0xb02818, 0.7);
    act.b = await St.who("Which one is it given to?", (id) => (id === act.a ? { off: true } : { tip: a.note }));
    if (!act.b) return [];
  }
  const events = R.eventAct(r, act);
  if (!events.length) return events;
  commit();
  await set[act.do]?.(act, events, info);
  St.lineUp();
  return events;
}

// ---------- the camp ----------
async function camp() {
  const r = run(), T0 = D.CAMP_TEXT;
  if (G.auto) return bot();
  const fresh = St.on() !== "camp", set = await staged("camp"), info = R.campInfo(r);
  if (fresh) U.line(T0.intro[r.act % 3], { cls: "verse", hold: 3.5 });
  const spots = [];
  if (info.rest) spots.push({ id: "rest", label: T0.rest, tip: `${T0.restNote} ${Math.round(R.campHeal(r) * 100)}% of their max HP`, ...set.spots.rest });
  if (!info.warmed) spots.push({ id: "sharpen", label: T0.sharpen, tip: T0.sharpenNote, off: !info.sharpen, ...set.spots.sharpen });
  if (info.swap) spots.push({ id: "swap", label: T0.swap, tip: T0.swapNote, ...set.spots.swap });
  spots.push({ id: "warm", label: T0.warm, tip: T0.warmNote, off: info.warm.every((w) => w.off), ...set.spots.warm });
  const foot = [{ id: LEAVE, label: D.UI.goOn, back: true }];
  const what = await St.ask({ spots, foot });
  if (what === LEAVE) return R.campLeave(r);
  if (what === "rest") { const events = R.campRest(r); commit(); await set.rest(); return events; }
  if (what === "swap") { const events = R.campSwap(r); commit(); await set.swap(); return events; }
  if (what === "sharpen") {
    const x = await sharpenPick(T0.sharpen, true);
    if (!x) return [];
    const events = R.campSharpen(r, x.pid, x.id);
    commit();
    await set.sharpen(x.pid);
    return events;
  }
  const odds = Object.fromEntries(info.warm.map((w) => [w.pid, w]));
  const pid = await St.who(T0.warm + "?", (id) => ({ off: odds[id].off, tip: odds[id].chance ? `${T0.warmNote}. ${Math.round(odds[id].chance * 100)}% chance: you lose this piece for good` : T0.warmNote }));
  if (!pid) return [];
  const was = St.S.seated;
  if (was && was !== pid && St.man(was)) await St.goHome(was);
  const events = R.campWarm(r, pid);
  commit();
  await set.warm(pid, events.some((e) => e.t === "taken"));
  St.lineUp();
  return events;
}

// ---------- the blade ----------
async function saw() {
  const r = run();
  if (G.auto) return bot();
  const p = r.pending[0], fresh = St.on() !== "saw", set = await staged("saw");
  let events = [], pid = p.pid;
  if (!pid) {
    if (fresh) U.line(D.SAW_TEXT.intro, { cls: "verse", hold: 3 });
    const loses = (id) => { const q = r.pieces[id]; return q.head === "bare" ? D.SAW_TEXT.keeps : `${D.SAW_TEXT.loses}: ${[R.basicOf(q).name, R.ownSkill(q) && D.SKILLS[R.ownSkill(q).id].name, R.slotted(q).length && D.SAW_TEXT.one].filter(Boolean).join(", ")}`; };
    pid = await St.who(D.SAW_TEXT.which, (id) => ({ tip: loses(id) }), D.SAW_TEXT.wait);
    if (!pid) return R.sawLeave(r);
    await set.lay(pid);
    const bare = r.pieces[pid].head === "bare";
    // the rope is there: nothing falls until you take it
    if (!bare) {
      set.close();
      if (!(await St.tap(D.SAW_TEXT.rope, (k, down) => set.haul(k, down, pid), { secs: 1.9 }))) { await set.unhaul(); await set.unlay(pid); return []; }
    }
    events = R.sawCut(r, pid);
    commit();
    T.syncSide();
    if (!bare) await set.fall(pid, events.find((e) => e.t === "cut").lost.map((id) => D.SKILLS[id])); // only now is it seen which
  } else { await set.lay(pid, true); }
  // and now it needs another
  const offers = R.sawOffers(r), spots = await set.offer(offers, pid);
  const i = await St.ask({ text: D.SAW_TEXT.onto, spots: offers.map((o, k) => {
    const c = o.stroke ? bladeCard(o) : headCard(o.head === "own" ? pid : o.head), s = o.knows && skillCard(o.knows);
    return { id: k, label: o.head === "own" ? D.SAW_TEXT.own : c.name, ...spots[k], tip: c.value, body: () => linesNode([...c.lines, ...(s ? [{ title: s.name, icon: s.icon }, ...s.lines] : [])]), why: c.note };
  }) });
  const o = offers[i], more = R.sawTake(r, i), q = r.pieces[pid];
  commit();
  await set.raise(pid, i, [o.stroke ? D.STROKES[o.stroke].name : `Attack ${R.describe(r, pid).atk}`, ...R.skillsOf(q).filter((s) => s.own || s.id === o.knows).map((s) => D.SKILLS[s.id].name)]);
  set.heads();
  await St.goHome(pid);
  T.syncSide();
  return more;
}

// ---------- the Mouth ----------
async function mouth() {
  const r = run(), o = D.MOUTH.offers;
  if (G.auto) return bot();
  const fresh = St.on() !== "mouth", set = await staged("mouth");
  const holds = R.mouthHolds(r);
  if (fresh) U.line(holds ? `${D.MOUTH.intro} ${D.BOUND.mouth.text}` : D.MOUTH.intro, { cls: "verse", hold: holds ? 6 : 3.5 });
  const can = (kind) => held().some((id) => R.canFeed(r, kind, id));
  const kind = await St.ask({ foot: holds ? [] : [{ id: "nothing", label: o.nothing.name, tip: o.nothing.note, back: true }],
    spots: ["piece", "head"].map((k) => ({ id: k, label: o[k].name, tip: o[k].note, off: !can(k), ...set.spots[k] })) });
  if (kind === "nothing") { const events = R.mouthGive(r, "nothing"); commit(); await set.refuse(); return events; }
  const pid = await St.who(D.MOUTH.choose, (id) => { const x = D.RELICS[D.ROLES[id].relic]; return { off: !R.canFeed(r, kind, id), tip: kind === "piece" ? `${x.name}: ${x.effect}` : o.head.note }; });
  if (!pid) return [];
  const m = St.man(pid);
  let g = m.g;
  if (kind === "head") {
    const h = r.pieces[pid].head;
    g = M.looseHead(h === "own" ? pid : h, { h: 0.05, finish: D.HEADS[h] ? "paint" : "oak" });
    g.position.copy(m.g.position).setY(0.09);
    St.S.g.add(g);
    if (m.g.userData.head) m.g.userData.head.visible = false;
    A.play("break2", { gain: 0.35 });
  }
  await set.over(g);
  await W.tween(0.5, (k) => set.push(g, k)); // in it goes
  const events = R.mouthGive(r, kind, pid);
  commit();
  await set.swallow(g);
  g.removeFromParent();
  if (kind === "piece") St.S.men.delete(pid);
  St.lineUp();
  T.syncSide();
  return events;
}

// ---------- the coat ----------
async function pedlar(p) {
  const r = run();
  if (G.auto) return bot();
  const fresh = St.on() !== "pedlar", set = await staged("pedlar", p);
  if (fresh) U.line(D.PEDLAR_TEXT.greet, { cls: "verse", hold: 4 });
  const spots = [], pay = {};
  const good = (id, c, item, i = 0) => {
    const g = St.S.goods[id], cost = R.pedlarPrice(r, item, i);
    if (!g) return;
    pay[id] = { item, i };
    spots.push({ id, label: c.name, name: c.name, bare: true, below: true, icon: c.icon, tip: c.lines ? [c.value, linesNode(c.lines)] : [c.value, c.text].filter((x) => typeof x === "string" && x).join(". "), cost, off: r.buttons < cost, why: r.buttons < cost ? D.EVENT_WHY.buttons : "", at: [g.x, 0.004, g.z + 0.045], r: 0.055, h: 0.07, glow: g.g.userData.glow });
  };
  p.skills.forEach((id, i) => id && good("skill" + i, skillCard(id), "skill", i));
  p.keepsakes.forEach((id, i) => { if (id) { const k = D.KEEPSAKES[id]; good("keepsake" + i, { icon: k.icon, pic: id, name: k.name, text: k.effect }, "keepsake", i); } });
  (p.items || []).forEach((id, i) => { if (id) { const x = D.ITEMS[id]; good("item" + i, { icon: x.icon, name: x.name, value: D.ITEM_TEXT.kind, text: x.effect }, "item", i); } });
  if (p.head) good("head", headCard(p.head), "head");
  if (p.oil) good("oil", { icon: "drop", name: "Oil", text: "All pieces heal 10" }, "oil");
  if (p.knock) good("knock", { icon: "knock", name: "A Knock", text: "One more free knock" }, "knock");
  const foot = [{ id: LEAVE, label: D.UI.leave, back: true }];
  if (held().length > 1) foot.unshift({ id: "sell", label: "Sell a piece", tip: `For ${D.PEDLAR.sell} Buttons` });
  const id = await St.ask({ spots, foot });
  if (id === LEAVE) { await U.line(D.PEDLAR_TEXT.bye, { hold: 1.4 }); return R.pedlarLeave(r); }
  if (id === "sell") {
    const pid = await St.who("Which one is for sale?", () => ({ tip: `For ${D.PEDLAR.sell} Buttons` }));
    if (!pid) return [];
    const events = R.pedlarSell(r, pid);
    commit();
    await set.sell(pid);
    St.lineUp();
    return events;
  }
  const { item, i } = pay[id];
  let pid, forget;
  if (item === "skill") {
    pid = await pickPiece(D.UI.whichPiece, canTake(p.skills[i]));
    if (!pid) return [];
    forget = await forgetFor(pid, p.skills[i]);
    if (forget === null) return [];
  }
  if (item === "item") { forget = await leaveOne(); if (forget === null) return []; }
  const events = R.pedlarBuy(r, item, i, pid, forget);
  commit();
  if (events.length) await set.sold(id);
  return events;
}

// ---------- the chair ----------
async function chair() {
  const r = run();
  if (G.auto) return bot();
  const set = await staged("chair"), none = D.CHAIR.stakes.findIndex((s) => s.none);
  const holds = R.chairHolds(r);
  U.line(holds ? `${D.CHAIR.text} ${D.BOUND.chair.text}` : D.CHAIR.text, { cls: "verse", hold: holds ? 7 : 4.5 });
  const i = await St.ask({ foot: holds ? [] : [{ id: none, label: D.CHAIR.stakes[none].label, back: true }],
    spots: D.CHAIR.stakes.slice(0, none).map((s, i) => ({ id: i, label: s.label, tip: s.note, off: !R.canStake(r, i), why: R.canStake(r, i) ? "" : "Not enough to put down.", at: set.AT[i], r: 0.06, h: 0.08, glow: St.S.stakes[i].userData.glow })) });
  const events = R.chairPlay(r, i), dice = events.find((e) => e.t === "dice");
  commit();
  if (dice) await set.dice(dice.theirs, dice.mine);
  return events;
}

// ---------- the lectern ----------
/** Three open pages: learn one, or tear the page out for Buttons. */
async function book(p) {
  const r = run(), T0 = D.BOOK_TEXT;
  if (G.auto) return bot();
  const fresh = St.on() !== "book", set = await staged("book", p);
  if (fresh) U.line(T0.intro, { cls: "verse", hold: 3.5 });
  const spots = p.options.map((id, i) => {
    const c = skillCard(id);
    return { id: i, label: c.name, icon: c.icon, tip: linesNode(c.lines), at: [(i - (p.options.length - 1) / 2) * 0.17, 0.004, 0.13], r: 0.055, h: 0.06, below: true, glow: St.S.pages[i]?.userData.glow };
  });
  const i = await St.ask({ spots, foot: [{ id: LEAVE, label: `${T0.tear}  +${D.BUTTONS.tear}`, tip: T0.tearNote }] });
  if (i === LEAVE) { await set.tear(); return R.bookTear(r); }
  const id = p.options[i];
  const pid = await pickPiece(D.UI.whichPiece, canTake(id));
  if (!pid) return [];
  const forget = await forgetFor(pid, id);
  if (forget === null) return [];
  const events = R.bookLearn(r, i, pid, forget);
  commit();
  if (events.length) await set.learn(pid);
  return events;
}

// ---------- between boards (part 2 walks the house) ----------
async function house() {
  const r = run(), h = r.house;
  const id = await spread(({ put, cards, foot, done }) => {
    put("The House", "Whatever you find is yours.");
    for (const id of R.smallFinds(r)) if (!h.taken.includes(id)) cards.append(card({ icon: D.SMALL[id].icon, pic: "s:" + id, name: D.SMALL[id].name, value: D.SMALL[id].effect, cls: "card--choice" }, () => done(id)));
    foot.append(plainButton("Back to the table", () => done(null), true));
  }, { auto: R.smallFinds(r).find((x) => !h.taken.includes(x)) ?? null });
  return id ? R.takeFind(r, id) : R.leaveHouse(r);
}

/** Not finished: the last square goes in, and the board turns over. */
async function turn() {
  const r = run();
  let events = [];
  if (G.auto) return R.turnBoard(r);
  await U.line(D.FINAL.turn);
  await T.flip(() => { events = R.turnBoard(r); });
  await U.line(D.FINAL.turned);
  return events;
}
/** She has been called by her name, and offers you something. Afterwards she gets up, or it is over. Returns the events. */
export async function offer(r) {
  if (G.auto) return R.answer(r, R.offers(r).includes("refuse") ? "refuse" : "peace");
  const gen = G.gen, O = D.OFFER, can = R.offers(r);
  for (const l of O.say) { await U.line(l, { cls: "talk", hold: 1.8 + l.length * 0.03 }); if (gen !== G.gen) return []; }
  if (!can.includes("refuse")) { await U.line(O.lost, { hold: 3.6 }); if (gen !== G.gen) return []; }
  const id = await spread(({ cards, done }) => {
    for (const k of can) { const o = O[k]; cards.append(card({ icon: o.icon, name: o.label, value: o.value, text: o.note }, () => done(k))); }
  }, { cls: "spread--offer" });
  if (gen !== G.gen) return [];
  A.play("toll", { gain: 0.16 });
  await U.line(O[id].say, { cls: "talk", hold: 4 });
  return gen === G.gen ? R.answer(r, id) : [];
}
async function final() {
  const r = run(), options = R.finalOptions(r);
  const id = await spread(({ put, cards, done }) => {
    put("", options[0].text || D.FINAL.text);
    for (const o of options) cards.append(card({ name: o.label, note: o.note, cls: "card--choice" }, () => done(o.id)));
  }, { auto: options[0].id });
  return R.finalChoice(r, id);
}

/** Somebody has joined: who stands where, now and until the next one. */
async function arrange() {
  if (G.auto) return bot();
  const gen = G.gen;
  // straight from where the piece was found: what stood there is cleared away in the dark, and the board isn't shown in between
  if (St.on()) await St.close(true); else await St.light({ lamp: 0, glow: 0 }, 0.35);
  if (gen !== G.gen) return [];
  T.T.view = "board";
  T.syncBoard();
  T.restDie();
  const ready = Team.arrange(() => St.light({ lamp: 0, glow: 0 }, 0.35));
  St.light({ lamp: 1, glow: 0 }, 0.6);
  await ready;
  if (gen !== G.gen) return [];
  T.syncSide();
  T.frameBoard(0.01);
  St.light({ lamp: 1, glow: 0 }, 0.6);
  return R.arrangeDone(run());
}

const HANDLERS = { arrange, chest, trophy, reward, keepsake, carve, sharpen, piece, event, camp, saw, mouth, pedlar, chair, book, turn, final, full };
/** Runs the open choice until it is off the list. */
export async function resolve(p, commit) {
  const r = run(), gen = G.gen;
  while (r.pending[0] === p && !r.fight && !r.over) {
    const events = await HANDLERS[p.type](p);
    if (gen !== G.gen) return;
    commit();
    await announce(events || []);
  }
  T.T.props.clear();
}
export async function walkHouse(commit) {
  const r = run(), gen = G.gen;
  if (r.pending[0]) return resolve(r.pending[0], commit);
  const events = await house();
  if (gen !== G.gen) return;
  commit();
  await announce(events);
  if (!r.house) { await U.line(D.TEXT.act[Math.min(2, r.act - 1)]); }
}
