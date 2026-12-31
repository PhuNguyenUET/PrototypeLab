// Random legal play, thousands of choices: nothing throws, nothing is NaN, nothing gets stuck, limits hold,
// a saved and reloaded run goes on exactly the same, and every skill, trait and event comes up. node dev/check.mjs [seconds]
import * as R from "../src/rules.js";
import * as D from "../src/data.js";
import { skillLines } from "../src/lines.js";
import * as Bot from "../src/bot.js";
import * as C from "../src/core.js";
import { PATHS } from "../src/paths.js";

// ---------- the boards: 500 seeds, acts 1 to 3 ----------
const wrong = (msg) => { console.error("FAIL (board): " + msg); process.exit(1); };
const tally = {};
// an order whose target has died is lost: it doesn't look for another
for (let seed = 1; seed <= 20; seed++) {
  const r = R.newRun(seed, R.freshMeta()), lost = [];
  R.startFight(r, "fight", ["hare", "owl"]);
  const [a, b] = r.fight.foes;
  Object.assign(a, { hp: 1, guard: 0, st: {} });
  const left = [b.hp, b.guard].join();
  for (const p of r.party) if (!R.setOrder(r, p, "attack", a.key)) wrong("no order for " + p);
  R.ringBell(r);
  let n = 0;
  while (R.nextOrder(r, lost)) { R.applyAction(r); n++; }
  if (n !== 1 || lost.map((e) => e.t + e.who).join() !== r.party.slice(1).map((p) => "lost" + p).join() || b.hp !== +left.split(",")[0]) wrong(`orders at a dead target: ${n} went on, ${JSON.stringify(lost)}`);
}
for (let seed = 1; seed <= 500; seed++) for (let act = 0; act < 3; act++) {
  const meta = R.freshMeta();
  if (seed % 2) meta.runs = 1;
  const run = R.newRun(seed, meta);
  if (act) R.layBoard(run, act);
  const nodes = run.nodes, L = nodes.length, at = `seed ${seed} act ${act + 1}`, n = {};
  for (const x of nodes) n[x.kind] = (n[x.kind] || 0) + 1;
  for (const k in n) if (!["start", "fight", "elite", "boss", "event", "camp", "saw", "mouth", "pedlar", "chair", "book", "tree", "altar"].includes(k)) wrong(`${at}: kind ${k}`);
  if (nodes.some((x) => !x.kind)) wrong(`${at}: an empty square`);
  if (n.fight < (L - 2) * D.BOARD.fights[act] - 1) wrong(`${at}: only ${n.fight} fights of ${L - 2}`);
  if ((n.chair || 0) > 1 || n.mouth !== 1 || n.pedlar !== 1 || n.camp !== 2 || !(n.saw >= 1 && n.saw <= 2) || !n.elite || !n.book || !(n.tree >= 1 && n.tree <= 2) || (n.altar || 0) !== (act ? 1 : 0)) wrong(`${at}: ${JSON.stringify(n)}`);
  // about thirty squares to the boss, as many on each side of a fork, and no way past without a book
  let way = 0;
  for (let x = nodes[0]; x.next.length; x = nodes[x.next[0]]) way++;
  if (way < 24 || way > 34) wrong(`${at}: ${way} squares to the boss`);
  for (let k = 0; k < 3; k++) for (const lane of ["L", "R"]) if (nodes.filter((x) => x.fork === k && x.lane === lane).length !== D.BOARD.side) wrong(`${at}: fork ${k}${lane}`);
  // what is shown before the walk is where the walk ends, on either side of a fork
  if (seed <= 6) for (const x of nodes.slice(0, -1)) for (let v = 1; v <= 6; v++) {
    const from = () => Object.assign(structuredClone(run), { pos: x.id, visited: [...nodes.slice(0, x.id + 1).map((q) => q.id)], pending: [], fight: null, roll: { kind: "board", die: v, value: v } }), got = new Set();
    const said = R.ahead(from(), v).ends.map((e) => e.id).sort((a, b) => a - b).join();
    const go = (ways) => { const r = from(); R.move(r); let i = 0; while (r.pending[0]?.type === "fork") { if (i >= ways.length) return [0, 1].forEach((w) => go([...ways, w])); R.chooseFork(r, r.pending[0].options[ways[i++]]); } got.add(r.pos); };
    go([]);
    if (said !== [...got].sort((a, b) => a - b).join()) wrong(`${at}: from ${x.id} with ${v} it says ${said}, but it goes to ${[...got]}`);
  }
  const without = [true];
  for (const x of nodes) if (without[x.id] && x.kind !== "book") for (const m of x.next) without[m] = true;
  if (without[L - 1]) wrong(`${at}: a way with no book`);
  for (const x of nodes) if (x.via.length !== x.next.length) wrong(`${at}: via at ${x.id}`);
  const prev = nodes.map(() => []), dist = nodes.map(() => 0);
  for (const x of nodes) for (const m of x.next) { prev[m].push(x.id); dist[m] = dist[x.id] + 1; }
  const quiet = [], loud = [];
  for (const x of nodes) {
    const fight = ["fight", "elite", "boss"].includes(x.kind);
    quiet[x.id] = fight ? 0 : 1 + Math.max(0, ...prev[x.id].map((a) => quiet[a]));
    loud[x.id] = fight ? 1 + Math.max(0, ...prev[x.id].map((a) => loud[a])) : 0;
    const campAt = L - 1 - D.CAMP_BEFORE;
    if (quiet[x.id] > D.BOARD.maxQuiet[act] && !(x.id >= campAt && x.id <= campAt + 1)) wrong(`${at}: quiet stretch at ${x.id}`);
    if (loud[x.id] > D.BOARD.maxFights && x.kind !== "boss" && !(x.id > campAt)) wrong(`${at}: too many fights in a row at ${x.id}`);
  }
  const gates = nodes.filter((x) => x.stop);
  if (gates.length !== D.BOARD.gates.length || gates.some((g) => g.lane !== "main" || g.kind !== "fight")) wrong(`${at}: gates ${gates.map((g) => g.id)}`);
  if (nodes.some((x) => x.kind === "elite" && dist[x.id] <= dist[gates[0].id])) wrong(`${at}: an elite before the first gate`);
  if (act === 0 && run.firstRun && D.FIRST_SQUARES.some((k, i) => nodes[i + 1].kind !== k || !!nodes[i + 1].stop !== (i === D.FIRST_SQUARES.length - 1))) wrong(`${at}: first squares`);
  tally[act] = (tally[act] || 0) + n.fight / (L - 2) / 500;
}
console.log("boards OK; share of fight squares by act:", Object.values(tally).map((x) => (100 * x).toFixed(0) + "%").join(" "));
{
  const house = R.newRun(3, R.freshMeta());
  R.layBoard(house, 3);
  if (house.nodes.length < 13 || house.nodes.length > 17 || house.nodes.some((x) => !x.kind)) wrong("the last board: " + house.nodes.map((x) => x.kind));
}

// ---------- the encounters: all there, and none twice in a run or with one tag twice running ----------
D.ACTS.forEach((act, a) => {
  if (act.fights.length < (a < 3 ? 11 : a < 4 ? 4 : 0)) wrong(`act ${a + 1}: ${act.fights.length} encounters`);
  for (const x of act.fights) for (const t of [...x.foes, ...(x.waves || []).flat(), ...(x.more || [])]) if (!D.ENEMIES[t]) wrong("no such enemy " + t);
});
for (let seed = 1; seed <= 300; seed++) {
  const run = R.newRun(seed, R.freshMeta());
  const seenIds = [];
  for (let act = 0; act < 3; act++) {
    R.layBoard(run, act);
    for (let k = 0; k < 4; k++) {
      const x = R.pickEncounter(run), last = run.lastTag;
      if (seenIds.includes(x.id)) wrong(`seed ${seed}: ${x.id} twice`);
      if (x.tag === last) wrong(`seed ${seed}: tag ${x.tag} twice running`);
      if (x.rung !== Math.min(k + 1, 3)) wrong(`seed ${seed}: rung ${x.rung} as fight ${k + 1}`);
      seenIds.push(x.id);
      run.fight = null;
      R.startFight(run, "fight", null, x);
    }
  }
}
console.log("encounters OK");
// every encounter is fought through by the bot, a few times each
{
  const rules = new Set();
  D.ACTS.forEach((act, a) => act.fights.forEach((x, i) => {
    for (let seed = 1; seed <= 6; seed++) {
      const meta = R.freshMeta(), run = R.newRun(seed, meta);
      R.layBoard(run, a);
      R.startEncounter(run, a, i);
      rules.add(run.fight.rule);
      let steps = 0;
      while (run.fight && !run.fight.over) {
        for (const e of run.fight.foes) R.intentOf(run, e);
        if (++steps > 600 || !Bot.step(run, meta, "careful")) wrong(`encounter ${a}:${i} seed ${seed} never ends (turn ${run.fight.turn}: ${run.fight.foes.map((e) => e.type)})`);
      }
    }
  }));
  for (const k in D.RULE_TEXT) if (!rules.has(k)) wrong("no encounter with the rule " + k);
}
console.log("every encounter fought OK");

// ---------- kept between runs ----------
{
  // the house opens one place at a time, everything in it is found once, and only then the door
  const meta = R.freshMeta(), opened = [];
  for (let k = 0; k < 40; k++) {
    const run = R.newRun(5 + k, meta);
    if (k === 6) for (const b of ["boss1", "boss2", "boss3"]) C.mark(run, b);
    if (k === 9 || k === 12) C.mark(run, "wins");
    if (k === 11) for (const x of ["given", "trio"]) C.mark(run, x);
    if (k === 14) C.mark(run, "boss4");
    if (k < 14 && R.letters(meta).length) wrong("a letter before she was beaten");
    run.over = { won: false, act: 1, by: [] };
    const got = R.endRun(meta, run);
    if (got.place) opened.push(got.place);
    for (const place of Object.keys(D.PLACES)) if (R.placeOpen(meta, place)) for (const id of R.lootIn(meta, place)) { if (!R.find(meta, id) || R.find(meta, id)) wrong("found twice, or not at all: " + id); }
    for (let n = 0; n < 4; n++) for (const id of R.hangable(meta)) { if (id === "pliers" && meta.hung.length < 3) wrong("the pliers came first"); R.hang(meta, id); }
  }
  if ([...opened].sort().join() !== Object.keys(D.PLACES).sort().join()) wrong("places opened: " + opened);
  for (const id in D.LOOT) if (!meta.found[id]) wrong("never found: " + id);
  if (R.nailsLeft(meta) !== 0) wrong("nails left: " + R.nailsLeft(meta));
  if (R.statuesOf(meta).length !== D.NICHES.length - 1) wrong("statues: " + R.statuesOf(meta));
  if (R.bring(meta, "mourner", "guard") || R.bring(meta, "wizard", "guard") || !R.bring(meta, "brute", "guard") || !R.bring(meta, "priest", "hunter")) wrong("who can be brought");
  const run = R.newRun(6, meta);
  if (run.party.join() !== "brute,wizard,priest" || !run.found.includes("shield") || run.heirlooms.milktooth !== 2 || C.relicRoom(run) !== D.RELIC_MAX + 3) wrong("what was found does not work");
  meta.bring = null;
  // the diary: never on the first walk, every page has a room and comes in the end
  const fresh = R.freshMeta(); fresh.runs = 1;
  if ([...Object.keys(D.PLACES), "cabinet"].some((p) => R.pageAt(fresh, p)) || R.shadePicture(fresh)) wrong("the diary on the first walk");
  fresh.runs = 12; Object.assign(fresh.tally, { wins: 2, boss4: 1 });
  if (R.pageAt(fresh, "hall") !== "name") wrong("the clue to her name does not come first");
  for (const p of [...Object.keys(D.PLACES), ...Object.keys(D.PLACES), "cabinet"]) { const id = R.pageAt(fresh, p); if (id) R.takePage(fresh, id); }
  if (R.diaryPages(fresh).join() !== Object.keys(D.DIARY).join()) wrong("diary: " + R.diaryPages(fresh));
  // the Carver falls: an ending only when nothing holds the door
  for (const nails of [0, 1]) {
    const r = R.newRun(7, meta);
    r.nails = nails;
    r.act = 3;
    R.startFight(r, "boss");
    r.fight.over = "won";
    if (nails) r.whole = false;
    R.finishFight(r);
    if (nails ? !(r.over?.shut && r.over.won) : !r.pending.some((p) => p.type === "turn")) wrong("the end with nails " + nails);
    if (nails) continue;
    r.pending = r.pending.filter((p) => p.type === "turn");
    R.turnBoard(r);
    for (let i = 1; i < D.LAST.squares.length; i++) { r.pending = []; if (R.rollBoard(r).value !== 1) wrong("the other side is walked one at a time"); R.move(r); if (r.pos !== i) wrong("square " + i); }
    if (r.fight?.types[0] !== "host") wrong("nobody sits opposite");
    r.fight.over = "won"; R.finishFight(r);
    if (!r.pending.some((p) => p.type === "final")) wrong("no last choice");
  }
  // ---- the one at the end of the board
  const last = (named, change = () => {}) => {
    const m = structuredClone(meta); if (!named) delete m.found.card;
    const r = R.newRun(11, m); r.whole = true; r.pending = []; r.act = 3; R.layBoard(r, D.LAST.act); change(r); r.pending = []; R.startFight(r, "boss");
    return { r, m };
  };
  const beat = (r, type) => { // whoever stands there falls
    const f = r.fight, ev = [];
    if (f.foes[0]?.type !== type) return wrong(`${type} should stand there, not ${f.foes[0]?.type}`), ev;
    f.foes[0].hp = 1; f.foes[0].guard = 0; f.foes[0].st = {}; f.foes[0].flags = {};
    R.hurtFoe(r, f.foes[0], 50, "test", ev);
    return ev;
  };
  { // the first time: two phases, no ending, and the house is told
    const { r, m } = last(false);
    r.tally.boss4 = 0;
    beat(r, "host"); beat(r, "host2");
    if (r.fight.offer || r.fight.over !== "won") wrong("unnamed: it should be over after two");
    R.finishFight(r);
    if (!r.over?.her || r.over.ending || r.pending.length) wrong("unnamed: " + JSON.stringify(r.over));
    m.rooms = m.rooms.filter((x) => x !== "attic"); for (const l of [...D.HER_LETTERS, "card"]) delete m.found[l]; m.tally.boss4 = 0;
    const got = R.endRun(m, r);
    if (got.place !== "attic" || m.tally.boss4 !== 1) wrong("the attic did not open: " + JSON.stringify(got));
    delete m.diary.name; m.runs = Math.max(2, m.runs);
    if (R.nameHint(m) !== D.NIGHT.page || R.pageAt(m, "hall") !== "name") wrong("no page about her name");
    R.takePage(m, "name");
    if (R.nameHint(m) !== D.NIGHT.noLetters) wrong("no hint to her name");
    D.HER_LETTERS.forEach((l, i) => { if (R.lootIn(m, "attic").includes("card")) wrong("the card before the letters"); if (!R.find(m, l)) wrong("cannot find " + l); if (R.nameHint(m) !== (i === 4 ? D.NIGHT.spell : D.NIGHT.someLetters(i + 1))) wrong("hint after " + l); });
    if (!R.lootIn(m, "attic").includes("card") || !R.find(m, "card") || R.nameHint(m)) wrong("the card");
    if (!R.newRun(3, m).named) wrong("the card is not on the table");
  }
  const offered = (change) => { const { r } = last(true, change); beat(r, "host"); beat(r, "host2"); if (!r.fight.offer || r.fight.over) wrong("no offer"); if (R.ringBell(r).length || R.nextOrder(r)) wrong("the fight goes on under the offer"); return r; };
  const take = (...ids) => (r) => { for (const id of ids) R.gainRelic(r, id, []); }, give = (...ids) => (r) => { for (const id of ids) R.losePiece(r, id, "fed", []); };
  const end = (r, pick) => { beat(r, "host3"); R.finishFight(r); const o = R.finalOptions(r).map((x) => x.id); if (pick) R.finalChoice(r, pick); return [o.join(), r.over?.ending, r.over?.how, r.over?.nameless].map(String).join(" "); };
  const same = (what, got, want) => { if (got !== want) wrong(`${what}: ${got}, not ${want}`); };
  { let r = offered(); same("offers", R.offers(r).join(), "peace,salvation,refuse"); R.answer(r, "refuse"); same("refuse", end(r, "all"), "all,leave A  false"); same("friends", r.over.friends.map((x) => x.who + ":" + x.fate).join(), "tobias:here,ines:here,wren:here");
    r = offered(); R.answer(r, "refuse"); same("left", end(r, "leave"), "all,leave E left false");
    r = offered(); const hp = r.fight && R.party(r).map((p) => (p.hp = 5)); void hp; R.answer(r, "peace"); if (!R.party(r).every((p) => p.hp > 5 && r.fight.pieces[p.id].st.sharp === D.OFFER.sharp)) wrong("peace does nothing"); same("peace", end(r, "forget"), "forget C  false");
    r = offered(); const ev = R.answer(r, "salvation"); if (r.fight || !ev.some((e) => e.t === "over")) wrong("salvation goes on"); same("salvation", [r.over.ending, r.over.won].join(), "D,true");
    r = offered(give("wizard")); R.answer(r, "refuse"); same("one given", end(r, "all"), "all,leave A cold false");
    r = offered((q) => { q.shelf.push(...[]); give("wizard", "hunter")(q); }); R.answer(r, "refuse"); same("two given", end(r, "all"), "all,leave A cold false");
    r = offered(take("day")); same("day: offers", R.offers(r).length + "", "3"); R.answer(r, "refuse"); same("day", end(r, "strange"), "strange E strange false");
    r = offered(take("name")); R.answer(r, "refuse"); same("name", end(r, "all"), "all,leave A  true");
    r = offered(take("name", "tooth", "eye")); same("too much gone", R.offers(r).join(), "peace,salvation");
    r = offered(take("tooth", "eye", "voice")); same("three", R.offers(r).length + "", "3");
    r = offered(take("tooth")); r.pieces.wizard.status = "dead"; R.answer(r, "refuse"); same("fell", end(r, "all"), "all,leave A  false");
    r = offered(); r.pieces.guard.status = r.pieces.wizard.status = r.pieces.hunter.status = "sold"; R.answer(r, "refuse"); same("nobody", end(r, "go"), "go B  false");
  }
  { // what the bosses do with the rules
    const boss = (foe, ...plan) => { const r = R.newRun(5, R.freshMeta()); r.pending = []; R.startFight(r, "boss", [foe]); const e = r.fight.foes[0]; e.plan = plan; return { r, e, f: r.fight }; };
    const turn = (r, ...orders) => { for (const [p, id, t = null] of orders) if (!R.setOrder(r, p, id, t)) wrong(`${p} can't be told to ${id}`); const ev = [...R.ringBell(r)]; R.throwTurn(r); while (!r.fight.over && R.nextOrder(r)) ev.push(...R.applyAction(r)); if (!r.fight.over) ev.push(...R.endTurn(r)); r.roll = null; return ev; };
    const has = (ev, t) => ev.some((e) => e.t === t), wait = { k: "wait" };
    { const { r, e, f } = boss("antler", { k: "snare", n: 14, base: 14, row: "back" }); for (const q of Object.values(f.pieces)) q.row = "front"; const hp = e.hp; if (!has(turn(r), "snared") || e.hp !== hp - D.TRAITS.snareHurt || e.st.cracked !== 2) wrong("his own snare"); }
    for (const [of, id, kept] of [["skill", "attack", true], ["attack", "guard", true], ["attack", "attack", false]]) { const { r, e } = boss("saint", { k: "vow", of }); turn(r); const ev = turn(r, ["wizard", id, id === "attack" ? e.key : null]); if (has(ev, "kept") !== kept || has(ev, "vow") === kept) wrong(`the vow of ${of} with ${id}`); }
    { const { r, e } = boss("mouths", wait); if (!has(turn(r, ["wizard", "attack", e.key]), "echo")) wrong("no echo"); }
    { const { r, f } = boss("carver", { k: "set" }); turn(r); const c = f.foes[1]; if (!c?.flags.copy) wrong("no copy"); else { R.setOrder(r, c.pid, "guard", null); if (c.plan[0].k !== "guard") wrong("the copy doesn't copy"); } }
    { const { r, e, f } = boss("host3", { k: "strings" }); turn(r); const id = Object.keys(f.pieces).find((k) => f.pieces[k].st.strings); if (!id || R.setOrder(r, id, "attack", e.key)) wrong("the strings"); e.plan = [wait]; const ev = turn(r); if (!ev.some((x) => x.t === "slack" || (x.by === id && f.pieces[x.who])) || f.pieces[id].st.strings) wrong("on strings it does nothing"); }
    { const { r, e, f } = boss("host3", { k: "possess" }); turn(r); const id = Object.keys(f.pieces).find((k) => f.pieces[k].hers); if (!id || !f.pieces[id].captive) wrong("nobody is hers"); for (let i = 0; i < 2; i++) { e.plan = [wait]; if (!turn(r).some((x) => x.by === id)) wrong("hers, and doesn't strike"); } if (f.pieces[id].hers || f.pieces[id].captive) wrong("she keeps it"); }
    { const { r, e, f } = boss("host3", { k: "possess" }); turn(r); e.hp = 5; R.hurtFoe(r, e, 20, "test", []); if (e.hp !== 1 || f.over) wrong("she falls while one is hers"); R.hurtFoe(r, e, 20, "test", []); if (Object.values(f.pieces).some((q) => q.hers)) wrong("she doesn't let go"); R.hurtFoe(r, e, 20, "test", []); if (f.over !== "won") wrong("she doesn't fall"); }
    { const { r, e } = boss("host3", { k: "backwards" }); turn(r); e.hp -= 50; const hp = e.hp; e.plan = [wait]; turn(r, ["wizard", "attack", e.key]); if (e.hp <= hp || e.st.cracked) wrong("backwards"); e.plan = [{ k: "backwards" }]; turn(r); e.plan = [wait]; if (!has(turn(r), "sulks") || e.st.cracked !== 2) wrong("left alone"); }
    { const { r, e, f } = boss("host3", wait); e.hp = Math.ceil(e.max / 2) + 1; R.hurtFoe(r, e, 5, "test", []); turn(r); if (!Object.values(f.pieces).every((q) => q.st.strings) || e.plan[0].k !== "wait") wrong("everybody plays"); if (e.st.sharp !== D.TRAITS.hersSharp || e.st.ward !== D.TRAITS.hersWard) wrong("at half HP she gains nothing"); }
  }
  // whatever can be given up can be given up on the last board
  for (let i = 0; i < 20; i++) { const { r } = last(true); r.fight = null; const got = []; for (let q = 1; q < D.LAST.squares.length - 1; q++) { r.pending = []; R.rollBoard(r); R.move(r); got.push(r.pending[0]?.id || r.pending[0]?.type); } same("the last board", got.join(), "friends,book,pedlar,circle,tray,camp"); }
  // a save from before the house
  const old = { meta: { v: 5, runs: 5, marks: 7, upgrades: { hp: 2, pocket: 1, soldier: 1 }, heirlooms: { spoon: 1 }, milestones: { runs: 5, boss1: 1 }, seen: { kinds: {}, verses: {}, hints: {}, keepsakes: {} } }, run: { v: 7 } };
  globalThis.location = { search: "" };
  globalThis.localStorage = { getItem: () => JSON.stringify(old), setItem() {}, removeItem() {} };
  globalThis.addEventListener = () => {};
  globalThis.document = { addEventListener() {} };
  const got = (await import("../src/state.js")).load();
  if (got.meta.marks !== undefined || R.upgradesOf(got.meta).hp !== 2 || !got.meta.found.soldier || !got.meta.found.spoon || got.meta.tally.boss1 !== 1 || got.run !== null) wrong("an old save did not load: " + JSON.stringify(got));
}

const SECONDS = Number(process.argv[2] || 60);
let s = 12345 + Number(process.argv[3] || 0);
const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647);
/** What makes room for a new skill: any that it has, its own too. */
const drop = (p, n) => { const all = R.forgettable(p); return all[Math.floor(n * all.length)]?.id; };
const any = (a) => a[Math.floor(rnd() * a.length)];
// every skill says what it does, a line for each thing
for (const id in D.SKILLS) for (const up of [false, true]) { const t = skillLines(R.skillDef(id, up)).map((l) => l.text).join(" "); if (!t || /undefined|NaN/.test(t) || (R.skillDef(id, up).base !== undefined) !== t.includes("{v}")) { console.error("FAIL: the lines of " + id, t); process.exit(1); } }

const seen = { sober: new Set(), passive: new Set(), stroke: new Set(), trophy: new Set(), skill: new Set(), trait: new Set(), act: new Set(), pending: new Set(), move: new Set(), ending: new Set(), omen: new Set(), relic: new Set(), heirloom: new Set(), bonus: new Set(), basic: new Set() };
// the turn on which each skill was last used, to see that none is ever ready on the next
const used = new WeakMap();
const count = { games: 0, steps: 0, saves: 0, knocks: 0, won: 0, ringingSaves: 0, repeats: 0 };
// a second argument starts at another game, so that several can run side by side
let game = Number(process.argv[3] || 0);

function fail(msg, run) {
  console.error(`FAIL (game ${game}): ${msg}\n${JSON.stringify({ pending: run.pending, fight: run.fight, party: run.party, shelf: run.shelf })}`);
  process.exit(1);
}
function numbers(x, path, run) {
  if (typeof x === "number") { if (!Number.isFinite(x)) fail("bad number at " + path, run); }
  else if (x === undefined) fail("undefined at " + path, run);
  else if (x && typeof x === "object") for (const k in x) numbers(x[k], path + "." + k, run);
}
function invariants(run) {
  if (run.party.length > D.PARTY_MAX) fail("party too big", run);
  if (run.shelf.length > D.SHELF_MAX) fail("shelf too big", run);
  if (new Set([...run.party, ...run.shelf]).size !== run.party.length + run.shelf.length) fail("piece twice", run);
  for (const id of [...run.party, ...run.shelf]) {
    const p = run.pieces[id];
    if (!(p.hp > 0 && p.hp <= p.max)) fail(`hp of ${id}: ${p.hp}/${p.max}`, run);
    if (R.slotted(p).length > R.slotsOf(p) - 1) fail("too many skills", run);
    const all = R.skillsOf(p).map((x) => x.id);
    if (new Set(all).size !== all.length || p.learnt.filter((x) => x.lieu).length > 1 || (p.learnt.some((x) => x.lieu) && R.headInfo(p).skill)) fail("skills of " + id + " are muddled: " + JSON.stringify([p.head, p.noOwn, p.learnt]), run);
  }
  const f = run.fight;
  if (f) for (const row of ["front", "back"]) {
    if (f.foes.filter((e) => e.row === row).length > D.ROW_SIZE) fail("foe row too full", run);
    if (Object.values(f.pieces).filter((q) => q.row === row).length > D.ROW_SIZE) fail("row too full", run);
  }
  if (f) for (const e of f.foes) if (!(e.hp > 0 && e.hp <= e.max && e.guard >= 0)) fail("foe hp " + e.type, run);
  if (!f && !run.pending.length && R.carried(run) > R.relicRoom(run) && R.leavable(run).length) fail("too many relics on the table", run);
  if (R.items(run).length > D.ITEM_MAX || run.items.some((id) => !D.ITEMS[id])) fail("carries too much: " + run.items, run);
  if (run.taken && run.pieces[run.taken].status !== "taken") fail("taken, and not taken", run);
  if (run.knocks < 0 || run.buttons < 0 || run.omens.blood > D.OMEN_BLOOD) fail("negative", run);
  if (run.roll?.kind === "fight" && !f?.ringing) fail("a die before the bell", run);
  if (f && !f.over) {
    if (!used.has(f)) used.set(f, {});
    const last = used.get(f);
    for (const [pid, q] of Object.entries(f.pieces)) {
      for (const k in q.cds) if (q.cds[k] >= D.MIN_CD && !(q.cds[k] < (last[pid + k]?.cd || 0))) last[pid + k] = { turn: f.turn, cd: q.cds[k] };
      for (const a of R.actionsFor(run, pid)) if (a.ready && last[pid + a.id] && f.turn === last[pid + a.id].turn + 1) fail(`${a.id} is ready the turn after it was used`, run);
      for (const k in run.pieces[pid].slow) if ((q.cds[k] || 0) !== run.pieces[pid].slow[k]) fail(`${k}: a long rest was lost`, run);
    }
  }
  for (const k in run.omens) if (run.omens[k]) seen.omen.add(k);
  for (const k of run.relics) seen.relic.add(k);
  for (const k in run.heirlooms) seen.heirloom.add(k + run.heirlooms[k]);
}

/** Every legal choice now, as [name, fn(run)]. */
function choices(run) {
  const out = [];
  const add = (name, fn) => out.push([name, fn]);
  const everyone = [...run.party, ...run.shelf];
  const f = run.fight;
  if (f) {
    if (f.over) {
      add("finish", (r) => {
        const last = r.fight.kind === "boss" && r.act >= 3; // after the last fight nothing wears off any more
        const had = Object.keys(r.fight.pieces).filter((id) => r.pieces[id].brew && r.party.includes(id)).map((id) => [id, r.pieces[id].brew.left]), ev = R.finishFight(r);
        for (const e of ev) if (e.t === "sober") seen.sober.add(e.id);
        for (const [id, left] of had) if (r.pieces[id].brew ? r.pieces[id].brew.left !== left - 1 : !ev.some((e) => e.t === "sober" && e.who === id)) if (!r.over && !last) fail("a bottle did not wear off as it should", r);
      });
      return out;
    }
    for (const id in f.pieces) {
      const q = run.pieces[id]; if (!q.brew) continue;
      const no = D.BREWS[q.brew.id].no;
      if (no === "guard" && f.pieces[id].guard) fail("it has Guard and can't have any", run);
      for (const a of R.actionsFor(run, id)) if (a.ready && no === (a.id === "attack" || a.id === "guard" ? a.id : "skill")) fail("it can do what the bottle has taken: " + a.id, run);
    }
    if (Object.values(run.pieces).some((q) => q.drunk?.length > 1)) fail("one of them drank twice", run);
    if (f.ringing) {
      if (!run.roll) { add("next", (r) => { if (!R.nextOrder(r)) R.endTurn(r); }); return out; }
      add("apply", (r) => {
        seen.skill.add(r.roll.id);
        if (r.roll.die !== null && r.roll.die !== r.fight.die && !(r.roll.slip && r.roll.die <= 3)) fail("a die that is not the turn's", r);
        if (r.roll.bonus) seen.bonus.add(r.roll.bonus.from + r.roll.bonus.die);
        if (r.roll.rep) count.repeats++;
        const cut = r.pieces[r.roll.pid].stroke; if (cut && r.roll.id === (D.STROKES[cut].guard ? "guard" : "attack")) seen.stroke.add(cut);
        if (r.roll.id === "attack") seen.basic.add(R.basicOf(r.pieces[r.roll.pid]).name);
        R.applyAction(r);
      });
      add("knockInFight", (r) => { const was = JSON.stringify(r); if (R.knock(r) !== null || JSON.stringify(r) !== was) fail("a knock changed a fight", r); });
      return out;
    }
    for (const pid of Object.keys(f.pieces)) {
      for (const row of ["front", "back"]) if (R.canMove(run, pid) && rnd() < 0.15) add("row", (r) => R.setRow(r, pid, row));
      if (R.orderOf(run, pid) && rnd() < 0.1) add("clear", (r) => R.clearOrder(r, pid));
      for (const a of R.actionsFor(run, pid)) if (a.ready) for (const t of a.target === "none" ? [null] : R.targetsFor(run, pid, a.id)) {
        const fn = (r) => { if (!R.setOrder(r, pid, a.id, t)) fail(`setOrder ${a.id}`, r); if (r.roll) fail("a die before the bell", r); };
        if (!R.orderOf(run, pid) || rnd() < 0.1) { add("order", fn); if (a.id !== "attack" && a.id !== "guard") { add("order", fn); add("order", fn); } }
      }
    }
    for (let i = 0; i < R.items(run).length; i++) for (const t of R.itemTargets(run, i)) if (rnd() < 0.3) add("item", (r) => {
      const id = r.items[i], n = r.items.length, was = JSON.stringify([r.pieces, r.fight.pieces, r.fight.foes]);
      const paid = R.useItem(r, i, t).some((e) => e.t === "toll"); (seen.item ||= new Set()).add(id);
      if (id === "salts") used.delete(r.fight); // the one thing that hurries a rest
      if (r.items.length !== n - 1 || JSON.stringify([r.pieces, r.fight.pieces, r.fight.foes]) === was && !paid) fail("nothing came of " + id, r);
    });
    add("bell", (r) => R.ringBell(r));
    return out;
  }
  if (run.over) return out;
  if (run.fight?.offer) { for (const id of R.offers(run)) add("offer", (r) => { R.answer(r, id); (seen.offer ||= new Set()).add(id); if (r.over) seen.ending.add(r.over.ending + r.over.how); }); return out; }
  const p = run.pending[0];
  if (R.canSwap(run)) {
    for (const a of run.party) for (const b of run.shelf) if (rnd() < 0.1) add("swap", (r) => R.swapPieces(r, a, b));
    for (const a of run.party) if (rnd() < 0.03) add("swapOut", (r) => R.swapPieces(r, a, null));
    for (const b of run.shelf) if (rnd() < 0.1) add("swapIn", (r) => R.swapPieces(r, null, b));
    const both = [...run.party, ...run.shelf];
    for (const a of both) { for (const to of ["front", "back", "shelf"]) if (rnd() < 0.3) add("arrange", (r) => R.arrangePiece(r, a, to)); for (const b of both) if (rnd() < 0.2) add("arrange", (r) => R.arrangePiece(r, a, null, b)); }
  }
  if (p) {
    seen.pending.add(p.type);
    switch (p.type) {
      case "fork": for (const id of p.options) add("fork", (r) => R.chooseFork(r, id)); break;
      case "event": {
        for (const x of R.eventInfo(run).acts) {
          if (x.off) { if (!x.why) fail("no reason for " + x.do, run); continue; }
          const args = x.need === "piece" ? everyone.filter((pid) => x.do !== "bury" || R.canBury(run, pid)).map((pid) => ({ pid })) : x.need === "two" ? everyone.flatMap((a) => everyone.filter((b) => b !== a).map((b) => ({ a, b })))
            : x.need === "skill" ? everyone.filter((pid) => R.canOpen(run, pid)).flatMap((pid) => R.skillsOf(run.pieces[pid]).map((s) => ({ pid, out: s.id })))
            : x.need === "brew" ? everyone.filter((pid) => R.canDrink(run.pieces[pid], x.do)).map((pid) => ({ pid }))
            : x.need === "room" ? everyone.filter((pid) => R.canRoom(run.pieces[pid])).map((pid) => ({ pid }))
            : x.need === "cross" ? everyone.flatMap((a) => everyone.filter((b) => R.canCross(run.pieces[a], run.pieces[b])).map((b) => ({ a, b }))) : [{}];
          const w = x.do === "leave" ? 1 : 4;
          for (const arg of args) for (let k = 0; k < w; k++) add("event", (r) => {
            seen.act.add(p.id + "." + x.do);
            const was = JSON.stringify(r);
            R.eventAct(r, { do: x.do, i: x.i, ...arg });
            if (p.id === "grave" && x.do === "bury") { const back = r.party.includes(arg.pid) || r.shelf.includes(arg.pid); seen.act.add("grave.bury." + (back ? "back" : "gone")); if (!r.party.length) fail("the grave left nobody", r); }
            if (JSON.stringify(r) === was) fail(`eventAct ${p.id}.${x.do} did nothing`, r);
          });
        }
        break;
      }
      case "chest": add("chest", (r) => R.openChest(r)); add("chest", (r) => R.openChest(r, false)); break;
      case "reward":
        p.options.forEach((o, i) => { if (o.kind === "item") add("reward", (r) => { const full = !R.itemRoom(r); R.chooseReward(r, i, null, 1); if (!r.items.includes(o.id)) fail("a consumable was not taken", r); seen.act.add(full ? "item.instead" : "item.taken"); });
          else if (o.kind === "keepsake" || (o.pid && o.kind !== "swap")) add("reward", (r) => R.chooseReward(r, i));
          else if (o.kind === "swap") { for (const id of o.pid ? [o.pid] : everyone) if (R.canTrade(run.pieces[id], o.id)) for (const s of R.skillsOf(run.pieces[id])) if (!o.out || o.out === s.id) add("reward", (r) => {
            const n = R.skillsOf(r.pieces[id]).length, got = () => R.skillsOf(r.pieces[id]);
            R.chooseReward(r, i, id, s.id);
            seen.act.add(o.pid ? "swap.settled" : s.own ? "swap.own" : "swap.learnt");
            if (got().length !== n || got().some((x) => x.id === s.id) || got().find((x) => x.id === o.id)?.mod !== o.mod || !got().find((x) => x.id === o.id).up) fail("a skill was not changed for another", r);
          }); } else for (const id of everyone) if (o.kind !== "skill" || R.canLearn(run.pieces[id], o.id)) { const n = rnd(); add("reward", (r) => { R.chooseReward(r, i, id, drop(r.pieces[id], n)); if (o.kind === "passive") { seen.passive.add(o.id); if (r.pieces[id].passive !== o.id) fail("a passive did not take", r); } }); }; });
        if (!p.must) add("skip", (r) => R.chooseReward(r, -1));
        break;
      case "trophy": p.options.forEach((id, i) => add("trophy", (r) => { R.chooseTrophy(r, i); seen.trophy.add(id); if (!r.trophies.includes(id)) fail("a boss's relic was not taken", r); })); break;
      case "keepsake": p.options.forEach((_, i) => add("keep", (r) => R.chooseKeepsake(r, i))); add("keep", (r) => R.chooseKeepsake(r, -1)); break;
      case "book": p.options.forEach((o, i) => { for (const id of everyone) if (R.canLearn(run.pieces[id], o)) { const n = rnd(); add("learn", (r) => R.bookLearn(r, i, id, drop(r.pieces[id], n))); }; }); add("tear", (r) => R.bookTear(r)); break;
      case "carve": for (const id of everyone) for (const k in D.CARVE) add("carve", (r) => R.chooseCarve(r, id, k)); break;
      case "sharpen": for (const x of R.sharpenable(run)) add("sharpen", (r) => R.chooseSharpen(r, x.pid, x.id)); if (!R.sharpenable(run).length) fail("nothing to sharpen", run); break;
      case "piece": p.options.forEach((_, i) => { for (const id of everyone) add("piece", (r) => R.takePiece(r, i, id)); }); add("piece", (r) => R.takePiece(r, -1)); break;
      case "camp": {
        const info = R.campInfo(run);
        if (info.rest) { add("rest", (r) => R.campRest(r)); for (const x of R.sharpenable(run)) add("campSharp", (r) => R.campSharpen(r, x.pid, x.id)); }
        if (info.swap) add("campSwap", (r) => { seen.act.add("camp.swap"); R.campSwap(r); if (!R.canSwap(r)) fail("no arranging at the camp", r); });
        for (const w of info.warm) if (!w.off) for (let k = 0; k < 3; k++) add("warm", (r) => { seen.act.add("camp.warm"); if (!R.campWarm(r, w.pid).length) fail("warm did nothing", r); });
        add("campLeave", (r) => R.campLeave(r));
        break;
      }
      case "arrange": add("arrangeDone", (r) => R.arrangeDone(r)); break;
      case "full": for (const id of R.leavable(run)) add("leaveRelic", (r) => { const n = R.carried(r); R.leaveRelic(r, id); if (R.carried(r) !== n - 1) fail("a relic did not stay behind", r); }); break;
      case "saw": if (p.pid) {
          const list = R.sawOffers(run);
          if (list.length < 2 || !list.some((o) => D.STROKES[o.stroke]?.guard) || !list.some((o) => o.stroke && !D.STROKES[o.stroke].guard) || run.pieces[p.pid].head !== "bare" || list.some((o) => o.head === p.pid || (o.stroke && !D.HEADS[o.head].skills.includes(o.skill)))) fail("the blade's heads: " + JSON.stringify(list), run);
          list.forEach((o, i) => add("sawTake", (r) => { R.sawTake(r, i); const q = r.pieces[p.pid]; if (q.head !== o.head || !q.ownUp || q.stroke !== (o.stroke || null) || (o.stroke && (R.ownSkill(q)?.id !== o.skill || R.headInfo(q).atk !== D.ROLES[p.pid].atk || !!R.guardOf(q) !== !!D.STROKES[o.stroke].guard || (R.guardOf(q) && R.basicOf(q) !== D.BASIC[o.head])))) fail("a new head did not take: " + JSON.stringify([o, q]), r); }));
        } else { for (const id of everyone) add("sawCut", (r) => { const q = r.pieces[id], n = R.slotted(q).length, bare = q.head === "bare"; R.sawCut(r, id); if (R.slotted(q).length !== Math.max(0, n - !bare) || R.ownSkill(q)) fail("the blade took too much or too little", r); }); add("sawLeave", (r) => R.sawLeave(r)); }
        break;
      case "mouth": for (const id of everyone) for (const k of ["piece", "head"]) if (R.canFeed(run, k, id) && (R.mouthHolds(run) || rnd() < 0.5)) add("mouth", (r) => R.mouthGive(r, k, id)); if (!R.mouthHolds(run)) add("mouth", (r) => R.mouthGive(r, "nothing")); break;
      case "pedlar":
        for (const id of everyone) { for (let i = 0; i < p.skills.length; i++) { const n = rnd(); add("buySkill", (r) => R.pedlarBuy(r, "skill", i, id, drop(r.pieces[id], n))); }; if (rnd() < 0.1) add("sell", (r) => R.pedlarSell(r, id)); }
        for (const what of ["keepsake", "head", "oil", "knock", "item"]) add("buy", (r) => { if (R.pedlarBuy(r, what, 0, null, 0).length && what === "item") seen.act.add("pedlar.item"); });
        add("pedlarLeave", (r) => R.pedlarLeave(r)); add("pedlarLeave", (r) => R.pedlarLeave(r));
        break;
      case "chair": D.CHAIR.stakes.forEach((s, i) => { if (R.canStake(run, i) && !(s.none && R.chairHolds(run))) add("chair", (r) => R.chairPlay(r, i)); }); break;
      case "house": add("house", (r) => R.enterHouse(r)); break;
      case "turn": add("turn", (r) => R.turnBoard(r)); break;
      case "final": for (const o of R.finalOptions(run)) add("final", (r) => { R.finalChoice(r, o.id); seen.ending.add(r.over.ending + r.over.how); }); break;
      default: fail("unknown pending " + p.type, run);
    }
    return out;
  }
  if (run.house) {
    for (const id of R.smallFinds(run)) if (!run.house.taken.includes(id)) add("find", (r) => R.takeFind(r, id));
    if (!run.house.solved) add("puzzle", (r) => R.solvePuzzle(r));
    add("leaveHouse", (r) => R.leaveHouse(r));
    return out;
  }
  if (run.roll?.kind === "board") {
    add("move", (r) => R.move(r)); add("move", (r) => R.move(r));
    if (run.knocks > 0) add("knock", (r) => { count.knocks++; R.knock(r); });
  } else add("rollBoard", (r) => {
    const was = r.stalk?.act === r.act ? r.stalk.done.length : 0, came = R.stalk(r);
    if (came.length) {
      seen.act.add("stalk." + came[0].boss + came[0].i);
      if (r.act < 1 || r.stalk.done.length !== was + 1 || new Set(r.stalk.done).size !== r.stalk.done.length || r.stalk.done.length > D.STALKING.most) fail("the wrong visit", r);
    }
    if (R.stalk(r).length) fail("two visits on one square", r);
    R.rollBoard(r);
  });
  return out;
}

const end = Date.now() + SECONDS * 1000;
const meta = R.freshMeta();
const events = Object.keys(D.EVENTS), skills = Object.keys(D.SKILLS).filter((k) => !D.SKILLS[k].own);
const enemies = Object.keys(D.ENEMIES).filter((k) => !D.ENEMIES[k].minion);
const encounters = D.ACTS.flatMap((a, i) => a.fights.map((_, j) => [i, j]));
while (Date.now() < end) {
  game++;
  count.games++;
  // most games get help, so that late acts and long fights are reached
  const tough = game % 4 !== 0, clever = game % 3 === 0;
  if (game % 5 === 0) for (const id in D.LOOT) R.find(meta, id);
  if (game % 7 === 0) meta.youUnlocked = true;
  if (game % 9 === 0) meta.heirlooms = Object.fromEntries(Object.entries(D.HEIRLOOMS).map(([id, h]) => [id, h.levels]));
  if (game % 9 === 4) meta.heirlooms = Object.fromEntries(Object.keys(D.HEIRLOOMS).map((id) => [id, 1]));
  if (game % 2) meta.bring = [0, 1, 2].map((i) => D.BRING[(game + i * (game % 3 ? 1 : 2)) % D.BRING.length]);
  const run = R.newRun(game * 7919, meta);
  if (game % 3 === 1) for (const id of Object.keys(D.RELICS)) if (rnd() < 0.15 && C.carried(run) < C.relicRoom(run) - 1) C.gainRelic(run, id);
  C.gainRelic(run, Object.keys(D.RELICS)[game % Object.keys(D.RELICS).length]);
  if (game % 4 === 1) run.pieces[run.party[1]].head = Object.keys(D.HEADS)[(game >> 2) % Object.keys(D.HEADS).length];
  if (game % 3 !== 1) { const h = any(Object.keys(D.HEADS)); Object.assign(run.pieces[run.party[2]], { head: h, stroke: Object.keys(D.STROKES)[game % Object.keys(D.STROKES).length], brought: any(D.HEADS[h].skills), ownUp: true }); } // as the blade would have it
  if (game % 2) for (const id of run.party) for (let i = 0; i < 2; i++) R.learn(run, id, any(skills));
  if (game % 6 === 0) for (const id of Object.keys(D.ROLES).slice(game % 5, (game % 5) + 4)) if (!run.pieces[id] && run.shelf.length < D.SHELF_MAX) R.joinPiece(run, id);
  let forced = false;
  for (let step = 0; step < 2500 && !(run.over && !run.fight); step++) {
    if (tough) for (const id of [...run.party, ...run.shelf]) { const p = run.pieces[id]; if (p.max < 300) p.max += 300; if (p.hp < 100) p.hp = p.max; }
    if (!forced && !run.fight && !run.pending.length && !run.house && step > 3) {
      forced = true;
      if (game % 3 === 0) { const [a, i] = encounters[(game / 3) % encounters.length]; R.startEncounter(run, a, i); }
      else if (game % 8 === 1 && run.party.length > 1) {
        // somebody is already gone when an event that can call them back comes up
        const id = run.party.pop(); Object.assign(run.pieces[id], { status: "dead", hp: 0 });
        R.queueEvent(run, [], game % 16 === 1 ? "circle" : "grave");
      } else if (game % 2) R.queueEvent(run, [], events[(game >> 1) % events.length]);
      else R.startFight(run, "elite", [enemies[(game / 2) % enemies.length]]);
    }
    if (run.fight) {
      for (const e of run.fight.foes) { const t = D.ENEMIES[e.type]?.trait; if (t) seen.trait.add(t); for (const m of e.plan) seen.move.add(m.k); R.intentOf(run, e); }
      if (run.fight.turn > 30) for (const e of run.fight.foes) { e.hp = 1; e.guard = 0; delete e.st.ward; delete e.flags.sleep; }
      if (run.fight.turn > 60) fail("a fight that does not end", run);
    }
    for (const id of [...run.party, ...run.shelf]) R.describe(run, id);
    let list = choices(run);
    if (!list.length) fail("stuck: no legal choice", run);
    const twin = step % 97 === 0 ? JSON.parse(JSON.stringify(run)) : null;
    const state = JSON.stringify(run);
    if (clever && !twin && rnd() < 0.9) { const had = R.items(run).length; if (Bot.step(run, meta, "careful")?.type === "item" && run.items.length < had) used.delete(run.fight); if (JSON.stringify(run) !== state) { count.steps++; invariants(run); continue; } }
    // the bell is one choice among many: ring it less, so that orders get given
    const bell = list.filter((c) => c[0] === "bell");
    if (bell.length && list.length > 1 && rnd() < 0.8) list = list.filter((c) => c[0] !== "bell");
    // a lone piece with nothing but defences would go on for ever by chance
    if (run.fight?.turn > 40) { const hit = Object.keys(run.fight.pieces).flatMap((pid) => R.targetsFor(run, pid, "attack").slice(0, 1).map((t) => ["order", (r) => R.setOrder(r, pid, "attack", t)])); if (hit.length && !run.fight.ringing && !run.fight.over && !run.fight.queue.length) list = hit; }
    const [name, fn] = run.fight?.ringing && rnd() < 0.9 ? list[0] : any(list);
    const had = Object.keys(run.pieces).length, was = run.pending[0]?.type, hadPiece = run.pending.some((x) => x.type === "piece");
    fn(run);
    // pieces join only after a boss, from the tree, or as the chair's third stake
    if (Object.keys(run.pieces).length > had && !(name === "piece" || name === "chair")) fail("a piece joined by " + name, run);
    if (!hadPiece && run.pending.some((x) => x.type === "piece") && !["finish", "chair", "bell", "apply", "next"].includes(name) && !(name === "event" && was === "event")) fail("a piece offered by " + name, run);
    if (twin) {
      count.saves++;
      if (run.fight?.ringing) count.ringingSaves++;
      fn(twin);
      if (JSON.stringify(twin) !== JSON.stringify(run)) fail("a reloaded run goes another way after " + name, run);
    }
    count.steps++;
    numbers(run, "run", run);
    invariants(run);
  }
  if (run.over?.won) count.won++;
  if (run.over) R.endRun(meta, run);
  Bot.search(meta);
  if (game % 40 === 0) Object.assign(meta, R.freshMeta());
}

const missing = (all, got) => all.filter((x) => !got.has(x));
const gaps = {
  items: missing(Object.keys(D.ITEMS), seen.item || new Set()),
  skills: missing(Object.keys(D.SKILLS), seen.skill),
  sober: missing(Object.keys(D.BREWS), seen.sober),
  passives: missing(Object.keys(D.HABITS), seen.passive),
  strokes: missing(Object.keys(D.STROKES), seen.stroke),
  basics: missing(Object.values(D.BASIC).map((b) => b.name), seen.basic),
  traits: missing([...new Set(Object.values(D.ENEMIES).map((e) => e.trait).filter(Boolean))], seen.trait),
  acts: missing([...events.filter((id) => !D.EVENTS[id].last).map((id) => id + ".leave"), "circle.give", "circle.blood", "circle.call", "grave.raise", "grave.bury.back", "grave.bury.gone", "dinner.swap", "dinner.pocket", "item.taken", "pedlar.item", "camp.swap", "boxes.small", "boxes.middle", "boxes.large", "tray.take", "tray.cut", "tray.open", "witch.tongue", "witch.skin", "witch.hands", "witch.blood", "camera.double", "camera.both", ...Object.entries(D.STALK).flatMap(([b, l]) => l.map((_, i) => "stalk." + b + i)), "swap.settled", "swap.own", "swap.learnt", "grave.dig", "grave.bury", "tree.cut", "dinner.sit", "dinner.all", "dinner.lid", "camera.all", "camera.develop", "friends.tobias", "friends.ines", "friends.wren", "tv.watch", "tv.leave", "camp.warm"], seen.act),
  omens: missing(["blood", "red", "soil", "doll"], seen.omen),
  relics: missing(Object.keys(D.RELICS), seen.relic),
  trophies: missing(Object.keys(D.TROPHIES), seen.trophy),
  heirlooms: missing(Object.entries(D.HEIRLOOMS).flatMap(([id, h]) => Array.from({ length: h.levels }, (_, i) => id + (i + 1))), seen.heirloom),
  dice: missing(["milktooth4", "milktooth6", "knuckle4", "knuckle6"], seen.bonus),
  squares: missing(["book", "fork", "event", "chest", "reward", "keepsake", "sharpen", "piece", "trophy", "camp", "saw", "mouth", "pedlar", "chair", "house", "final", "full"], seen.pending),
  moves: missing([...new Set(Object.values(D.ENEMIES).flatMap((e) => e.moves.flat().map((m) => m.k)))], seen.move),
};
console.log(`${count.games} games, ${count.steps} choices, ${count.saves} save/load checks (${count.ringingSaves} while ringing), ${count.repeats} repeated orders, ${count.knocks} knocks, ${count.won} finished; endings ${[...seen.ending].sort().join("")}`);
const bad = Object.entries(gaps).filter(([, v]) => v.length);
if (bad.length) { console.error("never exercised:", JSON.stringify(Object.fromEntries(bad))); process.exit(1); }
console.log("every skill, trait, move, event act, omen, relic, heirloom and kind of choice came up. OK");
