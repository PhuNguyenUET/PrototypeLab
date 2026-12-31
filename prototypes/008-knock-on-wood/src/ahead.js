// Where the throw leads, before you say yes to it: dots along the carving and a ring on the square where the walk ends. Red where
// something doesn't let you past. The rules say where that is (rules.js, ahead); this only draws it.
import * as W from "./world.js";
import * as T from "./table.js";
import * as U from "./ui.js";
import * as M from "./minis.js";
import * as R from "./rules.js";
import * as D from "./data.js";

const { THREE, G } = W;
const WARM = 0xffc873, RED = 0xff4a2c, GAP = 0.0135;
let now = null; // what is shown
const flat = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, fog: false });
const DOT = new THREE.CircleGeometry(0.0031, 16).rotateX(-Math.PI / 2);

/** The way from one square to the next, along the carving. */
function points(run, from, to) {
  const n = run.nodes[from], way = n.via?.[n.next.indexOf(to)] || [], a = T.nodeWorld(from), b = T.nodeWorld(to);
  return [a, ...way.map(([x, z]) => new THREE.Vector3(x * T.SIDE, a.y, z * T.SIDE)), b];
}
/** value: how many squares. names: what a square is called, if you know it. */
export function show(run, value, names = () => "") {
  clear();
  if (G.auto || !run || !(value > 0)) return;
  const { legs, ends } = R.ahead(run, value), g = new THREE.Group(), dots = [];
  if (!ends.length) return;
  legs.forEach(({ from, to, at }) => {
    const pts = points(run, from, to), red = ends.some((e) => e.id === to && e.stops);
    let left = GAP, d = 0;
    const long = pts.reduce((s, p, i) => s + (i ? p.distanceTo(pts[i - 1]) : 0), 0);
    for (let i = 1; i < pts.length; i++) {
      const len = pts[i].distanceTo(pts[i - 1]);
      for (; left <= len; left += GAP) {
        const s = d + left;
        // not under the figure, and not over the picture of a square
        if (s < 0.034 || s > long - 0.036) continue;
        const m = new THREE.Mesh(DOT, flat(red ? RED : WARM));
        m.position.lerpVectors(pts[i - 1], pts[i], left / len).setY(T.BOARD_Y + 0.0062);
        m.renderOrder = 3;
        g.add(m);
        dots.push({ m, from, to, s: at + s / long });
      }
      left -= len; d += len;
    }
  });
  const rings = ends.map((e, i) => {
    const kind = run.nodes[e.id].kind, big = kind === "boss" ? 1.55 : kind === "elite" ? 1.18 : 1, color = e.stops ? RED : WARM, ring = new THREE.Group();
    for (const [a, b, k] of [[0.0335, 0.0375, 1], [0.0375, 0.049, 0.26]]) { const m = new THREE.Mesh(new THREE.RingGeometry(a * big, b * big, 56).rotateX(-Math.PI / 2), flat(color)); m.userData.k = k; m.renderOrder = 3; ring.add(m); }
    ring.position.copy(T.nodeWorld(e.id)).setY(T.BOARD_Y + 0.0066);
    g.add(ring);
    const name = names(e.id), tag = U.el("div", "paper ahead" + (e.stops ? " ahead--stop" : ""));
    tag.append(U.ico(kind === "boss" ? "skull" : M.TILE_ICON[kind] || "arrow"));
    if (name) tag.append(U.el("span", "", name));
    if (e.stops && e.left) tag.append(U.el("b", "", D.UI.stops));
    const high = kind === "boss" ? (run.act === D.LAST.act ? 0.4 : 0.21) : kind === "elite" ? 0.115 : run.nodes[e.id].stop || R.lastCamp(run, e.id) ? 0.1 : 0.035;
    const at = T.nodeWorld(e.id).setY(T.BOARD_Y + high);
    U.pin("ahead" + i, () => at, tag);
    return { ring, id: e.id };
  });
  T.T.root.add(g);
  now = { g, dots, rings, t: 0, gone: new Set(), lit: null };
  now.off = W.onFrame((dt) => tick(Math.min(dt, 0.1)));
}
function tick(dt) {
  if (!now) return;
  const me = now, t = (me.t += dt), calm = G.reducedFlicker;
  // it draws itself from the statue on; then a little light goes along it
  for (const { m, from, to, s } of me.dots) {
    const come = Math.max(0, Math.min(1, (t * 9 - s) * 2)), wave = calm ? 0.5 : 0.5 + 0.5 * Math.cos((s - t * 1.7) * 2.4);
    const want = me.gone.has(from + ">" + to) || (me.lit !== null && !me.lit.has(to)) ? 0.12 : come * (0.5 + 0.45 * wave);
    m.material.opacity += ((me.gone.has(from + ">" + to) ? 0 : want) - m.material.opacity) * Math.min(1, dt * 12);
  }
  for (const r of me.rings) {
    const beat = calm ? 0.9 : 0.82 + 0.18 * Math.sin(t * 3.1), want = (me.lit !== null && !me.lit.has(r.id) ? 0.25 : 1) * Math.min(1, Math.max(0, t * 5 - 0.6)) * beat;
    r.ring.children.forEach((m) => { m.material.opacity = want * m.userData.k * 0.95; });
  }
}
/** The statue has set out: what lies behind it goes. */
export const pass = (from, to) => now?.gone.add(from + ">" + to);
/** At a fork: only what comes after this square, or all of it (null). */
export function light(run, id) {
  if (now) now.lit = id === null ? null : new Set(R.after(run, id));
}
export function clear() {
  U.unpinAll("ahead");
  if (!now) return;
  now.off();
  now.g.removeFromParent();
  now.g.traverse((m) => { if (m.isMesh) { m.material.dispose(); if (m.geometry !== DOT) m.geometry.dispose(); } });
  now = null;
}
T.onReset(clear);
