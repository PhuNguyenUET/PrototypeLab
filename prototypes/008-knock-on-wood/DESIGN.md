# Knock on Wood: Design Doc (v0.6)

> Four teenagers take a nailed-up board game home on the night of a storm. One of them rolls. When the lamp
> comes back on you are alone at the table, and there is one small figure with a lantern on the first square.

**All numbers and all text live in `src/data.js`.** This document explains the rules around them. If the two
disagree about a number or a sentence, `data.js` is right.

**Changed in v0.6,** after the first playtest: boards a third as long; every fight is a written encounter with a rule of its own, and
twelve new enemies; one die for the whole side, thrown before the orders; plain fights no longer make you stronger; no skill can be
used every turn; a filmed opening instead of slides; enemies fall to dust and only yours split and bleed; lifelike relics and blood;
buttons of burnt wood; a scene for losing.

## Pillars

1. **A board game first.** One die, one trail, a carved board that could stand in a shop window. Then it is wrong.
2. **Nothing explains itself.** Squares, relics and pieces are learnt by landing on them, once. Fights are the
   exception: what a click does and what the enemy will do is always exact and visible.
3. **It is always your hand.** The game never takes a head, a piece or an eye. It asks politely.
4. **Never say it.** The pieces are roles: Guard, Wizard, Hunter. No text, name or ending says who they are.
   Descriptions get one step nearer each time the player earns it, and stop just short.
5. **Plain things, slightly off.** Most enemies are ordinary statues: a hare, an owl, a dog. The bad shapes are
   kept for elites and bosses.
6. **Nothing jumps.** The room changes only while the player isn't looking. Blood and body parts look real, but a cut is never
   shown: the view goes black, or looks elsewhere, and comes back to what it left.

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
TITLE ─▶ a filmed opening ─▶ someone else's roll ─▶ dark house, the lantern ─▶ TABLE
RUN:  The Wood ─▶ Gamekeeper ─▶ house ─▶ The Parish ─▶ Saint ─▶ house ─▶ The Deep ─▶ Choir ─▶ house ─▶ The House ─▶ Carver ─▶ last choice
LOSE: ─▶ you are carved ─▶ the front door, lantern in hand ─▶ marks on the doorframe ─▶ the table ─▶ new run
```

An act is about 9 or 10 landings: 5 or 6 fights with its elite and boss, 3 or 4 other rooms. Act 4 is about 5 landings. The first run should end in
act 1 or early act 2.

## The board

- `PATHS[act]` (made with the board art) holds the carved trail. **Only about every third point of it is a square** (`BOARD.step`): about 20 from
  start to boss, two on each side of a fork, about 9 on the last board. Tiles are larger (r about 0.031) with bare trail between them.
  The points in between stay as `via` on each edge, so that the statue walks along the carving and never across it.
- **One die.** Roll, move that many squares one hop at a time, land. At a fork the player picks a side when the move
  reaches it. **Knock** (K) right after a roll throws it again: `KNOCKS` free ones a board, then none.
  Never in a fight.
- **One statue**, a hooded figure with a small real light, stands for you. Nothing else of yours is on the path.
- **Everybody stops** on an elite, at the three gates of a board (a small copy of the thing stands on the square) and at the boss.
- From the last camp the die always lands exactly on the boss. Never shown, never explained, same after a knock.
- **Laying squares** (`rules.layBoard`): no empty square, never more than two fights or two quiet rooms in a row. Two gates (a fight early, a fight in the
  middle) and the last camp are fixed. Forks have a *hard* side (an elite) and a *kind* side (events, a pedlar, a book). Every route
  passes at least one `book`.
- Squares show a carved, inlaid picture and never their name. A kind that has never been landed on shows nothing
  on hover; after that, its one-word name. The first landing on a kind ever shows its `VERSES` line.

| Kind | What happens |
|---|---|
| `fight`, `elite`, `boss` | A fight |
| `event` | One of the seven sets below; they can come back, never the same one twice running |
| `camp` | Rest, sharpen, or warm a piece. Swapping board and shelf is free there |
| `saw` | The blade: a new head for a piece |
| `mouth` | Give a piece or a head |
| `book` | **The Lectern**, the room where skills are learnt: a book on a stand, open. 1 of 3 skills, or tear the page out for Buttons |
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

### One die a turn

In v0.5 every order had its own throw: three throws a turn, and a 3 on the die that somehow became a 9. Now:

- **The turn's die** is thrown by itself, once, as the turn begins, while the enemies' plans come up. It lies beside the bell until the
  bell is rung. Its number counts for **every** order of your side this turn. Nothing is clicked and nothing waits for it.
- It is known **before** the orders. A 6 is a turn to strike, a 1 a turn to guard, curse or move: the throw is a question, not a chore.
- The sum is always shown the same way: **base + die**. Under each piece stand its two base numbers (sword 5, shield 2). Beside the die:
  `+3`. On an order: a large **8** and under it `5 + 3`. When the blow lands the floater reads `5 + 3`, then `−8`; a multiplier that applies is
  added as its icon (`×1.5` with Cracked). There are no ranges in a fight, and no number the player can't add up.
  The base number holds everything that is not the die (head, carvings, relics); hovering over it lists the parts.
- Heirloom dice are thrown along with it and lie next to it. The Milk Tooth's counts for attacks only, the Knucklebone's for guards only.
- Outside fights, pieces show their base numbers alone.

**The throw itself** is quieter everywhere: no shaking in the air, a low, short toss (board about 1.0 s, fight about 0.6 s, played while plans appear),
two or three soft knocks, no dust rings, no zoom, the eyes hardly follow. Physics and the settling on a face stay: that is the good part.

### A turn

1. The die is thrown. Every enemy shows its next move over its head: icon and exact number, already changed by Sharp and Dull. Never whom,
   unless its trait says so.
2. Each of your pieces may be **moved between your two rows freely until the bell**, and is given **one order**: Attack, Guard, or a
   skill that is ready. A number on each piece shows its place in the order, a red string what it goes for. Orders can be changed or taken back.
3. The bell. **Your pieces act in the order you chose,** without a pause for dice. A target that has fallen is replaced by the next.
   Then enemies act front row first, left to right. Then statuses tick, cooldowns go down by one, Guard goes.

**Cooldowns.** Used on turn 1 with cd 3, a skill is ready on turn 4. **No skill is ever ready on the very next turn:** `MIN_CD` is 2, whatever sharpening,
relics and heirlooms say. Nothing sets a cooldown to 0.
**Healing in a fight is limited.** Any skill that heals (Bless, Bandage, Drink Deep, Under the Bed) can be used `HEAL_USES` (2) times a fight, shown as drops on its order,
has cd 4 or more, and is never made ready early. The Wet Trainer works on the first three turns.
**The lamp burns down.** From turn `LATE` (9) on every enemy gets Sharp 2 each turn, and the lamp sinks a little, so that nobody can hide
behind Guard for ever.

**Rows.** An enemy or piece in the back row is *covered* while someone stands in the front row of its side.
- Your *close* attacks and skills can't target a covered enemy. *Far* ones can, for full damage. (`ROLES.far` for Attack
  and any skill without `close`; `close: true` skills are always close.)
- Any enemy move can reach your back row, but hits on a covered piece are halved (`COVER`, rounded up). `row` moves hit
  the named row in full and say which. `all` counts cover.
- Targets: random among your living pieces, front twice as likely as back.
- If the front row is empty, the back row isn't covered.

**Order of a hit:** base + die + bonuses, + Sharp, × Dull, × Cracked, × cover, round up, − flat reductions (min 1), − Guard, HP.
Thorns answer once per hit. Rot ignores Guard. Multi-hit moves pick a target per hit.

**Statuses** (`STATUS`). Rot ticks at the end of its owner's turn. Cracked and Dull count down at the end of the owner's side's
turn. Sharp lasts the fight. Thorns, hidden and taunt last until your next turn (enemies: until theirs).
Held: an enemy loses its next move and shows it at once (a boss's hits are halved instead); a piece can't act or change row this turn.

### Encounters

A plain fight is one entry of `ACTS[i].fights`: `{ foes, rung, tag, rule?, title }`.

- **rung** 1 opens a board and shows one idea; 2 turns it round or joins two; 3 is a set piece. The n-th plain fight on a board is drawn from
  rung min(n, 3).
- **Never the same encounter twice in a run, never the same tag twice running.** Tags say what kind of problem it is: `brute`, `swarm`, `race`, `hold`,
  `support`, `trick`, `place`.
- The `title` is shown for a moment as the pieces are set down (one line, italic). A `rule` has an icon with a number in the top middle; hovering says
  it in one exact sentence.

| `rule` | What it does | What is seen |
|---|---|---|
| `waves` | When the last of a group falls the next one comes in, at once, with plans shown from the next turn | The next ones wait at the edge of the table, in the dark |
| `hold` | Still be standing at the end of turn n. Another comes every turn there is room | A candle that burns down, n marks on it |
| `twins` | Two foes on one string. If one falls the other raises it at 40% HP at the end of the next enemy turn, unless both are down | A red string between them |
| `captive` | One of yours starts on their side and can do nothing until its keeper has lost a third of its HP | It stands there, turned away, tied |
| `dark` | No plans are shown, except those of foes you hit last turn | The lamp is almost out |

**New enemies** (figures already in `assets/minis`; `model` names the file). Traits are explained by the icon over the head, as before.

| Act | Enemy (`model`) | Trait | Why it plays differently |
|---|---|---|---|
| 1 | Stump (`stump`) | `nest` | Never strikes. Calls a hare every second turn until it is broken |
| 1 | Fairy Ring (`mushroom`) | `splits` | Falls into two small ones: finish it with something that hits a row |
| 1 | Dead Tree (`deadtree`) | `fuse` 4 | Does nothing for three turns, a number over it. On the fourth it comes down on everybody for a great deal, and breaks |
| 1 | Somebody's Hand (`hand`) | `thief` | Takes Buttons with every hit and is gone after turn 3. Break it and get them back twice over |
| 2 | Angel (`angel`) | `watched` | Moves only if nobody aimed at it this turn. Then it strikes very hard |
| 2 | Coffin (`coffin`) | `bulwark` | Nobody behind it can be hit at all, not even from afar, while it stands. It never strikes |
| 2 | Neighbour (`neighbour`) | `mirror` | Does what your last order does: attack and it strikes, guard and it guards, a skill and it curses. Its plan changes while you give orders |
| 2 | Old Doll (`olddoll`) | `names` | Shows whom it will hit, with a string, and hits hard. Move, guard or hide that one |
| 2 | Candles (`candles`) | `tends` | Heals and sharpens the others each turn. Very little HP, always in the back |
| 3 | Drowned (`drowned`) | `drags` | Its hit pulls a back piece to the front. Comes in numbers |
| 3 | Well (`well`) | `nest` | Calls the Drowned |
| 3 | Lighthouse (`lighthouse`) | `beam` | Lights one of your rows; at the end of the turn that row is hit in full, very hard. The rows take turns. Get out of it |

New move for old and new enemies: `crowd` (n for each piece in the fuller of your rows, on all of them): do not bunch up.

**The boards.** Starting points; `dev/sim.mjs` decides the numbers.

| Rung | The Wood | The Parish | The Deep |
|---|---|---|---|
| 1 | *It has only just seen you.* hare, owl · `trick`<br>*Something heavy.* boar · `brute`<br>*Two good dogs.* wolf, wolf · `swarm` | *Don't look away.* angel, cat · `trick`<br>*It isn't nuts in there.* nutcracker, candles · `race`<br>*Next door.* neighbour · `trick` | *The light comes round.* lighthouse, tang · `place`<br>*They came up with the net.* drowned ×3 · `swarm`<br>*Dug up twice.* clayhorse, owlpot · `brute` |
| 2 | *It won't stand much longer.* deadtree, boar · `race`<br>*It keeps finding hares.* stump, hare · `support`<br>*It only wants to hold yours.* hand, owl · `trick`<br>*None of the others will tell it.* sheep, wolf, effigy · `support` | *Nobody is in it.* coffin, doll, cat · `support`<br>*She has picked.* olddoll, jackal · `place`<br>*They were made as a pair.* gargoyle, gargoyle, `twins` · `trick`<br>*Whose dogs are these?* pugs ×2, then pugs, jackal, `waves` · `swarm` | *It is not empty.* well, drowned · `support`<br>*They were on the same boat.* highlander, eagle, `twins` · `trick`<br>*The tide is coming in.* drowned ×2, then drowned ×2, tiki, `waves` · `swarm`<br>*She was thirsty once.* lioness, lioness · `brute` |
| 3 | *Until the candle is out.* wolves and hares, `hold` 5 · `hold`<br>*Round and round.* mushroom ×2, deer · `swarm`<br>*They hunt in shifts.* wolf ×2, then wolf ×2, boar, `waves` · `swarm`<br>*Who put the lamp out?* owl, deer, effigy, `dark` · `trick` | *It has one of yours.* carving (keeper), pugs ×2, `captive` · `trick`<br>*Evensong.* angel ×2, candles · `trick`<br>*Keep the door shut.* `hold` 5 with nutcrackers and pugs · `hold`<br>*It wasn't her fault.* daughter, coffin, nutcracker · `race` | *It has one of yours, too.* horned (keeper), eagle, `captive` · `trick`<br>*Somebody has let the lamp go out.* howl, lighthouse, drowned, `dark` · `place`<br>*Until the tide turns.* `hold` 6 with drowned and eagles · `hold`<br>*A family portrait.* howl, tang, clayhorse · `support` |

The House has four, any order, each a mix of what came before: *Everybody is home* (lioness, lighthouse, candles) · *You left the door open* (`hold` 5, everything
small) · *They have met* (angel, neighbour, olddoll) · *Somebody has kept your place* (tiki, `captive`, howl).

`hold`: enemies that are still there at the end step back into the dark; it counts as won.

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

### What a fight gives

Every fight used to add a skill or a number to a piece, twelve times a board. Now growing is what **rooms** are for.

| Won | Given |
|---|---|
| Plain fight | Buttons. Nothing else, and no screen: they roll across the table to you |
| Elite | 1 of 3 relics |
| Boss | Its head, a piece (1 of 2), all heal `ACT_HEAL`, then the house |

Skills come from the lectern, the pedlar and the sets that name one. Carvings come from sets, finds and dice, never from fights. A run learns about 4 to 6 skills
in all. Enemies are weaker than in v0.5 to match, not the player stronger.
**Sharpen** applies a skill's `up` once: base + n, or cd − 1 (never under `MIN_CD`), or the new ops and text.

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

### How they look

What was taken from you must look taken from somebody. `src/relics.js` builds the eye, the finger, the teeth (yours, the Milk Tooth), the Knucklebone and the voice as real
shapes, and photographs them for every card, tag and list where a flat icon stood before.
- **Eye:** wet, slightly out of round; a separate clear cornea that bulges and catches the lamp; an iris of drawn fibres with a dark rim; veins that thicken
  towards the back; a short nerve with some red tissue.
- **Finger:** bent at two joints, creases at the knuckles, a nail with a pale half-moon and a dirty edge, bluish at the tip; the end is
  dark flesh round a small ring of bone.
- **Tooth:** a molar with four cusps and a groove, cream to yellow-brown at the neck, two roots that curve, dried blood between them. The Milk Tooth is small, with
  hollow roots.
- **Voice:** something small, pink and folded in cloudy liquid in the jar, and it moves when nobody clicks.

**Blood** (`src/blood.js`): one liquid for the whole game. A height field, not a flat stain: a raised rounded edge, nearly black where it is deep, red and see-through where it is
thin, a sharp wet highlight that dulls as it dries. Small drops lie apart from the pool and point away from the blow. It spreads slowly, finds the carved
grooves of a board and runs over the table's edge.

## Losing, and what is kept

**The loss scene** (`src/loss.js`). In Inscryption the one across the table takes you away and makes a card of you. Here somebody makes a piece of you. About 25 seconds, no loud
noise, nothing jumps; every step can be seen coming, and that is the point.

| Shot | Seen | Heard |
|---|---|---|
| 1. The last one | The last piece lies in two halves. The camera goes down to it, slowly. Its blood finds the groove of the board and comes along it towards you | Everything stops at once: rain, clock, drone. Then dripping |
| 2. The chair | The lamp sinks to an ember and comes up again, lower. The tall chair at the far end, empty until now, is not. A shape, taller than the chair, its face above the light | The chair takes a weight |
| 3. The wood | Its hands come into the light and put down a pale block. A knife. It looks at you for a while, as one looks at something to be measured | Breathing. Yours |
| 4. The cuts | Four cuts. With each one a shaving falls, the block is a little more a figure, and **the edges of your view turn to wood**: grain creeps in, the picture gets stiffer, the sway of your breathing gets smaller | The knife. With each cut one more of your sounds is gone: the breath, then the heart |
| 5. The likeness | It turns the figure round to show you. A coat, a lantern. It is the figure you have been moving along the board all night. It blows the dust off | Nothing, then one breath |
| 6. From below | Cut: you stand on the first square, a hand high. The board is a field, the halves of your pieces lie on it like felled trees. The mouse still moves your head, a few degrees, creaking. The face comes down over the lamp and looks | Wood creaking |
| 7. The lid | The lid slides over. The light is a strip, a line, gone | Three nails, unhurried |

Then black, one line from `DEATHS`, and the front door. From the third loss on, or with a click after the first time, it is cut down to shots 1, 4 (two cuts), 6 and 7 (about 9 seconds).
Reduced flicker and reduced view effects are respected; a run lost to a stall or with `?capture` skips it.

You stand at the front door, lantern in
hand. One line from `DEATHS`. The **doorframe** holds the marks earned (`MARKS`) and sells `UPGRADES`; then the table.
Kept: marks, upgrades, description stages, square kinds and verses seen, solved puzzles, hints shown, endings. Saved after every stable step.

## The house

Between acts, on foot: `VISITS[n]` finds, the lamp lasts for `LAMP_USES`. A find runs its `fx`. One puzzle per visit (clock 4:10, telephone 2-4-1,
mirror), each with a page and a small permanent reward the first time.

## Opening

What was wrong: text on a dark picture with a button under it six times, then one camera swinging from speaker to speaker like a head on a stick, and three
people who gesture without a pause, get up and walk round the table in full view. Recorded motion can't carry that. **A film can:** it shows an
object, a hand or a face at a time, and cuts while something moves.

**Rules for every scene with people** (`src/film.js`: `shot({ pos, look, fov, to?, dur, focus })`, `cut()`, `caption()`):
1. **Cut, don't swing.** Between two views there is a cut. Inside a shot the camera is still or drifts very slowly one way (2 to 6 cm over the shot, eased at both ends),
   with a trace of slow handheld noise.
2. **Cut on movement.** She starts to rise in one shot; the next begins with her already up. A cut in the first third of a movement hides what the figure can't do.
3. **Never show a whole walk.** Leaving is a chair pushed back, a shape crossing in front of the lamp, a silhouette in a lit doorway, footsteps over the
   face of somebody listening.
4. **One thing moves at a time.** Who isn't speaking is nearly still. Listeners react 0.3 to 0.7 s late, eyes and head first, the shoulders after. Between gestures: rest.
5. **Hands and objects in close-up** for everything that has to be exact: the die, the nails, the handle.
6. **Light says where to look.** One warm light, faces half in the dark, lightning for the silhouettes.
7. Stay on one side of the table, so that left and right never change places.
8. Black bars, captions under the picture, **no buttons**. It runs by itself; click or Space goes to the next shot, holding Esc (a small ring fills) skips it all.
   On fast skipping nothing may be left half done.

| # | Shot | Line |
|---|---|---|
| 1 | Black, rain. A match; the lantern's wick takes. Close, the glass is wet on one side | We were sixteen, and there was nothing to do. |
| 2 | From inside, rain running down the window, the street lamp behind it. Slow drift. Lightning: the bare tree | There's a house at the end of Alder Lane that nobody has ever bought. |
| 3 | The box on the bare table, low and close along the lid. Dust. Nail heads all the way round | They'd only left one thing. The lid was nailed down. |
| 4 | Very close: a claw takes a nail; it comes out slowly, bent. Cut. Another. The fourth falls and rolls | |
| 5 | The lid is lifted away from the camera. Inside of it: names, scratched, sixty of them, in many hands. The camera goes along them | INES (heard) There are names inside the lid. |
| 6 | The last lines are empty. A hand's shadow falls on them | TOBIAS (heard) So we add ours. |
| 7 | First time wide: the table from your chair, the three of them, the board being laid down. Held still | |
| 8 | Ines, close, three quarters, her eyes on the board | People don't nail a thing shut for nothing. |
| 9 | Tobias, over Ines's shoulder. He doesn't look up | It's a board game. |
| 10 | Wren, close, looking from one to the other. Says nothing. Thunder | |
| 11 | Insert: chair legs scrape back. Cut on it: Ines's shape crosses the lamp and the room goes dark for a moment | INES I'm going home. |
| 12 | The hall from the table: the doorway, her silhouette in lightning, once. Next flash: nobody | |
| 13 | Wren, listening. Steps, a stop. The handle, tried, tried harder | INES (far) Who locked the door? |
| 14 | Insert, the hall: the door handle going up and down by itself in the dark | |
| 15 | Tobias's hand closes over the die. Only the hand | TOBIAS One go. Then we'll see her home. |
| 16 | Wren's face; behind her, out of focus, the tall chair | INES (far) Don't. Tobias, don't— |
| 17 | Level with the board, close: the die lands, comes towards us, turns. The lamp sinks while it is still turning. It never shows its number | |
| 18 | Black. Something is pulled along the hall floor, slowly, towards you. Nothing. | `AFTER` |

About 100 seconds. Then on foot in the dark, as before: "Find the lantern." once. The lantern ticks and glows on the hall chest. Everyone is gone; from the front door four
lines run back over the floorboards. Back at the table: the hooded figure is on the first square and three pieces stand on the edge of the board.

The same film rules hold for ending A and for the loss scene.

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
  neck). Beheaded: dark red end grain at the cut.
- **Falling.** Only yours split, and bleed: wet red inside, a pool that spreads under the halves. **Enemies go to dust:** cracks run up from the base, the figure loses its
  colour, then it comes apart from the top down into grains that fall and drift towards the dark side; a small heap is left, and is gone by the next turn.
  Wood and paint leave ash with a last glow in it, stone leaves sand. Elites and bosses take longer: first the arms or the crown, a pause, then all of it. No red anywhere.
- **UI:** icons first, IM Fell type. Plans float over the enemies, HP is a thin bar with a number, Guard a shield on the bar, statuses small icons with a number.
- **Buttons are pieces of the box.** *Buttons* (`.tagbtn`): a splintered strip of charred wood, torn at both ends, real grain, a bent nail at one side; the words cut into it and rubbed with bone.
  Pointed at: the cut glows like an ember from below, and one thin run of blood starts from the nail. Pressed: it gives, and knocks. Off: ash grey, split. The one that
  matters most on a screen is larger, with two nails. The title's are planks nailed over an opening, light behind the gaps.
  *Orders* (`.orb`): dark turned discs with an iron rim, the picture inlaid in bone, the number under it; chosen: red wax pressed into it; resting: sealed with a nail for each turn left.
  *Corner buttons:* the same discs, small. *Cards:* old stained vellum with burnt edges, darker than before, so that text stays above 4.5 : 1.
  Drawn once in code (canvas or SVG filters), stretched as border images; no two next to each other alike. The settings window and the doorframe belong to the same family.
  Focus stays clearly visible, and hover effects stop with reduced motion.

## Controls

| Where | Input |
|---|---|
| Board | Click the die or Space: roll · K: knock · B, Tab or the case: pieces and what you carry · wheel: lean in and out |
| Fight | Drag a piece to a row, or click it (it lifts) and click a row · click it for its actions · click a target · 1–5 actions · Esc puts it down · X takes its order back · Space or the bell: they act · click while they act: faster · hover anything in the fight for what it does |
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
| `src/state.js` | Saving, key `save-v4` (a run from an older `VERSION` is dropped, what is kept between runs stays) |
| `src/world.js`, `minis.js`, `icons.js` | Renderer, rooms, lights; figures and boards; icons |
| `src/table.js`, `dice.js`, `field.js` | Path board; the die's physics; fight |
| `src/stage.js`, `sets.js`, `sets2.js`, `choices.js` | Sets on the table: light, blood, pieces, things to click; the sets; what each asks |
| `src/people.js`, `rain.js` | The friends: recorded motion plus looking, reaching, breathing; rain outside and on the glass |
| `src/house.js`, `story.js`, `unease.js`, `audio.js`, `ui.js`, `main.js` | On foot; endings; director; sound; interface; flow |
| `src/film.js`, `opening.js`, `loss.js` | Shots, cuts and captions; the opening; the loss scene |
| `src/blood.js`, `dust.js`, `relics.js`, `skin.js` | Blood; enemies falling to dust; lifelike relics and their pictures; the look of buttons and cards |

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
| HP lost in a plain fight, of the whole party's | 14–24% on average (half as many fights, each one counts) |
| Fights per act, with elite and boss | 5–6; act 4: 3 |
| Turns of a plain fight | 3–5; `hold` as written |
| Skills learnt in a run that reaches act 3 | 4–6 |
| Spread between encounters of one rung (HP lost) | the hardest at most 2.5 times the easiest |

## Where the v0.6 ideas come from

- Inscryption: a loss is an event with a person in it, and leaves something behind ([overview](https://en.wikipedia.org/wiki/Inscryption), [the deathcard](https://inscryption.fandom.com/wiki/Deathcard)).
- Cutting on movement, in its first third, matching eyelines and staying on one side ([Videomaker](https://www.videomaker.com/article/c10/13536-cutting-on-action/), [Wikipedia](https://en.wikipedia.org/wiki/Continuity_editing)).
- Clip changes eased by weight, not the engine's straight line ([three.js forum](https://discourse.threejs.org/t/smooth-fading-between-animation-clips/10189)).
