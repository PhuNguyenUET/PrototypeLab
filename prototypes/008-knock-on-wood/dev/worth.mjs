// What one thing is worth: the same games again and again with everything found, each time with one thing given at the start.
// node dev/worth.mjs [games] [relics|skills|statues] — prints how much better or worse than the same games without it (points won, bosses beaten).
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import os from "node:os";
import * as R from "../src/rules.js";
import * as C from "../src/core.js";
import * as D from "../src/data.js";
import * as Bot from "../src/bot.js";

if (process.env.TUNE) new Function("D", process.env.TUNE)(D);
const lists = {
  relics: [...Object.keys(D.TROPHIES).map((id) => ["trophy", id]), ...Object.keys(D.KEEPSAKES).map((id) => ["keepsake", id]), ...Object.keys(D.RELICS).filter((id) => !D.RELICS[id].self).map((id) => ["relic", id])],
  skills: Object.keys(D.SKILLS).filter((id) => !D.SKILLS[id].own).map((id) => ["skill", id]),
  statues: Object.keys(D.ROLES).filter((id) => !D.BRING.includes(id)).map((id) => ["statue", id]),
};
function game(seed, kind, id) {
  const meta = R.freshMeta();
  for (const x in D.LOOT) R.find(meta, x);
  meta.hung = [...D.NAILS];
  meta.runs = 8;
  meta.heirlooms = Object.fromEntries(Object.entries(D.HEIRLOOMS).map(([k, h]) => [k, h.levels]));
  const run = R.newRun(seed, meta);
  if (kind === "trophy") C.takeTrophy(run, id);
  if (kind === "keepsake") C.takeKeepsake(run, id);
  if (kind === "relic") C.gainRelic(run, id);
  if (kind === "skill") { const p = R.party(run).find((q) => C.canLearn(q, id)); if (p) C.learn(run, p.id, id); }
  if (kind === "statue" && !run.pieces[id]) { // it takes the place of the first that is like it
    const far = !!D.ROLES[id].far, out = run.party.find((x) => !!D.ROLES[x].far === far) || run.party[0];
    run.pieces[id] = C.newPiece(run, id);
    run.party[run.party.indexOf(out)] = id;
    delete run.pieces[out];
  }
  for (let i = 0; i < 6000 && !(run.over && !run.fight); i++) {
    const s = Bot.step(run, meta, "careful");
    if (!s || (s.type === "stuck" && s.at)) break;
    if (run.fight?.over) R.finishFight(run);
  }
  return [run.over?.won ? 1 : 0, run.stats.bosses];
}

if (!isMainThread) parentPort.postMessage(workerData.map(([kind, id, from, to]) => { const sum = [0, 0]; for (let i = from; i < to; i++) game(i * 7717 + 11, kind, id).forEach((n, j) => (sum[j] += n)); return [kind, id, ...sum, to - from]; }));
else {
  const n = Number(process.argv[2] || 60), list = [["none", "-"], ...lists[process.argv[3] || "relics"]], threads = Number(process.env.THREADS) || Math.max(1, Math.min(12, os.cpus().length - 4));
  const jobs = Array.from({ length: threads }, () => []), t0 = Date.now(), part = Math.ceil(n / 4);
  let at = 0;
  for (const [kind, id] of list) for (let from = 0, more = kind === "none" ? n * 3 : n; from < more; from += part) jobs[at++ % threads].push([kind, id, from, Math.min(more, from + part)]);
  const all = {};
  for (const part of await Promise.all(jobs.map((job) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: job }); w.on("message", ok); w.on("error", no); })))) for (const [kind, id, won, bosses, games] of part) { const x = (all[id] ||= [kind, 0, 0, 0]); x[1] += won; x[2] += bosses; x[3] += games; }
  const [, w0, b0, n0] = all["-"], sign = (x, d) => (x >= 0 ? "+" : "") + x.toFixed(d);
  console.log(`without: won ${(100 * w0 / n0).toFixed(0)}%, ${(b0 / n0).toFixed(2)} bosses a game (${n0} games). Below: points won, bosses a game; ${n} games each, so about ±${(100 * Math.sqrt(0.25 / n)).toFixed(0)} points`);
  for (const [id, x] of Object.entries(all).filter(([k]) => k !== "-").sort((a, b) => b[1][2] / b[1][3] - a[1][2] / a[1][3])) console.log(`  ${x[0].padEnd(9)}${id.padEnd(12)}${sign(100 * (x[1] / x[3] - w0 / n0), 0).padStart(5)}${sign(x[2] / x[3] - b0 / n0, 2).padStart(8)}`);
  console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s on ${threads} threads`);
}
