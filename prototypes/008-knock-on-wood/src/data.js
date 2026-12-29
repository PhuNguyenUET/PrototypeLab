// Every number and every line of text. The rules around them are in DESIGN.md.
export const STORAGE_PREFIX = "prototype-lab:008-knock-on-wood:";
export const VERSION = 6;

// ---------------------------------------------------------------- the player's pieces
// Every value in a fight is one die (d6) plus a number. atk, guard: that number. far: can reach a covered back row.
// skill: the head's own skill. marks: how the piece looks after what was done to it in an earlier run.
// about: three stages, each a step nearer to something nobody says.
export const DIE = 6;
export const MIN_CD = 2;      // no skill is ever ready on the very next turn
export const HEAL_USES = 2;   // times a fight that each healing skill can be used
export const HEAL_CD = 4;     // and it rests at least this long, never less
export const LATE = 9, LATE_SHARP = 2; // from this turn the lamp burns down and every enemy gets Sharp
export const SHOE_TURNS = 3;  // turns on which the Wet Trainer works
export const ROLES = {
  guard:   { name: "The Guard", hp: 28, atk: 2, guard: 5, skill: "stand", relic: "headphones", starter: true, about: [
    "Both hands on the sword. It was told to wait here.", "Both hands on the sword, so you can't see them shake.",
    "There is something written under the base, very small. It says: please don't pick me."] },
  wizard:  { name: "The Wizard", hp: 18, atk: 3, guard: 2, far: true, skill: "kindle", relic: "cap", starter: true, about: [
    "One arm raised. It is about to do something clever.", "One arm raised, fingers open. It has just let go of something.",
    "Under the beard its mouth is open. It might be saying sorry."] },
  hunter:  { name: "The Hunter", hp: 21, atk: 4, guard: 2, far: true, skill: "mark", relic: "shoe", starter: true, about: [
    "Carved mid-step. It is on its way somewhere.", "It has been carved looking back over one shoulder.",
    "However you set it down, it ends up facing the front door."] },
  priest:  { name: "The Priest", hp: 19, atk: 1, guard: 3, skill: "bless", relic: "ticket", about: [
    "He has lost his place in the book.", "Every page has the same name on it.", "He isn't reading. He is holding it up so that he needn't look at you."] },
  brute:   { name: "The Brute", hp: 32, atk: 5, guard: 1, skill: "cleave", relic: "inhaler", about: [
    "Big, and not very pleased.", "There is a lot of armour, and not much in it.", "Somebody small, standing very straight."] },
  knight:  { name: "The Knight", hp: 25, atk: 4, guard: 4, skill: "riposte", relic: "tags", about: [
    "He has taken his helmet off to be polite.", "The helmet doesn't fit him. It was somebody else's turn before.", "He would like you to have the helmet now."] },
  gambler: { name: "The Gambler", hp: 20, atk: 3, guard: 2, lucky: true, skill: "allIn", relic: "firstDie", about: [
    "A six counts twice. A one counts for nothing.", "He still thinks he can win it back.", "The suit is from 1974. So is the smile."] },
  soldier: { name: "The Soldier", hp: 22, atk: 3, guard: 3, far: true, skill: "volley", relic: "whistle", about: [
    "He is standing to attention. Nobody told him to stop.", "The rifle was carved later, by a different hand.", "Before the rifle he was holding a school bag."] },
  doctor:  { name: "The Doctor", hp: 20, atk: 2, guard: 3, far: true, skill: "dose", relic: "watch", about: [
    "The rats aren't afraid of it.", "You can hear breathing in the mask, if you hold it to your ear.", "It came to the house to look for the others."] },
  shield:  { name: "The Shieldbearer", hp: 26, atk: 3, guard: 6, skill: "phalanx", relic: "nightlight", about: [
    "It has been hit before, on the same place.", "There is a second, smaller figure carved behind the shield. You can only feel it.", "You can't feel it any more."] },
  you:     { name: "The One Who Played", hp: 24, atk: 4, guard: 4, far: true, skill: "echo", relic: "spareKey", hidden: true, about: [
    "You know this coat.", "It holds the light up to see who is there.", "It is you. It has been you every time."] },
};
export const STARTERS = ["guard", "wizard", "hunter"];
export const MARKED = { // shown instead of the description, in the run after
  fed: "There are tooth marks, all the way round.", head: "There's a thin line around the neck. Someone has tried to sand it smooth.",
  hurt: "There is a dent, exactly the size of your thumb.", died: "It has been glued. You didn't glue it.",
  left: "The date has been scratched into the base. The date you left.", kept: "It is standing a little nearer to you than you put it.",
};

// Loose heads, found or won. A head brings its attack, its reach and its skill.
export const HEADS = {
  skull:     { name: "Skull", atk: 3, far: true, skill: "rattle", text: "It has very good teeth. They were being looked after." },
  goatskull: { name: "Goat's Head", atk: 6, skill: "butt", text: "It is still turning to look at things." },
  deerskull: { name: "Deer's Head", atk: 3, far: true, skill: "startle", text: "It heard you a long time before you heard it." },
  dollhead:  { name: "Doll's Head", atk: 2, far: true, skill: "lullaby", text: "The eyes shut when you lay it down. Mostly." },
};
export const SAW_HP = 2; // max HP lost to the saw
export const BARE = { name: "Headless", atk: 0, skill: null };

// ---------------------------------------------------------------- skills
// target: enemy | enemyRow | ally (any piece) | none. A roll is die + base (+ the piece's attack bonus for dmg, guard bonus for guard).
// ops, in order: dmg (hits, all, drain) · guard · heal · st: a status · taunt · hide · shift · again · focus. to: target | self | all | row.
// n is a fixed amount, roll: true uses the roll. up: what Sharpening changes.
const up = (base, cd = 0) => ({ base, cd });
export const SKILLS = {
  // heads' own
  stand:   { name: "Stand Before", icon: "shield-wall", cd: 3, target: "none", base: 4, own: true, ops: [{ guard: "roll", to: "self" }, { taunt: 1 }], up: up(4), text: "Guard {v}. Takes every hit meant for the back row this turn." },
  kindle:  { name: "Kindle", icon: "fire", cd: 3, target: "enemyRow", base: 2, own: true, ops: [{ dmg: "roll", to: "row" }], up: up(3), text: "{v} to every enemy in a row." },
  mark:    { name: "Mark", icon: "target", cd: 3, target: "enemy", base: 2, own: true, ops: [{ dmg: "roll" }, { st: "cracked", n: 2 }], up: up(3), text: "{v} damage. Cracked 2." },
  bless:   { name: "Bless", icon: "heal", cd: 4, target: "ally", base: 3, own: true, ops: [{ heal: "roll", to: "target" }], up: up(3), text: "Heal {v}." },
  cleave:  { name: "Cleave", icon: "axe", cd: 3, target: "enemyRow", base: 4, own: true, close: true, ops: [{ dmg: "roll", to: "row" }], up: up(4), text: "{v} to every enemy in a row it can reach." },
  riposte: { name: "Riposte", icon: "thorns", cd: 3, target: "none", base: 3, own: true, ops: [{ guard: "roll", to: "self" }, { st: "thorns", n: 6, to: "self" }], up: up(3), text: "Guard {v}. Whoever hits it this turn takes 6." },
  allIn:   { name: "All In", icon: "die", cd: 3, target: "enemy", base: 0, own: true, ops: [{ dmg: "roll", times: 2 }], up: up(2), text: "Twice {v}." },
  volley:  { name: "Volley", icon: "arrows", cd: 4, target: "none", base: 3, own: true, ops: [{ dmg: "roll", to: "all" }], up: up(3), text: "{v} to every enemy." },
  dose:    { name: "Dose", icon: "rot", cd: 2, target: "enemy", base: 1, own: true, ops: [{ st: "rot", n: "roll" }], up: up(2), text: "Rot {v}." },
  phalanx: { name: "Phalanx", icon: "shields", cd: 3, target: "none", base: 1, own: true, ops: [{ guard: "roll", to: "all" }], up: up(3), text: "Guard {v} to every piece." },
  rattle:  { name: "Rattle", icon: "dull", cd: 3, target: "none", own: true, ops: [{ st: "dull", n: 1, to: "enemies" }], up: up(0, 1), text: "Every enemy: Dull 1." },
  butt:    { name: "Butt", icon: "held", cd: 4, target: "enemy", base: 4, own: true, close: true, ops: [{ dmg: "roll" }, { st: "held", n: 1 }], up: up(0, 1), text: "{v} damage. It loses its next move." },
  startle: { name: "Startle", icon: "hide", cd: 4, target: "ally", own: true, ops: [{ hide: 1, to: "target" }], up: up(0, 1), text: "A piece can't be hit this turn." },
  lullaby: { name: "Lullaby", icon: "sleep", cd: 3, target: "enemy", own: true, ops: [{ st: "dull", n: 2 }, { st: "cracked", n: 1 }], up: up(0, 1), text: "Dull 2. Cracked 1." },
  echo:    { name: "Again", icon: "again", cd: 4, target: "ally", own: true, ops: [{ again: 1 }], up: up(0, 1), text: "Another piece carries out its order twice this turn." },
  // learnt
  heavy:   { name: "Heavy Hand", icon: "hammer", cd: 2, target: "enemy", base: 7, close: true, ops: [{ dmg: "roll" }], up: up(4), text: "{v} damage." },
  twice:   { name: "Twice", icon: "claws", cd: 2, target: "enemy", base: 1, ops: [{ dmg: "roll", hits: 2 }], up: up(2), text: "{v} damage, twice." },
  sweep:   { name: "Sweep", icon: "axe", cd: 3, target: "enemyRow", base: 3, close: true, ops: [{ dmg: "roll", to: "row" }], up: up(3), text: "{v} to every enemy in a row it can reach." },
  pin:     { name: "Pin Down", icon: "held", cd: 5, target: "enemy", base: 0, rare: true, ops: [{ dmg: "roll" }, { st: "held", n: 1 }], up: up(0, 1), text: "{v} damage. It loses its next move." },
  pry:     { name: "Pry Open", icon: "cracked", cd: 3, target: "enemy", base: 1, ops: [{ dmg: "roll" }, { st: "cracked", n: 2 }], up: up(3), text: "{v} damage. Cracked 2." },
  rotting: { name: "Woodworm", icon: "rot", cd: 3, target: "enemy", base: 3, ops: [{ st: "rot", n: "roll" }], up: up(3), text: "Rot {v}." },
  damp:    { name: "Damp", icon: "rot", cd: 4, target: "none", rare: true, ops: [{ st: "rot", n: 5, to: "enemies" }], up: { ops: [{ st: "rot", n: 8, to: "enemies" }], text: "Every enemy: Rot 8." }, text: "Every enemy: Rot 5." },
  brace:   { name: "Brace", icon: "shield", cd: 2, target: "none", base: 8, ops: [{ guard: "roll", to: "self" }], up: up(5), text: "Guard {v}." },
  cover:   { name: "Cover", icon: "shield", cd: 2, target: "ally", base: 6, ops: [{ guard: "roll", to: "target" }], up: up(4), text: "Guard {v} to a piece." },
  shutters:{ name: "Close the Shutters", icon: "shields", cd: 4, target: "none", base: 3, ops: [{ guard: "roll", to: "all" }], up: up(3), text: "Guard {v} to every piece." },
  bandage: { name: "Bandage", icon: "heal", cd: 4, target: "ally", base: 3, ops: [{ heal: "roll", to: "target" }], up: up(3), text: "Heal {v}." },
  drink:   { name: "Drink Deep", icon: "drop", cd: 4, target: "enemy", base: 3, rare: true, ops: [{ dmg: "roll", drain: 0.5 }], up: up(4), text: "{v} damage. Heals itself half of what it dealt." },
  nettles: { name: "Nettles", icon: "thorns", cd: 3, target: "none", base: 2, ops: [{ guard: "roll", to: "self" }, { st: "thorns", n: 5, to: "self" }], up: up(4), text: "Guard {v}. Whoever hits it this turn takes 5." },
  whet:    { name: "Whet", icon: "sharp", cd: 4, target: "ally", rare: true, ops: [{ st: "sharp", n: 2, to: "target" }], up: { ops: [{ st: "sharp", n: 3, to: "target" }], text: "A piece: Sharp 3, for this fight." }, text: "A piece: Sharp 2, for this fight." },
  whisper: { name: "Whisper", icon: "dull", cd: 3, target: "enemy", ops: [{ st: "dull", n: 2 }], up: up(0, 1), text: "Dull 2." },
  under:   { name: "Under the Bed", icon: "hide", cd: 4, target: "none", base: 2, ops: [{ heal: "roll", to: "self" }, { hide: 1, to: "self" }], up: up(4), text: "Can't be hit this turn. Heals {v}." },
  drag:    { name: "Drag", icon: "shift", cd: 2, target: "enemy", base: 3, far: true, ops: [{ dmg: "roll" }, { shift: 1 }], up: up(3), text: "{v} damage. It changes row." },
  lastly:  { name: "Last Breath", icon: "skull", cd: 3, target: "enemy", base: 2, ops: [{ dmg: "roll", missing: 0.5 }], up: up(4), text: "{v} damage, and half of the HP it has lost." },
  bash:    { name: "Both Hands", icon: "shield-hit", cd: 2, target: "enemy", base: 2, close: true, ops: [{ dmg: "roll", ownGuard: 1 }], up: up(4), text: "{v} damage, and as much as its own Guard." },
  wait:    { name: "Hold Your Breath", icon: "focus", cd: 3, target: "none", base: 3, ops: [{ guard: "roll", to: "self" }, { focus: 1 }], up: up(3), text: "Guard {v}. Its next order counts twice." },
  finish:  { name: "Finish It", icon: "skull", cd: 3, target: "enemy", base: 5, rare: true, ops: [{ dmg: "roll", killReset: 1 }], up: up(4), text: "{v} damage. If it falls, its other skills are ready a turn sooner." },
};
export const SKILL_SLOTS = 3; // its own and two learnt
export const STATUS = {
  rot:     { name: "Rot", icon: "rot", text: "Loses this much at the end of its turn. Then one less." },
  cracked: { name: "Cracked", icon: "cracked", text: "Takes half as much again." },
  dull:    { name: "Dull", icon: "dull", text: "Its hits are a third weaker." },
  sharp:   { name: "Sharp", icon: "sharp", text: "Its hits do this much more." },
  thorns:  { name: "Thorns", icon: "thorns", text: "Whoever hits it takes this much." },
  held:    { name: "Held", icon: "held", text: "It can't move this turn." },
  hidden:  { name: "Hidden", icon: "hide", text: "It can't be hit." },
  focus:   { name: "Breath held", icon: "focus", text: "Its next order counts twice." },
  marked:  { name: "Counted", icon: "skull", text: "When it reaches nothing, so does the piece." },
};
export const CRACK = 1.5, DULL = 2 / 3, COVER = 0.5;

// ---------------------------------------------------------------- the other side
// Moves show an icon and the exact number, never who. k: strike(n, x times, far) all row(row, n) guard(n, all) sharp(n, all) mend(n, all)
// curse(st, n, all) hold call(id) wait sleep swallow turn set whittle doom crowd(n for each piece in your fuller row, on all).
// mend and sharp may be "others": all but itself. A move may be a list. ai: "cycle" or "mix" (never the same twice).
// model, h: figure (the id if not given) and height (board pieces are 1). kind: paint, on a dark disc. trait: see DESIGN.md, Traits.
const st = (n, o = {}) => ({ k: "strike", n, ...o }), g = (n, o = {}) => ({ k: "guard", n, ...o }), cu = (s, n, o = {}) => ({ k: "curse", st: s, n, ...o });
export const ENEMIES = {
  // I. The Wood
  hare:     { name: "Hare", hp: 23, row: "back", ai: "mix", trait: "bolts", h: 0.8, moves: [st(3, { x: 2 }), st(5, { far: true })], text: "Its eyes were done last. They didn't need doing." },
  boar:     { name: "Boar", hp: 38, row: "front", ai: "cycle", trait: "furious", h: 0.8, moves: [st(5), g(8), st(8)], text: "Somebody has polished its nose with their hand, over and over." },
  owl:      { name: "Owl", hp: 26, row: "back", ai: "mix", h: 0.85, moves: [st(5, { far: true }), cu("cracked", 2)], text: "It is hollow. It is warm." },
  sheep:    { name: "Sheep", hp: 30, row: "front", ai: "cycle", trait: "mourned", h: 0.7, moves: [g(6, { all: true }), st(4)], text: "It doesn't know. None of the others will tell it." },
  wolf:     { name: "Wolf", hp: 28, row: "front", ai: "mix", trait: "pack", h: 0.95, moves: [st(5), st(3, { x: 2 })], text: "It sits like a good dog." },
  effigy:   { name: "Clay Man", hp: 33, row: "back", ai: "cycle", h: 0.8, moves: [cu("rot", 3), st(5, { far: true })], text: "He was a present for a harvest. There was no harvest." },
  deer:     { name: "Deer", hp: 24, row: "back", ai: "cycle", h: 1.05, moves: [{ k: "wait" }, { k: "crowd", n: 3 }], text: "It has its head up. It hears something behind you." },
  hound:    { name: "The Hound", elite: true, hp: 119, row: "front", ai: "cycle", trait: "hatesTricks", h: 1.05, kind: "paint", moves: [st(8), st(4, { x: 2 }), cu("cracked", 2, { all: true })], text: "It isn't angry with you. It wants to see you do that again." },
  thinker:  { name: "The Sleeper", elite: true, hp: 142, row: "back", ai: "cycle", trait: "asleep", h: 1.15, kind: "paint", moves: [st(11, { far: true }), [cu("dull", 1, { all: true }), st(5, { far: true })], { k: "all", n: 6 }], text: "Please don't wake it. It is dreaming the rest of us." },
  antler:   { name: "The Gamekeeper", boss: true, head: "deerskull", hp: 136, row: "front", ai: "cycle", trait: "gamekeeper", h: 1.55, kind: "paint", moves: [{ k: "row", row: "front", n: 10 }, st(13, { far: true }), { k: "row", row: "back", n: 10 }, [g(14), { k: "sharp", n: 2 }]], text: "He counts them in at night. He counts them out." },
  // II. The Parish
  cat:      { name: "Cat", hp: 34, row: "back", ai: "mix", trait: "shy", h: 0.9, moves: [st(3, { x: 2, far: true }), st(6, { far: true })], text: "It has always just finished looking at you." },
  gargoyle: { name: "Gargoyle", hp: 46, row: "front", ai: "cycle", trait: "stone", h: 1.05, moves: [g(12), st(6), st(5, { x: 2 })], text: "The rain goes in at the back and comes out at the mouth. It hasn't rained in here." },
  nutcracker:{ name: "Nutcracker", hp: 30, row: "front", ai: "cycle", h: 0.95, moves: [{ k: "wait" }, st(19), g(8)], text: "It isn't nuts in there." },
  doll:     { name: "Doll", hp: 33, row: "back", ai: "mix", h: 0.85, moves: [cu("dull", 2), st(6, { far: true }), { k: "mend", n: 8, all: true }], text: "She was painted from life. You can tell by the hands." },
  carving:  { name: "Churchwarden", hp: 41, row: "back", ai: "cycle", h: 0.9, moves: [{ k: "sharp", n: 3, all: true }, st(6, { far: true }), g(9, { all: true })], text: "He has the keys. He has lost the door." },
  daughter: { name: "The Daughter", hp: 48, row: "back", ai: "cycle", trait: "alone", h: 1, kind: "paint", moves: [st(6, { far: true }), cu("cracked", 2, { all: true }), st(4, { x: 2, far: true })], text: "She is waiting for someone to say it wasn't her fault." },
  jackal:   { name: "Jackal", hp: 44, row: "front", ai: "mix", trait: "weakest", h: 0.95, moves: [st(8), st(4, { x: 2 })], text: "It keeps the scales. It keeps what's on them." },
  pugs:     { name: "Dog", hp: 31, row: "front", ai: "mix", trait: "pack", h: 0.65, moves: [st(6), g(8)], text: "Whoever it belonged to had it made life-size." },
  flagman:  { name: "The Bearer", elite: true, hp: 195, row: "front", ai: "cycle", trait: "again", h: 1.25, kind: "paint", moves: [st(3)], text: "Once for each step. You lost count, so he began again." },
  lady:     { name: "Our Lady", elite: true, hp: 173, row: "back", ai: "cycle", trait: "seesBack", h: 1.05, kind: "paint", moves: [st(7, { far: true }), [cu("rot", 4, { all: true })], st(4, { x: 2, far: true })], text: "She has never minded who was standing in front." },
  saint:    { name: "The Saint", boss: true, head: "dollhead", hp: 176, row: "front", ai: "cycle", trait: "halo", h: 1.55, kind: "paint", moves: [st(8, { far: true }), { k: "all", n: 4 }, [cu("dull", 2, { all: true }), g(16)], st(4, { x: 3, far: true })], text: "They took her face off to see what was making the light." },
  // III. The Deep
  horned:   { name: "Old Man", hp: 51, row: "back", ai: "cycle", h: 0.95, moves: [cu("rot", 6), st(10, { far: true }), { k: "mend", n: 14, all: true }], text: "He is praying, or he is cold." },
  tiki:     { name: "Idol", hp: 66, row: "front", ai: "cycle", h: 0.95, moves: [g(16, { all: true }), st(17), { k: "row", row: "front", n: 14 }], text: "It has shut its eyes, out of respect." },
  clayhorse:{ name: "Clay Horse", hp: 58, row: "front", ai: "mix", trait: "furious", h: 0.95, moves: [st(18), { k: "row", row: "front", n: 13 }, g(12)], text: "Made to be buried with someone. It was dug up. He wasn't there." },
  tang:     { name: "Lady-in-Waiting", hp: 44, row: "back", ai: "cycle", h: 0.95, moves: [{ k: "sharp", n: 4, all: true }, cu("dull", 2, { all: true }), st(13, { far: true })], text: "Her face has been worn away by people being fond of it." },
  highlander:{ name: "Skipper", hp: 50, row: "back", ai: "mix", h: 1, moves: [st(17, { far: true }), [cu("cracked", 2), st(9, { far: true })], g(12)], text: "He says there's room for one more. He says it every time." },
  owlpot:   { name: "Jar", hp: 46, row: "back", ai: "cycle", trait: "spills", h: 0.85, moves: [cu("rot", 4, { all: true }), g(10), st(8, { far: true })], text: "The lid is on. The lid has always been on. Something has been put in it since yesterday." },
  eagle:    { name: "Eagle", hp: 48, row: "front", ai: "cycle", h: 0.95, moves: [{ k: "hold" }, st(18), st(9, { x: 2 })], text: "It carried lambs. After that it carried whatever it was given." },
  lioness:  { name: "Seated Lioness", hp: 60, row: "front", ai: "cycle", h: 1.05, moves: [[{ k: "sharp", n: 3 }, st(9)], st(14)], text: "She was thirsty once. They dyed the beer red and hoped." },
  howl:     { name: "Bust", hp: 54, row: "back", ai: "mix", h: 0.95, moves: [{ k: "crowd", n: 6 }, st(16, { far: true })], text: "It was a portrait. The family were quite pleased with it." },
  urchin:   { name: "Little One", hp: 20, row: "front", minion: true, ai: "mix", h: 0.6, kind: "paint", moves: [st(8), cu("rot", 3)], text: "Mind it doesn't get cold." },
  weaver:   { name: "The Weaver", elite: true, hp: 175, row: "back", ai: "cycle", trait: "webs", h: 1.25, kind: "paint", moves: [st(13, { far: true }), [cu("rot", 7, { all: true })], st(7, { x: 2, far: true })], text: "She keeps one still while she talks to you. She has beautiful manners." },
  reaper:   { name: "The Ferryman", elite: true, hp: 208, row: "front", ai: "cycle", trait: "counts", h: 1.35, kind: "paint", moves: [st(10), { k: "row", row: "front", n: 10 }, st(14)], text: "He has picked. He isn't going to say when." },
  mouths:   { name: "The Choir", boss: true, head: "skull", hp: 279, row: "front", ai: "cycle", trait: "swallows", h: 1.45, kind: "paint", moves: [{ k: "swallow" }, st(7, { x: 2, far: true }), { k: "all", n: 8 }, [cu("cracked", 2, { all: true }), g(24)], st(5, { x: 4, far: true })], text: "All three of them know your name. They are only arguing about the tune." },
  // IV. The House
  midwife:  { name: "The Midwife", elite: true, hp: 231, row: "back", ai: "cycle", h: 1.05, kind: "paint", moves: [{ k: "call", id: "urchin" }, st(11, { far: true }), [{ k: "sharp", n: 3, all: true }, g(16, { all: true })]], text: "She delivered everybody in this street." },
  carver:   { name: "The Carver", boss: true, hp: 446, row: "back", ai: "cycle", trait: "carver", h: 1.35, kind: "paint", moves: [{ k: "set" }, [{ k: "whittle", n: 3 }, st(10, { far: true })], { k: "turn" }, { k: "all", n: 8 }, st(7, { x: 3, far: true })], text: "He only ever wanted somebody to play with." },
  // made for a fight each
  stump:    { name: "Stump", hp: 34, row: "back", ai: "cycle", trait: "nest", h: 0.45, moves: [{ k: "wait" }, { k: "call", id: "hare" }], text: "Somebody counted the rings. There are too few." },
  mushroom: { name: "Fairy Ring", hp: 30, row: "front", ai: "cycle", trait: "splits", h: 0.75, moves: [st(6), cu("rot", 2)], text: "Do not step inside it. You were told." },
  spore:    { name: "Little Ring", model: "mushroom", hp: 9, row: "front", minion: true, ai: "cycle", h: 0.4, moves: [st(4)], text: "It takes after its mother." },
  deadtree: { name: "Dead Tree", hp: 40, row: "back", ai: "cycle", trait: "fuse", h: 1.35, moves: [{ k: "all", n: 14 }], text: "It has been leaning for a hundred years. It is nearly ready." },
  hand:     { name: "Somebody's Hand", hp: 28, row: "front", ai: "cycle", trait: "thief", h: 0.55, finish: "paint", moves: [st(3, { x: 2 })], text: "It only wants to hold yours. Then it wants your pockets." },
  angel:    { name: "Angel", hp: 44, row: "front", ai: "cycle", trait: "watched", h: 1.2, moves: [st(16, { far: true })], text: "It was made for a grave. It has been looking for the right one." },
  coffin:   { name: "Coffin", model: "coffinbox", finish: "oak", hp: 40, row: "front", ai: "cycle", trait: "bulwark", h: 0.9, moves: [{ k: "wait" }, g(8, { all: true })], text: "Nobody is in it. It is very particular about that." },
  neighbour:{ name: "Neighbour", hp: 62, row: "front", ai: "cycle", trait: "mirror", h: 1.1, moves: [st(12, { far: true }), g(10), cu("cracked", 2)], text: "He only popped round. He has been popping round for some time." },
  olddoll:  { name: "Old Doll", hp: 34, row: "back", ai: "cycle", trait: "names", h: 0.9, finish: "paint", moves: [st(15, { far: true })], text: "She has a favourite. It changes, and not by much." },
  candles:  { name: "Candles", hp: 14, row: "back", ai: "cycle", trait: "tends", h: 0.75, finish: "paint", moves: [[{ k: "mend", n: 8, others: true }, { k: "sharp", n: 1, others: true }]], text: "Lit for somebody. Kept lit for everybody else." },
  drowned:  { name: "Drowned", hp: 22, row: "front", ai: "mix", trait: "drags", h: 1, finish: "paint", moves: [st(8), st(4, { x: 2 })], text: "He is still wet. It has been a long while." },
  well:     { name: "Well", hp: 40, row: "back", ai: "cycle", trait: "nest", h: 0.85, moves: [{ k: "call", id: "drowned" }, { k: "wait" }], text: "Drop a coin in. Wait. Keep waiting." },
  lighthouse: { name: "Lighthouse", hp: 46, row: "back", ai: "cycle", trait: "beam", h: 1.5, moves: [{ k: "row", row: "front", n: 16 }, { k: "row", row: "back", n: 16 }], text: "Nobody has trimmed the lamp. It doesn't care who it finds." },
};
export const TRAITS = { hatesTricks: 2, pack: 2, furious: 3, mourned: 3, alone: 5, spills: 5, sleepGuard: 12, sleepTurns: 3, stoneMax: 16, halo: 5, web: 1, doomTurns: 3, doomBreak: 34, swallowHurt: 9, swallowBreak: 38, fuse: 4, steal: 5, thiefTurns: 3, twinHp: 0.4 };
// the icon over the head of an enemy that has a rule of its own
export const TRAIT_ICON = { nest: "call", splits: "split", fuse: "clock", thief: "button", watched: "eye", bulwark: "shield-wall", mirror: "again", names: "thread", tends: "candle", drags: "shift", beam: "lamp" };

// ---------------------------------------------------------------- the boards
// k: how much tougher than usual the things of one encounter are, to keep fights of one rung alike
export const ACTS = [
  { key: "wood", hp: 0.85, dmg: 0.85, name: "The Wood", boss: "antler", elites: ["hound", "thinker"], scenery: ["oldtree", "stump", "mushroom", "well"], fog: 0x0b0d08, lamp: 0xffb066,
    fights: [
      { foes: ["hare", "owl"], rung: 1, tag: "trick", title: "It has only just seen you.", k: 1.25 },
      { foes: ["boar"], rung: 1, tag: "brute", title: "Something heavy.", k: 1.45 },
      { foes: ["wolf", "wolf"], rung: 1, tag: "swarm", title: "Two good dogs.", k: 0.95 },
      { foes: ["deadtree", "boar"], rung: 2, tag: "race", title: "It won't stand much longer.", k: 1.35 },
      { foes: ["stump", "hare"], rung: 2, tag: "support", title: "It keeps finding hares.", k: 1.4 },
      { foes: ["hand", "owl"], rung: 2, tag: "trick", title: "It only wants to hold yours.", k: 1.5 },
      { foes: ["sheep", "wolf", "effigy"], rung: 2, tag: "support", title: "None of the others will tell it.", k: 0.85 },
      { foes: ["wolf", "hare"], rung: 3, tag: "hold", title: "Until the candle is out.", rule: "hold", n: 5, more: ["wolf", "hare"], k: 0.95 },
      { foes: ["mushroom", "mushroom", "deer"], rung: 3, tag: "swarm", title: "Round and round.", k: 0.7 },
      { foes: ["wolf", "wolf"], rung: 3, tag: "swarm", title: "They hunt in shifts.", rule: "waves", waves: [["wolf", "wolf", "boar"]], k: 0.8 },
      { foes: ["owl", "deer", "effigy"], rung: 3, tag: "trick", title: "Who put the lamp out?", rule: "dark", k: 1.2 },
    ] },
  { key: "chapel", hp: 1.05, dmg: 1, name: "The Parish", boss: "saint", elites: ["flagman", "lady"], scenery: ["chapel", "angel", "grave1", "grave2", "grave3", "grave4", "coffin", "bench"], fog: 0x0f0a08, lamp: 0xffc890,
    fights: [
      { foes: ["angel", "cat"], rung: 1, tag: "trick", title: "Don't look away.", k: 1.15 },
      { foes: ["nutcracker", "candles"], rung: 1, tag: "race", title: "It isn't nuts in there.", k: 1.45 },
      { foes: ["neighbour"], rung: 1, tag: "trick", title: "Next door.", k: 1.1 },
      { foes: ["coffin", "doll", "cat"], rung: 2, tag: "support", title: "Nobody is in it." },
      { foes: ["olddoll", "jackal"], rung: 2, tag: "place", title: "She has picked.", k: 1.15 },
      { foes: ["gargoyle", "gargoyle"], rung: 2, tag: "trick", title: "They were made as a pair.", rule: "twins", k: 0.8 },
      { foes: ["pugs", "pugs"], rung: 2, tag: "swarm", title: "Whose dogs are these?", rule: "waves", waves: [["pugs", "jackal"]], k: 1.15 },
      { foes: ["carving", "pugs", "pugs"], rung: 3, tag: "trick", title: "It has one of yours.", rule: "captive" },
      { foes: ["angel", "angel", "candles", "cat"], rung: 3, tag: "trick", title: "Evensong.", k: 0.9 },
      { foes: ["nutcracker", "pugs"], rung: 3, tag: "hold", title: "Keep the door shut.", rule: "hold", n: 5, more: ["pugs", "nutcracker"], k: 1.05 },
      { foes: ["daughter", "coffin", "nutcracker"], rung: 3, tag: "race", title: "It wasn't her fault.", k: 0.7 },
    ] },
  { key: "deep", hp: 1.1, dmg: 1, name: "The Deep", boss: "mouths", elites: ["weaver", "reaper"], scenery: ["boat", "lighthouse", "drowned", "drowned"], fog: 0x05090a, lamp: 0xd8c8a0,
    fights: [
      { foes: ["lighthouse", "tang"], rung: 1, tag: "place", title: "The light comes round.", k: 1.45 },
      { foes: ["drowned", "drowned", "drowned"], rung: 1, tag: "swarm", title: "They came up with the net.", k: 1.25 },
      { foes: ["clayhorse", "owlpot"], rung: 1, tag: "brute", title: "Dug up twice.", k: 1.05 },
      { foes: ["well", "drowned"], rung: 2, tag: "support", title: "It is not empty.", k: 1.55 },
      { foes: ["highlander", "eagle"], rung: 2, tag: "trick", title: "They were on the same boat.", rule: "twins", k: 0.9 },
      { foes: ["drowned", "drowned"], rung: 2, tag: "swarm", title: "The tide is coming in.", rule: "waves", waves: [["drowned", "drowned", "tiki"]], k: 0.85 },
      { foes: ["lioness", "lioness"], rung: 2, tag: "brute", title: "She was thirsty once." },
      { foes: ["horned", "eagle"], rung: 3, tag: "trick", title: "It has one of yours, too.", rule: "captive" },
      { foes: ["howl", "lighthouse", "drowned"], rung: 3, tag: "place", title: "Somebody has let the lamp go out.", rule: "dark", k: 0.75 },
      { foes: ["drowned", "eagle"], rung: 3, tag: "hold", title: "Until the tide turns.", rule: "hold", n: 6, more: ["drowned", "eagle"], k: 0.95 },
      { foes: ["howl", "tang", "clayhorse"], rung: 3, tag: "support", title: "A family portrait.", k: 0.8 },
    ] },
  { key: "house", hp: 1.15, dmg: 1.05, name: "The House", boss: "carver", elites: ["midwife"], scenery: [], fog: 0x0a0605, lamp: 0xffa050,
    fights: [
      { foes: ["lioness", "lighthouse", "candles"], rung: 1, tag: "place", title: "Everybody is home.", k: 0.9 },
      { foes: ["hare", "drowned", "spore"], rung: 1, tag: "hold", title: "You left the door open.", rule: "hold", n: 5, more: ["urchin", "spore", "hare", "drowned"], k: 1.5 },
      { foes: ["angel", "neighbour", "olddoll"], rung: 1, tag: "trick", title: "They have met.", k: 0.9 },
      { foes: ["tiki", "howl"], rung: 1, tag: "support", title: "Somebody has kept your place.", rule: "captive", k: 0.8 },
    ] },
];
// A plain fight is one written encounter: the n-th on a board is drawn from rung min(n, 3), never one seen before in the run,
// never the same tag twice running. rule: waves (more come when a group falls) | hold (stand until turn n; more come) |
// twins | captive (one of yours, until the first foe has lost a third) | dark. What each does is in DESIGN.md.
// hp and dmg above scale every enemy of that board: its HP, and what its hits show.
// Acts 1 to 3: the share of squares that are fights, where the gates stand (parts of the way; everybody stops there once),
// and what else is on a board. Everything left over is an event.
// step: how many points of the carved trail lie between one square and the next, by board.
export const BOARD = { step: { wood: 3, chapel: 3, deep: 2, house: 2.8 }, fights: 0.4, gates: [1 / 5, 1 / 2], mouth: 1, pedlar: 1, saw2: 0.3, chair: 0.5, maxFights: 2, maxQuiet: 2 };
export const FIRST_SQUARES = ["fight", "event", "book", "fight"]; // the very first run, squares 1 to 4. The fourth is the first gate
export const CAMP_BEFORE = 3;   // the last camp stands this many squares from the end. Everybody stops there
export const KNOCKS = 3;        // free knocks on every board
export const CAMP_HEAL = 0.45, ACT_HEAL = 0.9;
export const MOUTH_HEAL = 0.2; // what the others get back when a piece goes into the Mouth, share of most HP
// Sitting closer to the fire: what it gives, and the chance that those who sit there keep the piece (by how often it has sat there before).
export const WARM = { atk: 2, max: 3, chance: [0, 0.25, 0.45, 0.6] };
export const PARTY_MAX = 3, SHELF_MAX = 3, ROW_SIZE = 3;
export const BUTTONS = { fight: [6, 10], elite: [14, 20], boss: [24, 30], skip: 4, tear: 16 };
export const PEDLAR = { keepsake: 45, rare: 70, skill: 22, head: 30, oil: 14, knock: 8, sell: 20 };
export const REWARD = { rare: 0.18 };
export const BOOK = { skills: 3 };
export const LAMP_USES = 3;

// Carvings: the plain rewards, made in one piece.
export const CARVE = {
  atk: { name: "A Keener Edge", icon: "sword", n: 2, text: "Attack +2" }, guard: { name: "A Thicker Coat", icon: "shield", n: 2, text: "Guard +2" }, hp: { name: "Heartwood", icon: "heart", n: 7, text: "+7 HP, now and at most" },
};

// ---------------------------------------------------------------- the ending keeps count. Nothing else shows this, and nothing in play depends on it
export const SANITY = { start: 100, act: -5, saw: -6, sawStarter: -10, lost: -4, lostStarter: -9, fed: -14, fedStarter: -26, sold: -10, soldStarter: -20, self: -12, camp: 2, refuse: 4, boss: 5, lowEnding: 30 };

// What each rule is, in one exact sentence, under its icon at the top. {n} is its number.
export const RULE_TEXT = {
  waves: { icon: "arrows", text: "When the last of them falls, the next come in. Groups still waiting: {n}." },
  hold: { icon: "candle", text: "Still be standing when turn {end} is over. Turns left: {n}." },
  twins: { icon: "thread", text: "If one of the pair falls and the other is still up after their turn, it rises at {n}% HP." },
  captive: { icon: "key", text: "One of yours is theirs until the keeper has lost {n} more HP." },
  dark: { icon: "lamp", text: "You only see what those you hit last turn mean to do. Plans you can see: {n}." },
};

// ---------------------------------------------------------------- relics: only ever taken for something
// The numbers behind the effects below.
export const RELIC_N = { headphones: 5, cap: 2, shoe: 2, eye: 1, name: 2, shadow: 1, day: 1, voice: 0.7 };
export const OMEN_BLOOD = 6;
export const RELICS = {
  headphones: { name: "A Pair of Headphones", icon: "headphones", effect: "Every piece starts a fight with 5 Guard", text: "The wire has been bitten through. Something is still playing." },
  cap:        { name: "A Baseball Cap", icon: "cap", effect: "Attack +2", text: "Still damp from the rain. That was hours ago." },
  shoe:       { name: "One Wet Trainer", icon: "shoe", effect: "Every piece heals 2 at the end of each of the first three turns", text: "It's still laced." },
  ticket:     { name: "A Bus Ticket, Return", icon: "ticket", effect: "Healing +4", text: "The return half hasn't been used." },
  inhaler:    { name: "An Inhaler", icon: "inhaler", effect: "The first Attack of each piece in a fight counts twice", text: "It says: one puff, twice a day. The name on it has been scratched out." },
  tags:       { name: "A Name Tape", icon: "tape", effect: "Enemies' hits do 2 less", text: "The kind that is sewn into a collar." },
  firstDie:   { name: "The First Die", icon: "die", effect: "Your die never shows a one", text: "Knucklebone. Somebody's." },
  whistle:    { name: "A Whistle on a String", icon: "whistle", effect: "Skills rest one turn less", text: "For emergencies." },
  watch:      { name: "A Watch, Stopped", icon: "clock", effect: "Every enemy starts a fight with 6 Rot", text: "Ten past four. The strap has been bitten." },
  nightlight: { name: "A Night Light", icon: "lamp", effect: "Hits on a covered back row do a quarter, not half", text: "She said that she would leave it on." },
  spareKey:   { name: "The Spare Key", icon: "key", effect: "The first order each turn is carried out twice", text: "You always wondered where you'd put it." },
  // your own
  eye:    { name: "Your Left Eye", self: true, icon: "eye", effect: "All your numbers +1", cost: "Half of what they mean to do is hidden from you", text: "It is still looking at you. It looks well." },
  finger: { name: "Your Little Finger", self: true, icon: "finger", effect: "Skills rest one turn less", cost: "No free knocks", text: "It taps when it thinks that you're asleep." },
  voice:  { name: "Your Voice", self: true, icon: "voice", effect: "Enemies hit a third weaker on their first turn", cost: "Nobody will throw dice with you", text: "It is in the jar. It has been calling for someone." },
  name:   { name: "Your Name", self: true, icon: "tape", effect: "+2 HP for every piece", cost: "You will be asked for it", text: "It suited you." },
  shadow: { name: "Your Shadow", self: true, icon: "shadow", effect: "Every enemy loses 1 when a fight starts", cost: "The coat won't deal with you", text: "It stayed at the table when you got up." },
  tooth:  { name: "Your Tooth", self: true, icon: "tooth", effect: "The first piece to fall in each fight is left with 1 HP", cost: "All healing −2", text: "The old kind. The kind you were paid for." },
  day:    { name: "The Day You Met", self: true, icon: "photo", effect: "One piece gets +1 on every number", cost: "You will not know which of them it was", text: "Sunshine. A wall. Somebody laughing, whoever it was." },
};

export const KEEPSAKES = {
  nail:     { name: "Bent Nail", icon: "nail", effect: "Attacks from the front row +2", text: "It was holding something shut." },
  stub:     { name: "Candle Stub", icon: "candle", effect: "Every piece heals 3 after a fight", text: "Still warm." },
  milk:     { name: "Milk Tooth", icon: "tooth", effect: "The first hit in each fight does nothing", text: "Not yours. You checked." },
  leg:      { name: "Chair Leg", icon: "leg", effect: "Guard +2", text: "Four chairs. Fifteen legs." },
  matchbox: { name: "Wet Matchbox", icon: "match", effect: "Enemies start fights with 3 Rot", text: "They light anyway." },
  glasses:  { name: "Someone's Glasses", icon: "glasses", effect: "On the first turn you see whom they mean", text: "Everything is slightly nearer." },
  button:   { name: "Button Eye", icon: "button", effect: "A piece alone in its row: Attack +3", text: "It goes on the left." },
  thread:   { name: "Red Thread", icon: "thread", effect: "Hits on a covered back row do 2 less", text: "Tied to your finger when you woke." },
  hinge:    { name: "Loose Hinge", icon: "hinge", effect: "A Held piece may still change row", text: "The door doesn't miss it." },
  key:      { name: "House Key", icon: "key", effect: "The lamp lasts one find longer", text: "It fits every lock but the front." },
  moth:     { name: "Dried Moth", icon: "moth", effect: "When a piece falls, the others are Sharp 3 for the fight", text: "It died facing the lamp." },
  straw:    { name: "Short Straw", icon: "straw", effect: "Two more free knocks on every board", text: "Everybody drew the same one." },
  splinter: { name: "Splinter", icon: "thorns", effect: "Every piece has Thorns 2", text: "Under the nail. It has a grain." },
  frame:    { name: "Empty Frame", icon: "photo", effect: "+4 HP for every piece", text: "The glass is fogged from inside." },
  spoon:    { name: "Cold Spoon", icon: "spoon", effect: "Healing +2", text: "It has been breathed on." },
  thimble:  { name: "Thimble", icon: "thimble", effect: "A piece at its last 5 HP takes half", text: "There is a fingertip's worth of dust in it." },
  ribbon:   { name: "School Ribbon", icon: "ribbon", effect: "While three pieces stand, all numbers +1", text: "Second place." },
  bell:     { name: "Servant's Bell", icon: "bell", effect: "The first skill in each fight rests one turn less", text: "It rings in a room you haven't found." },
  coin:     { name: "Coin from an Eyelid", icon: "coin", effect: "After an elite, choose 1 of 4 relics", text: "One of two." },
  photo:    { name: "Class Photograph", icon: "photo", effect: "Every piece starts a fight with 4 Guard", text: "Four faces have been scratched out. They're new scratches." },
  glove:    { name: "Left Glove", icon: "finger", effect: "When the die shows six, Attacks hit twice", text: "Small. Still curled." },
  chalk:    { name: "Stub of Chalk", icon: "chalk", effect: "Cracked lasts a turn longer", text: "Somebody was keeping count." },
  bill:     { name: "Unpaid Bill", icon: "ticket", effect: "The coat asks for a third less", text: "Made out to the house." },
  soap:     { name: "Bar of Soap", icon: "soap", effect: "Rot on your pieces does nothing", text: "One hair, not yours." },
  bookmark: { name: "Bookmark", icon: "ribbon", effect: "On the first turn, all numbers +2", text: "They stopped at a good part." },
  wedge:    { name: "Door Wedge", icon: "wedge", effect: "A quarter of unused Guard stays", text: "Teeth on one side." },
};

// ---------------------------------------------------------------- heirlooms: family things from the box. Earned, kept for ever, all of them work at once
export const HEIRLOOMS = {
  thimble:   { name: "The Thimble", icon: "thimble", levels: 1, effect: ["The first hit on each piece in a fight does 2 less"], text: "Your grandmother's. She pushed the needle through whatever it was." },
  spoon:     { name: "The Christening Spoon", icon: "spoon", levels: 1, effect: ["After every fight each standing piece heals 2"], text: "Your name is on it, and a date you weren't born on." },
  watch:     { name: "The Stopped Watch", icon: "clock", levels: 1, effect: ["The first skill used in each fight rests a turn less"], text: "He wound it every night. It never went." },
  milktooth: { name: "The Milk Tooth", icon: "tooth", levels: 2, effect: ["An extra d4 with every attack", "An extra d6 with every attack"], text: "Your mother kept all of yours. There is one too many." },
  knuckle:   { name: "The Knucklebone", icon: "die", levels: 2, effect: ["An extra d4 with every guard", "An extra d6 with every guard"], text: "It was your father's game. He always went first." },
  ring:      { name: "The Ring", icon: "coin", levels: 1, effect: ["Once a run, a piece that would fall stays at 1 HP"], text: "It was cut off somebody's finger to get it into the box." },
};
export const EXTRA_DIE = [0, 4, 6]; // by level
export const HEIR_N = { thimble: 2, spoon: 2 };
// What earns each level: counters kept in meta.milestones (elites beaten, runs finished, runs in which each boss fell, wins).
export const MILESTONES = [
  { id: "thimble", level: 1, any: { elites: 6, runs: 4 } },
  { id: "spoon", level: 1, any: { boss1: 1 } },
  { id: "watch", level: 1, any: { boss1: 2 } },
  { id: "milktooth", level: 1, any: { boss2: 1 } },
  { id: "knuckle", level: 1, any: { boss2: 2 } },
  { id: "milktooth", level: 2, any: { boss3: 1 } },
  { id: "knuckle", level: 2, any: { wins: 1 } },
  { id: "ring", level: 1, any: { wins: 1 } },
];

// ---------------------------------------------------------------- the doorframe: kept between runs
export const MARKS = { square: 1 / 4, elite: 4, boss: 10, page: 1, ending: 12 };
export const UPGRADES = {
  hp:      { name: "Harder Wood", effect: "+2 HP for every piece", costs: [3, 5, 8, 11], text: "They don't cry out as much." },
  atk:     { name: "Practice", effect: "Attack +1", costs: [5, 11], text: "It gets easier. That's what is wrong with it." },
  guard:   { name: "Flinching", effect: "Guard +1", costs: [4, 9], text: "They have learnt when to look away." },
  knock:   { name: "Sore Knuckles", effect: "One more free knock on every board", costs: [2, 5], text: "You've got the rhythm of it." },
  rest:    { name: "A Better Fire", effect: "Camps heal more", costs: [4, 7], text: "You didn't ask what it's burning." },
  skill:   { name: "Know the House", effect: "Start with a skill, 1 of 3", costs: [6], text: "You don't need the banister any more." },
  keep:    { name: "Something to Hold", effect: "Start with a relic, 1 of 2", costs: [8], text: "You were told to bring a toy." },
  pocket:  { name: "Deep Pockets", effect: "Start with 20 Buttons", costs: [3], text: "Off a coat. There was a coat." },
  lamp:    { name: "More Oil", effect: "The lamp lasts one find longer", costs: [4], text: "It is a very old house. It has given up a lot of oil." },
  choose:  { name: "A Second Look", effect: "Books lie open at one page more: 1 of 4 skills", costs: [6], text: "Look again." },
  soldier: { name: "The Soldier", effect: "Can be found", role: "soldier", costs: [3], text: "He was behind the skirting board." },
  gambler: { name: "The Gambler", effect: "Can be found", role: "gambler", costs: [3], text: "He was under the stairs, still smiling." },
  doctor:  { name: "The Doctor", effect: "Can be found", role: "doctor", costs: [4], text: "It let itself in." },
  shield:  { name: "The Shieldbearer", effect: "Can be found", role: "shield", costs: [4], text: "It was holding the cupboard shut." },
};
export const ALWAYS_FOUND = ["priest", "brute", "knight"]; // the rest after their upgrade; "you" after ending D
export const DEATHS = [
  "You died. That isn't the way out.", "The door only opens inwards. You are already in.", "You can't leave by dying. Others have tried it.",
  "They waited for you. They haven't anywhere else to be.", "It is still the same night.", "You remembered to wipe your feet this time.",
  "Nobody has missed you yet. It hasn't been long. Not outside.", "You knew which stair creaks.", "It's getting easier to come home.",
  "You are nearly part of the house.", "Dying again won't help. You could ask the one at the end of the table.", "There you are.",
];
export const GREET = { // one line at the start of a run, by the worst thing done in the last one
  none: "The pieces are back on the first square.", fed: "The pieces are back on the first square. One of them is standing with its back to you.",
  head: "The pieces are back on the first square. You count the heads.", left: "The pieces are back on the first square. They heard the door.",
  sold: "The pieces are back on the first square. There is chalk on one of them. It wasn't much.", died: "The pieces are back on the first square, in the same order.",
  kept: "The pieces are back on the first square. They had already turned round.",
};

// ---------------------------------------------------------------- events: each a set on the table with things to do by hand
// {placeholders} in a note are filled from the numbers of the act. sanity is never told.
export const EVENT_GAP = 1; // never the same event twice running
export const EVENTS = {
  circle: { name: "The Circle", text: "Chalk on the table, drawn in one go. Five candles. There is room in the middle.",
    give: { label: "Give one up", note: "The first is lost. The second learns its skill, +half its HP, Attack +{atk}, Guard +{guard}", atk: 3, guard: 3, share: 0.5, say: "The candles lean in. Then there is one, standing differently." },
    blood: { label: "Give it blood", note: "Loses {hurt}, and {max} most HP. A skill, 1 of {options}", hurt: 6, max: 3, options: 3, sanity: -4, say: "The chalk takes it up, all the way round." },
    leave: { label: "Step back", note: "Nothing is given", sanity: 4, say: "The candles go on waiting." } },
  tray: { name: "The Tray", text: "A tray and a white cloth. Instruments, laid out by size.",
    offers: 3, take: { note: "You lose it. {effect}. {cost}", say: "It doesn't hurt. You keep waiting for it to hurt." },
    cut: { label: "Cut one", note: "Loses {max} most HP. Sharpen a skill", max: 6, sanity: -5, say: "It holds very still for you." },
    leave: { label: "Cover it", note: "Nothing is taken", sanity: 4, say: "You put the cloth back. Something under it moves to its place." } },
  grave: { name: "The Small Grave", text: "A mound of earth on the table, and a spade that fits your hand.",
    dig: { label: "Dig", notes: ["{buttons} Buttons", "A loose head", "A relic, 1 of {options}"], risk: [0, 0.25, 0.45], riskNote: ". {p}%: something takes the spade", buttons: 14, options: 3,
      say: ["The earth is warm.", "Deeper. Something round.", "Somebody's things."], grab: "Something takes hold of the spade from below." },
    bury: { label: "Bury one", note: "{back}%: it comes back changed. {gone}%: it does not come back", gone: 0.2, sanity: -6,
      changes: [{ max: 8, atk: 2, say: "It comes up bigger than you buried it." }, { max: 6, guard: 3, say: "It comes up with the earth packed hard round it." }, { atk: 5, max: -6, say: "It comes up thin, and very sharp." }],
      lost: "You dig for a long time. The box of earth is empty." },
    leave: { label: "Leave it", note: "Put the spade down", sanity: 3, say: "You pat the earth flat. You don't know why." } },
  tree: { name: "The Dead Tree", text: "A dead tree stands in the board. Three bundles turn on their threads.",
    count: 3, piece: 0.05, hurt: 4, bite: 7, buttons: 20, options: 3,
    contents: ["keepsake", "head", "buttons", "skill", "carve", "bite"],
    shapes: { keepsake: ["small", "round"], head: ["round"], buttons: ["small", "round"], skill: ["long", "small"], carve: ["long"], bite: ["round", "long", "small"], piece: ["like"] },
    words: { round: "Something round", small: "Something small", long: "Something long", like: "About as big as one of yours" },
    got: { keepsake: "Something kept.", head: "A head, wrapped carefully.", buttons: "Buttons. A great many.", skill: "A page of instructions.", carve: "A little knife.", bite: "It was not empty.", piece: "It is one of them." },
    cut: { label: "Cut it down", free: "The first one is free", note: "Every piece on the board loses {hurt}" },
    leave: { label: "Leave them", note: "The tree keeps the rest", say: "They go on turning." } },
  dinner: { name: "The Laid Table", text: "Dolls at a laid table. One place is empty. There is a dish with a lid.",
    sit: { label: "Seat one", note: "It heals fully, +{max} most HP. The others lose {hurt}", max: 7, hurt: 5, say: "They move up to make room. They only feed the one." },
    all: { label: "Everyone eats", note: "All heal {heal}. The next fight, they have Sharp {sharp}", heal: 10, sharp: 2, say: "It is all very polite. Something is taking notes." },
    lid: { label: "Lift the lid", note: "A relic, 1 of {options}. Or a piece loses {hurt}", chance: 0.5, hurt: 6, options: 2, good: "Under the lid, something of yours. Nearly.", bad: "Under the lid, something that was not done." },
    leave: { label: "Excuse yourself", note: "Nobody eats", sanity: 4, say: "The dolls watch you all the way." } },
  scales: { name: "The Scales", text: "A pair of brass scales. One pan is already a little low.",
    blood: { label: "Weigh a piece", note: "Loses {max} most HP. A relic, 1 of {options}", max: 8, options: 3, sanity: -5, say: "A shaving comes off it, dark red. The pans are level." },
    head: { label: "Weigh a head", note: "{name} for a rare skill, 1 of {options}", options: 3, sanity: -3, say: "The head is heavier than you thought." },
    buttons: { label: "Weigh Buttons", note: "{cost} Buttons. Sharpen a skill", cost: 20, say: "The pan goes down without hurrying." },
    leave: { label: "Step away", note: "The scales stay as they are", say: "One pan is still a little low." } },
  tv: { name: "The Television", text: "The television switches itself on. It is showing this room, from behind you.",
    watch: { label: "Keep watching", notes: ["A skill, 1 of {options}", "Sharpen a skill", "A relic, 1 of {options}"], risk: [0, 0.35, 0.55], riskNote: ". {p}%: it has arrived", options: 3, hurt: 5, sanity: -4,
      say: ["Somebody on the screen shows you how.", "You lean closer. So does somebody.", "It is very near the back of your chair."], grab: "There is nobody behind you. All your pieces are marked." },
    off: { label: "Turn it off", note: "All heal {heal}", heal: 4, sanity: 4, say: "In the dark glass, somebody is a moment late to move." },
    leave: { label: "Look away", note: "It stays on", say: "You can still hear yourself breathing, from over there." } },
};

export const EVENT_WHY = { two: "You need two.", done: "Done already.", sharpen: "Nothing to sharpen.", skills: "There is nothing left to learn.", head: "You have no loose head.", buttons: "Not enough Buttons." };
export const CHAIR = {
  name: "Dice", text: "Something at the end of the table would like a game. Highest wins. It lets you go second.",
  stakes: [
    { label: "For Buttons", note: "Win 20 or lose 12", needs: 12, win: [{ buttons: 20 }], lose: [{ buttons: -12 }] },
    { label: "For blood", note: "A relic, or all lose 5", win: [{ keepsake: 3 }], lose: [{ hurtAll: 5 }] },
    { label: "For one of them", note: "A piece, carved twice, or you lose one", win: [{ piece: 2 }], lose: [{ lose: "sold", who: "random" }] },
    { label: "Not now", note: "", none: true }],
  win: "It pushes them across to you with one finger.", lose: "It gathers them in. It is very gentle with them.",
};
export const MOUTH = {
  intro: "A slot in the board, the width of a piece. It breathes out when you lean over it.", choose: "Which one?", hold: "Push",
  offers: { piece: { name: "A piece", note: "For what it was carrying. The others heal" }, head: { name: "A head", note: "The others: all rolls +2" }, nothing: { name: "Nothing", note: "It will still be hungry" } },
  rude: "It closes. You hear it swallow, out of habit.",
  fed: ["It goes in feet first.", "There is a pause. Something under the table swallows.", "The board is warm there for a while."],
};
export const PEDLAR_TEXT = { intro: "A coat and a tall hat, with a great many buttons missing.", greet: "“They come off so easily,” says the coat. “You've noticed that.”", sell: "It holds the piece up to the light. “This one still has some in it.”", bye: "“Mind the step.”", shut: "It looks at the floor behind you, where your shadow would be. It does up its buttons." };
export const PIECE_TEXT = { intro: "There is a piece lying face down.", take: "Pick it up", leave: "Leave it lying", left: "It doesn't make a sound. You'd almost rather it did.", full: "There is no room on the shelf. One would have to stay here.", shelf: "It stands beside the board and watches." };
export const CAMP_TEXT = { warm: "Sit closer", warmNote: "Attack +2, +3 HP", closer: ["It sits closer. Somebody shifts to make room.", "Its face is warm. They are talking to it, very low.", "It has stopped looking at you."], taken: "They have kept it. The fire is exactly as big as before.", intro: ["A small fire, in a saucer.", "Someone has left the fire in.", "There is a fire. There are four places round it."], rest: "Let them rest", restNote: "All heal", sharpen: "Sharpen", sharpenNote: "Improve a skill", swap: "Change places", swapNote: "The board and the shelf", rested: ["Nobody sleeps. They are all very good at pretending.", "One of them has moved closer to the fire. You didn't move it.", "It is quiet. You can hear all of you breathing."], sharpened: "It holds still. It watches the knife." };
export const SAW_TEXT = { intro: "A frame, a blade, and a clean cloth.", which: "Which one?", onto: "What goes on?", own: "Put its own head back", wait: "The blade can wait.", cut: "Let it fall",
  done: ["It bleeds a little. Wood does that.", "It didn't make a sound. It looked at you.", "You are getting quicker at this."], back: "It goes back on almost straight.", donor: "The other one is still standing. It hasn't noticed yet." };
export const BOOK_TEXT = { intro: "A book on a small stand, open. The candle beside it has only just been lit.", tear: "Tear the page out", tearNote: "For Buttons. The book doesn't mind, or says so." };
// Read once on landing, the first time only. A riddle, not a rule.
export const VERSES = {
  fight: "Something here has teeth, and sits quite still.", elite: "It was here before the board. The board was built round it.", event: "A door stands open. Doors do what they will.",
  camp: "Here you may stop. Here somebody has stopped.", book: "It has been left open for you. Somebody was reading ahead.", saw: "A head is only somewhere things are kept.", mouth: "It never asks for more than it can swallow.",
  pedlar: "He'll sell you anything you haven't missed.", chair: "One more would make it even. Sit with them.", boss: "Whichever way you came, it was to here.",
};

// ---------------------------------------------------------------- the house between boards
export const FINDS = {
  knife: { name: "A whittling knife", fx: [{ carve: 1 }] }, stone: { name: "A whetstone", fx: [{ sharpen: 1 }] }, oil: { name: "Linseed oil", fx: [{ heal: 12, who: "all" }] },
  keep: { name: "Something small", fx: [{ keepsake: 2 }] }, book: { name: "A book, face down", fx: [{ skill: 3 }] }, hat: { name: "A hat box", fx: [{ head: 1 }] }, purse: { name: "A purse", fx: [{ buttons: 25 }] },
};
export const VISITS = [["knife", "keep", "oil", "book", "purse"], ["stone", "oil", "hat", "knife", "purse", "book"], ["knife", "keep", "stone", "oil", "hat", "book"]];
export const PAGES = [ // the puzzles' pages. Clock, telephone, mirror
  "The pieces are supplied. You are not the first to supply them.", "Everybody leaves together. Or one leaves.", "If a player forgets who he is, the game will remember him."];
export const PUZZLES = { clock: { answer: [4, 10], reward: { knocks: 1 }, got: "One more free knock on every board, for good." }, phone: { answer: "241", reward: { hp: 1 }, got: "+1 HP for every piece, for good." }, mirror: { reward: { roll: 1 }, got: "All rolls +1 against whoever waits at the end of a board, for good." } };

// ---------------------------------------------------------------- story
export const SLIDES = {
  A: [
    { art: "door", text: "The front door was open. It was just a door." }, { art: "four", text: "Nobody talked about it. One of them held on to my sleeve the whole way." },
    { art: "dig", text: "We buried it in the field behind Alder Lane, as deep as we could dig." }, { art: "box", text: "There were still pieces in it. We'd put them all in the bottom, side by side. None of us wanted to be the one to say it." },
    { art: "field", text: "Wren said, “They'll be cold.” It was the first thing Wren had said all night." }],
  Achanged: "One of them is all right now. It just took a while to learn which house was home.",
  B: [
    { art: "door", text: "The front door was open. You didn't look at the table." }, { art: "street", text: "They asked you where the others were. You told them the truth. They asked you again." },
    { art: "chairs", text: "There were three empty desks until the summer. Then they moved the desks." }, { art: "box", text: "You're doing well. Everybody says so. You keep something in your coat pocket and you don't take it out." }],
  C: [
    { art: "door", text: "You put them down on the last square, all facing the same way. You said you'd be right back." }, { art: "street", text: "It gets easier not to think about. Then it gets hard to think about. Then there's nothing there." },
    { art: "house", text: "You have a house of your own now, and a boy who's nearly sixteen." }, { art: "box", text: "He found a game in the attic. He says it's got your name in it." }],
  D: [{ art: "dark", text: "It's quiet. You're standing on something smooth. You can't quite turn your head." }, { art: "hand", text: "There is a light, a long way up. There is a hand." }],
};
export const POSTER = { head: "MISSING", since: "Last seen Friday, during the storm.", names: ["TOBIAS, 16", "INES, 16", "WREN, 16", "YOU, 16"],
  body: "The house was locked from the inside. The lamp was still warm. Four chairs had been pulled out from the table.", foot: "Anyone with information is asked to knock." };
export const ENDINGS = { A: "Buried", B: "Only You", C: "Nothing Happened", D: "Missing" };
export const FINAL = {
  text: "That was the last square. The lamp is steady. Down the hall, very quietly, the front door has come open.",
  all: { label: "Take them with you", note: "" }, go: { label: "Go", note: "While it's open" }, leave: { label: "Leave them where they are", note: "You could forget this" },
  name: "“And who shall I say was here?” You open your mouth.",
  forgot: "There were three of them. You're almost sure it was three.",
  low: "You get up to go. The chair doesn't move. You look down, and there is no chair.",
};
/** The captions of the opening, in the order of its shots. far: heard from another room. */
export const OPENING = [
  { text: "We were sixteen, and there was nothing to do." }, { text: "There's a house at the end of Alder Lane that nobody has ever bought." },
  { text: "They'd only left one thing. The lid was nailed down." }, { who: "Ines", text: "There are names inside the lid." }, { who: "Tobias", text: "So we add ours." },
  { who: "Ines", text: "People don't nail a thing shut for nothing." }, { who: "Tobias", text: "It's a board game." }, { who: "Ines", text: "I'm going home." },
  { who: "Ines", text: "Who locked the door?", far: true }, { who: "Tobias", text: "One go. Then we'll see her home." }, { who: "Ines", text: "Don't. Tobias, don't—", far: true },
];
export const AFTER = ["Tobias?", "Ines?", "The rain has stopped. So has everything else."];
export const BELONGINGS = { tobias: "Tobias's jacket. The sleeves have been tied in a knot.", ines: "Her chair is still pulled out, the way she left it.", wren: "Wren's phone. It is ringing. It says it's you." };
export const DOOR_LINES = ["Locked. There isn't a keyhole on this side.", "It's warm. Something is leaning on it.", "You knock. Something knocks back, politely."];
export const DOOR_FLOOR = "Four lines in the floorboards, from the front door back to the parlour. There is a shoe.";

// The only hints there are. Each is shown once, ever, for a few seconds.
export const HINTS = { lantern: "Find the lantern.", sit: "Sit down.", roll: "Throw the die.", fight: "Drag them where you want them. Click one and tell it what to do.", bell: "Ring the bell.", house: "The lamp won't last. Look around.", marks: "There is something on the doorframe." };
export const RULES = ["1. Everybody plays.", "2. What it lands on, happens.", "3. If you don't like it, knock.", "4. The game is over when somebody goes home."];

export const TEXT = {
  title: "KNOCK ON WOOD", note: "Horror. Teenagers in danger. Blood and death, nothing graphic. No jumpscares.", headphones: "Wear headphones.", desktop: "This one needs a mouse and a keyboard.",
  rung: "The bell has rung.", captive: "It is held over there.", spent: "Not again in this fight.", lost: ["It splits down the middle. It is dark red inside.", "It falls over. It doesn't get up.", "Two halves. They don't quite match."], allGone: "There is nobody left on the board.",
  act: ["The board turns over. There is another side.", "The board turns over. There is another side to that, too.", "The board turns over. You know this room."], sitDown: "You should sit down.", swallowed: "It can still hear you.",
};
export const UI = { order: "Order", takeBack: "Take it back", twice: "Again", heirlooms: "Yours",
  roll: "Roll", knock: "Knock", bell: "Ring the bell", attack: "Attack", guard: "Guard", back: "Back", leave: "Leave it", skip: "Walk on", done: "Close", takeOne: "Take one", pieces: "Pieces", onBoard: "On the board", onShelf: "On the shelf", carried: "Carried",
  goOn: "Go on", pay: (n) => `${n}`, sold: "Gone", ready: "ready", inTurns: (n) => `${n}`, whichPiece: "Which one?", whichSkill: "Which skill?", replace: "It can only hold three. What does it forget?", again: "Again", cont: "Continue", begin: "Open the box", settings: "Settings",
  marks: (n) => `${n}`, unknown: "?", look: "Look", use: "Use", take: "Take", newGame: "Start over", eraseAsk: "Start over? Everything that was kept will be erased.", yes: "Erase it", no: "Keep it", earned: (n) => `Marks: ${n}`, loading: "Loading", noLoad: "It could not be loaded. It needs WebGL and a web server.", look2: "Look again",
};
export const HOUSE = {
  takeLantern: "Take the lantern", sit: "Sit down", door: "Try the front door", frame: "Look at the marks", leaveFrame: "Step back", chair: "Look at the chair", dig: "Dig", cover: "Cover it", setDown: "Set the box down",
  photo: "Look at the photograph", photoText: "This house. The hall clock in it says ten past four.", setClock: "Set the clock", hour: "Hour", minute: "Minute", caseOpens: "The case opens.",
  phone: "Use the telephone", tally: "Look at the scratches", tallyText: "Cut into the plaster: two strokes. A gap. Four. A gap. One.", coin: "Something drops into the coin tray.",
  mirror: "Look in the mirror", mirrorText: "In the glass, a rocking chair stands between the two beds. There isn't one.", stand: "Stand here", stood: "For a moment somebody rocks you.",
};
