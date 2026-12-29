// The fight: two rows each on the carved arena, drag or click to place, click for orders, a red thread to aim.
// The rules hand back events; this plays them one after another. Figures never move on their own.
import * as W from "./world.js";
import * as M from "./minis.js";
import * as A from "./audio.js";
import * as U from "./ui.js";
import * as T from "./table.js";
import * as R from "./rules.js";
import * as D from "./data.js";
import * as Bot from "./bot.js";
import { shake } from "./stage.js";

const { THREE, G, mesh, tween, wait } = W;
const Y = T.BOARD_Y;
const Z = { foe: { back: M.ROW_Z.foeBack, front: M.ROW_Z.foeFront }, you: { front: M.ROW_Z.front, back: M.ROW_Z.back } };
const rowZ = (side, row) => Z[side][row] * T.SIDE * M.ARENA_Z * (side === "you" ? (row === "front" ? 1.2 : 1.1) : 1);
const GAP = 0.215;

let F = null; // the fight being shown
const run = () => T.run();
const unit = (key) => F?.units.get(key);
const living = (side) => [...F.units.values()].filter((u) => u.side === side && !u.dead);
const beat = (s) => wait(F?.fast ? s * 0.25 : s);
const move = (dur, fn, curve) => tween(F?.fast ? dur * 0.45 : dur, fn, curve);

// ---------- units ----------
function makeUnit(side, key, info) {
  const g = new THREE.Group();
  let fig, name, h, def = null;
  if (side === "you") {
    const p = run().pieces[key];
    name = D.ROLES[key].name;
    h = 0.148;
    fig = M.figure(key, { h, finish: "oak", head: p.head });
  } else {
    def = info.type === "piece" ? { ...D.ROLES[info.pid], h: 1, text: "You know this one.", raised: true } : D.ENEMIES[info.type];
    name = def.name;
    h = 0.25 * (def.h || 1);
    fig = def.raised ? M.figure(info.pid, { h: 0.148, finish: "ebony" }) : M.figure(info.type, { h, finish: def.kind === "paint" ? "paint" : "stone", base: def.kind === "paint" ? "disc" : null });
    if (def.raised) h = 0.148;
  }
  g.add(fig);
  h = new THREE.Box3().setFromObject(fig).max.y; // what is really seen, for the tags
  const u = { key, side, g, fig, name, def, h, type: info?.type, hp: 0, max: 1, guard: 0, st: {}, row: "front", acted: false, dead: false, intent: null, turnSign: 1 };
  u.hit = T.pickable(g, { r: Math.min(0.085, h * 0.36), h: h * 1.05, kind: side === "you" ? "piece" : "foe", key });
  F.group.add(g);
  F.units.set(key, u);
  return u;
}
/** Read everything from the rules (after an action, or on entering). */
function sync() {
  const f = run().fight;
  if (!f) return;
  for (const [id, q] of Object.entries(f.pieces)) {
    const u = unit(id) || makeUnit("you", id), p = run().pieces[id];
    Object.assign(u, { hp: p.hp, max: p.max, guard: q.guard, st: { ...q.st }, row: q.row, acted: !!(f.ringing && q.acted), swallowed: !!q.swallowed, cds: q.cds });
  }
  for (const e of f.foes) {
    const u = unit(e.key) || makeUnit("foe", e.key, e);
    Object.assign(u, { hp: e.hp, max: e.max, guard: e.guard, st: { ...e.st }, row: e.row, intent: R.intentOf(run(), e) });
  }
}

// ---------- places ----------
function slot(u) {
  const rowOf = (row) => living(u.side).filter((v) => v.row === row);
  const list = rowOf(u.row), i = list.indexOf(u), n = list.length;
  const other = rowOf(u.row === "front" ? "back" : "front").length;
  // the two rows of a side stand in each other's gaps
  const shift = other && other % 2 === n % 2 ? (u.row === "front" ? -0.25 : 0.25) * GAP : 0;
  // your pieces stand a little to the left, so that nobody hides straight behind them
  return new THREE.Vector3((i - (n - 1) / 2) * GAP + shift + (u.side === "you" ? -0.045 : 0.025), Y + (u.swallowed ? -0.3 : 0), rowZ(u.side, u.row));
}
const restYaw = (u, x) => (u.side === "you" ? (x > 0.01 ? -0.42 : 0.42) * u.turnSign : -x * 0.7);
function layout(dur = 0.3) {
  const moves = [];
  for (const u of F.units.values()) {
    if (u.dead || u === F.drag?.u) continue;
    const to = slot(u);
    if (F.lifted === u) to.y += 0.04;
    else if (F.acting === u) { to.y += 0.012; to.z -= 0.03; }
    const from = u.g.position.clone(), yaw0 = u.fig.rotation.y, yaw1 = restYaw(u, to.x) + (u.bend || 0);
    if (from.distanceTo(to) < 0.001 && Math.abs(yaw0 - yaw1) < 0.01) continue;
    if (!u.placed || !dur) { u.g.position.copy(to); u.fig.rotation.y = yaw1; u.placed = true; continue; }
    // carried in a low arc, leaning a little into the way it goes, and set down upright
    const dx = to.x - from.x, dz = to.z - from.z, far = Math.hypot(dx, dz), arc = far > 0.03 ? Math.min(0.05, far * 0.22) : 0, turn = (u.turn = (u.turn || 0) + 1);
    moves.push(move(dur * (1 + Math.min(0.6, far * 1.5)), (k) => {
      if (u.turn !== turn) return;
      const s = Math.sin(k * Math.PI);
      u.g.position.lerpVectors(from, to, k);
      u.g.position.y += arc * s;
      u.g.rotation.x = dz * s * 0.9;
      u.g.rotation.z = -dx * s * 0.9;
      u.fig.rotation.y = yaw0 + (yaw1 - yaw0) * k;
    }));
  }
  return Promise.all(moves);
}

// ---------- tags ----------
const CHIP = { sword: "dmg", "sword-all": "dmg", "sword-front": "dmg", "sword-back": "dmg", shield: "guard", shields: "guard", rot: "curse", cracked: "curse", dull: "curse", hold: "curse", swallow: "curse", skull: "curse", heal: "heal", sharp: "heal" };
function intentNode(u) {
  const box = U.el("div", "intent");
  for (const i of u.intent?.icons || []) {
    const chip = U.el("span", "chip chip--" + (CHIP[i.icon] || "other"));
    if (i.icon === "sword-front" || i.icon === "sword-back") {
      chip.append(U.ico("sword-row"), U.el("small", "chip__row", i.icon === "sword-front" ? "front" : "back"));
    } else chip.append(U.ico(i.icon));
    if (i.n !== undefined) chip.append(U.el("b", "", i.n));
    if (i.x) chip.append(U.el("small", "", "×" + i.x));
    box.append(chip);
  }
  box.setAttribute("aria-label", u.intent?.text || "");
  return box;
}
function barNode(u, preview) {
  const box = U.el("div", "unit unit--" + u.side + (u.acted ? " unit--acted" : ""));
  if (u.side === "you") {
    const name = U.el("div", "unit__name", u.name.replace(/^The /, "")), o = R.orderOf(run(), u.key);
    if (o) {
      const a = R.actionsFor(run(), u.key).find((x) => x.id === o.id), b = U.button("", () => takeBack(u), "order");
      b.append(U.el("b", "", o.i + 1), U.ico(a.icon));
      b.setAttribute("aria-label", `${D.UI.order} ${o.i + 1}: ${a.name}. ${D.UI.takeBack}`);
      if (run().fight.ringing) b.disabled = true; else U.tipped(b, () => [U.el("strong", "", a.name), D.UI.takeBack]);
      name.prepend(b);
    }
    box.append(name);
  }
  const row = U.el("div", "unit__row");
  if (u.guard > 0) row.append(U.stat("shield", u.guard, "Guard", "unit__guard"));
  const bar = U.el("div", "hp"), fill = U.el("i");
  fill.style.width = Math.max(0, Math.min(100, (100 * u.hp) / u.max)) + "%";
  bar.append(fill, U.el("span", "", `${u.hp}/${u.max}`));
  bar.setAttribute("aria-label", `${u.name}: ${u.hp} of ${u.max} HP`);
  row.append(bar);
  const covered = u.row === "back" && living(u.side).some((v) => v.row === "front");
  if (covered) { const half = U.el("span", "half"); half.append(U.ico("shield"), U.ico("shield")); row.append(half); }
  box.append(row);
  const marks = U.el("div", "unit__marks");
  for (const [k, n] of Object.entries(u.st)) {
    const s = D.STATUS[k];
    if (s) marks.append(U.stat(s.icon, ["held", "hidden", "focus"].includes(k) ? "" : n, s.name, "mark mark--" + k));
  }
  if (u.side === "you") {
    for (const a of R.actionsFor(run(), u.key).slice(2)) marks.append(U.ico(a.icon, a.left ? "pip pip--resting" : "pip"));
  }
  box.append(marks);
  if (preview) box.append(U.el("div", "unit__preview", preview));
  return box;
}
function tag(u) {
  U.unpin("i:" + u.key);
  U.unpin("b:" + u.key);
  if (u.dead || u.swallowed || !F) return;
  const head = () => u.g.position.clone().setY(u.g.position.y + u.h * 1.12 + 0.006);
  const base = () => u.g.position.clone().setZ(u.g.position.z + 0.048);
  const preview = F.preview?.[u.key];
  if (u.side === "you") U.pin("b:" + u.key, base, barNode(u, preview), { below: true });
  else {
    const both = U.el("div", "stack");
    both.append(intentNode(u), barNode(u, preview));
    U.pin("b:" + u.key, head, both);
  }
}
function tags() { for (const u of F.units.values()) tag(u); }
function mark(u) {
  if (u.dead) return;
  const lifted = F.lifted === u, target = F.targets?.includes(u.key);
  u.fig.userData.glow(target ? 0xb02818 : lifted ? 0xffa850 : 0x000000, target ? (F.over === u.key ? 0.9 : 0.42) : 0.42);
  u.fig.userData.tint.setScalar(u.side === "you" && u.acted ? 0.62 : u.def?.raised ? 0.8 : u.side === "foe" && u.def?.kind !== "paint" ? 0.82 : 1);
}
function refresh() {
  if (!F) return;
  for (const u of F.units.values()) mark(u);
  threads();
  tags();
}
const describeUnit = (u) => {
  const out = [U.el("strong", "", u.name)];
  if (u.side === "you") {
    const d = R.describe(run(), u.key);
    out.push(U.el("p", "tip__flavour", d.about));
    out.push(`Attack ${d.atk[0]}–${d.atk[1]}, Guard ${d.guard[0]}–${d.guard[1]}.${d.far ? " Reaches the back row." : ""}`);
  } else {
    out.push(U.el("p", "tip__flavour", u.def.text), u.intent?.text || "");
  }
  for (const [k, n] of Object.entries(u.st)) if (D.STATUS[k]) out.push(`${D.STATUS[k].name} ${["held", "hidden", "focus"].includes(k) ? "" : n}: ${D.STATUS[k].text}`);
  if (u.row === "back" && living(u.side).some((v) => v.row === "front")) out.push(u.side === "you" ? "Covered: hits on it are halved." : "Covered: only far blows reach it.");
  return out;
};

// ---------- the rows under your pieces ----------
function rowPlanes() {
  const out = {};
  for (const row of ["front", "back"]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.13), new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, Y + 0.002, rowZ("you", row));
    F.group.add(m);
    out[row] = m;
  }
  const ghost = new THREE.Mesh(new THREE.RingGeometry(0.038, 0.05, 32), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.8, depthWrite: false }));
  ghost.rotation.x = -Math.PI / 2;
  ghost.visible = false;
  F.group.add(ghost);
  F.rows = out;
  F.ghost = ghost;
}
function lightRows(on, at) {
  for (const [row, m] of Object.entries(F.rows)) m.material.opacity = on ? (at === row ? 0.14 : 0.05) : 0;
}
/** Which of your rows a point on the arena is in. */
const rowAt = (p) => (p && p.z > 0.02 && p.z < 0.36 && Math.abs(p.x) < 0.42 ? (p.z < (rowZ("you", "front") + rowZ("you", "back")) / 2 ? "front" : "back") : null);

// ---------- orders ----------
function actionArc(u) {
  U.unpin("arc");
  const list = R.actionsFor(run(), u.key);
  const arc = U.el("div", "arc");
  const n = list.length;
  F.acts = list;
  const set = R.orderOf(run(), u.key);
  list.forEach((a, i) => {
    const b = U.button("", () => (F.aim?.id === a.id ? unaim() : choose(a)), "orb" + (a.ready ? "" : " orb--off") + (F.aim?.id === a.id ? " orb--on" : F.aim ? " orb--aside" : "") + (set?.id === a.id ? " orb--set" : ""));
    b.append(U.ico(a.icon), U.el("span", "orb__value", a.left ? `${a.left}` : a.max ? `${a.min}–${a.max}` : ""), U.el("kbd", "", i + 1));
    if (a.left) b.classList.add("orb--resting");
    b.setAttribute("aria-label", `${a.name}. ${a.text} ${a.why}`);
    b.setAttribute("aria-disabled", String(!a.ready));
    U.tipped(b, () => [U.el("strong", "", a.name), a.text, a.cd ? U.el("p", "tip__flavour", `Rests ${a.cd - 1} turns after use.`) : null, a.why]);
    b.addEventListener("pointerdown", () => { if (a.ready && a.target !== "none") { F.pull = a; choose(a); } });
    const angle = (-90 + (i - (n - 1) / 2) * 38) * (Math.PI / 180);
    b.style.transform = `translate(${Math.round(Math.cos(angle) * 100) - 29}px, ${Math.round(Math.sin(angle) * 82) - 29}px)`;
    arc.append(b);
  });
  U.pin("arc", () => u.g.position.clone().setY(u.g.position.y + u.h * 0.72), arc, { fixed: true, below: true }).classList.add("pin--top");
}
function lift(u) {
  if (F.lifted === u) return;
  putDown(false);
  F.lifted = u;
  U.tip(null);
  A.clack(u.g.position.toArray(), 0.25);
  layout(0.15);
  lightRows(R.canMove(run(), u.key));
  actionArc(u);
  refresh();
}
/** Strings from each piece to what it has been told to go for. */
function threads() {
  clearThreads();
  if (G.auto || run().fight.ringing) return;
  for (const u of living("you")) {
    const o = R.orderOf(run(), u.key);
    if (!o?.target || o.target === u.key || u === F.lifted) continue;
    const row = living("foe").filter((v) => v.row === o.target), t = unit(o.target);
    for (const v of t ? [t] : row) {
      const a = slot(u).add(new THREE.Vector3(0, 0.012, -0.03)), b = slot(v).add(new THREE.Vector3(0, 0.012, v.side === "foe" ? 0.045 : 0)), m = a.clone().lerp(b, 0.5);
      m.y += 0.02;
      const line = mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 16, 0.0016, 5), F.string ??= new THREE.MeshStandardMaterial({ color: 0x8c1a10, roughness: 0.9, emissive: 0x3a0603 }), 0, 0, 0, false);
      F.group.add(line);
      F.threads.push(line);
    }
  }
}
function clearThreads() { for (const m of F?.threads || []) { m.removeFromParent(); m.geometry.dispose(); } if (F) F.threads = []; }
function takeBack(u) {
  if (!canOrder() || !R.clearOrder(run(), u.key)) return;
  putDown(false);
  A.play("wooden_02", { gain: 0.25, rate: 1.4 });
  T.T.ctx.commit();
  layout(0.18);
  refresh();
}
function putDown(redraw = true) {
  if (!F.lifted && !F.aim) return;
  F.lifted = F.aim = F.targets = F.over = F.preview = F.pull = null;
  F.acts = null;
  U.unpin("arc");
  U.thread(null);
  U.tip(null);
  clearMarkers();
  lightRows(false);
  if (redraw) { layout(0.15); refresh(); }
}
function choose(a) {
  if (!a.ready) return;
  if (a.target === "none") return give({ type: "act", pid: F.lifted.key, id: a.id, target: null });
  F.aim = a;
  const targets = R.targetsFor(run(), F.lifted.key, a.id);
  F.rowTargets = a.target === "enemyRow" ? targets : null;
  F.targets = a.target === "enemyRow" ? living("foe").filter((v) => targets.includes(v.row)).map((v) => v.key) : targets;
  actionArc(F.lifted);
  clearMarkers();
  for (const key of F.targets) {
    const m = mesh(new THREE.OctahedronGeometry(0.009), new THREE.MeshBasicMaterial({ color: 0xc0321e }), 0, 0, 0, false);
    m.position.copy(unit(key).g.position).setY(Y + 0.004).setZ(unit(key).g.position.z + 0.062);
    F.group.add(m);
    F.markers.push(m);
  }
  lightRows(false);
  refresh();
}
function unaim() {
  F.aim = F.targets = F.over = F.preview = null;
  U.thread(null);
  clearMarkers();
  actionArc(F.lifted);
  lightRows(R.canMove(run(), F.lifted.key));
  refresh();
}
function clearMarkers() { for (const m of F.markers) F.group.remove(m); F.markers = []; }
const targetValue = (key) => (F.aim.target === "enemyRow" ? unit(key).row : key);
/** What the blow would take off each thing it lands on: {key: "−7…−12"} */
function previewFor(key) {
  const a = F.aim, me = F.lifted, t = unit(key);
  if (!a || !t) return null;
  if (t.side !== "foe") return { [key]: a.text };
  const skill = a.id === "attack" ? null : R.skillDef(a.id, R.skillsOf(run().pieces[me.key]).find((s) => s.id === a.id).up);
  const ops = skill ? skill.ops.filter((o) => o.dmg) : [{}];
  if (!ops.length) return { [key]: a.name };
  const hit = a.target === "enemyRow" ? living("foe").filter((v) => v.row === t.row) : [t];
  const out = {};
  for (const e of hit) {
    const after = (v) => {
      const op = ops[0];
      let n = v * (op.times || 1) + (op.missing ? Math.ceil((e.max - e.hp) * op.missing) : 0) + (op.ownGuard ? me.guard : 0) + (me.st.sharp || 0);
      if (me.st.dull) n *= D.DULL;
      if (e.st.cracked) n *= D.CRACK;
      if (D.ENEMIES[e.type]?.trait === "shy" && !run().fight.foes.find((x) => x.key === e.key)?.flags.shy) n *= 0.5;
      return Math.max(0, Math.ceil(n - 1e-9) - e.guard);
    };
    out[e.key] = `−${after(a.min)}…−${after(a.max)}${ops[0].hits ? ` ×${ops[0].hits}` : ""}`;
  }
  return out;
}
function aimAt(key) {
  if (F.over === key) return;
  F.over = key;
  F.preview = key ? previewFor(key) : null;
  refresh();
}

/** An order is only noted; the bell hands them all to the fight loop. */
function give(order) {
  const go = F?.ready;
  if (!go) return false;
  putDown(false);
  if (order.type !== "bell") {
    if (!R.setOrder(run(), order.pid, order.id, order.target)) { layout(0.18); refresh(); return false; }
    A.clack(unit(order.pid).g.position.toArray(), 0.35);
    T.T.ctx.commit();
    layout(0.22);
    refresh();
    if (living("you").filter((u) => !u.swallowed).every((u) => R.orderOf(run(), u.key) || u.st.held) && R.hint(T.meta(), "bell")) U.hint(D.HINTS.bell);
    return true;
  }
  F.ready = null;
  go(order);
  return true;
}
const canOrder = () => !!F?.ready;

// ---------- pointer and keys ----------
const handlers = {
  cursor: (hit) => (hit.kind === "piece" || hit.kind === "bell" ? canOrder() : !!F?.targets?.includes(hit.key)),
  down(hit, ev) {
    if (!canOrder() || F.aim || hit?.kind !== "piece") return;
    F.press = { u: unit(hit.key), x: ev.clientX, y: ev.clientY };
  },
  move(hit, ev) {
    if (!F) return;
    if (F.press && !F.drag && Math.hypot(ev.clientX - F.press.x, ev.clientY - F.press.y) > 8 && R.canMove(run(), F.press.u.key)) {
      putDown(false);
      F.drag = { u: F.press.u };
      U.tip(null);
    }
    if (F.drag) {
      const p = T.onPlane(ev, Y + 0.07);
      if (p) F.drag.u.g.position.set(Math.max(-0.45, Math.min(0.45, p.x)), Y + 0.06, Math.max(-0.05, Math.min(0.38, p.z)));
      const at = rowAt(T.onPlane(ev, Y));
      lightRows(true, at);
      F.ghost.visible = !!at;
      if (at) F.ghost.position.set(p.x, Y + 0.003, rowZ("you", at));
      return;
    }
    if (F.aim) {
      const key = hit && F.targets.includes(hit.key) ? hit.key : null;
      aimAt(key);
    } else if (F.lifted) lightRows(R.canMove(run(), F.lifted.key), rowAt(T.onPlane(ev, Y)));
    const u = (hit?.kind === "piece" || hit?.kind === "foe") && unit(hit.key);
    if (u && !F.aim && F.lifted !== u) U.tip(u, describeUnit(u));
    else if (hit?.kind === "bell") U.tip("bell", [U.el("strong", "", D.UI.bell), "Space"]);
    else U.tip(null);
  },
  up(hit, ev) {
    if (!F) return;
    const press = F.press;
    F.press = null;
    if (F.drag) {
      const u = F.drag.u;
      F.drag = null;
      F.ghost.visible = false;
      lightRows(false);
      const other = living("you").find((v) => v !== u && v.g.position.distanceTo(u.g.position.clone().setY(Y)) < 0.07);
      const row = other ? other.row : rowAt(T.onPlane(ev, Y));
      if (row && row !== u.row && canOrder()) {
        if (!R.setRow(run(), u.key, row)) R.setRow(run(), u.key, row, other?.key);
        moved();
      } else { layout(0.15); refresh(); }
      F.swallowClick = true;
      return;
    }
    const pull = F.pull;
    F.pull = null;
    if (pull && F.aim && hit && F.targets.includes(hit.key)) { give({ type: "act", pid: F.lifted.key, id: F.aim.id, target: targetValue(hit.key) }); F.swallowClick = true; return; }
    if (press && !F.swallowClick && canOrder()) { lift(press.u); F.swallowClick = true; }
  },
  click(hit, ev) {
    if (!F) return;
    if (F.swallowClick) { F.swallowClick = false; return; }
    if (!canOrder()) { F.fast = true; return; }
    if (hit?.kind === "bell") return give({ type: "bell" });
    if (F.aim) {
      if (hit && F.targets.includes(hit.key)) return give({ type: "act", pid: F.lifted.key, id: F.aim.id, target: targetValue(hit.key) });
      return putDown();
    }
    if (hit?.kind === "piece") return lift(unit(hit.key));
    if (F.lifted) {
      const row = rowAt(T.onPlane(ev, Y));
      if (row && row !== F.lifted.row && R.setRow(run(), F.lifted.key, row)) { putDown(false); moved(); }
      else putDown();
    }
  },
  cancel() { if (F) putDown(); },
  wheel() {},
};
function moved() {
  sync();
  A.clack([0, Y, 0.15], 0.35);
  layout(0.22).then(() => refresh());
  refresh();
  T.T.ctx.commit();
}
export function key(e) {
  if (!F) return false;
  if (e.key === " ") {
    if (canOrder()) give({ type: "bell" });
    else F.fast = true;
    return true;
  }
  if (e.key === "Escape") { if (!F.lifted) return false; putDown(); return true; }
  if ((e.key === "Backspace" || e.key === "x") && F.lifted) { takeBack(F.lifted); return true; }
  const n = Number(e.key);
  if (n >= 1 && F.lifted && F.acts?.[n - 1]) { choose(F.acts[n - 1]); return true; }
  if ((e.key === "ArrowUp" || e.key === "ArrowDown") && F.lifted && canOrder()) {
    const u = F.lifted;
    if (R.setRow(run(), u.key, e.key === "ArrowUp" ? "front" : "back")) { putDown(false); moved(); lift(unit(u.key)); }
    return true;
  }
  // with a target to pick and no mouse: Left and Right walk the targets, Enter takes one
  if (F.aim && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
    const list = F.targets;
    aimAt(list[(list.indexOf(F.over) + (e.key === "ArrowRight" ? 1 : list.length - 1) + (F.over ? 0 : 1)) % list.length]);
    return true;
  }
  if (F.aim && e.key === "Enter" && F.over) { give({ type: "act", pid: F.lifted.key, id: F.aim.id, target: targetValue(F.over) }); return true; }
  return false;
}

// ---------- playing what happened ----------
function chips(at, red) {
  if (G.auto) return;
  for (let i = 0; i < 9; i++) {
    const d = mesh(new THREE.BoxGeometry(0.006, 0.003, 0.004), W.plain(red ? 0x4a0d0b : 0xc99a62), at.x, at.y, at.z, false);
    F.group.add(d);
    const vx = (Math.random() - 0.5) * 0.14, vz = (Math.random() - 0.3) * 0.1, vy = Math.random() * 0.05;
    tween(0.45 + Math.random() * 0.25, (k) => {
      d.position.set(at.x + vx * k, Math.max(Y + 0.002, at.y + vy * Math.sin(k * Math.PI) - k * k * (at.y - Y)), at.z + vz * k);
      d.rotation.set(k * 5, k * 7, 0);
    }, (k) => k).then(() => wait(2).then(() => d.removeFromParent()));
  }
}
const chest = (u) => u.g.position.clone().setY(u.g.position.y + u.h * 0.65);
const over = (u) => u.g.position.clone().setY(u.g.position.y + u.h * 0.85);
/** Leans back, goes in low and hard, and stands there. Resolves with the way home. */
async function lunge(a, b) {
  a.turn = (a.turn || 0) + 1;
  const from = a.g.position.clone(), dir = b.g.position.clone().sub(from).setY(0), far = dir.length() || 1;
  dir.divideScalar(far);
  const to = from.clone().addScaledVector(dir, Math.max(0.02, Math.min(far - 0.085, far * 0.72))), pull = from.clone().addScaledVector(dir, -0.026);
  const yaw0 = a.fig.rotation.y, turn = Math.atan2(dir.x, dir.z) - yaw0, d = Math.atan2(Math.sin(turn), Math.cos(turn)), heavy = a.side === "foe" ? 1.15 : 1;
  const lean = (k) => { a.g.rotation.x = dir.z * k; a.g.rotation.z = -dir.x * k; };
  await move(0.24 * heavy, (k) => { a.g.position.lerpVectors(from, pull, k); a.g.position.y = from.y + 0.014 * k; a.fig.rotation.y = yaw0 + d * k; lean(-0.2 * k); });
  const up = a.g.position.y;
  await move(0.15, (k) => { a.g.position.lerpVectors(pull, to, k); a.g.position.y = up + Math.sin(k * Math.PI) * 0.04 - (up - from.y) * k; lean(-0.2 + 0.58 * k); }, (k) => k * k);
  return async () => {
    await move(0.44 * heavy, (k) => { a.g.position.lerpVectors(to, from, k); a.g.position.y = from.y + Math.sin(k * Math.PI) * 0.032; a.fig.rotation.y = yaw0 + d * (1 - k); lean(0.38 * (1 - k) ** 2 - 0.07 * Math.sin(k * Math.PI)); });
    A.clack(from.toArray(), 0.16);
  };
}
/** Knocked by something from a side: it goes over that way and rights itself. */
function rock(u, k = 1, by) {
  if (u.dead) return;
  const dir = by ? u.g.position.clone().sub(by.g.position).setY(0).normalize() : new THREE.Vector3(Math.random() < 0.5 ? 1 : -1, 0, 0), n = (u.rock = (u.rock || 0) + 1);
  move(0.75, (t) => {
    if (u.rock !== n || u.dead) return;
    const s = Math.exp(-4.2 * t) * Math.sin(t * 15) * (1 - t) * 0.42 * k;
    u.g.rotation.x = dir.z * s; u.g.rotation.z = -dir.x * s;
    u.fig.position.x = dir.x * Math.abs(s) * 0.05; u.fig.position.z = dir.z * Math.abs(s) * 0.05;
  }, (t) => t);
}
async function die(u) {
  u.dead = true;
  U.unpin("i:" + u.key);
  U.unpin("b:" + u.key);
  T.unpickable(u.hit);
  A.clack(u.g.position.toArray(), 0.6);
  A.play("break1", { gain: 0.4, pos: u.g.position.toArray() });
  shake(1.1, 0.5);
  { const x = u.g.rotation.x, z = u.g.rotation.z, n = (u.rock = (u.rock || 0) + 1); await move(0.3, (k) => { if (u.rock === n) { u.g.rotation.x = x * (1 - k); u.g.rotation.z = z * (1 - k) + Math.sin(k * 38) * 0.05 * k; } }); }
  u.g.rotation.set(0, 0, 0);
  u.fig.userData.glow(0x000000);
  const s = M.split(u.fig);
  u.g.add(s.left, s.right);
  chips(chest(u), true);
  await move(0.7, (t) => {
    // falls open, and rocks once where it lies
    const k = t < 0.72 ? (t / 0.72) ** 2 : 1 - 0.05 * Math.sin(((t - 0.72) / 0.28) * Math.PI);
    s.left.rotation.z = k * 1.45; s.right.rotation.z = -k * 1.45;
    s.left.position.x = -k * 0.035; s.right.position.x = k * 0.035;
  }, (k) => k);
}

async function play(events) {
  let back = null, mover = null;
  const home = async () => { if (back) { const b = back; back = mover = null; await b(); } };
  for (const e of events) {
    if (!F || !run()) return;
    const u = unit(e.who), by = unit(e.by);
    switch (e.t) {
      case "hit": {
        if (!u) break;
        if (by && by !== u && !by.dead && mover !== by.key + e.who) { await home(); back = await lunge(by, u); mover = by.key + e.who; }
        u.hp = e.hp;
        u.guard = e.guard;
        if (e.n > 0) {
          const k = Math.min(1.5, 0.45 + e.n / 14);
          rock(u, k, by !== u ? by : null);
          if (by && by !== u) shake(k * 0.9, 0.35);
          chips(chest(u), false);
          A.hop(u.g.position.toArray());
          A.clack(u.g.position.toArray(), 0.55);
          const icon = e.by === "rot" ? "rot" : e.by === "doom" ? "skull" : "sword";
          U.floater(over(u), [U.ico(icon), "−" + e.n], "hurt");
        }
        tag(u);
        await beat(0.3);
        break;
      }
      case "block": {
        if (!u) break;
        if (by && by !== u && !by.dead && mover !== by.key + e.who) { await home(); back = await lunge(by, u); mover = by.key + e.who; }
        u.guard = e.guard;
        A.play("knock2", { gain: 0.3, low: 900, pos: u.g.position.toArray() });
        rock(u, 0.35, by !== u ? by : null);
        U.floater(over(u), [U.ico("shield"), e.n], "guard");
        tag(u);
        await beat(0.2);
        break;
      }
      case "miss": if (u) { U.floater(over(u), "nothing", "guard"); await beat(0.3); } break;
      case "heal": if (u) { u.hp = e.hp; if (e.n > 0) { U.floater(over(u), [U.ico("heal"), "+" + e.n], "heal"); tag(u); await beat(0.25); } } break;
      case "guard": if (u) { u.guard = e.guard; tag(u); if (e.n > 0) { A.clack(u.g.position.toArray(), 0.2); U.floater(over(u), [U.ico("shield"), "+" + e.n], "guard"); await beat(0.2); } } break;
      case "status": {
        if (!u) break;
        const s = D.STATUS[e.st];
        if (e.n > 0) u.st[e.st] = e.n; else delete u.st[e.st];
        tag(u);
        if (e.n > 0 && s) { U.floater(over(u), [U.ico(s.icon), s.name], "curse"); await beat(0.28); }
        break;
      }
      case "max": if (u) { u.hp = e.hp; u.max = e.max; U.floater(over(u), [U.ico("heart"), e.n], "hurt"); tag(u); await beat(0.3); } break;
      case "plan": if (u) { u.intent = { icons: e.icons, text: e.text }; tag(u); } break;
      case "use": {
        if (!u) break;
        const skill = D.SKILLS[e.id];
        const t = unit(e.target);
        const yaw0 = u.fig.rotation.y, yaw1 = t && t.side === "foe" ? Math.atan2(t.g.position.x - u.g.position.x, t.g.position.z - u.g.position.z) : Math.PI;
        await move(0.18, (k) => { u.fig.rotation.y = yaw0 + Math.atan2(Math.sin(yaw1 - yaw0), Math.cos(yaw1 - yaw0)) * k; });
        if (skill) { U.floater(over(u), [U.ico(skill.icon), skill.name], "name"); await beat(0.25); }
        break;
      }
      case "act": await home(); if (u) { u.fig.userData.glow(0x803010, 0.5); await beat(0.22); mark(u); } break;
      case "skip": if (u) { U.floater(over(u), [U.ico("held"), "Held"], "curse"); await beat(0.35); } break;
      case "wake": if (u) { U.floater(over(u), "It wakes", "curse"); rock(u, 0.5); await beat(0.35); } break;
      case "row": await home(); if (u) { u.row = e.row; await layout(0.25); refresh(); } break;
      case "call": {
        if (u) break;
        const foe = run().fight?.foes.find((x) => x.key === e.who);
        const n = makeUnit("foe", e.who, foe || { type: e.type });
        n.row = e.row; n.hp = n.max = e.hp;
        n.g.position.copy(slot(n)).setY(Y + 0.4);
        n.placed = true;
        await layout(0.4);
        A.clack(n.g.position.toArray(), 0.6);
        refresh();
        break;
      }
      case "die": if (u && !u.dead) { await beat(0.1); await die(u); await home(); await layout(0.25); refresh(); if (u.side === "you") U.line(D.TEXT.lost[0]); } break;
      case "swallow": if (u) { u.swallowed = true; tag(u); await layout(0.5); U.line(D.TEXT.swallowed); } break;
      case "release": if (u) { u.swallowed = false; await layout(0.4); refresh(); } break;
      case "again": if (u) { U.floater(over(u), D.UI.twice, "name"); await beat(0.3); } break;
      case "turn":
        await home();
        for (const v of living("you")) v.acted = false;
        // now and then one of them has turned a little your way
        { const foes = living("foe"); const v = foes[Math.floor(Math.random() * foes.length)]; if (v && Math.random() < 0.5) v.bend = Math.max(-0.3, Math.min(0.3, (v.bend || 0) + (v.g.position.x < 0 ? 0.06 : -0.06))); }
        break;
      default: break;
    }
  }
  await home();
}

// ---------- the flow ----------
/** Orders are given and taken back until the bell is rung. Resolves with the bell. */
function planning() {
  const gen = G.gen;
  F.fast = false;
  return new Promise((resolve) => { F.ready = (o) => { if (gen === G.gen) resolve(o); }; });
}
/** The bell has been rung: your pieces act in the order you chose, each with its own throw, then theirs. */
async function ring() {
  const r = run(), f = F, gen = G.gen, commit = T.T.ctx.commit, gone = () => gen !== G.gen || F !== f || !r.fight;
  if (!r.fight.ringing) {
    A.play("bell1", { gain: 0.5, pos: [0.53, 0.85, 0.09] });
    const bell = T.T.bell;
    tween(1.1, (k) => { bell.rotation.z = Math.sin(k * Math.PI * 7) * (1 - k) ** 2 * 0.3; bell.position.y = f.bellY ??= bell.position.y; });
    R.ringBell(r);
    commit();
    clearThreads();
    refresh();
    await beat(0.55);
  }
  let first = true, away = false;
  for (;;) {
    if (gone()) return;
    if (!r.fight.over && (r.roll?.kind === "fight" || R.nextOrder(r))) {
      commit();
      const roll = r.roll, u = unit(roll.pid);
      F.acting = u;
      A.clack(u.g.position.toArray(), 0.18);
      await layout(0.32);
      refresh();
      if (roll.die !== null) {
        T.T.pace = F.fast ? 0.42 : first ? 1 : 0.8;
        u.fig.userData.glow(0xffa850, 0.35);
        await T.throwDie(roll.die, { bonus: roll.bonus, short: !first });
        first = false;
        away = true;
        if (gone()) return;
        const tag = U.el("div", "dietag"), v = U.el("span", "paper dietag__value", roll.value);
        tag.append(v);
        if (roll.bonus) tag.append(U.el("span", "paper dietag__bonus", `${roll.die} + ${roll.bonus.value}`));
        U.pin("die", () => T.T.die.position.clone().setY(T.T.die.position.y + 0.055), tag, { fixed: true });
        await beat(0.5);
      }
      const events = R.applyAction(r);
      commit();
      if (away) T.dieBack(0.5);
      away = false;
      U.unpin("die");
      await play(events);
      F.acting = null;
      if (gone()) return;
      sync();
      layout(0.3);
      refresh();
      await beat(0.18);
      continue;
    }
    break;
  }
  T.T.pace = 1;
  if (gone() || r.fight.over) return;
  await beat(0.25);
  const events = R.endTurn(r);
  r.roll = null;
  commit();
  await play(events);
  if (gone()) return;
  sync();
  F.fast = false;
  await layout(0.3);
  refresh();
}

/** Sets the table for run.fight and plays it out. */
export async function fight({ policy, hud }) {
  const r = run(), act = D.ACTS[r.act];
  if (!F || F.run !== r || F.fight !== r.fight || F.gen !== G.gen) {
    await T.toArena(act.key, 1.3);
    F = { run: r, fight: r.fight, gen: G.gen, units: new Map(), group: new THREE.Group(), markers: [], threads: [], fast: false };
    T.T.field.add(F.group);
    rowPlanes();
    sync();
    layout(0);
    if (!G.auto) {
      for (const u of F.units.values()) u.g.position.y += 0.25;
      await layout(0.3);
      A.clack([0, Y, 0], 0.6);
    }
  }
  T.handle(handlers);
  refresh();
  const unframe = W.onFrame(frame);
  if (R.hint(T.meta(), "fight")) U.hint(D.HINTS.fight);
  const f = F;
  while (F === f && r.fight && !r.fight.over) {
    // the autoplayer can guard for ever: give such a fight up
    if (G.auto && r.fight.turn > 40) { r.over = { won: false, act: r.act, by: ["stall"] }; r.fight = null; F = null; T.handle(null); unframe(); return []; }
    if (r.fight.ringing) await ring();
    else if (G.auto) {
      await wait(0.02);
      const o = Bot.decide(r, policy);
      if (o.type === "order") R.setOrder(r, o.pid, o.id, o.target);
      else if (o.type === "moved") { sync(); await layout(0.1); }
      else await ring();
    } else { refresh(); await planning(); await ring(); }
    hud();
  }
  unframe();
  U.thread(null);
  U.unpin("arc");
  U.unpin("die");
  U.unpinAll("i:");
  U.tip(null);
  T.handle(null);
  T.T.pace = 1;
  T.T.bell.userData.brass.emissive.setRGB(0, 0, 0);
  if (!r.fight) return [];
  const won = r.fight.over === "won";
  if (won) { await beat(0.7); }
  else await wait(1.2);
  U.unpinAll("b:");
  F = null;
  return R.finishFight(r);
}
export function forget() { F = null; }

/** The thread, the preview's markers and the bell's glint. */
function frame() {
  if (!F) return;
  for (const m of F.markers) m.rotation.y = G.time * 2;
  if (F.aim && F.lifted) {
    const from = W.project(chest(F.lifted));
    const to = unit(F.over) ? W.project(chest(unit(F.over))) : U.mouse;
    U.thread(from, to);
  } else U.thread(null);
  const spent = canOrder() && living("you").every((u) => u.swallowed || R.orderOf(run(), u.key) || u.st.held);
  T.T.bell.userData.brass.emissive.setRGB(1, 0.6, 0.2).multiplyScalar(spent ? 0.07 + 0.05 * Math.sin(G.time * 3) : 0);
}
/** For the thumbnail and tests: a piece lifted with its orders, optionally aiming. */
export function show(pid, actionId) {
  const u = unit(pid);
  if (!u || !canOrder()) return;
  lift(u);
  if (actionId) { choose(F.acts.find((a) => a.id === actionId)); if (F.targets?.length) aimAt(F.targets[0]); U.mouse.x = 0; }
}
