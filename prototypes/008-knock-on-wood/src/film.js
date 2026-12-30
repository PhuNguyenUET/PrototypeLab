// Scenes with people and things, filmed: a list of shots with cuts between them, black bars, a caption under the picture,
// no buttons. Everything in a shot is set when it starts and driven by the time into it, so any shot can be jumped to,
// skipped or left without leaving something half done.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as U from "./ui.js";
import * as Voice from "./voice.js";

const { THREE, G } = W;
const V = (p) => (p.isVector3 ? p.clone() : new THREE.Vector3(...p));
export const smooth = (k) => { const x = Math.max(0, Math.min(1, k)); return x * x * (3 - 2 * x); };
/** How far a span of time (from a to b) has gone, eased. */
export const span = (t, a, b) => smooth((t - a) / (b - a));
/** No drifting camera and no tremble. */
export const still = () => !!G.thinView || matchMedia("(prefers-reduced-motion: reduce)").matches;

let live = null;
/** Set by the developer hooks: start at this shot (from 1), and hold its clock at `hold` seconds. */
export let jump = null;
export const setJump = (j) => (jump = j);
export function end() { live?.stop(); }

/**
 * shots: [{ id, dur, rate? (its clock runs this many times faster), line?: { who, text, far, at, id (its voice) }, enter?(), cam(): { pos, look, fov, to?, lookTo?, fovTo? }, frame?(t, dt), cues?: [[t, fn]], shake? }]
 * reset() is run before every shot. click(i): the shot to go to on a click (null: nothing happens).
 * clicks(): whether a click does anything now; the hint and the cursor only promise what is true.
 * Resolves when the last shot is over or the whole thing is skipped. Never resolves if the game was left.
 */
export function play(shots, { reset, click, next, clicks = () => true } = {}) {
  end();
  if (G.auto) return Promise.resolve();
  // a shot lasts at least as long as it takes to say its line, or to read it
  const need = (l) => (l.at ?? 0.35) + Math.max(Voice.secs(l.id) + 0.7, 1.4 + l.text.length * 0.05);
  shots = shots.map((s) => (s.line ? { ...s, dur: Math.max(s.dur, need(s.line) * (s.rate || 1)) } : s));
  Voice.need(shots.map((s) => s.line?.id));
  const gen = G.gen;
  const after = next || ((i) => i + 1), onClick = click || after;
  return new Promise((resolve) => {
    const root = U.el("div", "film"), cap = U.el("p", "film__cap"), hint = U.el("p", "film__hint"), says = U.el("span");
    cap.setAttribute("aria-live", "polite");
    hint.append(says);
    root.tabIndex = -1;
    root.append(U.el("i", "film__bar"), U.el("i", "film__bar film__bar--low"), cap, hint);
    U.layers.over.append(root);
    root.focus({ preventScroll: true });
    U.layers.lines.textContent = "";

    const from = jump?.from || 1;
    let i = -1, shot = null, cam = null, t = 0, cue = 0;
    const hold = jump?.hold ?? null;
    jump = null;
    const enter = (n) => {
      if (n >= shots.length) return finish();
      i = n; shot = shots[n]; t = 0; cue = 0;
      root.dataset.shot = String(n + 1);
      cap.textContent = "";
      Voice.hush();
      const can = clicks();
      says.textContent = (can ? "Click: next · " : "") + "Esc: skip";
      root.classList.toggle("film--runs", !can);
      reset?.();
      shot.enter?.();
      const c = shot.cam();
      cam = { pos: V(c.pos), to: V(c.to || c.pos), look: V(c.look), lookTo: V(c.lookTo || c.look), fov: c.fov, fovTo: c.fovTo || c.fov };
      tick(0);
    };
    const tick = (dt) => {
      const prev = t;
      t = hold !== null ? hold : t + dt * (shot.rate || 1);
      for (const cues = shot.cues || []; cue < cues.length && cues[cue][0] <= t; cue++) cues[cue][1]();
      shot.frame?.(t, dt, prev);
      const k = still() ? 0 : smooth(t / shot.dur), a = still() ? 0 : 0.0022 * (shot.shake ?? 1), s = G.time;
      Object.assign(W.rig, { manual: false, sway: false });
      W.rig.pos.lerpVectors(cam.pos, cam.to, k);
      W.rig.pos.x += (Math.sin(s * 1.3) + Math.sin(s * 2.9) * 0.5) * a;
      W.rig.pos.y += (Math.sin(s * 1.7 + 2) + Math.sin(s * 3.7) * 0.4) * a;
      W.rig.look.lerpVectors(cam.look, cam.lookTo, k);
      W.rig.fov = cam.fov + (cam.fovTo - cam.fov) * k;
      shot.aim?.(t);
      const l = shot.line;
      if (l && t >= (l.at ?? 0.35) && !cap.childNodes.length) {
        cap.className = "film__cap" + (l.far ? " film__cap--far" : "");
        if (l.who) cap.append(U.el("strong", "", l.who + (l.far ? " (far)" : "") + ". "));
        cap.append(U.el("span", "", l.text));
        if (!l.who) A.tell();
        else if (hold === null) Voice.say(l.id, { far: l.far, pos: l.far ? [-3.2, 1.3, -0.4] : undefined });
      }
    };
    const stop = () => {
      off();
      Voice.hush();
      for (const [type, fn] of keys) removeEventListener(type, fn, true);
      root.remove();
      if (live === me) live = null;
    };
    const finish = () => { stop(); if (gen === G.gen) resolve(); };
    const advance = () => {
      if (!shot || t < 0.25) return;
      const n = onClick(i);
      if (n !== null && n !== undefined) enter(n);
    };
    const down = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.getElementById("settings").open) return;
      if (!["Escape", " ", "Enter"].includes(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.key === "Escape") finish();
      else advance();
    };
    const keys = [["keydown", down]];
    for (const [type, fn] of keys) addEventListener(type, fn, true);
    root.addEventListener("click", advance);
    const off = W.onFrame((dt) => {
      if (gen !== G.gen) return stop();
      if (!shot) return;
      tick(Math.min(dt, 0.25));
      if (t >= shot.dur && hold === null) enter(after(i));
    });
    const me = (live = { stop, root });
    enter(Math.max(0, Math.min(shots.length - 1, from - 1)));
  });
}
