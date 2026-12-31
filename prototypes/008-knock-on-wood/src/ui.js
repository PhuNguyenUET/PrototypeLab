// The paper layer: elements, icons, tags that follow 3D points, lines of print, cards. Text only ever by textContent.
import { G, wait, onFrame, project, THREE } from "./world.js";
import { icon } from "./icons.js";
import { murmur } from "./audio.js";
import { partsOf, WORDS } from "./lines.js";

export const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== "") e.textContent = String(text);
  return e;
};
export function button(text, fn, cls = "tagbtn") {
  const b = el("button", cls, text);
  b.type = "button";
  b.addEventListener("click", (ev) => { ev.stopPropagation(); fn?.(ev); });
  return b;
}
export const ico = (name, cls) => icon(name, cls ? "ic " + cls : "ic");
/** A rule's text, as nodes to append. {name} is an icon. A word that means something in the rules comes with its sign, and is explained when it is pointed at. own: a sign that is there already. */
export function signs(text, own) {
  const sign = (n) => { const i = ico(n, "sign sign--" + n); i.setAttribute("aria-label", SAY[n] || n); return i; };
  return partsOf(String(text)).flatMap((p) => {
    if (!p.word) return p.split(/(\{[a-z-]+\})/).filter(Boolean).map((x) => { const m = x.match(/^\{([a-z-]+)\}$/); return m ? sign(m[1]) : document.createTextNode(x); });
    const w = WORDS[p.word], t = el("span", "term");
    t.dataset.word = p.word;
    if (w[0] !== own && !PLAIN.includes(p.word)) t.append(ico(w[0], "sign sign--" + w[0]));
    t.append(p.text);
    return [tipped(t, () => fact(...w))];
  });
}
const PLAIN = ["up close", "in either row", "Long rest"];
const SAY = { sword: "damage", shield: "Guard", heal: "heals", heart: "HP", far: "ranged" };
/** What the marked words inside a node mean, each once. known: names that are explained there already. */
export const factsIn = (node, known = []) => [...new Set([...node.querySelectorAll(".term")].map((t) => t.dataset.word))].filter((w) => !known.includes(WORDS[w][1])).map((w) => fact(...WORDS[w]));
/** The same for a label that is read out. */
export const words = (text) => String(text).replace(/\{([a-z-]+)\}/g, (_, n) => ` ${SAY[n] || n} `).replace(/ +/g, " ");
export const rule = (text, cls = "", tag = "p") => { const p = el(tag, cls); p.append(...signs(text)); return p; };
/** An icon with a number after it. */
export function stat(name, value, label, cls = "") {
  const s = el("span", "stat " + cls);
  s.append(ico(name), el("span", "", value));
  if (label) { s.title = label; s.setAttribute("aria-label", `${label} ${value}`); }
  return s;
}

export let root, layers = {};
export function init(container) {
  root = el("div", "ui");
  for (const k of ["thread", "labels", "hud", "lines", "screen", "over", "tip"]) layers[k] = el("div", "layer layer--" + k);
  layers.lines.setAttribute("aria-live", "polite");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.innerHTML = '<path class="thread__shade"/><path class="thread__line"/><circle r="6"/>'; // constant markup
  layers.thread.append(svg);
  root.append(...Object.values(layers));
  container.appendChild(root);
  onFrame(layout);
  // the paper grows with the window, so that it reads the same on a large screen
  const size = () => root.style.setProperty("--ui", Math.max(1, Math.min(1.7, Math.min(container.clientHeight / 690, container.clientWidth / 1230))).toFixed(3));
  new ResizeObserver(size).observe(container);
  size();
  container.addEventListener("pointermove", (e) => { const r = root.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; placeTip(); });
}
export const mouse = { x: 0, y: 0 };
export function clear() {
  for (const k of ["labels", "hud", "lines", "screen", "over", "tip"]) layers[k].textContent = "";
  labels.clear();
  thread(null);
}

// ---------- tags pinned to points in the world ----------
const labels = new Map();
/** at() returns a world Vector3 or null. opts: below (hang under the point), dx, dy, fixed (never pushed). */
export function pin(key, at, node, opts = {}) {
  unpin(key);
  const wrap = el("div", "pin");
  wrap.append(node);
  wrap.style.opacity = "0"; // until it has its place
  layers.labels.append(wrap);
  labels.set(key, { el: wrap, at, ...opts });
  return wrap;
}
export function unpin(key) { labels.get(key)?.el.remove(); labels.delete(key); }
export function unpinAll(prefix) { for (const k of [...labels.keys()]) if (!prefix || k.startsWith(prefix)) unpin(k); }
const boxes = [];
function layout() {
  if (!root || !labels.size) return;
  const W = root.clientWidth, H = root.clientHeight;
  boxes.length = 0;
  for (const l of labels.values()) {
    const v = l.at();
    const p = v && project(v);
    if (!p || p.behind) { l.el.style.visibility = "hidden"; continue; }
    l.el.style.visibility = "visible";
    if (!l.shown) { l.shown = true; l.el.style.opacity = ""; }
    const w = l.el.offsetWidth, h = l.el.offsetHeight;
    boxes.push({ l, w, h, x: p.x - w / 2 + (l.dx || 0), y: (l.below ? p.y : p.y - h) + (l.dy || 0) });
  }
  boxes.sort((a, b) => (b.l.fixed ? 1 : 0) - (a.l.fixed ? 1 : 0) || b.y - a.y);
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    b.x = Math.max(4, Math.min(W - b.w - 4, b.x));
    if (!b.l.fixed) for (let n = 0; n < 4; n++) {
      const hit = boxes.slice(0, i).find((a) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h);
      if (!hit) break;
      // step aside: whichever way is shorter
      const up = b.y + b.h - hit.y, side = b.x + b.w / 2 < hit.x + hit.w / 2 ? hit.x - b.w - b.x : hit.x + hit.w - b.x;
      if (Math.abs(side) < up) b.x += side; else b.y -= up + 1;
    }
    b.y = Math.max(4, Math.min(H - b.h - 4, b.y));
    b.l.el.style.transform = `translate(${Math.round(b.x)}px, ${Math.round(b.y)}px)`;
  }
}
/** A number or mark that floats up from a point and goes. */
export function floater(at, parts, cls) {
  if (G.auto || !at) return;
  const node = el("div", "floater " + cls);
  for (const p of [].concat(parts)) node.append(typeof p === "object" ? p : el("span", "", p));
  const from = at.clone(), now = new THREE.Vector3(), t0 = G.time;
  const key = "float" + Math.random();
  pin(key, () => { const t = G.time - t0; node.style.opacity = String(Math.max(0, 1 - Math.max(0, t - 0.7) * 2.2)); return now.copy(from).setY(from.y + Math.min(1, t) * 0.06); }, node, { fixed: true });
  wait(1.2).then(() => unpin(key));
}

// ---------- the pointer's tag ----------
let tipOwner = null;
export function tip(owner, content) {
  if (!content) { if (tipOwner === owner || owner === null) { layers.tip.textContent = ""; tipOwner = null; } return; }
  tipOwner = owner;
  layers.tip.textContent = "";
  const box = el("div", "paper tip");
  for (const c of [].concat(content)) if (c) box.append(typeof c === "string" ? rule(c) : c);
  // nobody can point at a word in here, so they are explained below
  if (!box.querySelector(":scope > .fact:only-child")) for (const f of factsIn(box, [...box.querySelectorAll(".fact b")].map((b) => b.dataset.name))) { f.classList.add("fact--word"); box.append(f); }
  layers.tip.append(box);
  placeTip();
}
function placeTip() {
  const box = layers.tip.firstChild;
  if (!box) return;
  const w = box.offsetWidth, h = box.offsetHeight;
  let x = mouse.x + 18, y = mouse.y + 18;
  if (x + w > root.clientWidth - 6) x = mouse.x - w - 14;
  if (y + h > root.clientHeight - 6) y = mouse.y - h - 14;
  box.style.transform = `translate(${Math.max(4, x)}px, ${Math.max(4, y)}px)`;
}
/** Shows content while an element is hovered or focused. */
export function tipped(node, content) {
  const show = () => { const r = node.getBoundingClientRect(), o = root.getBoundingClientRect(); if (node.matches(":focus-visible")) { mouse.x = r.right - o.left; mouse.y = r.top - o.top; } tip(node, content()); };
  node.addEventListener("pointerenter", show);
  node.addEventListener("focus", show);
  node.addEventListener("pointerleave", () => tip(node));
  node.addEventListener("blur", () => tip(node));
  return node;
}

/** An icon, a name, and what it does, in words. */
export function fact(icon, name, text, n) {
  const p = el("p", "fact"), b = el("b", "", (n === undefined ? "" : n + " ") + name), words = el("span");
  b.dataset.name = name;
  words.append(...signs(text));
  p.append(ico(icon, "fact__ico"), b, words);
  return p;
}

// ---------- lines that are told ----------
// A line appears a syllable at a time; the first few come with a low sound without words (audio.js, murmur), the rest in silence.
const CROAKS = 4;
const syllables = (text) => text.match(/\S+\s*/g)?.flatMap((w) => w.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy]*$)?/gi)?.length ? w.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy]*$)?|[^aeiouy]+$/gi) : [w]) || [];
const rest = (s) => 0.058 + 0.018 * s.trim().length + (/[.?!]["”']?\s*$/.test(s) ? 0.3 : /[,;:—]\s*$/.test(s) ? 0.14 : 0);
/** How long a line takes to appear, in seconds. */
export const typeSecs = (text) => syllables(text).reduce((n, s) => n + rest(s), 0);
const typing = new Set();
/** Puts a line in an element, a syllable at a time. now: all of it at once, without a sound. */
export function type(at, text, { gain = 1, now = false } = {}) {
  at.textContent = "";
  const list = syllables(text), few = Math.min(CROAKS, list.length), all = list.map((s) => { const e = el("span", "syl"); e.textContent = s; return e; });
  at.append(...all);
  const show = () => all.forEach((e) => e.classList.add("syl--on"));
  if (now || G.auto || /[?&]capture/.test(location.search)) return show();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) show();
  let i = 0, next = 0, t = 0;
  const me = { at, done() { show(); off(); typing.delete(me); } };
  typing.add(me);
  const off = onFrame((dt) => {
    if (!at.isConnected || all[0]?.parentNode !== at) return me.done();
    t += dt;
    if (t < next) return;
    if (i >= list.length) return me.done();
    all[i].classList.add("syl--on");
    if (i < few) murmur({ gain, fall: i / few, last: i === few - 1 });
    next = Math.max(next, t - 0.05) + rest(list[i++]);
  });
}
/** Shows the rest of a line that is still appearing. False: there was none. */
export function hurry() { const some = [...typing].filter((m) => m.at.isConnected); some.forEach((m) => m.done()); return some.length > 0; }

// ---------- lines of print at the bottom ----------
const lineQueue = [];
let skip = null;
/** A line that stays `hold` seconds or until clicked. Resolves when gone. */
export function line(text, { cls = "", hold, who } = {}) {
  if (!text) return Promise.resolve();
  const p = el("p", "print " + cls);
  if (who) p.append(el("strong", "", who + ". "));
  const said = el("span"), narrated = cls !== "hint";
  if (!narrated) said.textContent = text;
  p.append(said);
  layers.lines.querySelectorAll(cls === "hint" ? ".hint" : ".print:not(.hint)").forEach((x) => x.remove());
  layers.lines.append(p);
  if (narrated) type(said, text, { gain: cls === "talk" ? 1 : 0.6 }); // quieter while playing
  return new Promise((resolve) => {
    const gen = G.gen;
    const end = () => { if (gen !== G.gen) return; p.remove(); if (skip === end) skip = null; resolve(); };
    if (cls !== "hint") skip = end;
    p.addEventListener("click", () => hurry() || end());
    wait(G.auto ? 0.01 : Math.max(hold ?? 1.8 + text.length * 0.04, narrated ? typeSecs(text) + 1.3 : 0)).then(end);
  });
}
export function skipLine() { if (hurry()) return true; if (!skip) return false; skip(); return true; }
export const hint = (text) => line(text, { cls: "hint", hold: 5 });

// ---------- the thread (red, green or purple) from a piece to what it is aimed at ----------
export function thread(from, to, tone = "hit") {
  const t = layers.thread;
  if (!t) return;
  t.style.display = from ? "" : "none";
  if (!from) return;
  t.dataset.tone = tone;
  const mx = (from.x + to.x) / 2, my = Math.min(from.y, to.y) - 70 - Math.abs(to.x - from.x) * 0.1;
  const d = `M${from.x} ${from.y} Q${mx} ${my} ${to.x} ${to.y}`;
  const [shade, main, dot] = t.firstChild.children;
  shade.setAttribute("d", d);
  main.setAttribute("d", d);
  dot.setAttribute("cx", to.x);
  dot.setAttribute("cy", to.y);
}
