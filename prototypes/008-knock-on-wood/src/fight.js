// Fights. Pure: everything is in run.fight, every change is told as an event, in order.
import * as D from "./data.js";
import * as C from "./core.js";
const { rand, randInt, pick, has, relic, up } = C;

const other = (row) => (row === "front" ? "back" : "front");
export const foeDef = (e) => (e.type === "piece" ? { name: D.ROLES[e.pid].name, row: "front" } : D.ENEMIES[e.type]);
const foeName = (e) => foeDef(e).name;
const traitOf = (e) => (e.flags?.copy ? "copy" : foeDef(e).trait);
const foe = (run, key) => run.fight.foes.find((e) => e.key === key);
const inRow = (run, row) => run.fight.foes.filter((e) => e.row === row);
const pids = (run) => Object.keys(run.fight.pieces);
// swallowed pieces and the one the other side is holding are out of it
const free = (run) => pids(run).filter((id) => !run.fight.pieces[id].swallowed && !run.fight.pieces[id].captive);
const piecesIn = (run, row) => free(run).filter((id) => run.fight.pieces[id].row === row);
/** For the other side a Hidden piece isn't there: it is never chosen, never hit, and nobody stands behind it. */
const there = (run, id) => !run.fight.pieces[id].st.hidden;
const seen = (run, row) => (row ? piecesIn(run, row) : free(run)).filter((id) => there(run, id));
/** Somebody of yours stands in front of it. */
const covered = (run, pid) => run.fight.pieces[pid].row === "back" && seen(run, "front").length > 0;
/** Does this statue's own rule hold where it stands now? (D.ROLES[..].post) */
export function posted(run, pid) {
  const q = run.fight?.pieces[pid], post = D.ROLES[pid].post;
  if (!q || q.swallowed || q.captive || !post) return false;
  if (post.row && post.row !== q.row) return false;
  if (pid === "knight") return q.from === "back";
  if (pid === "gambler") return q.from !== q.row && !q.dodged;
  if (pid === "brute") return piecesIn(run, "front").length === 1;
  if (pid === "minstrel") return run.fight.turn % 3 === 0;
  return pid === "guard" || pid === "shield" ? piecesIn(run, "back").length > 0 : ["wizard", "priest", "mourner", "abbess", "monk"].includes(pid) ? piecesIn(run, "front").length > 0 : true;
}
const foeCovered = (run, e) => e.row === "back" && inRow(run, "front").length > 0;
/** It shields those behind it: a coffin always, others for a turn (move: wall). Not while it is Held. */
const isWall = (e) => traitOf(e) === "bulwark" || (e.st.wall > 0 && !e.st.held);
/** While one of those stands in front, nothing behind it can be touched at all. */
const shielded = (run, e) => e.row === "back" && inRow(run, "front").some(isWall);
/** The same for the table, by key. */
export const untouchable = (run, key) => { const e = foe(run, key); return !!e && shielded(run, e); };
/** How an order gets to them. "near": over nobody's shoulder. "far": anybody. null: it isn't aimed at them. A blow goes the way its piece strikes. */
export function reachOf(run, pid, id, skill) {
  const own = C.headInfo(run.pieces[pid]).far ? "far" : "near";
  if (id === "attack") return own;
  if (!skill?.target.startsWith("enemy")) return null;
  if (skill.close) return "near";
  return skill.far || skill.target === "enemyRow" || !skill.ops.some((o) => o.dmg) ? "far" : own;
}
const fuller = (run) => Math.max(seen(run, "front").length, seen(run, "back").length);

// ---------- setting up ----------
function addFoe(run, type, extra = {}, events) {
  const f = run.fight;
  const def = type === "piece" ? { row: "front", hp: 1 } : D.ENEMIES[type];
  let row = extra.row || def.row;
  if (inRow(run, row).length >= D.ROW_SIZE) row = other(row);
  if (f.foes.length >= 5 || inRow(run, row).length >= D.ROW_SIZE) return null;
  const hp = type === "piece" ? def.hp : Math.round(def.hp * D.ACTS[run.act].hp * f.k);
  const e = { key: "f" + f.nextKey++, type, hp, max: hp, row, guard: 0, st: {}, step: 0, last: -1, plan: [], hidden: false, flags: {}, ...extra, row };
  if (def.ai === "cycle" && !def.elite && !def.boss && !def.open && def.trait !== "nest") {
    e.step = randInt(run, def.moves.length);
    // never at once with the blow that it has to draw back for
    if (e.step && [].concat(def.moves[e.step - 1]).some((m) => m.k === "wind")) e.step--;
  }
  f.foes.push(e);
  events?.push({ t: "call", who: e.key, type, row, hp: e.hp });
  return e;
}
/** An enemy changes row. why: what made it, as it is said on the table (D.MOVED). */
function foeRow(run, e, row, events, why) {
  e.row = row;
  events.push({ t: "row", who: e.key, row, why });
  if (has(run, "scraper")) hurtFoe(run, e, D.KEEP_N.scraper, "scraper", events);
}
/** What is on a piece when a fight begins. */
function startsWith(run, p) {
  const b = D.BACK[p.back] || {}, ward = (relic(run, "bobble") ? 1 : 0) + (has(run, "gamelight") ? 1 : 0) + (b.ward || 0) + (D.HABITS[p.passive]?.start?.ward || 0);
  const s = D.HABITS[p.passive]?.start || {}, sharp = (has(run, "knife") ? D.TROPHY_N.edge : 0) + (s.sharp || 0);
  return { ...(ward && { ward }), ...(sharp && { sharp }), ...(b.own && { rot: b.own }) };
}
/** It came back stiff: it stays in the row it was put in. */
const stiff = (run, pid) => !!D.BACK[run.pieces[pid]?.back]?.stuck;
/** Something moves one of yours, for this fight only: where you put it is where it starts the next one. */
function shove(run, pid, row, events, why, by) {
  const f = run.fight, q = f.pieces[pid];
  if (!q || f.over || q.row === row || q.st.nailed || stiff(run, pid) || piecesRow(f, row) >= D.ROW_SIZE) return false;
  q.row = row;
  events.push({ t: "row", who: pid, row, why, by });
  return true;
}

/** The encounter for the next plain fight of this board: {foes, rung, tag, title, rule?, id}. */
export function pickEncounter(run) {
  const list = D.ACTS[run.act].fights.map((x, i) => ({ ...x, id: run.act + ":" + i }));
  const rung = Math.min(run.plain + 1, 3);
  const fresh = list.filter((x) => !run.met.includes(x.id));
  for (const l of [fresh.filter((x) => x.tag !== run.lastTag), fresh, list]) for (const r of [rung, rung - 1, rung + 1, rung - 2, rung + 2]) {
    const at = l.filter((x) => x.rung === r);
    if (at.length) return pick(run, at);
  }
  return pick(run, list);
}
/** One of the three boxes: a fight of its own rung, easier or harder than it would be on the board. What it is worth is D.DARES. */
export function startDare(run, id) {
  const x = D.DARES[id], list = D.ACTS[run.act].fights.map((e, i) => ({ ...e, id: run.act + ":" + i })), near = Math.min(...list.map((e) => Math.abs(e.rung - x.rung))), at = list.filter((e) => Math.abs(e.rung - x.rung) === near), fresh = at.filter((e) => !run.met.includes(e.id));
  const enc = pick(run, fresh.length ? fresh : at), plain = run.plain, events = startFight(run, "fight", null, { ...enc, k: (enc.k || 1) * x.k, d: (enc.d || 1) * x.d });
  run.plain = plain; // the board does not get any further for it
  run.fight.prize = id;
  return events;
}
/** One written encounter, by board and place in its list. */
export const startEncounter = (run, act, i) => startFight(run, "fight", null, { ...D.ACTS[act].fights[i], id: act + ":" + i });

/** kind: fight | elite | boss. types: enemy ids, or nothing: then it is drawn, a plain fight as an encounter. */
export function startFight(run, kind, types, enc) {
  if (!types && !enc && kind === "fight") enc = pickEncounter(run);
  if (enc) {
    types = enc.foes;
    run.met.push(enc.id);
    run.lastTag = enc.tag;
    run.plain++;
  }
  if (!types) types = fightFor(run, kind);
  run.brawls = (run.brawls || 0) + 1;
  const events = [];
  run.roll = null;
  const f = run.fight = { kind, types: [...types], turn: 0, foes: [], pieces: {}, nextKey: 1, over: null, milk: false, tooth: false, bell: false,
    queue: [], ringing: false, spare: 0, doom: null, doomWait: 0, die: null, extra: {}, rule: enc?.rule || null, title: enc?.title || "", id: enc?.id || null, k: enc?.k || 1, d: enc?.d || 1 };
  if (enc?.hold !== undefined || enc?.rule === "hold") Object.assign(f, { hold: enc.n, more: [...enc.more], spawned: 0 });
  if (enc?.waves) { f.waves = enc.waves.map((w) => [...w]); f.waveOf = f.waves.length + 1; }
  for (const id of run.party) {
    const p = run.pieces[id];
    if (piecesRow(f, p.row) >= D.ROW_SIZE) p.row = other(p.row);
    f.pieces[id] = { row: p.row, guard: C.dry(p, "guard") ? 0 : (relic(run, "headphones") ? D.RELIC_N.headphones : 0) + (has(run, "gamelight") ? D.TROPHY_N.guard : 0) + (has(run, "photo") ? 4 : 0) + C.small(run, "wax"), st: startsWith(run, p), cds: { ...p.slow }, acted: false, attacked: false };
  }
  const extra = run.foesNext;
  types.forEach((t, i) => addFoe(run, t, enc?.rows?.[i] ? { row: enc.rows[i] } : {}));
  for (const e of f.foes) {
    if (extra.sharp) e.st.sharp = (e.st.sharp || 0) + extra.sharp;
    if (extra.ward) e.st.ward = (e.st.ward || 0) + extra.ward;
    if (extra.guard) e.guard += extra.guard;
    if (extra.held) e.st.held = extra.held;
    if (extra.cracked) e.st.cracked = extra.cracked;
    const rot = (has(run, "matchbox") ? D.KEEP_N.matchbox : 0) + (relic(run, "watch") ? D.RELIC_N.watch : 0) + (has(run, "fourth") ? D.TROPHY_N.seep : 0) + C.small(run, "bait");
    if (rot) e.st.rot = rot;
    if (traitOf(e) === "asleep") { e.flags.sleep = D.TRAITS.sleepTurns; e.guard = D.TRAITS.sleepGuard; }
    if (relic(run, "shadow")) e.hp = Math.max(1, e.hp - D.RELIC_N.shadow);
  }
  if (has(run, "snare") && f.foes.length) f.foes.reduce((a, e) => (e.hp > a.hp ? e : a)).st.held = 1;
  if (f.rule === "twins") f.twins = [f.foes[0].key, f.foes[1].key];
  if (f.rule === "captive" && run.party.length > 1) {
    f.captive = pick(run, run.party);
    f.keeper = f.foes[0].key;
    f.pieces[f.captive].captive = true;
  }
  run.foesNext = {};
  for (const { st, n, who } of run.oursNext || []) for (const id in f.pieces) if (!who || who === id) f.pieces[id].st[st] = Math.max(f.pieces[id].st[st] || 0, n);
  run.oursNext = [];
  startTurn(run, events);
  return events;
}
const piecesRow = (f, row) => Object.values(f.pieces).filter((q) => q.row === row).length;

function fightFor(run, kind) {
  if (kind === "fight") return [...pickEncounter(run).foes];
  const act = D.ACTS[run.act];
  if (kind === "boss") return [act.boss];
  const fresh = act.elites.filter((x) => !run.fought.includes(x));
  const id = pick(run, fresh.length ? fresh : act.elites);
  run.fought.push(id);
  return [id];
}

// ---------- plans ----------
function movesFor(run, e) {
  if (e.type === "piece") return [{ k: "strike", n: D.ROLES[e.pid].atk + 4, far: !!D.ROLES[e.pid].far }];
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
/** What it hits for when somebody else tells it to: its plain Attack, with a middling throw. */
const ownBlow = (run, pid) => Math.max(3, 3 + baseParts(run, pid, "attack").reduce((a, x) => a + x[1], 0));
/** The copy does what the one it was carved after is told to do. */
function copyPlan(run, e) {
  const o = run.fight.queue.find((x) => x.pid === e.pid), hit = [{ k: "strike", n: D.ROLES[e.pid].atk + 4, far: !!D.ROLES[e.pid].far }];
  e.plan = scaled(run, e, !o || o.id === "attack" ? hit : o.id === "guard" ? [{ k: "guard", n: D.TRAITS.copyGuard, all: true }] : [{ k: "wait" }]);
}
// hits are scaled by the board they are on
const scaled = (run, e, moves) => moves.map((m) => ({ ...m, ...(m.n !== undefined && { base: isHit(m.k) && e.type !== "piece" ? Math.max(1, Math.round(m.n * D.ACTS[run.act].dmg * (run.fight.d || 1))) : m.n }) }));
/** The Neighbour does what your last order does. Before any order it only waits. */
function mirrorPlan(run, e) {
  const o = run.fight.queue[run.fight.queue.length - 1];
  e.plan = o ? scaled(run, e, [D.ENEMIES[e.type].moves[o.id === "attack" ? 0 : o.id === "guard" ? 1 : 2]]) : [{ k: "wait" }];
}
/** Nobody else to help: then it doesn't. Nobody left to stand in front of: then it strikes instead. */
function sensible(run, e, plan) {
  if (plan.some((m) => m.k === "wall") && !inRow(run, "back").length) {
    const hit = D.ENEMIES[e.type].moves.flat().filter((m) => m.k === "strike");
    if (hit.length) return scaled(run, e, [hit[hit.length - 1]]);
  }
  const f = run.fight, others = f.foes.some((o) => o !== e);
  if (f.turn >= D.LATE) plan = plan.map((m) => (m.k === "call" ? { k: "wait" } : m)); // late on, nobody comes any more
  const out = plan.filter((m) => !(m.k === "wall" && !inRow(run, "back").length) && !(m.others && !others));
  return out.length ? out : [{ k: "guard", n: 6, base: 6 }];
}
function planFoe(run, e) {
  const f = run.fight;
  // drawn back last turn: this is the turn to break it
  delete e.brk;
  if (e.flags.wound) { e.brk = e.flags.wound; delete e.flags.wound; }
  if (e.flags.sleep > 0) e.plan = [{ k: "sleep" }];
  else if (e.flags.woke) { e.plan = [{ k: "wait" }]; delete e.flags.woke; }
  else if (traitOf(e) === "fuse") {
    // it counts down, then comes down on everybody and is gone
    e.flags.age = (e.flags.age || 0) + 1;
    e.plan = e.flags.age < D.TRAITS.fuse ? [{ k: "fuse", left: D.TRAITS.fuse - e.flags.age }, ...scaled(run, e, [].concat(D.ENEMIES[e.type].while || []))] : [...scaled(run, e, D.ENEMIES[e.type].moves), { k: "break" }];
  } else if (traitOf(e) === "mirror") mirrorPlan(run, e);
  else if (e.flags.copy) copyPlan(run, e);
  else if (e.flags.claps) { e.plan = [{ k: "wait" }]; delete e.flags.claps; }
  else e.plan = sensible(run, e, scaled(run, e, movesFor(run, e)));
  for (const m of e.plan) if (m.k === "snare") m.row = rand(run) < 0.5 ? "front" : "back";
  for (const m of e.plan) if (m.k === "wind") m.n = m.base = Math.round(D.ENEMIES[e.type].hp * m.part * D.ACTS[run.act].hp * f.k);
  const named = traitOf(e) === "names";
  if (named || (has(run, "glasses") && f.turn === 1)) for (const m of e.plan) if (m.k === "strike") m.aim = Array.from({ length: m.x || 1 }, () => aimAt(run, e, m)).filter(Boolean);
}
const isHit = (k) => k === "strike" || k === "all" || k === "row" || k === "crowd" || k === "snare";
/** The number on the plan: already changed by Sharp, Dull, pack and Held. */
function refresh(run) {
  const f = run.fight;
  for (const e of f.foes) for (const m of e.plan) {
    if (!isHit(m.k)) continue;
    // struck by hand, and somebody of its own is in the way
    m.step = m.k === "strike" && !m.far && foeCovered(run, e);
    let n = m.base + (e.st.sharp || 0);
    if (traitOf(e) === "pack") n += D.TRAITS.pack * f.foes.filter((o) => o !== e && traitOf(o) === "pack").length;
    if (e.st.dull) n *= D.DULL;
    if (m.k === "crowd") n = m.base * fuller(run) + (e.st.sharp || 0);
    if (e.st.dull && m.k === "crowd") n *= D.DULL;
    if (e.st.held) n *= 0.5;
    if (f.turn <= D.RELIC_N.voiceTurns && relic(run, "voice")) n *= D.RELIC_N.voice;
    m.n = Math.ceil(n - 1e-9);
    if (traitOf(e) === "again" && m.k === "strike") m.x = Math.min(D.TRAITS.againMost, Math.max(1, f.turn));
  }
}

/** Elites and bosses can step forward and strike in one move. */
const strong = (e) => !!(D.ENEMIES[e.type]?.elite || D.ENEMIES[e.type]?.boss);
/**
 * What it means to do, one entry for each thing: {icons: [{icon, n, x, tag, name, text, st?: [status, n], shift?, pid?}], text, trait?: the icon of its passive}.
 * It says what, how hard and with what; never whom. (The Old Doll's string does: pid.)
 */
export function intentOf(run, e) {
  const own = D.PASSIVES[traitOf(e)]?.icon, trait = own ? { trait: own } : {}, icons = [];
  const add = (icon, name, text, o = {}) => icons.push({ icon, name, text, ...o });
  const done = () => ({ ...trait, icons, text: icons.map((i) => `${i.name}. ${i.text}`).join(" ") });
  if (e.hidden) { add("unknown", "In the dark", "You can't see what it means to do."); return done(); }
  if (!e.plan.length) return { ...trait, icons, text: "It has only just come in." };
  if (e.st.held && !D.ENEMIES[e.type]?.boss) { add("wait", "Held", "It skips this turn.", { tag: "held" }); return done(); }
  const who = (m, verb = "gain") => (m.others ? "All other enemies " + verb : m.all ? "All enemies " + verb : verb === "gain" ? "Gains" : "Heals");
  const inf = (m) => (m.inf ? { st: m.inf } : {}), also = (m) => (m.inf ? ` A piece that loses HP to it gets ${m.inf[1]} ${D.STATUS[m.inf[0]].name}.` : "");
  for (const m of e.plan) {
    if (m.k === "strike") {
      if (m.step) { add("shift", "Moves up", "It moves to the front row" + (strong(e) ? " and attacks." : ", because an enemy stands in its way. It does nothing else this turn."), { tag: "step" }); if (!strong(e)) continue; }
      const named = traitOf(e) === "names" && m.aim?.[0];
      add(m.far ? "far" : "sword", m.far ? "Ranged attack" : "Attack", `Deals ${m.n} damage to one of your pieces${m.x > 1 ? `, ${m.x} times` : ""}.${also(m)}${m.push ? " A piece that loses HP to it is moved to your back row." : m.pull ? ` A piece that loses HP to it is moved to your front row${m.lock ? ` and gets ${m.lock} Nailed` : ""}.` : ""}`,
        { n: m.n, ...(m.x > 1 && { x: m.x }), ...(m.lock ? { st: ["nailed", m.lock] } : inf(m)), ...((m.push || m.pull) && { shift: true }), ...(named && { pid: named }) });
    } else if (m.k === "all") add("sword-all", "Attack on everybody", `Deals ${m.n} damage to all your pieces, in both rows.${also(m)}`, { n: m.n, ...inf(m) });
    else if (m.k === "crowd") add("crowd", "Attack on everybody", `Deals ${m.n} damage to all your pieces: ${m.base} for each piece in the fuller of your two rows.`, { n: m.n });
    else if (m.k === "row") add("sword-row", "Attack on a whole row", `Deals ${m.n} damage to all your pieces in the row that is lit.`, { n: m.n, row: m.row });
    else if (m.k === "snare") add("snare", "Sets a snare", `Deals ${m.n} damage to all your pieces in the row that is lit. If nobody stands there, he steps into it himself: he loses ${D.TRAITS.snareHurt} HP and gets 2 Cracked.`, { n: m.n, row: m.row });
    else if (m.k === "vow") add("vow", D.STATUS[D.VOWS[m.of][0]].name, `Next turn: ${D.STATUS[D.VOWS[m.of][0]].text.replace(" this turn", "")}`, { st: [D.VOWS[m.of][0]] });
    else if (m.k === "strings") add("strings", "Takes the strings", "Next turn, one of your pieces can't be given an order, and attacks your piece with the most HP. It can still change row.", { st: ["strings"] });
    else if (m.k === "possess") add("possess", "Gets into one of them", `One of your pieces goes over to her side for ${D.TRAITS.hersTurns} turns and attacks your pieces. Deal ${D.TRAITS.hersBreak} damage to her to get it back sooner.`, { n: D.TRAITS.hersTurns, st: ["hers"] });
    else if (m.k === "backwards") add("backwards", "Backwards", "Next turn, every hit of yours heals her instead. If none of your pieces hits her, she gets 2 Cracked.", { st: ["backwards"] });
    else if (m.k === "fuse") add("clock", "Before Sunrise", `In ${m.left} ${m.left === 1 ? "turn" : "turns"} it hits all your pieces.`, { n: m.left, tag: "fuse" });
    else if (m.k === "wall") add("shield-wall", "Shields the others", "Gains Shielding this turn.", { st: ["wall"] });
    else if (m.k === "ward") add("ward", "Ward", `${who(m)} ${m.n} Ward.`, { n: m.n, st: ["ward", m.n], ...(m.all && { tag: "all" }) });
    else if (m.k === "wind") add("focus", "Draws back", `Next turn it makes a heavy attack. Deal ${m.n} damage to it next turn to stop that.`);
    else if (m.k === "guard") add(m.all ? "shields" : "shield", "Defends", `${who(m)} ${m.n} Guard.`, { n: m.n });
    else if (m.k === "sharp") add("sharp", "Grows stronger", `${who(m)} ${m.n} Sharp.`, { n: m.n, st: ["sharp", m.n], ...((m.all || m.others) && { tag: "all" }) });
    else if (m.k === "mend") add("heal", "Heals", `${who(m, "heal")} ${m.n} HP.`, { n: m.n, ...((m.all || m.others) && { tag: "all" }) });
    else if (m.k === "curse") add(D.STATUS[m.st].icon, D.STATUS[m.st].name, `${m.all ? "All your pieces get" : "One of your pieces gets"} ${m.n} ${D.STATUS[m.st].name}.`, { n: m.n, st: [m.st, m.n], ...(m.all && { tag: "all" }) });
    else if (m.k === "strip") add("strip", m.guard ? "Planes them down" : m.take ? "Takes it for itself" : "Strips them", m.guard ? "Removes all Guard from all your pieces." : `Removes everything from all your pieces that makes them stronger: Sharp, Ward, Thorns, Steady and Breath held.${m.take ? ` It gains the Sharp it removes, up to ${m.take}.` : ""}`, {});
    else if (m.k === "hold") add("hold", "Takes hold", "One of your pieces is Held next turn.", { st: ["held"] });
    else if (m.k === "call") add("call", "Calls", `Another enemy joins the fight: ${D.ENEMIES[m.id].name}.`);
    else if (m.k === "set") add("call", "Sets a piece", "Brings back one of your dead pieces, to fight for him.");
    else if (m.k === "turn") add("turn", "Turns the board", "Swaps your front row and your back row.");
    else if (m.k === "whittle") add("skull", "Whittles", `The next piece it hits loses ${m.n} max HP, for good.`, { n: m.n });
    else if (m.k === "swallow") add("swallow", "Swallows", "Swallows one of your pieces. It can't act until you free it.");
    else if (m.k === "sleep") add("sleep", "Asleep", `Does nothing. Turns until it wakes up: ${e.flags.sleep}.`, { n: e.flags.sleep });
    else if (m.k !== "break") add("wait", "Waits", traitOf(e) === "mirror" ? "It wants to see what you do." : e.flags.copy ? "It wasn't carved to do that." : "It does nothing.");
  }
  if (e.brk) add("focus", "Can be stopped", `Deal ${e.brk} damage to it this turn to stop its attack.`, { n: e.brk, tag: "break" });
  return done();
}

/** How many turns a skill still rests. A long rest is kept on the piece itself: the next fight goes on with it. */
function rests(run, pid, id, n) {
  run.fight.pieces[pid].cds[id] = n;
  if (D.SKILLS[id].slow) (run.pieces[pid].slow ||= {})[id] = n;
}
/** What a part of you costs: whether it happens this time. */
const toll = (run, id) => relic(run, id) && rand(run) < D.TOLL[id];
/** A piece heals in a fight. Without your tooth it doesn't always. */
function heal(run, pid, n, events) {
  const p = run.pieces[pid];
  if (p.hp > 0 && p.hp < p.max && toll(run, "tooth")) { events.push({ t: "toll", id: "tooth", who: pid }); return 0; }
  const got = p.hp > 0 && p.hp < p.max, was = C.healPiece(run, pid, n, events);
  if (got && has(run, "altar")) for (const id of free(run)) guardUp(run, id, D.TROPHY_N.altar, events);
  return was;
}
/** What was cut from you is about, at the start of a turn: your name, your shadow, the day you met. */
function tolls(run, events) {
  const f = run.fight;
  if (f.foes.length && toll(run, "name")) {
    const e = pick(run, f.foes);
    events.push({ t: "toll", id: "name", who: e.key });
    guardUp(run, e.key, D.TOLL_GUARD, events);
  }
  if (toll(run, "shadow")) {
    const list = free(run).filter((id) => canMove(run, id));
    if (list.length) { const id = pick(run, list); events.push({ t: "toll", id: "shadow", who: id }); status(run, id, "nailed", 1, events, true); }
  }
  if (toll(run, "day")) {
    const known = (id) => C.skillsOf(run.pieces[id]).filter((s) => !f.pieces[id].cds[s.id]), list = free(run).filter((id) => known(id).length);
    if (list.length) { const id = pick(run, list); for (const s of known(id)) rests(run, id, s.id, 1); events.push({ t: "toll", id: "day", who: id }); }
  }
}
function startTurn(run, events) {
  const f = run.fight;
  f.turn++;
  f.spare = relic(run, "spareKey") && f.turn % 2 === 1 ? 1 : 0;
  f.queue = [];
  f.went = [];
  f.ringing = false;
  events.push({ t: "turn", n: f.turn });
  // the turn's die: one for your whole side, thrown when the bell has been rung. Heirloom dice go with it
  f.die = null;
  f.wing = false;
  f.extra = {};
  for (const from of ["milktooth", "knuckle"]) {
    const die = D.EXTRA_DIE[C.heir(run, from)];
    if (die) f.extra[from] = { die, value: null };
  }
  // hold: another comes every turn there is room
  if (f.hold && f.turn > 1 && addFoe(run, f.more[f.spawned % f.more.length], {}, events)) f.spawned++;
  for (const id of pids(run)) {
    const q = f.pieces[id];
    q.acted = false;
    delete q.done; delete q.twice; delete q.repeated; delete q.dodged; delete q.wept;
    q.from = q.row;
    for (const k in q.cds) if (q.cds[k] > 0) rests(run, id, k, q.cds[k] - 1);
    delete q.st.hidden; delete q.st.thorns; delete q.st.taunt;
  }
  f.echo = null;
  if (f.everybody) { delete f.everybody; for (const id of free(run)) strung(run, id, events); }
  if (has(run, "splinter2") && f.turn % D.TROPHY_N.wardEvery === 0 && free(run).length) { const low = free(run).reduce((a, id) => (run.pieces[id].hp < run.pieces[a].hp ? id : a)); status(run, low, "ward", 1, events); }
  for (const id of free(run)) {
    const x = D.HABITS[run.pieces[id].passive];
    if (x?.guard) guardUp(run, id, x.guard, events);
    if (x?.thorns) status(run, id, "thorns", x.thorns, events, true);
  }
  if (f.pieces.priest && posted(run, "priest")) for (const id of piecesIn(run, "front")) guardUp(run, id, D.POST.priest, events);
  if (f.fallen && relic(run, "veil")) for (const id of free(run)) guardUp(run, id, D.RELIC_N.veil, events);
  for (const e of [...f.foes]) {
    e.flags.shy = false;
    e.flags.aimed = false;
    if (e.flags.turns) { delete e.flags.turns; delete e.flags.touched; status(run, e.key, "backwards", 1, events, true); }
    if (e.flags.vow) { f.vow = { of: e.flags.vow, by: e.key }; delete e.flags.vow; status(run, e.key, D.VOWS[f.vow.of][0], 1, events, true); }
    if (f.turn >= D.LATE) status(run, e.key, "sharp", D.LATE_SHARP, events);
    if (traitOf(e) === "ritual" && f.turn > 1) status(run, e.key, "sharp", D.TRAITS.ritual, events);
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
  tolls(run, events);
  for (const e of f.foes) planFoe(run, e);
  refresh(run);
  f.foes.forEach((e) => {
    e.hidden = toll(run, "eye") || (f.rule === "dark" && !e.flags.seen);
    delete e.flags.seen;
    events.push({ t: "plan", who: e.key, ...intentOf(run, e) });
  });
}

// ---------- statuses and damage ----------
function status(run, who, st, n, events, set = false) {
  const f = run.fight;
  const q = f.pieces[who] || foe(run, who);
  if (!q || (f.pieces[who] && (st === "cracked" || st === "dull") && has(run, "face"))) return;
  q.st[st] = set ? n : (q.st[st] || 0) + n;
  events.push({ t: "status", who, st, n: q.st[st] });
}
function guardUp(run, who, n, events) {
  const q = run.fight.pieces[who] || foe(run, who);
  if (!q || C.dry(run.pieces[who], "guard")) return;
  q.guard += Math.max(0, n);
  // stone keeps its Guard, but only so much of it
  if (q.type && traitOf(q) === "stone") q.guard = Math.min(q.guard, D.TRAITS.stoneMax);
  events.push({ t: "guard", who, n, guard: q.guard });
}

/** A blow (or rot) lands on an enemy, after all the multipliers. Returns HP lost. parts: {sum, mul} to be shown, for a blow of one of yours. */
export function hurtFoe(run, e, n, by, events, through = false, parts) {
  const f = run.fight;
  if (!e || e.hp <= 0 || !f.foes.includes(e)) return 0;
  if (f.pieces[by]) e.flags.seen = true;
  // the wrong way round: your hits do her good, and nothing else reaches her
  if (e.st.backwards) {
    if (!f.pieces[by]) return 0;
    const got = Math.min(e.max - e.hp, n);
    e.hp += got; e.flags.touched = true; e.flags.spill = 0;
    events.push({ t: "heal", who: e.key, by, n: got, hp: e.hp, wrong: true });
    return 0;
  }
  let blocked = 0;
  if (!through) { blocked = Math.min(e.guard, n); e.guard -= blocked; n -= blocked; }
  if (blocked) events.push({ t: "block", who: e.key, by, n: blocked, guard: e.guard, hp: e.hp });
  // Ward stops a blow (not thorns, splinters or rot), and only what got past the Guard
  if (n > 0 && parts && wardOff(e, e.key, by, events)) { e.flags.spill = 0; return 0; }
  // nobody goes home while she has one of yours
  const lost = Math.min(traitOf(e) === "hers" && pids(run).some((id) => f.pieces[id].hers) ? e.hp - 1 : e.hp, n);
  e.flags.spill = n - lost;
  e.hp -= lost;
  events.push({ t: "hit", who: e.key, by, n: lost, hp: e.hp, guard: e.guard, ...parts });
  const trait = traitOf(e);
  // counted even when she can't lose any more of it
  for (const id of pids(run)) { const h = f.pieces[id].hers; if (h?.by === e.key && (h.dmg += n) >= D.TRAITS.hersBreak) letGo(run, id, events); }
  if (f.captive && e.key === f.keeper && e.hp * 3 <= e.max * 2) freeCaptive(run, events);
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
    if (trait === "swallows" && f.pieces[by] && lost > (f.echo?.n || 0)) f.echo = { pid: by, n: lost };
    for (const id of pids(run)) {
      const q = f.pieces[id];
      if (q.swallowed && trait === "swallows") {
        q.swallowed.dmg += lost;
        if (q.swallowed.dmg >= D.TRAITS.swallowBreak) release(run, id, events);
      }
    }
  }
  if (e.hp <= 0) { killFoe(run, e, events); return lost; }
  if (lost > 0 && e.brk) {
    e.brk = Math.max(0, e.brk - lost);
    if (!e.brk) { delete e.brk; e.plan = [{ k: "wait" }]; events.push({ t: "broke", who: e.key }); }
    events.push({ t: "plan", who: e.key, ...intentOf(run, e) });
  }
  const half = e.hp * 2 <= e.max;
  if (half && trait === "hers" && !e.flags.half) {
    e.flags.half = true; e.flags.claps = true; f.everybody = true;
    status(run, e.key, "sharp", D.TRAITS.hersSharp, events);
    status(run, e.key, "ward", D.TRAITS.hersWard, events);
  }
  if (half && trait === "furious" && !e.flags.half) { e.flags.half = true; status(run, e.key, "sharp", D.TRAITS.furious, events); }
  if (half && trait === "gamekeeper" && !e.flags.half) { e.flags.half = true; for (const t of ["hare", "boar"]) planNew(run, addFoe(run, t, {}, events), events); }
  if (half && trait === "halo" && !e.flags.halo) { e.flags.halo = true; status(run, e.key, "sharp", D.TRAITS.haloSharp, events); status(run, e.key, "thorns", D.TRAITS.halo, events, true); }
  if (half && trait === "carver" && !e.flags.half) {
    e.flags.half = true;
    status(run, e.key, "sharp", D.TRAITS.carverSharp, events);
    for (const id of free(run)) status(run, id, "cracked", 2, events);
  }
  return lost;
}
/** One of yours is on her strings for your next turn. */
function strung(run, pid, events) {
  const q = run.fight.pieces[pid];
  if (q) status(run, pid, "strings", ownBlow(run, pid), events, true);
}
/** One that was hers is yours again. */
function letGo(run, pid, events) {
  const q = run.fight.pieces[pid];
  if (!q?.hers) return;
  delete q.hers; delete q.captive; delete q.st.hers;
  if (piecesRow(run.fight, q.row) > D.ROW_SIZE) q.row = other(q.row);
  events.push({ t: "freed", who: pid });
}
/** One of yours strikes one of yours, because somebody else says so. */
function turncoat(run, pid, n, events) {
  const f = run.fight, near = !C.headInfo(run.pieces[pid]).far, q = f.pieces[pid], mates = seen(run).filter((id) => id !== pid);
  // hers: like any of her own. On strings: from where it stands, and never past its own front row from behind
  const list = !near || !seen(run, "front").some((id) => id !== pid) ? mates : q.hers ? mates.filter((id) => f.pieces[id].row === "front") : q.row === "back" ? [] : mates;
  if (!list.length) { events.push({ t: "slack", who: pid }); return; }
  const t = q.hers ? pick(run, list) : list.reduce((a, b) => (run.pieces[b].hp > run.pieces[a].hp ? b : a));
  events.push({ t: "act", who: pid });
  hitPiece(run, { key: pid, type: "piece", pid, hp: 0, st: {}, flags: {} }, t, n, events);
}
function freeCaptive(run, events) {
  const f = run.fight;
  if (!f.captive) return;
  if (f.pieces[f.captive]) { delete f.pieces[f.captive].captive; events.push({ t: "freed", who: f.captive }); }
  f.captive = null;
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
  for (const id of pids(run)) { if (f.pieces[id].hers?.by === e.key) letGo(run, id, events); if (f.pieces[id].st.strings) { delete f.pieces[id].st.strings; events.push({ t: "status", who: id, st: "strings", n: 0 }); } }
  if (f.vow?.by === e.key) f.vow = null;
  if (has(run, "knife") && f.foes.length) for (const id of free(run)) status(run, id, "sharp", D.TROPHY_N.sharp, events);
  if (has(run, "flies")) for (const o of f.foes) if (!shielded(run, o)) status(run, o.key, "rot", (e.st.rot || 0) + D.KEEP_N.flies, events);
  if (f.pieces.headsman && posted(run, "headsman")) heal(run, "headsman", D.POST.headsman, events);
  if (e.flags.took) C.addButtons(run, 2 * e.flags.took, events);
  if (e.key === f.keeper) freeCaptive(run, events);
  // a pair on one string: the other raises it, if it is still up when their turn is over
  if (f.twins?.includes(e.key)) f.raise = { type: e.type, key: e.key };
  // a fairy ring falls into two small ones, unless the blow took a whole row
  if (traitOf(e) === "splits" && !f.wide) for (let i = 0; i < 2; i++) planNew(run, addFoe(run, "spore", { flags: { woke: true } }, events), events); // they have only just stood up: nothing yet, this turn
  for (const o of f.foes) if (traitOf(o) === "alone") status(run, o.key, "sharp", D.TRAITS.alone, events);
  if (traitOf(e) === "mourned") for (const o of f.foes) status(run, o.key, "sharp", D.TRAITS.mourned, events);
  if (traitOf(e) === "spills" && !has(run, "soap")) for (const id of free(run)) status(run, id, "rot", D.TRAITS.spills, events);
  if (traitOf(e) === "counts") endDoom(run, events);
  if (traitOf(e) === "swallows") for (const id of pids(run)) if (f.pieces[id].swallowed) release(run, id, events);
  // the one opposite gets up as something else
  const next = D.ENEMIES[e.type]?.next;
  if (next && e.type === "host2") {
    // to somebody who knows her name she makes an offer first; to anybody else this is the end of it
    if (run.named) { f.foes.length = 0; f.offer = true; events.push({ t: "offer" }); return; }
  } else if (next) { f.foes.length = 0; planNew(run, addFoe(run, next, {}, events), events); }
  emptied(run, events);
}
/** What she offers before she gets up for the last time. Refuse is missing once too much of you is gone. */
export const offers = (run) => (run.fight?.offer ? ["peace", "salvation", ...(C.cannotRefuse(run) ? [] : ["refuse"])] : []);
export function answer(run, id) {
  const f = run.fight, events = [];
  if (!offers(run).includes(id)) return events;
  delete f.offer;
  if (id === "salvation") { // you are put down with the others, there and then
    C.mark(run, "wins");
    run.fight = null; run.roll = null; run.pending = [];
    run.over = { won: true, ...C.lastly(run, "D") };
    events.push({ t: "over", won: true, ending: "D" });
    return events;
  }
  if (id === "peace") {
    run.peace = true;
    for (const pid of free(run)) { heal(run, pid, Math.ceil(run.pieces[pid].max * D.OFFER.heal), events); status(run, pid, "sharp", D.OFFER.sharp, events); }
  }
  planNew(run, addFoe(run, "host3", {}, events), events);
  return events;
}
/** [the wave that stands there, how many there are] */
export const waveAt = (f) => { const of = f.waveOf || f.waves.length + 1; return [of - f.waves.length, of]; };
/** Nothing of theirs is standing: the next group comes, or the fight is won. A hold is only won by waiting. */
function emptied(run, events) {
  const f = run.fight;
  if (f.foes.length) return;
  if (f.waves?.length) {
    const next = f.waves.shift(), [n, of] = waveAt(f);
    events.push({ t: "wave", n, of });
    for (const type of next) addFoe(run, type, {}, events);
  }
  else if (!f.hold) {
    f.over ||= "won"; // not when the last of yours fell first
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
  if (pid === "spear" && !f.nine) f.nine = true;
  else if (has(run, "hymnal") && !f.hymn) { f.hymn = true; f.pieces[pid].st.ward = (f.pieces[pid].st.ward || 0) + D.TROPHY_N.ward; }
  else if (relic(run, "tooth") && !f.tooth) f.tooth = true;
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
  if (lost > 0 && q.row === "front" && f.pieces.mourner && !f.pieces.mourner.wept && posted(run, "mourner")) {
    f.pieces.mourner.wept = true;
    status(run, "mourner", "sharp", D.POST.mourner, events);
  }
  if (p.hp <= 0) fall(run, pid, events);
  return lost;
}
function fall(run, pid, events) {
  const f = run.fight;
  if (f.doom?.pid === pid) { f.doom = null; f.doomWait = 1; }
  delete f.pieces[pid];
  f.fallen = true;
  C.losePiece(run, pid, "died", events);
  if (has(run, "moth")) for (const id of pids(run)) status(run, id, "sharp", 3, events);
  if (!free(run).length) {
    if (pids(run).length) { for (const id of pids(run)) { if (f.pieces[id].swallowed) release(run, id, events); letGo(run, id, events); } freeCaptive(run, events); }
    else {
      f.over = "lost";
      C.lose(run, events, f.types);
    }
  }
}

/** One Ward for one hit, on either side: true if it had any. q: whose it is, who: its id or key. */
function wardOff(q, who, by, events) {
  if (!(q.st.ward > 0)) return false;
  events.push({ t: "miss", who, by, why: "ward" });
  if (!--q.st.ward) delete q.st.ward;
  events.push({ t: "status", who, st: "ward", n: q.st.ward || 0 });
  return true;
}
/** An enemy hit on one piece: Sharp/Dull are in n already. */
function hitPiece(run, e, pid, n, events, m = {}) {
  const f = run.fight;
  if (f.over) return;
  const tank = seen(run).find((id) => f.pieces[id].st.taunt);
  if (tank && f.pieces[pid]?.row === "back") pid = tank;
  const q = f.pieces[pid], p = run.pieces[pid];
  if (!q || q.swallowed || q.captive) return;
  const by = e.key;
  if (q.st.hidden) { events.push({ t: "miss", who: pid, by }); return; }
  if (has(run, "milk") && !f.milk) { f.milk = true; events.push({ t: "miss", who: pid, by }); return; }
  if (pid === "gambler" && posted(run, pid)) { q.dodged = true; events.push({ t: "miss", who: pid, by }); return; }
  if (q.st.cracked) n *= D.CRACK;
  if (q.row === "front" && !f.wing && f.pieces.abbess && posted(run, "abbess")) { f.wing = true; n /= 2; }
  n = Math.ceil(n - 1e-9);
  if (relic(run, "tags")) n -= 2;
  // who stands in front, and what is tied to the back row
  if (covered(run, pid)) n -= (f.pieces.guard && there(run, "guard") && posted(run, "guard") ? D.POST.guard : 0) + (relic(run, "nightlight") ? D.RELIC_N.nightlight : 0);
  if (q.row === "back" && has(run, "thread")) n -= 2;
  if (has(run, "thimble") && p.hp <= D.KEEP_N.thimble) n = Math.ceil(n / 2);
  if (C.heir(run, "thimble") && !q.thimbled) { q.thimbled = true; n -= D.HEIR_N.thimble; }
  n = Math.max(1, n);
  const blocked = Math.min(q.guard, n);
  q.guard -= blocked;
  n -= blocked;
  if (blocked) events.push({ t: "block", who: pid, by, n: blocked, guard: q.guard, hp: p.hp });
  const thorns = (q.st.thorns || 0) + (has(run, "splinter") ? D.KEEP_N.splinter : 0) + (q.row === "front" && f.pieces.monk && posted(run, "monk") ? D.POST.monk : 0);
  // Ward takes what got past the Guard, and only that
  const warded = n > 0 && wardOff(q, pid, by, events);
  if (warded) n = 0;
  if (n > 0) hurtPiece(run, pid, n, by, events);
  // what comes with the blow, if it got through
  if (m.inf && n > 0 && !f.over && f.pieces[pid] && !(m.inf[0] === "rot" && has(run, "soap"))) status(run, pid, m.inf[0], m.inf[1], events);
  // the Hand takes a Button or two with every blow that arrives
  if (traitOf(e) === "thief" && !warded && run.buttons > 0) {
    const took = Math.min(run.buttons, D.TRAITS.steal);
    e.flags.took = (e.flags.took || 0) + took;
    C.addButtons(run, -took, events);
  }
  // the Drowned drag whoever they reach, or somebody behind, to the front
  if (traitOf(e) === "drags" && n > 0 && !f.over) {
    const back = seen(run, "back"), t = back.includes(pid) ? pid : back.length ? pick(run, back) : null;
    if (t) shove(run, t, "front", events, "drags", by);
  }
  // knocked over backwards, and whoever stood behind it is in front now
  if (m.push && n > 0) shove(run, pid, "back", events, "push", by);
  if (m.pull && n > 0) shove(run, pid, "front", events, "pull", by);
  if (m.lock && n > 0 && !f.over && f.pieces[pid]?.row === "front") status(run, pid, "nailed", Math.max(m.lock, q.st.nailed || 0), events, true);
  if (thorns && e.hp > 0) hurtFoe(run, e, thorns, pid, events);
}

/** Whom a move can reach: near blows only the first row with anybody in it. */
const reach = (run, m) => (m && m.k === "strike" && !m.far && seen(run, "front").length ? seen(run, "front") : seen(run));
function aimAt(run, e, m) {
  const list = reach(run, m);
  if (!list.length) return m?.k === "strike" && free(run).length ? pick(run, free(run)) : null; // all of them Hidden: it strikes, and hits nothing
  if (traitOf(e) === "weakest") return list.reduce((a, b) => (run.pieces[b].hp < run.pieces[a].hp ? b : a));
  if (traitOf(e) === "seesBack") {
    const back = list.filter((id) => run.fight.pieces[id].row === "back");
    if (back.length) return pick(run, back);
  }
  return pick(run, list);
}

function foeMove(run, e, m, events, ctx) {
  const f = run.fight;
  const all = m.others ? f.foes.filter((o) => o !== e) : m.all ? [...f.foes] : [e];
  switch (m.k) {
    case "strike": {
      // from behind its own it has to come forward first, and most have no time for more than that
      if (!m.far && foeCovered(run, e)) {
        if (inRow(run, "front").length >= D.ROW_SIZE) return;
        foeRow(run, e, "front", events, "step");
        if (!strong(e)) return;
      }
      for (let i = 0; i < (m.x || 1); i++) {
        if (e.hp <= 0 || f.over) return;
        let t = ctx.aim || (m.aim && m.aim[i]);
        if (!t || !f.pieces[t] || f.pieces[t].swallowed || !reach(run, m).includes(t)) t = aimAt(run, e, m);
        if (t) hitPiece(run, e, t, m.n, events, m);
      }
      if (traitOf(e) === "swoops" && f.foes.includes(e) && !f.over && inRow(run, other(e.row)).length < D.ROW_SIZE) foeRow(run, e, other(e.row), events, "swoops");
      break;
    }
    case "all": case "crowd": for (const id of seen(run)) if (e.hp > 0) hitPiece(run, e, id, m.n, events, m); break;
    case "snare": {
      const list = seen(run, m.row);
      if (list.length) { for (const id of list) if (e.hp > 0) hitPiece(run, e, id, m.n, events); break; }
      events.push({ t: "snared", who: e.key });
      status(run, e.key, "cracked", 3, events); // one of them goes with this turn
      hurtFoe(run, e, D.TRAITS.snareHurt, "snare", events, true);
      break;
    }
    case "vow": e.flags.vow = m.of; break;
    case "backwards": e.flags.turns = true; break;
    case "strings": {
      const list = seen(run);
      if (list.length > 1) strung(run, pick(run, list), events);
      else if (list.length) hitPiece(run, e, list[0], Math.round(D.TRAITS.hersAlone / 2), events);
      break;
    }
    case "possess": {
      const list = seen(run);
      if (list.length > 1 && !pids(run).some((id) => f.pieces[id].hers)) {
        const t = pick(run, list), q = f.pieces[t], n = list.length > 2 ? D.TRAITS.hersTurns : 1;
        q.captive = true; q.hers = { by: e.key, dmg: 0, blow: ownBlow(run, t), fresh: true }; q.st.hers = n;
        delete q.st.strings;
        events.push({ t: "possess", who: t, by: e.key, n });
      } else if (list.length) hitPiece(run, e, aimAt(run, e), D.TRAITS.hersAlone, events);
      break;
    }
    case "break": killFoe(run, e, events); break;
    case "row": for (const id of seen(run, m.row)) if (e.hp > 0) hitPiece(run, e, id, m.n, events); break;
    case "guard": for (const o of all) guardUp(run, o.key, m.n, events); break;
    case "sharp": for (const o of all) status(run, o.key, "sharp", m.n, events); break;
    case "mend":
      for (const o of all) {
        const before = o.hp;
        o.hp = Math.min(o.max, o.hp + m.n);
        events.push({ t: "heal", who: o.key, by: e.key, n: o.hp - before, hp: o.hp });
      }
      break;
    case "wall": status(run, e.key, "wall", 1, events, true); break;
    case "ward": for (const o of all) status(run, o.key, "ward", Math.max(m.n, o.st.ward || 0), events, true); break;
    case "wind": e.flags.wound = m.n; break;
    case "curse": {
      if (m.st === "rot" && has(run, "soap")) break;
      const list = m.all ? seen(run) : [aimAt(run, e)].filter(Boolean);
      for (const id of list) status(run, id, m.st, m.n, events);
      break;
    }
    case "strip": {
      let had = 0;
      for (const id of seen(run)) {
        const q = f.pieces[id], gone = m.guard ? [] : D.STRIPS.filter((k) => q.st[k]);
        if (!gone.length && !(m.guard && q.guard)) continue;
        events.push({ t: "strip", who: id, by: e.key });
        had += q.st.sharp && !m.guard ? q.st.sharp : 0;
        for (const k of gone) { delete q.st[k]; events.push({ t: "status", who: id, st: k, n: 0 }); }
        if (m.guard) { q.guard = 0; events.push({ t: "guard", who: id, n: 0, guard: 0 }); }
      }
      if (m.take && had) { status(run, e.key, "sharp", Math.min(m.take, had), events); refresh(run); }
      break;
    }
    case "hold": { const t = aimAt(run, e); if (t) status(run, t, "held", 1, events, true); break; }
    case "call": planNew(run, addFoe(run, m.id, {}, events), events); break;
    case "turn":
      for (const id of seen(run)) {
        const q = f.pieces[id];
        if (stiff(run, id)) continue;
        q.row = other(q.row);
        events.push({ t: "row", who: id, row: q.row, why: "turn" });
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
      const list = seen(run);
      if (list.length > 1 && !pids(run).some((id) => f.pieces[id].swallowed)) {
        const t = pick(run, list);
        f.pieces[t].swallowed = { dmg: 0 };
        events.push({ t: "swallow", who: t, by: e.key });
      } else if (list.length) hitPiece(run, e, aimAt(run, e), D.TRAITS.swallowAlone, events);
      break;
    }
    case "set": {
      const gone = Object.values(run.pieces).filter((p) => ["dead", "fed", "sold"].includes(p.status) && !run.raised.includes(p.id));
      let added;
      if (gone.length) {
        const p = pick(run, gone), hp = Math.ceil(p.max / 2);
        added = addFoe(run, "piece", { pid: p.id, hp, max: hp }, events);
        if (added) run.raised.push(p.id);
      } else if (seen(run).length > 1 && !f.foes.some((o) => o.flags.copy)) {
        // nobody is missing: he makes one after whoever strikes hardest
        const t = seen(run).reduce((a, b) => (ownBlow(run, b) > ownBlow(run, a) ? b : a)), hp = Math.ceil(run.pieces[t].max * D.TRAITS.copyHp);
        added = addFoe(run, "piece", { pid: t, hp, max: hp, flags: { copy: true } }, events);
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
  if (!f || f.over || f.offer) return events;
  run.roll = null;
  f.queue = [];
  f.ringing = false;
  // your side's turn ends
  if (has(run, "chalice")) for (const e of [...f.foes]) if (e.st.rot || e.st.cracked || e.st.dull) hurtFoe(run, e, D.TROPHY_N.chalice, "chalice", events);
  if (f.over) return events;
  // whoever is on strings does as it is made to, when the others are done
  for (const id of pids(run)) {
    const q = f.pieces[id], n = q?.st.strings;
    if (!n) continue;
    if (!q.st.held && !q.swallowed && !q.captive) turncoat(run, id, n, events);
    if (f.pieces[id]) { delete f.pieces[id].st.strings; events.push({ t: "status", who: id, st: "strings", n: 0 }); }
    if (f.over) return events;
  }
  if (f.vow) {
    const e = foe(run, f.vow.by), broken = f.vow.broken;
    if (e) { const st = D.VOWS[f.vow.of][0]; delete e.st[st]; events.push({ t: "status", who: e.key, st, n: 0 }); }
    f.vow = null;
    if (e && !broken) { events.push({ t: "kept", who: e.key }); hurtFoe(run, e, D.TRAITS.vowKept, "vow", events, true); if (f.over) return events; }
  }
  for (const e of f.foes) if (e.st.backwards) {
    delete e.st.backwards;
    events.push({ t: "status", who: e.key, st: "backwards", n: 0 });
    if (!e.flags.touched) { events.push({ t: "sulks", who: e.key }); status(run, e.key, "cracked", D.TRAITS.sulk + 1, events); } // one of them goes with this turn
  }
  if (relic(run, "shoe") && f.turn <= D.SHOE_TURNS) for (const id of free(run)) heal(run, id, D.RELIC_N.shoe, events);
  for (const id of [...pids(run)]) {
    const q = f.pieces[id];
    if (!q) continue;
    delete q.st.held;
    for (const k of ["cracked", "dull", "nailed"]) if (q.st[k] && --q.st[k] <= 0) delete q.st[k];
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
    delete e.st.thorns; delete e.st.wall;
  }
  const order = [...inRow(run, "front"), ...inRow(run, "back")];
  for (const q of Object.values(f.pieces)) if (!has(run, "wedge") && !has(run, "swallowed")) q.guardOld = q.guard;
  for (const e of order) {
    if (f.over) return events;
    if (!f.foes.includes(e)) continue;
    if (e.st.held && !D.ENEMIES[e.type]?.boss) { delete e.st.held; if (e.plan.some((m) => m.k === "wind")) e.step--; events.push({ t: "skip", who: e.key }); continue; }
    // the Angel does not move while it is looked at
    if (traitOf(e) === "watched" && e.flags.aimed && f.turn < D.LATE) { events.push({ t: "skip", who: e.key, why: "watched" }); continue; }
    if (!e.plan.length) continue;
    refresh(run);
    events.push({ t: "act", who: e.key, all: e.plan.some((m) => m.k === "all") });
    const ctx = {};
    if (f.echo && traitOf(e) === "swallows") { const { pid, n } = f.echo; f.echo = null; if (f.pieces[pid]) { events.push({ t: "echo", who: e.key }); hitPiece(run, e, pid, Math.ceil(n * D.TRAITS.echo), events); if (f.over) return events; } }
    for (const m of e.plan) {
      if (f.over || !f.foes.includes(e)) break;
      foeMove(run, e, m, events, ctx);
    }
    delete e.st.held;
  }
  if (f.over) return events;
  // those that are hers, and the turn they have left with her
  for (const id of pids(run)) {
    const q = f.pieces[id];
    if (!q?.hers) continue;
    if (q.hers.fresh) { delete q.hers.fresh; continue; }
    turncoat(run, id, q.hers.blow, events);
    if (f.over) return events;
    if (!f.pieces[id]?.hers) continue;
    if (--q.st.hers <= 0) letGo(run, id, events); else events.push({ t: "status", who: id, st: "hers", n: q.st.hers });
  }
  for (const e of [...f.foes]) {
    delete e.st.loose;
    for (const k of ["cracked", "dull"]) if (e.st[k] && --e.st[k] <= 0) delete e.st[k];
    if (e.st.rot && f.foes.includes(e)) {
      const n = e.st.rot;
      if (--e.st.rot <= 0) delete e.st.rot;
      hurtFoe(run, e, n * (has(run, "fourth") ? 2 : 1), "rot", events, true);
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
  // the Hand is gone with what it took
  for (const e of [...f.foes]) if (traitOf(e) === "thief" && f.turn >= D.TRAITS.thiefTurns) {
    f.foes = f.foes.filter((x) => x !== e);
    events.push({ t: "flee", who: e.key });
    emptied(run, events);
  }
  if (f.over) return events;
  if (f.raise && f.turn < D.LATE && f.foes.some((e) => f.twins.includes(e.key))) { // late on, the string has burnt through
    const raised = addFoe(run, f.raise.type, {}, events);
    if (raised) {
      raised.hp = Math.ceil(raised.max * D.TRAITS.twinHp);
      f.twins[f.twins.indexOf(f.raise.key)] = raised.key;
      events[events.length - 1].hp = raised.hp;
    }
    f.raise = null;
  }
  if (f.hold && f.turn >= f.hold) {
    for (const e of f.foes) events.push({ t: "flee", who: e.key });
    f.foes = [];
    f.over ||= "won"; // not when the last of yours fell first
    events.push({ t: "won" });
    return events;
  }
  for (const [id, q] of Object.entries(f.pieces)) {
    if (q.stay) { delete q.stay; delete q.guardOld; events.push({ t: "guard", who: id, n: 0, guard: q.guard }); continue; }
    q.guard = has(run, "swallowed") ? Math.floor(q.guard / 2) : has(run, "wedge") ? Math.floor(q.guard * D.KEEP_N.wedge) : 0;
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
  return !!q && !f.over && !f.ringing && !q.swallowed && !q.captive && !stiff(run, pid) && ((!q.st.held && !q.st.nailed) || has(run, "hinge"));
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

function anyBonus(run, pid) {
  const f = run.fight, p = run.pieces[pid];
  return p.roll + (relic(run, "eye") ? D.RELIC_N.eye : 0) + (run.dayPiece === pid ? D.RELIC_N.day : 0) + (has(run, "ribbon") && free(run).length >= 3 ? 1 : 0)
    + (has(run, "bookmark") && f.turn === 1 ? 2 : 0) + (f.kind === "boss" ? run.perks.roll : 0);
}
const guardExtra = (run) => up(run, "guard") + (has(run, "leg") ? 2 : 0) + (has(run, "swallowed") ? D.TROPHY_N.stone : 0);
/** What an action is for, as far as the rows care. */
const kindOf = (id, skill) => (id === "attack" ? "dmg" : id === "guard" ? "guard" : skill.ops.some((o) => o.dmg) ? "dmg" : skill.ops.some((o) => o.guard === "roll") ? "guard" : skill.ops.some((o) => o.heal) ? "heal" : skill.ops.some((o) => o.st === "rot") ? "rot" : "");
/** What the row it stands in adds, and the statue's own rule there: [[what, n]]. */
function rowParts(run, pid, kind) {
  const q = run.fight.pieces[pid], out = [], own = posted(run, pid), both = pid === "you", name = D.ROLES[pid].name;
  if (kind === "dmg" && (q.row === "front" || both)) out.push(["In front", D.ROW.front]);
  if ((kind === "guard" || kind === "heal") && (q.row === "back" || both)) out.push(["Behind", D.ROW.back]);
  if (own && pid === "wizard" && kind) out.push([name, D.POST.wizard * piecesIn(run, "front").length]);
  if (own && kind === "dmg" && ["brute", "knight", "soldier"].includes(pid)) out.push([name, D.POST[pid]]);
  if (own && pid === "minstrel" && kind) out.push([name, D.POST.minstrel]);
  if (kind === "dmg" && pid !== "chieftain" && run.fight.pieces.chieftain && posted(run, "chieftain")) out.push([D.ROLES.chieftain.name, D.POST.chieftain]);
  if (own && kind === "rot" && pid === "doctor") out.push([name, D.POST.doctor]);
  return out;
}
/** What its own way of striking adds because of when it acts, or how the others are. */
function basicPart(run, pid) {
  const f = run.fight, b = C.basicOf(run.pieces[pid]), q = f.pieces[pid], went = f.went || [];
  if (b.grief) return b.grief * free(run).filter((id) => run.pieces[id].hp * 2 < run.pieces[id].max).length;
  if (!b.order) return 0;
  if (b.order === "moved") return q.from !== q.row ? b.n : 0;
  const i = f.queue.findIndex((o) => o.pid === pid), now = f.ringing && run.roll?.kind === "fight" && run.roll.pid !== pid ? 1 : 0;
  const at = i < 0 ? (f.ringing ? 0 : f.queue.length) : i, before = went.length + now + at;
  if (b.order === "last") return i < 0 ? (f.ringing && f.queue.length ? 0 : b.n) : i === f.queue.length - 1 ? b.n : 0;
  if (b.order === "first") return before ? 0 : b.n;
  if (b.order === "beat") return Math.min(b.max, b.n * before);
  const prev = at > 0 ? f.queue[at - 1].id : now ? run.roll.id : went[went.length - 1];
  return prev === "attack" ? b.n : 0;
}
/** What it adds against this one: [[icon, "+4"]] and the number, for each hit. Only for the plain Attack. */
export function foeBonus(run, pid, key) {
  const b = C.basicOf(run.pieces[pid]), e = foe(run, key);
  const n = e && b.vs?.some((k) => (k === "low" ? e.hp * 2 < e.max : e.st[k] > 0)) ? b.n : 0, mul = n ? [[b.icon, "+" + n]] : [];
  // and what has been put on it that grows with something
  const x = D.EDGES[run.pieces[pid].edge], grown = e && x?.most ? Math.ceil(Math.min(x.most, (x.rotted || 0) * (e.st.rot || 0) + Math.floor((x.guarded || 0) * run.fight.pieces[pid].guard)) / (b.shots || 1)) : 0;
  if (grown) mul.push([x.icon, "+" + grown]);
  return { n: n + grown, mul };
}
/** What a blow of a skill adds against this one, for what is there already: before anything is multiplied. guard: how much of it the piece has. */
export function opMore(run, pid, op, e, guard = run.fight.pieces[pid].guard) {
  return (op.missing ? Math.min(op.most, Math.ceil((e.max - e.hp) * op.missing)) : 0) + (op.ownGuard ? guard : 0) + (op.rotted || 0) * (e.st.rot || 0);
}
/** A skill with a number that isn't a long rest: what the relics for skills are about. */
const counts = (id) => !!D.SKILLS[id] && !D.SKILLS[id].slow && needsDie(id, D.SKILLS[id]);
/** The first skill with a number in this fight, as far as is known by now. */
const firstSkill = (run, pid) => { const f = run.fight, i = f.queue.findIndex((o) => o.pid === pid); return !f.skilled && !(i < 0 ? f.queue : f.queue.slice(0, i)).some((o) => counts(o.id)) && !(run.roll?.kind === "fight" && run.roll.pid !== pid && counts(run.roll.id)); };
/** What the base number of Attack or Guard is made of: [[what, n]], nothing that adds nothing. */
export function baseParts(run, pid, id) {
  const f = run.fight, p = run.pieces[pid], q = f.pieces[pid];
  const out = [];
  const add = (what, n) => { if (n) out.push([what, n]); };
  if (id === "attack") {
    add("Head", C.headInfo(p).atk);
    add("Carved", p.atk);
    add(C.basicOf(p).name, basicPart(run, pid));
    if (D.EDGES[p.edge]?.atk) add(D.EDGES[p.edge].name, D.EDGES[p.edge].atk);
    add("Practice", up(run, "atk"));
    if (f.turn === 1) add(D.SMALL.top.name, C.small(run, "top"));
    if (relic(run, "cap")) add(D.RELICS.cap.name, D.RELIC_N.cap);
    if (relic(run, "organ") && f.turn % 3 === 0) add(D.RELICS.organ.name, D.RELIC_N.organ);
    if (has(run, "nail") && q.row === "front") add(D.KEEPSAKES.nail.name, 2);
    if (has(run, "keyhole") && q.row === "back") add(D.KEEPSAKES.keyhole.name, 2);
    if (has(run, "button") && piecesIn(run, q.row).length === 1) add(D.KEEPSAKES.button.name, 3);
  } else {
    add("Itself", D.ROLES[pid].guard);
    add("Carved", p.guard);
    add("Flinching", up(run, "guard"));
    if (has(run, "leg")) add(D.KEEPSAKES.leg.name, 2);
    if (has(run, "swallowed")) add(D.TROPHIES.swallowed.name, D.TROPHY_N.stone);
  }
  for (const [what, n] of rowParts(run, pid, id === "attack" ? "dmg" : "guard")) add(what, n);
  add("Given", p.roll);
  add(D.STATUS.steady.name, q.st.steady || 0);
  if (relic(run, "eye")) add(D.RELICS.eye.name, D.RELIC_N.eye);
  if (run.dayPiece === pid) add(D.RELICS.day.name, D.RELIC_N.day);
  if (has(run, "ribbon") && free(run).length >= 3) add(D.KEEPSAKES.ribbon.name, 1);
  if (has(run, "bookmark") && f.turn === 1) add(D.KEEPSAKES.bookmark.name, 2);
  if (f.kind === "boss") add("The house", run.perks.roll);
  return out;
}
/** The base number: everything added to the die for an action. */
function bonusFor(run, pid, id, skill) {
  const p = run.pieces[pid];
  if (id === "attack" || id === "guard") return baseParts(run, pid, id).reduce((a, x) => a + x[1], 0);
  let n = anyBonus(run, pid) + (run.fight.pieces[pid].st.steady || 0) + (skill.base || 0) + rowParts(run, pid, kindOf(id, skill)).reduce((a, x) => a + x[1], 0);
  if (!skill.slow) n += (has(run, "whistle") || relic(run, "whistle") ? 2 : 0) + (relic(run, "finger") ? 2 : 0) + (has(run, "reliquary") ? D.TROPHY_N.skill : 0) + (run.fight.pieces[pid].next || 0) + (firstSkill(run, pid) ? (C.heir(run, "watch") ? 5 : 0) + (has(run, "bell") ? D.KEEP_N.bell : 0) + C.small(run, "cushion") : 0);
  if (skill.ops.some((o) => o.dmg)) n += p.atk;
  else if (skill.ops.some((o) => o.guard === "roll")) n += p.guard + guardExtra(run);
  // what heals also gets whatever makes healing stronger, so that the sum on the order is what arrives
  if (skill.ops.some((o) => o.heal === "roll")) n += C.healBonus(run);
  return n;
}
function doubles(run, pid, id) {
  const q = run.fight.pieces[pid];
  return (q.st.focus ? 2 : 1) * (id === "attack" && ((relic(run, "inhaler") && !q.attacked) || (has(run, "horn") && run.fight.turn === 1)) ? 2 : 1);
}
const needsDie = (id, skill) => id === "attack" || id === "guard" || skill.ops.some((o) => o.dmg || o.guard === "roll" || o.heal === "roll" || o.n === "roll");
/** The heirloom die that goes with this action: {die, value, from} or null. */
function extraDie(run, id, skill) {
  const from = id === "attack" || skill?.ops.some((o) => o.dmg) ? "milktooth" : id === "guard" || skill?.ops.some((o) => o.guard === "roll") ? "knuckle" : null;
  const x = from && run.fight.extra[from];
  return x ? { ...x, from } : null;
}
/**
 * The sum of an action: (die + base + extra) x mult, and Sharp on top of each blow. shown: what the turn's die shows.
 * die: what it counts as for this piece; face: what it shows. null die: nothing is added up.
 */
function terms(run, pid, id, skill, shown = run.fight.die, dice = 0) {
  const need = needsDie(id, skill);
  const face = need ? shown : null;
  const die = need && C.headInfo(run.pieces[pid]).lucky ? (face === 6 ? 12 : face === 1 ? 0 : face) : face;
  const more = need ? extraDie(run, id, skill) : null, x = more && { ...more, value: more.value ?? (dice < 0 ? 1 : more.die) };
  const base = need ? bonusFor(run, pid, id, skill) : 0, mult = need ? doubles(run, pid, id) : 1;
  const value = need ? Math.max(0, die + base + (x?.value || 0)) * mult : 0;
  const sharp = id === "attack" || skill?.ops.some((o) => o.dmg) ? run.fight.pieces[pid].st.sharp || 0 : 0;
  return { base, die, face, extra: x?.value || 0, mult, sharp, value, x };
}

export function targetsFor(run, pid, actionId) {
  const f = run.fight, q = f?.pieces[pid];
  if (!q) return [];
  const skill = actionId !== "attack" && actionId !== "guard" ? D.SKILLS[actionId] : null;
  if (actionId === "guard") return [];
  const open = f.foes.filter((e) => !shielded(run, e));
  // by hand: not over the shoulders of whoever stands in front
  const near = reachOf(run, pid, actionId, skill) === "near";
  if (near && covered(run, pid)) return [];
  if (actionId === "attack" || skill.target === "enemy") return open.filter((e) => !near || !foeCovered(run, e)).map((e) => e.key);
  if (skill.target === "enemyRow") return ["front", "back"].filter((row) => open.some((e) => e.row === row) && !(near && row === "back" && inRow(run, "front").length));
  if (skill.target === "ally") {
    const again = skill.ops.some((o) => o.again);
    return free(run).filter((id) => !again || (id !== pid && !f.pieces[id].st.held));
  }
  return [];
}

/**
 * [{id, name, icon, cd, left, ready, target, needs, known, base, die, extra, extraDie, mult, sharp, value, min, max, slow, why}]
 * needs: a die is added. known: it has been thrown, and value is exact (min = max); before that value is the middle of the two.
 */
export function actionsFor(run, pid) {
  const f = run.fight, q = f?.pieces[pid];
  if (!q) return [];
  const blocked = f.over ? "It's over." : f.ringing ? D.TEXT.rung : q.hers ? D.TEXT.hers : q.captive ? D.TEXT.captive : q.swallowed ? D.TEXT.swallowed : q.st.strings ? D.TEXT.strings : q.st.held ? "Held." : "";
  const mk = (id, name, icon, cd, left, target, skill) => {
    const needs = needsDie(id, skill), known = f.die !== null;
    const { x, face, ...t } = terms(run, pid, id, skill), all = (n, way) => (needs ? ((q) => q.value + q.sharp)(terms(run, pid, id, skill, n, way)) : 0);
    const min = known ? all(f.die, 0) : all(C.lowest(run), -1), max = known ? min : all(6, 1), value = (min + max) / 2;
    if (!known) t.die = null;
    const kind = id === "attack" || id === "guard" ? id : "skill";
    let why = blocked || (C.dry(run.pieces[pid], kind) ? D.BREWS[run.pieces[pid].brew.id].why : "") || (left > 0 ? `Ready in ${left}.` : "");
    const reach = reachOf(run, pid, id, skill);
    if (!why && covered(run, pid) && reach === "near") why = "It strikes up close. Move it to the front row.";
    if (!why && target !== "none" && !targetsFor(run, pid, id).length) why = "Nothing to aim at.";
    if (!why && skill && target === "none") {
      if (skill.ops.some((o) => o.to === "front") && !piecesIn(run, "front").length) why = "Nobody stands in front.";
      else if (skill.ops.some((o) => o.to === "back") && !inRow(run, "back").length) why = "Nobody stands behind them.";
    }
    return { id, name, icon, cd, left, reach, ready: !why, target, needs, known, ...t, extraDie: x?.die || 0, value, min, max, slow: !!skill?.slow, why };
  };
  const b = C.basicOf(run.pieces[pid]);
  const list = [
    mk("attack", b.name, b.icon, 0, 0, "enemy", null),
    mk("guard", C.guardOf(run.pieces[pid])?.name || "Guard", C.guardOf(run.pieces[pid])?.icon || "shield", 0, 0, "none", null),
  ];
  for (const s of C.skillsOf(run.pieces[pid])) {
    const def = C.skillDef(s.id, s.up, s.mod);
    list.push(mk(s.id, def.name, def.icon, C.cdOf(run, def), q.cds[s.id] || 0, def.target, def));
  }
  return list;
}

// ---------- orders, then the bell ----------
const skillFor = (run, pid, id) => {
  if (id === "attack" || id === "guard") return null;
  return C.defOf(run.pieces[pid], id);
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
  remirror(run);
  return true;
}
/** The Neighbour's plan follows your orders as they are given. */
function remirror(run) {
  for (const e of run.fight.foes) if (e.flags.copy && e.plan.length) copyPlan(run, e);
  for (const e of run.fight.foes) if (traitOf(e) === "mirror" && e.plan.length && !(e.flags.sleep > 0)) mirrorPlan(run, e);
  refresh(run);
}
export function clearOrder(run, pid) {
  const f = run.fight;
  if (!f || f.ringing || !f.queue.some((o) => o.pid === pid)) return false;
  f.queue = f.queue.filter((o) => o.pid !== pid);
  remirror(run);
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
  const events = [];
  if (has(run, "rod")) for (const id of piecesIn(run, "front")) if (f.pieces[id].from === "back") guardUp(run, id, D.KEEP_N.rod, events);
  if (C.small(run, "horn")) for (const id of piecesIn(run, "front")) if (f.pieces[id].from === "back") guardUp(run, id, C.small(run, "horn"), events);
  // without your voice, one of them may not have heard its order
  if (f.queue.length && toll(run, "voice")) {
    const { pid } = pick(run, f.queue);
    f.queue = f.queue.filter((o) => o.pid !== pid);
    events.push({ t: "toll", id: "voice", who: pid });
  }
  return events;
}
/** The one throw of the turn, for everybody's orders. Events: {t:"throw", die, extra:[{die,value}]}; none if it lies already. */
export function throwTurn(run) {
  const f = run.fight;
  if (!f || !f.ringing || f.over || f.die !== null) return [];
  f.die = C.rollDie(run);
  for (const x of Object.values(f.extra)) x.value = 1 + randInt(run, x.die);
  return [{ t: "throw", die: f.die, extra: Object.values(f.extra) }];
}
/** Whoever or whatever row this order was for has died since. */
const targetDead = (run, target) => { const f = run.fight; return target in D.ROW ? !f.foes.some((e) => e.row === target) : !f.foes.some((e) => e.key === target) && !f.pieces[target]; };
/** Another target when the chosen one still stands but can't be reached any more. */
function retarget(run, pid, id, legal) {
  if (!legal.length) return null;
  const skill = skillFor(run, pid, id);
  if (skill?.target === "ally") return legal.includes(pid) ? pid : null;
  if (skill?.target === "enemyRow") return legal[0];
  return legal.reduce((a, b) => (foe(run, b).hp < foe(run, a).hp ? b : a));
}
/** While ringing: takes the next order, with the turn's die. run.roll, or null when nothing is left. An order whose target has died is lost: {t:"lost", who, id} in events. */
export function nextOrder(run, events = []) {
  const f = run.fight;
  if (!f || !f.ringing || f.over || f.offer) return null;
  if (run.roll?.kind === "fight") return run.roll;
  if (f.queue.length) throwTurn(run);
  while (f.queue.length) {
    const o = f.queue.shift(), q = f.pieces[o.pid];
    if (!q || q.swallowed || q.captive || q.st.held || q.st.strings) continue;
    const skill = skillFor(run, o.pid, o.id);
    let target = o.target;
    if (target !== null) {
      if (targetDead(run, target)) { if (!o.rep) events.push({ t: "lost", who: o.pid, id: o.id }); continue; }
      const legal = targetsFor(run, o.pid, o.id);
      if (!legal.includes(target)) target = retarget(run, o.pid, o.id, legal);
      if (target === null) continue;
    }
    // without your little finger, the die may slip for this one
    const low = C.lowest(run), slip = !o.rep && needsDie(o.id, skill) && f.die > low && toll(run, "finger");
    const { x: bonus, face: die, value, ...parts } = terms(run, o.pid, o.id, skill, slip ? low : f.die);
    return (run.roll = { kind: "fight", pid: o.pid, id: o.id, target, die, value, bonus, parts, ...(o.rep && { rep: true }), ...(slip && { slip: true }) });
  }
  return null;
}

/** A free knock: throws the BOARD die again. A die in a fight stands. Returns run.roll or null. */
/** free: the first one of all, which shows how it is done. It costs nothing, and it does change the number. */
export function knock(run, free) {
  const r = run.roll;
  if (!r || r.kind !== "board" || run.fight || (run.knocks <= 0 && !free) || run.over) return null;
  if (!free) run.knocks--;
  run.stats.knocks++;
  if (r.fixed) return r; // from the last camp it always comes up the same
  const was = r.die;
  do r.die = C.rollDie(run); while (free && r.die === was);
  r.value = r.die;
  return r;
}

/** A status is gone. */
function unset(run, e, st, events) {
  if (!e.st[st]) return;
  delete e.st[st];
  events.push({ t: "status", who: e.key, st, n: 0 });
}
/** Your blow on an enemy. */
function strike(run, pid, e, value, events, more) {
  const q = run.fight.pieces[pid];
  if (!q || !e || !run.fight.foes.includes(e) || shielded(run, e)) return 0;
  let n = value + (q.st.sharp || 0) + (more?.n || 0);
  const mul = [...(more?.mul || [])];
  if (pid === "hunter" && e.row === "back" && posted(run, pid)) { n += D.POST.hunter; mul.push(["target", "+" + D.POST.hunter]); }
  if (e.st.loose) { n += e.st.loose; mul.push(["split", "+" + e.st.loose]); }
  if (q.st.dull) { n *= D.DULL; mul.push(["dull", "×⅔"]); }
  if (e.st.cracked) { n *= D.CRACK; mul.push(["cracked", "×1.5"]); }
  if (traitOf(e) === "shy" && !e.flags.shy) { e.flags.shy = true; n *= 0.5; mul.push(["hide", "×½"]); }
  const thorns = e.st.thorns || 0, ward = e.st.ward || 0;
  const lost = hurtFoe(run, e, Math.ceil(n - 1e-9), pid, events, false, { mul });
  const kill = D.HABITS[run.pieces[pid].passive]?.kill;
  if (kill && !run.fight.foes.includes(e) && !run.fight.over && run.fight.pieces[pid]) status(run, pid, "sharp", kill, events);
  if (D.BACK[run.pieces[pid].back]?.rot && e.hp > 0 && (e.st.ward || 0) >= ward) status(run, e.key, "rot", D.BACK[run.pieces[pid].back].rot, events);
  if (thorns && run.fight.pieces[pid]) {
    const blocked = Math.min(q.guard, thorns);
    q.guard -= blocked;
    if (blocked) events.push({ t: "block", who: pid, by: e.key, n: blocked, guard: q.guard, hp: run.pieces[pid].hp });
    if (thorns > blocked) hurtPiece(run, pid, thorns - blocked, e.key, events);
  }
  if (traitOf(e) === "angry" && lost > 0 && e.hp > 0) { status(run, e.key, "sharp", D.TRAITS.angry, events); refresh(run); events.push({ t: "plan", who: e.key, ...intentOf(run, e) }); }
  if (traitOf(e) === "bolts" && lost > 0 && e.hp > 0 && inRow(run, other(e.row)).length < D.ROW_SIZE) {
    foeRow(run, e, other(e.row), events, "bolts");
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
  (f.went ||= []).push(id);
  // the Spare Key goes to the first order of the turn
  const key = !rep && f.spare > 0;
  if (key) f.spare = 0;
  const skill = C.defOf(run.pieces[pid], id);
  if (r.slip) events.push({ t: "toll", id: "finger", who: pid });
  events.push({ t: "use", who: pid, id, die, n: value, target, parts: r.parts, ...(rep && { rep: true }) });
  if (q.st.focus && die !== null) delete q.st.focus;
  if (q.st.steady && die !== null) { delete q.st.steady; events.push({ t: "status", who: pid, st: "steady", n: 0 }); }
  // who was looked at this turn
  const aimed = id === "attack" || ["enemy", "enemyRow"].includes(skill?.target) ? f.foes.filter((e) => e.key === target || e.row === target) : skill?.ops.some((o) => o.to === "all" && o.dmg || o.to === "enemies") ? f.foes : [];
  for (const e of aimed) e.flags.aimed = true;
  if (id === "attack") {
    q.attacked = true;
    const twice = has(run, "glove") && die === 6 ? 2 : 1;
    const b = C.basicOf(run.pieces[pid]), row = foe(run, target)?.row, shots = b.shots || 1;
    let lost = 0;
    const beside = b.sweep ? inRow(run, row).filter((e) => e.key !== target) : [];
    if (b.sweep) f.wide = true;
    for (let i = 0; i < twice * shots && !f.over && f.pieces[pid]; i++) {
      lost += strike(run, pid, foe(run, target), Math.ceil(value * (b.part || 1 / shots)), events, foeBonus(run, pid, target));
      for (const e of beside) if (!f.over && f.pieces[pid] && f.foes.includes(e)) lost += strike(run, pid, e, value, events, foeBonus(run, pid, e.key));
    }
    delete f.wide;
    basic(run, pid, b, target, row, lost, events);
    if (has(run, "pin") && !f.over && foe(run, target)) status(run, target, "rot", 1, events);
    edge(run, pid, target, events);
    if (has(run, "jaw") && !f.over && f.pieces[pid]) heal(run, pid, D.TROPHY_N.jaw, events);
  } else if (id === "guard") { ownGuard(run, pid, value, events); if (has(run, "peg")) handOn(run, pid, D.KEEP_N.peg, events); }
  else {
    if (counts(id)) { f.skilled = true; delete q.next; }
    rests(run, pid, id, C.cdOf(run, skill));
    for (const e of [...f.foes]) if (traitOf(e) === "hatesTricks") status(run, e.key, "sharp", D.TRAITS.hatesTricks, events);
    for (const op of skill.ops) {
      if (f.over || !f.pieces[pid]) break;
      // a blow that takes a whole row or everybody does not leave two small ones behind
      f.wide = op.to === "row" || op.to === "all";
      doOp(run, pid, op, skill, id, target, value, events);
      delete f.wide;
    }
  }
  // what she had made you promise
  if (f.vow && !f.over && f.pieces[pid] && f.vow.of === (id === "attack" ? "attack" : id === "guard" ? "" : "skill")) {
    f.vow.broken = true;
    events.push({ t: "vow", who: pid });
    hurtPiece(run, pid, D.TRAITS.vowHurt, "vow", events);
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

/** A piece Guards itself. The Shieldbearer in front holds it over whoever is behind, too. */
function ownGuard(run, pid, n, events) {
  guardUp(run, pid, n, events);
  const g = C.guardOf(run.pieces[pid]), q = run.fight.pieces[pid];
  if (g) {
    if (g.thorns) status(run, pid, "thorns", Math.max(g.thorns, q.st.thorns || 0), events, true);
    if (g.ward) status(run, pid, "ward", g.ward, events);
    if (g.wind) status(run, pid, "steady", Math.round(n * g.wind), events);
    if (g.stay) q.stay = true;
    if (g.others) for (const id of free(run)) if (id !== pid) guardUp(run, id, Math.floor(n * g.others), events);
  }
  if (pid === "shield" && posted(run, pid)) for (const id of piecesIn(run, "back")) guardUp(run, id, Math.floor(n / 2), events);
}
/** What the head's own way of striking does besides the damage. row: where the target stood. */
function basic(run, pid, b, target, row, lost, events) {
  const f = run.fight, q = f.pieces[pid], hit = foe(run, target);
  if (f.over || !q) return;
  const others = (list, n) => { for (const e of list) if (f.foes.includes(e) && !shielded(run, e)) hurtFoe(run, e, n, pid, events); };
  if (b.st && hit) status(run, hit.key, b.st[0], b.st[1], events);
  if (b.also && hit && f.foes.includes(hit)) status(run, hit.key, b.also[0], b.also[1], events);
  if (b.drain && lost > 0) heal(run, pid, Math.ceil(lost * b.drain), events);
  if (b.keen) status(run, pid, "sharp", b.keen, events);
  if (b.blunt && hit?.st.sharp) { if (hit.st.sharp > b.blunt) status(run, hit.key, "sharp", hit.st.sharp - b.blunt, events, true); else unset(run, hit, "sharp", events); }
  if (b.splash && row) others(inRow(run, row).filter((e) => e !== hit), b.splash);
  if (b.pierce && row === "front") others([...inRow(run, "back")].sort((x, y) => x.hp - y.hp).slice(0, 1), b.pierce);
  if (b.self) guardUp(run, pid, b.self, events);
  if (b.weak) guardUp(run, free(run).reduce((x, y) => (run.pieces[y].hp < run.pieces[x].hp ? y : x)), b.weak, events);
  if (b.row) for (const id of piecesIn(run, q.row)) guardUp(run, id, b.row, events);
  if (b.thorns) status(run, pid, "thorns", Math.max(b.thorns, q.st.thorns || 0), events, true);
  if (b.taunt) status(run, pid, "taunt", 1, events, true);
  if (b.buttons && lost > 0) { run.buttons += b.buttons; events.push({ t: "buttons", n: b.buttons, total: run.buttons, who: pid }); }
  if (b.clean) for (const id of free(run)) { const s = f.pieces[id].st; if (s.rot > b.clean) status(run, id, "rot", s.rot - b.clean, events, true); else if (s.rot) { delete s.rot; events.push({ t: "status", who: id, st: "rot", n: 0 }); } }
}
/** Whoever acts next, if that is another one, does it with a higher number. */
function handOn(run, pid, n, events) {
  const next = run.fight.queue[0]?.pid;
  if (next && next !== pid && run.fight.pieces[next]) status(run, next, "steady", n, events);
}
/** What has been put on its plain Attack, once the blow has landed. */
function edge(run, pid, target, events) {
  const f = run.fight, q = f.pieces[pid], x = D.EDGES[run.pieces[pid].edge], hit = foe(run, target);
  if (!x || f.over || !q) return;
  if (x.st && hit) status(run, hit.key, x.st[0], x.st[1], events);
  if (x.splash && hit) for (const e of inRow(run, hit.row).filter((e) => e !== hit)) if (f.foes.includes(e) && !shielded(run, e)) hurtFoe(run, e, x.splash, pid, events);
  if (x.guard) guardUp(run, pid, x.guard, events);
  if (x.next) q.next = x.next;
  if (x.pass) handOn(run, pid, x.pass, events);
}
// ---------- small things that are used up ----------
/** Whom the i-th thing you carry can be used on now: keys, or [null] if on nobody in particular. */
export function itemTargets(run, i) {
  const f = run.fight, x = D.ITEMS[C.items(run)[i]];
  if (!f || f.over || f.ringing || f.offer || !x) return [];
  if (x.target === "enemy") return f.foes.filter((e) => !shielded(run, e)).map((e) => e.key);
  const all = free(run);
  // nothing is spent on somebody whom a bottle keeps from having any of it
  if (x.target === "none") return all.some((id) => !x.ops.every((o) => o.guard && C.dry(run.pieces[id], "guard"))) ? [null] : [];
  return all.filter((id) => x.ops.every((o) => (o.heal ? run.pieces[id].hp < run.pieces[id].max && !C.dry(run.pieces[id], "heal") : o.ready ? resting(run, id).length : true)));
}
const resting = (run, pid) => Object.entries(run.fight.pieces[pid].cds).filter(([id, n]) => n > 0 && !D.SKILLS[id]?.slow).map(([id]) => id);
/** Before the bell, and nobody's order. */
export function useItem(run, i, target = null) {
  const f = run.fight, events = [], id = C.items(run)[i], x = D.ITEMS[id];
  if (!itemTargets(run, i).includes(target)) return events;
  run.items.splice(i, 1);
  events.push({ t: "used", id, target });
  for (const op of x.ops) {
    if (op.guard) for (const pid of free(run)) guardUp(run, pid, op.guard, events);
    else if (op.heal) heal(run, target, op.heal, events);
    else if (op.ready) for (const s of resting(run, target)) rests(run, target, s, 0);
    else status(run, target, op.st, op.n + (op.st === "cracked" && has(run, "chalk") ? 1 : 0), events);
  }
  refresh(run);
  for (const e of f.foes) if (!e.hidden) events.push({ t: "plan", who: e.key, ...intentOf(run, e) });
  return events;
}
function doOp(run, pid, op, skill, id, target, value, events) {
  const f = run.fight, q = f.pieces[pid];
  const allies = (to) => (to === "all" ? free(run) : to === "front" || to === "back" ? piecesIn(run, to) : to === "self" ? [pid] : to === "others" ? free(run).filter((x) => x !== pid) : [target]);
  if (op.dmg) {
    const list = op.to === "row" ? inRow(run, target) : op.to === "back" ? inRow(run, "back") : op.to === "all" ? [...f.foes] : [foe(run, target)].filter(Boolean);
    for (const e of list) for (let i = 0; i < (op.hits || 1); i++) {
      if (!f.foes.includes(e) || !f.pieces[pid]) break;
      let n = value * (op.times || 1) + opMore(run, pid, op, e);
      if (op.reap && e.hp * 2 < e.max) n *= op.reap;
      const lost = strike(run, pid, e, n, events), left = e.flags.spill || 0;
      if (op.carry && left > 0 && !f.over && !f.foes.includes(e)) { const next = f.foes.filter((x) => !shielded(run, x)).sort((x, y) => x.hp - y.hp)[0]; if (next) hurtFoe(run, next, left, pid, events); }
      if (op.drain && f.pieces[pid]) heal(run, pid, Math.ceil(lost * op.drain), events);
      if (op.killSharp && !f.foes.includes(e) && f.pieces[pid]) status(run, pid, "sharp", op.killSharp, events);
    }
  } else if (op.spread) { const n = Math.floor((foe(run, target)?.st.rot || 0) * op.spread); if (n) for (const e of [...f.foes]) if (e.key !== target && !shielded(run, e)) status(run, e.key, "rot", n, events); }
  else if (op.topple) { const e = foe(run, target); if (e) for (const x of inRow(run, e.row)) if (x !== e && f.foes.includes(x) && !shielded(run, x)) hurtFoe(run, x, op.topple, pid, events); }
  else if (op.share) { for (const id of allies(op.to)) guardUp(run, id, Math.floor(q.guard * op.share), events); }
  else if (op.strip) { const e = foe(run, target); if (e && op.bare && e.guard) { e.guard = 0; events.push({ t: "guard", who: e.key, n: 0, guard: 0 }); } if (e) for (const k of op.strip) unset(run, e, k, events); refresh(run); }
  else if (op.give) { const p = run.pieces[pid], n = Math.min(op.give, p.hp - 1); p.hp -= n; events.push({ t: "hit", who: pid, by: pid, n, hp: p.hp, guard: q.guard }); }
  else if (op.guard) for (const id of allies(op.to)) (op.to === "self" ? ownGuard : guardUp)(run, id, op.guard === "roll" ? value : op.guard, events);
  else if (op.heal) for (const id of allies(op.to)) heal(run, id, op.heal === "roll" ? value - C.healBonus(run) : op.heal, events);
  else if (op.st) {
    let n = op.n === "roll" ? value : op.n;
    if (op.to === "self" || op.to === "target" || op.to === "front" || op.to === "all") {
      for (const id of allies(op.to)) status(run, id, op.st, op.st === "thorns" ? Math.max(n, f.pieces[id].st.thorns || 0) : n, events, op.st === "thorns");
      return;
    }
    if (op.st === "cracked" && has(run, "chalk")) n++;
    const list = op.to === "enemies" ? [...f.foes] : [foe(run, target)].filter(Boolean);
    for (const e of list) {
      if (!f.foes.includes(e) || shielded(run, e)) continue;
      status(run, e.key, op.st, n, events, op.st === "held");
      if (op.st === "held") { refresh(run); events.push({ t: "plan", who: e.key, ...intentOf(run, e) }); }
    }
  } else if (op.taunt) status(run, pid, "taunt", 1, events, true);
  else if (op.hide) { for (const id of allies(op.to)) status(run, id, "hidden", 1, events, true); refresh(run); }
  else if (op.shift) {
    const e = foe(run, target);
    if (e && inRow(run, other(e.row)).length < D.ROW_SIZE) foeRow(run, e, other(e.row), events, "shift");
  } else if (op.step) {
    shove(run, pid, other(q.row), events, "stepped");
  } else if (op.trade) {
    const t = f.pieces[target];
    if (t && t !== q && t.row !== q.row && !t.st.nailed && !q.st.nailed && !stiff(run, pid) && !stiff(run, target)) {
      [t.row, q.row] = [q.row, t.row];
      for (const id of [pid, target]) events.push({ t: "row", who: id, row: f.pieces[id].row, why: "trade" });
    }
  } else if (op.again) {
    const t = f.pieces[target];
    if (!t || t.repeated) return;
    if (t.done) { t.repeated = true; f.queue.unshift({ ...t.done, rep: true }); }
    else t.twice = true;
    events.push({ t: "again", who: target, by: pid });
  } else if (op.focus) status(run, pid, "focus", 1, events, true);
}
