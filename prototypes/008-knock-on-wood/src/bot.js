// A decent player, for balance. It only looks at what a player can see. Policies: careful | cruel | noskills.
import * as D from "./data.js";
import * as R from "./rules.js";

const sum = (a) => a.reduce((x, y) => x + y, 0);
/** The bot's own dice: fixed by the run, and it never moves run.rng. */
function chance(run, salt) {
  let t = (run.seed ^ Math.imul(salt + run.stats.squares * 31 + run.stats.fights * 977 + run.act * 7919, 2654435761)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const hpShare = (run) => sum(R.party(run).map((p) => p.hp)) / Math.max(1, sum(R.party(run).map((p) => p.max)));
const everyone = (run) => [...run.party, ...run.shelf];

// ---------------------------------------------------------------- fights
const trait = (e) => D.ENEMIES[e.type]?.trait;
// what a rule of its own is worth stopping
const OWN = { nest: 11, fuse: 16, tends: 10, thief: 8, bulwark: 9, ritual: 6 };
const walls = (e) => trait(e) === "bulwark" || (e.st.wall > 0 && !e.st.held);
const blow = (e) => sum(e.plan.map((m) => (m.k === "strike" ? m.n * (m.x || 1) : m.k === "all" || m.k === "crowd" ? m.n * 2.5 : 0)));
const threat = (e) => (OWN[trait(e)] || 0) + (e.st.held && !D.ENEMIES[e.type]?.boss ? 0 : sum(e.plan.map((m) => (m.k === "strike" ? m.n * (m.x || 1) : m.k === "all" || m.k === "crowd" ? m.n * 2.5 : m.k === "row" ? m.n * 1.5 : m.n ? 4 : 3))));
/** The Angel does not move once something has been aimed at it. */
const still = (e) => trait(e) === "watched" && e.flags.aimed;
/** Expected damage on each piece for a given set of rows. */
function incoming(run, rows, foes = run.fight.foes) {
  const f = run.fight, ids = Object.keys(f.pieces).filter((id) => !f.pieces[id].swallowed && !f.pieces[id].captive);
  const crowded = Math.max(ids.filter((id) => rows[id] === "front").length, ids.filter((id) => rows[id] === "back").length);
  const out = Object.fromEntries(ids.map((id) => [id, 0]));
  const front = ids.filter((id) => rows[id] === "front"), back = ids.filter((id) => rows[id] === "back");
  const guarded = front.length && f.pieces.guard && rows.guard === "front" ? D.POST.guard : 0;
  const theirFront = foes.some((e) => e.hp > 0 && e.row === "front");
  // what stands in front takes something off every hit on the back row
  const soft = (id, n) => (rows[id] === "back" && front.length ? Math.max(1, n - guarded) : n);
  const spread = (list, n, x = 1) => { for (const id of list) out[id] += (soft(id, n) * x) / list.length; };
  for (const e of foes) {
    if (e.hp <= 0 || (e.st.held && !D.ENEMIES[e.type]?.boss) || still(e)) continue;
    if (e.hidden) { spread(front.length ? front : ids, 6 + run.act * 5); continue; }
    for (const m of e.plan) {
      // the Old Doll has said whom
      const named = trait(e) === "names" && ids.includes(m.aim?.[0]) && m.aim[0];
      if (m.k === "strike" && named) out[named] += soft(named, m.n) * (m.x || 1);
      else if (m.k === "strike") {
        if (!m.far && e.row === "back" && theirFront && !D.ENEMIES[e.type]?.boss && !D.ENEMIES[e.type]?.elite) continue;
        const deep = trait(e) === "seesBack", weak = trait(e) === "weakest" && ids.reduce((a, b) => (run.pieces[b].hp < run.pieces[a].hp ? b : a), ids[0]);
        spread(weak ? [weak] : !m.far ? (front.length ? front : ids) : deep && back.length ? back : ids, m.n, m.x || 1);
      } else if (m.k === "all") for (const id of ids) out[id] += soft(id, m.n);
      else if (m.k === "crowd") for (const id of ids) out[id] += soft(id, m.base * crowded + (e.st.sharp || 0));
      else if (m.k === "row" || m.k === "snare") for (const id of ids) out[id] += rows[id] === m.row ? m.n : 0;
    }
  }
  // one on strings, and one that has gone over: it is known what they hit for
  for (const [id, q] of Object.entries(f.pieces)) {
    const mates = ids.filter((x) => x !== id);
    if (q.st.strings && mates.length && !(rows[id] === "back" && mates.some((x) => rows[x] === "front") && !R.headInfo(run.pieces[id]).far)) out[mates.reduce((a, b) => (run.pieces[b].hp > run.pieces[a].hp ? b : a))] += q.st.strings;
    else if (q.hers) spread(mates, q.hers.blow);
  }
  return out;
}
/** What standing there costs a piece in what it could do: a near one behind somebody can't strike. */
function idle(run, id, rows) {
  const p = run.pieces[id], h = R.headInfo(p), front = Object.keys(rows).filter((x) => rows[x] === "front").length;
  if (rows[id] === "front") return h.far ? -0.05 : -0.1 - (id === "brute" && front === 1 ? 0.08 : 0) - (id === "soldier" ? 0.04 : 0);
  if (!front) return 0;
  const post = D.ROLES[id].post?.row === "back" ? -0.05 : 0;
  return post + (h.far ? 0 : h.atk >= 3 ? 0.22 : 0.1);
}
function arrange(run) {
  const f = run.fight, ids = Object.keys(f.pieces).filter((id) => R.canMove(run, id));
  if (!ids.length) return false;
  const now = Object.fromEntries(Object.entries(f.pieces).map(([id, q]) => [id, q.row]));
  let best = null, bestScore = Infinity;
  for (let mask = 0; mask < 1 << ids.length; mask++) {
    const rows = { ...now };
    ids.forEach((id, i) => { rows[id] = mask & (1 << i) ? "back" : "front"; });
    const inc = incoming(run, rows);
    let score = f.foes.some((e) => e.plan.some((m) => m.k === "snare" && !Object.keys(inc).some((id) => rows[id] === m.row))) ? -0.7 : 0;
    for (const id in inc) {
      const room = run.pieces[id].hp + f.pieces[id].guard;
      score += inc[id] / room + (inc[id] >= room ? 1 : 0) + (inc[id] / 100);
      if (rows[id] !== now[id]) score += 0.001;
      score += idle(run, id, rows);
    }
    if (score < bestScore) { bestScore = score; best = rows; }
  }
  const move = ids.find((id) => best[id] !== now[id]);
  return move ? R.setRow(run, move, best[move]) : false;
}

function hitValue(run, e, dmg) {
  if (e.st.backwards) return -12 - dmg;
  let n = dmg * (e.st.cracked ? D.CRACK : 1);
  n = Math.max(0, n - e.guard);
  if (n > 0 && e.st.ward > 0) return 2.5 + threat(e) * 0.1; // only takes the ward away
  if (n >= e.hp) return e.hp + threat(e) * 1.3 + 8;
  return n * (1 + threat(e) / 40 + (1 - e.hp / e.max) * 0.3) - (e.st.thorns ? e.st.thorns : 0);
}
const skillOf = (run, pid, id) => R.defOf(run.pieces[pid], id);
const alive = (view) => view.foes.filter((e) => e.hp > 0);
function score(run, view, pid, a, target, inc) {
  const f = run.fight;
  const avg = a.value;
  const foes = alive(view);
  // worth knowing about the fight: the keeper, the pair, what is looked at
  const extra = (e, n) => {
    let v = 0;
    if (trait(e) === "watched" && !e.flags.aimed) v += sum(e.plan.map((m) => m.n || 0)) * 0.9;
    if (f.captive && e.key === f.keeper) v += Math.min(n, Math.max(0, e.hp - (e.max * 2) / 3)) * 0.8;
    // one of a pair is no use alone: it is raised unless the other goes the same turn
    if (f.twins?.includes(e.key) && n >= e.hp) {
      const other = view.foes.find((o) => o.key !== e.key && f.twins.includes(o.key));
      if (other && other.hp > 18) v -= e.hp * 0.9 + threat(e);
    }
    // nobody behind a coffin can be reached
    // a heavy blow that can still be stopped
    if (e.brk && n - e.guard >= e.brk && n < e.hp) v += blow(e) * 0.9;
    if (walls(e)) v += foes.filter((o) => o.row === "back").length * 4;
    return v;
  };
  const foe = foes.find((e) => e.key === target);
  const row = () => foes.filter((e) => e.row === target);
  const mine = (to) => Object.keys(inc).filter((id) => f.pieces[id]?.row === to);
  const need = (id) => Math.max(0, inc[id] - view.guard[id]);
  // in a hold, standing is what counts
  const guardValue = (id, n) => (f.hold ? 1.5 : Math.min(1, 10 / f.turn)) * Math.min(n, need(id)) * (inc[id] >= run.pieces[id].hp + view.guard[id] ? 2.2 : 0.95);
  if (a.id === "attack") {
    if (!foe) return -1;
    // the head's own way of striking
    const b = R.basicOf(run.pieces[pid]), n = avg + R.foeBonus(run, pid, foe.key).n, ids = Object.keys(inc);
    let v = hitValue(run, foe, n) + extra(foe, n);
    if (b.splash) for (const e of foes) if (e !== foe && e.row === foe.row) v += hitValue(run, e, b.splash);
    if (b.pierce && foe.row === "front") { const e = foes.filter((x) => x.row === "back").sort((x, y) => x.hp - y.hp)[0]; if (e) v += hitValue(run, e, b.pierce); }
    if (b.sweep) for (const e of foes) if (e !== foe && e.row === foe.row) v += hitValue(run, e, avg) + extra(e, avg);
    if (b.part) v += hitValue(run, foe, avg * (b.shots * b.part - 1));
    if (b.drain) v += Math.min(run.pieces[pid].max - view.hp[pid], Math.min(n, foe.hp) * b.drain) * 0.85;
    if (b.keen) v += b.keen * Math.max(1, 5 - f.turn);
    if (b.also) v += b.also[1] * 1.5;
    if (b.st) v += b.st[1] * 1.5;
    if (b.blunt && foe.st.sharp) v += 3;
    if (b.self) v += guardValue(pid, b.self);
    if (b.weak) v += guardValue(ids.reduce((x, y) => (run.pieces[y].hp < run.pieces[x].hp ? y : x), pid), b.weak);
    if (b.row) for (const id of mine(f.pieces[pid].row)) v += guardValue(id, b.row);
    if (b.thorns) v += 1.5;
    if (b.taunt) v += 1;
    if (b.buttons) v += 0.5;
    if (b.clean) for (const id of ids) v += Math.min(b.clean, f.pieces[id].st.rot || 0) * 1.5;
    return v;
  }
  if (a.id === "guard") {
    const g = R.guardOf(run.pieces[pid]) || {};
    return guardValue(pid, avg) + (g.thorns ? 3 : 0) + (g.ward ? Math.min(7, Math.max(0, need(pid) - avg)) : 0) + (g.wind ? avg * g.wind * 0.6 : 0) + (g.stay ? 2 : 0) + (g.others ? sum(Object.keys(inc).filter((id) => id !== pid).map((id) => guardValue(id, avg * g.others))) : 0);
  }
  const def = skillOf(run, pid, a.id);
  if (def.target === "enemy" && !foe) return -1;
  const allies = (to) => (to === "all" ? Object.keys(inc) : to === "others" ? Object.keys(inc).filter((id) => id !== pid) : to === "front" ? mine("front") : to === "self" ? [pid] : [target]);
  let v = 0;
  for (const op of def.ops) {
    if (op.dmg) {
      const list = op.to === "row" ? row() : op.to === "back" ? foes.filter((e) => e.row === "back") : op.to === "all" ? foes : [foe];
      for (const e of list) {
        const n = (avg * (op.times || 1) + R.opMore(run, pid, op, e, view.guard[pid])) * (op.hits || 1) * (op.reap && e.hp * 2 < e.max ? op.reap : 1);
        if (op.rotted) v -= Math.min(Math.max(0, e.hp - n), ((e.st.rot || 0) * ((e.st.rot || 0) + 1)) / 2) * 0.7; // it would have done something by itself
        v += hitValue(run, e, n) + extra(e, n) + (op.drain ? Math.min(n * op.drain, run.pieces[pid].max - view.hp[pid]) : 0);
      }
    } else if (op.spread) { const n = Math.floor(((foe.st.rot || 0) + 4) * op.spread); for (const e of foes) if (e !== foe) v += Math.min(e.hp, n * (n > 5 ? 3 : 2)) * 0.75; }
    else if (op.topple) for (const e of foes) v += e !== foe && e.row !== foe.row ? hitValue(run, e, op.topple) : 0;
    else if (op.share) for (const id of allies(op.to)) v += guardValue(id, (view.guard[pid] + avg) * op.share);
    else if (op.guard) for (const id of allies(op.to)) v += guardValue(id, op.guard === "roll" ? avg : op.guard);
    else if (op.heal) for (const id of allies(op.to)) v += Math.min(avg + R.healBonus(run), run.pieces[id].max - view.hp[id]) * 0.85;
    else if (op.strip) v += (op.strip.includes("wall") && walls(foe) && foe.st.wall ? foes.filter((e) => e.row === "back").length * 4 : 0) + (op.strip.includes("sharp") ? (foe.st.sharp || 0) * 3 : 0);
    else if (op.st) {
      const n = op.n === "roll" ? avg : op.n;
      const list = op.to === "enemies" ? foes : op.to ? [] : [foe];
      if (op.bare) v += foe?.guard || 0;
      if (op.st === "thorns") v += n * foes.length * 0.4;
      else if (op.st === "sharp") v += n * (op.to === "all" ? Math.max(1, 5 - f.turn) : 4) * allies(op.to).length;
      else if (op.st === "steady") v += target === pid || run.fight.queue.some((o) => o.pid === target) ? 0 : n * 0.9;
      else if (op.st === "loose") v += n * (Object.keys(inc).length - 1 - run.fight.queue.length) * 0.7;
      else if (op.st === "ward") for (const id of allies(op.to)) v += Math.min(9, need(id));
      for (const e of list) {
        if (op.st === "rot") v += Math.min(e.hp, n * (n > 5 ? 3 : 2)) * 0.75;
        else if (op.st === "cracked") v += Math.min(e.hp / 3, 6);
        else if (op.st === "dull") v += threat(e) * 0.3 * Math.min(2, n);
        else if (op.st === "held") v += threat(e) * (D.ENEMIES[e.type]?.boss ? 0.5 : 0.95);
      }
    } else if (op.hide) for (const id of allies(op.to)) v += need(id);
    else if (op.again) v += view.value[target] ?? 6;
    else if (op.focus) v += 3;
    else if (op.taunt) v += 1;
    else if (op.shift) v += foe.row === "back" ? 1 : foes.some((e) => e !== foe && e.row === "front") && foe.plan.some((m) => m.k === "strike" && !m.far) ? threat(foe) * 0.8 : 1;
    else if (op.step) v += Math.min(4, inc[pid] * 0.4);
  }
  return v;
}
/** What an order already given is expected to do, so that the next one does not do it over. */
function suppose(run, view, o) {
  const a = R.actionsFor(run, o.pid).find((x) => x.id === o.id);
  if (!a) return;
  const avg = a.value;
  for (const e of view.foes) if (e.key === o.target || e.row === o.target) e.flags.aimed = true;
  const hit = (e, n) => {
    if (!e || e.hp <= 0) return;
    if (e.brk && !(e.st.ward > 0) && n - e.guard >= e.brk) { delete e.brk; e.plan = []; }
    n *= e.st.cracked ? D.CRACK : 1;
    const blocked = Math.min(e.guard, n);
    e.guard -= blocked;
    if (n > blocked && e.st.ward > 0) { e.st.ward--; return; }
    e.hp -= n - blocked;
  };
  const foe = view.foes.find((e) => e.key === o.target);
  if (o.id === "attack") return hit(foe, avg + (foe ? R.foeBonus(run, o.pid, foe.key).n : 0));
  if (o.id === "guard") { view.guard[o.pid] += avg; return; }
  const def = skillOf(run, o.pid, o.id);
  const allies = (to) => (to === "all" ? Object.keys(view.guard) : to === "others" ? Object.keys(view.guard).filter((id) => id !== o.pid) : to === "front" ? Object.keys(view.guard).filter((id) => run.fight.pieces[id].row === "front") : to === "self" ? [o.pid] : [o.target]);
  for (const op of def.ops) {
    const list = op.to === "row" ? alive(view).filter((e) => e.row === o.target) : op.to === "back" ? alive(view).filter((e) => e.row === "back") : op.to === "all" || op.to === "enemies" ? alive(view) : foe ? [foe] : [];
    if (op.dmg) for (const e of list) hit(e, (avg * (op.times || 1) + R.opMore(run, o.pid, op, e, view.guard[o.pid])) * (op.hits || 1));
    else if (op.share) for (const id of allies(op.to)) view.guard[id] += (view.guard[o.pid] || 0) * op.share;
    else if (op.guard) for (const id of allies(op.to)) view.guard[id] += op.guard === "roll" ? avg : op.guard;
    else if (op.heal) for (const id of allies(op.to)) view.hp[id] = Math.min(run.pieces[id].max, view.hp[id] + avg);
    else if (op.st && (!op.to || op.to === "enemies")) for (const e of list) e.st[op.st] = (e.st[op.st] || 0) + 1;
    else if (op.hide) for (const id of allies(op.to)) view.guard[id] += 99;
  }
}

function fightStep(run, policy) {
  const f = run.fight;
  if (f.over) { R.finishFight(run); return { type: "finish" }; }
  if (f.turn > 40) { if (globalThis.process?.env.DBG) console.log("stall", f.foes.map((e) => `${e.type} ${e.hp} ${e.st.sharp||0}`).join(), Object.keys(f.pieces).map((id) => `${id} ${run.pieces[id].hp} ${run.pieces[id].head}`).join(), run.relics.join()); run.over = { won: false, act: run.act, by: ["stall"], line: "" }; run.fight = null; return { type: "stuck" }; }
  if (f.offer) { R.answer(run, R.offers(run).includes("refuse") ? "refuse" : "peace"); return { type: "answer" }; }
  if (f.ringing) {
    if (run.roll) { const id = run.roll.id; R.applyAction(run); return { type: "act", id }; }
    if (R.nextOrder(run)) return { type: "roll" };
    return { type: "bell", events: R.endTurn(run) };
  }
  const o = decide(run, policy);
  if (o.type === "moved") return { type: "row" };
  if (o.type === "item") { R.useItem(run, o.i, o.target); return { type: "item" }; }
  if (o.type === "order" && R.setOrder(run, o.pid, o.id, o.target)) return { type: "order" };
  R.ringBell(run);
  return { type: o.type === "bell" ? "ring" : "stuck" };
}

/** Something small, when it is worth it now: {type: "item", i, target} or null. */
function useful(run) {
  const f = run.fight, hard = f.kind !== "fight", big = [...f.foes].sort((a, b) => b.hp - a.hp)[0];
  for (let i = 0; i < R.items(run).length; i++) {
    const id = run.items[i], can = R.itemTargets(run, i), go = (target) => (can.includes(target) ? { type: "item", i, target } : null);
    if (!can.length) continue;
    if (id === "gauze") { const p = can.map((x) => run.pieces[x]).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (p.max - p.hp >= 20 && p.hp < p.max * 0.5) return go(p.id); }
    else if (id === "blanket") { const inc = incoming(run, Object.fromEntries(Object.entries(f.pieces).map(([x, q]) => [x, q.row])), f.foes); if (Object.values(inc).reduce((a, n) => a + n, 0) > (hard ? 20 : 26)) return go(null); }
    else if (id === "salts") { const x = can.find((q) => Object.values(f.pieces[q].cds).some((n) => n > 1)); if (x && (hard || f.turn > 2)) return go(x); }
    else if (id === "sweet") { if (hard || f.foes.length > 2) return go(fighter(run).id); }
    else if (big && big.hp >= (hard ? 60 : 48)) return go(big.key);
  }
  return null;
}
/** Plans a turn as orders, best first: {type:"item",i,target}, {type:"order",pid,id,target}, {type:"moved"} or {type:"bell"}. It may move a piece itself. */
export function decide(run, policy = "careful") {
  const f = run.fight;
  if (!f.queue.length && arrange(run)) return { type: "moved" };
  const small = !f.queue.length && useful(run);
  if (small) return small;
  const rows = Object.fromEntries(Object.entries(f.pieces).map(([id, q]) => [id, q.row]));
  const view = { foes: f.foes.map((e) => ({ ...e, st: { ...e.st }, flags: { ...e.flags } })), guard: {}, hp: {}, value: {} };
  for (const [id, q] of Object.entries(f.pieces)) { view.guard[id] = q.guard; view.hp[id] = run.pieces[id].hp; }
  for (const o of f.queue) suppose(run, view, o);
  for (const o of f.queue) view.value[o.pid] = o.id === "attack" || o.id === "guard" ? 7 : 10;
  let inc = incoming(run, rows, view.foes);
  if (!alive(view).length) inc = Object.fromEntries(Object.keys(inc).map((id) => [id, 0]));
  // a vow is kept by all of them or it isn't kept
  const vowed = (id) => (f.vow?.of !== (id === "attack" ? "attack" : id === "guard" ? "" : "skill") ? 0 : D.TRAITS.vowHurt * 1.2 + (f.vow.broken || f.queue.some((o) => (o.id === "attack" ? "attack" : o.id === "guard" ? "" : "skill") === f.vow.of) ? 0 : D.TRAITS.vowKept));
  let best = null;
  for (const pid of Object.keys(f.pieces)) {
    if (R.orderOf(run, pid)) continue;
    for (const a of R.actionsFor(run, pid)) {
      if (!a.ready || (policy === "noskills" && a.id !== "attack" && a.id !== "guard")) continue;
      for (const target of a.target === "none" ? [null] : R.targetsFor(run, pid, a.id)) {
        // a skill that would do about nothing is kept for later; the dead are aimed at only if there is nothing else
        const s = score(run, view, pid, a, target, inc) * (a.id === "attack" || a.id === "guard" ? 1 : 1.1) - vowed(a.id);
        if (!best || s > best.s) best = { s, pid, id: a.id, target };
      }
    }
  }
  return best ? { type: "order", pid: best.pid, id: best.id, target: best.target } : { type: "bell" };
}

// ---------------------------------------------------------------- the board
function preview(run, value) {
  let n = run.nodes[run.pos];
  for (let i = 0; i < value && n.next.length; i++) {
    n = run.nodes[n.next[0]];
    if (n.next.length > 1 || n.kind === "boss" || n.kind === "elite" || (n.stop && !run.visited.includes(n.id))) break;
  }
  return n.kind;
}
const forgetOf = (p) => (R.learnFull(p) ? leastOf({ ...p, learnt: p.learnt.filter((s) => !s.extra) }) : undefined);
/** The skill it would miss least: one that is as it came, and not its own if there is another. */
const leastOf = (p) => R.skillsOf(p).slice().sort((a, b) => a.own - b.own || !!a.up + !!a.mod - !!b.up - !!b.mod)[0]?.id;
/** What to do with the set on the table: acts in the order they are wanted; "leave" if none can be done. */
function eventStep(run, policy) {
  const p = run.pending[0], info = R.eventInfo(run), cruel = policy === "cruel", hp = hpShare(run);
  const strong = R.party(run).slice().sort((a, b) => b.hp - a.hp)[0];
  const big = R.party(run).slice().sort((a, b) => b.max - a.max)[0];
  const spare = run.shelf[0];
  const want = {
    circle: [hp > 0.45 && run.party.length < D.PARTY_MAX && ["call"], cruel && spare && ["give", { a: spare, b: fighter(run).id }], strong.hp > 24 && strong.max > 34 && ["blood", { pid: strong.id }]],
    tray: [cruel && ["take"], policy !== "noskills" && R.party(run).filter((q) => q.learnt.length && R.canOpen(run, q.id)).slice(0, 1).map((q) => ["open", { pid: q.id, out: leastOf(q) }])[0], big.max > 42 && ["cut", { pid: big.id }]],
    grave: [everyone(run).length < D.PARTY_MAX + 1 && ["raise"], cruel && spare && ["bury", { pid: spare }], (p.digs === 0 || (p.digs === 1 && hp > 0.55) || (p.digs === 2 && hp > 0.8)) && ["dig"]],
    tree: [["cut"]],
    dinner: [run.party.length < D.PARTY_MAX && run.shelf.length && ["swap"], hp < 0.7 && ["all"], R.itemRoom(run) > 1 && ["pocket"], ["lid"]],
    boxes: [hp > 0.85 && run.party.length === D.PARTY_MAX && ["large"], hp > 0.6 && ["middle"], hp > 0.35 && ["small"]],
    witch: [["skin", (q) => q.row === "back"], ["hands", (q) => R.slotted(q).length > 1], ["blood", () => true]].map(([id, ok]) => { const q = R.party(run).find((x) => R.canDrink(x, id) && ok(x)); return q && [id, { pid: q.id }]; }),
    camera: [policy !== "noskills" && R.party(run).filter((q) => R.learnFull(q) && R.canRoom(q)).slice(0, 1).map((q) => ["double", { pid: q.id }])[0], ["all"], ["develop"]], friends: [["ines"]],
    tv: [(p.step === 0 || (p.step === 1 && hp > 0.6)) && ["watch"]],
  }[p.id];
  for (const w of want) {
    if (!w) continue;
    const a = info.acts.find((x) => x.do === w[0] && !x.off);
    if (a && R.eventAct(run, { do: a.do, i: a.i, ...w[1] }).length) return;
  }
  if (R.eventAct(run, { do: "leave" }).length || run.pending[0] !== p) return;
  // it won't let go: whatever costs least
  const weak = [...everyone(run)].sort((a, b) => run.pieces[a].hp - run.pieces[b].hp)[0], order = ["drink", "ines", "pocket", "all", "blood", "cut", "dig", "watch", "lid", "sit", "buttons", "take", "give"];
  for (const a of info.acts.filter((x) => !x.off).sort((x, y) => order.indexOf(x.do) - order.indexOf(y.do))) if (R.eventAct(run, { do: a.do, i: a.i, pid: big.id, out: leastOf(big), a: weak, b: big.id === weak ? strong.id : big.id }).length || run.pending[0] !== p) return;
}
const learner = (run, id) => everyone(run).map((x) => run.pieces[x]).filter((p) => R.canLearn(p, id))
  .sort((a, b) => (run.party.includes(b.id) - run.party.includes(a.id)) || a.learnt.length - b.learnt.length)[0];
const fighter = (run) => R.party(run).slice().sort((a, b) => a.atk - b.atk)[0];
const frail = (run) => R.party(run).slice().sort((a, b) => a.max - b.max)[0];

function takeReward(run, p) {
  const skill = p.options.map((o, i) => ({ o, i })).filter((x) => x.o.kind === "skill");
  if (p.must) return R.chooseReward(run, Math.floor(chance(run, 7) * p.options.length));
  const swap = p.options.findIndex((o) => o.kind === "swap"), old = swap >= 0 && R.party(run).find((q) => q.learnt.length && R.canTrade(q, p.options[swap].id));
  if (old && chance(run, 10) < 0.5) return R.chooseReward(run, swap, old.id, leastOf(old));
  const small = p.options.findIndex((o) => o.kind === "item");
  if (small >= 0 && R.itemRoom(run) && chance(run, 12) < 0.35) return R.chooseReward(run, small);
  const keep = p.options.findIndex((o) => o.kind === "keepsake");
  if (keep >= 0) return R.chooseReward(run, keep);
  const put = p.options.map((o, i) => ({ o, i })).filter((x) => x.o.pid && run.party.includes(x.o.pid));
  if (put.length && (chance(run, 8) < 0.6 || !skill.length)) return R.chooseReward(run, put[Math.floor(chance(run, 9) * put.length)].i);
  const open = R.party(run).some((q) => !R.learnFull(q));
  const habit = p.options.findIndex((o) => o.kind === "passive"), blank = R.party(run).find((q) => !q.passive);
  if (habit >= 0 && blank && (chance(run, 11) < 0.5 || !skill.length)) return R.chooseReward(run, habit, blank.id);
  const carve = p.options.findIndex((o) => o.kind === "carve");
  if (skill.length && (open || carve < 0 || chance(run, 5) < 0.25)) {
    const s = skill[Math.floor(chance(run, 6) * skill.length)];
    const who = learner(run, s.o.id);
    if (who) return R.chooseReward(run, s.i, who.id, forgetOf(who));
  }
  if (carve >= 0) {
    const stat = p.options[carve].stat;
    return R.chooseReward(run, carve, (stat === "atk" ? fighter(run) : frail(run)).id);
  }
  return R.chooseReward(run, -1);
}

function sawChoice(run, policy) {
  const cruel = policy === "cruel", at = run.pending[0];
  if (!at.pid) {
    // only a piece that has little to lose
    const p = run.party.map((id) => run.pieces[id]).find((q) => q.head === "bare" || (!q.stroke && !q.ownUp && !q.mods?.[R.ownSkill(q)?.id] && R.slotted(q).length <= (cruel ? 2 : 1)));
    return p ? R.sawCut(run, p.id) : R.sawLeave(run);
  }
  // one that likes to stand in front gets something to stand with
  const front = run.pieces[at.pid].row === "front", worth = (o) => (o.stroke ? 2 + (!!D.STROKES[o.stroke].guard === front) : 0);
  const list = R.sawOffers(run).map((o, i) => [worth(o), i]).sort((a, b) => b[0] - a[0]);
  return R.sawTake(run, list[0][1]);
}

function pendingStep(run, policy) {
  const p = run.pending[0], cruel = policy === "cruel";
  switch (p.type) {
    case "fork": {
      const kinds = p.options.map((id) => {
        let n = run.nodes[id], v = 0;
        for (let i = 0; i < 6; i++, n = run.nodes[n.next[0]]) v += n.kind === "elite" ? 3 : n.kind === "fight" ? 1 : 0;
        return v;
      });
      const hard = kinds[0] > kinds[1] ? 0 : 1;
      R.chooseFork(run, p.options[hpShare(run) > 0.7 ? hard : 1 - hard]);
      break;
    }
    case "event": eventStep(run, policy); break;
    case "camp": {
      const info = R.campInfo(run);
      const s = info.sharpen && R.sharpenable(run).find((x) => run.party.includes(x.pid));
      // closer to the fire only while it is safe
      const sit = info.warm.find((w) => w.chance === 0 && run.party.includes(w.pid));
      if (info.warmed) { if (sit) R.campWarm(run, sit.pid); else R.campLeave(run); }
      else if (info.swap && run.party.length < D.PARTY_MAX && run.shelf.length && hpShare(run) > 0.4) R.campSwap(run);
      else if (hpShare(run) > 0.75 && s && policy !== "noskills") R.campSharpen(run, s.pid, s.id);
      else if (hpShare(run) > 0.85 && sit) R.campWarm(run, sit.pid);
      else R.campRest(run);
      break;
    }
    case "saw": sawChoice(run, policy); break;
    case "mouth": {
      const spare = run.shelf[0];
      if (cruel && spare) R.mouthGive(run, "piece", spare);
      else if (R.mouthHolds(run)) { const list = [...everyone(run)].sort((a, b) => run.pieces[a].max - run.pieces[b].max), id = list.find((x) => R.canFeed(run, "piece", x)); id ? R.mouthGive(run, "piece", id) : R.mouthGive(run, "head", list.find((x) => R.canFeed(run, "head", x))); }
      else R.mouthGive(run, "nothing");
      break;
    }
    case "pedlar": {
      if (cruel && run.shelf.length) R.pedlarSell(run, run.shelf[run.shelf.length - 1]);
      if (R.carried(run) < R.relicRoom(run)) R.pedlarBuy(run, "keepsake", 0);
      const i = p.skills.findIndex(Boolean);
      if (i >= 0 && policy !== "noskills") { const who = learner(run, p.skills[i]); if (who && !R.learnFull(who)) R.pedlarBuy(run, "skill", i, who.id); }
      if (hpShare(run) < 0.7) R.pedlarBuy(run, "oil");
      if (R.itemRoom(run)) R.pedlarBuy(run, "item", 0);
      R.pedlarBuy(run, "knock");
      R.pedlarLeave(run);
      break;
    }
    case "reward": takeReward(run, p); break;
    case "chest": R.openChest(run); break;
    case "book": {
      const open = p.options.map((id, i) => ({ id, i, who: policy !== "noskills" && learner(run, id) })).filter((x) => x.who && !R.learnFull(x.who));
      const s = open.length && open[Math.floor(chance(run, 13) * open.length)];
      if (s) R.bookLearn(run, s.i, s.who.id); else R.bookTear(run);
      break;
    }
    case "full": { const list = R.leavable(run); R.leaveRelic(run, list[Math.floor(chance(run, 17) * list.length)]); break; }
    case "trophy": R.chooseTrophy(run, Math.floor(chance(run, 10) * p.options.length)); break;
    case "keepsake": R.chooseKeepsake(run, Math.floor(chance(run, 9) * p.options.length)); break;
    case "carve": R.chooseCarve(run, fighter(run).id, "atk"); break;
    case "sharpen": { const list = R.sharpenable(run); const s = list.find((x) => run.party.includes(x.pid)) || list[0]; R.chooseSharpen(run, s.pid, s.id); break; }
    case "piece": R.takePiece(run, Math.floor(chance(run, 11) * p.options.length), run.shelf[0]); break;
    case "arrange": {
      // the three that are worth most now
      const worth = (id) => { const q = run.pieces[id]; return q.hp + 3 * (R.headInfo(q).atk + q.atk) + 2 * q.guard + 4 * q.roll + 7 * q.learnt.length + (D.ROLES[id].great ? 14 : 0); };
      for (let i = 0; i < 3 && run.shelf.length; i++) {
        const low = run.party.slice().sort((a, b) => worth(a) - worth(b))[0], high = run.shelf.slice().sort((a, b) => worth(b) - worth(a))[0];
        if (run.party.length < D.PARTY_MAX) R.swapPieces(run, null, high); else if (worth(high) > worth(low)) R.arrangePiece(run, high, null, low); else break;
      }
      R.arrangeDone(run);
      break;
    }
    case "chair": R.chairPlay(run, cruel && run.shelf.length && R.canStake(run, 2) ? 2 : R.canStake(run, 0) && chance(run, 3) < 0.5 ? 0 : R.chairHolds(run) ? (R.canStake(run, 0) ? 0 : 1) : 3); break;
    case "house": R.enterHouse(run); break;
    case "turn": R.turnBoard(run); break;
    case "final": { const o = R.finalOptions(run); R.finalChoice(run, o[0].id); break; }
    default: return { type: "stuck" };
  }
  return { type: p.type };
}

export function step(run, meta, policy = "careful") {
  if (run.fight) return fightStep(run, policy);
  if (run.over) return null;
  if (run.pending.length) {
    const before = JSON.stringify(run);
    const s = pendingStep(run, policy);
    return JSON.stringify(run) === before ? { type: "stuck", at: s.type } : s;
  }
  if (run.house) {
    const h = run.house;
    const want = R.smallFinds(run).filter((id) => !h.taken.includes(id));
    const order = [...(hpShare(run) < 0.5 ? ["balm"] : []), "stone", "stud", "cork", "wax", "balm", "bait", "top", "cushion", "bone", "purse", "horn", "marble"];
    if (want.length) R.takeFind(run, want.sort((a, b) => order.indexOf(a) - order.indexOf(b))[0]);
    else if (!h.solved && chance(run, 21) < 0.6) R.solvePuzzle(run);
    else R.leaveHouse(run);
    return { type: "house" };
  }
  R.stalk(run);
  const r = R.rollBoard(run);
  const kind = preview(run, r.value);
  if (run.knocks > 1 && !r.fixed && (kind === "fight" || kind === "elite") && hpShare(run) < 0.3) R.knock(run);
  R.move(run);
  return { type: "roll" };
}

/** A walk through the house between games: most of what lies about is found. miss: how much is overlooked each time. */
export function search(meta, miss = 0.15) {
  let n = meta.runs * 7919;
  for (const place of Object.keys(D.PLACES)) if (R.placeOpen(meta, place)) for (const id of R.lootIn(meta, place)) if (D.LOOT[id].kind === "key" || ((n = (n * 48271 + 11) % 2147483647) / 2147483647) > miss) R.find(meta, id);
  for (const id of R.hangable(meta)) R.hang(meta, id);
  for (const id of R.hangable(meta)) R.hang(meta, id);
}
