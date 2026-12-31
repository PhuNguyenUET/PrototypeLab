// The flow: title, a run on the table (path, fights, choices), what comes after, and the dev panel.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as U from "./ui.js";
import * as Film from "./film.js";
import * as Loss from "./loss.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import * as S from "./state.js";
import * as T from "./table.js";
import * as Pocket from "./pocket.js";
import * as Ahead from "./ahead.js";
import * as Stalk from "./stalk.js";
import * as C from "./choices.js";
import * as F from "./field.js";
import * as St from "./stage.js";
import * as P from "./cards.js";
import * as Bot from "./bot.js";
import { doorReady } from "./box.js";
import * as Goods from "./goods.js";
import { fill as fillShelf } from "./oldroom.js";
import "./window.js";
import * as House from "./house.js";
import * as Story from "./story.js";
import * as Title from "./title.js";
import * as Unease from "./unease.js";
import * as Blood from "./blood.js";
import * as Shatter from "./shatter.js";
import { dress } from "./skin.js";
import * as Keep from "./keep.js";
import * as Relics from "./relics.js";
import * as Night from "./night.js";
import * as Clearing from "./clearing.js";

const { THREE, G, wait, mesh } = W;
const query = new URLSearchParams(location.search);
const app = document.getElementById("app");
const errors = [];
addEventListener("error", (e) => errors.push(String(e.message || e.error)));
addEventListener("unhandledrejection", (e) => errors.push(String(e.reason?.stack || e.reason)));

let meta = R.freshMeta(), run = null, parlour = null, ready = false, busy = "title", rollNow = null, menu = false;
const ctx = { run: () => run, meta: () => meta, commit: () => S.commit(meta, run) };
const KIND = { fight: "A fight", elite: "Trouble", event: "A door", tree: "The tree", altar: "The altar", camp: "Camp", saw: "The blade", mouth: "The mouth", pedlar: "The coat", chair: "A chair", book: "A lectern" };

const settings = setupSettings();
const tooSmall = !query.has("capture") && (innerWidth < 900 || matchMedia("(pointer: coarse)").matches);
let boot;
if (tooSmall) {
  app.textContent = "";
  app.append(U.el("p", "desktop-only", D.TEXT.desktop));
  document.getElementById("lab-bar").hidden = false;
} else boot = start();

async function start() {
  app.textContent = "";
  U.init(app);
  dress();
  const loading = U.el("div", "title");
  const bar = U.el("p", "title__note", D.UI.loading);
  loading.append(U.el("h1", "", D.TEXT.title), bar);
  app.append(loading);
  applySettings();
  if (!query.has("capture")) { A.listen(); A.scene({ rain: 0.16, music: "title" }, { up: 1 }); } // there is something to hear while it loads
  try {
    W.init(app);
    app.append(U.root); // the paper stays above the picture
    await Promise.all([
      W.loadModels((k) => { bar.textContent = `${D.UI.loading} · ${Math.round(k * 100)}%`; }),
      M.load(undefined),
      document.fonts.load('18px "IM Fell"'),
      Goods.need(["doorout", "bell", "drape", "guillotine"]),
      doorReady(),
      W.texturesReady(["metal", "box_lid", "box_side", "box_names", "wood_cabinet_worn_long"]),
    ]);
  } catch (e) {
    errors.push(String(e.stack || e));
    bar.textContent = D.UI.noLoad;
    document.getElementById("lab-bar").hidden = false;
    throw e;
  }
  W.doorsBy(null, Goods.frontDoor);
  parlour = W.buildParlour();
  W.scene.add(parlour.group);
  T.build(parlour, ctx);
  House.init(parlour);
  Story.init(parlour, app);
  Unease.init(parlour, () => run);
  applySettings();
  ready = true;
  loading.remove();
  listen();
  if (query.has("dev")) devPanel();
  if (!query.has("capture")) { title(); Blood.ready(W.scene); Shatter.ready(W.scene); W.warmStage([T.T.board, T.T.side]); }
}

// ---------- leaving a flow ----------
function stop() {
  G.gen++;
  U.clear();
  app.querySelectorAll(".title, .toasts").forEach((e) => e.remove());
  F.forget();
  Story.end();
  Film.end();
  House.discard();
  Unease.reset();
  St.reset();
  T.reset();
  Title.close();
  rollNow = null;
  menu = false;
  W.uniforms().black.value = 0;
  W.rig.manual = false;
  W.rig.sway = false;
  W.lights.level = 1;
  T.lampOn(true);
}

// ---------- title ----------
function title() {
  stop();
  menu = true;
  const saved = S.load();
  meta = saved.meta;
  run = null;
  busy = "title";
  T.syncBoard();
  Title.open(parlour);
  A.scene({ rain: 0.16, music: "title" });
  const el = U.el("div", "title title--menu");
  el.append(U.el("h1", "", D.TEXT.title));
  const list = U.el("div", "title__menu");
  const go = (fn) => () => { A.start(); el.remove(); menu = false; fn(); };
  const fresh = () => { S.wipe(); begin({ meta: R.freshMeta(), run: null }); };
  const add = (label, fn) => list.append(U.button(label, fn, "tagbtn tagbtn--big"));
  if (saved.saved) add(D.UI.cont, go(() => begin(saved)));
  add(saved.saved ? D.UI.newGame : D.UI.begin, () => {
    if (!saved.saved) return go(fresh)();
    list.textContent = "";
    list.append(U.el("p", "title__note", D.UI.eraseAsk));
    add(D.UI.no, () => title());
    add(D.UI.yes, go(fresh));
    list.querySelector("button").focus({ preventScroll: true });
  });
  add(D.UI.settings, () => document.getElementById("settings-open").click());
  el.append(list, U.el("p", "title__note", D.TEXT.headphones), U.el("p", "title__note", D.TEXT.note));
  app.append(el);
  list.querySelector("button").focus({ preventScroll: true });
}
function begin(saved) {
  stop();
  meta = saved.meta;
  run = saved.run;
  A.start();
  play();
}
const seed = () => (Date.now() ^ (Math.random() * 1e9)) >>> 0;

// ---------- HUD ----------
/** What the next fight begins with, whoever is to blame for it: [{icon, n, text}]. */
function dueNext() {
  if (run.fight) return [];
  const G0 = { guard: ["Guard", "shield"], held: ["Held", "held"] }, say = (st, n, whose) => { const [name, icon] = G0[st] || [D.STATUS[st].name, D.STATUS[st].icon]; return { icon, n, text: `Next fight: ${whose} with ${n} ${name}`, cls: st }; };
  return [...Object.entries(run.foesNext || {}).filter(([, n]) => n).map(([st, n]) => say(st, n, "all enemies start")),
    ...(run.oursNext || []).map((x) => say(x.st, x.n, x.who ? `${D.ROLES[x.who].name} starts` : "all your pieces start"))];
}
function hud() {
  const layer = U.layers.hud;
  layer.textContent = "";
  if (!run) return;
  const left = U.el("div", "purse");
  const buttons = U.stat("button", Keep.lying(run), "Buttons"), knocks = U.stat("knock", run.knocks, "Knocks left");
  U.tipped(buttons, () => "Buttons"); U.tipped(knocks, () => "Knocks left: throw the die again");
  left.append(buttons, knocks);
  // in a fight the consumables lie on the table (pocket.js); these are the same for the keyboard, seen only when Tab is on them
  const belt = U.el("div", "belt");
  if (run.fight) R.items(run).forEach((id, i) => {
    const x = D.ITEMS[id], usable = R.itemTargets(run, i).length > 0, b = U.button("", () => F.use(i), "beltbtn" + (!usable ? " beltbtn--off" : ""));
    b.append(Relics.ico(id, x.icon));
    b.dataset.item = i;
    b.setAttribute("aria-label", `${x.name}. ${x.effect}`);
    U.tipped(b, () => Pocket.about(id));
    belt.append(b);
  });
  if (belt.childElementCount) layer.append(belt);
  Pocket.sync();
  for (const d of dueNext()) left.append(U.tipped(U.stat(d.icon, d.n, d.text, "due"), () => d.text));
  const right = U.el("div", "corner");
  const icon = (name, label, fn) => {
    const b = U.button("", fn, "cornerbtn");
    b.append(U.ico(name));
    b.setAttribute("aria-label", label);
    U.tipped(b, () => label);
    right.append(b);
  };
  icon("case", D.UI.pieces + " (B)", toggleBox);
  icon("hinge", D.UI.settings, () => document.getElementById("settings-open").click());
  layer.append(left, right);
}
function toggleBox() {
  if (!run || menu) return;
  if (P.boxOpen()) P.closeBox();
  else P.openBox(() => S.commit(meta, run));
}

// ---------- the game ----------
/** The music for where the run stands: a fight, a square that has a piece of its own, or the way through this act. */
const SQUARE_MUSIC = { camp: "camp", pedlar: "pedlar", saw: "blade", mouth: "blade", event: "event", tree: "event", altar: "event", chair: "event" };
function piece() {
  const f = run.fight, act = Math.min(3, run.act);
  if (Clearing.isLast(f)) return null; // it brings its own (clearing.js)
  if (f) return f.kind === "boss" ? "boss" + act : f.kind === "elite" ? "elite" : "fight" + act;
  return SQUARE_MUSIC[run.pending[0]?.type] || "board" + act;
}
async function play() {
  const gen = G.gen;
  const stale = () => gen !== G.gen;
  for (;;) {
    if (stale()) return;
    if (!run && meta.between) { busy = "between"; if ((await between()) === "title") return; if (stale()) return; continue; }
    if (!run) {
      if (!meta.runs && !meta.seen.opening) {
        busy = "opening";
        W.uniforms().black.value = 1;
        A.scene({ rain: 0.3, music: null });
        const lay = () => { run = R.newRun(seed(), meta); meta.seen.opening = true; T.syncBoard(); T.syncSide(); Keep.sync(); };
        await House.opening(meta, lay);
        if (stale()) return;
        House.discard();
        W.uniforms().black.value = 0;
        S.commit(meta, run);
        continue;
      }
      run = R.newRun(seed(), meta);
      S.commit(meta, run);
    }
    if (run.over) { await finish(); if (stale()) return; continue; }
    parlour.tall.visible = true;
    A.clock.on = true;
    A.scene({ rain: 0.16, music: piece() });
    if (run.act === D.LAST.act && !G.auto) Clearing.prepare().catch(() => {});
    if (run.fight) Loss.prepare();
    if (!G.auto) fillShelf(parlour, meta).catch(() => {});
    const p = run.pending[0];
    // the set stays while anything that came of it is still open
    if (St.on() && (run.fight || !p || p.type === "fork" || p.type === "house")) { await St.close(); if (stale()) return; if (!run.fight) { await Unease.look(); if (stale()) return; } }
    if (run.fight) {
      busy = "fight";
      Keep.sync();
      Unease.scene("fight" + run.act + ":" + run.stats.fights);
      hud();
      W.loadModels(null, [run.fight.kind !== "fight" ? "treasure_chest" : "wooden_crate_01"]).catch(() => {}); // there will be one afterwards
      const events = await F.fight({ policy: G.autoPolicy || "careful", hud, offer: C.offer });
      if (stale()) return;
      S.commit(meta, run);
      hud();
      await C.announce(events, { won: true });
      if (stale()) return;
      // what they leave stands where they stood: the board only comes back after it
      if (!run.over && !chestNext()) { await T.toPath(); const u = W.uniforms().black; if (u.value) await W.tween(0.8, (k) => { u.value = 1 - k; }); if (stale()) return; }
    } else {
      if (!chestNext()) { if (T.T.view === "fight") await T.toPath(); T.syncBoard(); T.syncSide(); }
      hud();
      Keep.sync();
      if (p?.type === "fork") { busy = "fork"; await fork(p); }
      else if (p?.type === "house") { busy = "house"; R.enterHouse(run); }
      else if (p) { busy = p.type; Unease.scene(p.type + run.pos + ":" + run.act); if (!St.on() && T.T.view !== "fight") { T.handle(boardHandlers); T.frameBoard(); } await C.resolve(p, () => { S.commit(meta, run); hud(); }); }
      else if (run.house) {
        busy = "house";
        U.layers.hud.textContent = "";
        await House.visit(run, () => S.commit(meta, run));
      }
      else { busy = "board"; await turn(); }
    }
    if (stale()) return;
    S.commit(meta, run);
    T.T.props.clear();
  }
}

const chestNext = () => ["chest", "trophy"].includes(run?.pending[0]?.type) && T.T.view === "fight";
/** What a square is, once something like it has been landed on. */
const squareName = (id) => { const kind = R.knownKind(run, id); return kind === "boss" ? D.ENEMIES[D.ACTS[run.act].boss].name : KIND[kind] || ""; };
/** Over the path. */
const boardHandlers = {
  cursor: (hit) => hit.kind === "die" ? !!rollNow : hit.kind === "side",
  move(hit) {
    if (hit?.kind === "node") {
      const name = squareName(hit.id);
      return U.tip("node", name ? U.el("strong", "", name) : null);
    }
    if (hit?.kind === "side") {
      if (hovered !== hit) { unhover(); hovered = hit; hit.fig.position.y += 0.02; }
      const d = R.describe(run, hit.pid);
      return U.tip(hit, [U.el("strong", "", d.name), U.el("p", "tip__flavour", d.headName), P.numbers(hit.pid), U.el("p", "", d.skills.map((s) => s.name).join(", "))]);
    }
    unhover();
    U.tip(null);
  },
  click(hit) {
    if (hit?.kind === "die") rollNow?.();
    else if (hit?.kind === "side") { U.tip(null); toggleBox(); }
    else U.skipLine();
  },
  wheel: (dir) => T.wheel(dir),
};
let hovered = null;
function unhover() { if (hovered) { hovered.fig.position.y = T.TOP; hovered = null; } }

/** One throw of the die and the walk that follows. */
async function turn() {
  const gen = G.gen;
  T.handle(boardHandlers);
  T.frameBoard(0.8);
  if (!R.canRoll(run)) return;
  let roll = run.roll?.kind === "board" ? run.roll : null;
  if (!roll) {
    const visit = R.stalk(run);
    if (visit.length) {
      S.commit(meta, run);
      await Stalk.come(visit[0]);
      if (gen !== G.gen) return;
      T.syncSide();
      hud();
    }
    if (!G.auto) {
      // whoever came along from the laid table: said a square later, when you have got used to her
      if (run.omens?.doll && run.watched < run.stats.squares) { run.watched = null; S.commit(meta, run); U.line(D.TEXT.watched, { cls: "verse", hold: 4 }); }
      if (R.hint(meta, "roll")) U.hint(D.HINTS.roll);
      U.pin("roll", () => new THREE.Vector3(T.T.dieAt[0], T.TOP + 0.075, T.T.dieAt[1]), U.button(D.UI.roll, () => rollNow?.()), { fixed: true });
      await new Promise((resolve) => { rollNow = () => { if (gen === G.gen) { rollNow = null; resolve(); } }; });
      U.unpin("roll");
    }
    roll = R.rollBoard(run);
    if (roll.fixed && !run.pos) U.line(D.FINAL.one);
    S.commit(meta, run);
  }
  U.tip(null);
  // the very first number is not kept: that is how knocking is learnt
  let first = !G.auto && !roll.fixed && !run.stats.squares && !run.stats.knocks && !meta.seen.hints.knock, taught = false;
  for (;;) {
    Unease.roll(false);
    await T.throwDie(roll.die);
    if (gen !== G.gen) return;
    Unease.roll(true);
    Ahead.show(run, roll.value); // where that leads, as long as you can still say no
    const again = await T.knockWindow(roll.value, roll.fixed ? 0.9 : taught ? 4.5 : 2.4, first ? D.HINTS.knock : null);
    if (gen !== G.gen) return;
    if (!again || roll.fixed) break;
    const next = R.knock(run, first);
    if (!next) break;
    Ahead.clear();
    taught = first && R.hint(meta, "knock");
    first = false;
    if (taught) U.hint(D.HINTS.knocks.replace("{n}", run.knocks));
    roll = next;
    T.knockSound();
    Unease.knocked();
    S.commit(meta, run);
    hud();
  }
  const events = R.move(run);
  S.commit(meta, run);
  T.dieBack(0.5);
  await C.announce(events);
  Ahead.clear();
  hud();
  if (!G.auto) await wait(0.25);
}

/** Two ways on: a carved arrow lies on each. */
async function fork(p) {
  const gen = G.gen;
  T.frameBoard(0.6);
  const group = new THREE.Group();
  T.T.props.add(group);
  const here = T.nodeWorld(run.pos);
  const mats = [];
  let pick;
  const chosen = new Promise((resolve) => { pick = resolve; });
  Ahead.show(run, p.left); // where the rest of the throw leads, on either side
  const light = (i) => { mats.forEach((m, j) => { m.opacity = i === j ? 0.95 : 0.55; }); Ahead.light(run, i < 0 ? null : p.options[i]); };
  // each side is named after the square the walk ends on, and its name stands there. If both sides end on the same one, or it isn't
  // settled yet, the name would say nothing about the side: then it is only a way, and stands at its beginning
  const ends = p.options.map((id) => R.landing(run, id, p.left)), told = ends.every((e, i) => ends.indexOf(e) === i);
  p.options.forEach((id, i) => {
    const end = told ? ends[i] : null, tag = end === null ? null : T.nodeWorld(end);
    // the arrow lies along the carving, where the two ways part
    const first = run.nodes[run.pos].via?.[run.nodes[run.pos].next.indexOf(id)]?.[0];
    const to = T.nodeWorld(id), dir = (first ? new THREE.Vector3(first[0] * T.SIDE, here.y, first[1] * T.SIDE) : to.clone()).sub(here).setY(0).normalize();
    const shape = new THREE.Shape([[0, 0.032], [0.022, 0], [0.008, 0.004], [0.008, -0.028], [-0.008, -0.028], [-0.008, 0.004], [-0.022, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
    const mat = new THREE.MeshBasicMaterial({ color: 0xd8b878, transparent: true, opacity: 0.55, depthWrite: false });
    const arrow = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2), mat);
    mat.side = THREE.DoubleSide;
    arrow.position.copy(here).addScaledVector(dir, 0.055).setY(T.BOARD_Y + 0.008);
    arrow.rotation.y = Math.atan2(dir.x, dir.z);
    group.add(arrow);
    mats[i] = mat;
    const b = U.button("", () => pick(id), "tagbtn way");
    b.append(U.ico("arrow"), U.el("span", "", (end !== null && squareName(end)) || "This way"), U.el("kbd", "", i + 1));
    b.addEventListener("pointerenter", () => light(i));
    b.addEventListener("focus", () => light(i));
    b.addEventListener("pointerleave", () => light(-1));
    const over = tag || to;
    U.pin("way" + i, () => over.clone().setY(over.y + 0.05), b);
  });
  forkPick = (n) => { if (p.options[n] !== undefined) pick(p.options[n]); };
  if (G.auto) wait(0.02).then(() => pick(p.options[Math.floor(Math.random() * p.options.length)]));
  else U.layers.labels.querySelector(".way")?.focus({ preventScroll: true });
  const id = await chosen;
  forkPick = null;
  if (gen !== G.gen) return;
  U.unpinAll("way");
  T.T.props.clear();
  Ahead.light(run, id);
  const events = R.chooseFork(run, id);
  S.commit(meta, run);
  await C.announce(events);
  Ahead.clear();
}
let forkPick = null;

/** A run is over: count it once, remember what comes next, and drop the run. */
async function finish() {
  busy = "ending";
  U.unpinAll();
  U.layers.hud.textContent = "";
  A.clock.on = false;
  const done = run;
  const changed = R.endRun(meta, done), shut = done.over.won && !done.over.ending;
  if (done.over.ending) meta.between = { ending: done.over.ending, how: done.over.how, nameless: done.over.nameless, friends: done.over.friends, changed };
  else if (done.over.her) meta.between = { her: true, changed };
  else if (shut) meta.between = { shut: true, changed };
  else {
    const line = ["fed", "sold", "left", "head"].includes(meta.greet) && D.GREET[meta.greet] ? D.GREET[meta.greet] : D.DEATHS[(meta.deaths - 1) % D.DEATHS.length];
    meta.between = { line, changed };
  }
  run = null;
  S.commit(meta, null);
  if (done.over.won) await W.tween(1.4, (k) => (W.uniforms().black.value = Math.max(W.uniforms().black.value, k)));
  else { await Loss.play(done); W.uniforms().black.value = 1; }
}
/** After an ending, the title. After a loss, the front door. Survives a reload: meta.between says which. */
async function between() {
  const gen = G.gen, b = meta.between;
  A.clock.on = false;
  W.uniforms().black.value = 1;
  U.layers.hud.textContent = "";
  if (b.ending) {
    await Story.ending(b.ending, b);
    if (gen !== G.gen) return;
    // the house has changed all the same: it is waiting for the next time you go on
    delete b.ending;
    b.line = D.NIGHT.again;
    S.commit(meta, null);
    if (!G.auto) { title(); return "title"; }
  }
  if (b.shut) {
    await Story.shut?.(() => gen === G.gen);
    if (gen !== G.gen) return;
    delete b.shut;
    b.line = D.NIGHT.shut[3];
    S.commit(meta, null);
  }
  if (b.her && !G.auto) { // she has the last word, for now
    await U.line(D.NIGHT.her[Math.min(1, (meta.tally.boss4 || 1) - 1)], { cls: "talk", hold: 5 });
    if (gen !== G.gen) return;
  }
  // until somebody can say her name, every waking says where to look
  const about = R.nameHint(meta);
  if (G.auto) Bot.search(meta);
  else await House.wake(meta, [b.line, about], () => S.commit(meta, null));
  if (gen !== G.gen) return;
  if (b.ending) { House.discard(); T.reset(); W.uniforms().black.value = 1; return; } // out by the side door
  delete meta.between;
  S.commit(meta, null);
  House.discard();
  T.reset();
  W.uniforms().black.value = 0;
}

// ---------- keys ----------
function listen() {
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && e.repeat) return e.preventDefault(); // still held from what it has just ended: that is not a second press
    if (e.ctrlKey || e.metaKey || e.altKey || settings.open || menu) return;
    const over = U.layers.over.lastElementChild;
    if (e.key === "Escape" && House.walk.on && !over && !U.layers.screen.querySelector("[data-back]")) {
      e.preventDefault(); // or the browser closes the dialog with the same key
      if (document.pointerLockElement) document.exitPointerLock(); else document.getElementById("settings-open").click();
      return;
    }
    if (House.walk.on && !over && !U.layers.screen.firstElementChild) {
      if ((e.key === " " || e.key === "Enter") && e.target.closest?.("button, a, input, select, summary")) return;
      if (e.key === " " || e.key.startsWith("Arrow")) e.preventDefault();
      return void House.key(e);
    }
    // B always; Tab only when no button has the focus, so that Tab still walks the buttons
    const box = e.key === "b" || e.key === "B" || (e.key === "Tab" && !e.shiftKey && (document.activeElement === document.body || over));
    if (box && run && !run.house && (!over || over.classList.contains("box"))) {
      e.preventDefault();
      return toggleBox();
    }
    // what a square asks of you is answered with its buttons: Esc never leaves it, skips a reward or takes a step back. It only closes the box of pieces
    const asked = !!run?.pending.length && !run.fight;
    if (e.key === "Escape" && over) { if (!asked || over.classList.contains("box")) over.querySelector("[data-back]")?.click(); return; }
    const onControl = e.target.closest?.("button, a, input, select, textarea, summary");
    if (onControl && (e.key === " " || e.key === "Enter")) return;
    if (over) return;
    if (e.key === " " || e.key.startsWith("Arrow")) e.preventDefault();
    if (e.key === "k" || e.key === "K") return T.T.knockNow?.();
    if (run?.fight) { if (F.key(e)) e.preventDefault(); return; }
    if (e.key === " " || e.key === "Enter") {
      if (U.skipLine()) return;
      if (rollNow) return rollNow();
      T.T.settleNow?.();
    }
    if (forkPick && /^[1-9]$/.test(e.key)) forkPick(+e.key - 1);
    if (e.key === "Escape" && !asked) U.layers.screen.querySelector("[data-back]")?.click();
  });
}

// ---------- settings ----------
function setupSettings() {
  const dialog = document.getElementById("settings");
  const deleteBtn = document.getElementById("delete-save");
  const confirmBox = document.getElementById("delete-confirm");
  let shownAt = 0;
  document.getElementById("settings-open").addEventListener("click", () => {
    confirmBox.hidden = true;
    deleteBtn.hidden = false;
    deleteBtn.disabled = S.CAPTURE;
    dialog.showModal();
  });
  deleteBtn.addEventListener("click", () => {
    deleteBtn.hidden = true;
    confirmBox.hidden = false;
    shownAt = performance.now();
    document.getElementById("delete-no").focus();
  });
  document.getElementById("delete-no").addEventListener("click", () => { confirmBox.hidden = true; deleteBtn.hidden = false; deleteBtn.focus(); });
  document.getElementById("delete-yes").addEventListener("click", () => {
    if (performance.now() - shownAt < 500) return;
    S.clearAll();
    location.reload();
  });
  dialog.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); dialog.close(); } });
  fullScreen(document.getElementById("set-full"));
  const saved = { volume: 0.8, music: 0.8, sensitivity: 1, flicker: false, thinView: false, ...S.flag.get("settings") };
  const vol = document.getElementById("set-volume"), mus = document.getElementById("set-music"), sens = document.getElementById("set-sens");
  const flick = document.getElementById("set-flicker"), view = document.getElementById("set-view");
  vol.value = saved.volume; mus.value = saved.music; sens.value = saved.sensitivity; flick.checked = saved.flicker; view.checked = saved.thinView;
  for (const i of [vol, mus, sens, flick, view]) i.addEventListener("input", () => { applySettings(); S.flag.set("settings", { volume: +vol.value, music: +mus.value, sensitivity: +sens.value, flicker: flick.checked, thinView: view.checked }); });
  return dialog;
}
/** Full screen, remembered. Browsers only allow it on a click or a key, so on the next visit the first one brings it back. */
function fullScreen(box) {
  const page = document.documentElement;
  if (!document.fullscreenEnabled || S.CAPTURE) { box.disabled = true; return; }
  const enter = async () => {
    try {
      await page.requestFullscreen({ navigationUI: "hide" });
      await navigator.keyboard?.lock?.(["Escape"]); // Esc stays the game's own key; holding it still leaves
    } catch { box.checked = !!document.fullscreenElement; }
  };
  box.checked = !!S.flag.get("fullscreen");
  const events = ["click", "keydown"];
  const first = (e) => {
    if (e.key === "Escape") return;
    for (const t of events) removeEventListener(t, first, true);
    if (box.checked && e.target !== box && !document.fullscreenElement) enter();
  };
  for (const t of events) addEventListener(t, first, true);
  box.addEventListener("change", () => { if (box.checked) enter(); else if (document.fullscreenElement) document.exitFullscreen(); else S.flag.set("fullscreen", false); });
  document.addEventListener("fullscreenchange", () => {
    box.checked = !!document.fullscreenElement;
    setTimeout(() => S.flag.set("fullscreen", !!document.fullscreenElement), 400); // not when it only ends because the page is closing
  });
}
function applySettings() {
  A.setVolume(+document.getElementById("set-volume").value);
  A.setMusic(+document.getElementById("set-music").value);
  G.sensitivity = +document.getElementById("set-sens").value;
  G.reducedFlicker = document.getElementById("set-flicker").checked;
  G.thinView = document.getElementById("set-view").checked;
}

// ---------- developer ----------
const freshRun = (act = 0, s = 1234) => {
  const r = R.newRun(s, { ...R.freshMeta(), runs: 1 });
  if (act) R.layBoard(r, act);
  return r;
};
/** Change the run under the view's feet and carry on from there. */
function change(fn) {
  if (!ready) return;
  stop();
  run ||= freshRun();
  fn(run);
  S.commit(meta, run);
  play();
}
const calm = (r) => Object.assign(r, { pending: [], fight: null, house: null, over: null, roll: null });
const dev = {
  new: () => { stop(); meta = R.freshMeta(); run = null; play(); },
  fight: (types, kind = "fight") => change((r) => { calm(r); R.startFight(r, kind, types); }),
  /** A written encounter: board 0..3, place in its list. */
  encounter: (a, i) => change((r) => { calm(r); if (r.act !== a) R.layBoard(r, a); R.startEncounter(r, a, i); }),
  /** The last square of the last board: it turns over. */
  turnover: () => change((r) => { calm(r); r.pos = r.nodes.length - 1; r.pending = [{ type: "turn" }]; }),
  act: (i) => change((r) => { calm(r); R.layBoard(r, i); }),
  square: (kind) => change((r) => {
    calm(r);
    let n = r.nodes.find((x) => x.kind === kind);
    if (!n) { n = r.nodes[3]; n.kind = kind; }
    r.pos = r.nodes.find((x) => x.next.includes(n.id)).id;
    r.visited.push(r.pos);
    R.move(r, 1);
    if (r.pending[0]?.type === "fork") R.chooseFork(r, n.id);
  }),
  /** On this square, with this throw just made. */
  thrown: (id, value) => change((r) => { calm(r); r.pos = id; r.visited.push(id); r.stats.squares ||= 1; r.roll = { kind: "board", die: value, value }; }),
  chest: (kind = "plain") => change((r) => { calm(r); r.pending = [{ type: "chest", kind }]; }),
  event: (id) => change((r) => { calm(r); R.queueEvent(r, [], id); }),
  found: (options) => change((r) => { calm(r); r.pending = [{ type: "piece", options: options || Object.keys(D.ROLES).filter((x) => !r.pieces[x]).slice(0, 2), carved: 0 }]; }),
  trophy: (boss = "antler", options) => change((r) => { calm(r); r.pending = [{ type: "trophy", boss, options: options || Object.keys(D.TROPHIES).filter((k) => D.TROPHIES[k].boss === boss).slice(0, 3) }]; }),
  relic: (id) => change((r) => R.gainRelic(r, id, [])),
  keepsake: (id) => change((r) => { if (!r.keepsakes.includes(id)) r.keepsakes.push(id); }),
  skill: (id, pid) => change((r) => { const p = r.pieces[pid || r.party[0]]; R.learn(r, p.id, id, p.learnt[0]?.id, []); }),
  /** An ending. o: { how, given: ["ines"], fell: [...], nameless } */
  end: (e, { how = "", given = [], fell = [], nameless = false } = {}) => change((r) => { calm(r); r.over = { won: true, ending: e, how, nameless, act: r.act, friends: Object.values(D.FRIEND).map((who) => ({ who, fate: given.includes(who) ? "given" : fell.includes(who) ? "fell" : "here" })) }; }),
  /** The back of the board, or at once whoever sits at the end of it. named: her card has been found. */
  last: ({ boss = false, foe = "host", named = true, relics = [], given = [] } = {}) => change((r) => { calm(r); r.named = named; for (const id of relics) R.gainRelic(r, id, []); for (const id of given) R.losePiece(r, id, "fed", []); r.pending = []; R.layBoard(r, D.LAST.act); if (boss) R.startFight(r, "boss", [foe]); }),
  final: ({ peace = false, relics = [], given = [] } = {}) => change((r) => { calm(r); if (peace) r.peace = true; for (const id of relics) R.gainRelic(r, id, []); for (const id of given) R.losePiece(r, id, "fed", []); r.pending = [{ type: "final" }]; }),
  opening: () => { stop(); meta = R.freshMeta(); run = null; A.start(); play(); },
  /** A filmed scene from its shot `shot` (from 1); `hold`: its clock stands at that second. */
  strike: (k) => Unease.strike(k),
  /** Whoever leads this board comes by, now. i: with which of its things. */
  stalk: (i = 0) => { const boss = D.ACTS[run.act].boss, w = D.STALK[boss]?.[i]; if (w) return Stalk.come({ t: "stalk", boss, i, ...(w.one && { who: run.party[0] }) }); },
  film(name, shot = 1, hold = null) { Film.setJump({ from: shot, hold }); if (name === "loss") dev.loss(1); else if (name === "ending") dev.end("A"); else if (/^[A-E]$/.test(name)) dev.end(name); else dev.opening(); },
  /** The house after the n-th game. rooms: which are open; found: "" or a list, or "all"; fresh: what is new; hung: how many. */
  wake(rooms = ["hall"], { found = [], runs = rooms.length, fresh = null, hung = 0, line = "", drift = [], tally = {}, saw = {} } = {}) {
    stop();
    meta = { ...R.freshMeta(), runs, deaths: runs, rooms: [...rooms], seen: { ...R.freshMeta().seen, opening: true } };
    for (const id of found === "all" ? Object.keys(D.LOOT) : found) R.find(meta, id);
    if (hung) meta.hung = D.NAILS.slice(0, hung);
    meta.drift = drift; Object.assign(meta.tally, tally); Object.assign(meta.seen, saw);
    meta.between = { line, changed: fresh ? { place: fresh } : {} };
    run = null; A.start(); S.commit(meta, null); play();
  },
  shut() { stop(); meta = { ...R.freshMeta(), runs: 7, rooms: ["hall", "dining"], seen: { ...R.freshMeta().seen, opening: true }, between: { shut: true, changed: { place: "workshop" } } }; meta.rooms.push("workshop"); run = null; A.start(); play(); },
  visit: (n) => change((r) => { calm(r); R.layBoard(r, n); r.pending = [{ type: "house", visit: n }]; }),
  die: () => change((r) => { calm(r); r.over = { won: false, act: r.act, by: ["hare"] }; }),
  /** The n-th loss, as it would come. */
  loss(n = 1) { stop(); meta = { ...meta, deaths: n - 1, runs: Math.max(1, meta.runs), between: null }; delete meta.between; A.start(); dev.die(); },
  auto(on, policy = "careful") {
    G.auto = !!on;
    G.autoPolicy = policy;
    const saved = S.restore();
    stop();
    meta = saved.meta || meta;
    run = saved.run;
    play();
  },
};
function devPanel() {
  const box = U.el("details", "dev");
  box.append(U.el("summary", "", "dev"));
  const row = (...items) => { const d = U.el("div", "dev__row"); d.append(...items); box.append(d); };
  const b = (t, fn) => U.button(t, fn, "dev__btn");
  const sel = (label, list) => { const s = U.el("select"); s.setAttribute("aria-label", label); for (const v of list) { const o = U.el("option", "", v); o.value = v; s.append(o); } return s; };
  const foes = U.el("input");
  foes.value = "hare,owl,boar";
  foes.setAttribute("aria-label", "Foes");
  row(b("new", dev.new), b("auto", () => dev.auto(!G.auto)), b("title", title), b("die", dev.die));
  row(foes, b("fight", () => dev.fight(foes.value.split(",").map((s) => s.trim()).filter((s) => D.ENEMIES[s]))));
  const sq = sel("Square", Object.keys(KIND));
  row(...[0, 1, 2].map((i) => b("act " + (i + 1), () => dev.act(i))), sq, b("go", () => dev.square(sq.value)));
  const rel = sel("Relic", Object.keys(D.RELICS)), kee = sel("Keepsake", Object.keys(D.KEEPSAKES)), ski = sel("Skill", Object.keys(D.SKILLS));
  row(rel, b("relic", () => dev.relic(rel.value)), kee, b("keepsake", () => dev.keepsake(kee.value)));
  row(ski, b("skill", () => dev.skill(ski.value)), ...["A", "B", "C", "D"].map((e) => b("end " + e, () => dev.end(e))));
  const eve = sel("Event", Object.keys(D.EVENTS));
  row(eve, b("event", () => dev.event(eve.value)), b("found", dev.found));
  row(b("opening", dev.opening), b("wake", () => dev.wake()), ...[0, 1, 2].map((n) => b("visit " + (n + 1), () => dev.visit(n))));
  app.append(box);
  window.__kow = {
    ...dev,
    get state() { return run; },
    get meta() { return meta; },
    get busy() { return busy; },
    errors, title, show: F.show, stage: () => St.S, ready: () => ready, walk: House.walk, use: House.goUse, night: Night, nightGo: Night.devGo, face: House.face,
  };
}

// ---------- thumbnail ----------
window.labCapture = {
  async prepare() {
    await boot;
    stop();
    G.reducedFlicker = true;
    meta = R.freshMeta();
    meta.seen.hints.fight = true;
    run = freshRun(0, 7);
    run.keepsakes.push("moth", "key", "stub", "thread", "glasses", "matchbox");
    run.buttons = 43;
    R.startFight(run, "fight", ["hare", "owl", "boar", "sheep"]);
    R.setRow(run, run.party[0], "front");
    play();
    await new Promise((r) => setTimeout(r, 4500));
    F.show(run.party[0], "attack");
    await new Promise((r) => setTimeout(r, 800));
  },
};
