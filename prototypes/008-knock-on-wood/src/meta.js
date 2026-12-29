// What is kept between runs: marks, upgrades, descriptions, things seen, endings. Pure: plain JSON, no DOM.
import * as D from "./data.js";
import * as C from "./core.js";

export function freshMeta() {
  return { v: 5, heirlooms: {}, milestones: C.freshTally(), marks: 0, earned: 0, upgrades: {}, runs: 0, deaths: 0, puzzles: {}, endings: {}, pages: {},
    about: {}, runsWith: {}, marked: {}, greet: "none", seen: { kinds: {}, verses: {}, hints: {}, keepsakes: {} }, youUnlocked: false };
}

export const upgradeLevel = (meta, id) => meta.upgrades[id] || 0;
export const upgradeCost = (meta, id) => D.UPGRADES[id].costs[upgradeLevel(meta, id)] ?? null;
export function buyUpgrade(meta, id) {
  const cost = upgradeCost(meta, id);
  if (cost === null || meta.marks < cost) return false;
  meta.marks -= cost;
  meta.upgrades[id] = upgradeLevel(meta, id) + 1;
  return true;
}
/** True the first time only. */
export function hint(meta, key) {
  if (meta.seen.hints[key]) return false;
  meta.seen.hints[key] = true;
  return true;
}
export function earnedMarks(run) {
  const s = run.stats, M = D.MARKS;
  const lines = [
    { id: "square", count: s.squares, n: s.squares * M.square },
    { id: "elite", count: s.elites, n: s.elites * M.elite },
    { id: "boss", count: s.bosses, n: s.bosses * M.boss },
    { id: "page", count: s.pages, n: s.pages * M.page },
    { id: "ending", count: run.over?.won ? 1 : 0, n: run.over?.won ? M.ending : 0 },
  ];
  return { lines, total: Math.ceil(lines.reduce((a, l) => a + l.n, 0)) };
}
const WORST = ["fed", "sold", "left", "head", "hurt", "died"];
const worst = (deeds) => WORST.find((k) => deeds.includes(k)) || "kept";

/** Folds a finished run into meta, once. Returns the marks breakdown. */
export function endRun(meta, run) {
  const got = earnedMarks(run);
  meta.runs++;
  if (!run.over?.won) {
    meta.deaths++;
    if (meta.deaths === 1) got.total = Math.max(got.total, 3); // the first upgrade is always affordable
  } else {
    meta.endings[run.over.ending] = true;
    if (run.over.ending === "D") meta.youUnlocked = true;
  }
  // what the run earned, and what only the counting of runs earns
  if (run.tally) {
    meta.milestones = { ...run.tally, runs: meta.runs };
    Object.assign(meta.heirlooms, run.heirlooms);
    got.heirlooms = C.earn(meta.milestones, meta.heirlooms);
  } else got.heirlooms = [];
  meta.marks += got.total;
  meta.earned += got.total;
  Object.assign(meta.puzzles, run.puzzles);
  Object.assign(meta.pages, run.puzzles);
  for (const k in run.seen) { meta.seen.kinds[k] = true; meta.seen.verses[k] = true; }
  for (const k of run.keepsakes) meta.seen.keepsakes[k] = true;
  meta.marked = {};
  for (const id of Object.keys(run.pieces)) {
    const deeds = run.deeds[id] || [];
    meta.runsWith[id] = (meta.runsWith[id] || 0) + 1;
    const cut = deeds.some((k) => ["fed", "sold", "head"].includes(k));
    meta.about[id] = Math.max(meta.about[id] || 0, cut || meta.runsWith[id] >= 5 ? 2 : 1);
    if (C.isStarter(id) || deeds.length) meta.marked[id] = worst(deeds);
  }
  const all = Object.values(run.deeds).flat();
  meta.greet = worst(all);
  return got;
}

/** For piece cards. Also works before and after a fight. */
export function describe(run, pid) {
  const p = run.pieces[pid], role = D.ROLES[pid], head = C.headInfo(p);
  const m = run.marked[pid];
  const lo = (C.relic(run, "firstDie") ? 2 : 1) + p.roll;
  const extra = (id) => D.EXTRA_DIE[C.heir(run, id)];
  const [aLo, aHi] = extra("milktooth") ? [1, extra("milktooth")] : [0, 0];
  const [gLo, gHi] = extra("knuckle") ? [1, extra("knuckle")] : [0, 0];
  const atk = head.atk + p.atk + C.up(run, "atk") + (C.relic(run, "cap") ? D.RELIC_N.cap : 0);
  const guard = role.guard + p.guard + C.up(run, "guard") + (C.has(run, "leg") ? 2 : 0);
  return {
    name: role.name, headName: p.head === "own" ? "" : head.name, about: m && D.MARKED[m] ? D.MARKED[m] : role.about[run.about[pid] || 0],
    marked: !!(m && D.MARKED[m]), hp: p.hp, max: p.max, atk: [lo + atk + aLo, D.DIE + p.roll + atk + aHi], guard: [lo + guard + gLo, D.DIE + p.roll + guard + gHi], far: head.far,
    skills: C.skillsOf(p).map((s) => {
      const def = C.skillDef(s.id, s.up);
      const hasRoll = def.base !== undefined;
      const [eLo, eHi] = def.ops.some((o) => o.dmg) ? [aLo, aHi] : def.ops.some((o) => o.guard) ? [gLo, gHi] : [0, 0];
      return { id: s.id, name: def.name, icon: def.icon, cd: def.cd, up: s.up, own: s.own,
        text: def.text.replace("{v}", hasRoll ? `${lo + def.base + eLo}–${D.DIE + p.roll + def.base + eHi}` : "") };
    }),
  };
}
