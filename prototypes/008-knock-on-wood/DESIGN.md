# Knock on Wood: Design Doc (v0.8)

> Four teenagers are caught in a storm, stay in an abandoned house until it stops, and find a nailed-up board game there. One of them rolls. When the lamp
> comes back on you are alone at the table, and there is one small figure with a lantern on the first square.

**All numbers and all text live in `src/data.js`.** This document explains the rules around them. If the two
disagree about a number or a sentence, `data.js` is right.

**Changed in v0.8,** after the third: no marks and no upgrades to buy; the house between games changes and is searched, and what is found there is
kept; puzzles that lead through its rooms; a short last board on the back of the fourth, with somebody else at the end of it; a fifth ending for those who
run; seven events that each do one thing; near blows only reach the front row; a girl's shadow on the empty chair; texts that remember what was done.
Where an older section disagrees, "The house", "The way to the last board" and "Rows" count.

**Changed in v0.7,** after the second: everything the camera goes close to is modelled for it; Buttons and relics lie on the table; boards half as long again with more on them; the die is thrown by the player after the bell; the blade takes
a head and what it knew before it gives a new one; a piece of music for each place, and rain that never stops; darker people; a menu with somebody in it.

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
   shown: the view goes black, or looks elsewhere, and comes back to what it left. Blood is rare and dark, a full stop and not the subject.
7. **The air does the work.** Fear comes from light that doesn't reach the corners, from smoke, from the moon on a floor, and from
   what is heard and never seen. If a scene needs gore to be frightening, the scene is wrong.

## What it takes from others

- **Slay the Spire.** Enemy plans are icons with exact numbers, so each turn is a small solvable problem.
  Randomness is on your side of the table (the die, the rewards), never in what was announced. Guard is gone next
  turn. An elite breaks one habit with one rule and pays with a relic. What a room teaches is 1 of 3, or walk on.
- **Inscryption.** The rules stay, the surface changes by act. Few words, many symbols. Things done to pieces are
  physical and yours. Getting up from the table between acts. Losing is how the story goes on. An event is a place, not a
  text: the table is cleared, the light changes, and the figures themselves sit, lie or stand in it. Every warm-up at the fire
  is a bet on greed. Tools (a knife, pliers) come out where a menu would.
- **Jumanji.** A carved box-board with framed corners, a trail that forks, a short verse the first time.

## Shape

```
TITLE ─▶ a filmed opening ─▶ someone else's roll ─▶ dark house, the lantern ─▶ TABLE
RUN:  The Wood ─▶ Gamekeeper ─▶ house ─▶ The Parish ─▶ Saint ─▶ house ─▶ The Deep ─▶ Choir ─▶ house ─▶ The House ─▶ Carver ─▶ last choice
LOSE or WIN: ─▶ the front door, lantern in hand ─▶ the house, changed ─▶ what you find is kept ─▶ the table ─▶ new run
LAST: everything found and the door free ─▶ beat the Carver ─▶ the board is turned over ─▶ eight squares ─▶ The One Opposite ─▶ last choice
```

An act is 9 to 12 landings, about 7 of them fights before the boss (act 1: 6.8 on average, nearly always 5 to 9; chance decides, only the gates are certain). Act 4 is about 5 landings. The first run should end in
act 1 or early act 2.

## The board

- `PATHS[act]` (made with the board art) holds the carved trail. **There is about one square for every second point of it** (`BOARD.step`), three on each side of a fork.
  Squares may lie anywhere along the carving: `rules.squares` moves them apart until each has as much room as its neighbours leave (77 mm or
  more from middle to middle, tiles are 58 mm wide). Nothing that stands on the board hides a square: elites keep to their own, the bosses of
  boards two and three are smaller, and scenery in the way is made smaller or left out (`table.clearOf`).
  The points in between stay as `via` on each edge, so that the statue walks along the carving and never across it.
- **One die.** Roll, move that many squares one hop at a time, land. At a fork the player picks a side when the move
  reaches it, and each side is named after the square the throw ends on (`rules.landing`; "This way" if both end on the same one). **The board shows where a throw leads** (`ahead.js`) while it can still be knocked, and again at a fork: dots along the carving, a ring on the
  square where it ends, and nothing else. The view only leans a little after the figure (`pathView`): the board stays in the middle, with the relics and the pieces on either side of it. Red where nobody goes past. **Knock** (K) right after a roll throws it again: `KNOCKS` free ones a board, then none.
  Never in a fight. The very first throw of all has to be knocked (`HINTS.knock`): two lines, and nothing else can be done. That one is free, and it is shown once.
- **One statue**, a hooded figure with a small real light, stands for you. Nothing else of yours is on the path.
- **Everybody stops** on an elite, at the gates of a board, at its last camp and at the boss, and **whatever stops you has something standing on it**: a sword stuck in a
  mound of earth at the gates (they are fights), a burning campfire at the last camp, inside its square. No other camp stops anybody.
- **The later bosses are about before you reach them** (`stalk.js`, `STALK`; boards two to four). Up to three times on a board a very large shadow comes up over it from below, one line is
  said, which also hints at how that boss fights, and something is changed: a buff for the next enemies, a debuff for yours, a knock or some HP gone.
- From the last camp the die always lands exactly on the boss. Never shown, never explained, same after a knock.
- **Laying squares** (`rules.layBoard`): no empty square, never more than two fights in a row, nor more than two quiet rooms. Three gates (fights) and the last camp
  are fixed; every other fight is chance (`BOARD.fights`, by board), and has to stay so. After eight fights on a board (`BOARD.plenty`) no event brings another. Forks have a *hard* side (an elite) and a *kind* side (events, a pedlar, a book). Every route
  passes at least one `book`.
- Squares show a carved, inlaid picture and never their name. A kind that has never been landed on shows nothing
  on hover; after that, its one-word name. The first landing on a kind ever shows its `VERSES` line; behind a door, every event has a line of its own (`DOORS`) that says what can be done there.

| Kind | What happens |
|---|---|
| `fight`, `elite`, `boss` | A fight |
| `event` | One of the seven sets below; they can come back, never the same one twice running |
| `camp` | Rest, sharpen, warm a piece, or say who stands where |
| `saw` | The blade: a new head for a piece |
| `mouth` | Give a piece or a head |
| `book` | **The Lectern**, the room where skills are learnt: a book on a stand, open. 1 of 3 skills, or tear the page out for Buttons |
| `pedlar` | Skills, a relic, a consumable, a head, oil, a knock; sell a piece |
| `chair` | Dice with whoever sits at the far end, three stakes. Its die is fair |

## Events

Nine and the last one, each with one thing it is for. **An event is worth more than a fight and costs more:** fights give something now and then, so what stands on the
table has to change a run. Every choice, leaving included, is played out by the figures; none is only text. The altar and the tree have pictures of their own on the board (one or two trees a board), because they decide a build.

| Event | On the table | What it is for |
|---|---|---|
| The Altar (`circle`) | A stone hall, steps, torches, a crowd in hoods | Give one piece up and another gets Attack +6, Guard +6, its skill and half its HP. Or its blood (−16 HP, −8 most HP, Attack +5, Guard +3). Or call back one of the dead, whole, for 5 HP from each of the others |
| The Tray | Somebody's instruments on a cloth | A part of yourself for a relic; 13 most HP of one piece for two sharpened skills; or **open one up**: it loses a skill you choose, for 1 of 3 sharpened ones with something added |
| The Small Grave | Earth, a spade | Dig, and dig again: a bet against a hard fight (30%, then 50%; it leaves a chest). Bury one (not your only one): **70%** it comes back much stronger in one way and worse in another (`BACK`, those marked `buried`): Rooted (most HP +42, Guard +8; Attack −2, can't change row), Starved (Attack +11; heals half), Rotten (Attack +7, its attacks apply 3 Rot; starts with 4 Rot) or Sealed (3 Ward at the start, Attack +4, Guard +5; most HP −12). In simulated games one that comes back is worth about +9 points of winning, one that is lost −3 (the weakest) to −29 (the best), so the bet is about even. Once for each piece. **30%** it doesn't come back and is lost for the run, given up by you. Raise one of the dead |
| The Dead Tree | Three bundles on red thread | A statue that is carved twice; the others lose 4 HP. An empty bundle costs all of them 8 |
| The Laid Table | A dish under a lid, seats for all | A place for one (healed, +22 most HP, the others lose 14), food for all (28 HP and +5 most HP, and Sharp 3 for whoever comes next), the lid (a coin toss: +14 most HP or −13 HP for everybody), two consumables in your pocket, or new seats: who stands where |
| The Television | It films you from behind | One of three cards: two sharpened skills and a **passive** (`HABITS`: something a piece does by itself, always; one to a piece). Then more for all your pieces with every look. Beforehand it says only something strange; that a piece comes back *significantly weaker* is said when it has been taken |
| Three Boxes (`boxes`) | Three nailed crates, and something turning over in them | **You choose the fight:** easy, fair or hard, each with a better chest behind it |
| The Camera | It takes a picture of all of you | The next enemies miss their first turn and start Cracked, and one of your pieces loses 8 max HP. Two on one plate: two pieces **swap their own skills**, both sharpened. One of them, twice: Guard −2, but it **can hold 4 skills**, and learns 1 of 3. Or look at the film: 3 knocks, and the next enemies are Sharp 2 |
| The Witch | A carved old woman, four bottles | **A challenge, then a gift** (`BREWS`). One piece drinks, and for 3 fights it goes without something: *For the Tongue*: no skills, then it can hold 4 and learns 1 of 3; *the Skin*: no Guard at all, then Guard +7; *the Hands*: no Attack, then Attack +5; *the Blood*: no healing, then +16 max HP. All of it can be read before you choose. Each piece drinks once in a game, whichever bottle it is (`canDrink`); the next time she turns up, another one can. When all of yours have drunk, she stays away |
| What They Left | A jacket, an umbrella, a telephone | Only on the last board |

**Sometimes there is no way back** (`BOUND`): the steps you came down aren't there any more.

## Sets

The lamp stutters and goes down, the board is taken away in the dark, and when the light is back something else stands on the
table. Your pieces stand along the near edge. You take hold of things, not of a list; the words are a label on the thing. What
happens is played out by the figures (`stage.js`, `sets.js`, `sets2.js`). One line of text at most.

| Set | What stands there | What it asks | What stays in the room |
|---|---|---|---|
| Camp | A fire with old statues round it | Rest, sharpen, or warm one: stronger each time, and each time more likely that they keep it | |
| Chest | After some fights: a plain crate, or an iron-bound one that breathes and rattles its lock | Open it, then take one card (and a relic) | |
| Boxes | Three nailed crates of different size, moving | Pull the nails out of one: easy, fair or hard | |
| Blade | A guillotine, a basket, a clean cloth | Lay one down and haul the blade up yourself. It loses its head, its own skill, its Attack and one learnt skill at random (which one is said afterwards). Then three strange heads turn to look at you: choose the one it goes on with | Blood on the cloth; its own head |
| Mouth | The boards of the table, split open along the grain, with splinters for teeth | Choose a piece or a head; it is gone in a second | |
| Circle | Chalk, five candles, a goat's skull | Give one piece to another (it takes its skill and part of its strength), or its blood | The window turns red |
| Witch | An old woman carved in wood, seen from the side; four bottles and three candles | Choose a bottle and who drinks. It leans over the piece by itself, and what runs out goes into the wood. While you read she turns, too slowly to see, until she faces you | |
| Tray | A doctor, a white cloth, instruments | A part of you for a relic, cut one of them, or have a skill taken out and another put in | Blood; your view, your hand, your voice |
| Grave | A mound and a spade between small stones | Dig deeper for more, until something takes the spade; or bury one and wait | Bare prints across the table |
| Tree | A dead tree, three wrapped bundles on red thread | Cut one down. The shape is the only clue. After the first, each cut hurts | |
| Dinner | Dolls at a laid table, one empty place | Seat one, let everybody eat, or lift the lid | A doll in the tall chair, if anybody ate. A square later: *One seems to take interest in your game.* |
| Scales | Brass scales, one pan already low | Weigh a piece, a head or Buttons | |
| Television | This room, filmed from behind your chair. Somebody is in it | Keep watching, up to four times: more each time, and nearer (25, 40, 60, 80% to be caught). The looks give a sharpened skill; +6 most HP for all; Attack +3 for all and a rare, sharpened skill; Attack +4 and +20 most HP for all. Caught, whenever that is, costs the same (`TURNED`): it keeps one piece until a fight is won and brings it back ruined for good, most HP −35%, Attack and Guard −5, and it heals only half. In simulated games stopping after one, two, three or four looks came out within 3 points of each other, so none of them is the right answer. Your only piece it leaves; then your knocks are gone | It flickers and goes off |
| Chair | Somebody leaning over the far edge of the table | Dice for Buttons, blood or one of them | |

**Between two boards** (`table.change`) the old board is knocked loose from below, dragged back, lifted and carried off into the dark; the next one is pushed across the table, and what stands on it gets up.

After a set that changed the room, your head turns to what is different. Nothing is said about it. Blood on the table counts up
over a whole run (`omens`), drips, and makes the lamp waver.

## Pieces

- A run starts with the Guard, the Wizard and the Hunter. **Three on the board, up to three on the shelf.** The shelf
  stands beside the board. It can be fed, sold or give its head. It doesn't fight and doesn't count.
- **Who stands where is only asked at certain moments** (`src/team.js`, pending `arrange`): when a new piece is picked up, when one of the dead comes back, and as one of several
  choices at a camp or the laid table. Nowhere else.
- **The run is lost when every piece on the board has fallen in a fight,** whatever stands on the shelf. A gap stays a gap: you go on with fewer
  until you come to a camp or a laid table (the next event is a laid table if there is a gap and somebody to fill it). Only when nobody is left standing after a won fight does one step in from the shelf.
- **The dead can come back, once each, and not as they were** (`BACK`). At the grave (half its HP) or the altar (whole), always as one choice among others. Whoever comes back takes its own place in the line, and the others move up for it (`join` in `stage.js`). The grave is an event like the others; after a death it is only half as likely again as each of them (`queueEvent`), and so is the laid table while there is a gap and somebody on the shelf.
  A piece that came back is greyer, with a dark red seam where it split.

  | State | Better | Worse |
  |---|---|---|
  | Hollow | Attack +4 | Only half of any healing stays in it |
  | Cold | Every fight starts with Ward 1 | Guard −2 |
  | Full of Earth | Its blows leave Rot 2 | Every fight starts with Rot 3 |
  | Stiff | +18 most HP | Can't change row, and nothing can move it |

- Pieces lie face down. Turning one over shows what it is and can do; *Leave it lying* only puts it down again, only *Leave* ends it.
- New pieces: after bosses 1 to 3 (1 of 2). Otherwise only very rarely, wrapped up in the tree. With a full shelf one has to be left.
- After a new piece comes who stands where, at once, before the board (`team.arrange`).
- **Near and far** (`ROLES.*.hand`): *melee* Guard, Brute, Knight, Shield, Chieftain, Headsman; *ranged* Wizard, Hunter, Doctor, Abbess, Monk; *both* Priest, Gambler,
  Soldier, Mourner, Spear, Minstrel, You. Some skills are melee or ranged (`SKILLS.*.kind`), the others are for anybody. A different head adds its own kind (`handOf`).
  Only skills that somebody can use are offered, and only the pieces that can take one are shown, those waiting on the shelf too.
- A piece holds 3 skills (`SKILL_SLOTS`), its own among them. Learning a fourth means forgetting one, and that can be its own. Only the altar, the witch and the camera
  make room for a fourth (`p.room`).
- Descriptions: `about[stage]`, kept in `meta`: stage 1 after a run together, stage 2 after it was fed, sold or cut,
  or after five runs. In the run after something was done to it, `MARKED[…]` is shown instead.

**Heads.** The head decides the attack number, its reach, its way of striking (`BASIC`) and the own skill. The body keeps HP, guard number, learnt skills
and what was carved into it. At the blade it is **loss, then gain** (`sawCut`, `sawTake`): the cut takes the head, its own skill, its Attack and one learnt
skill at random. Before the cut only that is said, not which one. Then `SAW_HEADS` (3) strange heads, and its own if it lies in the case. Each brings **a special Attack or a special
Guard** (`STROKES`) and one skill found nowhere else, sharpened. If it is the Guard that is special, the Attack is that head's ordinary one, never the piece's old one again. Attack number and reach
stay the piece's own, so that a Wizard stays a Wizard. This is the only thing that changes how a piece strikes or guards. The old head goes into the case. No swapping between two pieces, and no way back once the rope is let go. Loose heads come from bosses 1 to 3 (`head`), some events and the pedlar. Name: "The Guard", under
it the head's name.

**Statues.** Eighteen. Six are yours from the start (`BRING`: Guard, Wizard, Hunter, Priest, Brute, Knight), and three of them come to a game: the first time the Guard, the Wizard and the Hunter, later whichever stand on the table in the cabinet (`meta.bring`). Those three are your friends in that game (`isStarter`). The other three can be met on the boards. Eleven more are found in the house (`LOOT`, kind `statue`) and one comes with an ending; these can never be brought, only met. When a statue is met (`meet`), the odds are `MEET`: 1 for each of the six that stayed behind, 4 for each one found, 7 for each great one. With everything found, 9 in 10 that join are from the house, and nearly every game has a great one. In simulated games no choice of three is far from the others (41 to 64% won, ±4). The four `great` ones are the strongest and are earned late:
only one of them can be in a run.

| Found in the house | Where | What it does | Asks for |
|---|---|---|---|
| Spear Maiden | Study, in the armchair | Lunge: strikes either row, then can't be hit this turn. Once a fight a hit that would break it leaves 1 HP | |
| Minstrel | Nursery | Sour Note: takes Guard and wards, then strikes. Every third turn all its numbers +6 | |
| Abbess, great | Your room | Vigil: Ward 1 for everybody | Back row |
| Headsman, great | Cellar, once the third boss is beaten | Reap: a row, double to those under half | |
| Chieftain, great | Garden, after a win | Rally: Sharp 2 and Guard for everybody | Front row |
| Monk, great | Workshop, after two wins and with the ring | Alms: gives up 5 HP and heals the others | Back row |

## Fights

The arena is a second carved board: their half dark, yours pale, **two rows each**, up to three to a row. No columns.

### One die a turn

- **The turn's die** is thrown once, by the player, **after the bell**. Its number counts for **every** order of your side this turn. Until then
  the orders are a plan made without knowing it: v0.6 threw it first, and the throw had no weight because everything was settled when it fell.
- Before the throw every sum is a range: **6–11** under the order, and `5 + die`. When the die lies still the numbers settle for everybody
  in the same moment, and then the pieces act. When the blow lands the floater reads `5 + 3`, then `−8`; a multiplier that applies is
  added as its icon (`×1.5` with Cracked). The base number holds everything that is not the die; hovering over it lists the parts.
- Heirloom dice are thrown along with it, smaller. The Milk Tooth's counts for attacks only, the Knucklebone's for guards only.
- Knocking on wood changes a throw on the path, never one in a fight.

**The throw itself.** The die rattles in the hand, comes in from your side and hits the middle of the board: one thud in the table, a little dust, a
small jolt of the view, which follows it for a moment. A six rings the bell by itself, a one dims the lamp. Then it is put beside the bell. No flashes, no slow motion.

### A turn

1. Every enemy shows its next move over its head: icon and exact number, already changed by Sharp and Dull. Never whom,
   unless its trait says so.
2. Each of your pieces may be **moved between your two rows freely until the bell**, and is given **one order**: Attack, Guard, or a
   skill that is ready. A number on each piece shows its place in the order, a line of moving dots what it goes for: **red** deals damage, **green** heals, **blue** is any other help
   for one of yours, **purple** only leaves something bad on them. The chosen order and whoever it can reach glow in the same colour; once the pointer moves on, the order's button lets clicks through to whoever stands behind it. Orders can be changed or taken back.
3. The bell, then the throw. **Your pieces act in the order you chose,** without another pause: name and sum in one, a step, the blow. A turn with three orders takes about 14 seconds with the enemies' answer; a click makes it faster. **An order whose target has died is lost** (*Target gone*), and costs no cooldown: whom to kill with how many is part of the plan. If the target stands but can't be reached any more, the blow goes to another.
   Then enemies act front row first, left to right. Then statuses tick, cooldowns go down by one, Guard goes.

**Every statue has an Attack of its own** (`BASIC`, by head). It never rests, uses the die, and does one small thing besides its damage. Its name and icon stand on the order; relics and
cards that speak of "Attack" mean this one.

| Statue | Attack | Besides the damage |
|---|---|---|
| Guard | Parry | 3 Guard for itself |
| Wizard | Spark | 2 to the others in that row |
| Hunter | Second Arrow | +4 if it is Cracked |
| Priest | Candlelight | 3 Guard for whoever has the least HP |
| Brute | Haymaker | +5 if it is the last of yours to act |
| Knight | En Garde | Thorns 3 |
| Gambler | Sleight of Hand | A hit takes 1 Button |
| Soldier | Two Rounds | In two shots of half each |
| Doctor | Needle | Rot 2 |
| Shieldbearer | Rim of the Shield | 2 Guard for all in its row |
| Mourner | Counting Them | +3 for each of yours under half its HP |
| Spear Maiden | Straight Through | 3 to one behind it |
| Minstrel | On the Beat | +2 for each order before it, up to 4 |
| Chieftain | Here I Am | Takes the hits meant for the back row |
| Abbess | Roll Call | Takes 1 Sharp from it, 2 Guard for itself |
| Headsman | Chop | +4 if it is under half its HP |
| Monk | Prayer Beads | Takes 3 Rot off each of yours |
| You | And Again | +4 if the order before it was an Attack, too |
| Skull, Goat, Deer, Doll (loose heads) | Chatter, Ram, Bolt, Stare | +4 if it is Dull; if it changed row this turn; if it acts first; if it is Dull or Cracked |

**Cooldowns.** Ordinary skills have cd 2, the strongest cd 3: they rest one or two turns. Used on turn 1 with cd 2, a skill is ready on turn 3. **No skill is ever ready on the very next turn:** `MIN_CD` is 2, whatever sharpening,
relics and heirlooms say. Nothing sets a cooldown to 0. As most skills are at that limit already, the Whistle and your Little Finger also give skills +2, and the Watch and the
Servant's Bell give the first skill with a number in a fight +5.
**Healing is limited by a long rest** (`slow`, an icon of its own on the order). Bless, Bandage, Drink Deep, Alms and other strong ones (Rally, Vigil, Pin Down, Damp) take 7 to 8 turns of fighting to come back, one less when sharpened (a crescent moon on the order), **a new fight doesn't make them
ready**, and nothing hurries them. There is no limit on uses. The Wet Trainer works on the first three turns.
**The lamp burns down.** From turn `LATE` (12) on every enemy gets Sharp 2 each turn, and the lamp sinks a little, so that nobody can hide
behind Guard for ever.

**Rows:** see "Rows, reach and what enemies do".

**Order of a hit:** base + die + bonuses, + Sharp, × Dull, × Cracked, × cover, round up, − flat reductions (min 1), − Guard, Ward (only if something got past the Guard; it takes all of the rest), HP.
Thorns answer once per hit. Rot ignores Guard. Multi-hit moves pick a target per hit.

**Statuses** (`STATUS`). Rot ticks at the end of its owner's turn. Cracked and Dull count down at the end of the owner's side's
turn. Sharp lasts the fight. Thorns, hidden and taunt last until your next turn (enemies: until theirs).
**Hidden** means not there for the other side: never aimed at, never hit, no cover for the back row. A front row that is all Hidden leaves the back row open;
if everybody is Hidden, a blow hits nothing. The figure turns see-through and throws no shadow (`minis.ghost`).
Held: an enemy loses its next move and shows it at once (a boss's hits are halved instead); a piece can't act or change row this turn.

### What goes together

Nothing asks for a set. A few skills and Attacks grow with what is there anyway, so that two pieces help each other without a plan made on board one:

- **Rot** as a number: Break It Open deals 3 more for each Rot on the enemy and uses it up; Worrying at It adds 2 to the Attack for each Rot, up to 14. **Guard** and missing HP work the same way for others. Every such sum has a limit on its card.
- **Where and when**: who stands in front, who acted before, who is under half, whether the enemy is Cracked, Dull or Held (`BASIC`, `post`, `EDGES`).
- The skills a piece starts with stay plain. Relics of the bosses give one such thing for the whole team.

### Consumables

Used up at once, before the bell, and nobody's order. **You can carry three**; in a fight they stand in a small tray with three places on the table, beside the far half of the board (`src/pocket.js`),
a little brighter than what is round them. Between fights they are only in the case: on the path board that place is for the pieces that wait. Pointing at one says what it does. There is light under those that can be used: take one, then whoever it is for, and it goes there. In the last fight
they lie on the ground beside the bell. The tray keeps clear of the bell, because that ends the turn.

| Consumable | What it does |
|---|---|
| Roll of Gauze | One of your pieces heals 20 HP |
| Smelling Salts | All skills of one of your pieces are ready again, except for long rests |
| Boiled Sweet | One of your pieces gains 3 Sharp |
| Tin of Grubs | Apply 9 Rot to one enemy |
| Flash Bulb | Apply 2 Dull and 2 Cracked to one enemy |
| Half a Blanket | All your pieces gain 11 Guard |

They come from the small box, sometimes a chest, the pedlar and the laid table. The Smelling Salts are the one thing that hurries a rest (never a long one).

### Encounters

A plain fight is one entry of `ACTS[i].fights`: `{ foes, rung, tag, rule?, title }`.

- **rung** 1 opens a board and shows one idea; 2 turns it round or joins two; 3 is a set piece. The n-th plain fight on a board is drawn from
  rung min(n, 3).
- **Never the same encounter twice in a run, never the same tag twice running.** Tags say what kind of problem it is: `brute`, `swarm`, `race`, `hold`,
  `support`, `trick`, `place`.
- **`k` and `d`** are the entry's own factors for HP and damage, on top of its board's (`ACTS[i].hp`, `dmg`). They are found by simulation, so that no encounter of a rung is much harder than another. Boards get harder by fixed steps, never by looking at how strong you are.
- The `title` is shown for a moment as the pieces are set down (one line, italic). A `rule` stands at the top left as a goal in plain words (*Survive until the candle burns out · 5 turns left*,
  *Defeat every wave · Wave 1 of 2*); pointing at it, or at the candle, says exactly how it works. With `hold` the number of enemies to come is not said.

| `rule` | What it does | What is seen |
|---|---|---|
| `waves` | When the last of a group falls the next one comes in, at once, with plans shown from the next turn | The next ones wait at the edge of the table, in the dark; a dot for each wave in the goal |
| `hold` | Still be standing at the end of turn n. Another comes every turn there is room | A candle that burns down, n marks on it |
| `twins` | Two foes on one string. If one falls the other raises it at 40% HP at the end of the next enemy turn, unless both are down | A red string between them |
| `captive` | One of yours starts on their side and can do nothing until its keeper has lost a third of its HP | It stands there, turned away, tied |
| `dark` | No plans are shown, except those of foes you hit last turn | The lamp is almost out |

**Enemies with an idea of their own.** The key in brackets is the one in `ENEMIES`; `model` there names the figure. They are creatures, not objects. Traits are explained by the icon over the head.

| Act | Enemy (`model`) | Trait | Why it plays differently |
|---|---|---|---|
| 1 | Old Root (`stump`) | `nest` | Never strikes. Calls a hare first, then mends the others and calls again, until it is broken |
| 1 | Watchcap (`mushroom`) | `splits` | Falls into two small ones, which do nothing on the turn they appear: finish it with something that hits a row |
| 1 | Troll (`deadtree`) | `fuse` 4 | Throws something every turn while a number counts down over it. Then it hits everybody very hard, and is gone |
| 1 | Somebody's Hand (`hand`) | `thief` | Takes Buttons with every hit and is gone after turn 3. Break it and get them back twice over |
| 2 | Angel (`angel`) | `watched` | Moves only if nobody aimed at it this turn. Then it strikes very hard |
| 2 | Grave Golem (`coffin`) | `bulwark` | Nobody behind it can be hit at all, not even from afar, while it stands in front |
| 2 | Neighbour (`neighbour`) | `mirror` | Does what your last order does: attack and it strikes, guard and it guards, a skill and it curses. Its plan changes while you give orders |
| 2 | Long Doll (`olddoll`) | `names` | Shows whom it will hit, with a string, and hits hard. Move, guard or hide that one |
| 2 | Tallow (`candles`) | `tends` | Heals and sharpens the others each turn. Very little HP, always in the back |
| 3 | Drowned (`drowned`) | `drags` | Its hit pulls a back piece to the front. Comes in numbers |
| 3 | The Throat (`well`) | `nest` | Calls the Drowned, and leaves Rot on everybody |
| 3 | The Watcher (`lighthouse`) | `beam` | Stares at one of your rows; at the end of the turn that row is hit in full, very hard. The rows take turns. Get out of it |

New move for old and new enemies: `crowd` (n for each piece in the fuller of your rows, on all of them): do not bunch up.

**The boards.** Starting points; `dev/sim.mjs` decides the numbers.

| Rung | The Wood | The Parish | The Deep |
|---|---|---|---|
| 1 | *It has only just seen you.* sheep, owl · `support`<br>*Something heavy.* boar · `brute`<br>*Two good dogs.* wolf, wolf · `swarm` | *Don't look away.* angel, cat · `trick`<br>*He is still marching.* nutcracker, candles · `race`<br>*Next door.* neighbour · `trick`<br>*The rain comes out at the mouth.* gargoyle, doll · `support` | *It comes round again.* drowned, lighthouse, tang · `place`<br>*They came up with the net.* drowned, drowned, drowned · `swarm`<br>*The middle of the maze.* clayhorse, owlpot · `brute` |
| 2 | *It has until sunrise.* deadtree, boar · `race`<br>*It keeps finding hares.* stump, hare · `support`<br>*It only wants to hold yours.* hand, owl · `place`<br>*None of the others will tell it.* sheep, effigy, hare · `support` | *Somebody has been digging.* coffin, doll, cat · `support`<br>*She has picked.* olddoll, jackal · `place`<br>*They were made as a pair.* gargoyle, gargoyle, `twins` · `trick`<br>*He has the keys.* gargoyle, carving · `support`<br>*Whose dogs are these?* pugs, pugs, `waves` · `swarm` | *It is not empty.* well, drowned · `support`<br>*They were on the same boat.* highlander, eagle, `twins` · `trick`<br>*The tide is coming in.* drowned, drowned, `waves` · `swarm`<br>*They were thirsty once.* lioness, lioness · `brute`<br>*Room for one more.* tiki, highlander · `support` |
| 3 | *Until the candle is out.* wolf, hare, `hold` · `hold`<br>*Round and round.* mushroom, mushroom, deer · `swarm`<br>*They hunt in shifts.* wolf, wolf, `waves` · `swarm`<br>*Who put the lamp out?* hand, owl, deer, `dark` · `trick` | *It has one of yours.* carving, pugs, pugs, `captive` · `trick`<br>*Evensong.* angel, angel, candles, cat · `trick`<br>*Keep the door shut.* nutcracker, pugs, `hold` · `hold`<br>*It wasn't her fault.* daughter, coffin, nutcracker · `race` | *It has one of yours, too.* horned, eagle, `captive` · `trick`<br>*Somebody has let the lamp go out.* howl, lighthouse, drowned, `dark` · `place`<br>*Until the tide turns.* drowned, eagle, `hold` · `hold`<br>*A family portrait.* howl, tang, clayhorse · `support` |

The House has four, any order, each a mix of what came before: *Everybody is home* (lioness, lighthouse, candles) · *You left the door open* (`hold` 5, everything
small) · *They have met* (angel, neighbour, olddoll) · *Somebody has kept your place* (tiki, `captive`, howl).

A candle burns 3 turns on the first board, then 4, 5, and 5 in the House.

`hold`: enemies that are still there at the end step back into the dark; it counts as won.

### Passives

Every enemy that does something of its own accord has a named passive (`PASSIVES`): an icon over its head, and one sentence when it is pointed at. Nothing it does goes unsaid.

| Key | Name | What it says |
|---|---|---|
| `bolts` | Skittish | When it is hit, it moves to the other row. |
| `swoops` | Swoop | After it attacks, it changes row. |
| `drags` | Undertow | When it damages one of your pieces, it drags a piece from your back row to the front row. |
| `ritual` | Harvest | Gains 1 Sharp every turn. |
| `angry` | Roused | Gains 1 Sharp each time it is hit. |
| `furious` | Temper | Gains 3 Sharp when it falls below half HP. |
| `mourned` | Missed | When it dies, all other enemies gain 3 Sharp. |
| `pack` | Pack | Deals 2 more damage for each other enemy with Pack. |
| `shy` | Half There | The first hit on it each turn deals half damage. |
| `stone` | Stone | Keeps its Guard from turn to turn, up to 16. |
| `alone` | Left Behind | Gains 5 Sharp each time another enemy dies. |
| `weakest` | The Scales | Always attacks your piece with the least HP. |
| `spills` | Full | When it dies, all your pieces get 5 Rot. |
| `hatesTricks` | No Tricks | Gains 1 Sharp each time you use a skill. |
| `asleep` | Asleep | Sleeps for 3 turns, or until it loses HP. When it wakes up, it skips a turn. |
| `again` | One More Step | Attacks one more time every turn, up to 6 times. |
| `seesBack` | Looks Past Them | Attacks your back row first. |
| `webs` | Threads | Every second turn, one of your pieces is Held. |
| `counts` | The Count | Counts down from 3 on one of your pieces. At 0, that piece dies. Deal 42 damage to him to stop it. |
| `gamekeeper` | His Animals | At half HP, he calls a Hare and a Boar into the fight. If nobody stands in the row where he sets his snare, he steps into it: he loses 10 HP and gets 2 Cracked. |
| `halo` | The Light | Gains 5 Thorns every second turn. Below half HP she gains them every turn, and 3 Sharp once. A piece that breaks her vow loses 10 HP. If nobody breaks it, she loses 16 HP. |
| `swallows` | Hungry | A swallowed piece loses 9 HP each turn. Deal 42 damage to free it. Every turn it sings your hardest hit back at whoever dealt it, for a quarter of the damage. |
| `carver` | His Set | At half HP, he gains 3 Sharp and all your pieces get 2 Cracked. If none of yours are dead, he carves a copy of a living one. |
| `copy` | The Likeness | Does what the piece it is a copy of is told to do. Attack: it attacks. Guard: it guards all enemies. A skill: it does nothing. |
| `hers` | Nobody Goes Home | While one of your pieces is hers, her HP can't fall below 1. At half HP, she takes the strings of all your pieces for one turn. |
| `nest` | Nest | Never attacks. Every second turn, it calls another enemy until you kill it or the lamp burns down. |
| `splits` | Splits | When it dies, two small ones take its place and wait a turn, unless a hit on its whole row killed it. |
| `fuse` | Before Sunrise | Throws things while it counts down. Then it hits all your pieces and dies. |
| `thief` | Light Fingers | Steals 5 Buttons with every hit, and runs away after turn 3. Kill it before that to get twice as many back. |
| `watched` | Don't Look Away | Skips its turn if one of your pieces aimed at it this turn. |
| `bulwark` | In the Way | While it stands in the front row, enemies behind it can't be hit, not even by ranged attacks. |
| `mirror` | Copies You | Copies the last order you gave this turn. |
| `names` | A Favourite | The string shows which of your pieces it will attack. |
| `tends` | Kept Burning | Every turn, heals all other enemies and gives them Sharp. |
| `beam` | The Stare | Hits all your pieces in the row it stares at. It stares at your two rows in turn. |

Your statues have one each too, tied to a row (`ROLES[..].post`).

Enemies on a side: at most five (three front, three back). `ai: cycle` starts at a random step for plain enemies and at the first for elites and bosses.

**Every boss breaks a rule of its own,** says so a turn before, and pays for it when you play round it:

| Boss | Its trick | How it turns against it |
|---|---|---|
| The Gamekeeper | `snare`: one of your two rows is lit, and everybody in it is hit | Empty the row, and he steps into it himself |
| The Saint | `vow`: for a turn she forbids skills (Silence) or plain Attacks (Peace) | Breaking it costs that piece HP; if everybody keeps it, it costs her HP |
| The Choir | `echo`: sings your hardest hit back at whoever dealt it | Let the one hit hardest that can bear it, or deal several middling hits |
| The Carver | `set`: a copy of your strongest piece, which does what the original is told | Give the original a skill, or Guard, and the copy is harmless |
| The One Opposite | `strings`, `possess`, `backwards`, see "The last fight" | |

**What a boss takes away.** Some bosses have a move that ends what makes your pieces stronger (`STRIPS`: Sharp, Ward, Thorns, Steady, Breath held). The sign over its head shows it a turn before, so it can be spent first or held back.

**Falling.** An enemy shatters into pieces of its own material, and those crumble to dust. A piece of yours splits down the middle and vanishes; its blood stays on the board.

### What a fight gives

**Every fight that is won leaves a chest where the last enemy stood**, and you open it before you go back to the board. Take one of the cards in it, or leave it shut.

| Won | Given |
|---|---|
| Plain fight | Buttons, which drop onto their stacks beside the board. A crate: 1 of 3 cards |
| Elite | The iron-bound chest: 1 of 4 better cards (sharpened, one of them rare), 1 of 3 relics, 25 Buttons |
| Three Boxes | Small: a consumable and 1 of 3 cards. Middle: 1 of 3 cards and 1 of 2 relics. Large: as an elite, with 35 Buttons |
| Boss | **Three relics of its own are laid out: take one.** Then a chest with 1 of 4 better cards, its head, a piece (1 of 2), all heal `ACT_HEAL`, then the house |

A card is one of these:

- **A new skill** for one of your pieces.
- **Something added to a skill it has** (`MODS`, one per skill): Rot 4, Cracked 1, 5 Guard or Sharp 1 for itself, +4 to its number, or one turn less rest.
- **One skill for another:** the piece loses a skill it knows and gets a sharpened one.
- **A consumable,** now and then.
- **A better Attack** (`EDGES`, one per piece): leaves Rot 2 or Cracked 1, hits the rest of the row for 4, gives 4 Guard, +3, or gives its next skill +5.

Skills also come from the lectern, the pedlar and the television. A run that reaches the third board has learnt about 15.

**Sharpen** applies a skill's `up` once: base + n, or cd − 1 (only where there is a turn to take off), or the new ops and text.

## Relics and heirlooms

**Finding one** (`Keep.found`): it rises out of the dark, turns in a warm light with its name and what it does, then is put away: down and in to you in a bow, as into a pocket (finds in the house too), and is set down in its place on the table. About 3 seconds; a click skips it.
What the house gave you stands on a shelf in the old room, not on the table.

**Relics** belong to a run: small ones (`KEEPSAKES`) from elites and sets, and the ones given for a piece or a part of you (`RELICS`).

**A boss's relics** (`TROPHIES`) are the strongest. Each boss has its own set; three of them, drawn at random, rise out of what it left, and you take one. The Carver has none, because nothing comes after him but the choice.

| Boss | Relics |
|---|---|
| The Gamekeeper | **His Snare**: On the first turn of each fight, the enemy with the most HP is Held<br>**The Count Book**: After each fight, all your pieces heal a third of their max HP<br>**The Hunting Horn**: On the first turn of each fight, Attacks deal double damage<br>**The Skinning Knife**: At the start of each fight, all your pieces gain 1 Sharp. When an enemy dies, they gain 2 more<br>**The Keeper's Lantern**: At the start of each fight, all your pieces gain 1 Ward and 6 Guard<br>**The Salt Lick**: All your pieces: +12 max HP. All healing heals 3 HP more |
| The Saint | **A Splinter of Light**: Every second turn, your piece with the least HP gains 1 Ward<br>**Her Face**: Your pieces can't get Cracked or Dull<br>**The Altar Candle**: When a piece heals in a fight, all your pieces gain 7 Guard<br>**The Reliquary**: All skills get +4, except for long rests<br>**The Chalice**: At the end of each turn of yours, all enemies with Rot, Cracked or Dull take 8 damage |
| The Choir | **The Fourth Voice**: At the start of each fight, all enemies get 3 Rot. Rot deals double damage to enemies<br>**A Jaw**: When one of your pieces attacks, it heals 3 HP<br>**The Swallowed Stone**: All your pieces: Guard +3. They keep half of their Guard each turn<br>**The Tuning Fork**: Your die never rolls less than 3<br>**The Hymn Board**: In each fight, the first of your pieces that would die keeps 1 HP and gains 2 Ward |

**All of them stand on the table** to the left of the board, on the path, in fights and in the sets (`src/keep.js`): Buttons in stacks of ten in front, relics behind them,
larger the fewer there are, with a tag when pointed at. A new one is set down there. Every one has a model of its own (`src/things.js`); cards show a photograph of the same model.

**Heirlooms** (`HEIRLOOMS`) are kept for good. They can't be bought: each is earned by something done over many runs (`MILESTONES`: elites beaten,
runs finished, bosses beaten, a win). The Milk Tooth throws a second die, a d4 and later a d6, with every attack; the Knucklebone does the same for
guard. The extra die is a real one on the table. The balance counts on them: without heirlooms the bot almost never wins.

## Giving things up

**The Mouth.** A piece goes in: its own relic, and the others heal `MOUTH_HEAL`. A head goes in: the others get +2 on all
rolls, that piece is bare. **Yourself:** the tray offers a part of you for a relic.

**Every part of you costs something, by chance** (`TOLL`; the card says how often). When it happens the thing stirs on the table and the one it hits says so.

| Given | What you get | What it costs, now and then | Also |
|---|---|---|---|
| Your Left Eye | Everything your pieces do +1 | 50% for each enemy, each turn: its plan shows only an empty socket | The left edge of the view is dark and wet red |
| Little Finger | Skills +2, one turn less rest | 20%, each order: the die slips and shows its lowest | A small red print where you last clicked the table |
| Voice | First two turns: enemies deal half damage | 20%, each turn, at the bell: one piece doesn't hear its order | |
| Name | +4 HP for every piece | 25%, each turn: an enemy answers to it, 6 Guard | One more line at the end of every ending |
| Shadow | Every enemy starts with 4 HP less | 25%, each turn: one piece is Nailed for the turn | The lamp throws no shadow on your side |
| Tooth | The first to fall in a fight gets up with 1 HP | 35%, each time a piece heals in a fight: nothing | |
| The Day You Met | One piece, nobody says which: everything +2 | 25%, each turn: one piece forgets its skills for the turn | At the door you don't know that there is anybody to take home |

## Sanity

A hidden number that changes nothing in play and is never mentioned. The candle on the table is a little shorter.

**Too much of yourself.** Each part given away is noticed in one line of its own (`SELF_HINT`), and at 2, 3 and 4 parts the table says what it adds up to (`SELF_LESS`); the Name counts
twice. With `SELF_LOST` (4) gone, or Sanity below `SANITY.lowEnding`, you can't say no any more: *Refuse* is missing when she makes her offer.

### How they look

**The tray** (`src/surgeon.js`). You stay in your chair and the view stays as it is. For the tooth, the eye and the finger the tool gets up and comes to you by itself, shaking more the nearer it is, and stops
three times; then red, a pull in two goes, and black at the crunch. Nothing is seen to be cut; what was yours falls into the tray. After the eye half of the room stays dark and a little of it comes back: the
left edge is gone for the rest of the run. What is not of the body is quiet: your shadow is cut off along its edge and walks away, three of four fade from a photograph and then the last, a pen takes a name back, a thread is drawn
out of you while every sound goes.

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

**The loss scene** (`src/loss.js`): under six seconds, so that it can't be taken for an ending. The last piece lies in halves on the board. One thin thread of blood comes from under it,
over the board towards you, and drips from the edge. Your hands come up, one after the other, stop, and open: you look at them. They only tremble a little,
most in the fingertips and with every breath out; once they close as if something had touched them. Then they go over your eyes; the picture turns slightly red, then black.
Reduced flicker and reduced view effects are respected (then the hands are still); a run lost to a stall or with `?capture` skips it.

You wake inside the front door, lantern in hand. One line from `DEATHS`. Saved after every stable step.

## The house

What we took from others: *Inscryption's* cabin (what is found in the room changes the game on the table; puzzles are the
progression), *Blue Prince* (few permanent things, each tied to a place, and understanding the house is the real one), *P.T.* and
*Layers of Fear* (one corridor, walked again and again, that is never the same; change what is out of sight), *Hades* (coming
home after a loss is a scene worth having), and the common complaint about roguelites (numbers alone make a win feel
unearned): so at least half of the finds open something, or change a rule, instead of adding one.

### The loop
The house is walked between two boards as well, for 35 seconds (`LAMP`): that is how long the lantern burns. It goes down, the table knocks, and when it is out you are back in your chair. Reading something stops the clock. Three small finds (`SMALL`), drawn anew each time, lie on top of the furniture anywhere in the four rooms, somewhere else each time (`scatter` in `house.js`): never in or under anything, always within reach, and with a candle near it. Whatever you find is yours; the name and what it does stand under each before you take it. Most go straight into your pieces (+1 Attack, +1 Guard, +4 max HP, healing, buttons, a knock) and are gone. One of the three is a small lasting help (3 Guard at the start of a fight, 2 Rot on all enemies) and lies on the table with the relics: at most one from each walk, and it takes no relic's place. All of them are small: a run is won as often as with the old finds (59% with the first three). The clock, the telephone and the mirror can still be solved there, once each, by whoever is quick. More oil gives 15 seconds more, the House Key one more thing.

1. A game ends, won or lost. You wake inside the front door with the lantern.
2. **The house has changed.** Each return opens at most one new place, when its condition holds: the number of games, or
   the end of a board reached. A return with no new place still has one thing in it that was not there (`drift`).
3. You walk, and find things. Everything found is kept for ever and works from the next game on. Nothing is missed for good.
4. In the cabinet by the front door you can change which three come with you. Then you sit down.

### The old room
You don't sit down at once: the hall ends at the open door of the room with the table (`src/oldroom.js`), and you walk in. E at the table sits you down for the next game. Until then there is
the shelf with everything the house gave you, to be picked up and read (between two boards, too), and the clock, the portrait, the cupboard, the television, the window and the chairs each do something and have a line of their own, which changes with what happened.
What is behind an opening can be seen from outside: no black doorways. The first time after loading, the door at the end of the hall is shut until the room behind it is ready, and then opens by itself.

### The places
`PLACES` in `data.js` holds the conditions. One new place at most on each return.

| Place | Opens after | What it is | To be worked out |
|---|---|---|---|
| The cabinet | the first game | A round room by the front door, nineteen niches. Every statue you own stands in one, the empty ones have a ring in the dust. The three that come to the next game stand on the table, and their niches keep only the name | Place one of the six on the table, and say which of the three goes back |
| The hall | the first game | Four times as long as it was. Later it turns over once along its length, and you with it | One picture hides a hollow. Later four pictures have to be turned to the wall, in the order of a verse |
| The dining room | 2 games | You come in on its ceiling. The table is laid overhead, rain falls up the window | Sit in the one chair that is the right way up |
| The nursery | the first boss, 4 games | A doll's house of this house, with a light on in one room | Look in. Then look at your own window. Later the window has to be wound up |
| The study | 5 games, and the doorknob from behind the pictures | A desk with six drawers, each shut in its own way; a clock that has stopped; sheets somebody wrote | All of it |
| The cellar | the second boss, 7 games, and the wet key | Black water to the knee, candles on it, a boat | What lies under the water shows only near the lantern |
| The garden room | the third boss, 9 games | A glasshouse with dead trees | Statues that stand elsewhere when you look back |
| The workshop | the first win | Four blocks on four benches. Three have faces | The last nail |
| Your room | 2 wins, or with the attic | A bed that has been turned down on one side, a cassette, a suitcase | Three signs that come up in the breath on the mirror |
| The attic | The One Opposite beaten once | A little table laid for four, one small chair pulled out | A box that opens when her name is spelt on it: her place card |

### The front door
Four nails hold it. One is pulled for each of the friends' things found and hung on the hooks beside it (a jacket, an umbrella, a
telephone), the last with the pliers from the workshop, and the workshop only opens after a win. **Beating the Carver with nails still in
the door is not an ending:** the door opens, and behind it is the hall.

### Finds
Statues (from then on they can be met on the boards), family things (dice, a second chance),
things for the pieces, things for the house, keys, and the friends' belongings. One thing each, `LOOT` in `data.js`.


### The torn diary, and the picture

The woman who owned the house before went missing. Eleven torn pages of her diary (`DIARY`, `diary.js`) lie about the house, never on the first walk: the first on the second walk in the hall,
then about one a game as rooms open, the last four only after wins. Picked up, a page is read on the screen as paper (`leaf.js`: worked out point by point, with a pen sketch of hers), and then kept
in the diary on the chest in the hall, where all of them can be leafed through; it says where pages are missing. They tell where the game comes from: a toymaker, his daughter's ninth birthday, three guests
who didn't come, a girl who was never seen again, and a game that he nailed shut. What he did is never said, only that nobody thought of looking in the game.
**The final page is the clue to her name**, and the only one: the girl never gives a hint herself. From the first time she has been beaten it lies in the hall, before any other page. The woman had
found out that the girl is afraid of her own name, and that it is on five blocks in the house; she had two of them when the lamp went out. The page ends in a child's hand: *SHE LOST*.
The other pages can be missed without losing anything but the story.

**The picture.** From the fourth game on, the portrait in the parlour is the shadow of the girl, with the two eyes she has in the mirror, until you have looked at it once. It stays that for the rest of this walk; the next time it is the old one again, for good.

## The way to the last board

Winning is not enough, and neither is searching. Everything hangs on something else:

- **Pictures** turned in order → the doorknob → the study.
- **First drawer** → the key on a string → the side door. *Ending E* waits behind it, early.
- **The drawing** in the nursery says when → the clock is set → the window handle → the nursery window → a very small key → **second drawer**.
- **Third drawer** opens once something was given up on a board. **Fourth:** the first board beaten with the Priest, the Brute and the Knight together.
- **The mirror** in your room shows three signs → the wheels on the **fifth drawer**.
- What lay in the five drawers fits the five notches of the **sixth**: the Last Square.
- **The front door:** four nails, one for each friend's belonging hung on its hook, the last drawn with the pliers.

With the door free and the Last Square found, the Carver's board is **turned over**. On the back are the names of everybody who played, crossed out; three aren't yet, and a
fourth has been started. Eight squares in a line, no fork, and the die only shows one: every square is walked. What the friends left, a book, the Pedlar, the altar, the tray, a fire: here there is always a
place to give up a piece and one to give up a part of yourself. What was given up on the boards before counts just as much. At
the end stands **The One Opposite**, large, from the first moment.

**This fight has no table and no board** (`clearing.js`). The lamp goes out, and you stand in the wood behind Alder Lane at the size of a piece, under a moon that is too near.
The rows are drawn on the ground with salt, the bell stands on a stump, and the die rolls over the leaves. Rules and controls are the same as in every fight. While you plan
you see everybody from a little above, and the view stays there when the bell has been rung: from down among the pieces it was hard to see who did what. Only the marks on the ground go.
The water has come up between the trunks: the moon stands over it and in it. In the water people stand between the trees; when you look up there is nobody.

**The shadows move, and nothing that throws them does.** Boughs feel their way over the ground, hands with long fingers come towards the pieces and draw back, and somebody goes past who isn't
there. They fall over the pieces and over her like any other shadow, because the light really carries them (`theatre`: a picture of outlines before the moon's lamp). A heavy blow makes the hands lunge and the water shake.

| Stands | Moon | Shadows and water | Music |
|---|---|---|---|
| The statue sits | White, low over the water | The boughs sway a little; now and then somebody goes past. A girl's shadow lies in the statue's | "Oppressive Gloom": slow and heavy |
| The statue is nearer, and cracked | Larger, and half in the earth's shadow | The hands begin to come; the girl's shadow is taller; a few crows, and leaves blow | "Interloper": it gathers |
| She asks | Dimmed | The statue has broken, and she stands in what is left of it. Nothing moves; those in the water come closer together | None |
| The girl herself | Quite in the earth's shadow: deep red, with a burning edge | Hands from all sides, her shadow stands over the pieces, crows round the moon, rings in the water | "Final Battle of the Dark Wizards" |
| Won | The red draws off it | The shadows lie where they belong, and nobody stands in the water | None |

The moon and the moon in the water are always the same. The music is dark and heavy all the way: nothing that sounds like a children's song.

**She is there from the start** (`her.js`): the girl's shadow in a plain long dress with long sleeves, down to the ground, with loose hair to the waist and thin hands (`ghost.js`; the same figure sits in the tall chair, looks out of the mirror and is in the portrait). She stands, with the moon on her edges and two pale eyes that follow you. While the statue fights she looks on from between the trees, but isn't always there: she flickers in,
stands in one place for a few seconds, and flickers or fades away. Then there is nobody for a while, and the next time she is somewhere else. With flicker reduced she only fades. Cracks climb up the statue as it loses HP. When it breaks, she was in there the whole time, and the last phase is she herself, with ‘Agnes’ above her HP. Whoever doesn't know her name yet sees her only for a moment, at the end.

**She is a spirit, so she fights with your pieces.** Each phase teaches one trick more, always shown on her intent a turn before:

| Phase | What she does | What you can do |
|---|---|---|
| The statue | `strings`: next turn one of your pieces can't be given an order. When the others are done it attacks your piece with the most HP | It can still change row: a sword behind a held front row reaches nobody. Or guard the one it will hit |
| The cracked statue | `possess`: a piece goes over to her side for two turns and attacks yours. `strip`: takes all buffs | 36 damage to her and she lets go; spend the buffs before |
| The girl | Both, and `backwards`: for a turn every hit heals her. While a piece is hers she can't fall below 1 HP. She takes your Sharp for herself, makes everybody Dull while she stands behind her Guard, gives herself Ward, and leaves Rot. At half HP she gains Sharp and Ward, all your pieces are on strings for one turn, and she only watches | On the backwards turn guard, heal and get ready: if nobody hits her she gets 2 Cracked. Spend Sharp before she strips it, small hits first to use up her Ward. Before the turn of the strings, look at your rows |

**She is meant to be the wall of the whole game.** Beating her is the end, so with everything found only 20–25% of the games should get there. It must never look hopeless: most lost fights get her below half HP, nothing she does comes unannounced, and no blow of hers takes a healthy piece at once.
She has less HP than she had, so the fight isn't longer, only sharper.

**She never comes to you** (`reach.js`). Pieces and statues lunge; she raises both hands, like somebody with strings on her fingers. The ground under the piece goes black, long arms come up out of it, and when she pulls her hands down they close over it and draw it a little way in. If she strikes everybody, it happens under all of them at once.

She never drops onto the ground like other enemies: the light goes three times, and each time she is nearer. When she winds up for a blow the moonlight sinks with her.
Inscryption's first finale was the model: it leaves its own rules of place behind, brings back who has gone before, and makes the moon part of the fight.

**The first time is not an ending.** She has two phases, and when both are beaten she sits down again: *“It's still your turn.”* You wake, she has the last word, and one line says that a torn page lies in the hall:
the clue to her name. The hall has a new door: the attic. Five letter blocks have come up in the nursery, the cellar, the garden room, the workshop
and your room. In the attic they are laid in the lid of a box; a moth-eaten sampler shows the first and the last. Inside is **her place card**. Until it is found, every waking says how far you are (`nameHint`).

**With the card** you call her by her name when the second phase falls (`fight.offer`, `OFFER`), and she offers three things:

- **Peace:** every piece heals half and gets Sharp 4 for the last phase. She has taken what hurt: if you win, you don't know your friends any more (ending C).
- **Salvation:** the game is over at once, and you are a piece (ending D).
- **Refuse:** she gets up. Missing when too much of yourself is gone.

## What the texts remember

Nobody tells the story. It is in what changes. A statue's text opens with what has been learnt (`KNOWN`), then with what was done to it in earlier games (`SCARS`: fed, beheaded, let
die), and the line under the first shot of the table: there are three pieces on the board, and there weren't any in the box. The sheets in the study, the belongings and
the endings each say one more thing, and none says all of it.

**Somebody sits in the tall chair.** Never seen, only her shadow: on the floor when lightning comes from the window, in the chair behind the menu, across from you in the dice game.
A girl. In a mirror you see yourself only as a shadow. Stand still for about 30 seconds and there is a second one behind you. It flickers for 4 to 6 seconds and goes by itself, or at once if you move. Nobody is told. The clock stops, and catches up.

## Rows, reach and what enemies do
**One rule for both sides: an attack up close (sword) cannot get past a front row; a ranged one (bow) reaches anybody.** A piece with a sword cannot strike from the back
row while somebody stands before it. A skill that strikes one enemy goes the way its piece strikes; `close` ones are always up close; curses and whole rows
always reach (`reachOf`). While you aim, whoever can't be hit is dark and says why: *Out of reach* or *Shielded*.
- In front: Attack +2. Behind: Guard and healing +2. Every statue has a passive that asks for a row.
- **Nothing changes row without a word.** What moves a piece is said over it (`MOVED`, or the name of the passive), and an enemy that will push, drag or turn your rows
  shows it on its intent first. Nailed pieces can't be moved. A row that was forced on a piece lasts for that fight only.

**What enemies do besides hitting** (moves in `ENEMIES`):

| Move | What it does | What you can do |
|---|---|---|
| `wall` | Until its next turn nothing behind it can be hit, not even from afar. With nobody behind it, it strikes instead | Hit those behind on the turn before, break it, hold it, drag it back, Pry Open |
| `sharp` | Itself, the others or all hit harder for the rest of the fight | Kill the one that does it, Whisper takes it off |
| `ward` | The next blow on it does nothing | A weak blow first, or one that hits twice; Pry Open |
| `wind` | Draws back; a heavy blow follows. Losing part of its HP in the turn between stops it (`brk`) | Burst it, or Guard |
| `inf` on a blow | Whoever loses HP to it gets a status as well | Guard enough |
| `push`, `pull`, `turn` | Knocks back, drags forward, swaps your rows | Guard, nail, move back |
| `pull` with `lock` | Drags a back piece forward and nails it there for 1 or 2 turns: it can act, but not change row (*Nailed*) | Guard for it, break the one that does it first |
| `all` | Everybody, wherever they stand. Its own icon; every elite and boss has one | Guard for all, kill it sooner |

**Pointing.** At a figure: its passive, buffs and debuffs. At a sign over it: that intent, with the statuses it brings in full. An intent says what, how hard and with what,
**never whom**. Two exceptions show it on the table instead: the Old Doll's string and the row the Lighthouse lights.

**How an encounter is made,** after Slay the Spire: each asks one question (its `tag`); there are roles (somebody in the way, somebody dangerous behind, somebody who makes
the others worse); those with a set-up always open with it (`open`), so that the first turn can be learnt; easy ones come first on a board; the same one never twice in a run.
A protector with nobody left to protect gets angry, like the Centurion; a blow that can be stopped by hurting it enough and a ward that eats a hit are from the second game.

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
8. **Nothing coarse in close-up.** What the camera goes near is bevelled or turned with 60 and more segments, with a baked relief or a real material (`src/make.js`, `src/box.js`).
9. Black bars, captions under the picture, **no buttons**. It runs by itself; click or Space goes to the next shot, Esc skips it all. Nothing in the game has to be held down.
   On fast skipping nothing may be left half done.

| # | Shot | Line |
|---|---|---|
| 1 | Black, rain. A match; the lantern's wick takes. Close, the glass is wet on one side | The storm caught the four of us halfway home. |
| 2 | From inside, rain running down the window, the street lamp behind it. Slow drift. Lightning: the bare tree | The house at the end of Alder Lane has been empty since its owner went missing. It was only until the rain stopped. |
| 3 | The carved box on the bare table: low past the nails that shut it, lying bent where they were dropped, then up over its lid | They'd only left one thing. Somebody had nailed it shut. Somebody had taken the nails out again. |
| 4 | The lid is lifted away from the camera. Inside of it: names, scratched, sixty of them, in many hands. The camera goes along them | INES (heard) There are names inside the lid. |
| 5 | The last lines are empty. A hand's shadow falls on them | TOBIAS (heard) So we add ours. |
| 6 | First time wide: the table from your chair, the three of them, the board being laid down. Held still | |
| 7 | Ines, close, three quarters, her eyes on the board | People don't nail a thing shut for nothing. |
| 8 | Tobias, over Ines's shoulder. He doesn't look up | It's a board game. |
| 9 | Wren, close, looking from one to the other. Says nothing. Thunder | |
| 10 | Insert: chair legs scrape back. Cut on it: Ines's shape crosses the lamp and the room goes dark for a moment | INES I'd rather get wet. I'm going home. |
| 11 | The hall from the table: the doorway, her silhouette in lightning, once. Next flash: nobody | |
| 12 | Wren, listening. Steps, a stop. The handle, tried, tried harder | INES (far) Who locked the door? |
| 13 | Insert, the hall: the door handle going up and down by itself in the dark | |
| 14 | Tobias's hand comes down over the die, closes and lifts it off the table | |
| 15 | Tobias, close, shaking the die in his hand beside his face | TOBIAS One go. Then we'll see her home. |
| 16 | Wren's face; behind her, out of focus, the tall chair | INES (far) Don't. Tobias, don't— |
| 17 | Level with the board, close: the die lands, comes towards us, turns. The lamp sinks while it is still turning. It never shows its number | |
| 18 | Black. Something is pulled along the hall floor, slowly, towards you. Nothing. | `AFTER` |

About 100 seconds. Then on foot in the dark, as before: "Find the lantern." once. The lantern ticks and glows on the hall chest. Everyone is gone; from the front door four
lines run back over the floorboards. Back at the table: the hooded figure is on the first square and three pieces stand on the edge of the board.

The same film rules hold for ending A.

**Hints:** `HINTS`, each once ever, small, at the bottom, gone in five seconds. No markers, arrows, objective line or glow. If nothing has been
picked up after 90 seconds in the dark, the lantern ticks louder.

## Endings

| Ending | When |
|---|---|
| A. Buried | *Take them with you*, and none of the three you sat down with was given up. Who fell in a fight comes home limping |
| A, cold. Buried, and Counted | The same choice when you gave up one or two of them. The others stand apart, look at you and say what you did |
| B. Only You | You gave up all three: there is nobody left to take |
| C. Nothing Happened | You took Peace. You don't know whose pieces those were |
| D. Missing | You took Salvation. What a piece sees: the room from the board, a light a long way up, a hand coming down |
| E. Run Away | *Run away* through the side door in the hall, as soon as its key is found. Posters, and the same dream every night. The house can be played again afterwards |
| E, left. Right Back | *Leave them* at the last door |
| E, strange. Three Strangers | The Day You Met was given away: nobody can be taken, and the door only hints that something is forgotten. The posters are of nobody you know, and the people in the dream are just people |

"Given up" is anything you did yourself: blade, Mouth, altar, coat, grave, in any part of the game (`friends(run)`). The three are those you sat down with; if they weren't the Guard, the Wizard and
the Hunter, they take the free places. Without your Name every ending has one line more (`NAMELESS`). All but E come after The One Opposite and need her place card. Beating the Carver before
everything is found opens the front door, and behind it is the hall.

## Look

- **Air** (`src/air.js`): smoke that hangs in the light of whatever burns, and dark that gathers in corners and under things, both worked out from the
  depth of the picture. The hand lantern reaches only a few steps.
- **The moon** comes in at every window, lays the panes on the floor, and flares with lightning far away.
- **Every board has its light** (`mood.js`, `room`): warm in the wood, low and red in the parish, green and drowned in the deep, and on the last one hardly any. The last fight has only the moon (`clearing.js`): it stands behind her, so that shadows fall towards you and its light comes between the trunks.
- **The table is old** (`marks.js`): a square gothic one with a rim, open grain, knife cuts, rings of glasses. On your side is a tally in fives, a scratch for every game you have played up to the first that has an ending (`gamesPlayed`, at most 50, `TALLY`).
- Full resolution, light grain and vignette. One warm lamp with real shadows, cool rim, fog to black.
- **Boards:** four carved boards and four arenas (`assets/boards`: colour, normal, and AO/roughness/metal maps), raised frames, friezes and corner
  reliefs, a rope-edged trail with inlaid square tiles; small statues and trees standing on the empty places, more towards the end; the boss stands at the
  end from the first turn. The next act's board is turned over by hand.
- **Figures:** `assets/minis`, one GLB each, 1 high, feet at 0, painted per vertex (`_paint`: colour in rgb, crevice shade in a). Yours are all wood on a
  round turned base; enemies stone, clay, wood or paint on no base, elites and bosses on a dark disc. Role pieces have two nodes, `body` (extras: neck, r, h) and `head` (origin at the
  neck). Beheaded: dark red end grain at the cut.
- **Falling.** Only yours split, and bleed: wet red inside, a small pool that spreads under the halves. **Enemies shatter** (`src/shatter.js`): cracks run up from the
  base, then the figure bursts into thick shards of its own surface that fly, ring on the board, lie there for a moment and are gone. Stone is pale inside, painted plaster dark.
  Elites and bosses lose pieces first. No red anywhere.
- **UI:** icons first, IM Fell type. Plans float over the enemies, HP is a thin bar with a number, Guard a shield on the bar, statuses small icons with a number.
- **Buttons are pieces of the box.** *Buttons* (`.tagbtn`): a splintered strip of charred wood, torn at both ends, real grain, a bent nail at one side; the words cut into it and rubbed with bone.
  Pointed at: the cut glows like an ember from below, and one thin run of blood starts from the nail. Pressed: it gives, and knocks. Off: ash grey, split. The one that
  matters most on a screen is larger, with two nails. The title's are planks nailed over an opening, light behind the gaps.
  *Orders* (`.orb`): dark turned discs with an iron rim, the picture inlaid in bone, the number under it; chosen: red wax pressed into it; resting: sealed with a nail for each turn left.
  *Corner buttons:* the same discs, small. *Cards:* old stained vellum with burnt edges, darker than before, so that text stays above 4.5 : 1.
  Drawn once in code (canvas or SVG filters), stretched as border images; no two next to each other alike. The settings window belongs to the same family.
  Focus stays clearly visible, and hover effects stop with reduced motion.

### The menu

The game as somebody left it (`title.js`): the board, three pieces with their backs to you, one of them without its head, and the tall chair at the far
end of the table. The view drifts a little. Now and then it lightens, and at every second flash somebody is sitting in the chair, for as long as the light lasts.

### People

The figures were made for bright games. `grade()` in `people.js` takes most of the colour out of them, sinks the shadows, darkens whatever turns away and
lets grain show. Hands are never shown closing on something: an arm between the die and the light, then a face and the sound.

## Sound

**Music** starts with the first click or key, also while the game still loads: browsers allow no sound before that.

**The house is heard** (`haunt.js`): somebody crosses the floor above you and stops, a door closes far away, three knocks inside a wall, a step that
comes after your last one. The lantern sinks for a moment when they pass. At the table the same, much more rarely. Nothing rings, twinkles or shimmers.

**Lines** (`type` in `ui.js`): nobody speaks. A line, whoever says it, appears a syllable at a time and begins with up to four low croaks without words (`murmur` in
`audio.js`: eight sounds, never the same twice running, the last of a line the lowest); the rest comes in silence. Quieter while playing, and from another room. A click
shows the rest of the line, the next one goes on. Hints appear at once, without a sound.

Rain never stops while the game runs, it only gets nearer or duller. Over it lies one piece of music at a time (`audio.js`, `PIECES`): one for each
board, one for each act's fights, one for elites and one for each boss (slow and uneasy, without drums or big swells: only the last fight may be grand), and one each for the camp, the Pedlar, the blade, the events, the walk through the house, losing and the end. A piece that comes back goes
on where it was left. It is cut off dead when the blade falls and when the first die is thrown. Which file is which: `assets/CREDITS.md`.

## Controls

| Where | Input |
|---|---|
| Board | Click the die or Space: roll · K: knock · B, Tab or the case: pieces and what you carry · wheel: lean in and out |
| Fight | Drag a piece to a row, or click it (it lifts) and click a row · click it for its actions · click a target · 1–5 actions · Esc puts it down · X takes its order back · Space or the bell: they act · click while they act: faster · hover anything in the fight for what it does |
| Events, rewards, shops | Click what you want. Esc does nothing here, so nothing is left or skipped by accident; it only closes the box of pieces |
| On foot | WASD, mouse, E or click, Esc: free the mouse, then settings. The keys go by their place, not their letter (`src/feet.js`), so typing programs such as UniKey don't get in the way |
| Everywhere | Settings has full screen and the way back to the lab; there is no bar over the game |

## Code

| File | Job |
|---|---|
| `src/data.js`, `paths.js` | Numbers and text; the squares |
| `src/core.js` | Pure. Dice, seeded random numbers, who can use which skill |
| `src/lines.js` | Pure. What a skill says on its card, a line for each thing it does, and the words that can be pointed at |
| `src/fight.js` | Pure. Fights |
| `src/rules.js` | Pure. Run, board, squares, fx, economy |
| `src/meta.js` | Pure. What is kept between runs |
| `src/bot.js`, `dev/sim.mjs`, `dev/worth.mjs`, `dev/check.mjs` | Bot, balance, what each relic, skill and statue is worth, random play and save checks |
| `src/state.js` | Saving, key `save-v4` (a run from an older `VERSION` is dropped, what is kept between runs stays) |
| `src/world.js`, `minis.js`, `icons.js` | Renderer, rooms, lights; figures and boards; icons |
| `src/table.js`, `dice.js`, `field.js` | Path board; the die's physics; fight |
| `src/stage.js`, `sets.js`, `sets2.js`, `choices.js` | Sets on the table: light, blood, pieces, things to click; the sets; what each asks |
| `src/people.js`, `rain.js` | The friends: recorded motion plus looking, reaching, breathing; rain outside and on the glass |
| `src/house.js`, `feet.js`, `story.js`, `unease.js`, `audio.js`, `ui.js`, `main.js` | On foot; its keys; endings; director; sound; interface; flow |
| `src/film.js`, `opening.js`, `loss.js`, `title.js` | Shots, cuts and captions; the opening; the loss scene; the picture behind the menu |
| `src/make.js`, `box.js`, `things.js`, `keep.js` | Tools for turned, swept and cut shapes; the box, its nails, the doors; every relic, the Buttons, bell and candle; what you carry, on the table |
| `src/night.js`, `rooms.js`, `hall.js`, `oldroom.js`, `places.js`, `upstairs.js`, `attic.js`, `clues.js`, `goods.js`, `diary.js`, `leaf.js`, `window.js` | The house between games: flow, building rooms, the rooms, puzzles, found things, windows |
| `src/small.js`, `altar.js`, `telly.js`, `sets3.js`, `team.js` | The models of the small finds; the altar's hall; the television; more sets with the boxes and the chest; who stands where |
| `src/forest.js`, `girl.js`, `prints.js`, `mood.js` | The forest of ending A; the shadow; posters and photographs; what a boss does to your eyes |
| `src/stalk.js` | The later bosses on their own boards: the shadow from below, what it says and changes |
| `src/surgeon.js` | What happens when a part of you is taken on the tray |
| `src/pocket.js` | The consumables in their tray: laying them out, light, where they are |
| `src/ahead.js` | Where a throw leads: dots and rings on the board |
| `src/ghost.js` | The girl's figure, standing and seated: dress, hair, a head that turns slowly, arms she can raise |
| `src/reach.js` | How she strikes: the black under a piece, and the arms that come out of it |
| `src/clearing.js`, `her.js` | Where the last fight is: wood, water, moon, the shadows that move, its phases, the way in and out; the girl herself |
| `src/air.js`, `marks.js`, `haunt.js` | Smoke and corners; the old table top; what the house does round you, and moonlight |
| `src/blood.js`, `shatter.js`, `relics.js`, `skin.js` | Blood; enemies breaking apart; lifelike relics and their pictures; the look of buttons and cards |

## Balance targets

**What a fight should feel like,** after what the makers of Slay the Spire say about theirs: nobody falls out of the blue, and nobody stands about. Your pieces have about 1.7 times the HP
they had, enemies about 1.4 times. Every enemy does something on every turn, mostly a blow and one thing besides; the heavy blows are few, and are shown a turn before.

A careful bot (no feeding or selling, saw rarely), campaigns with the house searched between games: The last column is the last measurement (60 campaigns, after the girl was made harder; rows with "before": 60 campaigns, earlier).

| Measure | Target | Measured |
|---|---|---|
| Boss 1 beaten on run 1 | 25–40% | 35% |
| Won on run 1 | about 2% at most | 0% |
| Median run of the first win | 6–9 | 7 |
| Won with everything found | 20–25% (45–65% before the girl became the hardest fight) | 24% (1,500 runs) |
| The girl beaten, by a team that gets as far as her offer | about 30% | 31% |
| Lost to her: got her below half HP | most | 83% of all fights with her, lost or won |
| Same with a bot that feeds and takes from itself | first win 1–3 runs sooner | 6 |
| Bot that never uses skills | clearly worse | 37% of campaigns ever win |
| HP lost in a plain fight, by board | rises with every board, 12–24% | 11, 18, 17, 17% |
| HP lost to a boss, by board | | 28, 56, 70, 60% |
| Plain fights in which nothing of yours is hurt | under 10% | 3, 4, 6, 7% (15–35% before) |
| Plain fights over by turn 2 | under 5% | 4, 2, 2, 0% (21% before) |
| A piece with 60% of its HP or more falls within one turn | almost never | 0–2 in 100 plain fights, at most 4 against the last boss |
| Hardest blow, worst 5% of plain fights, of the piece's most HP | under half | 23, 39, 31, 48% (33–71% before) |
| Fights per act, with elite and boss | 7–8; act 4: 3–4 | 8, 8, 7; 4 |
| Turns of a plain fight, by board | 4–5; `hold` as written | 4.0, 4.5, 4.6, 4.8 |
| Turns of an elite, a boss | 5–8, 6–11 | 5–8, 6–11 |
| Skills learnt in a run that reaches act 3 | no target since every fight leaves a chest | 15 |
| Spread between encounters of one rung (HP lost) | the hardest at most 2.5 times the easiest | at most 2.2 |

## Where the v0.6 ideas come from

- Inscryption: a loss is an event with a person in it, and leaves something behind ([overview](https://en.wikipedia.org/wiki/Inscryption), [the deathcard](https://inscryption.fandom.com/wiki/Deathcard)).
- Cutting on movement, in its first third, matching eyelines and staying on one side ([Videomaker](https://www.videomaker.com/article/c10/13536-cutting-on-action/), [Wikipedia](https://en.wikipedia.org/wiki/Continuity_editing)).
- Clip changes eased by weight, not the engine's straight line ([three.js forum](https://discourse.threejs.org/t/smooth-fading-between-animation-clips/10189)).
