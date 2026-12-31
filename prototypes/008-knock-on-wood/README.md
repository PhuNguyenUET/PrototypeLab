# 008 · Knock on Wood

**Status:** exploring · **Author:** AugustAurelien · **Started:** 2026-12-29

First-person horror board-game roguelite. Four teenagers are caught in a storm and shelter in an abandoned
house, where they find a nailed-up board game. One of them rolls. When you find the lantern the house is empty, and there are three wooden pieces
beside the board. The full design is in [DESIGN.md](DESIGN.md).

## Question

Can a long board-game roguelite make players **weigh power against what they do to their pieces**, and keep
them uneasy for hours **without a jumpscare or any gore**, when the game never says who the pieces are?

## What it does

- A filmed opening of 18 short shots (the box, the names in the lid, the first roll, a dark house), one small
  hint per new thing, then you are on your own: no markers and no objective line. Squares only show what they are once you have landed on one.
- Four acts, and a hidden fifth, on carved boards that are turned over in front of you, each with its own enemies, elites
  and boss. About 30 squares from start to boss (act 4 about 15), one die, one statue on
  the path, forks, and no empty square. An act is 7 or 8 fights.
- Events are not text. The board is taken away and something stands on the table: a guillotine, an altar at the end of a
  stone hall, a mouth in the wood, a grave, a television that films you from behind, a witch with four bottles. Nine of them, each for one thing.
  Rewards and prices are both high, and some don't let you back out. One lets you choose how hard the next fight is.
- Fights on a second board. Drag pieces between your two rows, or click one and choose Attack, Guard or a
  skill, then ring the bell and throw one die that counts for all of them: they act in the order you chose, and the enemies after them. You see what the
  enemies plan, not whom they mean.
- No encounter comes twice in a run, and some have a rule of their own: waves, hold out, twins, a captive, the
  dark. Twelve enemies change how you play, such as an angel that only moves while nobody aims at it.
- Fights pay Buttons: they drop onto stacks beside the board, and leave them when you pay. Every fight you win leaves a chest: a new skill, something added to an old one, or a better Attack. Elites leave a better one.
  Some pieces learn only melee skills, some only ranged ones, some both.
  No skill can be used two turns running, and strong ones such as heals need a long rest that goes on from one fight to the next.
- Lines of moving dots show what each order does: red attacks, green heals, blue helps, purple weakens. Fights with a goal of their own say it at the top left, with the number of waves.
- Swords can't get past a front row; bows and magic can. Enemies shield each other, grow stronger, ward off a blow, draw back for heavy ones you can stop, and push or drag your pieces.
  Point at a figure for its passive and statuses, at a sign over it for what it means to do. Enemies break apart, only your own pieces bleed.
- One life: when every piece has fallen the game is lost. Up to three fight; spare ones wait on the shelf. A gap stays open until a camp or a laid table lets you say who stands where.
- Up to three consumables can be carried and used in a fight before the bell. Bosses lay out three relics of their own, and you take one.
- The bosses of the later boards don't wait: their shadow comes up over the board, very large, and something is different in the next fight.
- The dead can be called back once each, at a grave or an altar. They come back stronger in one way and worse in another.
- Eighteen statues to play with. You choose three of the first six to bring. Eleven more stand somewhere in the house, the strongest behind late rooms and wins; once found, they turn up on the boards.
- Lay a piece under the blade: it loses its head and all it knew, and goes on with one of three others. Feed a piece to the Mouth for what it carried. Give up your
  own eye. Something keeps count, and only the ending shows it.
- Losing is quick: a thread of blood, your hands before your eyes, and dark. Win or lose, you wake by the front door, and **the house has
  changed**: a longer hall, a room on its ceiling, a flooded cellar. What you find there is kept for good: statues, small advantages, keys, clues, and torn pages of the last owner's diary.
- No skill tree and no shop between games. Rooms, keys, drawers and puzzles open each other over many games, and only then is there a last
  board, eight squares long, with somebody else at the end of it. Beating her once isn't enough: the house opens its attic, and she only
  offers you a way out once you know her name. Five endings, two of them in darker versions, depending on what you gave up and whom you take along.
- Texts change with what you did to the pieces in earlier games. Somebody's shadow sits in the empty chair.
- Every boss breaks a rule of its own, and pays for it if you play round it. The one at the end takes the strings of your pieces, borrows them, and turns a turn backwards.
- The last fight leaves the table: a clearing by black water under a moon that is too near, where the shadows move and nothing that throws them does.
- A piece of music for each board, boss and kind of room, over rain that never stops. Nobody speaks: a line appears a syllable at a time, and begins with a few low croaks without words.
- Smoke in the lamplight, the moon on the floors, a light of its own for every board, and somebody walking about upstairs.
- Every relic you carry stands on the table as the thing it is; point at one to read what it does. Relics last for one run. Heirlooms are found in the house and stay, such as a tooth that adds a d4, later a
  d6, to every attack.

## Success criteria

1. A new player gets from the first shot to the first roll with only "Find the lantern", and works out the
   fight from one hint.
2. The first run ends in act 1 or early act 2 for most players, and they want to try again. A careful player
   wins for the first time after about 6 to 9 runs.
3. Players hesitate over the blade, the Mouth and the tray, and some use them. They can describe an event by how
   it looked, not by what it said.
4. After a few runs someone suspects what the pieces are, without any text saying it.
5. Nothing makes a sudden loud noise or pops into view; there is blood but no gore.
6. A reload resumes at the last step with the same dice.
7. About 60 fps on an ordinary laptop in Chrome or Edge.

## Out of scope for this version

- Phones and touch, controller support, translations.
- Lip movement and faces. The friends move, but they are only seen in the opening and in the endings.
- Fine balance beyond what the bot can check.

## Stack

Plain ES modules and vendored three.js r185, no build step. Needs a local server or GitHub Pages
because modules and models cannot load from `file://`. Figures are CC0 and CC BY models from Sketchfab,
icons are from game-icons.net (CC BY 3.0), the music is by Kevin MacLeod (CC BY 4.0), other textures and sounds are CC0, the fonts are OFL; see [assets/CREDITS.md](assets/CREDITS.md).

## Saving

Progress auto-saves in this browser (`localStorage` key `prototype-lab:008-knock-on-wood:save-v4`),
so a reload or a closed tab picks up where the player left off. Nothing leaves the device. The run is
saved before each roll, with every order and throw in a fight and after each find in the house, together
with the random generator's state. Saving is off in `?capture` mode.

The ⚙ button opens **Settings**: full screen (remembered), the way back to the lab, volume, music, mouse sensitivity, reduced flicker, reduced view effects, and **Delete save**.

## How to run

Start a server in the lab root (`python -m http.server 8000`) and open
<http://localhost:8000/prototypes/008-knock-on-wood/>. Add `?dev` for the developer panel, which
jumps to any board, fight, house visit or ending. `node dev/sim.mjs` runs the balance bot.

## Findings

- **v0.4 was played and reviewed.** The look of the board and the fights worked; events as text on cards didn't.
  v0.5 put them on the table as things. The same choices then need one line of text instead of a paragraph.
- **v0.5 was played and reviewed.** Fights felt the same and the way to the boss was too long, a throw for every
  piece was a chore, nobody understood why a 3 became a 9, every fight made you stronger, the friends still
  moved awkwardly, and losing was only a fade to black. v0.6 was the answer.
- **v0.6 was played and reviewed.** The board was too sparse, a die thrown before the orders had no weight, swapping
  heads at the blade cost nothing, the friends were too bright and their hands looked wrong, and the rain cut out.
- **v0.7 was played and reviewed.** Buying upgrades after a loss felt like an incremental game, one win showed the ending, and plain or coarse
  models broke the mood wherever the camera came close. v0.8 is the answer. **It has not been playtested from start to end yet.**
- **v0.8 was played in parts.** The scenes where something is given up were too bloody and too long, magic-sounding chimes broke the mood, holding a button down
  was a chore. They are short and dry now, and atmosphere comes from light, smoke and sound. Candles as extra lives were tried and taken out again: one life suits the game.
- One die a turn removes the chore and the confusing sums. Thrown after the bell it is also a risk: orders show a
  range, and all numbers settle at once when it lies still.
- Recorded motion looks awkward when it is watched for long. Short shots that cut on the movement hide that.
- Coarse models are mostly noticed at the outline. A finer mesh, or showing only a shadow, did more than better textures; outside the window,
  flat silhouettes fit better than anything realistic.
- **Fights used to be over before the enemies had done anything, or one blow took a piece.** Both had one cause: little HP and large numbers on both sides. Everything was measured and set again: pieces have about 1.7 times
  the HP, enemies act every turn, heavy blows are announced. Fights that end unhurt fell from 15–35% to 3–7%, and a piece in good health almost never falls within one turn. Whether it is also more fun has to be played.
- The balance bot (60 campaigns, careful player): first boss beaten on run 1 in 35%, first win on about run 7,
  12% health lost in a plain fight on the first board and 21% on the last, and with everything found it wins 24% of its games (55% before the girl became the hardest fight of all; it beats her in about 3 of 10 tries).
- **About half of all orders are still an Attack:** 60% before there were cards from chests, 55% with them, 52% since skills rest one turn less. A piece has no skill ready in 18% of its turns (28% before).
  Shorter rests alone don't change that much, so every statue now has an Attack of its own, with an effect that depends on who acts when and who is hit. Whether that makes fights feel different has to be played.
- **The walking keys failed next to UniKey.** In Telex it swaps W, A, S, D for ư, ă, á, đ, so presses were lost and a key could stay down for good. Keys are now read by their place.
- **Fights were slow because of pauses, not animation.** A turn with three orders took 15.9 seconds from the bell to the next turn; at 10.5 the attacks felt rushed when it was
  played, so most of the pauses are back (about 14 seconds), and a click still speeds it up.
- Speed on an Intel Iris Xe laptop at 1280x720: 57 to 60 fps at the title, on a board, in a fight and in the hall.

## Next steps

- Play it for several evenings. Is the house worth the walk after the fifth game, and can the puzzles be solved without help?
- Listen to the sound mix and to whether each piece of music fits its room. They were chosen by description,
  instruments and measured loudness, not by ear.
- Decide: keep, kill or fold into something else.
