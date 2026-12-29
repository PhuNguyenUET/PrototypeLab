// Fights. Pure: everything is in run.fight, every change is told as an event, in order.
import * as D from "./data.js";
import * as C from "./core.js";
const { rand, randInt, pick, has, relic, up } = C;

const other = (row) => (row === "front" ? "back" : "front");
export const foeDef = (e) => (e.type === "piece" ? { name: D.ROLES[e.pid].name, row: "front" } : D.ENEMIES[e.type]);
const foeName = (e) => foeDef(e).name;
const traitOf = (e) => foeDef(e).trait;
const foe = (run, key) => run.fight.foes.find((e) => e.key === key);
const inRow = (run, row) => run.fight.foes.filter((e) => e.row === row);
const pids = (run) => Object.keys(run.fight.pieces);
const free = (run) => pids(run).filter((id) => !run.fight.pieces[id].swallowed);
const piecesIn = (run, row) => free(run).filter((id) => run.fight.pieces[id].row === row);
const covered = (run, pid) => run.fight.pieces[pid].row === "back" && piecesIn(run, "front").length > 0;
const foeCovered = (run, e) => e.row === "back" && inRow(run, "front").length > 0;

// ---------- setting up ----------
function addFoe(run, type, extra = {}, events) {
  const f = run.fight;
  const def = type === "piece" ? { row: "front", hp: 1 } : D.ENEMIES[type];
  let row = def.row;
  if (inRow(run, row).length >= D.ROW_SIZE) row = other(row);
  if (f.foes.length >= 5 || inRow(run, row).length >= D.ROW_SIZE) return null;
  const hp = type === "piece" ? def.hp : Math.round(def.hp * D.ACTS[run.act].hp);
  const e = { key: "f" + f.nextKey++, type, hp, max: hp, row, guard: 0, st: {}, step: 0, last: -1, plan: [], hidden: false, flags: {}, ...extra };
  if (def.ai === "cycle" && !def.elite && !def.boss) e.step = randInt(run, def.moves.length);
  f.foes.push(e);
  events?.push({ t: "call", who: e.key, type, row, hp: e.hp });
  return e;
}

/** kind: fight | elite | boss. types: enemy ids. */
export function startFight(run, kind, types) {
  if (!types) types = fightFor(run, kind);
  const events = [];
  run.roll = null;
  const f = run.fight = { kind, types: [...types], turn: 0, foes: [], pieces: {}, nextKey: 1, over: null, milk: false, tooth: false, bell: false,
    queue: [], ringing: false, spare: 0, doom: null, doomWait: 0, rewardRerolls: up(run, "choose") };
  if (kind === "fight") run.lastFight = [...types];
  for (const id of run.party) {
    const p = run.pieces[id];
    if (piecesRow(f, p.row) >= D.ROW_SIZE) p.row = other(p.row);
    f.pieces[id] = { row: p.row, guard: (relic(run, "headphones") ? D.RELIC_N.headphones : 0) + (has(run, "photo") ? 4 : 0), st: {}, cds: {}, acted: false, attacked: false };
  }
  const extra = run.foesNext;
  for (const t of types) addFoe(run, t);
  for (const e of f.foes) {
    if (extra.sharp) e.st.sharp = extra.sharp;
    const rot = (has(run, "matchbox") ? 3 : 0) + (relic(run, "watch") ? 6 : 0);
    if (rot) e.st.rot = rot;
    if (traitOf(e) === "asleep") { e.flags.sleep = D.TRAITS.sleepTurns; e.guard = D.TRAITS.sleepGuard; }
    if (relic(run, "shadow")) e.hp = Math.max(1, e.hp - D.RELIC_N.shadow);
  }
  run.foesNext = {};
  startTurn(run, events);
  return events;
}
const piecesRow = (f, row) => Object.values(f.pieces).filter((q) => q.row === row).length;

function fightFor(run, kind) {
  const act = D.ACTS[run.act];
  if (kind === "boss") return [act.boss];
  if (kind === "elite") {
    const fresh = act.elites.filter((x) => !run.fought.includes(x));
    const id = pick(run, fresh.length ? fresh : act.elites);
    run.fought.push(id);
    return [id];
  }
  const early = run.nodes[run.pos].id < run.nodes.length / 3;
  const list = early ? act.fights.slice(0, D.EARLY) : act.fights;
  const fresh = list.filter((x) => String(x) !== String(run.lastFight));
  return [...pick(run, fresh)];
}

// ---------- plans ----------
function movesFor(run, e) {
  if (e.type === "piece") return [{ k: "strike", n: D.ROLES[e.pid].atk + 4 }];
  const def = D.ENEMIES[e.type];
  let i;
  if (def.ai === "mix") {
    i = randInt(run, def.moves.length);
    if (i === e.last && def.moves.length > 1) i = (i + 1 + randInt(run, def.moves.length - 1)) % def.moves.length;
  } else i = e.step % def.moves.length;
  e.last = i;
  e.step++;
  return [].concat(def.moves[i]);
}
function planFoe(run, e) {
  const f = run.fight;
  if (e.flags.sleep > 0) e.plan = [{ k: "sleep" }];
  else if (e.flags.woke) { e.plan = [{ k: "wait" }]; delete e.flags.woke; }
  // hits are scaled by the board they are on
  else e.plan = movesFor(run, e).map((m) => ({ ...m, ...(m.n !== undefined && { base: isHit(m.k) && e.type !== "piece" ? Math.max(1, Math.round(m.n * D.ACTS[run.act].dmg)) : m.n }) }));
  if (has(run, "glasses") && f.turn === 1) for (const m of e.plan) if (m.k === "strike") m.aim = Array.from({ length: m.x || 1 }, () => aimAt(run, e)).filter(Boolean);
}
const isHit = (k) => k === "strike" || k === "all" || k === "row";
/** The number on the plan: already changed by Sharp, Dull, pack and Held. */
function refresh(run) {
  const f = run.fight;
  for (const e of f.foes) for (const m of e.plan) {
    if (!isHit(m.k)) continue;
    let n = m.base + (e.st.sharp || 0);
    if (traitOf(e) === "pack") n += D.TRAITS.pack * f.foes.filter((o) => o !== e && traitOf(o) === "pack").length;
    if (e.st.dull) n *= D.DULL;
    if (e.st.held) n *= 0.5;
    if (f.turn === 1 && relic(run, "voice")) n *= D.RELIC_N.voice;
    m.n = Math.ceil(n - 1e-9);
    if (traitOf(e) === "again" && m.k === "strike") m.x = Math.max(1, f.turn);
  }
}

const ICON = { rot: "rot", cracked: "cracked", dull: "dull" };
/** {icons:[{icon,n,x,tag}], text} */
export function intentOf(run, e) {
  if (e.hidden) return { icons: [{ icon: "unknown" }], text: "You can't see what it means to do." };
  const icons = [], words = [];
  const add = (icon, n, x, tag, text) => { icons.push({ icon, ...(n !== undefined && { n }), ...(x > 1 && { x }), ...(tag && { tag }) }); words.push(text); };
  if (e.st.held && !D.ENEMIES[e.type]?.boss) return { icons: [{ icon: "wait", tag: "held" }], text: "Held. It loses this move." };
  for (const m of e.plan) {
    if (m.k === "strike") add("sword", m.n, m.x, "", `Hits one piece for ${m.n}${m.x > 1 ? `, ${m.x} times` : ""}.`);
    else if (m.k === "all") add("sword-all", m.n, 1, "", `Hits every piece for ${m.n}.`);
    else if (m.k === "row") add("sword-" + m.row, m.n, 1, m.row, `Hits your ${m.row} row for ${m.n}, cover or not.`);
    else if (m.k === "guard") add(m.all ? "shields" : "shield", m.n, 1, "", m.all ? `All of them Guard ${m.n}.` : `Guards ${m.n}.`);
    else if (m.k === "sharp") add("sharp", m.n, 1, m.all ? "all" : "", `${m.all ? "All of them" : "It"}: Sharp ${m.n}.`);
    else if (m.k === "mend") add("heal", m.n, 1, m.all ? "all" : "", `${m.all ? "All of them heal" : "Heals"} ${m.n}.`);
    else if (m.k === "curse") add(ICON[m.st], m.n, 1, m.all ? "all" : "", `${m.all ? "Every piece" : "One piece"}: ${D.STATUS[m.st].name} ${m.n}.`);
    else if (m.k === "hold") add("hold", undefined, 1, "", "Holds one of your pieces.");
    else if (m.k === "call") add("call", undefined, 1, "", "Calls another.");
    else if (m.k === "set") add("call", undefined, 1, "set", "Sets one of yours on his side.");
    else if (m.k === "turn") add("turn", undefined, 1, "", "Your rows change places.");
    else if (m.k === "whittle") add("skull", m.n, 1, "whittle", `Takes ${m.n} from a piece's most HP.`);
    else if (m.k === "swallow") add("swallow", undefined, 1, "", "Takes a piece off the board.");
    else if (m.k === "sleep") add("sleep", e.flags.sleep, 1, "", "Asleep.");
    else add("wait", undefined, 1, "", "Waits.");
  }
  return { icons, text: words.join(" ") };
}

function startTurn(run, events) {
  const f = run.fight;
  f.turn++;
  f.spare = relic(run, "spareKey") ? 1 : 0;
  f.queue = [];
  f.ringing = false;
  events.push({ t: "turn", n: f.turn });
  for (const id of pids(run)) {
    const q = f.pieces[id];
    q.acted = false;
    delete q.done; delete q.twice; delete q.repeated;
    for (const k in q.cds) if (q.cds[k] > 0) q.cds[k]--;
    delete q.st.hidden; delete q.st.thorns; delete q.st.taunt;
  }
  for (const e of [...f.foes]) {
    e.flags.shy = false;
    if (traitOf(e) === "halo" && (e.flags.halo || f.turn % 2 === 0)) status(run, e.key, "thorns", D.TRAITS.halo, events, true);
  }
  for (const e of [...f.foes]) {
    if (traitOf(e) === "webs" && f.turn % 2 === 0 && free(run).length) status(run, pick(run, free(run)), "held", 1, events);
    if (traitOf(e) === "counts" && !f.doom && free(run).length) {
      if (f.doomWait > 0) f.doomWait--;
      else {
        f.doom = { pid: pick(run, free(run)), left: D.TRAITS.doomTurns, dmg: 0 };
        status(run, f.doom.pid, "marked", f.doom.left, events, true);
      }
    }
  }
  for (const e of f.foes) planFoe(run, e);
  refresh(run);
  const hide = relic(run, "eye") ? Math.floor(f.foes.length / 2 + rand(run)) : 0;
  const unseen = C.shuffle(run, f.foes.map((_, i) => i)).slice(0, hide);
  f.foes.forEach((e, i) => { e.hidden = unseen.includes(i); events.push({ t: "plan", who: e.key, ...intentOf(run, e) }); });
}

// ---------- statuses and damage ----------
function status(run, who, st, n, events, set = false) {
  const f = run.fight;
  const q = f.pieces[who] || foe(run, who);
  if (!q) return;
  q.st[st] = set ? n : (q.st[st] || 0) + n;
  events.push({ t: "status", who, st, n: q.st[st] });
}
function guardUp(run, who, n, events) {
  const q = run.fight.pieces[who] || foe(run, who);
  if (!q) return;
  q.guard += Math.max(0, n);
  // stone keeps its Guard, but only so much of it
  if (q.type && traitOf(q) === "stone") q.guard = Math.min(q.guard, D.TRAITS.stoneMax);
  events.push({ t: "guard", who, n, guard: q.guard });
}

/** A blow (or rot) lands on an enemy, after all the multipliers. Returns HP lost. */
function hurtFoe(run, e, n, by, events, through = false) {
  const f = run.fight;
  if (!e || e.hp <= 0 || !f.foes.includes(e)) return 0;
  let blocked = 0;
  if (!through) { blocked = Math.min(e.guard, n); e.guard -= blocked; n -= blocked; }
  if (blocked) events.push({ t: "block", who: e.key, by, n: blocked, guard: e.guard, hp: e.hp });
  const lost = Math.min(e.hp, n);
  e.hp -= lost;
  events.push({ t: "hit", who: e.key, by, n: lost, hp: e.hp, guard: e.guard });
  const trait = traitOf(e);
  if (lost > 0) {
    if (e.flags.sleep > 0) {
      e.flags.sleep = 0; e.flags.woke = true; e.guard = 0;
      e.plan = [{ k: "wait" }];
      events.push({ t: "wake", who: e.key }, { t: "plan", who: e.key, ...intentOf(run, e) });
    }
    if (trait === "counts" && f.doom) {
      f.doom.dmg += lost;
      if (f.doom.dmg >= D.TRAITS.doomBreak) endDoom(run, events);
    }
    for (const id of pids(run)) {
      const q = f.pieces[id];
      if (q.swallowed && trait === "swallows") {
        q.swallowed.dmg += lost;
        if (q.swallowed.dmg >= D.TRAITS.swallowBreak) release(run, id, events);
      }
    }
  }
  if (e.hp <= 0) { killFoe(run, e, events); return lost; }
  const half = e.hp * 2 <= e.max;
  if (half && trait === "furious" && !e.flags.half) { e.flags.half = true; status(run, e.key, "sharp", D.TRAITS.furious, events); }
  if (half && trait === "gamekeeper" && !e.flags.half) { e.flags.half = true; for (const t of ["hare", "boar"]) planNew(run, addFoe(run, t, {}, events), events); }
  if (half && trait === "halo" && !e.flags.halo) { e.flags.halo = true; status(run, e.key, "sharp", 4, events); status(run, e.key, "thorns", D.TRAITS.halo, events, true); }
  if (half && trait === "carver" && !e.flags.half) {
    e.flags.half = true;
    status(run, e.key, "sharp", 5, events);
    for (const id of free(run)) status(run, id, "cracked", 2, events);
  }
  return lost;
}
function planNew(run, e, events) {
  if (!e) return;
  planFoe(run, e);
  refresh(run);
  events.push({ t: "plan", who: e.key, ...intentOf(run, e) });
}
function killFoe(run, e, events) {
  const f = run.fight;
  f.foes = f.foes.filter((x) => x !== e);
  events.push({ t: "die", who: e.key });
  for (const o of f.foes) if (traitOf(o) === "alone") status(run, o.key, "sharp", D.TRAITS.alone, events);
  if (traitOf(e) === "mourned") for (const o of f.foes) status(run, o.key, "sharp", D.TRAITS.mourned, events);
  if (traitOf(e) === "spills" && !has(run, "soap")) for (const id of free(run)) status(run, id, "rot", D.TRAITS.spills, events);
  if (traitOf(e) === "counts") endDoom(run, events);
  if (traitOf(e) === "swallows") for (const id of pids(run)) if (f.pieces[id].swallowed) release(run, id, events);
  if (!f.foes.length) {
    f.over = "won";
    events.push({ t: "won" });
  }
}
function endDoom(run, events) {
  const f = run.fight;
  if (!f.doom) return;
  const q = f.pieces[f.doom.pid];
  if (q) { delete q.st.marked; events.push({ t: "status", who: f.doom.pid, st: "marked", n: 0 }); }
  f.doom = null;
  f.doomWait = 1;
}
function release(run, pid, events) {
  delete run.fight.pieces[pid].swallowed;
  events.push({ t: "release", who: pid });
}

/** HP comes off a piece. */
/** What keeps a piece that would fall at 1 HP: your tooth once a fight, the Ring once a run. */
function saved(run, pid) {
  const f = run.fight, p = run.pieces[pid];
  if (relic(run, "tooth") && !f.tooth) f.tooth = true;
  else if (C.heir(run, "ring") && !run.ringUsed) run.ringUsed = true;
  else return false;
  p.hp = 1;
  return true;
}
function hurtPiece(run, pid, n, by, events) {
  const f = run.fight, p = run.pieces[pid], q = f.pieces[pid];
  if (!q) return 0;
  let lost = Math.min(p.hp, n);
  p.hp -= lost;
  if (p.hp <= 0 && saved(run, pid)) lost--;
  events.push({ t: "hit", who: pid, by, n: lost, hp: p.hp, guard: q.guard });
  if (p.hp <= 0) fall(run, pid, events);
  return lost;
}
function fall(run, pid, events) {
  const f = run.fight;
  if (f.doom?.pid === pid) { f.doom = null; f.doomWait = 1; }
  delete f.pieces[pid];
  C.losePiece(run, pid, "died", events);
  if (has(run, "moth")) for (const id of pids(run)) status(run, id, "sharp", 3, events);
  if (!free(run).length) {
    if (pids(run).length) for (const id of pids(run)) release(run, id, events);
    else {
      f.over = "lost";
      C.lose(run, events, f.types);
    }
  }
}

/** An enemy hit on one piece: Sharp/Dull are in n already. */
function hitPiece(run, e, pid, n, events, { fullRow = false } = {}) {
  const f = run.fight;
  if (f.over) return;
  const tank = free(run).find((id) => f.pieces[id].st.taunt);
  if (tank && f.pieces[pid]?.row === "back") pid = tank;
  const q = f.pieces[pid], p = run.pieces[pid];
  if (!q || q.swallowed) return;
  const by = e.key;
  if (q.st.hidden) { events.push({ t: "miss", who: pid, by }); return; }
  if (has(run, "milk") && !f.milk) { f.milk = true; events.push({ t: "miss", who: pid, by }); return; }
  const cover = !fullRow && covered(run, pid) && traitOf(e) !== "seesBack";
  if (q.st.cracked) n *= D.CRACK;
  if (cover) n *= relic(run, "nightlight") ? D.COVER / 2 : D.COVER;
  n = Math.ceil(n - 1e-9);
  if (relic(run, "tags")) n -= 2;
  if (cover && has(run, "thread")) n -= 2;
  if (has(run, "thimble") && p.hp <= 5) n = Math.ceil(n / 2);
  if (C.heir(run, "thimble") && !q.thimbled) { q.thimbled = true; n -= D.HEIR_N.thimble; }
  n = Math.max(1, n);
  const blocked = Math.min(q.guard, n);
  q.guard -= blocked;
  n -= blocked;
  if (blocked) events.push({ t: "block", who: pid, by, n: blocked, guard: q.guard, hp: p.hp });
  const thorns = (q.st.thorns || 0) + (has(run, "splinter") ? 2 : 0);
  if (n > 0) hurtPiece(run, pid, n, by, events);
  if (thorns && e.hp > 0) hurtFoe(run, e, thorns, pid, events);
}

function aimAt(run, e) {
  let list = free(run).filter((id) => !run.fight.pieces[id].st.hidden);
  if (!list.length) list = free(run);
  if (!list.length) return null;
  if (traitOf(e) === "weakest") return list.reduce((a, b) => (run.pieces[b].hp < run.pieces[a].hp ? b : a));
  if (traitOf(e) === "seesBack") {
    const back = list.filter((id) => run.fight.pieces[id].row === "back");
    if (back.length) return pick(run, back);
  }
  return pick(run, list.flatMap((id) => (run.fight.pieces[id].row === "front" ? [id, id] : [id])));
}

function foeMove(run, e, m, events, ctx) {
  const f = run.fight;
  const all = m.all ? [...f.foes] : [e];
  switch (m.k) {
    case "strike": {
      for (let i = 0; i < (m.x || 1); i++) {
        if (e.hp <= 0 || f.over) return;
        let t = ctx.aim || (m.aim && m.aim[i]);
        if (!t || !f.pieces[t] || f.pieces[t].swallowed) t = aimAt(run, e);
        if (t) hitPiece(run, e, t, m.n, events);
      }
      break;
    }
    case "all": for (const id of free(run)) if (e.hp > 0) hitPiece(run, e, id, m.n, events); break;
    case "row": for (const id of piecesIn(run, m.row)) if (e.hp > 0) hitPiece(run, e, id, m.n, events, { fullRow: true }); break;
    case "guard": for (const o of all) guardUp(run, o.key, m.n, events); break;
    case "sharp": for (const o of all) status(run, o.key, "sharp", m.n, events); break;
    case "mend":
      for (const o of all) {
        const before = o.hp;
        o.hp = Math.min(o.max, o.hp + m.n);
        events.push({ t: "heal", who: o.key, by: e.key, n: o.hp - before, hp: o.hp });
      }
      break;
    case "curse": {
      if (m.st === "rot" && has(run, "soap")) break;
      const list = m.all ? free(run) : [aimAt(run, e)].filter(Boolean);
      for (const id of list) status(run, id, m.st, m.n, events);
      break;
    }
    case "hold": { const t = aimAt(run, e); if (t) status(run, t, "held", 1, events, true); break; }
    case "call": planNew(run, addFoe(run, m.id, {}, events), events); break;
    case "turn":
      for (const id of free(run)) {
        const q = f.pieces[id];
        q.row = other(q.row);
        run.pieces[id].row = q.row;
        events.push({ t: "row", who: id, row: q.row });
      }
      break;
    case "whittle": {
      const t = aimAt(run, e);
      if (!t) break;
      ctx.aim = t;
      const p = run.pieces[t];
      p.max = Math.max(1, p.max - m.n);
      p.hp = Math.min(p.hp, p.max);
      events.push({ t: "max", who: t, by: e.key, n: -m.n, hp: p.hp, max: p.max });
      break;
    }
    case "swallow": {
      const list = free(run);
      if (list.length > 1 && !pids(run).some((id) => f.pieces[id].swallowed)) {
        const t = pick(run, list);
        f.pieces[t].swallowed = { dmg: 0 };
        events.push({ t: "swallow", who: t, by: e.key });
      } else if (list.length) hitPiece(run, e, aimAt(run, e), 20, events);
      break;
    }
    case "set": {
      const gone = Object.values(run.pieces).filter((p) => ["dead", "fed", "sold"].includes(p.status) && !run.raised.includes(p.id));
      let added;
      if (gone.length) {
        const p = pick(run, gone), hp = Math.ceil(p.max / 2);
        added = addFoe(run, "piece", { pid: p.id, hp, max: hp }, events);
        if (added) run.raised.push(p.id);
      } else added = addFoe(run, "urchin", {}, events);
      planNew(run, added, events);
      break;
    }
    case "sleep": if (--e.flags.sleep <= 0) { e.guard = 0; events.push({ t: "wake", who: e.key }); } break;
    default: break;
  }
}

/** The bell. Returns events. */
export function endTurn(run) {
  const f = run.fight, events = [];
  if (!f || f.over) return events;
  run.roll = null;
  f.queue = [];
  f.ringing = false;
  // your side's turn ends
  if (relic(run, "shoe")) for (const id of free(run)) C.healPiece(run, id, D.RELIC_N.shoe, events);
  for (const id of [...pids(run)]) {
    const q = f.pieces[id];
    if (!q) continue;
    delete q.st.held;
    for (const k of ["cracked", "dull"]) if (q.st[k] && --q.st[k] <= 0) delete q.st[k];
    if (q.st.rot) {
      const n = q.st.rot;
      if (--q.st.rot <= 0) delete q.st.rot;
      if (!has(run, "soap")) hurtPiece(run, id, n, "rot", events);
    }
    if (f.over) return events;
  }
  // theirs
  for (const e of f.foes) {
    if (traitOf(e) !== "stone" && !(e.flags.sleep > 0)) e.guard = 0;
    delete e.st.thorns;
  }
  const order = [...inRow(run, "front"), ...inRow(run, "back")];
  for (const q of Object.values(f.pieces)) if (!has(run, "wedge")) q.guardOld = q.guard;
  for (const e of order) {
    if (f.over) return events;
    if (!f.foes.includes(e)) continue;
    if (e.st.held && !D.ENEMIES[e.type]?.boss) { delete e.st.held; events.push({ t: "skip", who: e.key }); continue; }
    refresh(run);
    events.push({ t: "act", who: e.key });
    const ctx = {};
    for (const m of e.plan) {
      if (f.over || !f.foes.includes(e)) break;
      foeMove(run, e, m, events, ctx);
    }
    delete e.st.held;
  }
  if (f.over) return events;
  for (const e of [...f.foes]) {
    for (const k of ["cracked", "dull"]) if (e.st[k] && --e.st[k] <= 0) delete e.st[k];
    if (e.st.rot && f.foes.includes(e)) {
      const n = e.st.rot;
      if (--e.st.rot <= 0) delete e.st.rot;
      hurtFoe(run, e, n, "rot", events, true);
    }
    if (f.over) return events;
  }
  for (const id of [...pids(run)]) if (f.pieces[id]?.swallowed) hurtPiece(run, id, D.TRAITS.swallowHurt, "swallow", events);
  if (f.over) return events;
  if (f.doom) {
    f.doom.left--;
    const id = f.doom.pid;
    status(run, id, "marked", f.doom.left, events, true);
    if (f.doom.left <= 0) {
      run.pieces[id].hp = 0;
      const kept = saved(run, id);
      events.push({ t: "hit", who: id, by: "doom", n: 0, hp: run.pieces[id].hp, guard: 0 });
      if (kept) endDoom(run, events);
      else fall(run, id, events);
    }
  }
  if (f.over) return events;
  for (const [id, q] of Object.entries(f.pieces)) {
    q.guard = has(run, "wedge") ? Math.floor(q.guard / 4) : 0;
    delete q.guardOld;
    events.push({ t: "guard", who: id, n: 0, guard: q.guard });
  }
  startTurn(run, events);
  return events;
}

// ---------- your side ----------
/** May the piece change row? Free until the bell. */
export function canMove(run, pid) {
  const f = run.fight, q = f?.pieces[pid];
  return !!q && !f.over && !f.ringing && !q.swallowed && (!q.st.held || has(run, "hinge")) && !run.pieces[pid].nailed;
}
/** Free until the bell, orders or not. swapPid takes the old place. */
export function setRow(run, pid, row, swapPid) {
  const f = run.fight;
  if (!canMove(run, pid) || f.pieces[pid].row === row) return false;
  const from = f.pieces[pid].row;
  if (swapPid) {
    if (!canMove(run, swapPid) || f.pieces[swapPid].row !== row) return false;
    f.pieces[swapPid].row = run.pieces[swapPid].row = from;
  } else if (piecesRow(f, row) >= D.ROW_SIZE) return false;
  f.pieces[pid].row = run.pieces[pid].row = row;
  return true;
}

function anyRoll(run, pid) {
  const f = run.fight, p = run.pieces[pid];
  return p.roll + (relic(run, "eye") ? D.RELIC_N.eye : 0) + (run.dayPiece === pid ? D.RELIC_N.day : 0) + (has(run, "ribbon") && free(run).length >= 3 ? 1 : 0)
    + (has(run, "bookmark") && f.turn === 1 ? 2 : 0) + (f.kind === "boss" ? run.perks.roll : 0);
}
const guardExtra = (run) => up(run, "guard") + (has(run, "leg") ? 2 : 0);
/** What is added to the die for an action. */
function bonusFor(run, pid, id, skill) {
  const f = run.fight, p = run.pieces[pid], q = f.pieces[pid];
  let n = anyRoll(run, pid);
  if (id === "attack") {
    n += C.headInfo(p).atk + p.atk + up(run, "atk") + (relic(run, "cap") ? D.RELIC_N.cap : 0);
    if (has(run, "nail") && q.row === "front") n += 2;
    if (has(run, "button") && piecesIn(run, q.row).length === 1) n += 3;
  } else if (id === "guard") n += D.ROLES[pid].guard + p.guard + guardExtra(run);
  else {
    n += skill.base || 0;
    if (skill.ops.some((o) => o.dmg)) n += p.atk;
    else if (skill.ops.some((o) => o.guard)) n += p.guard + guardExtra(run);
  }
  return n;
}
function doubles(run, pid, id) {
  const q = run.fight.pieces[pid];
  return (q.st.focus ? 2 : 1) * (id === "attack" && relic(run, "inhaler") && !q.attacked ? 2 : 1);
}
function valueOf(run, pid, id, skill, die, extra = 0) {
  const lucky = C.headInfo(run.pieces[pid]).lucky;
  const d = lucky ? (die === 6 ? 12 : die === 1 ? 0 : die) : die;
  return Math.max(0, d + bonusFor(run, pid, id, skill) + extra) * doubles(run, pid, id);
}
function rangeOf(run, pid, id, skill) {
  const lo = relic(run, "firstDie") ? 2 : 1;
  const lucky = C.headInfo(run.pieces[pid]).lucky;
  const x = extraDie(run, id, skill);
  const a = valueOf(run, pid, id, skill, lo, x ? 1 : 0), b = valueOf(run, pid, id, skill, D.DIE, x ? x.die : 0);
  return lucky ? [a, b] : [Math.min(a, b), b];
}
/** The heirloom die that goes with this action: {die, from} or null. */
function extraDie(run, id, skill) {
  const from = id === "attack" || skill?.ops.some((o) => o.dmg) ? "milktooth" : id === "guard" || skill?.ops.some((o) => o.guard) ? "knuckle" : null;
  const die = from && D.EXTRA_DIE[C.heir(run, from)];
  return die ? { die, from } : null;
}
const needsDie = (id, skill) => id === "attack" || id === "guard" || skill.ops.some((o) => o.dmg || o.guard === "roll" || o.heal === "roll" || o.n === "roll");
const cdOf = (run, s) => Math.max(1, s.cd - (has(run, "whistle") || relic(run, "whistle") ? 1 : 0) - (relic(run, "finger") ? 1 : 0));

export function targetsFor(run, pid, actionId) {
  const f = run.fight, q = f?.pieces[pid];
  if (!q) return [];
  const skill = actionId !== "attack" && actionId !== "guard" ? D.SKILLS[actionId] : null;
  if (actionId === "guard") return [];
  if (actionId === "attack") return f.foes.filter((e) => C.headInfo(run.pieces[pid]).far || !foeCovered(run, e)).map((e) => e.key);
  if (skill.target === "enemy") return f.foes.filter((e) => !skill.close || !foeCovered(run, e)).map((e) => e.key);
  if (skill.target === "enemyRow") return ["front", "back"].filter((row) => inRow(run, row).length && !(skill.close && row === "back" && inRow(run, "front").length));
  if (skill.target === "ally") {
    const again = skill.ops.some((o) => o.again);
    return free(run).filter((id) => !again || (id !== pid && !f.pieces[id].st.held));
  }
  return [];
}

/** [{id, name, icon, cd, left, ready, target, min, max, text, why}] */
export function actionsFor(run, pid) {
  const f = run.fight, q = f?.pieces[pid];
  if (!q) return [];
  const blocked = f.over ? "It's over." : f.ringing ? D.TEXT.rung : q.swallowed ? D.TEXT.swallowed : q.st.held ? "Held." : "";
  const mk = (id, name, icon, cd, left, target, skill, text) => {
    const roll = needsDie(id, skill);
    const [min, max] = roll ? rangeOf(run, pid, id, skill) : [0, 0];
    let why = blocked || (left > 0 ? `Ready in ${left}.` : "");
    if (!why && target !== "none" && !targetsFor(run, pid, id).length) why = "Nothing to aim at.";
    return { id, name, icon, cd, left, ready: !why, target, min, max, text: text.replace("{v}", `${min}–${max}`), why };
  };
  const list = [
    mk("attack", "Attack", "sword", 0, 0, "enemy", null, "{v} damage."),
    mk("guard", "Guard", "shield", 0, 0, "none", null, "Guard {v}."),
  ];
  for (const s of C.skillsOf(run.pieces[pid])) {
    const def = C.skillDef(s.id, s.up);
    list.push(mk(s.id, def.name, def.icon, cdOf(run, def), q.cds[s.id] || 0, def.target, def, def.text));
  }
  return list;
}

// ---------- orders, then the bell ----------
const skillFor = (run, pid, id) => {
  if (id === "attack" || id === "guard") return null;
  const s = C.skillsOf(run.pieces[pid]).find((x) => x.id === id);
  return C.skillDef(s.id, s.up);
};
/** One order for each piece. A new one goes to the end of the queue. Returns true if taken. */
export function setOrder(run, pid, actionId, target = null) {
  const f = run.fight;
  if (!f || f.over || f.ringing) return false;
  const a = actionsFor(run, pid).find((x) => x.id === actionId);
  if (!a || !a.ready) return false;
  if (a.target !== "none" && !targetsFor(run, pid, actionId).includes(target)) return false;
  f.queue = f.queue.filter((o) => o.pid !== pid);
  f.queue.push({ pid, id: actionId, target: a.target === "none" ? null : target });
  return true;
}
export function clearOrder(run, pid) {
  const f = run.fight;
  if (!f || f.ringing || !f.queue.some((o) => o.pid === pid)) return false;
  f.queue = f.queue.filter((o) => o.pid !== pid);
  return true;
}
/** {i, id, target} or null. i is the place in the queue, from 0. */
export function orderOf(run, pid) {
  const i = run.fight?.queue.findIndex((o) => o.pid === pid) ?? -1;
  return i < 0 ? null : { i, id: run.fight.queue[i].id, target: run.fight.queue[i].target };
}
export function ringBell(run) {
  const f = run.fight;
  if (!f || f.over || f.ringing) return [];
  f.ringing = true;
  run.roll = null;
  return [];
}
/** Another target when the chosen one is gone. */
function retarget(run, pid, id, legal) {
  if (!legal.length) return null;
  const skill = skillFor(run, pid, id);
  if (skill?.target === "ally") return legal.includes(pid) ? pid : null;
  if (skill?.target === "enemyRow") return legal[0];
  return legal.reduce((a, b) => (foe(run, b).hp < foe(run, a).hp ? b : a));
}
/** While ringing: takes the next order and throws its die. run.roll, or null when nothing is left. */
export function nextOrder(run) {
  const f = run.fight;
  if (!f || !f.ringing || f.over) return null;
  if (run.roll?.kind === "fight") return run.roll;
  while (f.queue.length) {
    const o = f.queue.shift(), q = f.pieces[o.pid];
    if (!q || q.swallowed || q.st.held) continue;
    const skill = skillFor(run, o.pid, o.id);
    let target = o.target;
    if (target !== null) {
      const legal = targetsFor(run, o.pid, o.id);
      if (!legal.includes(target)) target = retarget(run, o.pid, o.id, legal);
      if (target === null) continue;
    }
    let die = null, value = 0, bonus = null;
    if (needsDie(o.id, skill)) {
      die = C.rollDie(run);
      const x = extraDie(run, o.id, skill);
      if (x) bonus = { die: x.die, value: 1 + randInt(run, x.die), from: x.from };
      value = valueOf(run, o.pid, o.id, skill, die, bonus?.value);
    }
    return (run.roll = { kind: "fight", pid: o.pid, id: o.id, target, die, value, bonus, ...(o.rep && { rep: true }) });
  }
  return null;
}

/** A free knock: throws the BOARD die again. A die in a fight stands. Returns run.roll or null. */
export function knock(run) {
  const r = run.roll;
  if (!r || r.kind !== "board" || run.fight || run.knocks <= 0 || run.over) return null;
  run.knocks--;
  run.stats.knocks++;
  if (r.fixed) return r; // from the last camp it always comes up the same
  r.die = C.rollDie(run);
  r.value = r.die;
  return r;
}

/** Your blow on an enemy. */
function strike(run, pid, e, value, events) {
  const q = run.fight.pieces[pid];
  if (!q || !e || !run.fight.foes.includes(e)) return 0;
  let n = value + (q.st.sharp || 0);
  if (q.st.dull) n *= D.DULL;
  if (e.st.cracked) n *= D.CRACK;
  if (traitOf(e) === "shy" && !e.flags.shy) { e.flags.shy = true; n *= 0.5; }
  const thorns = e.st.thorns || 0;
  const lost = hurtFoe(run, e, Math.ceil(n - 1e-9), pid, events);
  if (thorns && run.fight.pieces[pid]) {
    const blocked = Math.min(q.guard, thorns);
    q.guard -= blocked;
    if (blocked) events.push({ t: "block", who: pid, by: e.key, n: blocked, guard: q.guard, hp: run.pieces[pid].hp });
    if (thorns > blocked) hurtPiece(run, pid, thorns - blocked, e.key, events);
  }
  if (traitOf(e) === "bolts" && lost > 0 && e.hp > 0 && inRow(run, other(e.row)).length < D.ROW_SIZE) {
    e.row = other(e.row);
    events.push({ t: "row", who: e.key, row: e.row });
  }
  return lost;
}

export function applyAction(run) {
  const r = run.roll, f = run.fight, events = [];
  if (!r || r.kind !== "fight" || !f) return events;
  run.roll = null;
  const { pid, id, target, value, die, rep } = r;
  const q = f.pieces[pid];
  if (!q) return events;
  q.acted = true;
  q.done = { pid, id, target };
  // the Spare Key goes to the first order of the turn
  const key = !rep && f.spare > 0;
  if (key) f.spare = 0;
  const s = C.skillsOf(run.pieces[pid]).find((x) => x.id === id);
  const skill = s ? C.skillDef(s.id, s.up) : null;
  events.push({ t: "use", who: pid, id, die, n: value, target, ...(rep && { rep: true }) });
  if (q.st.focus && die !== null) delete q.st.focus;
  if (id === "attack") {
    q.attacked = true;
    const twice = has(run, "glove") && die === 6 ? 2 : 1;
    for (let i = 0; i < twice && !f.over; i++) strike(run, pid, foe(run, target), value, events);
  } else if (id === "guard") guardUp(run, pid, value, events);
  else {
    q.cds[id] = cdOf(run, skill);
    if (C.heir(run, "watch") && !f.wound) { f.wound = true; q.cds[id] = Math.max(1, q.cds[id] - 1); }
    if (has(run, "bell") && !f.bell) { f.bell = true; q.cds[id] = 0; }
    for (const e of [...f.foes]) if (traitOf(e) === "hatesTricks") status(run, e.key, "sharp", D.TRAITS.hatesTricks, events);
    for (const op of skill.ops) {
      if (f.over || !f.pieces[pid]) break;
      doOp(run, pid, op, skill, target, value, events);
    }
  }
  // once more, if it was asked for. A repeat is never repeated
  if (!rep && (q.twice || key) && !q.repeated && !f.over && f.pieces[pid]) {
    if (!q.twice) events.push({ t: "again", who: pid, by: "spareKey" });
    delete q.twice;
    q.repeated = true;
    f.queue.unshift({ pid, id, target, rep: true });
  }
  refresh(run);
  return events;
}

function doOp(run, pid, op, skill, target, value, events) {
  const f = run.fight, q = f.pieces[pid];
  const allies = (to) => (to === "all" ? free(run) : to === "self" ? [pid] : [target]);
  if (op.dmg) {
    const list = op.to === "row" ? inRow(run, target) : op.to === "all" ? [...f.foes] : [foe(run, target)].filter(Boolean);
    for (const e of list) for (let i = 0; i < (op.hits || 1); i++) {
      if (!f.foes.includes(e) || !f.pieces[pid]) break;
      let n = value * (op.times || 1);
      if (op.missing) n += Math.ceil((e.max - e.hp) * op.missing);
      if (op.ownGuard) n += q.guard;
      const lost = strike(run, pid, e, n, events);
      if (op.drain && f.pieces[pid]) C.healPiece(run, pid, Math.ceil(lost * op.drain), events);
      if (op.killReset && !f.foes.includes(e)) for (const k in q.cds) q.cds[k] = 0;
    }
  } else if (op.guard) for (const id of allies(op.to)) guardUp(run, id, op.guard === "roll" ? value : op.guard, events);
  else if (op.heal) for (const id of allies(op.to)) C.healPiece(run, id, op.heal === "roll" ? value : op.heal, events);
  else if (op.st) {
    let n = op.n === "roll" ? value : op.n;
    if (op.to === "self" || op.to === "target") {
      for (const id of allies(op.to)) status(run, id, op.st, n, events, op.st === "thorns");
      return;
    }
    if (op.st === "cracked" && has(run, "chalk")) n++;
    const list = op.to === "enemies" ? [...f.foes] : [foe(run, target)].filter(Boolean);
    for (const e of list) {
      if (!f.foes.includes(e)) continue;
      status(run, e.key, op.st, n, events, op.st === "held");
      if (op.st === "held") { refresh(run); events.push({ t: "plan", who: e.key, ...intentOf(run, e) }); }
    }
  } else if (op.taunt) status(run, pid, "taunt", 1, events, true);
  else if (op.hide) for (const id of allies(op.to)) status(run, id, "hidden", 1, events, true);
  else if (op.shift) {
    const e = foe(run, target);
    if (e && inRow(run, other(e.row)).length < D.ROW_SIZE) { e.row = other(e.row); events.push({ t: "row", who: e.key, row: e.row }); }
  } else if (op.again) {
    const t = f.pieces[target];
    if (!t || t.repeated) return;
    if (t.done) { t.repeated = true; f.queue.unshift({ ...t.done, rep: true }); }
    else t.twice = true;
    events.push({ t: "again", who: target, by: pid });
  } else if (op.focus) status(run, pid, "focus", 1, events, true);
}
