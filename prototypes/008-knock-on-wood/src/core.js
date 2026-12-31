// What rules.js and fight.js share: seeded random numbers, pieces and their heads, and everything gained or lost.
// Pure: plain JSON in `run`, no DOM.
import * as D from "./data.js";

export function rand(run) {
  run.rng = (run.rng + 0x6d2b79f5) >>> 0;
  let t = run.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randInt = (run, n) => Math.floor(rand(run) * n);
export const pick = (run, list) => list[randInt(run, list.length)];
export function shuffle(run, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = randInt(run, i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
/** Your die. The First Die never shows a one. */
export const rollDie = (run) => { const low = lowest(run); return low + randInt(run, D.DIE + 1 - low); };

// ---------- what you have ----------
export const has = (run, k) => run.keepsakes.includes(k) || !!run.trophies?.includes(k);
/** The least that your die can show. */
export const lowest = (run) => (has(run, "fork") ? D.TROPHY_N.die : relic(run, "firstDie") ? 2 : 1);
/** What a boss leaves: it takes up no room, and it stays until the game is over. */
export function takeTrophy(run, id, events) {
  if (!D.TROPHIES[id] || has(run, id)) return;
  (run.trophies ||= []).push(id);
  if (id === "saltlick") for (const p of Object.values(run.pieces)) { p.max += D.TROPHY_N.hp; if (p.hp > 0) p.hp += D.TROPHY_N.hp; }
  events?.push({ t: "trophy", id });
}
export const trophyOptions = (run, boss) => shuffle(run, Object.keys(D.TROPHIES).filter((k) => D.TROPHIES[k].boss === boss && !has(run, k))).slice(0, D.TROPHY_N.count);
export const relic = (run, k) => run.relics.includes(k);
export const up = (run, k) => run.up[k] || 0;
/** What a small find of the walk between two boards adds: 0 when it isn't yours. */
export const small = (run, id) => (run.small?.includes(id) ? D.SMALL[id].n || 0 : 0);
/** The small finds that lie on the table. */
export const smallKept = (run) => (run.small || []).filter((id) => D.SMALL[id]?.n);
export const party = (run) => run.party.map((id) => run.pieces[id]);
export const shelved = (run) => run.shelf.map((id) => run.pieces[id]);
export const held = (run) => [...party(run), ...shelved(run)];
/** One of the three that were brought: those are your friends. */
export const isStarter = (run, pid) => (run.first || D.STARTERS).includes(pid);
/** The three you sat down with, and who they are: [{ pid, who, fate }]. fate: "here" | "fell" (in a fight) | "given" (by you: laid down, fed, sold, buried). */
export function friends(run) {
  const first = run.first || D.STARTERS, left = Object.values(D.FRIEND).filter((who) => !first.some((id) => D.FRIEND[id] === who));
  return first.map((pid) => { const s = run.pieces[pid]?.status; return { pid, who: D.FRIEND[pid] || left.shift(), fate: ["fed", "sold"].includes(s) ? "given" : s === "dead" ? "fell" : "here" }; });
}
/** What an ending needs to know of the game: who came, who didn't, and what is left of you. */
export const lastly = (run, ending, how = "") => ({ ending, how, act: run.act, nameless: relic(run, "name"), friends: friends(run).map(({ who, fate }) => ({ who, fate })) });
/** How much of yourself you have given away. Your name counts twice. */
export const selfGiven = (run) => run.relics.filter((id) => D.RELICS[id].self).reduce((n, id) => n + (id === "name" ? 2 : 1), 0);
/** Too much of you is gone: you can't say no any more. */
export const cannotRefuse = (run) => selfGiven(run) >= D.SELF_LOST || run.sanity < D.SANITY.lowEnding;
export const pieceName = (pid) => D.ROLES[pid].name;

/** The head decides the attack number, its reach and the own skill. With one from the blade (stroke) the number and the reach stay what they were for this piece. noOwn: the head whose skill has been changed for another (that one is in learnt, with lieu). */
export function headInfo(p) {
  if (p.head === "bare") return { name: D.BARE.name, atk: D.BARE.atk, far: false, skill: null };
  const h = D.ROLES[carved(p)] || D.HEADS[p.head];
  return { name: p.head === "own" ? h.name : headName(p.head), atk: h.atk, far: !!h.far, lucky: !!h.lucky, skill: p.noOwn === p.head ? null : p.stroke ? p.brought : h.skill };
}
/** Whose Attack number and reach it has: its own, also with a head from the blade; or that of somebody else's head. */
const carved = (p) => (p.head === "own" || (p.stroke && p.head !== "bare") ? p.id : p.head);
/** What its plain Attack does besides the damage. It goes with the head. */
export const basicOf = (p) => (D.STROKES[p.stroke] && !D.STROKES[p.stroke].guard && D.STROKES[p.stroke]) || D.BASIC[p.head === "own" ? p.id : p.head] || D.BASIC.bare;
/** What its Guard does besides the Guard, or null. Only a head from the blade brings one. */
export const guardOf = (p) => (D.STROKES[p.stroke]?.guard ? D.STROKES[p.stroke] : null);
export const headName = (id) => (D.ROLES[id] || D.HEADS[id]).name;

/** How long a skill rests, in the one place that decides it. */
export function cdOf(run, def) {
  if (def.slow) return def.cd;
  return Math.max(D.MIN_CD, def.cd - (has(run, "whistle") || relic(run, "whistle") ? 1 : 0) - (relic(run, "finger") ? 1 : 0));
}
export function skillDef(id, sharpened, mod) {
  const s = D.SKILLS[id], m = D.MODS[mod];
  if (m) { const d = skillDef(id, sharpened); return { ...d, ops: [...d.ops, ...(m.ops || [])], cd: d.cd - (m.cd || 0), ...(d.base !== undefined && { base: d.base + (m.base || 0) }) }; }
  if (!sharpened) return s;
  const u = s.up;
  return { ...s, ops: u.ops || s.ops, base: s.base === undefined ? undefined : s.base + (u.base || 0), cd: s.cd - (u.cd || 0) };
}
/** [{id, up, own}] the head's skill first, or what stands in its place. */
export function skillsOf(p) {
  const own = headInfo(p).skill, mod = (s) => (p.mods?.[s.id] ? { ...s, mod: p.mods[s.id] } : s);
  const rest = p.learnt.filter((s) => s.id !== own).map((s) => ({ ...s, own: !!s.lieu }));
  return [...(own ? [{ id: own, up: p.ownUp, own: true }] : []), ...rest.filter((s) => s.own), ...rest.filter((s) => !s.own)].map(mod);
}
/** One of its skills as it is now, sharpened and with whatever has been put on it. */
export const defOf = (p, id) => { const s = skillsOf(p).find((x) => x.id === id); return s ? skillDef(id, s.up, s.mod) : null; };
/** What can be put on this skill. */
export function modsFor(p, id) {
  return p.mods?.[id] ? [] : modsOn(defOf(p, id));
}
function modsOn(d) {
  const fits = { enemy: d.target === "enemy", any: true, roll: d.base !== undefined && d.ops.some((o) => Object.values(o).includes("roll")), quick: !d.slow && d.cd > D.MIN_CD };
  return Object.keys(D.MODS).filter((m) => fits[D.MODS[m].on] && !(D.MODS[m].ops || []).some((o) => o.st && d.ops.some((x) => x.st === o.st && x.to === o.to)));
}
/** "melee", "ranged" or "both": as it was carved, and as its head is, if that is somebody else's. */
export function handOf(p) {
  const own = D.ROLES[p.id].hand, h = p.head === "bare" || carved(p) === p.id ? null : D.ROLES[p.head]?.hand || (D.HEADS[p.head].far ? "ranged" : "melee");
  return !h || h === own ? own : "both";
}
/** Can it use this skill at all? What says nothing of itself is for anybody. */
export const canUse = (p, id) => !D.SKILLS[id].kind || ["both", D.SKILLS[id].kind].includes(handOf(p));
export const knows = (p, id) => skillsOf(p).some((s) => s.id === id);
export const canLearn = (p, id) => !knows(p, id) && canUse(p, id);
/** The learnt skills that take up room, and that can be forgotten for another. */
export const slotted = (p) => p.learnt.filter((s) => !s.extra && !s.lieu);
/** How many skills it can hold, with its own. A skill from the altar (extra) needs no room, and leaves none to be made. */
export const slotsOf = (p) => D.SKILL_SLOTS + (p.room ? 1 : 0);
export const learnFull = (p) => slotted(p).length >= slotsOf(p) - 1;
export const canRoom = (p) => !p.room && !p.learnt.some((s) => s.extra);
/** Each of yours drinks from her bottles once, whichever it is; another one can the next time she is met. */
export const canDrink = (p, id) => !p.drunk?.length && (id !== "tongue" || canRoom(p));
/** What it can't do while the bottle is still in it: "skill", "guard", "attack", "heal". */
export const dry = (p, what) => !!p?.brew && D.BREWS[p.brew.id]?.no === what;
export function drink(run, pid, id, events) {
  const p = run.pieces[pid];
  p.brew = { id, left: D.BREWS[id].fights };
  (p.drunk ||= []).push(id);
  events?.push({ t: "drink", who: pid, id });
}
export function giveRoom(run, pid, events) { run.pieces[pid].room = 1; events?.push({ t: "room", who: pid }); }
/** What can go to make room for another: its own skill as well. */
export const forgettable = (p) => skillsOf(p).filter((s) => !s.extra);
/** forget: the skill to drop when it already holds as many as it can. Its own can go too; the new one then has that place. */
export function learn(run, pid, id, forget, events, up = false) {
  const p = run.pieces[pid];
  if (!p || !D.SKILLS[id] || D.SKILLS[id].own || !canLearn(p, id)) return false;
  if (learnFull(p) && ownSkill(p)?.id === forget) { if (!trade(run, pid, forget, id, null, { up })) return false; events?.push({ t: "skill", who: pid, id, out: forget }); return true; }
  const full = learnFull(p);
  if (full) {
    const i = p.learnt.findIndex((s) => s.id === forget && !s.extra && !s.lieu);
    if (i < 0) return false;
    p.learnt.splice(i, 1);
    if (p.mods) delete p.mods[forget];
    if (p.slow) delete p.slow[forget];
  }
  p.learnt.push({ id, up });
  events?.push({ t: "skill", who: pid, id, ...(full && { out: forget }) });
  return true;
}
/** Puts skill id where out was, for good; its own one can go as well. What had been done to the old one goes with it. */
export function trade(run, pid, out, id, events, { up = false, mod } = {}) {
  const p = run.pieces[pid], s = p && skillsOf(p).find((x) => x.id === out);
  if (!s || !D.SKILLS[id] || !canLearn(p, id)) return false;
  const i = p.learnt.findIndex((x) => x.id === out), now = { id, up };
  if (s.own) now.lieu = true;
  if (i >= 0 && p.learnt[i].extra) now.extra = true;
  if (i >= 0) p.learnt[i] = now;
  else { p.learnt.push(now); p.noOwn = p.head; p.ownUp = false; }
  if (p.mods) delete p.mods[out];
  if (p.slow) delete p.slow[out];
  if (mod) (p.mods ||= {})[id] = mod;
  events?.push({ t: "trade", who: pid, out, id });
  return true;
}
/** Can this one take skill id in the place of one that it has? */
export const canTrade = (p, id) => skillsOf(p).length > 0 && canLearn(p, id);
/** A skill to put in the place of another: sharpened, and with something on it already. */
export function finished(run, id) { const mods = modsOn(skillDef(id, true)); return { kind: "swap", id, up: true, ...(mods.length && { mod: pick(run, mods) }) }; }
/** The head's own skill, or null. */
export const ownSkill = (p) => skillsOf(p).find((s) => s.own) || null;
/** Can these two have each other's own skill? */
export function canCross(a, b) {
  const x = ownSkill(a), y = ownSkill(b);
  return !!x && !!y && a.id !== b.id && canLearn(b, x.id) && canLearn(a, y.id);
}
/** When a head goes, so does what stood in the place of its skill. */
export function noHead(p) { p.head = "bare"; p.stroke = p.brought = null; p.ownUp = false; p.noOwn = null; p.learnt = p.learnt.filter((s) => !s.lieu); }
export function sharpenable(run) {
  return held(run).flatMap((p) => skillsOf(p).filter((s) => !s.up).map((s) => ({ pid: p.id, id: s.id })));
}
export function sharpen(run, pid, id, events) {
  if (!sharpenable(run).some((s) => s.pid === pid && s.id === id)) return false;
  const p = run.pieces[pid];
  if (headInfo(p).skill === id) p.ownUp = true;
  else p.learnt.find((s) => s.id === id).up = true;
  events?.push({ t: "sharpen", who: pid, id });
  return true;
}

export function newPiece(run, id) {
  const hp = D.ROLES[id].hp + D.UP_HP * up(run, "hp") + run.perks.hp + (has(run, "frame") ? D.KEEP_N.frame : 0) + (has(run, "saltlick") ? D.TROPHY_N.hp : 0) + (relic(run, "name") ? D.RELIC_N.name : 0);
  return { id, hp, max: hp, head: "own", ownHead: true, learnt: [], ownUp: false, atk: 0, guard: 0, roll: 0, turned: false, back: null, mods: {}, edge: null, slow: {},
    status: "party", row: D.ROLES[id].far ? "back" : "front" };
}
/** Is one of the great ones with you? There is only ever one in a game. */
export const greatHeld = (run) => held(run).some((p) => D.ROLES[p.id].great);
export const rolePool = (run) => run.found.filter((id) => !run.pieces[id] && !(D.ROLES[id].great && greatHeld(run)));
/** n of them, not two the same: what was found in the house comes sooner than what could have been brought. */
export function meet(run, n) {
  const left = rolePool(run), out = [], odds = (id) => D.MEET[D.ROLES[id].great ? "great" : D.BRING.includes(id) ? "bring" : "found"];
  while (out.length < n && left.length) {
    let at = rand(run) * left.reduce((s, id) => s + odds(id), 0), i = 0;
    while (i < left.length - 1 && (at -= odds(left[i])) >= 0) i++;
    out.push(...left.splice(i, 1));
  }
  return out;
}
export function joinPiece(run, id, events, carved = 0) {
  const p = newPiece(run, id);
  run.pieces[id] = p;
  if (run.party.length < D.PARTY_MAX) run.party.push(id);
  else { p.status = "shelf"; run.shelf.push(id); }
  events?.push({ t: "join", who: id, where: p.status });
  for (let i = 0; i < carved; i++) carve(run, id, pick(run, Object.keys(D.CARVE)), events);
  return p;
}
export function carve(run, pid, stat, events) {
  const p = run.pieces[pid];
  const n = D.CARVE[stat].n;
  if (stat === "hp") { p.max += n; p.hp += n; } else p[stat] += n;
  events?.push({ t: "carve", who: pid, stat, n, hp: p.hp, max: p.max });
}
export function deed(run, pid, kind) {
  const d = run.deeds[pid] || (run.deeds[pid] = []);
  if (!d.includes(kind)) d.push(kind);
}

// ---------- hp, buttons, sanity, knocks ----------
export const healBonus = (run) => (relic(run, "ticket") ? D.RELIC_N.ticket : 0) + (has(run, "spoon") ? D.KEEP_N.spoon : 0) + small(run, "bone") + (has(run, "saltlick") ? D.TROPHY_N.more : 0);
export function healPiece(run, pid, n, events) {
  const p = run.pieces[pid];
  if (!p || p.hp <= 0 || dry(p, "heal")) return 0;
  n *= (D.BACK[p.back]?.half ?? 1) * (p.tv ? D.TURNED.half : 1);
  const before = p.hp;
  p.hp = Math.min(p.max, p.hp + Math.max(0, Math.round(n + healBonus(run))));
  events?.push({ t: "heal", who: pid, n: p.hp - before, hp: p.hp });
  return p.hp - before;
}
/** Damage outside a fight: it never breaks a piece. */
export function scratch(run, pid, n, events) {
  const p = run.pieces[pid];
  const before = p.hp;
  p.hp = Math.max(1, p.hp - n);
  events?.push({ t: "hit", who: pid, n: before - p.hp, hp: p.hp, guard: 0 });
}
export function addMax(run, pid, n, events) {
  const p = run.pieces[pid];
  p.max = Math.max(1, p.max + n);
  p.hp = Math.max(1, Math.min(p.max, p.hp + Math.max(0, n)));
  events?.push({ t: "max", who: pid, n, hp: p.hp, max: p.max });
}
export function addButtons(run, n, events) {
  run.buttons = Math.max(0, run.buttons + n);
  events?.push({ t: "buttons", n, total: run.buttons });
}
/** Hidden. No event: the game never mentions it. */
export function addSanity(run, n) { run.sanity = Math.max(0, Math.min(D.SANITY.start, run.sanity + n)); }
export function addKnocks(run, n, events) {
  run.knocks = Math.max(0, run.knocks + n);
  events?.push({ t: "knocks", n, total: run.knocks });
}
/** Relics on the table, and how many it holds. */
export const carried = (run) => run.keepsakes.length + run.relics.length;
export const relicRoom = (run) => D.RELIC_MAX + up(run, "slots");
/** Those that can be left behind. What was cut from you can't. */
export const leavable = (run) => [...run.keepsakes, ...run.relics.filter((id) => !D.RELICS[id].self)];
/** One relic stays behind, and what it did is undone. */
export function dropRelic(run, id, events) {
  if (!leavable(run).includes(id)) return false;
  run.keepsakes = run.keepsakes.filter((x) => x !== id);
  run.relics = run.relics.filter((x) => x !== id);
  if (id === "frame") for (const p of Object.values(run.pieces)) { p.max = Math.max(1, p.max - D.KEEP_N.frame); p.hp = Math.min(p.hp, p.max); }
  if (id === "straw") addKnocks(run, -2);
  events?.push({ t: "dropped", id });
  return true;
}
export const boardKnocks = (run) => D.KNOCKS + up(run, "knock") + run.perks.knocks + (has(run, "straw") ? 2 : 0);
export function takeSmall(run, id, events) {
  const x = D.SMALL[id].now;
  if (!x) { (run.small ||= []).push(id); events?.push({ t: "small", id }); return; }
  const all = [...run.party, ...run.shelf];
  for (const p of all.map((pid) => run.pieces[pid])) { p.atk += x.atk || 0; p.guard += x.guard || 0; p.max += x.max || 0; p.hp += x.max || 0; }
  if (x.atk || x.guard || x.max) events?.push({ t: "allUp", ...x });
  if (x.heal) for (const pid of all) healPiece(run, pid, x.heal, events);
  if (x.buttons) addButtons(run, x.buttons, events);
  if (x.knocks) { run.perks.knocks += x.knocks; addKnocks(run, x.knocks); events?.push({ t: "small", id }); }
}

export function takeKeepsake(run, id, events) {
  if (!id || has(run, id)) return;
  run.keepsakes.push(id);
  if (id === "frame") for (const p of Object.values(run.pieces)) { p.max += D.KEEP_N.frame; if (p.hp > 0) p.hp += D.KEEP_N.frame; }
  if (id === "straw") addKnocks(run, 2);
  events?.push({ t: "keepsake", id });
}
// ---------- small things that are used up ----------
export const items = (run) => (run.items ||= []);
export const itemRoom = (run) => D.ITEM_MAX - items(run).length;
export const anyItem = (run, not = []) => pick(run, Object.keys(D.ITEMS).filter((id) => !not.includes(id)));
/** swap: which one stays behind for it, when there are three already. Returns true if it was taken. */
export function takeItem(run, id, events, swap) {
  const all = items(run);
  if (!D.ITEMS[id]) return false;
  if (all.length >= D.ITEM_MAX) { if (!all[swap]) return false; all[swap] = id; } else all.push(id);
  events?.push({ t: "item", id });
  return true;
}
export const keepsakeOptions = (run, n) => shuffle(run, Object.keys(D.KEEPSAKES).filter((k) => !has(run, k))).slice(0, n);
export function gainRelic(run, id, events) {
  if (relic(run, id)) return;
  run.relics.push(id);
  if (id === "name") for (const p of Object.values(run.pieces)) { p.max += D.RELIC_N.name; if (p.hp > 0) p.hp += D.RELIC_N.name; }
  if (id === "day") run.dayPiece = pick(run, run.party.length ? run.party : run.shelf);
  events?.push({ t: "relic", id });
}
export function looseHead(run, events) {
  const left = Object.keys(D.HEADS).filter((h) => !run.heads.includes(h) && !Object.values(run.pieces).some((p) => p.head === h));
  if (!left.length) { addButtons(run, 10, events); return null; }
  const id = pick(run, left);
  run.heads.push(id);
  events?.push({ t: "head", id });
  return id;
}

// ---------- heirlooms, and what is counted for the house ----------
export const heir = (run, id) => run.heirlooms[id] || 0;
export const freshTally = () => ({ elites: 0, runs: 0, boss1: 0, boss2: 0, boss3: 0, boss4: 0, wins: 0, given: 0, trio: 0 });
/** [{id, level}] owned, for meta or a run. */
export const heirlooms = (of) => Object.keys(D.HEIRLOOMS).filter((id) => of.heirlooms?.[id]).map((id) => ({ id, level: of.heirlooms[id] }));
/** Counts something for the house (D.PLACES). tally null: a run that counts for nothing. */
export function mark(run, counter) { if (run.tally) run.tally[counter] = (run.tally[counter] || 0) + 1; }

// ---------- what changes the room ----------
export const freshOmens = () => ({ blood: 0, red: false, soil: false, doll: false });
/** blood counts up to OMEN_BLOOD; the rest are on or off. */
export function omen(run, id, events) {
  const o = run.omens;
  if (id === "blood") { if (o.blood >= D.OMEN_BLOOD) return; o.blood++; }
  else { if (o[id]) return; o[id] = true; }
  if (id === "doll") run.watched = run.stats.squares; // she is spoken of a little later (main.js)
  events?.push({ t: "omen", id });
}

// ---------- losing pieces ----------
/** how: "died" | "fed" | "sold" | "left". The piece is gone for the run. */
export function losePiece(run, pid, how, events) {
  const p = run.pieces[pid];
  p.status = how === "died" ? "dead" : how === "fed" ? "fed" : "sold";
  delete p.brew;
  if (how === "died") { p.hp = 0; run.lastDead = pid; } // the loss scene lays this one in the middle
  run.party = run.party.filter((x) => x !== pid);
  run.shelf = run.shelf.filter((x) => x !== pid);
  deed(run, pid, how);
  if (how === "fed" || how === "sold") mark(run, "given");
  const k = how === "died" ? "lost" : how === "fed" ? "fed" : "sold";
  addSanity(run, D.SANITY[isStarter(run, pid) ? k + "Starter" : k]);
  if (how === "died") {
    run.stats.lost++;
    events?.push({ t: "die", who: pid });
    omen(run, "blood", events);
  } else events?.push({ t: "lose", who: pid, how });
}
/** An empty place stays empty until the team is arranged again. Only when nobody is left on the board does one step in from the shelf. */
export function standIn(run, events) {
  if (!run.party.length && run.shelf.length) {
    const id = run.shelf.shift();
    run.pieces[id].status = "party";
    run.party.push(id);
    events?.push({ t: "join", who: id, where: "party" });
  }
}
export function lose(run, events, by) {
  if (run.over) return;
  run.over = { won: false, act: run.act, by: by || [], line: pick(run, D.DEATHS) };
  events?.push({ t: "over", won: false });
}
