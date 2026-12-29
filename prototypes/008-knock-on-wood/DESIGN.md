# Knock on Wood: Design Doc (v0.5)

> Four teenagers take a nailed-up board game home on the night of a storm. One of them rolls. When the lamp
> comes back on you are alone at the table, and there is one small figure with a lantern on the first square.

**All numbers and all text live in `src/data.js`.** This document explains the rules around them. If the two
disagree about a number or a sentence, `data.js` is right.

**Changed in v0.5:** every event is a set that stands on the table, and some change the room for the rest of the run; pieces
get orders and act only after the bell, each with its own throw; a knock works on the board's die only; no empty squares, half
of all squares are fights; new pieces almost only from bosses; permanent heirlooms next to a run's relics; new friends with
recorded motion; a die with real physics; rain with depth.

## Pillars

1. **A board game first.** One die, one trail, a carved board that could stand in a shop window. Then it is wrong.
2. **Nothing explains itself.** Squares, relics and pieces are learnt by landing on them, once. Fights are the
   exception: what a click does and what the enemy will do is always exact and visible.
3. **It is always your hand.** The game never takes a head, a piece or an eye. It asks politely.
4. **Never say it.** The pieces are roles: Guard, Wizard, Hunter. No text, name or ending says who they are.
   Descriptions get one step nearer each time the player earns it, and stop just short.
5. **Plain things, slightly off.** Most enemies are ordinary statues: a hare, an owl, a dog. The bad shapes are
   kept for elites and bosses.
6. **Nothing jumps.** The room changes only while the player isn't looking. Blood and death, no gore.

## What it takes from others

- **Slay the Spire.** Enemy plans are icons with exact numbers, so each turn is a small solvable problem.
  Randomness is on your side of the table (the die, the rewards), never in what was announced. Guard is gone next
  turn. An elite breaks one habit with one rule and pays with a relic. Pick 1 of 3 after a fight, or walk on.
- **Inscryption.** The rules stay, the surface changes by act. Few words, many symbols. Things done to pieces are
  physical and yours. Getting up from the table between acts. Losing is how the story goes on. An event is a place, not a
  text: the table is cleared, the light changes, and the figures themselves sit, lie or stand in it. Every warm-up at the fire
  is a bet on greed. Tools (a knife, pliers) come out where a menu would.
- **Jumanji.** A carved box-board with framed corners, a trail that forks, a short verse the first time.

## Shape

```
TITLE ─▶ slides ─▶ someone else's roll ─▶ dark house, the lantern ─▶ TABLE
RUN:  The Wood ─▶ Gamekeeper ─▶ house ─▶ The Parish ─▶ Saint ─▶ house ─▶ The Deep ─▶ Choir ─▶ house ─▶ The House ─▶ Carver ─▶ last choice
LOSE: ─▶ the front door, lantern in hand ─▶ marks on the doorframe ─▶ the table ─▶ new run
```

An act is about 19 landings: about 12 fights with its elites and boss, 4 or 5 sets on the table. The first run should end in act 1 or early act 2.

## The board

- `PATHS[act]` (made with the board art) holds the squares; three forks of six squares on acts 1 to 3.
- **One die.** Roll, move that many squares one hop at a time, land. At a fork the player picks a side when the move
  reaches it. **Knock** (K) right after a roll throws it again: `KNOCKS` free ones a board, then none.
  Never in a fight.
- **One statue**, a hooded figure with a small real light, stands for you. Nothing else of yours is on the path.
- **Everybody stops** on an elite, at the three gates of a board (a small copy of the thing stands on the square) and at the boss.
- From the last camp the die always lands exactly on the boss. Never shown, never explained, same after a knock.
- **Laying squares** (`rules.layBoard`): half of every board is fights (`BOARD`), and there is no empty square. The gates and the last
  camp are fixed, forks have a *hard* side (an elite, more fights) and a *kind* side (events, a pedlar).
- Squares show a carved, inlaid picture and never their name. A kind that has never been landed on shows nothing
  on hover; after that, its one-word name. The first landing on a kind ever shows its `VERSES` line.

| Kind | What happens |
|---|---|
| `fight`, `elite`, `boss` | A fight |
| `event` | One of the seven sets below; they can come back, never the same one twice running |
| `camp` | Rest, sharpen, or warm a piece. Swapping board and shelf is free there |
| `saw` | The blade: a new head for a piece |
| `mouth` | Give a piece or a head |
| `pedlar` | 3 skills, 2 relics, a head, oil, a knock; sell a piece |
| `chair` | Dice with whoever sits at the far end, three stakes. Its die is fair |

## Sets

The lamp stutters and goes down, the board is taken away in the dark, and when the light is back something else stands on the
table. Your pieces stand along the near edge. You take hold of things, not of a list; the words are a label on the thing. What
happens is played out by the figures (`stage.js`, `sets.js`, `sets2.js`). One line of text at most.

| Set | What stands there | What it asks | What stays in the room |
|---|---|---|---|
| Camp | A fire with old statues round it | Rest, sharpen, or warm one: stronger each time, and each time more likely that they keep it | |
| Blade | A guillotine, a basket, loose heads | Lay one down, choose a head, let the blade fall | Blood on the cloth |
| Mouth | Lips and teeth in the wood of the table | Hold to push a piece or a head in | Blood |
| Circle | Chalk, five candles, a goat's skull | Give one piece to another (it takes its skill and part of its strength), or its blood | The window turns red |
| Tray | A doctor, a white cloth, instruments | A part of you for a relic, or cut one of them | Blood; your view, your hand, your voice |
| Grave | A mound and a spade between small stones | Dig deeper for more, until something takes the spade; or bury one and wait | Bare prints across the table |
| Tree | A dead tree, three wrapped bundles on red thread | Cut one down. The shape is the only clue. After the first, each cut hurts | |
| Dinner | Dolls at a laid table, one empty place | Seat one, let everybody eat, or lift the lid | A doll in the tall chair |
| Scales | Brass scales, one pan already low | Weigh a piece, a head or Buttons | |
| Television | This room, filmed from behind your chair. Somebody is in it | Keep watching: more each time, and nearer | It stays on |
| Chair | Somebody leaning over the far edge of the table | Dice for Buttons, blood or one of them | |

After a set that changed the room, your head turns to what is different. Nothing is said about it. Blood on the table counts up
over a whole run (`omens`), drips, and makes the lamp waver.

## Pieces

- A run starts with the Guard, the Wizard and the Hunter. **Three on the board, up to three on the shelf.** The shelf
  stands beside the board. A shelf piece can be swapped in at a camp, the pedlar, and after an act; it can be fed, sold or give its
  head. It doesn't fight and doesn't count.
- **The run is lost when every piece on the board has fallen in a fight,** whatever stands on the shelf. After a won
  fight, empty places are filled from the shelf at once. Fallen pieces are gone for the run.
- New pieces: after bosses 1 to 3 (1 of 2). Otherwise only very rarely, wrapped up in the tree. With a full shelf one has to be left.
- A piece holds its head's own skill and up to two learnt ones. Learning a fourth means forgetting one (never its own).
- Descriptions: `about[stage]`, kept in `meta`: stage 1 after a run together, stage 2 after it was fed, sold or cut,
  or after five runs. In the run after something was done to it, `MARKED[…]` is shown instead.

**Heads.** The head decides the attack number, its reach and the own skill. The body keeps HP, guard number, learnt skills
and what was carved into it. At the saw: choose a piece, then what goes on: a loose head from the case, the
head of another piece (that piece becomes `BARE`: no attack bonus, close, no own skill), or its own head back if it is still there. Costs
`SAW_HP` max HP. Loose heads come from bosses 1 to 3 (`head`), some events and the pedlar. Name: "The Guard", under
it the head's name.

## Fights

The arena is a second carved board: their half dark, yours pale, **two rows each**, up to three to a row. No columns.

**A turn.**
1. Every enemy shows its next move over its head: icon and exact number, already changed by Sharp and Dull. Never whom.
2. Each of your pieces may be **moved between your two rows freely until the bell**, and is given **one order**:
   - **Attack**: die + attack number to one enemy.
   - **Guard**: die + guard number of Guard, until your next turn.
   - **A skill**, if ready. After use it needs `cd` turns: used on turn 1 with cd 3 it is ready on turn 4.
   Attack and Guard never need a rest. There is no other cost. The value range is shown before choosing (min–max).
   A number on each piece shows its place in the order, a red string what it goes for. Orders can be changed or taken back.
3. The bell. **Your pieces act in the order you chose; each one's die is thrown into the middle of the arena when its turn comes.**
   A target that has fallen is replaced by the next. Then enemies act front row first, left to right. Then statuses tick, cooldowns go down by one, Guard goes.

**Rows.** An enemy or piece in the back row is *covered* while someone stands in the front row of its side.
- Your *close* attacks and skills can't target a covered enemy. *Far* ones can, for full damage. (`ROLES.far` for Attack
  and any skill without `close`; `close: true` skills are always close.)
- Any enemy move can reach your back row, but hits on a covered piece are halved (`COVER`, rounded up). `row` moves hit
  the named row in full and say which. `all` counts cover.
- Targets: random among your living pieces, front twice as likely as back.
- If the front row is empty, the back row isn't covered.

**Order of a hit:** roll + base + bonuses, + Sharp, × Dull, × Cracked, × cover, round up, − flat reductions (min 1), − Guard, HP.
Thorns answer once per hit. Rot ignores Guard. Multi-hit moves pick a target per hit.

**Statuses** (`STATUS`). Rot ticks at the end of its owner's turn. Cracked and Dull count down at the end of the owner's side's
turn. Sharp lasts the fight. Thorns, hidden and taunt last until your next turn (enemies: until theirs).
Held: an enemy loses its next move and shows it at once (a boss's hits are halved instead); a piece can't act or change row this turn.

### Traits

One line of behaviour, never written out in words in the game, but always visible as an icon or a movement when it happens.

| Trait | Rule (numbers in `TRAITS`) |
|---|---|
| `bolts` | Changes row after being hit, if there is room |
| `furious` | Below half HP: Sharp once |
| `mourned` | When it falls, every other enemy gets Sharp |
| `pack` | Hits +2 for each other enemy with the same trait |
| `shy` | The first hit each turn is halved |
| `stone` | Its Guard doesn't go away |
| `alone` | Sharp when any other enemy falls |
| `weakest` | Always goes for the piece with the least HP |
| `spills` | When it falls, Rot to all your pieces |
| `hatesTricks` | The Hound: Sharp each time you use a skill |
| `asleep` | The Sleeper: does nothing behind Guard for three turns, or until it loses HP. Waking costs it its move |
| `again` | The Bearer: strikes one more time each turn (×1, ×2, ×3 …) |
| `seesBack` | Our Lady: hits your back row first and in full |
| `webs` | The Weaver: at the start of every second turn one of your pieces is Held |
| `counts` | The Ferryman: puts a count of 3 on a piece; at 0 it dies. `doomBreak` damage since then takes it off; he counts again two turns later |
| `gamekeeper` | At half HP calls a hare and a boar |
| `halo` | The Saint: every other turn has Thorns, shown; at half HP the halo stays and she gets Sharp 4 |
| `swallows` | The Choir: *swallow* takes a piece off the board. It loses HP each turn until `swallowBreak` damage was dealt. If it is the last piece it isn't taken: 20 damage instead |
| `carver` | *set*: puts up to one of your fallen, fed or sold pieces of this run on his side, half its HP and its own attack (else an urchin); *turn*: your rows change places; *whittle*: −max HP for the piece hit. At half HP he gets Sharp 5 and cracks everyone |

Enemies on a side: at most five (three front, three back). `ai: cycle` starts at a random step for plain enemies and at the first for elites and bosses.

**After a fight:** Buttons, then 1 of 3: skills not yet known (`rare` by `REWARD.rare`) and one carving (attack, guard or HP for one piece); choose the piece. Rarely a keepsake in a slot. Or walk on for a few Buttons.
Elite: also 1 of 3 keepsakes. Boss: its head, a piece (1 of 2), all heal `ACT_HEAL`, then the house.
**Sharpen** applies a skill's `up` once: base + n, or cd − 1, or the new ops and text.

## Relics and heirlooms

**Relics** belong to a run: small ones (`KEEPSAKES`) from elites and sets, and the ones given for a piece or a part of you (`RELICS`).

**Heirlooms** (`HEIRLOOMS`) are kept for good. They can't be bought: each is earned by something done over many runs (`MILESTONES`: elites beaten,
runs finished, bosses beaten, a win). The Milk Tooth throws a second die, a d4 and later a d6, with every attack; the Knucklebone does the same for
guard. The extra die is a real one on the table. The balance counts on them: without heirlooms the bot almost never wins.

## Giving things up

**The Mouth.** A piece goes in (hold to push): its own relic, and the others heal `MOUTH_HEAL`. A head goes in: the others get +2 on all
rolls, that piece is bare. **Yourself:** the tray offers a part of you for a relic.

| Relic | How it is felt |
|---|---|
| Your Left Eye | Half the enemy plans, chosen each turn, show only an empty socket icon. The left edge of the view is dark and wet red |
| Little Finger | A small red print where you last clicked the table |
| Voice | Nobody plays dice with you |
| Name | The last scene |
| Shadow | The lamp throws no shadow on your side; the pedlar is closed |
| The Day You Met | A random starter; the ending where everyone leaves is closed. Its label loses its name |

## Sanity

A hidden number that changes nothing in play and is never mentioned. Candle wax on the table edge is a little lower. Below
`SANITY.lowEnding` at the last square, or with the Name given away and below 55, ending D is the only one.

## Losing, and what is kept

The last piece falls: the view sinks to the table edge, the lamp goes out, a door closes. You stand at the front door, lantern in
hand. One line from `DEATHS`. The **doorframe** holds the marks earned (`MARKS`) and sells `UPGRADES`; then the table.
Kept: marks, upgrades, description stages, square kinds and verses seen, solved puzzles, hints shown, endings. Saved after every stable step.

## The house

Between acts, on foot: `VISITS[n]` finds, the lamp lasts for `LAMP_USES`. A find runs its `fx`. One puzzle per visit (clock 4:10, telephone 2-4-1,
mirror), each with a page and a small permanent reward the first time.

## Opening

1. Slides, in the rain. 2. The table, lit by a warm lamp: Ines, Wren and Tobias sit round it, talking with their hands, breathing, looking at whoever speaks. `PROLOGUE`. Ines leaves; the handle rattles; Tobias's hand throws the die; the lamp sinks while it is still turning; Ines is cut off mid-word.
3. Black. Something is pulled along the hall floor, slowly, towards you. Then nothing. `AFTER`. 4. On foot in the dark: "Find the lantern." once. The lantern
ticks and glows on the hall chest. Everyone is gone; from the front door four lines run back over the floorboards. 5. Back at the table: the hooded figure
is on the first square and three pieces stand on the edge of the board.

**Hints:** `HINTS`, each once ever, small, at the bottom, gone in five seconds. No markers, arrows, objective line or glow. If nothing has been
picked up after 90 seconds in the dark, the lantern ticks louder.

## Endings

| Ending | When |
|---|---|
| A. Buried | The Guard, the Wizard and the Hunter are all still with you (board or shelf), the Day not given away: *Take them with you* |
| B. Only You | *Go* |
| C. Nothing Happened | *Leave them where they are*, when any of the three is left |
| D. Missing | Hidden sanity too low |

## Look

- Full resolution, light grain and vignette. One warm lamp with real shadows, cool rim, fog to black.
- **Boards:** four carved boards and four arenas (`assets/boards`: colour, normal, and AO/roughness/metal maps), raised frames, friezes and corner
  reliefs, a rope-edged trail with inlaid square tiles; small statues and trees standing on the empty places, more towards the end; the boss stands at the
  end from the first turn. The next act's board is turned over by hand.
- **Figures:** `assets/minis`, one GLB each, 1 high, feet at 0, painted per vertex (`_paint`: colour in rgb, crevice shade in a). Yours are all wood on a
  round turned base; enemies stone, clay, wood or paint on no base, elites and bosses on a dark disc. Role pieces have two nodes, `body` (extras: neck, r, h) and `head` (origin at the
  neck). Beheaded: dark red end grain at the cut. A fallen piece splits in two.
- **UI:** icons first, IM Fell type, ink on paper tags. Plans float over the enemies, HP is a thin bar with a number, Guard a shield on the bar, statuses small icons with a number.

## Controls

| Where | Input |
|---|---|
| Board | Click the die or Space: roll · K: knock · B, Tab or the case: pieces and what you carry · wheel: lean in and out |
| Fight | Drag a piece to a row, or click it (it lifts) and click a row · click it for its actions · click a target · 1–5 actions · Esc puts it down · X takes its order back · Space or the bell: they act · hover anything in the fight for what it does |
| On foot | WASD, mouse, E or click, Esc: free the mouse, then settings |
| Everywhere | Settings has full screen and the way back to the lab; there is no bar over the game |

## Code

| File | Job |
|---|---|
| `src/data.js`, `paths.js` | Numbers and text; the squares |
| `src/core.js` | Pure. Dice, seeded random numbers |
| `src/fight.js` | Pure. Fights |
| `src/rules.js` | Pure. Run, board, squares, fx, economy |
| `src/meta.js` | Pure. What is kept between runs |
| `src/bot.js`, `dev/sim.mjs`, `dev/check.mjs` | Bot, balance, random play and save checks |
| `src/state.js` | Saving, key `save-v4` |
| `src/world.js`, `minis.js`, `icons.js` | Renderer, rooms, lights; figures and boards; icons |
| `src/table.js`, `dice.js`, `field.js` | Path board; the die's physics; fight |
| `src/stage.js`, `sets.js`, `sets2.js`, `choices.js` | Sets on the table: light, blood, pieces, things to click; the sets; what each asks |
| `src/people.js`, `rain.js` | The friends: recorded motion plus looking, reaching, breathing; rain outside and on the glass |
| `src/house.js`, `story.js`, `unease.js`, `audio.js`, `ui.js`, `main.js` | On foot; slides and endings; director; sound; interface; flow |

## Balance targets

A careful bot (no feeding or selling, saw rarely), campaigns with marks spent:

| Measure | Target |
|---|---|
| Boss 1 beaten on run 1 | 25–40% |
| Won on run 1 | under 2% |
| Median run of the first win | 6–9 |
| Won with everything bought | 45–65% |
| Same with a bot that feeds and takes from itself | first win 1–3 runs sooner |
| Bot that never uses skills | clearly worse |
| HP lost in a plain fight, of the whole party's | 10–18% on average |
