// Somebody has joined you: the one moment at which you say who stands where. Tap a piece, then a row, the shelf, or
// another piece to change places with.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as U from "./ui.js";
import * as D from "./data.js";
import * as T from "./table.js";
import * as R from "./rules.js";
import { numbers, skillList, backTip } from "./cards.js";
import { rbox, wood } from "./make.js";

const { THREE, G, tween } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LANES = { front: { z: -0.17, y: 0 }, back: { z: 0.035, y: 0 }, shelf: { z: 0.255, y: 0.016 } }, GAP = 0.175;

/** Shows the team on a bare board until it is said to be right. Changes the run through the rules only. dim: puts the light out before it is cleared away. */
export async function arrange(dim) {
  const r = T.run(), gen = G.gen, P = D.PIECE_TEXT, g = new THREE.Group(), men = new Map(), hits = [];
  T.T.board.visible = T.T.side.visible = T.T.die.visible = false;
  const slab = M.board("wood", T.SIDE);
  slab.position.y = T.BOARD_Y;
  const plank = new THREE.Mesh(rbox(0.72, 0.016, 0.13, 0.004, 3), wood(0x4a3222));
  plank.position.set(0, T.BOARD_Y + 0.008, LANES.shelf.z);
  plank.castShadow = plank.receiveShadow = true;
  g.add(slab, plank);
  T.T.props.add(g);
  const list = (lane) => (lane === "shelf" ? r.shelf : r.party.filter((id) => r.pieces[id].row === lane));
  const laneOf = (id) => (r.shelf.includes(id) ? "shelf" : r.pieces[id].row);
  const spot = (id) => { const lane = laneOf(id), l = list(lane); return V((l.indexOf(id) - (l.length - 1) / 2) * GAP, T.BOARD_Y + LANES[lane].y, LANES[lane].z); };
  // where a lifted piece may be put down: a strip that warms under the hand
  const strips = {};
  for (const [lane, l] of Object.entries(LANES)) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffa850, transparent: true, opacity: 0, depthWrite: false }));
    m.position.set(0, T.BOARD_Y + l.y + 0.0025, l.z);
    g.add(m);
    strips[lane] = m;
    for (let i = -2; i <= 2; i++) {
      const o = new THREE.Group();
      o.position.set(i * 0.14, T.BOARD_Y + l.y, l.z);
      g.add(o);
      hits.push(T.pickable(o, { r: 0.075, h: 0.006, kind: "lane", lane }));
    }
  }
  for (const id of [...r.party, ...r.shelf]) {
    const p = r.pieces[id], f = M.figure(id, { h: 0.135, finish: "oak", base: "disc", head: p.head, turned: p.turned, back: p.back });
    f.position.copy(spot(id));
    f.rotation.y = -f.position.x * 0.7;
    g.add(f);
    men.set(id, { f, hit: T.pickable(f, { r: 0.045, h: 0.16, kind: "man", id }) });
  }
  let up = null, over = null, done;
  const ready = new Promise((ok) => (done = ok));
  const light = () => {
    for (const [id, m] of men) m.f.userData.glow(0xffa850, id === up ? 0.9 : over?.id === id ? 0.6 : 0);
    for (const lane in strips) strips[lane].material.opacity = up ? (over?.lane === lane ? 0.3 : 0.1) : 0;
  };
  const place = () => Promise.all([...men].map(([id, m]) => {
    const f = m.f, from = f.position.clone(), to = spot(id), turn = f.rotation.y, lift = id === up ? 0.03 : 0;
    to.y += lift;
    if (from.distanceTo(to) < 0.002) return null;
    const far = Math.hypot(from.x - to.x, from.z - to.z) > 0.01, dur = far ? 0.42 : 0.16, token = (m.token = {});
    if (far) A.play("wooden_02", { gain: 0.16, rate: 1.1 + Math.random() * 0.2, delay: dur * 0.85 });
    return tween(dur, (k) => { if (m.token !== token) return; f.position.lerpVectors(from, to, k); if (far) f.position.y += Math.sin(k * Math.PI) * 0.05; f.rotation.y = turn + (-to.x * 0.7 - turn) * k; });
  }));
  const settle = (ok) => { if (ok) up = null; else A.clack(undefined, 0.2); light(); return place(); };
  const tapMan = (id) => {
    if (gen !== G.gen) return;
    if (!up) { up = id; A.clack(undefined, 0.3); light(); place(); return; }
    if (up === id) return settle(true);
    // two in the same row have nothing to change: the other one is lifted instead
    if (laneOf(up) === laneOf(id)) { up = id; A.clack(undefined, 0.3); light(); return place(); }
    return settle(R.arrangePiece(r, up, null, id));
  };
  const tapLane = (lane) => { if (gen === G.gen && up) return settle(laneOf(up) === lane || R.arrangePiece(r, up, lane)); };
  const tipOf = (id) => {
    const d = R.describe(r, id), list = skillList(id, true);
    return [U.el("strong", "", d.name), numbers(id), ...(d.post ? [U.el("p", "", d.post.text)] : []), ...(d.back ? backTip(d.back) : []), list];
  };
  const hover = (o) => { over = o; light(); };
  T.handle({
    cursor: (hit) => hit.kind === "man" || (hit.kind === "lane" && !!up),
    move: (hit) => { hover(hit?.kind === "man" ? { id: hit.id, lane: laneOf(hit.id) } : hit?.kind === "lane" ? { lane: hit.lane } : null); U.tip(hit?.kind === "man" && !up ? hit : null, hit?.kind === "man" && !up && tipOf(hit.id)); },
    click: (hit) => { if (hit?.kind === "man") tapMan(hit.id); else if (hit?.kind === "lane") tapLane(hit.lane); },
  });
  const tag = (key, text, at, fn, o, tip) => {
    const b = U.button(text, fn, "tagbtn spot spot--piece");
    for (const e of ["focus", "pointerenter"]) b.addEventListener(e, () => hover(o()));
    b.addEventListener("pointerleave", () => hover(null));
    if (tip) U.tipped(b, tip);
    U.pin("team:" + key, at, b);
  };
  for (const id of men.keys()) tag(id, R.describe(r, id).name.replace(/^The /, ""), () => { const p = men.get(id).f.position; return V(p.x, T.BOARD_Y, p.z + 0.066); }, () => tapMan(id), () => ({ id, lane: laneOf(id) }), () => tipOf(id));
  for (const lane in LANES) tag(lane, lane === "shelf" ? P.shelfRow : P[lane], () => V(-0.41, T.BOARD_Y, LANES[lane].z), () => tapLane(lane), () => ({ lane }));
  const foot = U.el("div", "three"), button = U.button(P.ready, () => done(), "tagbtn tagbtn--big");
  const head = U.el("div", "three three--top");
  head.append(U.el("p", "three__title", P.arrange), U.el("p", "three__note", P.arrangeNote));
  foot.append(button);
  U.layers.screen.append(head, foot);
  W.camTo([0, 1.46, 0.98], [0, 0.835, 0.075], 0.01, 34);
  await ready;
  if (gen !== G.gen) return;
  up = over = null;
  light();
  U.unpinAll("team:");
  foot.remove(); head.remove();
  U.tip(null);
  T.handle(null);
  await place();
  A.play("woodhit1", { gain: 0.3, rate: 0.8 });
  await dim?.();
  if (gen !== G.gen) return;
  for (const m of men.values()) T.unpickable(m.hit);
  for (const h of hits) T.unpickable(h);
  for (const s of Object.values(strips)) { s.geometry.dispose(); s.material.dispose(); }
  g.removeFromParent();
  T.T.board.visible = T.T.side.visible = T.T.die.visible = true;
}
