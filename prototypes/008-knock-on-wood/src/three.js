// Before a game, when a statue came home with you: everybody stands at the table, and you say which three play.
import * as W from "./world.js";
import * as A from "./audio.js";
import * as M from "./minis.js";
import * as U from "./ui.js";
import * as D from "./data.js";
import * as T from "./table.js";
import * as R from "./rules.js";

const { THREE, G, tween, wait } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const NEAR = 0.2, FAR = -0.1;

/** Resolves with three ids, or undefined when there is nobody new and the same three play as always. */
export async function choose(meta) {
  const guests = (meta.guests || []).filter((id) => D.ROLES[id]);
  if (!guests.length || G.auto) return undefined;
  const gen = G.gen, all = [...D.STARTERS, ...guests.filter((id) => !D.STARTERS.includes(id))], g = new THREE.Group(), men = new Map();
  T.T.board.visible = T.T.side.visible = T.T.die.visible = false;
  const slab = M.board("wood", T.SIDE);
  slab.position.y = T.BOARD_Y;
  g.add(slab);
  T.T.props.add(g);
  const wide = Math.min(0.17, 0.78 / all.length);
  // the new ones stand furthest back, in the dark, until you call them
  all.forEach((id, i) => {
    const f = M.figure(id, { h: 0.15, finish: "oak", base: "disc" }), home = V((i - (all.length - 1) / 2) * wide, T.BOARD_Y, FAR - (guests.includes(id) ? 0.045 : 0));
    f.position.copy(home);
    f.rotation.y = -home.x * 0.7;
    g.add(f);
    men.set(id, { f, home, hit: T.pickable(f, { r: 0.05, h: 0.19, kind: "three", id }) });
  });
  const picked = [...D.STARTERS];
  let done, step = Promise.resolve();
  const chosen = new Promise((r) => (done = r)), spots = [-0.17, 0, 0.17];
  const move = (id, to, dur = 0.45) => {
    const f = men.get(id).f, from = f.position.clone(), turn = f.rotation.y;
    if (from.distanceTo(to) < 0.004) return;
    A.play("wooden_02", { gain: 0.14, rate: 1.1 + Math.random() * 0.2, delay: dur * 0.85 });
    return tween(dur, (k) => { f.position.lerpVectors(from, to, k); f.position.y += Math.sin(k * Math.PI) * 0.045; f.rotation.y = turn + (-to.x * 0.7 - turn) * k; });
  };
  const place = () => Promise.all(all.map((id) => { const i = picked.indexOf(id); return move(id, i < 0 ? men.get(id).home : V(spots[i], T.BOARD_Y, NEAR)); }));
  const button = U.button(D.NIGHT.chosen, () => picked.length === 3 && done(), "tagbtn tagbtn--big");
  const toggle = (id) => {
    if (gen !== G.gen) return;
    const i = picked.indexOf(id);
    if (i >= 0) picked.splice(i, 1);
    else {
      // of the great ones only one ever plays
      const other = D.ROLES[id].great ? picked.findIndex((x) => D.ROLES[x].great) : -1;
      if (other >= 0) picked.splice(other, 1); else if (picked.length === 3) picked.shift();
      picked.push(id);
    }
    button.disabled = picked.length !== 3;
    step = place();
  };
  const tipOf = (id) => { const d = D.ROLES[id], p = U.el("p", "row"); p.append(U.ico(d.post.icon), U.rule(`${d.post.name}: ${d.post.text}`, "", "span")); const b = D.BASIC[id], q = U.el("p", "row"); q.append(U.ico(b.icon), U.rule(`${b.name}: ${b.text}`, "", "span")); return [U.el("strong", "", d.name), q, p, ...(d.great ? [U.el("p", "dim", D.PIECE_TEXT.great)] : []), U.el("p", "tip__flavour", R.aboutOf(meta, id))]; };
  const glow = (id) => { for (const [k, m] of men) m.f.userData.glow(0xffa850, k === id ? 0.7 : 0); };
  T.handle({
    cursor: (hit) => hit.kind === "three",
    move: (hit) => { const id = hit?.kind === "three" ? hit.id : null; glow(id); U.tip(hit?.kind === "three" ? hit : null, id && tipOf(id)); },
    click: (hit) => { if (hit?.kind === "three") toggle(hit.id); },
  });
  for (const id of all) {
    const b = U.button(D.ROLES[id].name.replace(/^The /, ""), () => toggle(id), "tagbtn spot spot--piece");
    b.addEventListener("focus", () => glow(id)); b.addEventListener("pointerenter", () => glow(id)); b.addEventListener("pointerleave", () => glow(null));
    U.tipped(b, () => tipOf(id));
    U.pin("three:" + id, () => { const p = men.get(id).f.position; return V(p.x, p.y + 0.2, p.z); }, b);
  }
  const foot = U.el("div", "three"), title = U.el("p", "three__title", D.NIGHT.choose);
  foot.append(title, button);
  U.layers.screen.append(foot);
  W.camTo([0, 1.42, 1.02], [0, 0.855, 0.02], 0.01, 34);
  if ((meta.seen.many || 0) < guests.length) { meta.seen.many = guests.length; U.line(D.MORE[Math.min(guests.length, D.MORE.length) - 1], { cls: "verse", hold: 6 }); }
  await place();
  await chosen;
  if (gen !== G.gen) return;
  U.unpinAll("three:"); foot.remove(); U.tip(null); T.handle(null); glow(null);
  await step;
  A.play("woodhit1", { gain: 0.3, rate: 0.8 });
  // the three come forward; the others lie down
  await Promise.all(all.filter((id) => !picked.includes(id)).map((id, i) => wait(i * 0.12).then(() => tween(0.5, (k) => (men.get(id).f.rotation.x = -1.5 * k * k)))));
  await wait(0.5);
  for (const m of men.values()) T.unpickable(m.hit);
  g.removeFromParent();
  T.T.board.visible = T.T.side.visible = T.T.die.visible = true;
  return picked;
}
