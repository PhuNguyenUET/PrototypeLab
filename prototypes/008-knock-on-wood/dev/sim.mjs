// Plays whole campaigns (runs in a row, the house searched in between, until the first win or MAX_RUNS) on worker threads and prints
// DESIGN.md "Balance targets" and the per-act numbers. node dev/sim.mjs [campaigns] [policy,...]
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import os from "node:os";
import * as R from "../src/rules.js";
import * as D from "../src/data.js";
import * as Bot from "../src/bot.js";

const MAX_RUNS = 15;
// for tuning: TUNE='D.ACTS[0].dmg=0.9; D.CAMP_HEAL_X=1' changes numbers in data.js for this run only
if (process.env.TUNE) new Function("D", process.env.TUNE)(D);
const ALL_HEIRLOOMS = Object.fromEntries(Object.entries(D.HEIRLOOMS).map(([id, h]) => [id, h.levels]));
/** heir: "earn" as played | "none" never | "all" from the start */
const heirMeta = (meta, heir) => { if (heir === "all") meta.heirlooms = { ...ALL_HEIRLOOMS }; if (heir === "none") meta.heirlooms = {}; return meta; };

/** How a turn of theirs felt: how many of them did something, the hardest blow and the most that one piece lost, as a share of its HP. */
function feel(fight, events, before) {
  const lost = {};
  for (const e of events) {
    if (e.t === "act") fight.acts++;
    if (e.t !== "hit" || !before[e.who] || !e.n) continue;
    if (/^f\d/.test(e.by)) { fight.hits++; fight.big = Math.max(fight.big, e.n / before[e.who][1]); }
    lost[e.who] = (lost[e.who] || 0) + e.n;
    if (e.hp <= 0 && before[e.who][0] >= 0.6 * before[e.who][1]) fight.burst++;
  }
  for (const id in lost) fight.blow = Math.max(fight.blow, lost[id] / before[id][1]);
}

function playRun(seed, meta, policy, out, heir = "earn") {
  const run = R.newRun(seed, heirMeta(meta, heir));
  if (heir === "none") run.heirlooms = {};
  const acts = [];
  let squares = 0;
  let guard = 0, fight = null;
  const mine = out.fights.length;
  const skills = new Set();
  while (guard++ < 6000 && !(run.over && !run.fight)) {
    if (run.fight && !fight) {
      const sumMax = R.party(run).reduce((a, p) => a + p.max, 0);
      fight = { act: run.act, kind: run.fight.kind, type: run.fight.types[0], id: run.fight.id, turns: 0, max: sumMax,
        start: Object.fromEntries(R.party(run).map((p) => [p.id, p.hp])), lost: 0, acts: 0, hits: 0, big: 0, blow: 0, burst: 0 };
    }
    if (fight && run.fight) {
      fight.turns = run.fight.turn;
      // HP missing from the start of the fight (the fallen count in full)
      fight.lost = Object.entries(fight.start).reduce((a, [id, hp]) => a + Math.max(0, hp - run.pieces[id].hp), 0);
    }
    const at = run.act, before = run.fight && Object.fromEntries(R.party(run).map((p) => [p.id, [p.hp, p.max]]));
    const s = Bot.step(run, meta, policy);
    if (fight && s?.events) feel(fight, s.events, before);
    if (s?.type === "roll" && !run.fight?.ringing) { const a = acts[at] ||= [0, 0]; a[0]++; }
    if (fight && (!run.fight || run.fight.over)) {
      fight.won = run.fight?.over !== "lost" && !(run.over && !run.over.won);
      fight.lost = Object.entries(fight.start).reduce((a, [id, hp]) => a + Math.max(0, hp - run.pieces[id].hp), 0);
      out.fights.push([fight.act, fight.kind === "again" ? "fight" : fight.kind, fight.type, fight.turns, fight.lost / fight.max, fight.won ? 1 : 0, fight.id, fight.acts, fight.hits, fight.big, fight.blow, fight.burst]);
      if (run.fight) R.finishFight(run);
      fight = null;
    }
    for (const p of Object.values(run.pieces)) for (const l of p.learnt) skills.add(l.id);
    if (!s) break;
    if (s.type === "stuck") { out.stuck++; out.stuckAt[s.at || "fight"] = (out.stuckAt[s.at || "fight"] || 0) + 1; if (s.at) break; }
  }
  if (!run.over) { run.over = { won: false, act: run.act, by: ["stuck"] }; out.stuck++; }
  for (const f of out.fights.slice(mine)) { const a = acts[f[0]] ||= [0, 0]; a[1]++; }
  acts.forEach((a, i) => { if (a && (run.act > i || run.over.won)) out.acts.push([i, a[0], a[1]]); });
  out.learnt.push([run.over.won ? 3 : run.act, skills.size]);
  return { run, skills: [...skills] };
}

function work({ policy, from, to, full, heir }) {
  const out = { fights: [], deaths: [], runs: [], camps: [], acts: [], learnt: [], stuck: 0, stuckAt: {} };
  for (let c = from; c < to; c++) {
    const meta = R.freshMeta();
    if (full) {
      for (const id in D.LOOT) R.find(meta, id);
      meta.hung = [...D.NAILS];
      meta.runs = 8;
      for (let r = 0; r < 4; r++) {
        const { run, skills } = playRun(c * 1000 + r + 500007, { ...meta, puzzles: {} }, policy, out, heir);
        out.runs.push([run.over.won ? 1 : 0, run.stats.bosses, skills, [...run.keepsakes, ...run.trophies]]);
      }
      continue;
    }
    const camp = { boss1: 0, won1: 0, first: MAX_RUNS + 1 };
    for (let r = 0; r < MAX_RUNS; r++) {
      const { run } = playRun(c * 1000 + r + 7, meta, policy, out, heir);
      if (r === 0) { camp.boss1 = run.stats.bosses >= 1 ? 1 : 0; camp.won1 = run.over.won ? 1 : 0; camp.act1 = run.over.won ? 3 : run.over.act; }
      if (!run.over.won) out.deaths.push([run.over.act, (run.over.by || []).join("+")]);
      R.endRun(meta, run);
      Bot.search(meta);
      if (run.over.won) { camp.first = r + 1; break; }
    }
    out.camps.push(camp);
  }
  return out;
}

if (!isMainThread) parentPort.postMessage(work(workerData));
else {
  const N = Number(process.argv[2] || 48);
  const policies = (process.argv[3] || "careful,cruel,noskills").split(",");
  const THREADS = Number(process.env.THREADS) || Math.max(1, Math.min(12, os.cpus().length - 4));
  const t0 = Date.now();
  const jobs = [];
  const chunk = Math.ceil(N / THREADS);
  for (const policy of policies) for (let from = 0; from < N; from += chunk) jobs.push({ policy, from, to: Math.min(N, from + chunk), full: false, heir: "earn" });
  for (let from = 0; from < N; from += chunk) {
    const to = Math.min(N, from + chunk);
    for (const heir of ["none", "all"]) jobs.push({ policy: "careful", from, to, full: false, heir }, { policy: "careful", from, to, full: true, heir });
  }
  const results = [];
  let next = 0;
  await Promise.all(Array.from({ length: THREADS }, async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      results.push([job, await new Promise((ok, bad) => new Worker(new URL(import.meta.url), { workerData: job }).on("message", ok).on("error", bad))]);
    }
  }));
  report(policies, results, N);
  if (process.env.JSON_OUT) console.log("JSON " + JSON.stringify(metrics(results)));
  console.log(`\n${((Date.now() - t0) / 1000).toFixed(0)} s on ${THREADS} threads`);
}

function report(policies, results, N) {
  const merge = (policy, full, heir = "earn") => {
    const out = { fights: [], deaths: [], runs: [], camps: [], acts: [], learnt: [], stuck: 0, stuckAt: {} };
    for (const [j, r] of results) if (j.policy === policy && j.full === full && j.heir === heir) {
      for (const k of ["fights", "deaths", "runs", "camps", "acts", "learnt"]) out[k].push(...r[k]);
      out.stuck += r.stuck;
      for (const k in r.stuckAt) out.stuckAt[k] = (out.stuckAt[k] || 0) + r.stuckAt[k];
    }
    return out;
  };
  const pct = (a, b) => (b ? (100 * a / b).toFixed(0) + "%" : "-");
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const full = merge("careful", true, "all"), bare = merge("careful", true, "none");
  console.log(`campaigns ${N}, up to ${MAX_RUNS} runs (${MAX_RUNS + 1} = never won)\n`);
  console.log("measure".padEnd(34) + policies.map((p) => p.padStart(14)).join("") + "   target");
  const all = [...policies.map((p) => merge(p, false)), merge("careful", false, "none"), merge("careful", false, "all")];
  policies = [...policies, "no heirlooms", "all heirlooms"];
  const row = (name, f, target) => console.log(name.padEnd(34) + all.map((o) => String(f(o)).padStart(14)).join("") + "   " + target);
  row("boss 1 beaten on run 1", (o) => pct(o.camps.filter((c) => c.boss1).length, o.camps.length), "25-40%");
  row("won on run 1", (o) => pct(o.camps.filter((c) => c.won1).length, o.camps.length), "<2%");
  row("median run of first win", (o) => median(o.camps.map((c) => c.first)), "6-9 (cruel 1-3 sooner)");
  row("campaigns that ever won", (o) => pct(o.camps.filter((c) => c.first <= MAX_RUNS).length, o.camps.length), "");
  row("run 1 ends in act 1/2/3/4", (o) => [0, 1, 2, 3].map((a) => Math.round(100 * o.camps.filter((c) => c.act1 === a).length / o.camps.length)).join("/"), "act 1 or early 2");
  console.log(`won with everything found`.padEnd(34) + pct(full.runs.filter((r) => r[0]).length, full.runs.length).padStart(14) + " ".repeat(14 * (policies.length - 3)) + pct(bare.runs.filter((r) => r[0]).length, bare.runs.length).padStart(14) + pct(full.runs.filter((r) => r[0]).length, full.runs.length).padStart(14) + "   45-65%");
  row("run 1 ends in act 1", (o) => pct(o.camps.filter((c) => c.act1 === 0).length, o.camps.length), "");
  for (const a of [0, 1, 2]) row(`act ${a + 1} cleared: landings / fights`, (o) => { const x = o.acts.filter((y) => y[0] === a); return `${avg(x.map((y) => y[1])).toFixed(1)} / ${avg(x.map((y) => y[2])).toFixed(1)}`; }, a === 2 ? "fights 7-8 with elite and boss" : "");
  row("HP lost per plain fight", (o) => (100 * avg(o.fights.filter((f) => f[1] === "fight").map((f) => f[4]))).toFixed(1) + "%", "12-24%");
  row("stuck", (o) => o.stuck, "0");
  if (full.stuck || all.some((o) => o.stuck)) console.log("stuck at", JSON.stringify([full.stuckAt, ...all.map((o) => o.stuckAt)]));

  const c = all[0];
  console.log(`\n${policies[0]}: per act   fights  turns plain/elite/boss (3-5 / - / -)   HP lost plain/elite/boss   deaths`);
  for (let a = 0; a < 4; a++) {
    const fs = c.fights.filter((f) => f[0] === a);
    const t = (k) => avg(fs.filter((f) => f[1] === k && f[5]).map((f) => f[3])).toFixed(1);
    console.log(`  act ${a + 1}${String(fs.length).padStart(10)}   ${t("fight")} / ${t("elite")} / ${t("boss")}`.padEnd(64)
      + ["fight", "elite", "boss"].map((k) => (100 * avg(fs.filter((f) => f[1] === k).map((f) => f[4]))).toFixed(1) + "%").join(" / ").padEnd(27) + c.deaths.filter((d) => d[0] === a).length);
  }
  console.log("how it feels     untouched  over by turn 2  their moves  hardest blow (mean, worst 5%)  most in a turn (mean, worst 5%)  from 60% to dead in a turn");
  const worst = (v) => { const s = [...v].sort((x, y) => y - x); return s[Math.floor(s.length * 0.05)] || 0; }, p0 = (x) => (100 * x).toFixed(0) + "%";
  for (let a = 0; a < 4; a++) for (const k of ["fight", "elite", "boss"]) {
    const fs = c.fights.filter((f) => f[0] === a && f[1] === k);
    if (!fs.length) continue;
    console.log(`  act ${a + 1} ${k}`.padEnd(17) + pct(fs.filter((f) => !f[8]).length, fs.length).padStart(9) + pct(fs.filter((f) => f[3] <= 2).length, fs.length).padStart(16) + avg(fs.map((f) => f[7])).toFixed(1).padStart(13) + `${p0(avg(fs.map((f) => f[9])))}, ${p0(worst(fs.map((f) => f[9])))}`.padStart(32) + `${p0(avg(fs.map((f) => f[10])))}, ${p0(worst(fs.map((f) => f[10])))}`.padStart(33) + (100 * avg(fs.map((f) => f[11]))).toFixed(0).padStart(20) + " in 100 fights");
  }
  // skills learnt by the runs that got to the third board, and every encounter on its own
  const reached = c.learnt.filter((x) => x[0] >= 2);
  console.log(`skills learnt in a run that reaches act 3: ${avg(reached.map((x) => x[1])).toFixed(1)} (7-11); act 4 fights per clear: ${avg(c.acts.filter((y) => y[0] === 3).map((y) => y[2])).toFixed(1)} (3)`);
  console.log("encounter  rung  n   HP lost  won   turns");
  const spread = {};
  D.ACTS.forEach((act, a) => act.fights.forEach((x, i) => {
    const fs = c.fights.filter((f) => f[6] === a + ":" + i);
    if (!fs.length) return;
    const lost = avg(fs.map((f) => f[4]));
    (spread[a + " rung " + x.rung] ||= []).push(lost);
    console.log(`  ${a}:${i}`.padEnd(8) + String(x.rung).padStart(4) + String(fs.length).padStart(6) + (100 * lost).toFixed(0).padStart(6) + "%" + pct(fs.filter((f) => f[5]).length, fs.length).padStart(6) + avg(fs.map((f) => f[3])).toFixed(1).padStart(6) + "  " + x.foes.join("+") + (x.rule ? " [" + x.rule + "]" : ""));
  }));
  console.log("spread, hardest/easiest per rung (<=2.5):", Object.entries(spread).map(([k, v]) => `act ${k}: ${(Math.max(...v) / Math.max(0.001, Math.min(...v))).toFixed(1)}`).join(", "));
  const by = {};
  for (const [, k] of c.deaths) by[k] = (by[k] || 0) + 1;
  console.log("runs die to:", Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, n]) => `${k} ${n}`).join(", "));
  const win = {};
  for (const f of [...c.fights, ...full.fights]) if (f[1] !== "fight") { const w = (win[f[2]] ||= [0, 0]); w[0] += f[5]; w[1]++; }
  console.log("elite/boss win rate:", Object.entries(win).map(([k, [w, n]]) => `${k} ${pct(w, n)} (${n})`).join(", "));
  const base = avg(full.runs.map((r) => r[1]));
  const lifts = (i, ids) => ids.map((id) => {
    const with_ = full.runs.filter((r) => r[i].includes(id)), wr = avg(with_.map((r) => r[0])) - avg(full.runs.map((r) => r[0]));
    return `${id} ${pct(with_.length, full.runs.length)} ${wr >= 0 ? "+" : ""}${Math.round(wr * 100)}`;
  }).join(", ");
  console.log(`\neverything found: taken%, win-rate lift (points; bosses per run ${base.toFixed(2)}). Lift is flattered by long runs.`);
  console.log("skills:", lifts(2, Object.keys(D.SKILLS).filter((s) => !D.SKILLS[s].own)));
  console.log("keepsakes:", lifts(3, Object.keys(D.KEEPSAKES)));
  console.log("bosses' relics:", lifts(3, Object.keys(D.TROPHIES)));
}

/** For tuning scripts: JSON_OUT=1 prints these. */
function metrics(results) {
  const pick = (policy, full, k) => results.filter(([j]) => j.policy === policy && j.full === full && j.heir === (full ? "all" : "earn")).flatMap(([, r]) => r[k]);
  return { camps: pick("careful", false, "camps"), cruel: pick("cruel", false, "camps"), fights: pick("careful", false, "fights"), full: pick("careful", true, "runs").map((r) => [r[0], r[1]]), fullFights: pick("careful", true, "fights") };
}
