# Rules layer (v0.6): the contract for the view

Import everything from `src/rules.js` (it re-exports `core.js`, `fight.js`, `meta.js`); saving is `src/state.js`.
Pure: state in, events out. Every function that changes `run` returns an events list unless noted; an illegal call
returns `[]`, `false` or `null` and changes nothing.

**Words.** The player is shown "Relic" for both `KEEPSAKES` (ids, functions unchanged) and `RELICS` (what you give for).
"Heirlooms" are the other, permanent kind.

## Order of business (UI)
1. `run.fight`: fight view. `run.fight.over` ("won"|"lost") -> `finishFight(run)`.
   `run.fight.offer`: she waits for an answer. `offers(run)` -> ids (`peace`, `salvation`, `refuse` unless `cannotRefuse(run)`), `answer(run, id)`; nothing else in the fight goes on.
2. else `run.over` (`{won, ending?, how?, friends?, nameless?, her?, act, by?, line?}`): `endRun(meta, run)` once. `how`: `cold`, `left`, `strange`. `her`: beaten without her place card, no ending.
3. else `run.pending[0]`: the open choice.
4. else `run.house`: walking (`takeFind`, `solvePuzzle`, `leaveHouse`).
5. else `rollBoard(run)` (knock allowed), then `move(run)`. `ahead(run, value)` says where that will end, both ways at a fork: `{legs, ends: [{id, left, stops}]}`. `landing(run, side, left)`: the square one side of a fork ends on, or null if the trail parts again first.

## A fight turn: orders, then the bell
1. `setOrder(run, pid, actionId, target?) -> bool` for each piece. One per piece; a new one replaces the old and goes to the
   END of the queue. `clearOrder(run, pid) -> bool`. `orderOf(run, pid) -> {i,id,target}|null` (i from 0: play order).
   `setRow`/`canMove` stay free until the bell, orders or not.
   `startTurn` has already thrown the turn's die: `fight.die`, `fight.extra {milktooth|knuckle: {die,value}}`, event `throw{die,extra}`.
2. `ringBell(run)` -> events (currently empty); sets `fight.ringing`.
3. Loop: `nextOrder(run) -> run.roll|null` (no throw: the turn's die; an order whose target has died is lost, `{t:"lost"}` in the optional second argument; one that is only out of reach takes another) ->
   `applyAction(run)` -> events. **No knock in a fight** (`knock` returns null unless `run.roll.kind === "board"`).
4. When `nextOrder` returns null and `!fight.over`: `endTurn(run)`.
On load: `fight.ringing` with `run.roll` -> `applyAction`; without -> `nextOrder`. If `run.fight.over` -> `finishFight`.
`rollAction` is gone.

`run.roll` in a fight: `{kind:"fight", pid, id, target, die, value, bonus: {die, value, from}|null, parts:{base,die,extra,mult,sharp,value}, rep?:true}`
(`die` null and value 0: nothing added up). `value` = (die + base + bonus) x mult, without Sharp. `rep`: a repeated order.
Board roll: `{kind:"board", die, value, fixed}`.

## State
- `run`: as before (`v` is 6; older saved runs are dropped, meta is kept), plus `omens{blood 0..6, red, soil, doll}`,
  `warmed{pid:n}`, `lastEvent`, `heirlooms{id:level}`, `tally` (milestone counters), `ringUsed`, `foesNext{sharp?}`, `met[]` (encounter ids "act:i"), `lastTag`, `plain` (plain fights on this board).
  `omens` except `blood` reset on a new board. `watched`: the square on which the doll sat down (`null` once it has been spoken of).
- `nodes[i]`: `{id,x,z,a,lane,fork,next[],kind,stop}`. kind: start fight elite boss event camp saw mouth pedlar chair book. `via[k]`: the trail points between this square and `next[k]`.
  (`hand piece trap blank` are gone.) `stop: true`: a gate (put a statue there); everybody stops until it is in `run.visited`.
- `pieces[pid]`: as before; a `learnt` entry may be `{id, up, extra:true}` (from the circle: over the slot limit, never forgotten).
- `fight`: `{kind,types,id,k,rule,title,die,extra,hold?,more?,waves?,twins?,captive?,keeper?,raise?,turn,over,ringing,queue:[{pid,id,target,rep?}],foes[],pieces{pid:{row,guard,st,cds,acted,attacked,done?,twice?,repeated?,swallowed?,captive?,heals?}},doom,spare}`.
  `acted`: has carried out an order this turn. `twice`: an "Again" is waiting on it.
- `meta`: as before plus `heirlooms{id:level}`, `milestones{elites,runs,boss1,boss2,boss3,wins}`. `wonAt`: `runs` at the first ending, null before it; `gamesPlayed(meta)` is what the table counts.

## Exports (changed or new)
- Fight: `setOrder clearOrder orderOf ringBell nextOrder applyAction endTurn startFight setRow canMove actionsFor targetsFor intentOf foeDef finishFight`.
  `actionsFor(run,pid)`: adds `base die extra mult sharp value` (exact; `min`=`max`=`value`) and `slow` (a long rest: kept on the piece as
  `piece.slow[id]`, goes on from fight to fight, never cut; all healing has it). Every cooldown goes through `cdOf` (at least `MIN_CD`).
  `basicOf(piece)` -> its entry in `BASIC` (what its Attack does besides damage; the action keeps the id `attack`); `foeBonus(run,pid,key) -> {n,mul}`: what it adds against that enemy.
  `fight.went[]`: ids of the orders carried out this turn; `fight.skilled`: a skill with a number has been used; `pieces[pid].next`: added to its next skill.
  `baseParts(run,pid,"attack"|"guard") -> [[what,n]]`. `pickEncounter(run)`, `startEncounter(run,act,i)`.
- Encounters: `ACTS[i].fights[] = {foes,rung,tag,title,k?,rule?: waves|hold|twins|captive|dark, waves?, n?, more?}`.
  Extra events: `freed{who}`, `flee{who}`, `skip{who,why:"watched"}`, `buttons{n}`. `hit.mul: [[icon,"×1.5"]]`.
- Rewards: every fight gives Buttons, and `finishFight` puts `{type:"chest", kind: plain|elite|boss|small|middle|large}` first in line (`REWARD`, `CHESTS`);
  `openChest(run, open=true)` turns it into card and relic choices. Cards add a skill, `p.mods[skillId]` (`MODS`) or `p.edge` (`EDGES`); `skillDef(id, up, mod)`, `defOf(p, id)`.
- `startDare(run, "small"|"middle"|"large")`: the fight behind one of the three boxes; sets `fight.prize`.
- Gaps and the dead: pending `{type:"arrange"}`; `campSwap(run)`; `p.back` is one of `BACK`, set by `grave.raise`, `circle.call` and `grave.bury`; `p.tv` = {max, atk, guard} the television took from it (always `TURNED`; what a look gives is `EVENTS.tv.watch.gives`). `describe().backs` lists both.
- Skills are learnt at the lectern: pending
  `{type:"book",options}`, `bookLearn(run,i,pid,forget?)`, `bookTear(run)`.
- Skill `echo` ("Again"): target another free piece; its order is carried out twice this turn (right after, if already done).
  Relic `spareKey`: the first order each turn is carried out twice. A repeat is never repeated.
- Events (squares): `queueEvent(run, events, id?)`, `eventInfo(run)`, `eventAct(run, act)`. `eventChoice` is gone.
- Camp: `campInfo(run) -> {rest, sharpen, warmed, warm:[{pid, chance 0..0.6, off}]}`, `campRest`, `campSharpen(run,pid,skillId)`,
  `campWarm(run,pid)`, `campLeave`. After the first warming rest and sharpen are closed; warming may repeat until `campLeave`.
- Heirlooms: `heirlooms(meta|run) -> [{id,level}]`; data `HEIRLOOMS {id:{name,icon,levels,effect:[per level],text}}`,
  `EXTRA_DIE`, `MILESTONES`. `endRun(meta,run)` also returns `heirlooms: [{id,level}]` earned by counting runs (the thimble
  by the fifth run); those earned in play come as `{t:"heirloom",id,level}` from `finishFight`/`finalChoice`.
- The end: `finalOptions(run)`, `finalChoice(run, id)`; `friends(run) -> [{pid, who, fate: here|fell|given}]`, `selfGiven(run)`, `letters(meta)`, `nameHint(meta)`; `run.named` (the card is found), `run.first` (who you sat down with).
- `skillOptions(run, n, only?: "one"|"all", who?)` (rare): only what one of `who` (otherwise anybody in the run) can use.
- Near and far: `handOf(p) -> "melee"|"ranged"|"both"`, `canUse(p, skillId)`, `knows(p, skillId)`, `canLearn(p, skillId)` (both of them).
- `knock(run, free?)`: throws the die again; free: costs none of the three (the first throw of all).

## The events
Pending: `{type:"event", id, ...state}`. `eventInfo(run) -> {id, name, text, acts, tools?, bundles?, digs?, step?, used?}`.
`acts`: `[{do, label, note, need?, i?, off?, why?, relic?, head?}]`; there is always `do:"leave"`.
`eventAct(run, {do, i?, pid?, a?, b?})`: pass the act's `do` and `i`, plus by `need`:
`"piece"` -> `pid`; `"two"` -> `a` (given), `b` (gets); `"tool"`/`"bundle"` -> its `i`; no need -> only `do` (and `i` if it has one).
An act's sub-choice (reward, sharpen, keepsake, carve, piece) is pushed BEFORE the still-open event in `run.pending`.
`eventInfo` is null while one is on top.

| id | acts (`do`) | state shown | ends the event |
|---|---|---|---|
| `circle` | give (two), blood (piece), call (i), leave | `back: [{id, as}]` | every act |
| `tray` | take (tool, i, `relic`), cut (piece), leave | `tools: [relicId]` (may be empty) | every act |
| `grave` | dig, bury (piece), raise (i), leave | `digs` 0..3, `back: [{id, as}]` | bury, raise, leave, or a dig that starts a fight |
| `tree` | cut (bundle, i), leave | `bundles: [{shape: round|small|long|like, cut, got?}]`, got: keepsake head buttons skill carve bite piece | leave |
| `dinner` | sit (piece), all, lid, swap, leave | | every act |
| `boxes` | small, middle, large, leave | | every act; the first three start a fight |
| `camera` | all, develop, leave | | every act |
| `scales` | blood (piece), head (one act per loose head: `i` in run.heads, `head` id), buttons, leave | `used{blood,head,buttons}` | leave |
| `tv` | watch, off, leave | `step` 0..4 | off, leave, the fourth watch, or being caught |

| `tray` (more) | open (piece, then a skill): a skill out, 1 of 3 sharpened ones with a mod in | | every act |
| `dinner` (more) | pocket: 2 consumables | | every act |
| `camera` (more) | both (two): they swap their own skills, sharpened; double (room): `p.room = 1`, then 1 of 3 skills | | every act |
| `witch` | tongue, skin, hands, blood (brew: `canDrink(p, id)`), leave | | every act |

`p.brew = {id, left}` (`BREWS`): `dry(p, "skill"|"guard"|"attack"|"heal")` is what it can't do. Every fight won with it takes one off `left` (`finishFight`); at 0 comes `{t:"sober",who,id}` and the gift. `p.drunk`: what it has had (one bottle for each piece, ever).
`need: "room"` -> a `pid` with `canRoom(p)`. `slotsOf(p)`: how many skills it can hold. `p.passive`: one of `HABITS`; a reward option `{kind:"passive", id}` sets it.
The blade: offers `{head, stroke, skill}`; `p.stroke` one of `STROKES`, `p.brought` the skill that came with the head; `basicOf(p)`, `guardOf(p)`: its Attack and its Guard now.

`grave` bury: 70% `p.back` becomes one of the `BACK` marked `buried`, 30% the piece is lost ("fed"). Not the only piece, and once each (`canBury(run, pid)`).

## Consumables, bosses' relics, visits
- `items(run)` -> ids (at most 3), `itemTargets(run, i)` -> keys or `[null]`, `useItem(run, i, target?)` -> events (`used{id,target}` first). Only in a fight and before the bell; costs no order.
- Pending `{type:"trophy", boss, options}`: three of `TROPHIES` with that `boss`, one is taken. None after the Carver.
- `STALK[boss]`: what a boss does on its own board (`stalk.js` shows it); it is kept for the next fight like `foesNext`.
- `lastCamp(run, nodeId)`: the one camp where everybody stops. `STRIPS`: the statuses a boss can take away.
- Bosses' tricks (moves): `snare {n,row}`, `vow {of:"skill"|"attack"}`, `strings`, `possess`, `backwards`. Fight state: `fight.vow {of,by,broken?}`, `fight.echo {pid,n}`, `fight.everybody`;
  `fight.pieces[id].st.strings` (what it will hit for), `.hers {by,dmg,blow}` with `.captive` and `.st.hers` (turns left); a foe with `flags.copy` and `pid` copies that piece's order.
  Events: `possess {who,by,n}`, `freed`, `snared`, `vow` (broken by), `kept`, `echo`, `sulks`, `slack` (on strings, but reaches nobody), `heal` with `wrong:true` (a hit that healed her).
- `ghost.js`: `load()`, `shape(name)`, `ghost("stand"|"sit")` (root, bones.Head, look, raised, shut, update, snap, dispose; `raised` and `shut` from 0 to 1 move her arms, standing only), `EYES` (in the head's space). `makeDie(size, 4)`: a pyramid; `show(value, down)`, `flat` (how it lies on side 1), `high` (middle above the ground).
- `her.js`: `load()`, `figure(h, there)` (there is only one of her; `userData.arms(up, shut)`), `there(k)`, `up()`. `reach.js`: `reach(group, at, h, rim)` → `open(k)`, `out(k)`, `curl(k)`, `done()`. The `act` event has `all` when the blow is for everybody. `clearing.js`: `herself(at)`, `shut(then)`, `backwards(on)`.
- `__kow.trophy(boss, options?)`, `__kow.stalk(i)`, `__kow.encounter(act, i)` in the dev panel's API.

## Balance
- HP and damage of an enemy: `ENEMIES[id]` × `ACTS[act].hp|dmg` × the encounter's own `k|d` (`fight.k`, `fight.d`).
- `run.refit`: saved runs from before the numbers were set anew are scaled once when they are loaded (`refit` in `meta.js`, `REFIT`).
- `dev/sim.mjs CAMPAIGNS careful`: progress, turns, HP lost, "how it feels", every encounter. `THREADS` limits it, `TUNE='D.ACTS[0].dmg=0.9'` tries a number.
- Who plays: `bringing(meta)` the three, `bring(meta, id, out)` changes one (only `D.BRING`), `meet(run, n)` draws statues by the odds of `D.MEET`.
- Between boards: `smallFinds(run)` what lies there, `takeFind(run, id)`, `smallKept(run)` those on the table. Diary: `pageAt(meta, place)`, `takePage(meta, id)`, `diaryPages(meta)`; `shadePicture(meta)`.
- `dev/worth.mjs GAMES relics|skills|statues`: what each one is worth when it is there from the start.
- `dev/check.mjs SECONDS [first game]`: random play; every rule, save and load.

## Events (`{t, ...}`)
Fight: `turn{n}` `plan{who,icons,text}` `use{who,id,die,n,target,rep?}` `again{who,by}` (who will act twice; by pid or "spareKey")
`act{who}` `skip{who}` `toll{id,who}` (what a part of you costs, by relic) `hit{who,by,n,hp,guard}` `block` `miss{who,by,why?}` (why "ward": after a `block`, if there was Guard) `heal{who,n,hp}` `guard{who,n,guard}` `status{who,st,n}`
`row{who,row}` `call{who,type,row,hp}` `die{who}` `wake{who}` `swallow{who,by}` `release{who}` `won`. A lost fight ends with `over{won:false}`.
Board and choices: `move{who:"statue",from,to}` `land{node,kind}` `verse{kind,text}` (kind: the square's, or the event's behind a door) `event{id}` `say{text}` `dice{mine,theirs}`
`omen{id: blood|red|soil|doll}` `bundle{i,got}` `taken{who}` (then `lose`) `heirloom{id,level}`
`join{who,where}` `lose{who,how}` `die{who}` `carve{who,stat,n}` `max{who,n,hp,max}` `saw{who,head,from,hp,max}`
`skill{who,id,out?}` (out: what it forgot for it) `sharpen{who,id}` `keepsake{id}` `relic{id}` `head{id}` `buttons{n,total}` `knocks{n,total}` `puzzle{id,text}` `page{i,text}` `board{act}` `over{won,ending?}`.
Removed: `nailed`. Sanity never appears in events.

## The view
- `lines.js`: `skillLines(def) -> [{icon, text}]`, `attackLines`, `guardLines`, `restLine`, `partsOf(text)` (splits off the words in `WORDS`, which have a tip).
- `Keep.found(id, it)`: a relic is found (await it). `Keep.sync()`: the table shows what the run carries.
- `T.knockWindow(label, hold, teach)`; `T.clearFight()`: takes a fight off the table without going back to the board.
- `oldroom.js`: `fill(P, meta)` (the shelf), `show(P, at)` (the room as seen from the hall; returns its undo), `parlour(ctx)` (the room on foot).
- `loss.js`: `play(done)`. `blood.js`: `field` (a shape), `sheet` (blood in that shape), `pool`, `drop`, `release`.
- `W.ready(scene, camera)` makes shaders before they are seen, `W.readyLater(things, go)` does it a little in each frame. Shader errors are off (`checkShaderErrors` in `world.js`): switch them on when you write one.
- `W.roundShadow(light, n)` gives a point light its shadow (n pixels to a side). Never set `castShadow` on a point light by hand: three's own depth cube shows old blocks on some graphics cards.
- `W.rest(…, {key})` remembers how far something had to be moved until it touched.

## Other changes the view will meet
`run.brawls` counts the fights begun on this board (`layBoard` sets it to 0); from `D.BOARD.plenty` on, no event is a hidden fight. `D.BOARD.fights` and `D.BOARD.maxQuiet` hold one number per board.

`D.EVENTS` is new; `D.BLANK`, `D.TRAPS`, `D.HAND_TEXT`, `D.SHARES` are gone (`D.BOARD` instead). What was cut from you costs something by chance (`D.TOLL`):
`ringBell` may drop one order (voice), `run.roll.slip` is a die that slipped (finger). Keepsake `hinge`: a Held piece may still change row.
