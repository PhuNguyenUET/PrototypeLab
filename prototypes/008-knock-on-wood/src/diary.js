// The diary of the woman who owned the house before she went missing: torn pages that turn up in the rooms over many
// games (rules: meta.js pageIn), the paper they are read on, and the picture in the parlour that is once somebody else.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as U from "./ui.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import * as Girl from "./girl.js";
import { EYES } from "./ghost.js";
import { V, rbox, put, plain } from "./make.js";
import { sheet, written, lines } from "./clues.js";
import { leaf } from "./leaf.js";

const { THREE, G } = W;

// ---------- the paper on the screen ----------
/** Her hand: every word a little beside the line, and darker where she had just dipped the pen. n: which word it is. */
let words = 0;
function hand(text) {
  const p = U.el("p");
  for (const w of text.split(" ")) {
    const s = U.el("span", "", w), n = words++, a = Math.sin(n * 12.9898) * 43758.5, r = a - Math.floor(a);
    s.style.cssText = `transform: translateY(${((r - 0.5) * 2.2).toFixed(2)}px) rotate(${((r - 0.5) * 1.5).toFixed(2)}deg); opacity: ${(1 - 0.17 * ((n % 9) / 9) - 0.04 * r).toFixed(2)}`;
    p.append(s, " ");
  }
  return p;
}
/** Ink that has run a little into the fibres. */
function inky() {
  if (document.getElementById("kow-ink")) return;
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), f = document.createElementNS(NS, "filter"), add = (name, o) => { const e = document.createElementNS(NS, name); for (const k in o) e.setAttribute(k, o[k]); f.append(e); };
  svg.setAttribute("width", 0); svg.setAttribute("height", 0); svg.setAttribute("aria-hidden", "true"); svg.style.position = "absolute";
  f.id = "kow-ink";
  add("feTurbulence", { type: "fractalNoise", baseFrequency: 0.09, numOctaves: 3, seed: 4, result: "n" });
  add("feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: 1.9, result: "d" });
  add("feGaussianBlur", { in: "d", stdDeviation: 0.28 });
  svg.append(f);
  document.body.append(svg);
}
const leaves = {};

/** Reads pages on paper, over the view. ids: which; at: where to begin. gaps: say where pages are missing. Resolves when it is put away. */
export function read(ids, at = 0, { gaps = false } = {}) {
  const gen = G.gen, all = Object.keys(D.DIARY);
  if (document.pointerLockElement) document.exitPointerLock();
  return new Promise((resolve) => {
    const veil = U.el("div", "veil reading"), page = U.el("article", "leaf"), row = U.el("div", "reading__row"), note = U.el("p", "reading__note");
  inky();
    const away = () => { removeEventListener("keydown", key, true); veil.remove(); if (gen === G.gen) { A.play("paper2", { gain: 0.25 }); resolve(); } };
    const back = U.button(D.DIARY_TEXT.away, away, "tagbtn"), left = U.button(D.DIARY_TEXT.before, () => turn(-1), "tagbtn"), right = U.button(D.DIARY_TEXT.next, () => turn(1), "tagbtn");
    const show = () => {
      const id = ids[at], p = D.DIARY[id], n = all.indexOf(id);
      page.style.backgroundImage = `url(${(leaves[id] ||= leaf(n + 4, id))})`;
      words = n * 31;
      const text = U.el("div", "leaf__text");
      text.append(U.el("h2", "leaf__date", p.date), ...p.text.map(hand));
      page.replaceChildren(text);
      note.textContent = p.torn || (gaps && n + 1 < all.length && ids[at + 1] !== all[n + 1] ? D.DIARY_TEXT.gap : "");
      const soon = ids[at - 1] || ids[at + 1]; // the paper of the one that is likely to be next
      if (soon) setTimeout(() => (leaves[soon] ||= leaf(all.indexOf(soon) + 4, soon)), 250);
      left.disabled = !at; right.disabled = at >= ids.length - 1;
    };
    const turn = (d) => { if (!ids[at + d]) return; at += d; A.play("paper1", { gain: 0.22 }); show(); back.focus({ preventScroll: true }); };
    const key = (e) => {
      const go = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (go) { e.preventDefault(); e.stopImmediatePropagation(); turn(go); } else if ((["e", "E", "ê", "Ê", "Escape"].includes(e.key) || e.code === "KeyE") && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); away(); }
    };
    addEventListener("keydown", key, true);
    if (ids.length > 1) row.append(left, back, right); else row.append(back);
    veil.append(page, note, row);
    show();
    U.layers.over.append(veil);
    A.play("paper1", { gain: 0.28 });
    back.focus({ preventScroll: true });
  });
}
async function reading(ctx, ids, at, o) {
  const w = ctx.walk;
  w.on = false; w.keys.clear();
  await read(ids, at, o);
  if (ctx.alive()) w.on = true;
}

// ---------- in the rooms ----------
/** Where the page of a room lies: [x, y, z, turned by]. */
const LIES = {
  hall: [7.2, 0.012, 0.42, 0.7], dining: [-1.05, 0.006, -1.75, -0.5], nursery: [-0.95, 0.008, 1.8, 0.5], cabinet: [-1.25, 0.006, -1.05, 0.9], study: [0.95, 0.008, 1.35, 2.6],
  cellar: [2.45, 0.619, -2.34, 0.2], garden: [2.45, 0.03, 1.75, 0.5], workshop: [-0.6, 0.9, -1.74, 0.25], bedroom: [1.35, 0.008, 0.9, 0.4], attic: [-0.35, 0.006, 1.1, 0.3],
};
/** The torn page of a room, if it is time for it, lying where she dropped it. */
export function pageIn(ctx, r) {
  const id = R.pageAt(ctx.meta, r.id), at = LIES[r.id];
  if (id && at) {
    const [x, y, z, ry] = at, p = D.DIARY[id], obj = sheet("diary" + id, 0.17, 0.225, written([p.date, "", ...lines(p.text.join(" "), 30).slice(0, 15)], 31, 0.1, 1.4), { curl: 0.02 });
    r.put(obj, x, y, z, ry);
    leaves[id] ||= leaf(Object.keys(D.DIARY).indexOf(id) + 4, id); // while it is still dark
    const t = r.thing({ at: V(x, y + 0.03, z), label: D.DIARY_TEXT.page, reach: 2.1, fn: async () => {
      r.drop(t);
      obj.removeFromParent();
      const first = !R.diaryPages(ctx.meta).length;
      R.takePage(ctx.meta, id);
      ctx.commit();
      await reading(ctx, [id], 0);
      if (first && ctx.alive()) ctx.say(D.DIARY_TEXT.kept, { hold: 4 });
    } });
  }
}
/** All of them that have been found, tied together, to be read again: on the chest in the hall. */
export function bundle(ctx, r, x, y, z, ry = 0) {
  if (!R.diaryPages(ctx.meta).length) return;
  const g = new THREE.Group(), cover = plain(0x3a1d18, { roughness: 0.75 });
  put(g, rbox(0.15, 0.005, 0.2, 0.002, 4), cover, 0, 0.0025, 0);
  put(g, rbox(0.142, 0.011, 0.192, 0.002, 4), plain(0xc4b288, { roughness: 1 }), 0.002, 0.0105, 0);
  put(g, rbox(0.15, 0.005, 0.2, 0.002, 4), cover, 0, 0.0185, 0, 0, 0.03, 0.015);
  put(g, rbox(0.153, 0.0255, 0.007, 0.001, 3), plain(0x8a7a58, { roughness: 1 }), 0, 0.0115, 0.02);
  r.put(g, x, y, z, ry);
  r.thing({ at: V(x, y + 0.03, z), label: D.DIARY_TEXT.name, reach: 1.9, fn: () => { const ids = R.diaryPages(ctx.meta); return reading(ctx, ids, ids.length - 1, { gaps: true }); } });
}

// ---------- the picture ----------
let shade = null;
/** The portrait in the parlour with her in it: the ground and the light of the old one, and nobody's face. Painted once. */
export async function shadow(old) {
  if (shade) return shade;
  const g = await Girl.sitting(0), s = new THREE.Scene(), w = 396, h = 504, rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }), cam = new THREE.PerspectiveCamera(24, w / h, 0.1, 9), r = W.renderer, was = r.getRenderTarget();
  s.background = new THREE.Color(0xffffff);
  s.overrideMaterial = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  s.add(g.root);
  g.there(1); g.p.update(0.016, true); g.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g.root, true), top = box.max.y;
  cam.position.set(0.12, top - 0.2, 2.15); cam.lookAt(0, top - 0.36, 0); cam.updateMatrixWorld();
  const eyes = EYES.map((e) => g.p.bones.Head.localToWorld(V(...e)).project(cam)).map((e) => [(e.x * 0.5 + 0.5) * w * 2, (0.5 - e.y * 0.5) * h * 2]);
  r.setRenderTarget(rt); r.clear(); r.render(s, cam);
  const px = new Uint8Array(w * h * 4);
  r.readRenderTargetPixels(rt, 0, 0, w, h, px);
  r.setRenderTarget(was);
  s.overrideMaterial.dispose(); g.root.removeFromParent(); g.dispose(); rt.dispose();
  const mask = document.createElement("canvas"), m = mask.getContext("2d"), data = m.createImageData(w, h);
  mask.width = w; mask.height = h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; data.data[i] = 4; data.data[i + 1] = 3; data.data[i + 2] = 3; data.data[i + 3] = 255 - px[((h - 1 - y) * w + x) * 4]; }
  m.putImageData(data, 0, 0);
  shade = W.canvasTex(w * 2, h * 2, (x) => {
    const X = w * 2, Y = h * 2;
    x.fillStyle = "#1c130b"; x.fillRect(0, 0, X, Y);
    x.filter = "blur(70px) brightness(.8)"; x.drawImage(old.image, -60, -60, X + 120, Y + 120);
    x.filter = "none";
    const glow = x.createRadialGradient(X * 0.5, Y * 0.36, 20, X * 0.5, Y * 0.4, Y * 0.52); glow.addColorStop(0, "rgba(150,118,66,.55)"); glow.addColorStop(1, "rgba(20,12,6,.5)"); x.fillStyle = glow; x.fillRect(0, 0, X, Y);
    x.filter = "blur(9px)"; x.globalAlpha = 0.75; x.drawImage(mask, 0, 0, X, Y); x.filter = "blur(2.2px)"; x.globalAlpha = 1; x.drawImage(mask, 0, 0, X, Y); x.filter = "none";
    // the same two eyes as in the mirror: a dull shine, like an animal's at the edge of a lamp
    for (const [a, b] of eyes) { x.save(); x.translate(a, b); x.scale(1, 0.62); for (const [r0, c] of [[34, "rgba(196,176,140,.2)"], [15, "rgba(222,206,172,.62)"], [7, "rgba(246,238,214,.95)"]]) { const e = x.createRadialGradient(0, 0, 0, 0, 0, r0); e.addColorStop(0, c); e.addColorStop(0.45, c.replace(/[\d.]+\)$/, (v) => parseFloat(v) * 0.6 + ")")); e.addColorStop(1, "rgba(200,180,140,0)"); x.fillStyle = e; x.fillRect(-r0, -r0, r0 * 2, r0 * 2); } x.restore(); }
    // brush and varnish
    for (let i = 0; i < 2600; i++) { x.strokeStyle = `rgba(${i % 2 ? "190,150,90" : "0,0,0"},${0.05 * Math.random()})`; x.lineWidth = 1 + 3 * Math.random(); const a = Math.random() * X, b = Math.random() * Y; x.beginPath(); x.moveTo(a, b); x.lineTo(a + 26 * (Math.random() - 0.5), b + 40 * (Math.random() - 0.5)); x.stroke(); }
    x.strokeStyle = "rgba(0,0,0,.28)"; x.lineWidth = 0.8;
    for (let i = 0; i < 70; i++) { let a = Math.random() * X, b = Math.random() * Y; x.beginPath(); x.moveTo(a, b); for (let j = 0; j < 7; j++) x.lineTo((a += 26 * (Math.random() - 0.5)), (b += 22 * Math.random())); x.stroke(); }
  });
  shade.colorSpace = THREE.SRGBColorSpace;
  return shade;
}
/** Hangs it in the old one's place. Returns what puts the old one back. */
export function change(portrait) {
  let pic = null;
  portrait.traverse((o) => { if (o.isMesh && o.userData.painted) pic = o; });
  if (!pic || !shade) return () => {};
  const old = pic.material, now = old.clone();
  now.map = now.emissiveMap = shade;
  pic.material = now;
  return () => { pic.material = old; now.dispose(); };
}
