// The stage: for an event the lamp goes down, the board is taken away in the dark, and when the light comes back
// something else is standing on the table. This file is the machinery (light, things to point at, blood, flames,
// your pieces along the near edge); the sets themselves are in sets.js.
import * as W from "./world.js";
import * as M from "./minis.js";
import * as A from "./audio.js";
import * as Blood from "./blood.js";
import * as U from "./ui.js";
import * as T from "./table.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import { numbers } from "./cards.js";

const { THREE, G, mesh, plain, tween, wait } = W;
const run = () => T.run();
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const rnd = (a, b) => a + Math.random() * (b - a);

export let S = null; // the set that stands: { kind, key, g, men, set, data, offs }
export const on = () => S?.kind || null;

// ---------- light ----------
/** Brings lamp and set light to a level over dur. */
export function light({ lamp = W.lights.level, glow = W.lights.glow, color, flick, at } = {}, dur = 0.6) {
  const L = W.lights, l0 = L.level, g0 = L.glow, c0 = L.stage.color.clone(), c1 = color === undefined ? c0 : new THREE.Color(color), p0 = L.stage.position.clone(), p1 = at ? V(at[0], T.TOP + at[1], at[2]) : p0;
  if (flick !== undefined) L.flick = flick;
  return tween(dur, (k) => { L.level = l0 + (lamp - l0) * k; L.glow = g0 + (glow - g0) * k; L.stage.color.lerpColors(c0, c1, k); L.stage.position.lerpVectors(p0, p1, k); });
}
/** All light but the window's goes, fn happens, and it comes back. */
export async function dark(hold, fn, { out = 0.12, back = 0.7, total = 0.55 } = {}) {
  const L = W.lights, was = { lamp: L.level, glow: L.glow }, b = W.uniforms().black;
  A.play("switch", { gain: 0.12, rate: 0.7 });
  tween(out, (k) => { b.value = total * k; });
  await light({ lamp: 0, glow: 0 }, out);
  const p = fn?.();
  await wait(hold);
  await p;
  tween(back, (k) => { b.value = total * (1 - k); });
  await light(was, back);
}
/** A failing lamp: a few uneven drops. */
export async function stutter(n = 4) {
  if (G.reducedFlicker) return wait(0.3);
  const L = W.lights, l = L.level, g = L.glow;
  for (let i = 0; i < n; i++) {
    A.play("tick" + (1 + (i % 4)), { gain: 0.12, rate: 0.6 });
    L.level = l * rnd(0.05, 0.4); L.glow = g * rnd(0.1, 0.5);
    await wait(rnd(0.04, 0.12));
    L.level = l; L.glow = g;
    await wait(rnd(0.05, 0.22));
  }
}
/** A jolt through the table, felt in the eyes. */
export function shake(k = 1, dur = 0.45) {
  if (G.reducedFlicker) k *= 0.35;
  const l = W.rig.look, was = l.clone();
  let last = V(0, 0, 0);
  return tween(dur, (t) => {
    const a = (1 - t) ** 2 * 0.012 * k, now = V(Math.sin(t * 61) * a, Math.sin(t * 83 + 1) * a, 0);
    l.add(now).sub(last);
    last = now;
    if (t >= 1 && l.distanceTo(was) < 0.02) l.copy(was);
  }, (t) => t);
}

// ---------- small matter ----------
/** Bits that fly from a point and fall on the table. */
export function burst(at, { n = 14, color = 0x3a2a1c, size = 0.005, spread = 0.12, up = 0.1, life = 0.8, floor = 0, stay = 2, parent = S?.g } = {}) {
  if (G.auto || !parent) return;
  for (let i = 0; i < n; i++) {
    const s = size * rnd(0.5, 1.4), d = mesh(new THREE.BoxGeometry(s, s * 0.7, s * 0.9), plain(color), at.x, at.y, at.z, false);
    parent.add(d);
    const vx = rnd(-1, 1) * spread, vz = rnd(-1, 1) * spread, vy = rnd(0.4, 1) * up, spin = rnd(3, 11);
    tween(life * rnd(0.7, 1.2), (k) => { d.position.set(at.x + vx * k, Math.max(floor + s * 0.62, at.y + vy * 4 * k * (1 - k) - (at.y - floor) * k * k), at.z + vz * k); d.rotation.set(k * spin, k * spin * 0.7, 0); }, (k) => k)
      .then(() => wait(stay)).then(() => d.removeFromParent());
  }
}
/** Blood on something flat. It runs out over dur; dark: it has been there a while. */
export function blood(x, z, r = 0.05, { y = 0.0012, dur = 0.8, parent = S?.g, dark: old = false } = {}) {
  return Blood.pool(parent, x, y, z, r * 0.6, { dur, old }); // there is never much of it
}
/** Drops falling from a point, n of them, each leaving a spot. */
export async function drip(at, n = 4, gap = 0.35, floor = 0) {
  for (let i = 0; i < n; i++) {
    const d = Blood.drop(S.g, at);
    const x = at.x + rnd(-0.006, 0.006), z = at.z + rnd(-0.006, 0.006);
    tween(0.24, (k) => { d.position.set(x, at.y - (at.y - floor) * k * k, z); d.scale.y = 1 + 0.6 * k; }, (k) => k).then(() => { d.removeFromParent(); if (S) blood(x, z, 0.006 + 0.002 * i, { y: floor + 0.0014, dur: 0.15 }); A.play("tick3", { gain: 0.06, rate: 0.5 }); });
    await wait(gap * rnd(0.7, 1.3));
  }
}

// ---------- flames ----------
const flameMat = () => new THREE.ShaderMaterial({
  uniforms: { t: { value: 0 }, seed: { value: Math.random() * 90 }, on: { value: 1 }, red: { value: 0 }, own: { value: 0 } },
  vertexShader: `varying vec2 vUv; uniform float own; void main(){ vUv = uv; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.);
    vec2 s = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); vec4 up = viewMatrix * vec4(mix(vec3(0., 1., 0.), normalize(modelMatrix[1].xyz), own), 0.);
    vec3 u = normalize(up.xyz); vec3 r = normalize(cross(u, vec3(0., 0., 1.)));
    c.xyz += r * position.x * s.x + u * (position.y + .5) * s.y; gl_Position = projectionMatrix * c; }`,
  fragmentShader: `varying vec2 vUv; uniform float t, seed, on, red;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
    void main(){ float y = vUv.y / max(on, .02); if (y > 1.) discard; float x = vUv.x * 2. - 1.;
      float w = n(vec2(vUv.x*2.6+seed, y*2.4 - t*2.6))*.65 + n(vec2(vUv.x*6.+seed, y*5. - t*4.6))*.35;
      x += (w - .5) * 1.15 * y;
      float r = .62 * pow(max(y, .001), .42) * pow(max(1. - y, 0.), .85) * 1.55;
      float a = smoothstep(r, r * .25, abs(x)), core = smoothstep(r * .62, 0., abs(x)) * smoothstep(.95, .1, y);
      vec3 hot = mix(vec3(1., .34, .05), vec3(1., .5, .1), core); hot = mix(hot, vec3(1., .86, .5), core * core);
      hot = mix(hot, vec3(.16, .2, .6), smoothstep(.13, .0, y) * .6); hot = mix(hot, vec3(1., .07, .03) * (.5 + core), red);
      gl_FragColor = vec4(hot * 1.9, a * smoothstep(0., .1, y) * min(1., on * 3.)); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
const quad = new THREE.PlaneGeometry(1, 1);
/** A flame h high whose foot is at the point. userData.set(0..1): how much of it burns. own: it is not part of a set, and userData.stop() ends it. */
export function flame(x, y, z, h = 0.03, w = 0.6, own = false) {
  const m = new THREE.Mesh(quad, flameMat());
  m.position.set(x, y, z);
  m.scale.set(h * w, h, 1);
  m.frustumCulled = false;
  const stop = W.onFrame((dt) => { m.material.uniforms.t.value += dt * (G.reducedFlicker ? 0.25 : 1); });
  if (!own) S.offs.push(stop);
  m.userData = { stop, set: (v) => { m.material.uniforms.on.value = v; }, red: (v) => { m.material.uniforms.red.value = v; } };
  return m;
}
/** One of the three wax candles, lit. */
export function candle(part, h, x, z) {
  const g = M.prop("candles", { h, only: part }), top = { low: 0.51, mid: 0.69, tall: 0.99 }[part] * h;
  const f = flame(0, top - 0.004, 0, 0.034);
  g.add(f);
  g.position.set(x, 0, z);
  g.rotation.y = rnd(0, 6);
  g.userData.flame = f;
  g.userData.out = async () => { A.play("breath", { gain: 0.1, rate: 2.2, dur: 0.3 }); await tween(0.22, (k) => f.userData.set(1 - k)); };
  g.userData.lit = () => tween(0.4, (k) => f.userData.set(k));
  return g;
}

// ---------- the pieces along the near edge ----------
const HOME = (i, n, shelf) => V((i - (n - 1) / 2) * 0.118 + (shelf ? 0.03 : 0), 0, 0.33 + (shelf ? 0.025 : 0));
/** Every piece you have, standing where they can see. Called again after anything changed. */
export function lineUp() {
  if (!S || !run()) return;
  const r = run(), ids = S.set.noLine ? [] : [...r.party, ...r.shelf];
  for (const [id, m] of S.men) if (!ids.includes(id) || m.head !== r.pieces[id].head) { m.g.removeFromParent(); if (!ids.includes(id)) S.men.delete(id); }
  ids.forEach((id, i) => {
    const home = (S.set.home || HOME)(i, ids.length, r.shelf.includes(id)), old = S.men.get(id);
    if (old && old.head === r.pieces[id].head) { old.home = home; return; }
    const g = M.figure(id, { h: 0.112, finish: "oak", head: r.pieces[id].head, turned: r.pieces[id].turned, back: r.pieces[id].back });
    g.position.copy(old ? old.g.position : home);
    g.rotation.y = S.set.facing ?? (home.x > 0.01 ? -0.4 : 0.4);
    S.g.add(g);
    S.men.set(id, { id, g, home, head: r.pieces[id].head });
  });
}
/**
 * Somebody who wasn't there takes a place in the line: the others move up first, each to where it stands now that there is one more.
 * way: how the set moves a figure (g, to) if not by hand.
 */
export async function join(id, g, way = (f, to) => carry(f, to, { turn: S.set.facing ?? (to.x > 0.01 ? -0.4 : 0.4), dur: 0.9 })) {
  const r = run(), ids = [...r.party, ...r.shelf], move = [];
  const was = S.men.get(id);
  if (was && was.g !== g) was.g.removeFromParent();
  ids.forEach((x, i) => {
    const home = (S.set.home || HOME)(i, ids.length, r.shelf.includes(x)), m = S.men.get(x);
    if (x === id) S.men.set(id, { id, g, home, head: r.pieces[id].head });
    else if (m) { m.home = home; if (m.g.position.distanceTo(home) > 0.004) move.push(way(m.g, home)); }
  });
  await Promise.all(move);
  const own = S.men.get(id);
  if (own) await way(g, own.home);
}
export const man = (id) => S.men.get(id);
/** Lifts a figure and sets it down somewhere else (y: how high above the table it ends). */
export async function carry(g, to, { dur = 0.75, high = 0.09, turn, quiet } = {}) {
  const a = g.position.clone(), r0 = g.rotation.y;
  await tween(dur, (k) => {
    g.position.lerpVectors(a, to, W.ease(Math.max(0, Math.min(1, (k - 0.12) / 0.76))));
    g.position.y += high * Math.sin(k * Math.PI) ** 0.8;
    if (turn !== undefined) g.rotation.y = r0 + (turn - r0) * k;
    g.rotation.z = Math.sin(k * Math.PI * 2) * 0.05;
  });
  g.rotation.z = 0;
  if (!quiet) A.clack(at3(g), 0.4);
}
export const goHome = (id, o) => { const m = man(id); return m ? carry(m.g, m.home, { turn: m.home.x > 0.01 ? -0.4 : 0.4, ...o }) : undefined; };
export const at3 = (g) => g.getWorldPosition(V(0, 0, 0)).toArray();
export function tremble(g, k = 1, dur = 0.5) {
  const z = g.rotation.z, x = g.rotation.x;
  return tween(dur, (t) => { g.rotation.z = z + Math.sin(t * 52) * 0.035 * k * (1 - t); g.rotation.x = x + Math.sin(t * 43) * 0.02 * k * (1 - t); }, (t) => t);
}

/** Lifts what leans or lies until no point of it is lower than the table. Call after turning it. */
export function keepUp(g, floor = 0.0012) {
  let far = g.userData.farthest;
  if (!far) { // the outermost points, in many directions, are all that can touch
    const v = V(0, 0, 0), inv = new THREE.Matrix4(), pts = [], dirs = [];
    g.updateWorldMatrix(true, true); inv.copy(g.matrixWorld).invert();
    g.traverse((o) => { const p = o.isMesh && o.geometry.attributes.position; if (!p) return; const step = Math.max(1, Math.floor(p.count / 6000)); for (let i = 0; i < p.count; i += step) pts.push(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv).clone()); });
    for (let i = 0; i < 90; i++) { const y = 1 - (2 * (i + 0.5)) / 90, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push(V(Math.cos(a) * r, y, Math.sin(a) * r)); }
    far = g.userData.farthest = [...new Set(dirs.map((d) => pts.reduce((b, p) => (p.dot(d) > b.dot(d) ? p : b), pts[0])))];
  }
  const w = V(0, 0, 0); let low = Infinity;
  for (const p of far) low = Math.min(low, w.copy(p).multiply(g.scale).applyQuaternion(g.quaternion).y);
  if (g.position.y + low < floor) g.position.y = floor - low;
}

// ---------- asking ----------
/**
 * Things on the set that can be taken hold of. spots: [{id, label, tip, off, why, at:[x,y,z], r, h, glow(hex,k), icon, cost}],
 * pieces: judge(pid) -> {off, tip} makes every piece a spot of its own. foot: [{id, label, back}] below.
 * Resolves with the id.
 */
export function ask({ spots = [], pieces, text, foot = [] }) {
  const gen = G.gen, holders = [], list = [...spots];
  if (pieces) for (const [pid, m] of S.men) {
    const j = pieces(pid) || {}, d = R.describe(run(), pid);
    list.push({ id: pid, label: d.name.replace(/^The /, ""), name: d.name, body: () => numbers(pid), tip: j.tip, off: j.off, why: j.why, piece: true, get at() { return [m.g.position.x, m.g.position.y + 0.142, m.g.position.z]; }, r: 0.042, h: 0.15, glow: m.g.userData.glow });
  }
  return new Promise((resolve) => {
    let live = true;
    const tipOf = (s) => [U.el("strong", "", s.name || s.label), s.body?.(), ...[].concat(s.tip), s.why ? U.el("p", "tip__flavour", s.why) : null];
    const shine = (s, k) => s.glow?.(s.off ? 0x000000 : 0xffa850, k);
    const done = (id) => {
      if (!live || gen !== G.gen) return;
      live = false;
      for (const s of list) { U.unpin("s:" + s.id); shine(s, 0); }
      for (const h of holders) { T.unpickable(h.userData.hit); h.removeFromParent(); }
      U.layers.screen.textContent = "";
      U.tip(null);
      T.handle(null);
      S.ask = null;
      A.clack(undefined, 0.18);
      resolve(id);
    };
    const take = (s) => { if (s.off) { A.play("woodhit2", { gain: 0.1, rate: 0.7 }); return; } done(s.id); };
    for (const s of list) {
      const [x, y, z] = s.at, h = new THREE.Group();
      h.position.set(x, 0, z);
      S.g.add(h);
      h.userData.hit = T.pickable(h, { r: s.r || 0.07, h: s.h || y, y: s.y || 0, kind: "spot", spot: s });
      holders.push(h);
      const b = U.button("", () => take(s), "tagbtn spot" + (s.off ? " spot--off" : "") + (s.piece ? " spot--piece" : ""));
      if (s.icon) b.append(U.ico(s.icon));
      if (s.card) { b.append(s.card); b.classList.add("spot--card"); } else if (!s.bare) b.append(U.el("span", "", s.label)); else b.setAttribute("aria-label", s.label);
      if (s.cost !== undefined) b.append(U.stat("button", s.cost, "Buttons", "price"));
      if (s.off) b.setAttribute("aria-disabled", "true");
      if (s.tip || s.why || s.body) U.tipped(b, () => tipOf(s));
      b.addEventListener("pointerenter", () => shine(s, 0.8));
      b.addEventListener("focus", () => shine(s, 0.8));
      b.addEventListener("pointerleave", () => shine(s, 0));
      b.addEventListener("blur", () => shine(s, 0));
      const p = V(0, 0, 0);
      U.pin("s:" + s.id, () => { const [a, c, e] = s.at; return S.g.localToWorld(p.set(a, c, e)); }, b, { below: s.below });
    }
    const bar = U.el("section", "spread spread--low stagebar");
    if (text) bar.append(U.el("p", "spread__text", text));
    for (const f of foot) { const b = U.button(f.label, () => done(f.id)); if (f.back) b.dataset.back = "1"; if (f.tip) U.tipped(b, () => f.tip); bar.append(b); }
    U.layers.screen.textContent = "";
    U.layers.screen.append(bar);
    let hot = null;
    T.handle({
      cursor: (hit) => hit.kind === "spot" && !hit.spot.off,
      move(hit) {
        const s = hit?.kind === "spot" ? hit.spot : null;
        if (s !== hot) { if (hot) shine(hot, 0); hot = s; if (s) shine(s, 0.8); }
        U.tip(s ? s : null, s && (s.tip || s.why || s.body) ? tipOf(s) : null);
      },
      click(hit) { if (hit?.kind === "spot") take(hit.spot); else U.skipLine(); },
    });
    S.ask = { done, list };
    (U.layers.labels.querySelector(".spot:not(.spot--off)") || bar.querySelector("button"))?.focus({ preventScroll: true });
  });
}
/** One of your pieces, or null. */
export const who = (text, judge = () => ({}), back = D.UI.back) => ask({ pieces: judge, text, foot: [{ id: null, label: back, back: true }] });
/** One tap, and it is done: at(0..1, true) is called while it happens, for secs. back: null, and there is no way back. Resolves to false when they go back. */
export function tap(label, at, { back = D.UI.back, secs = 1.8 } = {}) {
  return new Promise((resolve) => {
    const box = U.el("section", "spread spread--low stagebar"), gen = G.gen;
    const b = U.button(label, () => {
      box.remove();
      let k = 0;
      const off = W.onFrame((dt) => {
        if (gen !== G.gen) return off();
        k = Math.min(1, k + Math.min(dt, 0.1) / secs);
        at(k, true);
        if (k >= 1) { off(); resolve(true); }
      });
    }, "tagbtn push");
    box.append(b);
    if (back) { const no = U.button(back, () => { box.remove(); resolve(false); }); no.dataset.back = "1"; box.append(no); }
    U.layers.screen.textContent = "";
    U.layers.screen.append(box);
    b.focus({ preventScroll: true });
  });
}

// ---------- up and down ----------
const CAM = { pos: [0, 1.5, 1.05], look: [0, 0.8, 0.0], fov: 35 };
export const view = (dur = 0.8, v = S.set.cam) => { const c = { ...CAM, ...v }; return W.camTo(c.pos, c.look, dur, c.fov); };
/** Stands a set on the table. The same set for the same square is left as it is and only brought up to date. */
export async function open(kind, set, data) {
  const r = run(), key = [kind, r.seed, r.act, r.pos].join(":");
  if (S?.key === key) { S.data = data; S.set.update?.(data); lineUp(); return; }
  if (S) await close(true);
  U.unpinAll();
  T.handle(null);
  const fought = T.T.view === "fight"; // straight from a fight: the board isn't back yet
  T.T.view = "stage";
  U.root.classList.add("ui--stage");
  A.play("creak", { gain: 0.16, rate: 0.8 });
  if (!set.quick) await stutter(2);
  await light({ lamp: 0, glow: 0 }, 0.4);
  if (fought) { T.clearFight(); T.T.board.position.y = T.BOARD_Y; T.T.board.rotation.x = 0; T.T.side.position.x = 0; W.lights.fight = 0; }
  for (const o of ["board", "side", "die"]) T.T[o].visible = false;
  for (const k in T.T.extra || {}) T.T.extra[k].visible = false;
  S = { kind, key, g: new THREE.Group(), men: new Map(), set, data, offs: [] };
  S.g.position.y = T.TOP;
  T.T.root.add(S.g);
  const L = W.lights;
  L.stage.visible = true;
  L.stage.color.set(set.color ?? 0xff8a3a);
  L.stage.position.set(...(set.at ? [set.at[0], T.TOP + set.at[1], set.at[2]] : [0, T.TOP + 0.4, 0.1]));
  L.flick = set.flick ?? 0.4;
  set.build(data);
  lineUp();
  const c = { ...CAM, ...set.cam };
  // things are put down in the dark
  for (let i = 0; i < 3; i++) A.play("wooden_0" + (1 + (i % 3)), { gain: 0.2, rate: rnd(0.55, 0.75), delay: 0.1 + i * 0.24, pos: [rnd(-0.3, 0.3), 0.8, 0] });
  if (set.enter) { await wait(0.4); return set.enter(); }
  if (!set.away) W.camTo([c.pos[0], c.pos[1] + 0.05, c.pos[2] + 0.1], c.look, 0, c.fov + 3);
  await wait(0.75);
  view(set.away ? 1.6 : 1.5);
  await light({ lamp: set.lamp ?? 0.35, glow: set.glow ?? 1.2 }, 1.1);
}
/** Clears it away again, in the dark. */
export async function close(next = false) {
  if (!S) return;
  const old = S;
  U.unpinAll("s:");
  U.layers.screen.textContent = "";
  await light({ lamp: 0, glow: 0 }, 0.4);
  old.set.end?.();
  drop();
  if (next) return;
  for (const o of ["board", "side", "die"]) T.T[o].visible = true;
  T.T.view = "board";
  T.syncBoard();
  T.syncSide();
  T.restDie();
  T.frameBoard(0);
  A.clack([0, 0.8, 0], 0.4);
  await wait(0.2);
  await light({ lamp: 1 }, 0.7);
}
function drop() {
  for (const off of S.offs) off();
  Blood.release(S.g);
  S.g.removeFromParent();
  S = null;
  U.root.classList.remove("ui--stage");
  W.lights.stage.visible = false;
  W.lights.glow = 0;
}
/** The flow was abandoned (title, dev, a new run). */
export function reset() { if (S) { S.set.end?.(); drop(); } }
