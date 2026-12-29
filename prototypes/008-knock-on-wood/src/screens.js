// Flat screens over the view: the opening's lines of print, and what is cut into the doorframe.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as U from "./ui.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import { nightView, SCENES } from "./rain.js";

const { G } = W;

/** Lightning: two quick flashes and the thunder after them. set(k) is told how bright it is. */
export async function lightning(set, gain = 0.3) {
  const far = 0.5 + Math.random() * 1.6;
  A.play("thunder", { gain: gain * (1.2 - far * 0.35), delay: far, rate: 0.85 + Math.random() * 0.25 });
  if (G.reducedFlicker) return;
  await W.tween(0.07, (k) => set(k));
  await W.tween(0.12, (k) => set(1 - 0.8 * k));
  await W.tween(0.05, (k) => set(0.2 + 0.6 * k));
  await W.tween(0.7, (k) => set(0.8 * (1 - k)), (k) => 1 - (1 - k) ** 3);
}

/** Black, rain, one or two lines of old print at a time. Click, Space or Enter for the next. */
export function slides(list) {
  if (G.auto) return Promise.resolve();
  const gen = G.gen;
  return new Promise((resolve) => {
    let i = 0, next5 = 4, storm = 0.35;
    // the night behind the words, wetter with every line
    const views = {}, viewOf = (art) => (views[SCENES[art] ?? 0] ??= nightView(SCENES[art] ?? 0));
    let now = null, flash = 0;
    for (const l of list) W.warm(viewOf(l.art));
    W.uniforms().black.value = 1;
    const off = W.onFrame((dt) => {
      if (gen !== G.gen) { off(); W.setBackdrop(null); return; } // started over
      if (!now) return;
      const u = now.uniforms;
      u.t.value += dt;
      u.aspect.value = W.canvas.clientWidth / Math.max(1, W.canvas.clientHeight);
      u.fade.value = Math.min(1, u.fade.value + dt * 0.9);
      u.amount.value += (storm - u.amount.value) * Math.min(1, dt * 0.6);
      u.flash.value = flash;
      if (storm > 0.6 && (next5 -= dt) < 0) { next5 = 7 + Math.random() * 9; lightning((k) => { flash = k; }); }
    });
    const turn = (art) => {
      now = viewOf(art);
      now.uniforms.fade.value = 0.12;
      W.setBackdrop(now);
      storm = 0.35 + 0.65 * (i / Math.max(1, list.length - 1));
      now.uniforms.amount.value = storm;
      if (art === "storm") next5 = 1.2;
      A.bed("rain", (art === "box" ? 0.12 : 0.2) + storm * 0.3);
    };

    const box = U.el("div", "veil slides"), text = U.el("p", "slides__text");
    text.setAttribute("aria-live", "polite");
    const next = U.button(D.UI.goOn, () => advance());
    const skip = U.button("Skip", () => done(), "tagbtn slides__skip");
    skip.dataset.back = "1";
    const done = () => { if (gen !== G.gen || !box.isConnected) return; box.remove(); off(); W.tween(0.8, (k) => { now.uniforms.fade.value = 1 - k; }).then(() => { W.setBackdrop(null); for (const v of Object.values(views)) v.dispose(); resolve(); }); };
    const show = () => { text.textContent = list[i].text; turn(list[i].art); text.style.animation = "none"; void text.offsetWidth; text.style.animation = ""; };
    const advance = () => { if (++i < list.length) { A.play("paper1", { gain: 0.1 }); show(); } else done(); };
    box.addEventListener("click", advance);
    box.append(text, next, skip);
    U.layers.over.append(box);
    show();
    next.focus({ preventScroll: true });
  });
}

const GROUPS = [
  ["The pieces", (id) => ["hp", "atk", "guard"].includes(id)],
  ["The house", (id, u) => !u.role && !["hp", "atk", "guard"].includes(id)],
  ["Still in the box", (id, u) => !!u.role],
];
const ICONS = { hp: "heart", atk: "sword", guard: "shield", knock: "knock", rest: "camp", skill: "book", keep: "case", pocket: "button", lamp: "lamp", oil: "lamp", look: "eye", choose: "eye" };

/** The doorframe. Resolves "back" (keep walking) or "again" (straight to the table). */
export function doorframe(meta, got, commit) {
  const gen = G.gen;
  return new Promise((resolve) => {
    const box = U.el("div", "veil veil--light frame");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "The doorframe");
    const plank = U.el("div", "frame__wood"), purse = U.el("p", "frame__marks"), list = U.el("div", "frame__groups"), about = U.el("p", "frame__about", " ");
    const done = (v) => { if (gen !== G.gen || !box.isConnected) return; box.remove(); resolve(v); };
    const draw = (focus) => {
      purse.textContent = `Marks to spend: ${meta.marks}` + (got ? `   (+${got} from the last game)` : "");
      list.textContent = "";
      for (const [title, mine] of GROUPS) {
        const row = U.el("div", "frame__row");
        for (const [id, u] of Object.entries(D.UPGRADES).filter(([id, u]) => mine(id, u))) {
          const cost = R.upgradeCost(meta, id), have = R.upgradeLevel(meta, id);
          const can = cost !== null && cost <= meta.marks;
          const b = U.button("", () => { if (can && R.buyUpgrade(meta, id)) { A.play("woodmisc2", { gain: 0.45 }); commit(); draw(id); } }, "notch" + (cost === null ? " notch--owned" : can ? " notch--can" : " notch--no"));
          b.setAttribute("aria-disabled", String(!can));
          const notches = U.el("span", "notch__marks");
          for (let i = 0; i < u.costs.length; i++) notches.append(U.el("i", i < have ? "on" : ""));
          b.append(U.ico(u.role ? "piece" : ICONS[id] || "knock", "notch__icon"), U.el("span", "notch__name", u.name), U.el("span", "notch__effect", u.effect), notches,
            U.el("span", "notch__cost", cost === null ? "Carved" : `${cost} marks`));
          const tell = () => (about.textContent = u.text || " ");
          b.addEventListener("pointerenter", tell);
          b.addEventListener("focus", tell);
          b.dataset.id = id;
          row.append(b);
        }
        if (row.childElementCount) list.append(U.el("h3", "", title), row);
      }
      const mine = R.heirlooms(meta);
      if (mine.length) {
        const row = U.el("div", "frame__row frame__heir");
        for (const { id, level } of mine) { const h = D.HEIRLOOMS[id], t = U.el("div", "heir"); t.append(U.ico(h.icon, "notch__icon"), U.el("span", "notch__name", h.name), U.el("span", "notch__effect", h.effect[level - 1])); t.addEventListener("pointerenter", () => (about.textContent = h.text)); row.append(t); }
        list.append(U.el("h3", "", D.UI.heirlooms), row);
      }
      if (focus) list.querySelector(`[data-id="${focus}"]`)?.focus({ preventScroll: true });
    };
    const back = U.button(D.HOUSE.leaveFrame, () => done("back"), "tagbtn tagbtn--big");
    back.dataset.back = "1";
    const again = U.button(D.UI.again, () => done("again"), "tagbtn tagbtn--big");
    const foot = U.el("div", "frame__foot");
    foot.append(back, again);
    plank.append(U.el("h2", "", "The marks on the doorframe"), purse, list, about, foot);
    box.append(plank);
    draw();
    U.layers.over.append(box);
    (list.querySelector(".notch--can") || back).focus({ preventScroll: true });
  });
}
