// What is kept between games: what was found in the house, its places, descriptions, things seen, endings. Pure: plain JSON, no DOM.
import * as D from "./data.js";
import * as C from "./core.js";
import { posted } from "./fight.js";

export function freshMeta() {
  return { v: 6, heirlooms: {}, tally: C.freshTally(), found: {}, rooms: [], drift: [], hung: [], bring: null, diary: {}, shade: false, runs: 0, wonAt: null, deaths: 0, puzzles: {}, endings: {}, pages: {},
    about: {}, runsWith: {}, marked: {}, greet: "none", seen: { kinds: {}, verses: {}, hints: {}, keepsakes: {} }, youUnlocked: false };
}
// what the marks on the doorframe used to buy, as things found in the house
const OLD = { hp: ["wax1", "wax2", "wax3", "wax4"], atk: ["whetstone", "gouge"], guard: ["baize", "offcut"], knock: ["knocker", "beak"], rest: ["bellows", "tongs"], skill: ["page"], keep: ["toykey"],
  pocket: ["tin"], lamp: ["oilcan"], choose: ["lens"], soldier: ["soldier"], gambler: ["gambler"], doctor: ["doctor"], shield: ["shield"] };
/** Brings what an older version kept up to date. Nothing that was earned is lost. */
/** A game that was saved with fewer HP all round: everybody gets their share, once. */
export function refit(run) {
  if (!run || run.refit) return run;
  const more = (q, n) => { q.max = Math.round(q.max * n); if (q.hp > 0) q.hp = Math.min(q.max, Math.max(1, Math.round(q.hp * n))); };
  for (const p of Object.values(run.pieces)) more(p, D.REFIT.ours);
  for (const e of run.fight?.foes || []) { more(e, D.REFIT.theirs); e.plan = e.plan.filter((m) => m.k !== "wind"); }
  run.refit = 1;
  return run;
}
export function migrate(old) {
  const meta = { ...freshMeta(), ...old };
  if (meta.wonAt == null && Object.keys(meta.endings).length) meta.wonAt = meta.runs; // finished before anybody counted
  if (!old || old.v >= 6) return meta;
  meta.v = 6;
  meta.tally = { ...C.freshTally(), ...old.milestones, runs: meta.runs };
  for (const id in old.upgrades || {}) for (const x of (OLD[id] || []).slice(0, old.upgrades[id])) meta.found[x] = true;
  for (const [id, x] of Object.entries(D.LOOT)) if (x.kind === "heirloom" && (meta.heirlooms[x.id] || 0) >= x.level) meta.found[id] = true;
  for (const k of ["marks", "earned", "upgrades", "milestones", "between"]) delete meta[k];
  return meta;
}

// ---------- the house: what has been found in it ----------
/** {hp: 2, atk: 1, ...}: what everything found adds to a game. */
export function upgradesOf(meta) {
  const u = {};
  for (const id in meta.found) for (const [k, n] of Object.entries(D.LOOT[id]?.up || {})) u[k] = (u[k] || 0) + n;
  return u;
}
/** The three that come to the next game. */
export const bringing = (meta) => (meta.bring?.length === D.PARTY_MAX && new Set(meta.bring).size === D.PARTY_MAX && meta.bring.every((id) => D.BRING.includes(id)) ? meta.bring : D.STARTERS);
/** One of the six takes the place of one of the three. */
export function bring(meta, id, out) {
  const three = [...bringing(meta)], i = three.indexOf(out);
  if (i < 0 || three.includes(id) || !D.BRING.includes(id)) return false;
  three[i] = id;
  meta.bring = three;
  return true;
}
/** Every statue that is yours, the six included. */
export const statuesOf = (meta) => [...D.BRING, ...Object.keys(meta.found).filter((id) => D.LOOT[id]?.kind === "statue").map((id) => D.LOOT[id].role), ...(meta.youUnlocked ? ["you"] : [])];
/** Can this place be walked into? */
export const placeOpen = (meta, place) => meta.rooms.includes(place) && (!D.PLACES[place].needs || !!meta.found[D.PLACES[place].needs]);
/** Can it be found yet? What it waits for: other finds, a room, something done in a game. */
export const reachable = (meta, id) => { const w = D.LOOT[id].when; return !w || ((w.found || []).every((x) => meta.found[x]) && (!w.room || meta.rooms.includes(w.room)) && Object.entries(w.tally || {}).every(([k, n]) => (meta.tally[k] || 0) >= n)); };
/** The front door is free and the last square found: the board can be turned over. */
export const complete = (meta) => nailsLeft(meta) === 0 && !!meta.found.tile;
/** What still lies in a place. */
export const lootIn = (meta, place) => [...Object.keys(D.LOOT).filter((id) => D.LOOT[id].place === place && reachable(meta, id)), ...meta.drift.filter((d) => d.place === place).map((d) => d.id)].filter((id) => !meta.found[id]);
/** How many games it has taken: all of them, up to the first that had an ending. The scratches in the table. */
export const gamesPlayed = (meta) => meta.wonAt ?? meta.runs;
/** The letters of her name that have been found. */
export const letters = (meta) => D.HER.filter((_, i) => meta.found[D.HER_LETTERS[i]]);
/** She has been beaten, and nobody has called her by her name yet: what is said about that. "" if there is nothing to say. */
export function nameHint(meta) {
  if (!meta.tally.boss4 || meta.found.card) return "";
  const n = letters(meta).length;
  return n >= D.HER.length ? D.NIGHT.spell : n ? D.NIGHT.someLetters(n) : meta.diary?.name ? D.NIGHT.noLetters : D.NIGHT.page;
}
/** Finds something. Returns its entry in D.LOOT, or null if it was found before. */
export function find(meta, id) {
  const x = D.LOOT[id];
  if (!x || meta.found[id]) return null;
  meta.found[id] = true;
  if (x.kind === "heirloom") meta.heirlooms[x.id] = Math.max(meta.heirlooms[x.id] || 0, x.level);
  meta.drift = meta.drift.filter((d) => d.id !== id);
  return x;
}
export const nailsLeft = (meta) => D.NAILS.length - meta.hung.length;
/** What could be hung up by the front door (or pulled with) now. The pliers only when the others are done. */
export const hangable = (meta) => D.NAILS.filter((id) => meta.found[id] && !meta.hung.includes(id) && (id !== "pliers" || meta.hung.length === D.NAILS.length - 1));
export function hang(meta, id) {
  if (!hangable(meta).includes(id)) return false;
  meta.hung.push(id);
  return true;
}
// ---------- the torn diary ----------
const due = (meta, when) => Object.entries(when).some(([k, n]) => (k === "runs" ? meta.runs : meta.tally[k] || 0) >= n);
/** The page that lies in a room now, or null: the clue to her name before any other. Never on the first walk. */
export const pageAt = (meta, place) => (meta.runs > 1 && Object.keys(D.DIARY).sort((a, b) => !!D.DIARY[b].clue - !!D.DIARY[a].clue).find((id) => D.DIARY[id].place === place && !meta.diary?.[id] && due(meta, D.DIARY[id].when))) || null;
export const takePage = (meta, id) => { (meta.diary ||= {})[id] = true; };
/** Those that have been found, in her order. */
export const diaryPages = (meta) => Object.keys(D.DIARY).filter((id) => meta.diary?.[id]);
/** Whether the portrait in the parlour is hers: from the fourth game on, until it has been looked at. */
export const shadePicture = (meta) => !meta.shade && meta.runs >= D.SHADE.runs;

/** After a game: at most one new place; if none is due, something small lies in one you know. Returns {place} or {drift}. */
export function changeHouse(meta) {
  const due = Object.keys(D.PLACES).filter((id) => !meta.rooms.includes(id) && Object.entries(D.PLACES[id].when).some(([k, n]) => meta.tally[k] >= n));
  // once she has been beaten her name can be looked for: the attic comes first, and with it whatever else is still shut
  if (due.includes("attic")) { meta.rooms.push(...due); return { place: "attic" }; }
  if (due[0]) { meta.rooms.push(due[0]); return { place: due[0] }; }
  const next = Object.keys(D.LOOT).find((id) => D.LOOT[id].drift && !meta.found[id] && !meta.drift.some((d) => d.id === id));
  const rooms = meta.rooms.filter((id) => placeOpen(meta, id));
  if (!next || !rooms.length) return {};
  const d = { id: next, place: rooms[(meta.runs * 5 + 1) % rooms.length] };
  meta.drift.push(d);
  return { drift: d };
}

/** True the first time only. */
export function hint(meta, key) {
  if (meta.seen.hints[key]) return false;
  meta.seen.hints[key] = true;
  return true;
}
const WORST = ["fed", "sold", "left", "head", "hurt", "died"];
const worst = (deeds) => WORST.find((k) => deeds.includes(k)) || "kept";

/** Folds a finished run into meta, once, and lets the house change. Returns what changeHouse does. */
export function endRun(meta, run) {
  meta.runs++;
  if (!run.over?.won) meta.deaths++;
  else if (run.over.ending) {
    meta.endings[run.over.ending] = true;
    meta.wonAt ??= meta.runs;
    if (run.over.ending === "D") meta.youUnlocked = true;
  }
  if (run.tally) meta.tally = { ...run.tally, runs: meta.runs };
  const got = changeHouse(meta);
  Object.assign(meta.puzzles, run.puzzles);
  Object.assign(meta.pages, run.puzzles);
  for (const k in run.seen) { meta.seen.kinds[k] = true; meta.seen.verses[k] = true; }
  for (const k of run.keepsakes) meta.seen.keepsakes[k] = true;
  meta.marked = {};
  for (const id of Object.keys(run.pieces)) {
    const deeds = run.deeds[id] || [];
    meta.runsWith[id] = (meta.runsWith[id] || 0) + 1;
    const cut = deeds.some((k) => ["fed", "sold", "head"].includes(k));
    meta.about[id] = Math.max(meta.about[id] || 0, meta.runsWith[id] >= 8 ? 3 : cut || meta.runsWith[id] >= 4 ? 2 : 1);
    if (C.isStarter(run, id) || deeds.length) meta.marked[id] = worst(deeds);
  }
  const all = Object.values(run.deeds).flat();
  meta.greet = worst(all);
  return got;
}

/** What its card says of it: what was done to it last time, or as much as is known by now. from: a run, or meta. */
export function aboutOf(from, pid) {
  const m = from.marked?.[pid], n = from.about?.[pid] || 0;
  if (m && m !== "kept") return D.SCARS[pid]?.[m === "sold" ? "fed" : m] || D.MARKED[m];
  return n > 2 ? D.KNOWN[pid] : m && D.MARKED[m] && n < 2 ? D.MARKED[m] : D.ROLES[pid].about[n];
}
/** For piece cards. Also works before and after a fight. */
export function describe(run, pid) {
  const p = run.pieces[pid], role = D.ROLES[pid], head = C.headInfo(p);
  const m = run.marked[pid];
  const extra = (id) => D.EXTRA_DIE[C.heir(run, id)];
  // outside a fight a piece shows its base numbers alone: what is added to the die
  const atk = head.atk + p.atk + (D.EDGES[p.edge]?.atk || 0) + p.roll + C.up(run, "atk") + (C.relic(run, "cap") ? D.RELIC_N.cap : 0);
  const guard = role.guard + p.guard + p.roll + C.up(run, "guard") + (C.has(run, "leg") ? 2 : 0);
  return {
    name: role.name, headName: p.head === "own" ? "" : head.name, backs: [D.BACK[p.back], p.tv && { ...D.TURNED, good: "" }].filter(Boolean), edge: D.EDGES[p.edge] || null, about: p.back ? D.BACK[p.back].card : p.turned ? D.TAKEN.card : aboutOf(run, pid),
    marked: !!(m && D.MARKED[m]), hp: p.hp, max: p.max, atk, guard, atkDie: extra("milktooth"), guardDie: extra("knuckle"), far: head.far, basic: C.basicOf(p), guardWay: C.guardOf(p), passive: D.HABITS[p.passive] || null, brew: p.brew ? { ...D.BREWS[p.brew.id], left: p.brew.left } : null, post: role.post, posted: !!run.fight?.pieces[pid] && posted(run, pid),
    skills: C.skillsOf(p).map((s) => {
      const def = C.skillDef(s.id, s.up, s.mod);
      const plus = (def.base || 0) + p.roll + (def.ops.some((o) => o.dmg) ? p.atk : def.ops.some((o) => o.guard === "roll") ? p.guard : 0);
      return { id: s.id, name: def.name, icon: def.icon, cd: C.cdOf(run, def), up: s.up, own: s.own, slow: !!def.slow, mod: D.MODS[s.mod] || null, left: (def.slow && p.slow?.[s.id]) || 0,
        value: plus ? `die + ${plus}` : "the die" };
    }),
  };
}
