// Paper cards, portraits of the pieces, the "which one?" picker and the box of pieces (Tab).
import * as W from "./world.js";
import * as M from "./minis.js";
import * as A from "./audio.js";
import * as U from "./ui.js";
import * as T from "./table.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import * as Relics from "./relics.js";
import { heirloomName } from "./things.js";
import { skillLines, attackLines, guardLines, restLine } from "./lines.js";

const { THREE, G } = W;
const run = () => T.run();

// ---------- portraits: each piece photographed once against nothing ----------
const shots = new Map();
let studio = null;
export function portrait(pid, head = "own") {
  const key = pid + ":" + head;
  if (shots.has(key)) return shots.get(key);
  const f = M.figure(pid, { h: 1, finish: "oak", head, shadow: false });
  f.rotation.y = 0.35;
  const url = photograph(f, 300, 380, (cam) => {
    const top = new THREE.Box3().setFromObject(f).max.y;
    cam.near = 0.1; cam.far = 20; cam.updateProjectionMatrix();
    cam.position.set(0, top * 0.66, top * 2.75);
    cam.lookAt(0, top * 0.5, 0);
  });
  shots.set(key, url);
  return url;
}
/** The studio: obj against nothing, under a warm lamp and a cold rim. place(camera) aims. Returns a PNG data URL. */
export function photograph(obj, w, h, place) {
  if (!studio) {
    const scene = new THREE.Scene();
    const lamp = new THREE.DirectionalLight(0xffd6a0, 3.2);
    lamp.position.set(-1.2, 1.6, 1.6);
    const rim = new THREE.DirectionalLight(0x8fb0dd, 2.2);
    rim.position.set(1.6, 1.2, -1.2);
    scene.add(new THREE.AmbientLight(0x6a5444, 1.4), lamp, rim);
    const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
    studio = { scene, cam, targets: {} };
  }
  const target = (studio.targets[w + "x" + h] ??= new THREE.WebGLRenderTarget(w, h, { samples: 4 }));
  studio.cam.aspect = w / h;
  studio.scene.add(obj);
  obj.updateMatrixWorld(true);
  place(studio.cam);
  studio.cam.updateProjectionMatrix();
  const r = W.renderer, px = new Uint8Array(w * h * 4);
  const clear = r.getClearAlpha(), colour = r.getClearColor(new THREE.Color());
  r.setRenderTarget(target);
  r.setClearColor(0x000000, 0);
  r.clear();
  r.render(studio.scene, studio.cam);
  r.readRenderTargetPixels(target, 0, 0, w, h, px);
  r.setRenderTarget(null);
  r.setClearColor(colour, clear);
  studio.scene.remove(obj);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d"), img = g.createImageData(w, h);
  const gamma = new Uint8Array(256).map((_, i) => Math.round(255 * Math.min(1, (i / 255) * 1.1) ** (1 / 2.2)));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = ((h - 1 - y) * w + x) * 4, d = (y * w + x) * 4;
    for (let k = 0; k < 3; k++) img.data[d + k] = gamma[px[s + k]];
    img.data[d + 3] = px[s + 3];
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL();
}
export function portraitOf(pid, head, cls = "portrait") {
  const i = U.el("img", cls);
  i.src = portrait(pid, head);
  i.alt = "";
  return i;
}
export const face = (pid, cls) => portraitOf(pid, run()?.pieces[pid]?.head || "own", cls);


/** Icon rows that sum a piece up. */
export function numbers(pid) {
  const d = R.describe(run(), pid), row = U.el("div", "numbers");
  const with_ = (n, die) => (die ? `${n}+d${die}` : n);
  row.append(U.stat("heart", `${d.hp}/${d.max}`, "HP"), U.stat("sword", with_(d.atk, d.atkDie), "Attack, plus the die"), U.stat("shield", with_(d.guard, d.guardDie), "Guard, plus the die"));
  const [hi, hn, ht] = D.HANDS[R.handOf(run().pieces[pid])];
  row.append(U.tipped(U.stat(hi, "", `${hn}. ${ht}`, "post"), () => [U.el("strong", "", hn), U.el("p", "", ht), d.far ? "Its Attack reaches both rows of the enemy, and it can attack from either of yours." : "Its Attack reaches their front row first."]));
  if (d.basic.text) row.append(U.tipped(U.stat(d.basic.icon, "", U.words(`${d.basic.name}. ${d.basic.text}`), "post"), () => [U.el("strong", "", d.basic.name), U.el("p", "tip__flavour", D.UI.basic), U.rule(d.basic.text)]));
  if (d.guardWay) row.append(U.tipped(U.stat(d.guardWay.icon, "", U.words(`${d.guardWay.name}. ${d.guardWay.text}`), "post"), () => [U.el("strong", "", d.guardWay.name), U.el("p", "tip__flavour", D.UI.basicGuard), U.rule(d.guardWay.text)]));
  if (d.brew) row.append(U.tipped(U.stat("bottle", d.brew.left, `${d.brew.cant}. ${D.UI.brewLeft(d.brew.left)}. ${d.brew.then}`, "post stat--brew"), () => brewTip(d.brew)));
  if (d.passive) row.append(U.tipped(U.stat(d.passive.icon, "", U.words(`${d.passive.name}. ${d.passive.text}`), "post"), () => [U.el("strong", "", d.passive.name), U.el("p", "tip__flavour", D.UI.passive), U.rule(d.passive.text)]));
  if (run().pieces[pid].room) row.append(U.stat("book", "", D.UI.room, "post"));
  if (d.post) row.append(U.tipped(U.stat(d.post.icon, "", U.words(d.post.text), "post"), () => [U.el("strong", "", d.post.name), U.rule(d.post.text)]));
  if (d.edge) row.append(U.tipped(U.stat(d.edge.icon, "", U.words(d.edge.text), "post"), () => [U.el("strong", "", d.edge.name), U.rule(d.edge.text)]));
  for (const b of d.backs) row.append(U.tipped(U.stat(b.icon, "", U.words(`${b.name}. ${b.good} ${b.bad}`), "post back"), () => backTip(b)));
  return row;
}
// ---------- what a skill does, a line for each thing ----------
/** Lines on paper. Words that mean something in the rules are explained when they are pointed at. */
export function linesNode(lines) {
  const box = U.el("span", "does");
  for (const l of lines) {
    if (l.title) { const t = U.el("span", "does__title" + (l.rare ? " does__title--rare" : "")); t.append(U.ico(l.icon), l.title); box.append(t); continue; }
    const row = U.el("span", "does__line" + (l.rest ? " does__line--rest" : "")), words = U.el("span");
    words.append(...U.signs(l.text, l.icon));
    row.append(U.ico(l.icon, "sign--" + l.icon), words);
    box.append(row);
  }
  return box;
}
const filled = (lines, v) => lines.map((l) => (l.text ? { ...l, text: l.text.replace("{v}", v) } : l));
/** The lines of something this piece can do, with v for its number. */
export const linesFor = (p, id, v) => filled(id === "guard" ? guardLines(R.guardOf(p)) : id === "attack" ? attackLines(R.basicOf(p), D.EDGES[p.edge], R.headInfo(p).far) : skillLines(R.defOf(p, id)), v);

/** What it came back as. */
export const backTip = (b) => [U.el("strong", "", b.name), ...(b.good ? [U.rule(b.good)] : []), U.rule(b.bad)];
/** The long rest, in words. */
export const slowTip = (cd, left) => [U.el("strong", "", D.SLOW[1]), `${cd - 1} turns after use.`, D.SLOW[2], left ? `Ready in ${left}.` : ""];
export function skillList(pid, full) {
  const list = U.el("ul", "skills");
  const d = R.describe(run(), pid);
  // written out, its plain Attack comes first: that is a skill as well, only that it never rests
  if (full) for (const [way, kind] of [[d.basic, D.UI.basic], [d.guardWay, D.UI.basicGuard], [d.passive, D.UI.passive]]) if (way?.text) {
    const li = U.el("li", "skill"), head = U.el("div", "skill__head");
    head.append(U.ico(way.icon), U.el("b", "", way.name), U.el("span", "skill__kind", kind));
    li.append(head, linesNode([{ icon: way.icon, text: way.text }]));
    list.append(li);
  }
  for (const s of d.skills) {
    const li = U.el("li", "skill"), head = U.el("div", "skill__head");
    head.append(U.ico(s.icon), U.el("b", "", s.name + (s.up ? " +" : "")));
    if (s.mod) head.append(U.tipped(U.ico(s.mod.icon, "skill__mod"), () => [U.el("strong", "", s.mod.name), U.rule(s.mod.text)]));
    const pips = U.el("span", "skill__cd");
    if (s.slow) {
      pips.append(U.ico("slow", "skill__slow"), U.el("b", "", s.left ? `${s.left}/${s.cd}` : s.cd));
      U.tipped(pips, () => slowTip(s.cd, s.left));
    } else {
      pips.title = `Ready every ${s.cd} turns`;
      for (let i = 0; i < s.cd; i++) pips.append(U.el("i"));
    }
    head.append(pips);
    li.append(head);
    const lines = linesFor(run().pieces[pid], s.id, s.value);
    if (full) li.append(linesNode(lines));
    else U.tipped(li, () => linesNode(lines));
    list.append(li);
  }
  return list;
}

/** A paper card that can be chosen. parts: {icon, art, name, text, value, foot, cls, off, why} */
export function card({ icon, pic, art, name, text, value, lines, note, cls = "", off, why, isRule }, fn) {
  const b = U.button("", () => { if (!off) { A.clack(undefined, 0.3); fn(); } }, "paper card " + (lines ? "card--lines " : "") + cls + (off ? " card--off" : ""));
  if (off) b.setAttribute("aria-disabled", "true");
  if (art) b.append(art);
  if (icon) b.append(Relics.ico(pic, icon, "card__icon"));
  if (name) b.append(U.el("span", "card__name", name));
  if (value) b.append(typeof value === "string" ? U.rule(value, "card__value", "span") : value);
  if (text) b.append(isRule ? U.rule(text, "card__text", "span") : U.el("span", "card__text", text));
  if (lines) {
    b.append(linesNode(lines));
    // with the keyboard there is nothing to point with: all of its words at once
    b.addEventListener("keyup", (e) => { const r = b.getBoundingClientRect(), o = U.root.getBoundingClientRect(); if (e.key === "Tab") { U.mouse.x = r.right - o.left; U.mouse.y = r.top - o.top; U.tip(b, U.factsIn(b)); } });
    b.addEventListener("blur", () => U.tip(b));
  }
  if (note) b.append(U.el("span", "card__note", note));
  if (why) b.append(U.el("span", "card__why", why));
  return b;
}

// ---------- which one? ----------
/** judge(pid) -> {off, note}. Resolves to a piece id, or null. */
export function pickPiece(title, judge = () => ({}), { ids, cancel = "Back", auto } = {}) {
  const r = run(), gen = G.gen;
  // only those it can be: nobody is shown that can't be chosen
  const list = (ids || [...r.party, ...r.shelf]).filter((pid) => !judge(pid).off);
  return new Promise((resolve) => {
    const layer = U.el("div", "veil");
    const done = (v) => { if (gen !== G.gen) return; layer.remove(); U.tip(null); resolve(v); };
    const cards = U.el("div", "cards");
    for (const pid of list) {
      const j = judge(pid), body = U.el("span", "card__body");
      body.append(numbers(pid));
      const known = U.el("span", "card__skills");
      for (const s of R.describe(r, pid).skills) known.append(U.tipped(U.stat(s.icon, s.name, s.name), () => linesNode(linesFor(r.pieces[pid], s.id, s.value))));
      body.append(known);
      cards.append(card({ art: face(pid), name: R.describe(r, pid).name, value: body, note: j.note, why: r.shelf.includes(pid) ? D.UI.onShelf : "", cls: "card--piece" }, () => done(pid)));
    }
    const back = U.button(cancel, () => done(null), "tagbtn");
    back.dataset.back = "1";
    layer.append(U.el("h2", "", list.length ? title : D.UI.nobody), cards, back);
    U.layers.over.append(layer);
    (cards.querySelector("button") || back).focus({ preventScroll: true });
    if (G.auto) done(auto ?? list[0]);
  });
}
/** A list of plain choices over everything. Resolves to the value or null. */
export function choose(title, options, { cancel = "Back" } = {}) {
  const gen = G.gen;
  return new Promise((resolve) => {
    const layer = U.el("div", "veil");
    const done = (v) => { if (gen !== G.gen) return; layer.remove(); U.tip(null); resolve(v); };
    const cards = U.el("div", "cards");
    for (const o of options) cards.append(card(o, () => done(o.id)));
    const back = U.button(cancel, () => done(null), "tagbtn");
    back.dataset.back = "1";
    layer.append(U.el("h2", "", title), cards, back);
    U.layers.over.append(layer);
    cards.querySelector("button:not(.card--off)")?.focus({ preventScroll: true });
  });
}
/** A skill's number outside a fight: the die, and what is added to it. */
export const dieText = (base) => (base ? `die + ${base}` : "the die");
/** All the lines of a skill by itself, not yet anybody's. */
export const defLines = (s) => [...filled(skillLines(s), dieText(s.base)), restLine(s.slow ? s.cd : Math.max(D.MIN_CD, s.cd), s.slow)];
/** Whose hands it is for, if it isn't for everybody's. */
function kindTag(s) {
  if (!s.kind) return undefined;
  const [icon, name, text] = D.KINDS[s.kind], v = U.el("span", "card__value card__kind");
  v.append(U.ico(icon), name);
  return U.tipped(v, () => [U.el("strong", "", name), text]);
}
export function skillCard(id, extra = {}, up = false, mod) {
  const s = R.skillDef(id, up, mod);
  return { icon: s.icon, name: s.name + (up ? " +" : ""), lines: defLines(s), value: kindTag(s), cls: s.rare ? "card--rare" : "", ...extra };
}
/** One that goes in the place of another. */
export function swapCard(o) {
  const c = skillCard(o.id, {}, o.up, o.mod);
  return { ...c, lines: [{ icon: "swap", text: o.out ? D.UI.swapOne(D.SKILLS[o.out].name) : D.UI.swapAny }, ...c.lines], cls: c.cls + " card--swap" };
}
/** A strange head at the blade: the new Attack or Guard, and the skill, sharpened as it comes. */
export function bladeCard({ head, stroke, skill }) {
  const h = D.HEADS[head], x = D.STROKES[stroke], b = D.BASIC[head], s = R.skillDef(skill, true);
  return { icon: "skull", name: h.name, lines: [{ title: x.name, icon: x.icon, rare: true }, { icon: x.guard ? "shield" : "sword", text: `${x.guard ? D.SAW_TEXT.guard : D.SAW_TEXT.attack}. ${x.text}` }, ...(x.guard ? [{ title: b.name, icon: b.icon }, { icon: "sword", text: `${D.SAW_TEXT.attack}. ${b.text}` }] : []), { title: s.name + " +", icon: s.icon }, ...defLines(s)], note: h.text };
}
/** One by itself, in the coat or in the case. */
export function headCard(id, extra = {}) {
  const h = D.HEADS[id] || D.ROLES[id], s = D.SKILLS[h.skill], b = D.BASIC[id];
  if (D.HEADS[id]) return { icon: "skull", name: h.name, lines: [{ icon: "saw", text: D.UI.looseHead + "." }], note: h.text, ...extra };
  const lines = [{ title: b.name, icon: "sword" }, { icon: b.icon, text: b.text }, { title: s.name, icon: s.icon }, ...defLines(s)];
  return { icon: "skull", name: D.HEADS[id] ? h.name : h.name.replace("The ", "") + "’s head", value: `Attack +${h.atk}${h.far ? ", ranged {far}" : ""}`, lines, note: D.HEADS[id]?.text, ...extra };
}

// ---------- the box of pieces ----------
export const boxOpen = () => !!U.layers.over.querySelector(".box");
export function closeBox() { U.layers.over.querySelector(".box")?.remove(); U.tip(null); }
export function openBox() {
  closeBox();
  const r = run();
  if (!r) return;
  const box = U.el("div", "veil box");
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", D.UI.pieces);
  const sheet = U.el("div", "box__sheet");
  const group = (title, ids) => {
    sheet.append(U.el("h2", "", title));
    const row = U.el("div", "box__row");
    for (const id of ids) {
      const d = R.describe(r, id), c = U.el("article", "paper full");
      const top = U.el("div", "full__top");
      const info = U.el("div", "full__info");
      info.append(U.el("h3", "", d.name), U.el("p", "full__head", d.headName), numbers(id));
      top.append(face(id), info);
      c.append(top, skillList(id, true), U.el("p", "full__about" + (d.marked ? " full__about--marked" : ""), d.about));
      row.append(c);
    }
    if (!ids.length) row.append(U.el("p", "dim", "Nothing."));
    sheet.append(row);
  };
  group(D.UI.onBoard, r.party);
  group(D.UI.onShelf, r.shelf);
  sheet.append(U.el("h2", "", D.UI.carried));
  const things = U.el("div", "things");
  const thing = (icon, name, effect, text, cls = "", id) => {
    const t = U.el("div", "paper thing " + cls), body = U.el("div");
    body.append(U.el("b", "", name), U.rule(effect || ""), U.el("p", "dim", text));
    t.append(Relics.ico(id, icon, "thing__icon"), body);
    things.append(t);
  };
  for (const { id, level } of R.heirlooms(r)) { const x = D.HEIRLOOMS[id]; thing(x.icon, x.name, x.effect[level - 1], x.text, "thing--heirloom", heirloomName(id)); }
  for (const id of r.trophies || []) { const x = D.TROPHIES[id]; thing(x.icon, x.name, x.effect, x.text, "thing--heirloom", id); }
  for (const id of r.relics) { const x = D.RELICS[id]; thing(x.icon, x.name, x.cost ? `${x.effect}. ${x.cost}.` : x.effect, x.text, "", id); }
  for (const id of r.keepsakes) { const x = D.KEEPSAKES[id]; thing(x.icon, x.name, x.effect, x.text, "", id); }
  for (const id of R.smallKept(r)) { const x = D.SMALL[id]; thing(x.icon, x.name, x.effect, x.text, "", "s:" + id); }
  for (const id of R.items(r)) { const x = D.ITEMS[id]; thing(x.icon, x.name, x.effect, `${D.ITEM_TEXT.kind}. ${x.text}`, "", id); }
  for (const id of r.heads) { const h = D.HEADS[id] || D.ROLES[id]; thing("skull", D.HEADS[id] ? h.name : `${h.name}'s head`, D.HEADS[id] ? D.UI.looseHead : "", D.HEADS[id]?.text || "In the case."); }
  if (!things.childElementCount) things.append(U.el("p", "dim", "Nothing yet."));
  sheet.append(things);
  const close = U.button(D.UI.done, closeBox, "tagbtn box__close");
  close.dataset.back = "1";
  box.append(close, sheet);
  U.layers.over.append(box);
  close.focus({ preventScroll: true });
}
/** What a bottle still does to the piece that drank it, for how long, and what comes then. b: one of BREWS, with left. */
export const brewTip = (b) => [U.el("strong", "", b.name), U.el("p", "tip__flavour", D.UI.brew), U.rule(`${b.cant}. ${D.UI.brewLeft(b.left)}.`), U.rule(`Then: ${b.then}.`)];
