# 008 · Knock on Wood

**Status:** exploring · **Author:** AugustAurelien · **Started:** 2026-12-29

First-person horror board-game roguelite. Four teenagers take a nailed-up board game home on the night of a
storm. One of them rolls. When you find the lantern the house is empty, and there are three wooden pieces
beside the board. The full design is in [DESIGN.md](DESIGN.md).

## Question

Can a long board-game roguelite make players **weigh power against what they do to their pieces**, and keep
them uneasy for hours **without a jumpscare or any gore**, when the game never says who the pieces are?

## What it does

- A short opening (slides, the first roll, a dark house), one small hint per new thing, then you are on your
  own: no markers and no objective line. Squares only show what they are once you have landed on one.
- Four acts on four carved boards that are turned over in front of you, each with its own enemies, elites
  and boss. One die, one statue on the path, forks, and no empty square: half of them are
  fights.
- Events are not text. The board is taken away and something stands on the table: a fire with statues round it,
  a guillotine, a chalk circle, a mouth in the wood, a grave, a television that films you from behind. Some of
  them leave something in the room for the rest of the run.
- Fights on a second board. Drag pieces between your two rows, or click one and choose Attack, Guard or a
  skill with a cooldown. Nothing happens until you ring the bell: then they act in the order you chose, each
  with its own throw, and the enemies after them. You see what the enemies plan, not whom they mean.
- You have no health: you lose when every piece on the board has fallen. Up to three fight; spare ones wait
  on the shelf and can be swapped in at camps.
- Take the head off a piece and give it another. Feed a piece to the Mouth for what it carried. Give up your
  own eye. Something keeps count, and only the ending shows it.
- Losing puts you back at the front door with marks to spend on the doorframe. Between acts you walk the
  house with a lamp that is burning down. Four endings.
- Relics last for one run. Heirlooms are earned over many runs and stay, such as a tooth that adds a d4, later a
  d6, to every attack.

## Success criteria

1. A new player gets from the first slide to the first roll with only "Find the lantern", and works out the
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

- Phones and touch, controller support, voice acting, translations.
- Lip movement and faces. The friends move, but they are only seen in the opening and in one ending.
- Fine balance beyond what the bot can check.

## Stack

Plain ES modules and vendored three.js r185, no build step. Needs a local server or GitHub Pages
because modules and models cannot load from `file://`. Figures are CC0 and CC BY models from Sketchfab,
icons are from game-icons.net (CC BY 3.0), other textures and sounds are CC0, the fonts are OFL; see [assets/CREDITS.md](assets/CREDITS.md).

## Saving

Progress auto-saves in this browser (`localStorage` key `prototype-lab:008-knock-on-wood:save-v4`),
so a reload or a closed tab picks up where the player left off. Nothing leaves the device. The run is
saved before each roll, at the start of each combat turn and after each find in the house, together
with the random generator's state. Saving is off in `?capture` mode.

The ⚙ button opens **Settings**: full screen (remembered), the way back to the lab, volume, mouse sensitivity, reduced flicker, reduced view effects, and **Delete save**.

## How to run

Start a server in the lab root (`python -m http.server 8000`) and open
<http://localhost:8000/prototypes/008-knock-on-wood/>. Add `?dev` for the developer panel, which
jumps to any board, fight, house visit or ending. `node dev/sim.mjs` runs the balance bot.

## Findings

- **v0.4 was played and reviewed.** The look of the board and the fights worked. The events didn't: text on cards had
  no weight next to a 3D table. The board felt empty (five rolls without a fight), the friends moved stiffly, the
  die had no impact and the rain looked painted. v0.5 is the answer to that list. **It has not been playtested yet.**
- Events as places cost no extra rules: the same choices, asked by things on the table instead of a list, need one
  line of text instead of a paragraph.
- The balance bot plays whole campaigns. A careful player clears about 19 squares and 12 fights an act, beats the
  first boss on run 1 about a third of the time, never wins on run 1, and wins first on about run 8.
- Heirlooms carry the progress between runs: with them turned off the same bot wins in about 1 campaign of 20.
- Cruelty is still the easier way: a bot that feeds pieces and gives up parts of itself wins first on about run 5.
- Skills matter: a bot that only attacks and guards wins first on about run 15, if at all.

## Next steps

- Play three or four runs. Does an act of about 12 fights drag, and which sets still surprise the third time?
- Listen to the sound mix; it has only been checked by code, not by ear.
- Decide: keep, kill or fold into something else.
