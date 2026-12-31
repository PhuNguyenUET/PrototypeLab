// The run: the board, the squares, what they do, the economy, the house and the last choice.
// Pure: state in, events out, all randomness from run.rng, and every open decision sits in run.pending as plain JSON.
//
// The UI's order of business: run.fight (finishFight once fight.over), else run.over, else run.pending[0],
// else run.house (walking), else rollBoard / move.
import * as D from "./data.js";
import { PATHS } from "./paths.js";
import * as C from "./core.js";
import * as F from "./fight.js";
const { rand, randInt, pick, shuffle, has, relic, up, party } = C;

export * from "./core.js";
export * from "./fight.js";
export * from "./meta.js";
import { upgradesOf, nailsLeft, statuesOf, bringing, complete } from "./meta.js";

const ORDER = ["house", "turn", "final"];
/** Choices queue up; the house and the last choice always come after the others. */
function push(run, p) {
  const i = run.pending.findIndex((x) => ORDER.includes(x.type));
  if (i < 0 || ORDER.includes(p.type)) run.pending.push(p);
  else run.pending.splice(i, 0, p);
}
const top = (run, type) => (run.pending[0]?.type === type ? run.pending[0] : null);
const done = (run, p) => { run.pending = run.pending.filter((x) => x !== p); };

/** One relic too many on the table: one of them will have to stay behind. */
function makeRoom(run) {
  if (C.carried(run) > C.relicRoom(run) && C.leavable(run).length && !run.pending.some((p) => p.type === "full")) push(run, { type: "full" });
}
export function leaveRelic(run, id) {
  const events = [], p = top(run, "full");
  if (!p || !C.dropRelic(run, id, events)) return events;
  done(run, p);
  makeRoom(run);
  return events;
}

/** picks: the three statues that play. Without it, the three as always. */
export function newRun(seed, meta) {
  const u = upgradesOf(meta), owned = statuesOf(meta);
  const three = bringing(meta);
  const solved = meta.puzzles || {};
  const perks = { hp: 0, knocks: 0, roll: 0 };
  for (const [id, z] of Object.entries(D.PUZZLES)) if (solved[id]) for (const k in z.reward) perks[k] += z.reward[k];
  const run = {
    v: D.VERSION, refit: 1, first: [...three], named: !!meta.found.card, seed: seed >>> 0, rng: seed >>> 0, act: 0, nodes: [], pos: 0, visited: [], trail: [], party: [], shelf: [], pieces: {}, heads: [],
    relics: [], keepsakes: [], trophies: [], items: [], buttons: 20 * (u.pocket || 0), knocks: 0, sanity: D.SANITY.start, usedEvents: [], pending: [], fight: null, house: null,
    roll: null, over: null, up: u, perks, found: owned, puzzles: { ...solved }, firstRun: !meta.runs, about: { ...meta.about }, marked: { ...meta.marked },
    seen: { ...meta.seen?.kinds }, seenKeeps: {}, deeds: {}, fought: [], raised: [], met: [], lastTag: null, plain: 0, lastEvent: null, foesNext: {}, omens: C.freshOmens(), warmed: {},
    heirlooms: { ...meta.heirlooms }, tally: { ...C.freshTally(), ...meta.tally }, nails: nailsLeft(meta), whole: complete(meta), taken: null, ringUsed: false, dayPiece: null, selfTaken: 0,
    stats: { squares: 0, elites: 0, bosses: 0, pages: 0, fights: 0, lost: 0, knocks: 0 },
  };
  for (const id of three) C.joinPiece(run, id);
  layBoard(run, 0);
  if (u.keep) push(run, { type: "keepsake", options: C.keepsakeOptions(run, 2) });
  if (u.skill) push(run, { type: "reward", options: skillOptions(run, 3).map((id) => ({ kind: "skill", id })), free: true });
  return run;
}

// ---------------------------------------------------------------- the board
export function layBoard(run, act) {
  run.act = act;
  run.pos = 0;
  run.plain = 0;
  run.brawls = 0; // all fights on this board
  run.visited = [0];
  run.trail = [0];
  run.roll = null;
  run.knocks = C.boardKnocks(run);
  run.omens = { ...C.freshOmens(), blood: run.omens?.blood || 0 };
  // tried again until no path breaks the rules of runs (nearly always the first time)
  for (let tries = 0; tries < 60; tries++) if (fill(run, act)) break;
}
const isFight = (n) => n.kind === "fight" || n.kind === "elite" || n.kind === "boss";
/** For every square, the longest stretch of squares passing `test` that ends on it. Edges always go to a higher id. */
function stretches(nodes, prev, test) {
  const len = [];
  for (const n of nodes) len[n.id] = test(n) ? 1 + Math.max(0, ...prev[n.id].map((a) => len[a])) : 0;
  return len;
}
/**
 * The squares of a board: about one for every step-th point of the carved trail, D.BOARD.side on each side of a fork. The
 * square where the trail parts is always one of them. The others lie wherever along the carving leaves most room to
 * their neighbours. What lies between two squares is kept as via[k], the points on the way to next[k], so that the
 * statue walks along the carving.
 */
const laid = {};
export function squares(key) {
  return (laid[key] ??= layOut(key)).map((n) => ({ ...n, next: [...n.next], via: n.via.map((w) => w.map((p) => [...p])) }));
}
/** The place at u along the trail: point number floor(u) of a stretch and a part of the way to the one after, on a soft curve. */
function along(way, u) {
  const i = Math.max(0, Math.min(way.length - 2, Math.floor(u))), t = u - i, p = (j) => way[Math.max(0, Math.min(way.length - 1, j))];
  const at = (k) => { const [a, b, c, d] = [p(i - 1)[k], p(i)[k], p(i + 1)[k], p(i + 2)[k]]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
  return { x: at("x"), z: at("z") };
}
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function layOut(key) {
  const trail = PATHS[key].nodes, step = D.BOARD.step[key], parts = [];
  for (const p of trail) {
    const part = p.lane + p.fork;
    if (parts.length && parts[parts.length - 1].part === part) parts[parts.length - 1].ids.push(p.id);
    else parts.push({ part, lane: p.lane, ids: [p.id] });
  }
  const out = [];
  parts.forEach((s, i) => {
    // the stretch, with the point before it (where the trail parted) and the one after
    const fork = s.lane !== "main" && s.lane !== "boss", before = fork ? trail.find((n) => n.next.includes(s.ids[0])) : null, after = trail[s.ids[s.ids.length - 1]].next[0];
    s.way = [...(before ? [before] : []), ...s.ids.map((id) => trail[id]), ...(after != null ? [trail[after]] : [])];
    s.from = before ? 1 : 0;
    s.len = s.way.reduce((l, p, k) => [...l, k ? l[k - 1] + apart(p, s.way[k - 1]) : 0], []);
    const put = (u, fixed) => out.push({ s, u, fixed, ...along(s.way, u) });
    if (s.lane === "boss") return out.push({ s, u: 0, fixed: true, x: s.way[0].x, z: s.way[0].z });
    if (i === 0) put(0, true);
    const n = s.ids.length - (i === 0 ? 1 : 0), m = fork ? Math.min(D.BOARD.side, n) : Math.max(1, Math.round(n / step)), end = s.from + s.ids.length - 1;
    const parted = !fork && parts[i + 1].lane !== "boss"; // a main stretch ends on a square if the trail parts there
    for (let j = 0; j < m; j++) { const last = parted && j === m - 1; put(last ? end : end - n + 1 + ((j + 0.5) * n) / m - 0.5, last); }
  });
  // which square comes after which
  const ends = (s) => out.filter((q) => q.s === s), first = (id) => { const s = parts.find((q) => q.ids.includes(id)); return ends(s)[0]; };
  out.forEach((q, i) => { q.id = i; });
  for (const q of out) {
    const mine = ends(q.s), k = mine.indexOf(q);
    q.next = k < mine.length - 1 ? [mine[k + 1]] : trail[q.s.ids[q.s.ids.length - 1]].next.map(first);
  }
  for (const q of out) q.prev = out.filter((o) => o.next.includes(q));
  // they move apart: each in turn goes where it has most room without leaving a hole in the row, a little less far every time
  const far = (s, u) => { const i = Math.min(s.len.length - 1, Math.floor(u)); return s.len[i] + (u - i) * ((s.len[i + 1] ?? s.len[i]) - s.len[i]); };
  const gap = (a, ua, b, ub) => far(b.s, ub) + (a.s === b.s ? -far(a.s, ua) : b.s.from ? 0 : a.s.len[a.s.len.length - 1] - far(a.s, ua));
  const crowd = (q, p, u) => out.reduce((e, o) => (o === q ? e : e + (0.1 / Math.max(0.01, apart(p, o) - (o.s.lane === "boss" ? 0.045 : 0))) ** 5), 0)
    + q.next.reduce((e, o) => e + (gap(q, u, o, o.u) / 0.125) ** 5, 0) + q.prev.reduce((e, o) => e + (gap(o, o.u, q, u) / 0.125) ** 5, 0);
  for (let reach = 0.8; reach > 0.01; reach *= 0.93) {
    for (const q of out) {
      if (q.fixed) continue;
      const hi = q.s.way.length - 1;
      let best = crowd(q, q, q.u);
      for (const u of [q.u - reach, q.u - reach / 3, q.u + reach / 3, q.u + reach]) {
        if (u < 0 || u > hi) continue;
        const p = along(q.s.way, u), e = crowd(q, p, u);
        if (e < best) { best = e; q.u = u; Object.assign(q, p); }
      }
    }
  }
  const NEAR = 0.012; // a point this close to a square is no step of its own
  return out.map((q) => {
    const p = q.s.way[Math.round(q.u)], via = q.next.map((o) => {
      const way = o.s === q.s ? q.s.way.filter((_, i) => i > q.u && i < o.u) : [...q.s.way.filter((n, i) => i > q.u && q.s.ids.includes(n.id)), ...o.s.way.filter((n, i) => i < o.u && o.s.ids.includes(n.id))];
      return way.filter((n) => apart(n, q) > NEAR && apart(n, o) > NEAR).map((n) => [n.x, n.z]);
    });
    return { id: q.id, x: +q.x.toFixed(4), z: +q.z.toFixed(4), a: p.a, lane: trail[q.s.ids[0]].lane, fork: trail[q.s.ids[0]].fork, next: q.next.map((o) => o.id), via, kind: null, stop: false };
  });
}
/** A run that was saved when the squares lay closer together: the same squares, each at its new place. */
export function relay(run) {
  const key = run && D.ACTS[run.act]?.key, now = PATHS[key] && run.nodes?.length ? squares(key) : null;
  if (!now || now.length !== run.nodes.length || now.some((n, i) => String(n.next) !== String(run.nodes[i].next))) return run;
  now.forEach(({ x, z, a, via }, i) => Object.assign(run.nodes[i], { x, z, a, via }));
  return run;
}
/** The back of the board: one line, from you to the chair opposite. */
function backside(run) {
  const S = D.LAST.squares;
  run.nodes = S.map((kind, i) => ({ id: i, x: [0, 0.02, -0.015, 0.02, -0.02, 0.015, -0.01, 0][i], z: 0.4 - i * 0.107, a: Math.PI, lane: "main", fork: null, next: i < S.length - 1 ? [i + 1] : [], via: i < S.length - 1 ? [[]] : [], kind, stop: false }));
  return true;
}
function fill(run, act) {
  if (act === D.LAST.act) return backside(run);
  const nodes = run.nodes = squares(D.ACTS[act].key);
  const L = nodes.length, B = D.BOARD, maxQuiet = B.maxQuiet[act], campAt = L - 1 - D.CAMP_BEFORE;
  const prev = nodes.map(() => []), dist = nodes.map(() => 0);
  for (const n of nodes) for (const m of n.next) { prev[m].push(n.id); dist[m] = dist[n.id] + 1; }
  nodes[0].kind = "start";
  nodes[L - 1].kind = "boss";
  const set = (n, kind) => { if (n && !n.kind) n.kind = kind; };
  const first = act === 0 && run.firstRun ? D.FIRST_SQUARES.length : 0;
  if (first) { D.FIRST_SQUARES.forEach((k, i) => set(nodes[i + 1], k)); nodes[first].stop = true; }
  set(nodes[campAt], "camp");
  const main = () => nodes.filter((n) => n.lane === "main" && !n.kind && n.id < campAt);
  const near = (list, d) => list.reduce((a, b) => (Math.abs(dist[b.id] - d) < Math.abs(dist[a.id] - d) ? b : a), list[0]);
  if (act === 3) {
    set(nodes[Math.floor(L / 2)], "elite");
    // one gate before it: the last board is short, and the die would carry a run over most of its fights
    const gate = near(main().filter((n) => n.id < L / 2), Math.round(dist[L - 1] * 0.25));
    if (gate) { gate.kind = "fight"; gate.stop = true; }
    set(pick(run, main().filter((n) => n.id > L / 2)), "saw");
    set(pick(run, main().filter((n) => n.id < L / 2)), "mouth");
    set(pick(run, main().filter((n) => n.id < L / 2)), "book");
    set(pick(run, main().filter((n) => n.id < L / 2)), "tree");
    set(pick(run, main().filter((n) => n.id > L / 2)), "altar");
    for (const n of nodes) set(n, n.id % 3 === 0 ? "event" : "fight");
    return true;
  }
  // the gates: on the main line, the first one before any elite can be reached
  const split = nodes.find((n) => n.next.length > 1);
  B.gates.forEach((part, i) => {
    if (i === 0 && first) return;
    const g = near(main().filter((n) => i > 0 || dist[n.id] <= dist[split.id]), Math.round(part * dist[L - 1]));
    if (!g) return;
    g.kind = "fight";
    g.stop = true;
  });
  set(near(main(), Math.floor(dist[L - 1] / 2)), "camp");
  // every way passes a book: one lies on the main line, past the first gate
  set(pick(run, main().filter((n) => n.id > first && dist[n.id] > 2)), "book");
  const hardSide = new Set();
  const sawFork = rand(run) < 0.5 ? 0 : 2, pedlarFork = randInt(run, 3), bookFork = (pedlarFork + 1) % 3;
  for (let f = 0; f < 3; f++) {
    const hard = rand(run) < 0.5 ? "L" : "R";
    const side = (lane) => nodes.filter((n) => n.fork === f && n.lane === lane);
    const h = side(hard), mid = Math.floor(h.length / 2);
    if (f !== 1) set(h[mid], "elite");
    if (f === sawFork) set(h[0], "saw");
    for (const n of h) hardSide.add(n.id);
    if (f === pedlarFork) set(pick(run, side(hard === "L" ? "R" : "L")), "pedlar");
    if (f === bookFork) set(pick(run, side(hard === "L" ? "R" : "L")), "book");
  }
  // the tree: one that everybody can reach, now and then a second one on a side path. The altar only from the second board on
  set(pick(run, main().filter((n) => n.id > first + 2)), "tree");
  if (rand(run) < B.tree2) set(pick(run, nodes.filter((n) => n.lane !== "main" && !n.kind)), "tree");
  if (act) set(pick(run, main().filter((n) => n.id > first + 2)), "altar");
  const somewhere = (kind) => set(pick(run, main().filter((n) => n.id > first + 2)), kind);
  for (let i = 0; i < B.mouth; i++) somewhere("mouth");
  if (rand(run) < B.saw2) somewhere("saw");
  if (rand(run) < B.chair) somewhere("chair");
  const flex = [];
  for (const n of nodes) if (!n.kind) { n.kind = "event"; flex.push(n); }
  /** Makes a square a fight, unless that makes too many in a row. */
  const toFight = (n) => {
    n.kind = "fight";
    if (Math.max(...stretches(nodes, prev, isFight)) <= B.maxFights) return true;
    n.kind = "event";
    return false;
  };
  // no long quiet stretches (around the last camp is let be: from there the die lands on the boss)
  for (;;) {
    const quiet = stretches(nodes, prev, (n) => !isFight(n));
    let at = quiet.findIndex((q, id) => q > maxQuiet && (id < campAt || id > campAt + 1));
    if (at < 0) break;
    const chain = [];
    while (at >= 0 && quiet[at] > 0) { chain.push(nodes[at]); at = prev[at].find((a) => quiet[a] === quiet[at] - 1) ?? -1; }
    if (!shuffle(run, chain.slice(0, maxQuiet + 1).filter((n) => flex.includes(n))).some(toFight)) return false;
  }
  // then enough of them, the hard sides first
  const want = Math.ceil((L - 2) * B.fights[act]);
  let have = nodes.filter((n) => n.kind === "fight").length;
  const open = shuffle(run, flex.filter((n) => n.kind === "event")).sort((a, b) => hardSide.has(b.id) - hardSide.has(a.id));
  for (const n of open) if (have < want && toFight(n)) have++;
  return have >= want;
}
export const nodeKind = (run, id = run.pos) => run.nodes[id].kind;
/** The word to show on hover: only for kinds that have been landed on before. */
export const knownKind = (run, id) => (run.seen[run.nodes[id].kind] ? run.nodes[id].kind : null);
export function distance(run, id = run.pos) {
  let d = 0;
  for (let n = run.nodes[id]; n.next.length; n = run.nodes[n.next[0]]) d++;
  return d;
}
export const canRoll = (run) => !run.over && !run.fight && !run.pending.length && !run.house;

/** Before a roll, once on every square: on the later boards whoever leads them may come by. [{t: "stalk", boss, i, who}, ...what came of it], or []. */
export function stalk(run) {
  const events = [], boss = D.ACTS[run.act].boss, list = D.STALK[boss], S = D.STALKING;
  if (!canRoll(run) || !list || !run.pos || run.roll) return events;
  if (run.stalk?.act !== run.act) run.stalk = { act: run.act, pos: 0, wait: S.first, p: S.p, done: [] };
  const k = run.stalk;
  if (k.pos === run.pos) return events;
  k.pos = run.pos;
  if (k.wait-- > 0 || k.done.length >= S.most || distance(run) <= D.CAMP_BEFORE) return events; // the last stretch is quiet
  if (rand(run) >= k.p) { k.p += S.more; return events; }
  const i = pick(run, list.map((_, j) => j).filter((j) => !k.done.includes(j) && !(list[j].now?.knocks && !run.knocks))), what = list[i];
  if (!what) return events;
  Object.assign(k, { wait: S.gap, p: S.p, done: [...k.done, i] });
  const who = what.one ? pick(run, run.party) : undefined;
  events.push({ t: "stalk", boss, i, ...(who && { who }) });
  for (const st in what.foes) run.foesNext[st] = Math.max(run.foesNext[st] || 0, what.foes[st]);
  for (const [st, n] of Object.entries(what.ours || what.one || {})) (run.oursNext ||= []).push({ st, n, ...(who && { who }) });
  if (what.now?.knocks) C.addKnocks(run, -what.now.knocks, events);
  if (what.now?.hurt) for (const p of C.held(run)) C.scratch(run, p.id, what.now.hurt, events);
  return events;
}
export function rollBoard(run) {
  if (!canRoll(run)) return null;
  if (run.roll?.kind === "board") return run.roll;
  const d = distance(run);
  if (run.act === D.LAST.act) return (run.roll = { kind: "board", die: 1, value: 1, fixed: true });
  const die = d <= D.CAMP_BEFORE ? d : C.rollDie(run);
  return (run.roll = { kind: "board", die, value: die, fixed: d <= D.CAMP_BEFORE });
}
export function move(run, value = run.roll?.value) {
  const events = [];
  if (!canRoll(run) || !value) return events;
  run.roll = null;
  walk(run, value, events);
  return events;
}
export function chooseFork(run, id) {
  const events = [], p = top(run, "fork");
  if (!p || !p.options.includes(id)) return events;
  done(run, p);
  walk(run, p.left, events, id);
  return events;
}
/** Nobody goes past these: the boss, an elite, a gate, the last camp. */
const halts = (run, id) => { const n = run.nodes[id]; return n.kind === "boss" || ((n.stop || n.kind === "elite" || lastCamp(run, id)) && !run.visited.includes(id)); };
/** The camp before the boss: the only one nobody goes past. */
export const lastCamp = (run, id) => run.nodes[id].kind === "camp" && run.act !== D.LAST.act && distance(run, id) === D.CAMP_BEFORE;
/** Where so many squares lead from here, without going: legs (from, to, at: the how manieth step) and ends (id, left: what is lost of the throw, stops: nobody goes past it). At a fork both ways. */
export function ahead(run, value) {
  const legs = [], ends = [];
  const go = (id, left, at) => {
    const n = run.nodes[id];
    if (at && (left <= 0 || !n.next.length || halts(run, id))) { if (!ends.some((e) => e.id === id && e.left === left)) ends.push({ id, left, stops: halts(run, id) }); return; }
    for (const to of n.next) { if (!legs.some((l) => l.from === id && l.to === to)) legs.push({ from: id, to, at }); go(to, left - 1, at + 1); }
  };
  if (value > 0) go(run.pos, value, 0);
  return { legs, ends };
}
/** Where the walk ends if this side of a fork is taken with so many squares left: the square, or null if the trail parts once more before that. */
export function landing(run, side, left) {
  let n = run.nodes[side];
  for (left--; left > 0 && n.next.length && !halts(run, n.id); left--) { if (n.next.length > 1) return null; n = run.nodes[n.next[0]]; }
  return n.id;
}
/** A square and every one that comes after it. */
export function after(run, id, all = new Set()) {
  if (!all.has(id)) { all.add(id); run.nodes[id].next.forEach((n) => after(run, n, all)); }
  return [...all];
}
function walk(run, left, events, forced) {
  while (left > 0) {
    const n = run.nodes[run.pos];
    if (!n.next.length) break;
    if (n.next.length > 1 && forced === undefined) { push(run, { type: "fork", options: [...n.next], left }); return; }
    const to = forced ?? n.next[0];
    forced = undefined;
    events.push({ t: "move", who: "statue", from: run.pos, to });
    run.pos = to;
    run.trail.push(to);
    left--;
    if (halts(run, to)) break;
  }
  land(run, events);
}
function land(run, events) {
  const kind = nodeKind(run);
  const fresh = !run.visited.includes(run.pos);
  if (fresh) { run.visited.push(run.pos); run.stats.squares++; }
  events.push({ t: "land", node: run.pos, kind });
  if (!run.seen[kind]) {
    run.seen[kind] = true;
    if (D.VERSES[kind]) events.push({ t: "verse", kind, text: D.VERSES[kind] });
  }
  switch (kind) {
    case "fight": events.push(...F.startFight(run, "fight")); break;
    case "elite": if (fresh) events.push(...F.startFight(run, "elite")); break;
    case "boss": events.push(...F.startFight(run, "boss")); break;
    case "event": queueEvent(run, events); break;
    case "tree": case "altar": queueEvent(run, events, D.OWN_SQUARE[kind]); break;
    case "camp": push(run, { type: "camp" }); break;
    case "saw": push(run, { type: "saw" }); break;
    case "mouth": push(run, { type: "mouth", ...bind(run, "mouth") }); break;
    case "pedlar": push(run, pedlarStock(run)); break;
    case "chair": push(run, { type: "chair", ...bind(run, "chair") }); break;
    case "book": openBook(run, events); break;
    default: break;
  }
}

// ---------------------------------------------------------------- the lectern: where skills are learnt
function openBook(run, events) {
  const options = skillOptions(run, D.BOOK.skills + up(run, "choose"));
  if (!options.length) { C.addButtons(run, D.BUTTONS.tear, events); return; }
  push(run, { type: "book", options });
}
/** Learn page i with piece pid; forget when it already holds two learnt skills. */
export function bookLearn(run, i, pid, forget) {
  const events = [], p = top(run, "book");
  if (!p || !p.options[i] || !(run.party.includes(pid) || run.shelf.includes(pid))) return events;
  if (C.learn(run, pid, p.options[i], forget, events)) done(run, p);
  return events;
}
export function bookTear(run) {
  const events = [], p = top(run, "book");
  if (!p) return events;
  done(run, p);
  C.addButtons(run, D.BUTTONS.tear, events);
  return events;
}

// ---------------------------------------------------------------- events: a set on the table, worked by hand
/** Whether this one lets you walk away. */
// on the back of the board only what your friends left holds on to you: what you give up there, you give up freely
const bind = (run, id) => (D.BOUND[id] && (run.act !== D.LAST.act || id === "friends") && rand(run) < D.BOUND[id].p * (run.firstRun ? 0.5 : 1) ? { bound: true } : {});
export function queueEvent(run, events, forced) {
  const all = run.act === D.LAST.act ? D.LAST.events : Object.keys(D.EVENTS).filter((id) => !D.EVENTS[id].last && !Object.values(D.OWN_SQUARE).includes(id));
  let list = all.filter((id) => !run.usedEvents.includes(id));
  if (!list.length) { run.usedEvents = run.usedEvents.filter((id) => !all.includes(id)); list = all; }
  // nobody left who could drink: she isn't there
  if (list.length > 1 && !C.held(run).some((p) => Object.keys(D.BREWS).some((id) => C.canDrink(p, id)))) list = list.filter((id) => id !== "witch");
  // the boxes are a fight, whichever is opened
  if (list.length > 1 && (run.brawls || 0) >= D.BOARD.plenty) list = list.filter((id) => id !== "boxes");
  if (list.length > 1) list = list.filter((id) => id !== run.lastEvent);
  // whoever has lost one is a little more likely to come to the grave, whoever has a gap and somebody to fill it to the laid table: half as likely again as any other
  const apt = [canReturn(run).some((p) => !p.offered) && "grave", run.party.length < D.PARTY_MAX && run.shelf.length && "dinner"].filter((id) => list.includes(id));
  const id = forced || (run.act === D.LAST.act ? all.find((x) => list.includes(x)) : pick(run, [...list, ...list, ...apt]));
  run.usedEvents.push(id);
  run.lastEvent = id;
  if (D.DOORS[id] && !run.seen["door-" + id]) { run.seen["door-" + id] = true; events?.push({ t: "verse", kind: id, text: D.DOORS[id] }); }
  push(run, { type: "event", id, ...eventState(run, id), ...bind(run, id) });
  events?.push({ t: "event", id });
}
function eventState(run, id) {
  const e = D.EVENTS[id];
  if (id === "tray") {
    const left = Object.keys(D.RELICS).filter((r) => D.RELICS[r].self && !relic(run, r));
    return { tools: run.act < 2 && run.selfTaken >= 2 ? [] : shuffle(run, left).slice(0, e.offers) };
  }
  if (id === "grave") return { digs: 0, back: theDead(run, e.raise.count) };
  if (id === "circle") return { back: theDead(run, e.call.count) };
  if (id === "tree") { const all = C.meet(run, e.count); return { bundles: all.length ? all : [null] }; }
  if (id === "tv") return { step: 0 };
  return {};
}
const fillIn = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k]);
/** What nobody here knows yet, and one of who can use. */
const unknownSkills = (run, rare, who = C.held(run)) => {
  const known = new Set(C.held(run).flatMap((p) => C.skillsOf(p).map((s) => s.id)));
  return Object.keys(D.SKILLS).filter((id) => !D.SKILLS[id].own && !known.has(id) && who.some((p) => C.canUse(p, id)) && (!rare || D.SKILLS[id].rare));
};

/** The dead that can be brought back here, each with what it would come back as. Never the only thing that can be done. */
function addBack(run, p, e, act, add) {
  (p.back || []).forEach(({ id, as }, i) => add(act, D.ROLES[id].name, fillIn(e.note, { ...e, state: `${D.BACK[as].name}: ${D.BACK[as].good} ${D.BACK[as].bad.replace(/\.$/, "")}` }), "back", C.held(run).length >= D.PARTY_MAX + D.SHELF_MAX && "full", { i, pid: id, as }));
}
const canReturn = (run) => Object.values(run.pieces).filter((p) => p.status === "dead" && !p.back && !(D.ROLES[p.id].great && C.greatHeld(run)));
function theDead(run, n) {
  const states = shuffle(run, Object.keys(D.BACK).filter((k) => !D.BACK[k].buried));
  return shuffle(run, canReturn(run)).slice(0, n).map((p, i) => { p.offered = true; return { id: p.id, as: states[i] }; });
}
/** What a piece comes back as stays with it: its numbers here, the rest is asked for in the fight. */
function change(p, as) {
  const b = D.BACK[as];
  p.back = as;
  p.max = Math.max(1, p.max + (b.max || 0));
  p.atk += b.atk || 0;
  p.guard += b.guard || 0;
}
/** Who can be put in the ground: whoever hasn't come back from it before. */
export const canBury = (run, pid) => !run.pieces[pid].back;
/** One of the dead stands with you again, changed for good. It can only be done once to each. */
function bringBack(run, { id, as }, share, events) {
  const p = run.pieces[id];
  change(p, as);
  p.hp = Math.max(1, Math.ceil(p.max * share));
  p.status = run.party.length < D.PARTY_MAX ? "party" : "shelf";
  (p.status === "party" ? run.party : run.shelf).push(id);
  events.push({ t: "back", who: id, as, hp: p.hp, max: p.max });
  toArrange(run);
}

/** Is there anything that could go into this one, and something to take out for it? */
export const canOpen = (run, pid) => C.skillsOf(run.pieces[pid]).length > 0 && unknownSkills(run, false, [run.pieces[pid]]).length > 0;
/** What can be done with each set, without "leave". why: the reason it can't be done now, or false. */
const ACTS_OF = {
  circle(run, p, e, add) {
    add("give", e.give.label, fillIn(e.give.note, e.give), "two", C.held(run).length < 2 && "two");
    add("blood", e.blood.label, fillIn(e.blood.note, e.blood), "piece");
    addBack(run, p, e.call, "call", add);
  },
  tray(run, p, e, add) {
    p.tools.forEach((id, i) => add("take", D.RELICS[id].name, fillIn(e.take.note, D.RELICS[id]), "tool", false, { i, relic: id }));
    add("cut", e.cut.label, fillIn(e.cut.note, e.cut), "piece", !C.sharpenable(run).length && "sharpen");
    add("open", e.open.label, fillIn(e.open.note, e.open), "skill", !C.held(run).some((q) => canOpen(run, q.id)) && "skills");
  },
  grave(run, p, e, add) {
    addBack(run, p, e.raise, "raise", add);
    const n = Math.min(p.digs, 2), risk = e.dig.risk[n];
    const note = fillIn(e.dig.notes[n], e.dig) + (risk ? fillIn(e.dig.riskNote, { p: Math.round(risk * 100) }) : "");
    add("dig", e.dig.label, note, undefined, p.digs >= e.dig.notes.length && "done");
    add("bury", e.bury.label, fillIn(e.bury.note, { back: Math.round((1 - e.bury.bad) * 100), bad: Math.round(e.bury.bad * 100) }), "piece", C.held(run).length < 2 ? "two" : !C.held(run).some((q) => canBury(run, q.id)) && "again");
  },
  tree(run, p, e, add) {
    p.bundles.forEach((id, i) => { const post = id && D.ROLES[id].post; add("cut", e.cut.label, id ? fillIn(e.cut.note, { row: e.cut.rows[post.row || "any"], skill: D.SKILLS[D.ROLES[id].skill].name, hurt: e.hurt }) : fillIn(e.cut.empty, e), "bundle", false, { i, ...(id && { icon: D.SKILLS[D.ROLES[id].skill].icon }) }); });
  },
  dinner(run, p, e, add) {
    add("sit", e.sit.label, fillIn(e.sit.note, e.sit), "piece");
    add("all", e.all.label, fillIn(e.all.note, e.all));
    add("lid", e.lid.label, fillIn(e.lid.note, { ...e.lid, p: Math.round(e.lid.chance * 100) }));
    const n = Math.min(e.pocket.n, C.itemRoom(run));
    add("pocket", e.pocket.label, fillIn(e.pocket.note, { n: n || e.pocket.n, s: n === 1 ? "" : "s" }), undefined, !n && "items");
    if (C.held(run).length > 1) add("swap", e.swap.label, e.swap.note);
  },
  boxes(run, p, e, add) { for (const id of ["small", "middle", "large"]) add(id, e[id].label, fillIn(e[id].note, D.DARES[id])); },
  camera(run, p, e, add) {
    add("all", e.all.label, fillIn(e.all.note, e.all), undefined, run.foesNext.held && "done");
    add("develop", e.develop.label, fillIn(e.develop.note, e.develop));
    const all = C.held(run);
    add("double", e.double.label, fillIn(e.double.note, e.double), "room", !all.some(C.canRoom) && "room");
    add("both", e.both.label, fillIn(e.both.note, e.both), "cross", !all.some((a) => all.some((b) => C.canCross(a, b))) && "cross");
  },
  witch(run, p, e, add) {
    for (const [id, b] of Object.entries(D.BREWS)) add(id, b.name, fillIn(e.note, { n: b.fights, cant: b.cant.replace(/^C/, "c"), then: b.then.replace(/^C/, "it c") }), "brew", !C.held(run).some((q) => C.canDrink(q, id)) && "brew");
  },
  friends(run, p, e, add) { for (const id of ["tobias", "ines", "wren"]) add(id, e[id].label, fillIn(e[id].note, e[id])); },
  tv(run, p, e, add) {
    const n = Math.min(p.step, e.watch.notes.length - 1), risk = e.watch.risk[n];
    add("watch", e.watch.label, fillIn(e.watch.notes[n], { ...e.watch, ...e.watch.gives[n] }) + (risk ? e.watch.riskNotes[n] : ""));
  },
};
/** The event on top: {id, name, text, acts:[{do, label, note, need?, i?, off?, why?}], + what its set shows} */
export function eventInfo(run) {
  const p = top(run, "event");
  if (!p) return null;
  const e = D.EVENTS[p.id], acts = [];
  const add = (act, label, note, need, why, more) =>
    acts.push({ do: act, label, note, ...(need && { need }), ...more, ...(why && { off: true, why: D.EVENT_WHY[why] }) });
  ACTS_OF[p.id](run, p, e, add);
  const bound = !!p.bound && acts.some((a) => !a.off);
  if (!bound) add("leave", e.leave.label, e.leave.note);
  return { id: p.id, name: e.name, text: e.text, acts, ...(bound && { bound: D.BOUND[p.id].text }),
    ...(p.tools && { tools: [...p.tools] }), ...(p.digs !== undefined && { digs: p.digs }), ...(p.step !== undefined && { step: p.step }),
    ...(p.bundles && { bundles: [...p.bundles] }) };
}

const own = (run, pid) => run.party.includes(pid) || run.shelf.includes(pid);
const say = (events, text) => events.push({ t: "say", text });
/** Skills to choose one from, sharpened already. */
const freeSkill = (run, n, rare, passives = []) => push(run, { type: "reward", options: [...skillOptions(run, n, rare).map((id) => ({ kind: "skill", id, up: true })), ...passives.map((id) => ({ kind: "passive", id }))], free: true });
function raise(run, pid, stat, n, events) {
  run.pieces[pid][stat] += n;
  events.push({ t: "carve", who: pid, stat, n, hp: run.pieces[pid].hp, max: run.pieces[pid].max });
}
/** Room for one skill more, and something to put there. */
/** A fight nearer to the end of the bottle, for whoever stood in it. Then it has what it was promised. */
function wearOff(run, ids, events) {
  for (const id of ids) {
    const p = run.pieces[id];
    if (!p?.brew || !run.party.includes(id) || --p.brew.left > 0) continue;
    const b = D.BREWS[p.brew.id], g = b.gift;
    delete p.brew;
    events.push({ t: "sober", who: id, id: Object.keys(D.BREWS).find((k) => D.BREWS[k] === b) });
    say(events, b.done);
    if (g.guard) raise(run, id, "guard", g.guard, events);
    if (g.atk) raise(run, id, "atk", g.atk, events);
    if (g.max) C.addMax(run, id, g.max, events);
    if (g.room) hollow(run, { options: g.options, sanity: 0 }, id, events);
  }
}
function hollow(run, x, pid, events) {
  C.giveRoom(run, pid, events);
  if (x.sanity) C.addSanity(run, x.sanity);
  if (x.say) say(events, x.say);
  const options = skillOptions(run, x.options, undefined, [run.pieces[pid]]).map((id) => ({ kind: "skill", id }));
  if (options.length) push(run, { type: "reward", options });
  return true;
}
/** Gone for good, as in the Mouth. */
function give(run, pid, events) {
  C.losePiece(run, pid, "fed", events);
  C.standIn(run, events);
}

/** Each returns true when the event is over. */
/** What was on the screen has reached the chair. It takes one of yours in with it; if there is only one, it takes your hand. */
function arrive(run, events) {
  if (C.held(run).length > 1) {
    const pid = pick(run, run.party), p = run.pieces[pid];
    run.party = run.party.filter((x) => x !== pid);
    p.status = "taken";
    run.taken = pid;
    events.push({ t: "taken", who: pid });
    C.standIn(run, events);
  } else {
    run.knocks = 0;
    run.gripped = true;
    events.push({ t: "gripped" }, { t: "knocks", n: 0, total: 0 });
  }
}
/** After the next fight that is won it is standing on the board again, and something is wrong with it. */
function comeBack(run, events) {
  const pid = run.taken, p = run.pieces[pid];
  if (!pid || run.party.length + run.shelf.length >= D.PARTY_MAX + D.SHELF_MAX) return;
  run.taken = null;
  p.turned = true;
  const w = D.TURNED, less = Math.min(p.max - 1, Math.round(p.max * w.share)), was = p.tv || { max: 0, atk: 0, guard: 0 };
  p.tv = { max: was.max + less, atk: was.atk + w.atk, guard: was.guard + w.guard }; // its card says so
  p.max -= less;
  p.hp = Math.min(p.max, p.hp);
  p.atk -= w.atk;
  p.guard -= w.guard;
  p.status = run.party.length < D.PARTY_MAX ? "party" : "shelf";
  (p.status === "party" ? run.party : run.shelf).push(pid);
  C.deed(run, pid, "hurt");
  events.push({ t: "back", who: pid, hp: p.hp, max: p.max, lost: p.tv });
  toArrange(run);
}
const DO = {
  circle: {
    call(run, p, e, act, events) {
      C.addSanity(run, e.call.sanity);
      for (const x of C.held(run)) C.scratch(run, x.id, e.call.hurt, events);
      C.omen(run, "blood", events);
      C.omen(run, "red", events);
      say(events, e.call.say);
      bringBack(run, p.back[act.i], e.call.share, events);
      return true;
    },
    give(run, p, e, act, events) {
      const a = run.pieces[act.a], b = run.pieces[act.b];
      const { id: skill, up: sharpened } = C.ownSkill(a) || {}, hp = Math.floor(a.max * e.give.share);
      C.losePiece(run, a.id, "fed", events);
      if (skill && C.canLearn(b, skill)) {
        b.learnt.push({ id: skill, up: !!sharpened, extra: true });
        events.push({ t: "skill", who: b.id, id: skill });
      }
      C.addMax(run, b.id, hp, events);
      raise(run, b.id, "atk", e.give.atk, events);
      raise(run, b.id, "guard", e.give.guard, events);
      C.standIn(run, events);
      C.omen(run, "blood", events);
      C.omen(run, "red", events);
      say(events, e.give.say);
      return true;
    },
    blood(run, p, e, act, events) {
      C.scratch(run, act.pid, e.blood.hurt, events);
      C.addMax(run, act.pid, -e.blood.max, events);
      C.addSanity(run, e.blood.sanity);
      C.omen(run, "blood", events);
      C.omen(run, "red", events);
      say(events, e.blood.say);
      raise(run, act.pid, "atk", e.blood.atk, events);
      raise(run, act.pid, "guard", e.blood.guard, events);
      return true;
    },
  },
  tray: {
    take(run, p, e, act, events) {
      C.gainRelic(run, p.tools[act.i], events);
      run.selfTaken++;
      C.addSanity(run, D.SANITY.self);
      C.omen(run, "blood", events);
      say(events, e.take.body.includes(p.tools[act.i]) ? e.take.say : e.take.still);
      say(events, D.SELF_HINT[p.tools[act.i]]);
      // and what it adds up to
      const n = C.selfGiven(run), was = n - (p.tools[act.i] === "name" ? 2 : 1), less = D.SELF_LESS.findLast(([k]) => was < k && n >= k);
      if (less) say(events, less[1]);
      return true;
    },
    cut(run, p, e, act, events) {
      C.addMax(run, act.pid, -e.cut.max, events);
      C.addSanity(run, e.cut.sanity);
      C.omen(run, "blood", events);
      say(events, e.cut.say);
      for (let i = Math.min(e.cut.skills, C.sharpenable(run).length); i > 0; i--) push(run, { type: "sharpen" });
      return true;
    },
    /** One skill comes out, and one of three goes in where it was. There is no going back in between. */
    open(run, p, e, act, events) {
      const q = run.pieces[act.pid];
      const options = skillOptions(run, e.open.options, "one", [q]).map((id) => ({ ...C.finished(run, id), pid: act.pid, out: act.out }));
      C.addSanity(run, e.open.sanity);
      C.omen(run, "blood", events);
      say(events, e.open.say);
      push(run, { type: "reward", options, free: true, must: true });
      return true;
    },
  },
  grave: {
    raise(run, p, e, act, events) {
      C.addSanity(run, e.raise.sanity);
      C.omen(run, "soil", events);
      say(events, e.raise.say);
      bringBack(run, p.back[act.i], e.raise.share, events);
      return true;
    },
    dig(run, p, e, act, events) {
      const risk = e.dig.risk[p.digs];
      C.omen(run, "soil", events);
      if (risk && rand(run) < risk) {
        say(events, e.dig.grab);
        done(run, p);
        const enc = F.pickEncounter(run);
        events.push(...F.startFight(run, "fight", null, { ...enc, k: (enc.k || 1) * e.dig.hard, d: (enc.d || 1) * e.dig.sharper }));
        run.fight.prize = "plain"; // it had hold of something
        return true;
      }
      say(events, e.dig.say[p.digs]);
      p.digs++;
      if (p.digs === 1) C.addButtons(run, e.dig.buttons, events);
      else if (p.digs === 2) C.looseHead(run, events);
      else keepsakeChoice(run, e.dig.options, events);
      return false;
    },
    bury(run, p, e, act, events) {
      C.addSanity(run, e.bury.sanity);
      C.omen(run, "soil", events);
      if (rand(run) < e.bury.bad) {
        say(events, e.bury.gone);
        C.losePiece(run, act.pid, "fed", events);
        C.standIn(run, events);
      } else {
        const as = pick(run, Object.keys(D.BACK).filter((k) => D.BACK[k].buried)), q = run.pieces[act.pid], was = q.max;
        change(q, as);
        q.hp = Math.min(q.max, q.hp + Math.max(0, q.max - was));
        say(events, D.BACK[as].say);
        events.push({ t: "back", who: act.pid, as, hp: q.hp, max: q.max, tell: true });
      }
      return true;
    },
  },
  tree: { // always one of them, and only one
    cut(run, p, e, act, events) {
      const id = p.bundles[act.i];
      events.push({ t: "bundle", i: act.i, got: id ? "piece" : "buttons", id });
      say(events, id ? e.cut.say : e.cut.none);
      for (const x of C.held(run)) C.scratch(run, x.id, id ? e.hurt : e.toll, events);
      if (id) push(run, { type: "piece", options: [id], carved: e.carved }); else C.addButtons(run, e.buttons, events);
      return true;
    },
  },
  dinner: {
    swap(run, p, e, act, events) { say(events, e.swap.say); toArrange(run); return true; },
    pocket(run, p, e, act, events) {
      for (let i = Math.min(e.pocket.n, C.itemRoom(run)); i > 0; i--) C.takeItem(run, C.anyItem(run, C.items(run)), events);
      C.addSanity(run, e.pocket.sanity);
      say(events, e.pocket.say);
      return true;
    },
    sit(run, p, e, act, events) {
      C.addMax(run, act.pid, e.sit.max, events);
      C.healPiece(run, act.pid, run.pieces[act.pid].max, events);
      for (const id of run.party) if (id !== act.pid) C.scratch(run, id, e.sit.hurt, events);
      C.omen(run, "doll", events);
      say(events, e.sit.say);
      return true;
    },
    all(run, p, e, act, events) {
      for (const id of [...run.party, ...run.shelf]) { C.addMax(run, id, e.all.max, events); C.healPiece(run, id, e.all.heal, events); }
      run.foesNext.sharp = Math.max(run.foesNext.sharp || 0, e.all.sharp);
      C.omen(run, "doll", events);
      say(events, e.all.say);
      return true;
    },
    lid(run, p, e, act, events) {
      if (rand(run) < e.lid.chance) { say(events, e.lid.good); for (const x of C.held(run)) C.addMax(run, x.id, e.lid.max, events); }
      else { say(events, e.lid.bad); for (const x of C.held(run)) C.scratch(run, x.id, e.lid.hurt, events); }
      return true;
    },
  },
  boxes: Object.fromEntries(["small", "middle", "large"].map((id, i) => [id, (run, p, e, act, events) => {
    say(events, e.say[i]);
    done(run, p);
    events.push(...F.startDare(run, id));
    return true;
  }])),
  witch: Object.fromEntries(Object.keys(D.BREWS).map((id) => [id, (run, p, e, act, events) => {
    C.drink(run, act.pid, id, events);
    C.addSanity(run, e[id].sanity);
    say(events, e[id].say);
    return true;
  }])),
  camera: {
    all(run, p, e, act, events) {
      run.foesNext.held = e.all.held;
      run.foesNext.cracked = e.all.cracked;
      const pid = pick(run, run.party);
      C.addMax(run, pid, -e.all.fade, events);
      events.push({ t: "fade", who: pid });
      say(events, e.all.say);
      return true;
    },
    double(run, p, e, act, events) {
      raise(run, act.pid, "guard", -e.double.guard, events);
      return hollow(run, e.double, act.pid, events);
    },
    both(run, p, e, act, events) {
      const a = run.pieces[act.a], b = run.pieces[act.b];
      const x = C.ownSkill(a).id, y = C.ownSkill(b).id;
      C.trade(run, a.id, x, y, events, { up: true });
      C.trade(run, b.id, y, x, events, { up: true });
      for (const q of [a, b]) C.addMax(run, q.id, -e.both.max, events);
      C.addSanity(run, e.both.sanity);
      say(events, e.both.say);
      return true;
    },
    develop(run, p, e, act, events) { C.addSanity(run, e.develop.sanity); run.foesNext.sharp = Math.max(run.foesNext.sharp || 0, e.develop.sharp); say(events, e.develop.say); C.addKnocks(run, e.develop.knocks, events); return true; },
  },
  friends: {
    tobias(run, p, e, act, events) { for (const x of C.held(run)) C.addMax(run, x.id, e.tobias.max, events); say(events, e.tobias.say); return true; },
    ines(run, p, e, act, events) { for (const x of C.held(run)) raise(run, x.id, "guard", e.ines.guard, events); say(events, e.ines.say); return true; },
    wren(run, p, e, act, events) { for (const x of C.held(run)) raise(run, x.id, "atk", e.wren.atk, events); say(events, e.wren.say); return true; },
  },
  tv: {
    watch(run, p, e, act, events) {
      const risk = e.watch.risk[p.step];
      C.addSanity(run, e.watch.sanity);
      if (risk && rand(run) < risk) {
        arrive(run, events);
        return true;
      }
      say(events, e.watch.say[p.step]);
      p.step++;
      const g = e.watch.gives[p.step - 1];
      if (g.max || g.atk) {
        for (const x of C.held(run)) { if (g.max) C.addMax(run, x.id, g.max); x.atk += g.atk || 0; }
        events.push({ t: "allUp", max: g.max || 0, atk: g.atk || 0 });
      }
      if (g.skill) { if (!unknownSkills(run).length) C.addButtons(run, 15, events); else freeSkill(run, e.watch.options - e.watch.passives, g.skill === "all" ? "all" : undefined, shuffle(run, Object.keys(D.HABITS)).slice(0, e.watch.passives)); }
      return p.step >= e.watch.notes.length;
    },
  },
};
/** act = {do, pid?, a?, b?, i?}. The event stays until an act ends it; what an act brings comes before it in the queue. */
export function eventAct(run, act) {
  const events = [], p = top(run, "event");
  if (!p) return events;
  const found = eventInfo(run).acts.find((x) => x.do === act?.do && (x.i === undefined || x.i === act.i));
  if (!found || found.off) return events;
  if (found.need === "piece" && !(own(run, act.pid) && (act.do !== "bury" || canBury(run, act.pid)))) return events;
  if (found.need === "brew" && !(own(run, act.pid) && C.canDrink(run.pieces[act.pid], act.do))) return events;
  if (found.need === "skill" && !(own(run, act.pid) && canOpen(run, act.pid) && C.knows(run.pieces[act.pid], act.out))) return events;
  if (found.need === "cross" && !(own(run, act.a) && own(run, act.b) && C.canCross(run.pieces[act.a], run.pieces[act.b]))) return events;
  if (found.need === "two" && !(own(run, act.a) && own(run, act.b) && act.a !== act.b)) return events;
  const e = D.EVENTS[p.id];
  if (act.do === "leave") {
    done(run, p);
    if (e.leave.sanity) C.addSanity(run, e.leave.sanity);
    say(events, e.leave.say);
    return events;
  }
  delete p.bound; // it has had something: from now on you may go
  const over = DO[p.id][act.do](run, p, e, act, events);
  const still = run.pending.includes(p);
  done(run, p);
  if (still && !over) push(run, p);
  makeRoom(run);
  return events;
}

/** The fx of the chair and of what is found in the house. */
function runFx(run, list, events) {
  for (const x of list) {
    if (run.over) return;
    const who = () => (x.who === "all" ? [...run.party, ...run.shelf] : run.party.length ? [pick(run, run.party)] : []);
    if (x.heal !== undefined) for (const id of who()) C.healPiece(run, id, x.heal, events);
    else if (x.hurtAll !== undefined) for (const id of [...run.party]) C.scratch(run, id, x.hurtAll, events);
    else if (x.buttons !== undefined) C.addButtons(run, x.buttons, events);
    else if (x.keepsake !== undefined) keepsakeChoice(run, x.keepsake, events);
    else if (x.skill !== undefined) freeSkill(run, x.skill);
    else if (x.sharpen !== undefined) { if (C.sharpenable(run).length) push(run, { type: "sharpen" }); }
    else if (x.head !== undefined) C.looseHead(run, events);
    else if (x.piece !== undefined) {
      const pool = C.rolePool(run);
      if (!pool.length) C.addButtons(run, 15, events);
      else if (run.party.length + run.shelf.length >= D.PARTY_MAX + D.SHELF_MAX) push(run, { type: "piece", options: C.meet(run, 1), carved: x.piece > 1 ? 2 : 0 });
      else { C.joinPiece(run, C.meet(run, 1)[0], events, x.piece > 1 ? 2 : 0); toArrange(run); }
    } else if (x.lose !== undefined) {
      for (const id of who()) C.losePiece(run, id, x.lose === "sold" ? "sold" : "died", events);
      C.standIn(run, events);
      if (!run.party.length) C.lose(run, events);
    }
  }
}

// ---------------------------------------------------------------- rewards
/** only: "one" puts at least one rare among them, "all" offers nothing else. */
export function skillOptions(run, n, only, who) {
  const all = unknownSkills(run, only === "all", who);
  const rare = shuffle(run, all.filter((id) => D.SKILLS[id].rare)), plain = shuffle(run, all.filter((id) => !D.SKILLS[id].rare));
  const out = only === "one" && rare.length ? [rare.pop()] : [];
  while (out.length < n && (rare.length || plain.length)) out.push((rand(run) < D.REWARD.rare && rare.length) || !plain.length ? rare.pop() : plain.pop());
  return out;
}

function keepsakeChoice(run, n, events, text) {
  const options = C.keepsakeOptions(run, n);
  if (!options.length) { C.addButtons(run, 15, events); return; }
  push(run, { type: "keepsake", options, ...(text && { text }) });
}
function pieceChoice(run, n, events) {
  const options = C.meet(run, n);
  if (!options.length) { C.addButtons(run, 15, events); return; }
  push(run, { type: "piece", options });
}
/** n cards, one of each kind while there is one: a skill to learn, something put on a skill, something put on an Attack, and more skills. fine: the skills are sharpened, one is a rare one. */
function cardChoice(run, n, fine) {
  const mine = C.held(run), skill = (id) => ({ kind: "skill", id, ...(fine && { up: true }) }), out = skillOptions(run, 1, fine ? "one" : undefined).map(skill);
  const mods = shuffle(run, mine.flatMap((p) => C.skillsOf(p).filter((s) => C.modsFor(p, s.id).length).map((s) => ({ p, s }))))[0];
  if (mods) out.push({ kind: "mod", id: pick(run, C.modsFor(mods.p, mods.s.id)), pid: mods.p.id, skill: mods.s.id });
  const bare = shuffle(run, mine.filter((p) => !p.edge))[0];
  if (bare) out.push({ kind: "edge", id: pick(run, Object.keys(D.EDGES)), pid: bare.id });
  // now and then, one that is better than any other, but only in the place of something
  if (mine.some((p) => C.skillsOf(p).length > 1) && rand(run) < D.REWARD.swap) {
    const id = skillOptions(run, 4).find((x) => !out.some((o) => o.id === x));
    if (id) { if (out.length >= n) out.splice(1 + randInt(run, out.length - 1), 1); out.push(C.finished(run, id)); }
  }  // or something small, to be used up
  else if (rand(run) < D.REWARD.item) { if (out.length >= n) out.pop(); out.push({ kind: "item", id: C.anyItem(run, C.items(run)) }); }
  for (const id of skillOptions(run, n + 3)) if (out.length < n && !out.some((o) => o.id === id)) out.push(skill(id));
  if (out.length) push(run, { type: "reward", options: out });
}
/** A chest, where the last of them stood. What is in it is only settled when it is opened. */
export function openChest(run, open = true) {
  const events = [], p = top(run, "chest"), c = p && D.CHESTS[p.kind];
  if (!p) return events;
  done(run, p);
  if (!open) return events;
  if (c.buttons) C.addButtons(run, c.buttons, events);
  if (c.item && !C.takeItem(run, C.anyItem(run, C.items(run)), events)) C.addButtons(run, D.PEDLAR.item / 2, events);
  if (c.relics) keepsakeChoice(run, c.relics + (p.kind === "elite" && has(run, "coin") ? 1 : 0), events);
  cardChoice(run, c.cards, c.fine);
  return events;
}
/** reward: i = option, or -1 to walk on (not if it must). A swap needs pid and forget as well, the skill that goes, if they aren't settled. A skill or a carving needs pid; forget when the piece already holds two learnt skills. */
export function chooseReward(run, i, pid, forget) {
  const events = [], p = top(run, "reward");
  if (!p) return events;
  if (i < 0) {
    if (p.must) return events;
    done(run, p);
    if (!p.free) C.addButtons(run, D.BUTTONS.skip, events);
    return events;
  }
  const o = p.options[i];
  if (!o) return events;
  if (o.kind === "swap") {
    const who = o.pid || pid;
    if (!own(run, who) || !C.trade(run, who, o.out || forget, o.id, events, o)) return events;
  } else if (o.kind === "keepsake") C.takeKeepsake(run, o.id, events);
  else if (o.kind === "item") { if (!C.takeItem(run, o.id, events, forget)) return events; }
  else if (o.kind === "mod") { (run.pieces[o.pid].mods ||= {})[o.skill] = o.id; events.push({ t: "sharpen", who: o.pid, id: o.skill }); }
  else if (o.kind === "edge") { run.pieces[o.pid].edge = o.id; events.push({ t: "edge", who: o.pid, id: o.id }); }
  else if (!run.party.includes(pid) && !run.shelf.includes(pid)) return events;
  else if (o.kind === "carve") C.carve(run, pid, o.stat, events);
  else if (o.kind === "passive") { run.pieces[pid].passive = o.id; events.push({ t: "passive", who: pid, id: o.id }); }
  else if (!C.learn(run, pid, o.id, forget, events, !!o.up)) return events;
  done(run, p);
  makeRoom(run);
  return events;
}

/** One of the three that a boss leaves. There is no going without. */
export function chooseTrophy(run, i) {
  const events = [], p = top(run, "trophy");
  if (!p?.options[i]) return events;
  done(run, p);
  C.takeTrophy(run, p.options[i], events);
  return events;
}
export function chooseKeepsake(run, i) {
  const events = [], p = top(run, "keepsake");
  if (!p || (i >= 0 && !p.options[i])) return events;
  done(run, p);
  if (i >= 0) C.takeKeepsake(run, p.options[i], events);
  makeRoom(run);
  return events;
}
export function chooseCarve(run, pid, stat) {
  const events = [], p = top(run, "carve");
  if (!p || !D.CARVE[stat] || !(run.party.includes(pid) || run.shelf.includes(pid))) return events;
  done(run, p);
  C.carve(run, pid, stat, events);
  return events;
}
export function chooseSharpen(run, pid, skillId) {
  const events = [], p = top(run, "sharpen");
  if (p && C.sharpen(run, pid, skillId, events)) done(run, p);
  return events;
}
/** Take piece i (-1 leaves them). With a full shelf, leaveId is the one that stays here. */
export function takePiece(run, i, leaveId) {
  const events = [], p = top(run, "piece");
  if (!p) return events;
  if (i < 0) { done(run, p); events.push({ t: "say", text: D.PIECE_TEXT.left }); return events; }
  const id = p.options[i];
  if (!id) return events;
  if (run.party.length + run.shelf.length >= D.PARTY_MAX + D.SHELF_MAX) {
    if (!run.party.includes(leaveId) && !run.shelf.includes(leaveId)) return events;
    C.losePiece(run, leaveId, "left", events);
  }
  done(run, p);
  C.joinPiece(run, id, events, p.carved || 0);
  toArrange(run);
  return events;
}

// ---------------------------------------------------------------- after a fight
export function finishFight(run) {
  const events = [], f = run.fight;
  if (!f || !f.over) return events;
  run.fight = null;
  run.roll = null;
  if (f.over === "lost") { if (!run.over) C.lose(run, events, f.types); return events; } // lost in an older save, where that wasn't the end
  run.stats.fights++;
  for (const id of run.party) { const x = D.HABITS[run.pieces[id].passive]; if (x?.heal) C.healPiece(run, id, x.heal, events); }
  if (has(run, "stub")) for (const id of run.party) C.healPiece(run, id, D.KEEP_N.stub, events);
  if (has(run, "countbook")) for (const id of run.party) C.healPiece(run, id, Math.ceil(run.pieces[id].max * D.TROPHY_N.heal), events);
  if (C.heir(run, "spoon")) for (const id of run.party) C.healPiece(run, id, D.HEIR_N.spoon, events);
  if (!(f.kind === "boss" && run.act >= 3)) wearOff(run, Object.keys(f.pieces), events);
  // a place that has become empty stays empty; it is said once
  if (run.party.length < D.PARTY_MAX && !run.gapSaid && Object.values(run.pieces).some((p) => p.status === "dead")) { run.gapSaid = true; say(events, D.TEXT.gap); say(events, D.TEXT.dug); }
  comeBack(run, events);
  const [lo, hi] = D.BUTTONS[f.kind] || D.BUTTONS.fight;
  C.addButtons(run, lo + randInt(run, hi - lo + 1), events);
  if (f.kind === "boss") {
    run.stats.bosses++;
    if (run.act < 3) C.mark(run, `boss${run.act + 1}`);
    C.addSanity(run, D.SANITY.boss);
    const boss = D.ENEMIES[f.types[0]];
    if (boss.head && !run.heads.includes(boss.head)) { run.heads.push(boss.head); events.push({ t: "head", id: boss.head }); }
    if (run.act === 0 && D.TRIO.every((id) => run.party.includes(id) || run.shelf.includes(id))) C.mark(run, "trio");
    // everything has been found: he falls, and the board turns over
    if (run.act === 3 && run.whole) {
      for (const id of [...run.party, ...run.shelf]) C.healPiece(run, id, Math.ceil(run.pieces[id].max * D.ACT_HEAL), events);
      push(run, { type: "turn" });
      return events;
    }
    if (run.act >= 3) {
      if (run.act === D.LAST.act) {
        C.mark(run, "boss4");
        if (run.named) { push(run, { type: "final" }); return events; }
        // nobody called her by her name: she sits down again
        C.mark(run, "wins");
        say(events, D.FINAL.unnamed);
        run.over = { won: true, shut: true, her: true, ending: null, act: run.act };
        events.push({ t: "over", won: true, shut: true });
        return events;
      }
      // the front door is still nailed up: he has fallen, and there is nowhere to go
      C.mark(run, "wins");
      run.over = { won: true, shut: true, ending: null, act: run.act, short: !run.nails, line: run.nails ? D.NIGHT.shut[2] : D.NIGHT.short };
      events.push({ t: "over", won: true, shut: true });
      return events;
    }
    const left = C.trophyOptions(run, f.types[0]);
    run.pending.unshift(...(left.length ? [{ type: "trophy", boss: f.types[0], options: left }] : []), { type: "chest", kind: "boss" });
    pieceChoice(run, 2, events);
    for (const id of [...run.party, ...run.shelf]) C.healPiece(run, id, Math.ceil(run.pieces[id].max * D.ACT_HEAL), events);
    push(run, { type: "house", visit: run.act });
    return events;
  }
  // there is a chest after every fight; what was fought for, and what an elite guards, is better
  const kind = f.prize || (f.kind === "elite" ? "elite" : f.kind === "fight" ? "plain" : null);
  if (kind) run.pending.unshift({ type: "chest", kind }); // before anything else: it stands where they fought
  if (f.kind === "elite") { C.mark(run, "elites"); run.stats.elites++; }
  return events;
}

// ---------------------------------------------------------------- who stands where
/** The team can be arranged when somebody has joined, and where a camp or an event offers it. It comes before anything else that waits. */
function toArrange(run) { if (!run.over && !run.pending.some((p) => p.type === "arrange")) run.pending.unshift({ type: "arrange" }); }
export const canSwap = (run) => !run.over && !run.fight && run.pending[0]?.type === "arrange";
/** to: "front" | "back" | "shelf". withId: they change places. Returns true if it was done. */
export function arrangePiece(run, id, to, withId) {
  const on = (x) => run.party.includes(x), side = (x) => run.shelf.includes(x);
  if (!canSwap(run) || !(on(id) || side(id))) return false;
  if (withId) {
    if (withId === id || !(on(withId) || side(withId)) || (side(id) && side(withId))) return false;
    const a = run.pieces[id], b = run.pieces[withId], row = a.row;
    if (on(id) && on(withId)) { if (a.row === b.row) return false; a.row = b.row; b.row = row; return true; }
    const [out, into] = on(id) ? [a, b] : [b, a];
    into.row = out.row;
    return swapPieces(run, out.id, into.id);
  }
  if (to === "shelf") return on(id) && swapPieces(run, id, null);
  if (to !== "front" && to !== "back") return false;
  if (side(id) && !swapPieces(run, null, id)) return false;
  const moved = run.pieces[id].row !== to;
  run.pieces[id].row = to;
  return moved || on(id);
}
export function arrangeDone(run) { const p = top(run, "arrange"); if (p) done(run, p); return []; }
/** Board and shelf: out leaves the board, into comes on. Either may be null. */
export function swapPieces(run, out, into) {
  if (!canSwap(run)) return false;
  if (out && !run.party.includes(out)) return false;
  if (into && !run.shelf.includes(into)) return false;
  if (!into && (!out || run.party.length < 2 || run.shelf.length >= D.SHELF_MAX)) return false;
  if (!out && (!into || run.party.length >= D.PARTY_MAX)) return false;
  if (out) { run.party = run.party.filter((x) => x !== out); run.shelf.push(out); run.pieces[out].status = "shelf"; }
  if (into) { run.shelf = run.shelf.filter((x) => x !== into); run.party.push(into); run.pieces[into].status = "party"; }
  return true;
}
export const campHeal = (run) => D.CAMP_HEAL + 0.12 * up(run, "rest");
export function campRest(run) {
  const events = [], p = top(run, "camp");
  if (!p || p.warmed) return events;
  done(run, p);
  for (const id of [...run.party, ...run.shelf]) C.healPiece(run, id, Math.ceil(run.pieces[id].max * campHeal(run)), events);
  C.addSanity(run, D.SANITY.camp);
  events.push({ t: "say", text: pick(run, D.CAMP_TEXT.rested) });
  return events;
}
/** Instead of resting: the team is arranged anew. */
export function campSwap(run) {
  const events = [], p = top(run, "camp");
  if (!p || p.warmed || C.held(run).length < 2) return events;
  done(run, p);
  C.addSanity(run, D.SANITY.camp);
  events.push({ t: "say", text: D.CAMP_TEXT.swapped });
  toArrange(run);
  return events;
}
export function campSharpen(run, pid, skillId) {
  const events = [], p = top(run, "camp");
  if (!p || p.warmed || !C.sharpen(run, pid, skillId, events)) return events;
  done(run, p);
  C.addSanity(run, D.SANITY.camp);
  events.push({ t: "say", text: D.CAMP_TEXT.sharpened });
  return events;
}
const warmChance = (run, pid) => D.WARM.chance[Math.min(run.warmed[pid] || 0, D.WARM.chance.length - 1)];
/** {rest, sharpen, warm:[{pid, chance, off}], warmed} */
export function campInfo(run) {
  const p = top(run, "camp");
  if (!p) return null;
  const alone = C.held(run).length < 2;
  return { rest: !p.warmed, swap: !p.warmed && !alone, sharpen: !p.warmed && C.sharpenable(run).length > 0, warmed: !!p.warmed,
    warm: C.held(run).map((x) => ({ pid: x.id, chance: warmChance(run, x.id), off: alone && warmChance(run, x.id) > 0 })) };
}
/** Closer to the fire. Safe the first time; after that, those who sit there may keep it. */
export function campWarm(run, pid) {
  const events = [], p = top(run, "camp");
  if (!p || !own(run, pid)) return events;
  const chance = warmChance(run, pid);
  if (chance > 0 && C.held(run).length < 2) return events;
  p.warmed = true;
  run.warmed[pid] = (run.warmed[pid] || 0) + 1;
  if (chance > 0 && rand(run) < chance) {
    events.push({ t: "taken", who: pid });
    say(events, D.CAMP_TEXT.taken);
    give(run, pid, events);
  } else {
    raise(run, pid, "atk", D.WARM.atk, events);
    C.addMax(run, pid, D.WARM.max, events);
    say(events, pick(run, D.CAMP_TEXT.closer));
  }
  return events;
}
export function campLeave(run) { const p = top(run, "camp"); if (p) done(run, p); return []; }

// ---------------------------------------------------------------- the saw
/** The first half. The head comes off, and with it its own skill and one that it had learnt. It can't be taken back; what goes on comes next. */
export function sawCut(run, pid) {
  const events = [], s = top(run, "saw"), p = run.pieces[pid];
  if (!s || s.pid || !p || !(run.party.includes(pid) || run.shelf.includes(pid))) return events;
  s.pid = pid;
  const lost = [], own = C.ownSkill(p)?.id;
  let cut = null; // still in the basket
  if (p.head !== "bare") {
    if (own) lost.push(own);
    if (C.slotted(p).length) lost.push(pick(run, C.slotted(p)).id);
    cut = p.head === "own" ? pid : p.head;
    if (p.head === "own") p.ownHead = false;
    run.heads.push(cut);
    C.noHead(p);
    p.learnt = p.learnt.filter((x) => !lost.includes(x.id));
    for (const id of lost) { delete p.mods?.[id]; delete p.slow?.[id]; }
    C.omen(run, "blood", events);
    C.addSanity(run, D.SANITY[C.isStarter(run, pid) ? "sawStarter" : "saw"]);
  }
  // strange heads: those in the case, and others until there are enough; one that somebody wears only if it must be
  const kept = run.heads.slice(0, cut ? -1 : undefined), mine = [...new Set(kept.filter((h) => D.HEADS[h]))], worn = new Set([cut, ...C.held(run).map((q) => q.head)]);
  const others = shuffle(run, Object.keys(D.HEADS).filter((h) => !mine.includes(h))).sort((x, y) => worn.has(x) - worn.has(y));
  const fresh = others.filter((h, i) => !worn.has(h) ? i < D.SAW_HEADS : i + mine.length < D.SAW_HEADS), out = [...fresh, ...mine];
  // each has a way to strike or to stand that nobody was carved with: at least one of both, and none that somebody has already
  const has_ = C.held(run).map((q) => q.stroke), of = (guard) => shuffle(run, Object.keys(D.STROKES).filter((k) => !!D.STROKES[k].guard === guard && !has_.includes(k))), hit = of(false), hold = of(true), ways = [hit.pop(), hold.pop()], rest = shuffle(run, [...hit, ...hold]);
  while (ways.length < out.length) ways.push(rest.pop());
  shuffle(run, ways);
  s.offers = shuffle(run, out).map((head, i) => ({ head, stroke: ways[i], skill: pick(run, D.HEADS[head].skills.filter((x) => !(D.SKILLS[x].close && D.ROLES[pid].far))), ...(mine.includes(head) && { loose: true }) }));
  if (kept.includes(pid)) s.offers.push({ head: "own", loose: true });
  s.whole = true;
  s.lost = lost;
  events.push({ t: "cut", who: pid, lost });
  return events;
}
/** What can go on now: {head: an id, or "own" for the head that was carved for it, stroke: the Attack or the Guard it brings, skill: its skill, loose: from the case}. knows: only in games from before that. */
export function sawOffers(run) {
  const s = top(run, "saw");
  if (!s?.pid) return [];
  if (s.whole) return s.offers;
  return [...s.offers, ...run.heads.slice(0, s.lost.length ? -1 : undefined).map((h) => ({ head: h === s.pid ? "own" : h, knows: null, loose: true }))];
}
/** The second half: a new head, its skill sharpened. */
export function sawTake(run, i) {
  const events = [], s = top(run, "saw"), o = sawOffers(run)[i];
  if (!o) return events;
  const pid = s.pid, p = run.pieces[pid];
  done(run, s);
  if (o.loose) run.heads.splice(run.heads.indexOf(o.head === "own" ? pid : o.head), 1);
  Object.assign(p, { head: o.head, stroke: o.stroke || null, brought: o.skill || null });
  if (o.head === "own") p.ownHead = true;
  else C.deed(run, pid, "head");
  p.ownUp = true;
  p.learnt = p.learnt.filter((x) => x.id !== C.headInfo(p).skill);
  if (o.knows) C.learn(run, pid, o.knows, C.learnFull(p) ? C.slotted(p)[0].id : undefined);
  events.push({ t: "saw", who: pid, head: o.head, hp: p.hp, max: p.max }, { t: "say", text: o.head === "own" ? D.SAW_TEXT.back : pick(run, D.SAW_TEXT.done) });
  return events;
}
export function sawLeave(run) { const p = top(run, "saw"); if (p && !p.pid) done(run, p); return []; }

// ---------------------------------------------------------------- the Mouth
export function canFeed(run, kind, pid) {
  if (!(run.party.includes(pid) || run.shelf.includes(pid))) return false;
  if (kind === "piece") return run.party.length + run.shelf.length > 1 && !!D.ROLES[pid].relic; // the great ones carry nothing it wants
  return kind === "head" && run.pieces[pid].head !== "bare";
}
/** Whether it has to be fed. */
export const mouthHolds = (run) => !!top(run, "mouth")?.bound && C.held(run).some((p) => canFeed(run, "piece", p.id) || canFeed(run, "head", p.id));
/** kind: "piece" | "head" | "nothing" */
export function mouthGive(run, kind, pid) {
  const events = [], m = top(run, "mouth");
  if (!m) return events;
  if (kind === "nothing") {
    if (mouthHolds(run)) return events;
    done(run, m);
    C.addSanity(run, D.SANITY.refuse);
    events.push({ t: "say", text: D.MOUTH.rude });
    return events;
  }
  if (!canFeed(run, kind, pid)) return events;
  done(run, m);
  for (const text of D.MOUTH.fed) events.push({ t: "say", text });
  if (kind === "piece") {
    C.losePiece(run, pid, "fed", events);
    C.gainRelic(run, D.ROLES[pid].relic, events);
    makeRoom(run);
    C.standIn(run, events);
    for (const id of [...run.party, ...run.shelf]) C.healPiece(run, id, Math.ceil(run.pieces[id].max * D.MOUTH_HEAL), events);
  } else {
    const p = run.pieces[pid];
    if (p.head === "own") p.ownHead = false;
    C.noHead(p);
    C.deed(run, pid, "head");
    C.addSanity(run, D.SANITY[C.isStarter(run, pid) ? "fedStarter" : "fed"]);
    events.push({ t: "saw", who: pid, head: "bare", from: null, hp: p.hp, max: p.max });
    for (const id of [...run.party, ...run.shelf]) if (id !== pid) {
      run.pieces[id].roll += 2;
      events.push({ t: "carve", who: id, stat: "roll", n: 2 });
    }
  }
  return events;
}

// ---------------------------------------------------------------- the pedlar
export const price = (run, item) => Math.round(D.PEDLAR[item] * (has(run, "bill") ? 2 / 3 : 1));
function pedlarStock(run) {
  const oil = rand(run) < 0.5;
  const left = Object.keys(D.HEADS).filter((h) => !run.heads.includes(h) && !Object.values(run.pieces).some((p) => p.head === h));
  return { type: "pedlar", skills: skillOptions(run, D.PEDLAR.stock.skills), keepsakes: C.keepsakeOptions(run, D.PEDLAR.stock.relics), items: shuffle(run, Object.keys(D.ITEMS)).slice(0, D.PEDLAR.stock.items), head: left.length ? pick(run, left) : null, oil, knock: !oil };
}
export function pedlarPrice(run, item, i = 0) {
  const p = top(run, "pedlar");
  if (item === "skill") return price(run, "skill") * (p && D.SKILLS[p.skills[i]]?.rare ? 2 : 1);
  if (item === "keepsake") return price(run, "keepsake");
  return price(run, item);
}
/** item: "skill" (i, pid, forget) | "keepsake" (i) | "item" (i, forget: which one stays behind) | "head" | "oil" | "knock" */
export function pedlarBuy(run, item, i = 0, pid, forget) {
  const events = [], p = top(run, "pedlar");
  if (!p) return events;
  const cost = pedlarPrice(run, item, i);
  if (run.buttons < cost) return events;
  if (item === "skill") {
    if (!p.skills[i] || !(run.party.includes(pid) || run.shelf.includes(pid)) || !C.learn(run, pid, p.skills[i], forget, events)) return events;
    p.skills[i] = null;
  } else if (item === "keepsake") {
    if (!p.keepsakes[i]) return events;
    C.takeKeepsake(run, p.keepsakes[i], events);
    p.keepsakes[i] = null;
    makeRoom(run);
  } else if (item === "item") {
    if (!p.items?.[i] || !C.takeItem(run, p.items[i], events, forget)) return events;
    p.items[i] = null;
  } else if (item === "head") {
    if (!p.head) return events;
    run.heads.push(p.head);
    events.push({ t: "head", id: p.head });
    p.head = null;
  } else if (item === "oil") {
    if (!p.oil) return events;
    for (const id of [...run.party, ...run.shelf]) C.healPiece(run, id, 10, events);
    p.oil = false;
  } else if (item === "knock") {
    if (!p.knock) return events;
    C.addKnocks(run, 1, events);
    p.knock = false;
  } else return events;
  C.addButtons(run, -cost, events);
  return events;
}
export function pedlarSell(run, pid) {
  const events = [], p = top(run, "pedlar");
  if (!p || !(run.party.includes(pid) || run.shelf.includes(pid)) || run.party.length + run.shelf.length < 2) return events;
  C.losePiece(run, pid, "sold", events);
  C.standIn(run, events);
  C.addButtons(run, D.PEDLAR.sell, events);
  events.push({ t: "say", text: D.PEDLAR_TEXT.sell });
  return events;
}
export function pedlarLeave(run) { const p = top(run, "pedlar"); if (p) done(run, p); return []; }

// ---------------------------------------------------------------- the chair
export function canStake(run, i) {
  const s = D.CHAIR.stakes[i];
  if (!s || (s.needs && run.buttons < s.needs)) return false;
  if (i === 2 && run.party.length + run.shelf.length < 2) return false;
  return true;
}
/** Whether it won't take no for an answer. */
export const chairHolds = (run) => !!top(run, "chair")?.bound && D.CHAIR.stakes.some((s, i) => !s.none && canStake(run, i));
export function chairPlay(run, i) {
  const events = [], p = top(run, "chair");
  if (!p || !canStake(run, i) || (D.CHAIR.stakes[i].none && chairHolds(run))) return events;
  done(run, p);
  const s = D.CHAIR.stakes[i];
  if (s.none) return events;
  let theirs, mine;
  do { theirs = 1 + randInt(run, D.DIE); mine = C.rollDie(run); } while (mine === theirs);
  events.push({ t: "dice", mine, theirs });
  events.push({ t: "say", text: mine > theirs ? D.CHAIR.win : D.CHAIR.lose });
  runFx(run, mine > theirs ? s.win : s.lose, events);
  return events;
}

// ---------------------------------------------------------------- the house between boards
export function enterHouse(run) {
  const events = [], p = top(run, "house");
  if (!p) return events;
  done(run, p);
  run.house = { visit: p.visit, time: D.LAMP + D.LAMP_MORE * up(run, "lamp"), taken: [], solved: false };
  smallFinds(run);
  return events;
}
/** What lies there this time: drawn when you get up. One of them stays with you, so that they never crowd the table. */
export function smallFinds(run) {
  const h = run.house;
  if (h.lie) return h.lie;
  const all = shuffle(run, Object.keys(D.SMALL)), kept = all.filter((id) => D.SMALL[id].n && !run.small?.includes(id)).slice(0, 1);
  return (h.lie = shuffle(run, [...kept, ...all.filter((id) => D.SMALL[id].now)].slice(0, D.SMALL_LIE + (has(run, "key") ? 1 : 0))));
}
export function takeFind(run, id) {
  const events = [], h = run.house;
  if (!h || run.pending.length || h.taken.includes(id) || !smallFinds(run).includes(id)) return events;
  h.taken.push(id);
  C.takeSmall(run, id, events);
  return events;
}
export const PUZZLE_IDS = ["clock", "phone", "mirror"];
/** The view has checked the answer. */
export function solvePuzzle(run) {
  const events = [], h = run.house;
  if (!h || h.solved) return events;
  const id = PUZZLE_IDS[h.visit], z = D.PUZZLES[id];
  h.solved = true;
  if (run.puzzles[id]) return events;
  run.puzzles[id] = true;
  run.stats.pages++;
  for (const k in z.reward) run.perks[k] += z.reward[k];
  if (z.reward.hp) for (const p of Object.values(run.pieces)) if (p.hp > 0) { p.max += z.reward.hp; p.hp += z.reward.hp; }
  events.push({ t: "puzzle", id, text: z.got }, { t: "page", i: h.visit, text: D.PAGES[h.visit] });
  return events;
}
/** The board is turned over. */
export function turnBoard(run) {
  const events = [], p = top(run, "turn");
  if (!p) return events;
  done(run, p);
  layBoard(run, D.LAST.act);
  events.push({ t: "board", act: run.act });
  return events;
}
export function leaveHouse(run) {
  const events = [];
  if (!run.house || run.pending.length) return events;
  run.house = null;
  C.addSanity(run, D.SANITY.act);
  layBoard(run, run.act + 1);
  events.push({ t: "board", act: run.act });
  return events;
}

// ---------------------------------------------------------------- the last choice
/** The door is open. Who can be taken along: everybody of the three you sat down with that you didn't give away yourself. */
export function finalOptions(run) {
  if (run.peace) return [{ id: "forget", ...D.FINAL.forget }];
  if (relic(run, "day")) return [{ id: "strange", ...D.FINAL.strange }];
  const who = C.friends(run), here = who.filter((x) => x.fate !== "given");
  if (!here.length) return [{ id: "go", ...D.FINAL.go }];
  return [{ id: "all", ...D.FINAL.all, ...(here.length < who.length && { note: D.FINAL.some }) }, { id: "leave", ...D.FINAL.leave }];
}
export function finalChoice(run, id) {
  const events = [], p = top(run, "final");
  if (!p || !finalOptions(run).some((o) => o.id === id)) return events;
  done(run, p);
  const [ending, how] = { all: ["A", C.friends(run).some((x) => x.fate === "given") ? "cold" : ""], go: ["B", ""], forget: ["C", ""], leave: ["E", "left"], strange: ["E", "strange"] }[id];
  if (ending !== "A") for (const x of C.friends(run)) if (x.fate === "here") C.deed(run, x.pid, "left");
  C.mark(run, "wins");
  run.over = { won: true, ...C.lastly(run, ending, how) };
  events.push({ t: "over", won: true, ending });
  return events;
}
