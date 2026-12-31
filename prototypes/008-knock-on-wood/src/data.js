// Every number and every line of text. The rules around them are in DESIGN.md.
export const STORAGE_PREFIX = "prototype-lab:008-knock-on-wood:";
export const VERSION = 8;

// ---------------------------------------------------------------- the player's pieces
// Every value in a fight is one die (d6) plus a number. atk, guard: that number. far: its blows reach anybody, from either row.
// post: what this statue does of its own when it stands in that row (null: in both).
// skill: the head's own skill. marks: how the piece looks after what was done to it in an earlier run.
// about: three stages, each a step nearer to something nobody says.
export const DIE = 6;
export const MIN_CD = 2;      // no skill is ever ready on the very next turn
export const LATE = 12, LATE_SHARP = 2; // from this turn the lamp burns down and every enemy gets Sharp
export const SHOE_TURNS = 3;  // turns on which the Wet Trainer works
/** hand: which of the learnt skills it can use, besides those that anybody can: "melee", "ranged" or "both". */
export const ROLES = {
  guard:   { name: "The Guard", hand: "melee", hp: 48, atk: 2, guard: 5, skill: "stand", relic: "headphones", post: { row: "front", icon: "shield-hit", name: "In the Way", text: "In the front row: your pieces behind it take 3 less damage from each hit." }, about: [
    "Both hands on the sword. It was told to wait here.", "Both hands on the sword, so you can't see them shake.",
    "There is something written under the base, very small. It says: please don't pick me."] },
  wizard:  { name: "The Wizard", hand: "ranged", hp: 32, atk: 3, guard: 2, far: true, skill: "kindle", relic: "cap", post: { row: "back", icon: "crowd", name: "Out of Harm", text: "In the back row: its attacks, Guard and skills get +1 for each piece in your front row." }, about: [
    "One arm raised. It is about to do something clever.", "One arm raised, fingers open. It has just let go of something.",
    "Under the beard its mouth is open. It might be saying sorry."] },
  hunter:  { name: "The Hunter", hand: "ranged", hp: 36, atk: 4, guard: 2, far: true, skill: "mark", relic: "shoe", post: { row: "back", icon: "arrow", name: "Long Shot", text: "In the back row: deals 3 more damage to enemies in their back row." }, about: [
    "Carved mid-step. It is on its way somewhere.", "It has been carved looking back over one shoulder.",
    "However you set it down, it ends up facing the front door."] },
  priest:  { name: "The Priest", hand: "both", hp: 38, atk: 1, guard: 4, skill: "bless", relic: "ticket", post: { row: "back", icon: "shield", name: "Prayers", text: "In the back row: at the start of each turn, the pieces in your front row gain 3 Guard." }, about: [
    "He has lost his place in the book.", "Every page has the same name on it.", "He isn't reading. He is holding it up so that he needn't look at you."] },
  brute:   { name: "The Brute", hand: "melee", hp: 60, atk: 5, guard: 1, skill: "cleave", relic: "inhaler", post: { row: "front", icon: "chair", name: "All Alone", text: "While it is alone in your front row: Attack +5." }, about: [
    "Big, and not very pleased.", "There is a lot of armour, and not much in it.", "Somebody small, standing very straight."] },
  knight:  { name: "The Knight", hand: "melee", hp: 43, atk: 4, guard: 4, skill: "riposte", relic: "tags", post: { row: "front", icon: "sword", name: "Charge", text: "On a turn in which it moves from the back row to the front row: Attack +5." }, about: [
    "He would take his helmet off to be polite, but it doesn't come off.", "The helmet doesn't fit him. It was somebody else's turn before.", "He would like you to have the helmet now."] },
  gambler: { name: "The Gambler", hand: "both", hp: 41, atk: 4, guard: 2, lucky: true, skill: "allIn", relic: "firstDie", post: { row: null, icon: "hide", name: "Quick Feet", text: "On a turn in which it changes row: the first hit on it misses." }, about: [
    "A six counts twice. A one counts for nothing.", "She still thinks she can win it back.", "The hat is from 1974. So is the smile."] },
  soldier: { name: "The Soldier", hand: "both", hp: 38, atk: 3, guard: 3, far: true, skill: "volley", relic: "whistle", post: { row: "front", icon: "sword", name: "Front Line", text: "In the front row: Attack +2." }, about: [
    "He is standing to attention. Nobody told him to stop.", "The rifle was carved later, by a different hand.", "Before the rifle he was holding a school bag."] },
  doctor:  { name: "The Doctor", hand: "ranged", hp: 35, atk: 2, guard: 3, far: true, skill: "dose", relic: "watch", post: { row: "back", icon: "drop", name: "Safe Distance", text: "In the back row: applies 2 more Rot." }, about: [
    "The rats aren't afraid of it.", "You can hear breathing in the mask, if you hold it to your ear.", "It came to the house to look for the others."] },
  shield:  { name: "The Shieldbearer", hand: "melee", hp: 45, atk: 3, guard: 6, skill: "phalanx", relic: "nightlight", post: { row: "front", icon: "shield-hit", name: "Second Figure", text: "In the front row: when it gains Guard, your pieces behind it gain half as much." }, about: [
    "It has been hit before, on the same place.", "There is a second, smaller figure carved behind the shield. You can only feel it.", "You can't feel it any more."] },
  mourner: { name: "The Mourner", hand: "both", hp: 43, atk: 3, guard: 3, skill: "keen", relic: "veil", post: { row: "back", icon: "drop", name: "Grief", text: "In the back row: the first time each turn that a piece in your front row loses HP, the Mourner gains 1 Sharp." }, about: [
    "It has its hand on its heart. It isn't sad for itself.", "It was carved for a church, to stand beside somebody. There are three empty places next to it.", "It has started on you already, to save time."] },
  spear:   { name: "The Spear Maiden", hand: "both", hp: 32, atk: 4, guard: 2, skill: "lunge", relic: "bobble", post: { row: null, icon: "heart", name: "Not Yet", text: "Once per fight: a hit that would kill it leaves it with 1 HP." }, about: [
    "She is standing on tiptoe, to see over the shield.", "The spear is a broom handle, if you look at the other end.", "Her hair has been tied back by somebody else. They were in a hurry."] },
  minstrel: { name: "The Minstrel", hand: "both", hp: 50, atk: 4, guard: 4, skill: "crack", relic: "organ", post: { row: null, icon: "clock", name: "Refrain", text: "Every third turn: its attacks, Guard and skills get +7." }, about: [
    "He knows one song. It has three lines.", "The third line is the one that everybody joins in with. Nobody has, for a while.", "He is still in tune. You wish that he weren't."] },
  // the great ones: they got nearly all the way. Found late, and never two of them in one game
  chieftain: { name: "The Chieftain", hand: "melee", hp: 58, atk: 4, guard: 5, great: true, skill: "rally", post: { row: "front", icon: "sharp", name: "Follow Me", text: "In the front row: your other pieces deal 3 more damage with each hit." }, about: [
    "He is looking over your shoulder, at the way out.", "He has carried the sword so long that there is a groove for it.", "He got as far as the last square. He went back for the others."] },
  abbess:  { name: "The Abbess", hand: "ranged", hp: 41, atk: 4, guard: 4, far: true, great: true, skill: "vigil", post: { row: "back", icon: "ward", name: "Night Watch", text: "In the back row: the first hit on your front row each turn deals half damage." }, about: [
    "Both her hands are on the sword. Neither of them has slept.", "There is writing on the blade. It is a list of who is still up.", "She has never once looked away. That was all she was asked to do."] },
  headsman: { name: "The Headsman", hand: "melee", hp: 52, atk: 7, guard: 2, great: true, skill: "reap", post: { row: null, icon: "skull", name: "Paid by the Head", text: "Each time an enemy dies: it heals 7 HP." }, about: [
    "He has one foot on the block, so that nobody else can use it.", "He took the axe over from somebody. It was only meant to be for one night.", "He could have put it down. The next one would have had to pick it up."] },
  monk:    { name: "The Monk", hand: "ranged", hp: 44, atk: 3, guard: 4, far: true, great: true, skill: "alms", post: { row: "back", icon: "thorns", name: "The Other Cheek", text: "In the back row: an enemy that hits a piece in your front row loses 4 HP." }, about: [
    "He is warm to the touch, on one side only.", "He stood in the middle of the board and wouldn't be moved. It had to go round him.", "He was the only one of them who offered."] },
  you:     { name: "The One Who Played", hand: "both", hp: 42, atk: 4, guard: 4, far: true, skill: "echo", relic: "spareKey", hidden: true, post: { row: null, icon: "swap", name: "Both Places", text: "Counts as being in both rows." }, about: [
    "You know this coat.", "It holds the light up to see who is there.", "It is you. It has been you every time."] },
};
export const STARTERS = ["guard", "wizard", "hunter"];
/** The six of whom three are brought to a game (chosen in the cabinet; the first game is STARTERS). Everybody else can only be met on the boards. */
export const BRING = [...STARTERS, "priest", "brute", "knight"];
/** How likely each is when a statue is met: one of the six that stayed behind, one that was found in the house, one of the great ones. */
export const MEET = { bring: 1, found: 4, great: 7 };
/** Who they are. Never said before an ending. Other statues that you sit down with take the places that are free. */
export const FRIEND = { guard: "tobias", wizard: "ines", hunter: "wren" };
export const MARKED = { // shown instead of the description, in the run after
  fed: "There are tooth marks, all the way round.", head: "There's a thin line around the neck. Someone has tried to sand it smooth.",
  hurt: "There is a dent, exactly the size of your thumb.", died: "It has been glued. You didn't glue it.",
  left: "The date has been scratched into the base. The date you left.", kept: "It is standing a little nearer to you than you put it.",
};

/** What was done to one of them last time, on its own card. Falls back to MARKED. */
export const SCARS = {
  guard: { fed: "Both hands on the sword, and there are teeth marks on the hands. It kept its place in the queue.", head: "The helmet has been put back on the wrong way round. It is still guarding what is behind you.", died: "It has been glued along the grain. It asks, very quietly, whether you got out." },
  wizard: { fed: "The beard is shorter than it was. Something has chewed it, not unkindly.", head: "One arm raised, feeling for the hat. It finds it. It finds the line underneath it as well.", died: "It was carved with its eyes open. They are closed now. The arm is still up." },
  hunter: { fed: "He looks back over one shoulder. There is less of the shoulder.", head: "He has been told to look where he is going. He can't, any more. Not since you turned it round.", died: "He nearly got to the front door. There are splinters under his nails, and they are oak." },
  priest: { fed: "The book is damp. A page has been torn out and swallowed. It had a name on it that wasn't yours yet.", head: "He goes on reading. The head is a little behind the words.", died: "He has written one more name on the page, over the others. It is in your handwriting." },
  brute: { fed: "Something got as far as the armour and then found out how small he was.", head: "The helmet rattles now. Somebody has put the head back in without fastening it.", died: "He stood very straight, right up to the end. He is waiting for somebody to say that he did." },
  knight: { fed: "He held out his hand, politely. It took the arm too.", head: "The helmet has been put back on for him. You remember what is in it.", died: "He thanks you for the turn. It is somebody else's now." },
  gambler: { fed: "Double or nothing, she said. It wasn't listening. It was eating.", head: "She has lost her head over a game. She'd like you to know that she laughed.", died: "She is still at the table. She says she feels it turning." },
  soldier: { fed: "There is a strap round his shoulder, bitten through. It never belonged to a rifle.", head: "He is standing to attention. Eyes front, somebody shouted. So they are, more or less.", died: "Somebody has put him back in the line. There is a school timetable in his pocket. Friday is crossed out." },
  doctor: { fed: "The mask came back empty. Then it breathed in.", head: "You have looked under the mask. You have decided not to have.", died: "It has treated itself. The stitches are neat. They go all the way round." },
  shield: { fed: "Only one of them came back. The shield is held higher than before.", head: "Both of them have the line round the neck: the one in front, and the small one you can only feel.", died: "It has been hit again, on the same place. This time it went through. It hasn't turned round to look." },
  mourner: { fed: "Its hand is wet. It has been crying for whatever ate it.", head: "It has driven one more nail into the helmet. That is all that is keeping the head there.", died: "It stood next to three empty places. It has moved up into one of them." },
  spear: { fed: "She held the shield up to the last. There are teeth marks on the inside of it.", head: "Her hair has been tied back again, a little lower down, to hide the line.", died: "She was still on tiptoe. She says that she could see the door from there." },
  minstrel: { fed: "It let him finish the song. It hummed along with the third line.", head: "The tune is the same. It comes from a little to the left of his mouth.", died: "He stopped after the second line. Everybody is waiting." },
  chieftain: { head: "He carries the sword a little lower, so as not to catch the line.", died: "He fell facing the way they had come. He was counting them." },
  abbess: { head: "She has been told to look away. She has found another way to look.", died: "The list on the blade has been scratched through. Your name is the only one that isn't." },
  headsman: { head: "He would have done it more neatly. He is too polite to say so.", died: "He has put the axe down. He asks you not to pick it up." },
  monk: { head: "He didn't mind. That was the worst of it.", died: "He asked whether it had been enough. You said yes. You had already sat down again." },
  you: { fed: "You remember it. You remember how patient you were.", head: "Your neck is stiff in the mornings.", died: "You always say you won't play again." },
};
/** After many games together: what it was before. One line each, shown last. */
export const KNOWN = {
  guard: "Under the base, in biro: Daniel, 1983. He told his sister to wait outside. She did.", wizard: "He knew one card trick. He was going to show the others when the lamp came back on.", hunter: "He ran every race the school had. Nobody told him that the hall gets longer.",
  priest: "She only read out what it said in the lid. She read it very well.", brute: "Everybody said he was the big one. He was fourteen.", knight: "Somebody made him a cardboard helmet, once. He was wearing it when they sat down.",
  gambler: "She bet the others that it was only a game. She is the only one who was ever paid.", soldier: "His mother still sets the table for him on Fridays. You have seen the house. The light is always on.", doctor: "It had plasters in its bag. It had thought of everything.",
  shield: "Two sisters. They asked if they could share a turn.", spear: "She stood at the door with a broom, and told the rest of them to get behind her.", minstrel: "He sang so that the little ones wouldn't hear the stairs.", chieftain: "He had got out. He was standing on the grass. He counted them, and went back in.",
  abbess: "She was somebody's big sister. She said that she would sit up until he was asleep.", headsman: "Somebody had to do it, the voice said, or nobody would get to go home. He put his hand up.", monk: "He said: take me, then. He said it very politely.", mourner: "It came to look for the other three. It found them. It hasn't found out what to do next.", you: "There is one more name in the lid. You keep forgetting to read it.",
};
/** Said when there are more of them in the box than there were. */

/** How a blow gets to them: [icon, name, text]. */
/** The two kinds of skill that not everybody can use: [icon, name, text] */
export const KINDS = { melee: ["sword", "Melee", "Only pieces that fight up close can learn it."], ranged: ["far", "Ranged", "Only pieces that fight from a distance can learn it."] };
/** The same from the piece's side. */
export const HANDS = { melee: ["sword", "Melee", "Can learn melee skills, and those that any piece can use."], ranged: ["far", "Ranged", "Can learn ranged skills, and those that any piece can use."], both: ["swap", "Melee and ranged", "Can learn every skill."] };
export const REACH = { near: ["sword", "Up close", "Their front row first."], far: ["far", "Ranged", "Reaches both rows."] };
/** The other kind of rest, wherever a skill that has it is shown: [icon, name, text]. */
/** What Guard is, wherever the word can be pointed at. */
export const GUARD = ["shield", "Guard", "Takes hits instead of its HP. Gone when the next turn begins."];
export const SLOW = ["slow", "Long rest", "A new fight doesn't make it ready. Only turns of fighting do, and nothing hurries it."];
/** What a row is worth to anybody who stands in it: blows from the front, Guard and healing from behind. */
export const ROW = { front: 2, back: 2 };
/** The numbers behind the posts above. */
export const POST = { guard: 3, wizard: 1, hunter: 3, priest: 3, brute: 5, knight: 5, soldier: 2, doctor: 2, mourner: 1, minstrel: 7, chieftain: 3, headsman: 7, monk: 4 };

// Strange heads, found, won or at the blade. A piece with one keeps its own Attack number and reach, and nothing else of its own: the head brings a way to strike, one of its skills, and one of STROKES.
// (atk and far are what a piece was given by one before that.)
export const HEADS = {
  skull:     { name: "Skull", atk: 3, far: true, skill: "rattle", skills: ["rattle", "gnash"], text: "It has very good teeth. They were being looked after." },
  goatskull: { name: "Goat's Head", atk: 6, skill: "butt", skills: ["butt", "trample"], text: "It is still turning to look at things." },
  deerskull: { name: "Deer's Head", atk: 3, far: true, skill: "startle", skills: ["startle", "ears"], text: "It heard you a long time before you heard it." },
  dollhead:  { name: "Doll's Head", atk: 2, far: true, skill: "lullaby", skills: ["lullaby", "blink"], text: "The eyes shut when you lay it down. Mostly." },
};
export const SAW_HEADS = 3; // strange heads to choose from at the blade; one in the case can make it more
export const BARE = { name: "Headless", atk: 0, skill: null };

// ---------------------------------------------------------------- skills
// A blow at one enemy goes the way its piece strikes: up close (their front row, while anybody stands in it) or from afar (anybody).
// close: always up close. far: always from afar, as is what does no damage or takes a whole row. strip: ends those statuses.
// target: enemy | enemyRow | ally (any piece) | none. A roll is die + base (+ the piece's attack bonus for dmg, guard bonus for guard).
// ops, in order: dmg (hits, all, drain) · guard · heal · st: a status · taunt · hide · shift · again · focus · step (it changes row itself) · trade (it changes places with the target). to: target | self | all | row | front | back.
// slow: a long rest. It is counted in turns of fighting, goes on from one fight to the next, and nothing makes it shorter. All healing is slow.
// missing (dmg: that part of the HP it has lost, most at the utmost).
// The rest are good by themselves and better in company, without asking for anybody: rotted (dmg: n more for each Rot on it), carry (dmg: what is left over
// from a kill goes on to another), spread (that part of its Rot for all the others), share (that part of its own Guard), topple (n damage to whoever else
// stands in its row), and the statuses steady (for the next order of a piece) and loose (for whoever hits it after this, this turn).
// n is a fixed amount, roll: true uses the roll. up: what Sharpening changes.
const up = (base, cd = 0) => ({ base, cd });
export const SKILLS = {
  // heads' own
  stand:   { name: "Stand Before", icon: "shield-wall", cd: 2, target: "none", base: 4, own: true, ops: [{ guard: "roll", to: "self" }, { taunt: 1 }], up: up(4) },
  kindle:  { name: "Kindle", icon: "fire", cd: 2, target: "enemyRow", base: 2, own: true, ops: [{ dmg: "roll", to: "row" }], up: up(3) },
  mark:    { name: "Mark", icon: "target", cd: 2, target: "enemy", base: 2, own: true, ops: [{ dmg: "roll" }, { st: "cracked", n: 2 }], up: up(3) },
  bless:   { name: "Bless", icon: "heal", slow: true, cd: 8, target: "ally", base: 9, own: true, ops: [{ heal: "roll", to: "target" }], up: up(6) },
  cleave:  { name: "Cleave", icon: "axe", cd: 2, target: "enemyRow", base: 4, own: true, close: true, ops: [{ dmg: "roll", to: "row" }], up: up(4) },
  riposte: { name: "Riposte", icon: "thorns", cd: 2, target: "none", base: 3, own: true, ops: [{ guard: "roll", to: "self" }, { st: "thorns", n: 6, to: "self" }], up: up(3) },
  allIn:   { name: "All In", icon: "die", cd: 2, target: "enemy", base: 0, own: true, ops: [{ dmg: "roll", times: 2 }], up: up(2) },
  volley:  { name: "Volley", icon: "arrows", cd: 3, target: "none", base: 3, own: true, ops: [{ dmg: "roll", to: "all" }], up: up(3) },
  dose:    { name: "Dose", icon: "rot", cd: 2, target: "enemy", base: 1, own: true, ops: [{ st: "rot", n: "roll" }], up: up(2) },
  phalanx: { name: "Phalanx", icon: "shields", cd: 2, target: "none", base: 1, own: true, ops: [{ guard: "roll", to: "all" }], up: up(3) },
  rattle:  { name: "Rattle", icon: "dull", cd: 2, target: "none", own: true, ops: [{ st: "dull", n: 1, to: "enemies" }], up: { ops: [{ st: "dull", n: 2, to: "enemies" }] } },
  butt:    { name: "Butt", icon: "held", cd: 3, target: "enemy", base: 4, own: true, close: true, ops: [{ dmg: "roll" }, { st: "held", n: 1 }], up: up(4) },
  startle: { name: "Startle", icon: "hide", cd: 3, target: "ally", own: true, ops: [{ hide: 1, to: "target" }], up: up(0, 1) },
  lullaby: { name: "Lullaby", icon: "sleep", cd: 2, target: "enemy", own: true, ops: [{ st: "dull", n: 2 }, { st: "cracked", n: 1 }], up: { ops: [{ st: "dull", n: 3 }, { st: "cracked", n: 2 }] } },
  gnash:   { name: "Gnash", icon: "tooth", cd: 3, target: "enemy", base: 1, own: true, ops: [{ dmg: "roll", hits: 2 }, { st: "cracked", n: 1 }], up: up(2) },
  trample: { name: "Trample", icon: "crowd", cd: 3, target: "enemyRow", base: 3, own: true, ops: [{ dmg: "roll", to: "row" }, { st: "sharp", n: 1, to: "self" }], up: up(3) },
  ears:    { name: "Ears Up", icon: "bell", cd: 3, target: "none", own: true, ops: [{ st: "steady", n: 3, to: "others" }, { hide: 1, to: "self" }], up: { ops: [{ st: "steady", n: 5, to: "others" }, { hide: 1, to: "self" }] } },
  blink:   { name: "Blink", icon: "eye", cd: 4, target: "ally", base: 2, own: true, ops: [{ guard: "roll", to: "target" }, { st: "ward", n: 1, to: "target" }], up: up(3) },
  echo:    { name: "Again", icon: "again", cd: 3, target: "ally", own: true, ops: [{ again: 1 }], up: up(0, 1) },
  keen:    { name: "Keen", icon: "shields", cd: 3, target: "none", base: 2, own: true, ops: [{ guard: "roll", to: "front" }, { st: "sharp", n: 1, to: "front" }], up: up(3) },
  lunge:   { name: "Lunge", icon: "far", cd: 2, target: "enemy", base: 3, own: true, far: true, ops: [{ dmg: "roll" }, { hide: 1, to: "self" }], up: up(4) },
  crack:   { name: "Sour Note", icon: "cracked", cd: 2, target: "enemy", base: 5, own: true, ops: [{ strip: ["wall", "ward"], bare: 1 }, { dmg: "roll" }], up: up(4) },
  rally:   { name: "Rally", icon: "sharp", slow: true, cd: 9, target: "none", own: true, ops: [{ st: "sharp", n: 2, to: "all" }, { guard: 4, to: "all" }], up: up(0, 1) },
  vigil:   { name: "Vigil", icon: "ward", slow: true, cd: 9, target: "none", own: true, ops: [{ st: "ward", n: 1, to: "all" }], up: up(0, 1) },
  reap:    { name: "Reap", icon: "axe", cd: 3, target: "enemyRow", base: 4, own: true, close: true, ops: [{ dmg: "roll", to: "row", reap: 2 }], up: up(4) },
  alms:    { name: "Alms", icon: "heal", slow: true, cd: 8, target: "none", base: 8, own: true, ops: [{ give: 8 }, { heal: "roll", to: "others" }], up: up(4) },
  // learnt
  heavy:   { name: "Heavy Hand", kind: "melee", icon: "hammer", cd: 2, target: "enemy", base: 8, close: true, ops: [{ dmg: "roll" }], up: up(4) },
  twice:   { name: "Twice", icon: "claws", cd: 2, target: "enemy", base: 1, ops: [{ dmg: "roll", hits: 2 }], up: up(2) },
  sweep:   { name: "Sweep", kind: "melee", icon: "axe", cd: 2, target: "enemyRow", base: 3, close: true, ops: [{ dmg: "roll", to: "row" }], up: up(3) },
  pin:     { name: "Pin Down", kind: "ranged", icon: "held", slow: true, cd: 8, target: "enemy", base: 0, rare: true, ops: [{ dmg: "roll" }, { st: "held", n: 1 }], up: up(0, 1) },
  pry:     { name: "Pry Open", icon: "cracked", cd: 2, target: "enemy", base: 1, ops: [{ strip: ["wall", "ward"] }, { dmg: "roll" }, { st: "cracked", n: 2 }], up: up(3) },
  rotting: { name: "Woodworm", icon: "rot", cd: 2, target: "enemy", base: 4, ops: [{ st: "rot", n: "roll" }], up: up(3) },
  damp:    { name: "Damp", icon: "rot", slow: true, cd: 8, target: "none", rare: true, ops: [{ st: "rot", n: 5, to: "enemies" }], up: { ops: [{ st: "rot", n: 8, to: "enemies" }] } },
  brace:   { name: "Brace", icon: "shield", cd: 2, target: "none", base: 8, ops: [{ guard: "roll", to: "self" }], up: up(5) },
  cover:   { name: "Cover", icon: "shield", cd: 2, target: "ally", base: 6, ops: [{ guard: "roll", to: "target" }], up: up(4) },
  shutters:{ name: "Close the Shutters", icon: "shields", cd: 3, target: "none", base: 3, ops: [{ guard: "roll", to: "all" }], up: up(3) },
  bandage: { name: "Bandage", icon: "heal", slow: true, cd: 9, target: "ally", base: 8, ops: [{ heal: "roll", to: "target" }], up: up(5) },
  drink:   { name: "Drink Deep", kind: "melee", icon: "drop", slow: true, cd: 8, target: "enemy", base: 6, rare: true, ops: [{ dmg: "roll", drain: 0.75 }], up: up(5) },
  nettles: { name: "Nettles", icon: "thorns", cd: 2, target: "none", base: 2, ops: [{ guard: "roll", to: "self" }, { st: "thorns", n: 5, to: "self" }], up: up(4) },
  whet:    { name: "Whet", icon: "sharp", cd: 3, target: "ally", rare: true, ops: [{ st: "sharp", n: 2, to: "target" }], up: { ops: [{ st: "sharp", n: 3, to: "target" }] } },
  whisper: { name: "Whisper", icon: "dull", cd: 2, target: "enemy", ops: [{ strip: ["sharp"] }, { st: "dull", n: 2 }], up: { ops: [{ strip: ["sharp"] }, { st: "dull", n: 3 }] } },
  under:   { name: "Under the Bed", icon: "hide", slow: true, cd: 8, target: "none", base: 6, ops: [{ heal: "roll", to: "self" }, { hide: 1, to: "self" }], up: up(4) },
  drag:    { name: "Drag", kind: "ranged", icon: "shift", cd: 2, target: "enemy", base: 3, far: true, ops: [{ dmg: "roll" }, { shift: 1 }], up: up(3) },
  lastly:  { name: "Last Breath", icon: "skull", cd: 2, target: "enemy", base: 4, ops: [{ dmg: "roll", missing: 0.25, most: 20 }], up: up(5) },
  bash:    { name: "Both Hands", kind: "melee", icon: "shield-hit", cd: 2, target: "enemy", base: 2, close: true, ops: [{ dmg: "roll", ownGuard: 1 }], up: up(4) },
  step:    { name: "In and Out", kind: "melee", icon: "shift", cd: 2, target: "enemy", base: 5, close: true, ops: [{ dmg: "roll" }, { step: 1 }], up: up(4) },
  trade:   { name: "Change Places", icon: "swap", cd: 2, target: "ally", base: 3, ops: [{ guard: "roll", to: "self" }, { guard: "roll", to: "target" }, { trade: 1 }], up: up(3) },
  line:    { name: "Hold the Line", icon: "shield-wall", cd: 2, target: "none", base: 4, ops: [{ guard: "roll", to: "front" }], up: up(4) },
  heads:   { name: "Over Their Heads", kind: "ranged", icon: "arrows", cd: 2, target: "none", base: 6, ops: [{ dmg: "roll", to: "back" }], up: up(4) },
  wait:    { name: "Hold Your Breath", icon: "focus", cd: 2, target: "none", base: 3, ops: [{ guard: "roll", to: "self" }, { focus: 1 }], up: up(3) },
  burst:   { name: "Break It Open", icon: "rot", cd: 3, target: "enemy", base: 3, ops: [{ dmg: "roll", rotted: 3 }, { strip: ["rot"] }], up: up(4) },
  creep:   { name: "Let It Spread", icon: "drop", cd: 3, target: "enemy", ops: [{ st: "rot", n: 4 }, { spread: 0.5 }], up: { ops: [{ st: "rot", n: 6 }, { spread: 0.5 }] } },
  coat:    { name: "Under One Coat", icon: "shields", cd: 3, target: "none", base: 4, ops: [{ guard: "roll", to: "self" }, { share: 0.5, to: "others" }], up: up(4) },
  steady:  { name: "Steady Hands", icon: "hand", cd: 2, target: "ally", base: 2, ops: [{ guard: "roll", to: "self" }, { st: "steady", n: 5, to: "target" }], up: { base: 2, ops: [{ guard: "roll", to: "self" }, { st: "steady", n: 7, to: "target" }] } },
  loosen:  { name: "Work It Loose", icon: "split", cd: 2, target: "enemy", base: 2, ops: [{ dmg: "roll" }, { st: "loose", n: 3 }], up: up(4) },
  topple:  { name: "Domino", icon: "shift", cd: 2, target: "enemy", base: 2, ops: [{ dmg: "roll" }, { shift: 1 }, { topple: 5 }], up: up(4) },
  briars:  { name: "Briars", icon: "thorns", cd: 3, target: "none", base: 1, ops: [{ guard: "roll", to: "front" }, { st: "thorns", n: 3, to: "front" }], up: up(3) },
  through: { name: "Carry Through", kind: "melee", icon: "axe", cd: 2, target: "enemy", base: 5, close: true, ops: [{ dmg: "roll", carry: 1 }], up: up(4) },
  finish:  { name: "Finish It", icon: "skull", cd: 2, target: "enemy", base: 7, rare: true, ops: [{ dmg: "roll", killSharp: 3 }], up: up(4) },
};
/**
 * What the plain Attack of a head does besides its damage: every statue has its own. It goes with the head, like the skill.
 * vs + n: more against one that has one of those (low: under half its HP). order + n: more if it acts last | first | after others (beat, up to max) | after an Attack (same).
 * self, weak, row: Guard for itself, for whoever has the least HP, for all in its row. splash: the others in that row. pierce: one behind. shots: the damage in so many parts.
 */
export const BASIC = {
  guard:     { name: "Parry", icon: "sword-all", self: 3, text: "Gains 3 Guard." },
  wizard:    { name: "Spark", icon: "match", splash: 2, text: "Deals 2 damage to the other enemies in that row." },
  hunter:    { name: "Second Arrow", icon: "arrows", vs: ["cracked"], n: 4, text: "Deals 4 more damage if the enemy has Cracked." },
  priest:    { name: "Candlelight", icon: "candle", weak: 3, text: "Your piece with the least HP gains 3 Guard." },
  brute:     { name: "Haymaker", icon: "hammer", order: "last", n: 5, text: "Deals 5 more damage if it is the last of your pieces to act." },
  knight:    { name: "En Garde", icon: "claws", thorns: 3, text: "Gains 3 Thorns." },
  gambler:   { name: "Sleight of Hand", icon: "button", buttons: 1, text: "If the enemy loses HP, you gain 1 Button." },
  soldier:   { name: "Two Rounds", icon: "split", shots: 2, text: "Hits twice, for half of the damage each." },
  doctor:    { name: "Needle", icon: "nail", st: ["rot", 2], text: "Applies 2 Rot." },
  shield:    { name: "Rim of the Shield", icon: "shield-wall", row: 2, text: "Your pieces in the same row gain 2 Guard." },
  mourner:   { name: "Counting Them", icon: "photo", grief: 3, text: "Deals 3 more damage for each of your pieces under half HP." },
  spear:     { name: "Straight Through", icon: "arrow", pierce: 3, text: "Also deals 3 damage to an enemy behind it." },
  minstrel:  { name: "On the Beat", icon: "bell", order: "beat", n: 2, max: 4, text: "Deals 2 more damage for each piece that acted before it this turn, up to 4." },
  chieftain: { name: "Here I Am", icon: "call", taunt: true, text: "Takes the hits meant for your back row this turn." },
  abbess:    { name: "Roll Call", icon: "voice", blunt: 1, self: 2, text: "Removes 1 Sharp from the enemy. Gains 2 Guard." },
  headsman:  { name: "Chop", icon: "saw", vs: ["low"], n: 4, text: "Deals 4 more damage if the enemy is under half HP." },
  monk:      { name: "Prayer Beads", icon: "thread", clean: 3, text: "Removes 3 Rot from each of your pieces." },
  you:       { name: "And Again", icon: "hand", order: "same", n: 4, text: "Deals 4 more damage if the order before it was also an Attack." },
  skull:     { name: "Chatter", icon: "tooth", vs: ["dull"], n: 4, text: "Deals 4 more damage if the enemy has Dull." },
  goatskull: { name: "Ram", icon: "shift", order: "moved", n: 4, text: "Deals 4 more damage if it changed row this turn." },
  deerskull: { name: "Bolt", icon: "skip", order: "first", n: 4, text: "Deals 4 more damage if it is the first of your pieces to act." },
  dollhead:  { name: "Stare", icon: "eye", vs: ["dull", "cracked"], n: 4, text: "Deals 4 more damage if the enemy has Dull or Cracked." },
  bare:      { name: "Attack", icon: "sword", text: "" },
};
/**
 * What only a head from the blade brings: another Attack or another Guard, each better than any that is carved. It goes with that head.
 * One of the two only. With another Guard comes the plain Attack of that head (BASIC); with another Attack, the Guard is the one that everybody has.
 * As in BASIC, and: sweep (the whole row takes it), part (of the damage in each of the shots), drain (that part of the lost HP heals it), keen (Sharp for itself).
 * guard: thorns, others (that part of it for all the others), stay (it lasts through the next turn), ward, wind (that part of it for its next order).
 */
export const STROKES = {
  sweep:    { name: "Clean Sweep", icon: "axe", sweep: true, text: "All enemies in that row take the same damage." },
  nails:    { name: "Three Nails", icon: "nail", shots: 3, part: 0.5, text: "Hits 3 times, for half of the damage each." },
  swallow:  { name: "Long Swallow", icon: "drop", drain: 0.5, text: "Heals this piece for half of the HP the enemy loses." },
  sentence: { name: "The Sentence", icon: "skull", vs: ["low"], n: 12, text: "Deals 12 more damage if the enemy is under half HP." },
  grind:    { name: "Grindstone", icon: "sharp", keen: 2, text: "Then it gains 2 Sharp." },
  wound:    { name: "Open Wound", icon: "cracked", st: ["cracked", 2], also: ["rot", 3], text: "Applies 2 Cracked and 3 Rot." },
  outward:  { name: "Nails Outward", icon: "thorns", guard: true, thorns: 7, text: "It also gains 7 Thorns." },
  roof:     { name: "One Roof", icon: "shield-wall", guard: true, others: 0.5, text: "Your other pieces gain half as much Guard." },
  weight:   { name: "Dead Weight", icon: "hold", guard: true, stay: true, text: "Its Guard stays for the next turn as well." },
  shut:     { name: "Shut Door", icon: "ward", guard: true, ward: 1, text: "It also gains 1 Ward." },
  windup:   { name: "Wound Up", icon: "clock", guard: true, wind: 0.6, text: "Its next order gets more than half of that Guard on top." },
};
/** What the television teaches besides skills: something a piece does by itself, always. One to a piece. start: on it when a fight begins. guard, thorns: at the start of every turn. kill: Sharp for a kill. heal: after a fight that was won. */
/** What is in the witch's bottles. no: what the piece can't do until it has fought on through that many fights. gift: what it gets then. */
export const BREWS = {
  tongue: { name: "For the Tongue", icon: "book", no: "skill", fights: 3, gift: { room: 1, options: 3 }, cant: "Can't use skills", why: "It can't use skills yet.", then: "Can hold 4 skills, and learns 1 of 3 new ones", done: "It has found its voice again. It isn't the only one in there." },
  skin:   { name: "For the Skin", icon: "shield", no: "guard", fights: 3, gift: { guard: 7 }, cant: "Can't gain Guard", why: "It can't gain Guard yet.", then: "Guard +7", done: "The wood has closed again, harder than it was." },
  hands:  { name: "For the Hands", icon: "sword", no: "attack", fights: 3, gift: { atk: 5 }, cant: "Can't use its Attack", why: "It can't use its Attack yet.", then: "Attack +5", done: "Its hands close. You can hear it from here." },
  blood:  { name: "For the Blood", icon: "heart", no: "heal", fights: 3, gift: { max: 16 }, cant: "Can't be healed", why: "", then: "+16 max HP", done: "It has had enough. It has had more than there was in the bottle." },
};
export const HABITS = {
  snow:    { name: "Snow", icon: "ward", start: { ward: 1 }, text: "Starts each fight with 1 Ward." },
  repeat:  { name: "Repeat", icon: "sharp", start: { sharp: 2 }, text: "Starts each fight with 2 Sharp." },
  testcard:{ name: "Test Card", icon: "shield", guard: 3, text: "Gains 3 Guard at the start of each turn." },
  static:  { name: "Static", icon: "thorns", thorns: 3, text: "Gains 3 Thorns at the start of each turn." },
  credits: { name: "Closing Credits", icon: "skull", kill: 1, text: "Each time it kills an enemy, it gains 1 Sharp." },
  signoff: { name: "Good Night", icon: "heart", heal: 5, text: "Heals 5 HP after each fight you win." },
};
/** Put on one skill of one piece, for good; one to a skill. on: the skills it fits (enemy: aimed at one of them, roll: it has a number, quick: it rests a while but not long). */
export const MODS = {
  splinters: { name: "Splinters", icon: "rot", on: "enemy", ops: [{ st: "rot", n: 4 }], text: "Also applies 4 Rot to the enemy." },
  hairline:  { name: "A Hairline Crack", icon: "cracked", on: "enemy", ops: [{ st: "cracked", n: 1 }], text: "Also applies 1 Cracked to the enemy." },
  crossbar:  { name: "A Crossbar", icon: "shield", on: "any", ops: [{ guard: 5, to: "self" }], text: "This piece also gains 5 Guard." },
  temper:    { name: "Bad Temper", icon: "sharp", on: "any", ops: [{ st: "sharp", n: 1, to: "self" }], text: "This piece also gains 1 Sharp." },
  lead:      { name: "Lead in the Base", icon: "hammer", on: "roll", base: 4, text: "The number of this skill is 4 higher." },
  linseed:   { name: "Linseed Oil", icon: "clock", on: "quick", cd: 1, text: "This skill rests 1 turn less." },
};
/** Put on the plain Attack of one piece, for good; one to a piece. st: left on whoever is hit. splash: the others in that row lose that much. */
export const EDGES = {
  barbs:   { name: "Barbs", icon: "rot", st: ["rot", 2], text: "Its Attack also applies 2 Rot." },
  notch:   { name: "A Notch", icon: "cracked", st: ["cracked", 1], text: "Its Attack also applies 1 Cracked." },
  follow:  { name: "Follow-through", icon: "axe", splash: 4, text: "Its Attack also deals 4 damage to the other enemies in that row." },
  elbow:   { name: "Elbows", icon: "shield", guard: 4, text: "When it attacks, it gains 4 Guard." },
  swing:   { name: "A Longer Arm", icon: "sword", atk: 3, text: "Attack +3." },
  worry:   { name: "Worrying at It", icon: "rot", rotted: 2, most: 14, text: "Its Attack deals 2 more damage for each Rot on the enemy, up to 14." },
  lean:    { name: "Leaning In", icon: "shield-hit", guarded: 0.5, most: 14, text: "Its Attack deals more damage: half of the Guard it has, up to 14." },
  pass:    { name: "Passing It On", icon: "hand", pass: 4, text: "After it attacks, the next piece to act gets +4." },
  beat:    { name: "Keeping Time", icon: "clock", next: 5, text: "After it attacks, its next skill gets +5." },
};
export const SKILL_SLOTS = 3; // its own and two learnt; one more for a piece that has been given room (the altar, the witch, the camera)
export const STATUS = {
  rot:     { name: "Rot", icon: "rot", text: "Loses that much HP each turn. Then it drops by 1." },
  cracked: { name: "Cracked", icon: "cracked", text: "Takes 50% more damage from every hit. Drops by 1 each turn." },
  dull:    { name: "Dull", icon: "dull", text: "Its attacks deal a third less damage. Drops by 1 each turn." },
  sharp:   { name: "Sharp", icon: "sharp", text: "Each of its hits deals that much more damage, for the whole fight." },
  thorns:  { name: "Thorns", icon: "thorns", text: "Whoever hits it this turn loses that much HP." },
  held:    { name: "Held", icon: "held", text: "Skips its turn." },
  nailed:  { name: "Nailed", icon: "nail", text: "For that many turns it can't change row, and nothing can move it." },
  hidden:  { name: "Hidden", icon: "hide", text: "Enemies act as if it weren't there this turn. If a whole front row is Hidden, they reach the back row." },
  focus:   { name: "Breath held", icon: "focus", text: "Its next order counts double." },
  steady:  { name: "Steady", icon: "hand", text: "The number of its next order is that much higher. Then it is gone." },
  loose:   { name: "Loose", icon: "split", text: "Each hit on it this turn deals that much more damage." },
  marked:  { name: "Counted", icon: "skull", text: "Turns left to live." },
  wall:    { name: "Shielding", icon: "shield-wall", text: "This turn, nothing behind it can be hit, not even by ranged attacks. To end this, kill it, make it Held or drag it into the back row." },
  strings: { name: "On her strings", icon: "strings", text: "It can't be given an order. After your orders it attacks your piece with the most HP, for this much damage. A sword can't reach anybody from your back row while your front row is held." },
  hers:    { name: "Hers", icon: "possess", text: "Turns until it comes back. Until then it stands on her side and attacks your pieces." },
  backwards: { name: "Backwards", icon: "backwards", text: "This turn, every hit of yours heals her instead. If none of your pieces hits her, she gets 2 Cracked." },
  silence: { name: "Vow of Silence", icon: "vow", text: "" },
  peace:   { name: "Vow of Peace", icon: "vow", text: "" },
  ward:    { name: "Ward", icon: "ward", text: "Stops the damage of the next hit that gets past its Guard. Each Ward stops one hit." },
};
export const CRACK = 1.5, DULL = 2 / 3;

// ---------------------------------------------------------------- the other side
// Moves show an icon and the exact number, never who. A strike without far is a near one: it comes from the first row with anybody in
// it and lands on your first row with anybody in it. far reaches anybody; push knocks whoever it hits
// into the back row, pull drags it into the front row, and lock nails it there for n of your turns. wind: it draws back, and the blow after it is lost if part of its HP goes first.
// inf [status, n]: whoever loses HP to it gets that as well. open: always starts with its first move. An intent never says whom it is for.
// wall: until its next turn nothing behind it can be hit. ward(n): the next n blows on it do nothing.
// k: strike(n, x times, far, push, pull, inf) all(n, inf) row(row, n) guard(n, all) sharp(n, all) mend(n, all)
// strings (one of yours attacks its own next turn) possess (one of yours is hers for two turns) backwards (next turn, hits heal her)
// snare(n, a row: whoever is still in it; nobody: he steps into it himself) vow(of "skill" or "attack": what your pieces had better not do next turn)
// curse(st, n, all) hold call(id) wait sleep swallow turn set whittle doom crowd(n for each piece in your fuller row, on all).
// mend, sharp and ward may be "all", or "others": all but itself. A move may be a list. ai: "cycle" or "mix" (never the same twice).
// model, h: figure (the id if not given) and height (board pieces are 1). kind: paint, on a dark disc. trait: see PASSIVES.
const st = (n, o = {}) => ({ k: "strike", n, ...o }), g = (n, o = {}) => ({ k: "guard", n, ...o }), cu = (s, n, o = {}) => ({ k: "curse", st: s, n, ...o });
export const ENEMIES = {
  // I. The Wood
  hare:     { name: "Hare", hp: 30, row: "back", ai: "mix", trait: "bolts", h: 0.8, moves: [st(3, { x: 2 }), st(4, { far: true, inf: ["cracked", 1] })], text: "Its eyes were done last. They didn't need doing." },
  boar:     { name: "Boar", hp: 52, row: "front", ai: "cycle", trait: "furious", h: 0.8, open: true, moves: [st(6), [st(3), { k: "wind", part: 0.22 }], st(12, { push: true })], text: "Somebody has polished its nose with their hand, over and over." },
  owl:      { name: "Owl", hp: 34, row: "back", ai: "mix", h: 0.85, trait: "seesBack", moves: [st(5, { far: true }), st(4, { far: true, inf: ["cracked", 2] }), [st(3, { far: true }), { k: "sharp", n: 2, others: true }]], text: "It is hollow. It is warm." },
  sheep:    { name: "Sheep", hp: 40, row: "front", ai: "cycle", trait: "mourned", h: 0.7, open: true, moves: [[{ k: "wall" }, st(3)], [st(4), g(4)]], text: "It doesn't know. None of the others will tell it." },
  wolf:     { name: "Wolf", hp: 36, row: "front", ai: "mix", trait: "pack", h: 0.95, moves: [st(5), st(3, { x: 2 }), [st(3), { k: "sharp", n: 1, all: true }]], text: "It sits like a good dog." },
  effigy:   { name: "The Goat", hp: 42, row: "back", ai: "cycle", h: 0.95, model: "goatman", kind: "paint", trait: "ritual", open: true, moves: [[cu("rot", 2), st(3, { far: true })], st(4, { far: true, inf: ["rot", 2] })], text: "He squats where the harvest was. There was no harvest." },
  deer:     { name: "Deer", hp: 32, row: "back", ai: "cycle", h: 1.05, open: true, moves: [[st(3, { far: true }), { k: "wind", part: 0.28 }], { k: "crowd", n: 4 }], text: "It has its head up. It hears something behind you." },
  hound:    { name: "The Hound", elite: true, hp: 170, row: "front", ai: "cycle", trait: "hatesTricks", h: 1.05, kind: "paint", moves: [st(9, { inf: ["cracked", 2] }), st(6, { x: 2 }), { k: "all", n: 7 }], text: "It isn't angry with you. It wants to see you do that again." },
  thinker:  { name: "The Sleeper", elite: true, hp: 200, row: "back", ai: "cycle", trait: "asleep", h: 1.15, kind: "paint", moves: [{ k: "all", n: 8, inf: ["dull", 1] }, st(14, { far: true }), st(8, { far: true, x: 2 })], text: "Please don't wake it. It is dreaming the rest of us." },
  antler:   { name: "The Gamekeeper", boss: true, head: "deerskull", hp: 194, row: "front", ai: "cycle", trait: "gamekeeper", h: 1.55, kind: "paint", moves: [[{ k: "snare", n: 14 }, st(7, { far: true })], st(12, { far: true, inf: ["cracked", 1] }), [{ k: "snare", n: 14 }, st(5, { far: true }), g(12), { k: "sharp", n: 2 }], [st(4, { far: true }), { k: "wind", part: 0.12 }], { k: "all", n: 12 }], text: "He counts them in at night. He counts them out." },
  // II. The Parish
  cat:      { name: "Cat", hp: 46, row: "back", ai: "mix", trait: "shy", h: 0.9, moves: [st(4, { x: 2, far: true }), st(6, { far: true, inf: ["rot", 2] })], text: "It has always just finished looking at you." },
  gargoyle: { name: "Gargoyle", hp: 58, row: "front", ai: "cycle", trait: "stone", h: 1.05, open: true, moves: [[{ k: "wall" }, g(9), st(4)], st(7), st(5, { x: 2 })], text: "The rain goes in at the back and comes out at the mouth. It hasn't rained in here." },
  nutcracker:{ name: "Deserter", hp: 46, row: "front", ai: "cycle", h: 0.95, model: "deserter", kind: "paint", open: true, moves: [[st(4), { k: "wind", part: 0.35 }], st(16, { push: true }), [g(7), st(6)]], text: "He walked home from the war. Nobody has told him that he didn't arrive." },
  doll:     { name: "Shroud", hp: 44, row: "back", ai: "mix", h: 0.95, model: "shroud", kind: "paint", open: true, moves: [[{ k: "ward", n: 1, all: true }, st(4, { far: true })], st(6, { far: true, inf: ["dull", 2] }), st(7, { far: true })], text: "There is one eye in the hood. It isn't angry. It is very interested." },
  carving:  { name: "Churchwarden", hp: 54, row: "back", ai: "cycle", h: 1, model: "warden", kind: "paint", moves: [[cu("nailed", 2, { all: true }), st(5, { far: true })], [{ k: "sharp", n: 2, all: true }, st(4, { far: true })], st(7, { far: true }), [g(7, { all: true }), st(5, { far: true })]], text: "He has the keys. He has lost the door." },
  daughter: { name: "The Daughter", hp: 62, row: "back", ai: "cycle", trait: "alone", h: 1, kind: "paint", moves: [st(7, { far: true }), { k: "all", n: 4, inf: ["cracked", 2] }, st(4, { x: 2, far: true })], text: "She is waiting for someone to say it wasn't her fault." },
  jackal:   { name: "Jackal", hp: 56, row: "front", ai: "mix", trait: "weakest", h: 1, model: "anubis", kind: "paint", moves: [st(8, { far: true }), st(4, { x: 2, far: true })], text: "It keeps the scales. It keeps what's on them." },
  pugs:     { name: "Cur", hp: 42, row: "front", ai: "mix", trait: "pack", h: 1.05, model: "beast", kind: "paint", moves: [st(6), [g(5), st(4), { k: "sharp", n: 1, all: true }]], text: "Whoever it belonged to has stopped calling it." },
  flagman:  { name: "The Bearer", elite: true, hp: 270, row: "front", ai: "cycle", trait: "again", h: 1.25, kind: "paint", moves: [st(4), st(4), { k: "all", n: 9 }], text: "Once for each step. You lost count, so he began again." },
  lady:     { name: "Our Lady", elite: true, hp: 240, row: "back", ai: "cycle", trait: "seesBack", h: 1.05, kind: "paint", moves: [st(12, { far: true, inf: ["dull", 2] }), [{ k: "all", n: 6, inf: ["rot", 3] }, { k: "ward", n: 1 }], st(7, { x: 2, far: true })], text: "She has never minded who was standing in front." },
  saint:    { name: "The Saint", boss: true, head: "dollhead", hp: 252, row: "front", ai: "cycle", trait: "halo", h: 1.55, kind: "paint", moves: [[{ k: "vow", of: "skill" }, st(9, { far: true, inf: ["cracked", 2] })], { k: "all", n: 7 }, [{ k: "vow", of: "attack" }, cu("dull", 2, { all: true }), g(14), st(5, { far: true })], [{ k: "strip" }, st(5, { x: 3, far: true })]], text: "They took her face off to see what was making the light." },
  // III. The Deep
  horned:   { name: "Old Man", hp: 66, row: "back", ai: "cycle", h: 0.95, moves: [[cu("rot", 4), st(6, { far: true })], st(9, { far: true, inf: ["rot", 3] }), [{ k: "mend", n: 9, all: true }, st(6, { far: true })]], text: "He is praying, or he is cold." },
  tiki:     { name: "The Horned One", hp: 84, row: "front", ai: "cycle", h: 1.05, model: "demon", kind: "paint", open: true, moves: [[{ k: "wall" }, g(8, { all: true }), st(6)], { k: "all", n: 7 }, [st(6), { k: "wind", part: 0.2 }], st(18, { push: true })], text: "Somebody asked for it by name, in this house, a long time ago." },
  clayhorse:{ name: "Bull", hp: 76, row: "front", ai: "cycle", trait: "furious", h: 0.95, model: "bull", kind: "paint", moves: [st(10), [st(6), { k: "wind", part: 0.22 }], st(18, { push: true })], text: "It was put in the middle of a maze. You have found the middle." },
  tang:     { name: "Snakehead", hp: 57, row: "back", ai: "cycle", h: 0.95, model: "gorgon", kind: "paint", open: true, moves: [[{ k: "sharp", n: 3, all: true }, st(6, { far: true })], [{ k: "turn" }, st(8, { far: true })], st(10, { far: true, inf: ["dull", 2] })], text: "He only opens his mouth to warn you. It is always too late." },
  highlander:{ name: "Skipper", hp: 64, row: "back", ai: "mix", h: 0.95, model: "skipper", kind: "paint", trait: "seesBack", moves: [st(11, { far: true, pull: true, lock: 2 }), st(9, { far: true, inf: ["cracked", 2] }), [g(9), st(7, { far: true })]], text: "He says there's room for one more. He says it every time." },
  owlpot:   { name: "Grub", hp: 60, row: "back", ai: "cycle", trait: "spills", h: 0.95, model: "grub", kind: "paint", moves: [[cu("rot", 3, { all: true }), st(4, { far: true })], [g(8), st(7, { far: true })], st(9, { far: true })], text: "It hasn't finished growing. Don't be there when it has." },
  eagle:    { name: "Eagle", hp: 62, row: "front", ai: "cycle", h: 0.95, trait: "swoops", moves: [[{ k: "hold" }, st(6, { far: true })], st(12, { far: true, pull: true }), st(6, { x: 2, far: true })], text: "It carried lambs. After that it carried whatever it was given." },
  lioness:  { name: "Mantis", hp: 78, row: "front", ai: "cycle", h: 1.25, model: "mantis", kind: "paint", trait: "angry", moves: [[{ k: "sharp", n: 2 }, st(8)], st(6, { x: 2 }), st(12)], text: "It was thirsty once. They dyed the water red and hoped." },
  howl:     { name: "Bust", hp: 68, row: "back", ai: "mix", h: 0.95, moves: [{ k: "crowd", n: 5 }, st(11, { far: true }), [{ k: "ward", n: 1, all: true }, st(7, { far: true })]], text: "It was a portrait. The family were quite pleased with it." },
  urchin:   { name: "Little One", hp: 25, row: "front", minion: true, ai: "mix", h: 0.6, kind: "paint", moves: [st(7), [cu("rot", 3), st(4)]], text: "Mind it doesn't get cold." },
  weaver:   { name: "The Weaver", elite: true, hp: 245, row: "back", ai: "cycle", trait: "webs", h: 1.25, kind: "paint", moves: [st(14, { far: true, inf: ["nailed", 2] }), { k: "all", n: 9, inf: ["rot", 3] }, [st(8, { x: 2, far: true }), { k: "ward", n: 1 }]], text: "She keeps one still while she talks to you. She has beautiful manners." },
  reaper:   { name: "The Ferryman", elite: true, hp: 285, row: "front", ai: "cycle", trait: "counts", h: 1.35, kind: "paint", moves: [st(15, { inf: ["cracked", 2] }), { k: "all", n: 11 }, st(15, { far: true, pull: true, lock: 2 })], text: "He has picked. He isn't going to say when." },
  mouths:   { name: "The Choir", boss: true, head: "skull", hp: 346, row: "front", ai: "cycle", trait: "swallows", h: 1.45, kind: "paint", moves: [[{ k: "swallow" }, st(8, { far: true })], st(7, { x: 2, far: true }), [{ k: "strip", take: 4 }, { k: "all", n: 7 }], [cu("cracked", 2, { all: true }), g(20), st(7, { far: true })], st(5, { x: 4, far: true })], text: "All three of them know your name. They are only arguing about the tune." },
  // IV. The House
  midwife:  { name: "The Midwife", elite: true, hp: 315, row: "back", ai: "cycle", h: 1.05, kind: "paint", moves: [[{ k: "call", id: "urchin" }, st(8, { far: true })], { k: "all", n: 9 }, [{ k: "sharp", n: 2, all: true }, g(12, { all: true }), st(8, { far: true })], st(12, { far: true, inf: ["rot", 4] })], text: "She delivered everybody in this street." },
  carver:   { name: "The Carver", boss: true, hp: 530, row: "back", ai: "cycle", trait: "carver", h: 1.35, kind: "paint", moves: [[{ k: "set" }, st(10, { far: true })], [{ k: "whittle", n: 4 }, st(9, { far: true })], [{ k: "turn" }, cu("nailed", 2, { all: true }), st(8, { far: true })], [{ k: "strip", guard: true }, { k: "all", n: 8 }], st(6, { x: 3, far: true })], text: "He only ever wanted somebody to play with." },
  // V. The other side: one of them, three times
  host:     { name: "The One Opposite", boss: true, hp: 230, row: "back", ai: "cycle", next: "host2", h: 1.25, kind: "paint", moves: [[{ k: "strings" }, st(9, { far: true })], { k: "all", n: 7 }, [cu("dull", 2, { all: true }), g(12), st(10, { far: true })]], text: "She has been sitting there the whole time. She lets you go first." },
  host2:    { name: "The One Opposite", boss: true, hp: 300, row: "front", ai: "cycle", next: "host3", model: "host", h: 1.5, kind: "paint", moves: [[{ k: "possess" }, st(9, { far: true })], { k: "all", n: 7 }, [{ k: "strip" }, g(14), { k: "sharp", n: 1 }, st(9)], [{ k: "strings" }, st(12, { push: true })]], text: "It is too big for the chair. Something in it is moving about." },
  host3:    { name: "‘Agnes’", called: true, boss: true, hp: 360, row: "back", ai: "cycle", trait: "hers", model: "girl", h: 1.3, kind: "paint", moves: [[{ k: "strings" }, st(14, { far: true })], [{ k: "backwards" }, { k: "all", n: 11 }], [cu("dull", 1, { all: true }), g(22), st(8, { x: 3, far: true })], [{ k: "strip", take: 3 }, { k: "possess" }, st(14, { far: true })], [{ k: "ward", n: 1 }, st(14, { far: true, inf: ["rot", 4] }), { k: "wind", part: 0.1 }], { k: "all", n: 25 }], text: "She doesn't want to win. She wants somebody to play with, for ever and ever." },
  // made for a fight each
  stump:    { name: "Old Root", hp: 46, row: "back", ai: "cycle", trait: "nest", h: 0.85, model: "rootling", kind: "paint", moves: [{ k: "call", id: "hare" }, { k: "mend", n: 6, others: true }], text: "Somebody counted the rings. There are too few." },
  mushroom: { name: "Watchcap", hp: 40, row: "front", ai: "cycle", trait: "splits", h: 0.85, model: "watchcap", kind: "paint", moves: [st(6), [cu("rot", 2), st(3)]], text: "Every eye has picked something to look at. Most of them have picked you." },
  spore:    { name: "Little Cap", model: "watchcap", kind: "paint", hp: 12, row: "front", minion: true, ai: "cycle", h: 0.4, moves: [st(4)], text: "It takes after its mother." },
  deadtree: { name: "Troll", hp: 54, row: "back", ai: "cycle", trait: "fuse", h: 1, model: "troll", kind: "paint", while: st(4, { far: true }), moves: [{ k: "all", n: 14 }], text: "It has until the sun comes up. It means to spend it on you." },
  hand:     { name: "Somebody's Hand", hp: 36, row: "front", ai: "cycle", trait: "thief", h: 0.55, finish: "paint", moves: [st(3, { x: 2 }), st(5, { far: true, pull: true, lock: 1 })], text: "It only wants to hold yours. Then it wants your pockets." },
  angel:    { name: "Angel", hp: 58, row: "front", ai: "cycle", trait: "watched", h: 1.2, moves: [st(13, { far: true })], text: "It was made for a grave. It has been looking for the right one." },
  coffin:   { name: "Grave Golem", hp: 54, row: "front", ai: "cycle", trait: "bulwark", h: 0.95, model: "golem", kind: "paint", moves: [st(5), [g(6, { all: true }), st(3)]], text: "Somebody dug all this up to look for a friend. Now it is looking, too." },
  neighbour:{ name: "Neighbour", hp: 84, row: "front", ai: "cycle", trait: "mirror", h: 1.1, moves: [st(11, { far: true }), g(9), cu("cracked", 2)], text: "He only popped round. He has been popping round for some time." },
  olddoll:  { name: "Long Doll", hp: 45, row: "back", ai: "cycle", trait: "names", h: 0.95, model: "longdoll", kind: "paint", moves: [st(12, { far: true })], text: "She has a favourite. It changes, and not by much." },
  candles:  { name: "Tallow", hp: 20, row: "back", ai: "cycle", trait: "tends", h: 0.95, model: "tallow", kind: "paint", moves: [[{ k: "mend", n: 8, others: true }, { k: "sharp", n: 1, others: true }]], text: "Every candle that burned down in here ran into the same corner." },
  drowned:  { name: "Drowned", hp: 30, row: "front", ai: "mix", trait: "drags", h: 1, model: "zombie", kind: "paint", moves: [st(7), st(4, { x: 2 })], text: "He is still wet. It has been a long while." },
  well:     { name: "The Throat", hp: 54, row: "back", ai: "cycle", trait: "nest", h: 1, model: "throat", kind: "paint", moves: [{ k: "call", id: "drowned" }, cu("rot", 2, { all: true })], text: "Drop a coin in. Wait. Keep waiting." },
  lighthouse: { name: "The Watcher", hp: 60, row: "back", ai: "cycle", trait: "beam", h: 1.05, model: "watcher", kind: "paint", moves: [{ k: "row", row: "front", n: 12 }, { k: "row", row: "back", n: 12 }], text: "Nobody has told it to blink. It doesn't care who it finds." },
};
export const TRAITS = { hatesTricks: 1, pack: 2, furious: 3, mourned: 3, alone: 5, ritual: 1, angry: 1, spills: 5, sleepGuard: 14, sleepTurns: 3, stoneMax: 16, halo: 5, web: 1, doomTurns: 3, doomBreak: 42, swallowHurt: 9, swallowBreak: 42, carverSharp: 3, haloSharp: 3, swallowAlone: 16, echo: 1 / 4, snareHurt: 10, vowHurt: 10, vowKept: 16, copyHp: 0.3, copyGuard: 8, hersSharp: 2, hersWard: 1, hersTurns: 2, hersBreak: 36, hersAlone: 14, sulk: 2, againMost: 6, fuse: 4, steal: 5, thiefTurns: 3, twinHp: 0.4 };
// What an enemy does of its own accord: the icon over its head, and in words when it is looked at. Nothing it does goes unsaid here.
const N = TRAITS;
export const PASSIVES = {
  bolts:   { name: "Skittish", icon: "shift", text: "When it is hit, it moves to the other row." },
  swoops:  { name: "Swoop", icon: "shift", text: "After it attacks, it changes row." },
  drags:   { name: "Undertow", icon: "shift", text: "When it damages one of your pieces, it drags a piece from your back row to the front row." },
  ritual:  { name: "Harvest", icon: "sharp", text: `Gains ${N.ritual} Sharp every turn.` },
  angry:   { name: "Roused", icon: "sharp", text: `Gains ${N.angry} Sharp each time it is hit.` },
  furious: { name: "Temper", icon: "sharp", text: `Gains ${N.furious} Sharp when it falls below half HP.` },
  mourned: { name: "Missed", icon: "drop", text: `When it dies, all other enemies gain ${N.mourned} Sharp.` },
  pack:    { name: "Pack", icon: "claws", text: `Deals ${N.pack} more damage for each other enemy with Pack.` },
  shy:     { name: "Half There", icon: "hide", text: "The first hit on it each turn deals half damage." },
  stone:   { name: "Stone", icon: "stone", text: `Keeps its Guard from turn to turn, up to ${N.stoneMax}.` },
  alone:   { name: "Left Behind", icon: "heart", text: `Gains ${N.alone} Sharp each time another enemy dies.` },
  weakest: { name: "The Scales", icon: "target", text: "Always attacks your piece with the least HP." },
  spills:  { name: "Full", icon: "rot", text: `When it dies, all your pieces get ${N.spills} Rot.` },
  hatesTricks: { name: "No Tricks", icon: "sharp", text: `Gains ${N.hatesTricks} Sharp each time you use a skill.` },
  asleep:  { name: "Asleep", icon: "sleep", text: `Sleeps for ${N.sleepTurns} turns, or until it loses HP. When it wakes up, it skips a turn.` },
  again:   { name: "One More Step", icon: "again", text: `Attacks one more time every turn, up to ${N.againMost} times.` },
  seesBack: { name: "Looks Past Them", icon: "glasses", text: "Attacks your back row first." },
  webs:    { name: "Threads", icon: "held", text: "Every second turn, one of your pieces is Held." },
  counts:  { name: "The Count", icon: "skull", text: `Counts down from ${N.doomTurns} on one of your pieces. At 0, that piece dies. Deal ${N.doomBreak} damage to him to stop it.` },
  gamekeeper: { name: "His Animals", icon: "call", text: `At half HP, he calls a Hare and a Boar into the fight. If nobody stands in the row where he sets his snare, he steps into it: he loses ${N.snareHurt} HP and gets 2 Cracked.` },
  halo:    { name: "The Light", icon: "thorns", text: `Gains ${N.halo} Thorns every second turn. Below half HP she gains them every turn, and ${N.haloSharp} Sharp once. A piece that breaks her vow loses ${N.vowHurt} HP. If nobody breaks it, she loses ${N.vowKept} HP.` },
  swallows: { name: "Hungry", icon: "swallow", text: `A swallowed piece loses ${N.swallowHurt} HP each turn. Deal ${N.swallowBreak} damage to free it. Every turn it sings your hardest hit back at whoever dealt it, for a quarter of the damage.` },
  carver:  { name: "His Set", icon: "set", text: `At half HP, he gains ${N.carverSharp} Sharp and all your pieces get 2 Cracked. If none of yours are dead, he carves a copy of a living one.` },
  copy:    { name: "The Likeness", icon: "again", text: "Does what the piece it is a copy of is told to do. Attack: it attacks. Guard: it guards all enemies. A skill: it does nothing." },
  hers:    { name: "Nobody Goes Home", icon: "possess", text: `While one of your pieces is hers, her HP can't fall below 1. At half HP, she gains ${N.hersSharp} Sharp and ${N.hersWard} Ward, and takes the strings of all your pieces for one turn.` },
  nest:    { name: "Nest", icon: "call", text: "Never attacks. Every second turn, it calls another enemy until you kill it or the lamp burns down." },
  splits:  { name: "Splits", icon: "split", text: "When it dies, two small ones take its place and wait a turn, unless a hit on its whole row killed it." },
  fuse:    { name: "Before Sunrise", icon: "clock", text: "Throws things while it counts down. Then it hits all your pieces and dies." },
  thief:   { name: "Light Fingers", icon: "button", text: `Steals ${N.steal} Buttons with every hit, and runs away after turn ${N.thiefTurns}. Kill it before that to get twice as many back.` },
  watched: { name: "Don't Look Away", icon: "eye", text: "Skips its turn if one of your pieces aimed at it this turn." },
  bulwark: { name: "In the Way", icon: "shield-wall", text: "While it stands in the front row, enemies behind it can't be hit, not even by ranged attacks." },
  mirror:  { name: "Copies You", icon: "again", text: "Copies the last order you gave this turn." },
  names:   { name: "A Favourite", icon: "thread", text: "The string shows which of your pieces it will attack." },
  tends:   { name: "Kept Burning", icon: "candle", text: "Every turn, heals all other enemies and gives them Sharp." },
  beam:    { name: "The Stare", icon: "eye", text: "Hits all your pieces in the row it stares at. It stares at your two rows in turn." },
};
/** Said over a piece that is moved to the other row. An enemy's passive is said by its name. */
export const VOWS = { skill: ["silence", "Your pieces must not use skills this turn."], attack: ["peace", "Your pieces must not use their plain Attack this turn."] };
for (const [st, what] of Object.values(VOWS)) STATUS[st].text = `${what} A piece that does loses ${N.vowHurt} HP. If none does, she loses ${N.vowKept} HP.`;
/** Said over a piece that is moved to the other row. */
export const MOVED = { push: "Knocked back", pull: "Dragged forward", drags: "Dragged forward", turn: "Turned round", step: "Steps forward", stepped: "Changes row", shift: "Dragged", trade: "Changes places" };

// ---------------------------------------------------------------- the boards
// k: how much tougher than usual the things of one encounter are, to keep fights of one rung alike: k is for their HP, d for what their hits show
/** Games saved before the statues had this much HP are brought up to it once. */
export const REFIT = { ours: 1.7, theirs: 1.4 };
export const ACTS = [
  { key: "wood", hp: 1.08, dmg: 0.96, name: "The Wood", boss: "antler", elites: ["hound", "thinker"], scenery: ["well", "mushroom"], fog: 0x0b0d08, lamp: 0xffb066,
    fights: [
      { foes: ["sheep", "owl"], rung: 1, tag: "support", title: "It has only just seen you.", k: 1.06, d: 1.3 },
      { foes: ["boar"], rung: 1, tag: "brute", title: "Something heavy.", k: 2.2, d: 1.07 },
      { foes: ["wolf", "wolf"], rung: 1, tag: "swarm", title: "Two good dogs.", k: 1.47, d: 0.7 },
      { foes: ["deadtree", "boar"], rung: 2, tag: "race", title: "It has until sunrise.", k: 1.17, d: 0.99 },
      { foes: ["stump", "hare"], rows: ["back", "front"], rung: 2, tag: "support", title: "It keeps finding hares.", k: 1.13, d: 1.31 },
      { foes: ["hand", "owl"], rung: 2, tag: "place", title: "It only wants to hold yours.", k: 1.78, d: 1.24 },
      { foes: ["sheep", "effigy", "hare"], rung: 2, tag: "support", title: "None of the others will tell it.", k: 0.97, d: 0.7 },
      { foes: ["wolf", "hare"], rung: 3, tag: "hold", title: "Until the candle is out.", rule: "hold", n: 3, more: ["wolf", "hare"], k: 0.95, d: 1.34 },
      { foes: ["mushroom", "mushroom", "deer"], rung: 3, tag: "swarm", title: "Round and round.", k: 0.83, d: 0.7 },
      { foes: ["wolf", "wolf"], rung: 3, tag: "swarm", title: "They hunt in shifts.", rule: "waves", waves: [["wolf", "wolf", "boar"]], k: 0.6, d: 0.7 },
      { foes: ["hand", "owl", "deer"], rung: 3, tag: "trick", title: "Who put the lamp out?", rule: "dark", k: 1.42, d: 0.7 },
    ] },
  { key: "chapel", hp: 1.26, dmg: 1.12, name: "The Parish", boss: "saint", elites: ["flagman", "lady"], scenery: ["chapel", "angel", "grave1", "grave2", "grave3", "grave4", "coffin"], fog: 0x0f0a08, lamp: 0xffc890,
    fights: [
      { foes: ["angel", "cat"], rung: 1, tag: "trick", title: "Don't look away.", k: 1.06, d: 1.42 },
      { foes: ["nutcracker", "candles"], rung: 1, tag: "race", title: "He is still marching.", k: 1.93, d: 1.61 },
      { foes: ["neighbour"], rung: 1, tag: "trick", title: "Next door.", k: 1.97, d: 1.13 },
      { foes: ["gargoyle", "doll"], rung: 1, tag: "support", title: "The rain comes out at the mouth.", k: 1.04, d: 1.47 },
      { foes: ["coffin", "doll", "cat"], rung: 2, tag: "support", title: "Somebody has been digging.", k: 0.69, d: 0.91 },
      { foes: ["olddoll", "jackal"], rung: 2, tag: "place", title: "She has picked.", k: 1.63, d: 0.81 },
      { foes: ["gargoyle", "gargoyle"], rung: 2, tag: "trick", title: "They were made as a pair.", rule: "twins", k: 1.12, d: 0.7 },
      { foes: ["gargoyle", "carving"], rung: 2, tag: "support", title: "He has the keys.", k: 1.43, d: 1.25 },
      { foes: ["pugs", "pugs"], rung: 2, tag: "swarm", title: "Whose dogs are these?", rule: "waves", waves: [["pugs", "jackal"]], k: 0.66, d: 1.63 },
      { foes: ["carving", "pugs", "pugs"], rung: 3, tag: "trick", title: "It has one of yours.", rule: "captive", k: 0.92, d: 0.7 },
      { foes: ["angel", "angel", "candles", "cat"], rung: 3, tag: "trick", title: "Evensong.", k: 0.85, d: 0.88 },
      { foes: ["nutcracker", "pugs"], rung: 3, tag: "hold", title: "Keep the door shut.", rule: "hold", n: 4, more: ["pugs", "nutcracker"], k: 1.05, d: 0.95 },
      { foes: ["daughter", "coffin", "nutcracker"], rung: 3, tag: "race", title: "It wasn't her fault.", k: 1.07, d: 0.7 },
    ] },
  { key: "deep", hp: 1.38, dmg: 1.25, name: "The Deep", boss: "mouths", elites: ["weaver", "reaper"], scenery: ["boat", "lighthouse", "drowned", "drowned"], fog: 0x05090a, lamp: 0xd8c8a0,
    fights: [
      { foes: ["drowned", "lighthouse", "tang"], rung: 1, tag: "place", title: "It comes round again.", k: 1.04, d: 0.9 },
      { foes: ["drowned", "drowned", "drowned"], rung: 1, tag: "swarm", title: "They came up with the net.", k: 2.11, d: 0.84 },
      { foes: ["clayhorse", "owlpot"], rung: 1, tag: "brute", title: "The middle of the maze.", k: 1.16, d: 0.81 },
      { foes: ["well", "drowned"], rung: 2, tag: "support", title: "It is not empty.", k: 1.24, d: 1.7 },
      { foes: ["highlander", "eagle"], rung: 2, tag: "trick", title: "They were on the same boat.", rule: "twins", k: 0.75, d: 1.14 },
      { foes: ["drowned", "drowned"], rung: 2, tag: "swarm", title: "The tide is coming in.", rule: "waves", waves: [["drowned", "drowned", "tiki"]], k: 0.75, d: 0.95 },
      { foes: ["lioness", "lioness"], rung: 2, tag: "brute", title: "They were thirsty once.", k: 1.19, d: 0.7 },
      { foes: ["tiki", "highlander"], rung: 2, tag: "support", title: "Room for one more.", k: 1.11, d: 1.09 },
      { foes: ["horned", "eagle"], rung: 3, tag: "trick", title: "It has one of yours, too.", rule: "captive", k: 1.17, d: 0.7 },
      { foes: ["howl", "lighthouse", "drowned"], rung: 3, tag: "place", title: "Somebody has let the lamp go out.", rule: "dark", k: 0.88, d: 0.7 },
      { foes: ["drowned", "eagle"], rung: 3, tag: "hold", title: "Until the tide turns.", rule: "hold", n: 5, more: ["drowned", "eagle"], k: 0.95, d: 0.7 },
      { foes: ["howl", "tang", "clayhorse"], rung: 3, tag: "support", title: "A family portrait.", k: 0.84, d: 0.7 },
    ] },
  { key: "house", hp: 1.48, dmg: 1.42, name: "The House", boss: "carver", elites: ["midwife"], scenery: ["teddy", "dollhead", "stump", "skull"], fog: 0x0a0605, lamp: 0xffa050,
    fights: [
      { foes: ["lioness", "lighthouse", "candles"], rung: 1, tag: "place", title: "Everybody is home.", k: 1.24, d: 1.52 },
      { foes: ["hare", "drowned", "spore"], rung: 1, tag: "hold", title: "You left the door open.", rule: "hold", n: 5, more: ["urchin", "spore", "hare", "drowned"], k: 1.5, d: 1.55 },
      { foes: ["angel", "neighbour", "olddoll"], rung: 1, tag: "trick", title: "They have met.", k: 1.14, d: 0.95 },
      { foes: ["tiki", "howl"], rung: 1, tag: "support", title: "Somebody has kept your place.", rule: "captive", k: 0.84, d: 0.94 },
    ] },
  { key: "last", hp: 1.3, dmg: 1.3, name: "The Other Side", boss: "host", elites: [], scenery: [], fog: 0x050405, lamp: 0xffc48a, fights: [] },
];
// A plain fight is one written encounter: the n-th on a board is drawn from rung min(n, 3), never one seen before in the run,
// never the same tag twice running. rule: waves (more come when a group falls) | hold (stand until turn n; more come) |
// twins | captive (one of yours, until the first foe has lost a third) | dark. What each does is in DESIGN.md.
// hp and dmg above scale every enemy of that board: its HP, and what its hits show.
// Acts 1 to 3: the share of squares that are fights, by board (6 to 9 fights before the boss, mostly), where the gates stand (parts of the way;
// everybody stops there once), and what else is on a board. Everything left over is an event. Only the gates are certain fights: the die finds
// the others. maxQuiet: quiet squares in a row, by board. plenty: after that many fights no event starts another.
// step: how many points of the carved trail lie between one square and the next, by board. side: squares on each side of a fork.
export const BOARD = { step: { wood: 2, chapel: 2, deep: 1.5, house: 1.6 }, side: 3, fights: [0.38, 0.38, 0.38], plenty: 8, gates: [1 / 6, 0.44, 0.72], mouth: 1, pedlar: 1, saw2: 0.3, chair: 0.5, tree2: 0.4, maxFights: 2, maxQuiet: [2, 2, 2] };
export const FIRST_SQUARES = ["fight", "event", "book", "fight"]; // the very first run, squares 1 to 4. The fourth is the first gate
export const CAMP_BEFORE = 3;   // the last camp stands this many squares from the end. Everybody stops there
export const KNOCKS = 3;        // free knocks on every board
export const CAMP_HEAL = 0.45, ACT_HEAL = 0.9;
export const MOUTH_HEAL = 0.2; // what the others get back when a piece goes into the Mouth, share of most HP
// Sitting closer to the fire: what it gives, and the chance that those who sit there keep the piece (by how often it has sat there before).
export const WARM = { atk: 2, max: 5, chance: [0, 0.25, 0.45, 0.6] };
export const PARTY_MAX = 3, SHELF_MAX = 3, ROW_SIZE = 3;
export const BUTTONS = { fight: [6, 10], elite: [14, 20], boss: [24, 30], skip: 4, tear: 16 };
export const PEDLAR = { stock: { skills: 2, relics: 1, items: 2 }, keepsake: 45, item: 12, rare: 70, skill: 22, head: 30, oil: 14, knock: 8, sell: 20 };
/** What whoever leads a later board does before you get there. first: landings before it can come, then at least gap in between; p: how likely then, and more so every time it doesn't. */
export const STALKING = { first: 2, gap: 2, p: 0.45, more: 0.25, most: 3 };
/** foes, ours, one: what they start the next fight with (one: a single piece of yours). now: at once. say is also a hint at how it fights itself. */
export const STALK = {
  saint: [
    { foes: { ward: 1 }, icon: "ward", text: "Next fight: all enemies start with 1 Ward", say: "Every second step, the light is too much. Nobody should touch her then." },
    { ours: { dull: 1 }, icon: "dull", text: "Next fight: all your pieces start with 1 Dull", say: "She looks along the rows, and one after the other they put their heads down." },
    { one: { cracked: 2 }, icon: "cracked", text: "Next fight: {name} starts with 2 Cracked", say: "The light goes into {name}, and finds where it will break. Hers is harder to look at once she is hurt." },
  ],
  mouths: [
    { foes: { sharp: 2 }, icon: "sharp", text: "Next fight: all enemies start with 2 Sharp", say: "Three voices. One of them has its mouth full." },
    { now: { knocks: 1 }, icon: "knock", text: "You lose 1 knock", say: "Under the table, something knocks back. It has kept one." },
    { now: { hurt: 5 }, icon: "heart", text: "All your pieces lose 5 HP", say: "It has only tasted them. Hit it hard enough, and it gives back what it swallows." },
  ],
  carver: [
    { foes: { guard: 11 }, icon: "shield", text: "Next fight: all enemies start with 11 Guard", say: "He has been at them all night with the sandpaper. Nothing catches on them yet." },
    { one: { nailed: 2 }, icon: "nail", text: "Next fight: {name} starts with 2 Nailed", say: "There is a nail in {name}. He likes them to stay where he puts them." },
    { ours: { cracked: 1 }, icon: "cracked", text: "Next fight: all your pieces start with 1 Cracked", say: "He turns them over, one by one, and leaves the mark of his thumb. He keeps the big knife for when he is losing." },
  ],
};
/** rare: how often a card that is offered is a rare one. swap: how often one lies there that takes the place of another. item: how often a consumable does. */
// ---------------------------------------------------------------- what a boss leaves
/** Three of its own are laid out when it is dead, and one can be taken. They take up no room and are never left behind. */
export const TROPHIES = {
  snare:     { boss: "antler", name: "His Snare", icon: "hold", effect: "On the first turn of each fight, the enemy with the most HP is Held", text: "He set it by the path, where people walk." },
  countbook: { boss: "antler", name: "The Count Book", icon: "heal", effect: "After each fight, all your pieces heal a third of their max HP", text: "Four in at night. Four out in the morning. The last page is torn out." },
  horn:      { boss: "antler", name: "The Hunting Horn", icon: "whistle", effect: "On the first turn of each fight, Attacks deal double damage", text: "You haven't blown it. Something in the wood has answered anyway." },
  knife:     { boss: "antler", name: "The Skinning Knife", icon: "sword", effect: "At the start of each fight, all your pieces gain 1 Sharp. When an enemy dies, they gain 2 more", text: "It has been kept very clean. That is what is wrong with it." },
  gamelight: { boss: "antler", name: "The Keeper's Lantern", icon: "lamp", effect: "At the start of each fight, all your pieces gain 1 Ward and 6 Guard", text: "He only lit it on the way back." },
  saltlick:  { boss: "antler", name: "The Salt Lick", icon: "heart", effect: "All your pieces: +12 max HP. All healing heals 3 HP more", text: "It is worn hollow. Not all of the tongues were animals'." },
  splinter2: { boss: "saint", name: "A Splinter of Light", icon: "ward", effect: "Every second turn, your piece with the least HP gains 1 Ward", text: "It is the only thing in the room without a shadow." },
  face:      { boss: "saint", name: "Her Face", icon: "eye", effect: "Your pieces can't get Cracked or Dull", text: "They took it off in one piece. It is still being patient." },
  altar:     { boss: "saint", name: "The Altar Candle", icon: "candle", effect: "When a piece heals in a fight, all your pieces gain 7 Guard", text: "It burns down only while somebody is praying." },
  reliquary: { boss: "saint", name: "The Reliquary", icon: "finger", effect: "All skills get +4, except for long rests", text: "A finger, behind glass. It is pointing at you. You have turned it round twice." },
  chalice:   { boss: "saint", name: "The Chalice", icon: "drop", effect: "At the end of each turn of yours, all enemies with Rot, Cracked or Dull take 8 damage", text: "What was in it has dried. It is filling again from below." },
  fourth:    { boss: "mouths", name: "The Fourth Voice", icon: "rot", effect: "At the start of each fight, all enemies get 3 Rot. Rot deals double damage to enemies", text: "A pipe out of the organ. There were three of them singing. You counted four." },
  jaw:       { boss: "mouths", name: "A Jaw", icon: "tooth", effect: "When one of your pieces attacks, it heals 3 HP", text: "It has closed since you last looked." },
  swallowed: { boss: "mouths", name: "The Swallowed Stone", icon: "stone", effect: "All your pieces: Guard +3. They keep half of their Guard each turn", text: "Smooth as an egg. It was in there for a long time." },
  fork:      { boss: "mouths", name: "The Tuning Fork", icon: "die", effect: "Your die never rolls less than 3", text: "Hold it to the bone behind your ear. No. Don't." },
  hymnal:    { boss: "mouths", name: "The Hymn Board", icon: "skull", effect: "In each fight, the first of your pieces that would die keeps 1 HP and gains 2 Ward", text: "Three numbers. The third is how many are left." },
};
export const TROPHY_N = { count: 3, heal: 1 / 3, sharp: 2, edge: 1, wardEvery: 2, seep: 3, guard: 6, hp: 12, more: 3, altar: 7, skill: 4, chalice: 8, jaw: 3, stone: 3, die: 3, ward: 2 };
export const TROPHY_TEXT = { say: "It had these on it. You can only carry one away.", take: "Take it" };
export const REWARD = { rare: 0.18, swap: 0.35, item: 0.3 };
// ---------------------------------------------------------------- small things that are used up
/** Used in a fight before the bell, by hand, and gone then. target: enemy | ally | none. ops as in skills; ready: its skills don't rest any more (long rests do). */
export const ITEM_MAX = 3;
export const ITEMS = {
  gauze:   { name: "Roll of Gauze", icon: "heal", target: "ally", ops: [{ heal: 20 }], effect: "One of your pieces heals 20 HP", text: "Clean, for the most part." },
  salts:   { name: "Smelling Salts", icon: "clock", target: "ally", ops: [{ ready: 1 }], effect: "All skills of one of your pieces are ready again, except for long rests", text: "It sits up at once. It looks for somebody to thank." },
  sweet:   { name: "Boiled Sweet", icon: "sharp", target: "ally", ops: [{ st: "sharp", n: 3 }], effect: "One of your pieces gains 3 Sharp", text: "It has been in a pocket with other things." },
  grubs:   { name: "Tin of Grubs", icon: "rot", target: "enemy", ops: [{ st: "rot", n: 9 }], effect: "Apply 9 Rot to one enemy", text: "For fishing, it says on the lid. Not for what." },
  bulb:    { name: "Flash Bulb", icon: "dull", target: "enemy", ops: [{ st: "dull", n: 2 }, { st: "cracked", n: 2 }], effect: "Apply 2 Dull and 2 Cracked to one enemy", text: "Everybody look here." },
  blanket: { name: "Half a Blanket", icon: "shields", target: "none", ops: [{ guard: 11 }], effect: "All your pieces gain 11 Guard", text: "Somebody else has the other half." },
};
export const ITEM_TEXT = { full: "You can carry 3 consumables. Which one stays here?", kind: "Consumable", got: "{name}: use it in a fight" };
/** What is in a chest, by what stood in front of it: cards to choose one from, relics to choose one from. fine: the skills are sharpened, and one of them is a rare one. */
export const CHESTS = {
  plain: { cards: 3 }, elite: { cards: 4, fine: true, relics: 3, buttons: 25 },
  small: { cards: 3, item: 1 }, middle: { cards: 3, relics: 2 }, large: { cards: 4, fine: true, relics: 3, buttons: 35 },
  boss: { cards: 4, fine: true },
};
export const CHEST_TEXT = {
  say: { plain: "There is a chest where the last of them stood. It wasn't there before.", elite: "It was guarding this. The lock is on the inside.", boss: "It sat on this the whole time.", small: "The box is still open. There is nothing in it that moves.", middle: "The box is still open. It is deeper than it looked.", large: "The box is still open. You can't see the bottom of it." },
  open: "Open it", look: "Reach in", leave: "Leave it shut", go: "Leave it", cards: "One card of {n}", fine: "One card of {n}, the skills sharpened", relics: "One relic of {n}", item: "A consumable", buttons: "{n} Buttons",
};
/** The three boxes: which fights come out of each (rung), and how much harder they are (k). What is left in the box afterwards: CHESTS. */
export const DARES = { small: { rung: 1, k: 0.85, d: 0.85 }, middle: { rung: 2, k: 1.05, d: 1.05 }, large: { rung: 3, k: 1.25, d: 1.15 } };
export const BOOK = { skills: 3 };
export const LAMP = 35, LAMP_MORE = 15; // seconds the lamp burns on a walk between two boards; how much longer with more oil
export const SMALL_LIE = 3; // how many lie there; all of them can be taken
export const RELIC_MAX = 6; // relics on the table at once. More than that: one stays behind

// Carvings: the plain rewards, made in one piece.
export const CARVE = {
  atk: { name: "A Keener Edge", icon: "sword", n: 2, text: "Attack +2" }, guard: { name: "A Thicker Coat", icon: "shield", n: 2, text: "Guard +2" }, hp: { name: "Heartwood", icon: "heart", n: 12, text: "+12 max HP, and heals 12 HP" },
};

// ---------------------------------------------------------------- the ending keeps count. Nothing else shows this, and nothing in play depends on it
export const SANITY = { start: 100, act: -5, saw: -6, sawStarter: -10, lost: -4, lostStarter: -9, fed: -14, fedStarter: -26, sold: -10, soldStarter: -20, self: -12, camp: 2, refuse: 4, boss: 5, lowEnding: 30 };

// What each fight with a rule of its own is about: the goal and how far it is, written over the fight, and what is exactly
// meant, on pointing at it (or at the candle). {n} is its number; one: how it is put when that is 1.
export const RULE_TEXT = {
  waves: { icon: "arrows", goal: "Defeat every wave", left: "Wave {at} of {of}", text: "When all enemies are dead, the next wave comes in. Waves still to come: {n}." },
  hold: { icon: "candle", goal: "Survive until the candle burns out", left: "{n} turns left", one: "The last turn", text: "The candle burns down one mark each turn. When turn {end} is over, the enemies leave and you win. You don't have to kill them all: new ones keep coming." },
  twins: { icon: "thread", goal: "Defeat both in the same turn", text: "If you kill only one of the two, it comes back with {n}% HP after the enemies' turn." },
  captive: { icon: "key", goal: "Hurt the keeper to free your piece", left: "{n} HP to go", text: "The keeper holds one of your pieces until it has lost {n} more HP." },
  dark: { icon: "lamp", goal: "Defeat them in the dark", left: "{n} plans in sight", one: "1 plan in sight", none: "No plan in sight", text: "You only see what an enemy is about to do if you hit it last turn. Plans you can see: {n}." },
};

// ---------------------------------------------------------------- relics: only ever taken for something
// The numbers behind the effects below.
export const RELIC_N = { headphones: 5, cap: 2, shoe: 3, eye: 1, name: 7, shadow: 6, day: 2, voice: 0.5, voiceTurns: 2, nightlight: 3, veil: 4, organ: 5, ticket: 6, watch: 7 };
/** What each part of you costs, now and then: the chance of it. eye: for each enemy, each turn. finger: each order. tooth: each time a piece heals in a fight. The others: each turn. */
export const TOLL = { eye: 0.5, finger: 0.2, voice: 0.2, name: 0.25, shadow: 0.25, tooth: 0.35, day: 0.25 };
export const TOLL_GUARD = 6; // what answers to your name gets
export const TOLL_SAY = { finger: "The die slips", voice: "Doesn't hear you", name: "Answers to your name", shadow: "Held by your shadow", tooth: "Doesn't heal", day: "Has forgotten" };
/** What you notice, each time that you have given a part of yourself away. */
export const SELF_HINT = {
  eye: "You turn your head to look for it. There is less to see on that side than you remember.",
  finger: "You count your fingers. You get a different number each time.",
  voice: "You say that it's all right. Nobody hears it. You didn't, either.",
  name: "Somebody at the table says a name. You look round, to see who is meant.",
  shadow: "The lamp is behind you. There is nothing in front of you.",
  tooth: "You keep putting your tongue where it was. It was years ago. It was just now.",
  day: "Three people are laughing about something. You smile at them, to be polite.",
};
/** And what it adds up to: [how much is gone (your name counts twice), what is said]. From SELF_LOST on you can't refuse what is offered to you at the end. */
export const SELF_LOST = 4;
export const SELF_LESS = [[2, "There is a little less of you at the table. The chair has noticed."], [3, "You find it hard to say no to things. Has it always been hard?"], [4, "If somebody made you an offer now, you couldn't say no. You have looked for the word."]];
export const OMEN_BLOOD = 6;
export const RELICS = {
  headphones: { name: "A Pair of Headphones", icon: "headphones", effect: "At the start of each fight, all your pieces gain 5 Guard", text: "The wire has been bitten through. Something is still playing." },
  cap:        { name: "A Baseball Cap", icon: "cap", effect: "All your pieces: Attack +2", text: "Still damp from the rain. That was hours ago." },
  shoe:       { name: "One Wet Trainer", icon: "shoe", effect: "On the first 3 turns of each fight, all your pieces heal 3 HP", text: "It's still laced." },
  ticket:     { name: "A Bus Ticket, Return", icon: "ticket", effect: "All healing heals 6 HP more", text: "The return half hasn't been used." },
  inhaler:    { name: "An Inhaler", icon: "inhaler", effect: "In each fight, the first Attack of each piece deals double damage", text: "It says: one puff, twice a day. The name on it has been scratched out." },
  tags:       { name: "A Name Tape", icon: "tape", effect: "All your pieces take 2 less damage from each hit", text: "The kind that is sewn into a collar." },
  firstDie:   { name: "The First Die", icon: "die", effect: "Your die never rolls a 1", text: "Knucklebone. Somebody's." },
  whistle:    { name: "A Whistle on a String", icon: "whistle", effect: "All skills get +2 and rest 1 turn less, except for long rests", text: "For emergencies." },
  watch:      { name: "A Watch, Stopped", icon: "clock", effect: "At the start of each fight, all enemies get 7 Rot", text: "Ten past four. The strap has been bitten." },
  nightlight: { name: "A Night Light", icon: "lamp", effect: "While you have a piece in the front row, your back row takes 3 less damage from each hit", text: "She said that she would leave it on." },
  veil:       { name: "A Black Veil", icon: "drop", effect: "Once one of your pieces has died in a fight, the others gain 4 Guard every turn", text: "It has been worn once. It is still damp on one side." },
  bobble:     { name: "A Hair Bobble", icon: "ward", effect: "At the start of each fight, all your pieces gain 1 Ward", text: "There are three hairs in it. One of them is yours." },
  organ:      { name: "A Mouth Organ", icon: "clock", effect: "Every third turn, all your pieces: Attack +5", text: "It breathes in when you pick it up." },
  spareKey:   { name: "The Spare Key", icon: "key", effect: "Every second turn, the first order counts double", text: "You always wondered where you'd put it." },
  // your own
  eye:    { name: "Your Left Eye", self: true, icon: "eye", effect: "All your pieces: +1 to attacks, Guard and skills", cost: "Each turn, for each enemy: 50% chance that you can't see what it is about to do", text: "It is still looking at you. It looks well." },
  finger: { name: "Your Little Finger", self: true, icon: "finger", effect: "All skills get +2 and rest 1 turn less, except for long rests", cost: "Each order: 20% chance that your die shows its lowest number", text: "It taps when it thinks that you're asleep." },
  voice:  { name: "Your Voice", self: true, icon: "voice", effect: "On the first 2 turns of each fight, all enemies deal half damage", cost: "Each turn: 20% chance that one of your pieces can't act", text: "It is in the jar. It has been calling for someone." },
  name:   { name: "Your Name", self: true, icon: "tape", effect: "All your pieces: +7 max HP", cost: "Each turn: 25% chance that an enemy gains 6 Guard", text: "It suited you. Wherever you end up tonight, you won't be able to tell them who you are." },
  shadow: { name: "Your Shadow", self: true, icon: "shadow", effect: "All enemies start each fight with 6 HP less", cost: "Each turn: 25% chance that one of your pieces can't change row", text: "It stayed at the table when you got up." },
  tooth:  { name: "Your Tooth", self: true, icon: "tooth", effect: "In each fight, the first of your pieces to die comes back with 1 HP", cost: "Each time a piece heals in a fight: 35% chance that it heals nothing", text: "The old kind. The kind you were paid for." },
  day:    { name: "The Day You Met", self: true, icon: "photo", effect: "One of your pieces, and you aren't told which: +2 to attacks, Guard and skills", cost: "Each turn: 25% chance that one of your pieces can't use its skills", text: "Sunshine. A wall. Somebody laughing, whoever it was. When the door opens, you won't know who to take home." },
};

/** The numbers behind those that have to do with HP. */
export const KEEP_N = { stub: 5, matchbox: 5, frame: 7, spoon: 4, thimble: 10, rod: 8, peg: 6, scraper: 9, flies: 3, splinter: 3, bell: 7, wedge: 1 / 3 };
export const KEEPSAKES = {
  nail:     { name: "Bent Nail", icon: "nail", effect: "All pieces in your front row: Attack +2", text: "It was holding something shut." },
  stub:     { name: "Candle Stub", icon: "candle", effect: "After each fight, all your pieces heal 5 HP", text: "Still warm." },
  milk:     { name: "Milk Tooth", icon: "tooth", effect: "In each fight, the first hit on one of your pieces misses", text: "Not yours. You checked." },
  leg:      { name: "Chair Leg", icon: "leg", effect: "All your pieces: Guard +2", text: "Four chairs. Fifteen legs." },
  matchbox: { name: "Wet Matchbox", icon: "match", effect: "At the start of each fight, all enemies get 5 Rot", text: "They light anyway." },
  glasses:  { name: "Someone's Glasses", icon: "glasses", effect: "On the first turn of each fight, you see which pieces the enemies will attack", text: "Everything is slightly nearer." },
  button:   { name: "Button Eye", icon: "button", effect: "A piece that is alone in its row: Attack +3", text: "It goes on the left." },
  thread:   { name: "Red Thread", icon: "thread", effect: "Your back row takes 2 less damage from each hit", text: "Tied to your finger when you woke." },
  hinge:    { name: "Loose Hinge", icon: "hinge", effect: "Your pieces can change row even while Held or Nailed", text: "The door doesn't miss it." },
  key:      { name: "House Key", icon: "key", effect: "Between boards, there is 1 more thing to find in the house", text: "It fits every lock but the front." },
  moth:     { name: "Dried Moth", icon: "moth", effect: "When one of your pieces dies, the others gain 3 Sharp", text: "It died facing the lamp." },
  straw:    { name: "Short Straw", icon: "straw", effect: "2 more free knocks on every board", text: "Everybody drew the same one." },
  splinter: { name: "Splinter", icon: "thorns", effect: "All your pieces always have 3 Thorns", text: "Under the nail. It has a grain." },
  frame:    { name: "Empty Frame", icon: "photo", effect: "All your pieces: +7 max HP", text: "The glass is fogged from inside." },
  spoon:    { name: "Cold Spoon", icon: "spoon", effect: "All healing heals 4 HP more", text: "It has been breathed on." },
  thimble:  { name: "Thimble", icon: "thimble", effect: "A piece with 10 HP or less takes half damage", text: "There is a fingertip's worth of dust in it." },
  ribbon:   { name: "School Ribbon", icon: "ribbon", effect: "While you have 3 pieces in a fight, they get +1 to attacks, Guard and skills", text: "Second place." },
  bell:     { name: "Servant's Bell", icon: "bell", effect: "The first skill you use in each fight gets +7", text: "It rings in a room you haven't found." },
  coin:     { name: "Coin from an Eyelid", icon: "coin", effect: "After each elite fight, choose 1 of 4 relics", text: "One of two." },
  photo:    { name: "Class Photograph", icon: "photo", effect: "At the start of each fight, all your pieces gain 4 Guard", text: "Four faces have been scratched out. They're new scratches." },
  glove:    { name: "Left Glove", icon: "finger", effect: "When your die rolls a 6, Attacks deal double damage", text: "Small. Still curled." },
  chalk:    { name: "Stub of Chalk", icon: "chalk", effect: "When you apply Cracked, apply 1 more", text: "Somebody was keeping count." },
  bill:     { name: "Unpaid Bill", icon: "ticket", effect: "Everything the coat sells costs a third less", text: "Made out to the house." },
  soap:     { name: "Bar of Soap", icon: "soap", effect: "Your pieces lose no HP to Rot", text: "One hair, not yours." },
  bookmark: { name: "Bookmark", icon: "ribbon", effect: "On the first turn of each fight, all your pieces get +2 to attacks, Guard and skills", text: "They stopped at a good part." },
  wedge:    { name: "Door Wedge", icon: "wedge", effect: "Your pieces keep a third of their Guard each turn", text: "Teeth on one side." },
  keyhole:  { name: "Keyhole Cover", icon: "eye", effect: "All pieces in your back row: Attack +2", text: "Somebody has worn it bright by looking." },
  rod:      { name: "Stair Rod", icon: "arrow", effect: "When a piece moves to your front row, it gains 8 Guard", text: "Brass. It is bent in the middle, as if somebody had missed a step." },
  pin:      { name: "Rusty Pin", icon: "thorns", effect: "All your pieces: Attacks also apply 1 Rot", text: "It was in the hem. It has been waiting there for a hand." },
  flies:    { name: "Jar of Flies", icon: "moth", effect: "When an enemy dies, all other enemies get its Rot, and 3 more", text: "They only stop when somebody else is in the room." },
  peg:      { name: "Clothes Peg", icon: "hinge", effect: "After a piece Guards, the next piece to act gets +6", text: "There is a line in the yard. Nobody has taken the washing in." },
  scraper:  { name: "Boot Scraper", icon: "shoe", effect: "When an enemy changes row, it takes 9 damage", text: "What is on it isn't mud." },
};

/**
 * Small finds of the walk between two boards. now: it goes straight into your pieces (or your pocket) and is gone; it may turn up again.
 * The others are a little help for the rest of the game, n: how much, and lie on the table: only one of them on each walk.
 */
export const SMALL = {
  stone:   { name: "Whetstone", icon: "sharp", now: { atk: 1 }, effect: "All your pieces: Attack +1" },
  cork:    { name: "Cork", icon: "shield", now: { guard: 1 }, effect: "All your pieces: Guard +1" },
  stud:    { name: "Collar Stud", icon: "button", now: { max: 4 }, effect: "All your pieces: +4 max HP" },
  balm:    { name: "Tin of Balm", icon: "heart", now: { heal: 12 }, effect: "All your pieces heal 12 HP" },
  purse:   { name: "Coin Purse", icon: "purse", now: { buttons: 20 }, effect: "20 buttons" },
  marble:  { name: "Glass Marble", icon: "knock", now: { knocks: 1 }, effect: "1 more free knock on every board" },
  cushion: { name: "Pincushion", icon: "thorns", n: 3, effect: "The first skill you use in each fight gets +3", text: "Five pins. There were six." },
  wax:     { name: "Sealing Wax", icon: "candle", n: 3, effect: "At the start of each fight, all your pieces gain 3 Guard", text: "The seal isn't broken." },
  bait:    { name: "Rat Bait", icon: "rot", n: 2, effect: "At the start of each fight, all enemies get 2 Rot", text: "There are no rats. Not any more." },
  top:     { name: "Spinning Top", icon: "die", n: 2, effect: "On the first turn of each fight, all your pieces: Attack +2", text: "Still a little warm from somebody's hand." },
  horn:    { name: "Shoehorn", icon: "shoe", n: 4, effect: "When a piece moves to your front row, it gains 4 Guard", text: "For very small shoes." },
  bone:    { name: "Wishbone", icon: "tooth", n: 2, effect: "All healing heals 2 HP more", text: "Nobody wanted to pull the other end." },
};

// ---------------------------------------------------------------- heirlooms: family things, found in the house, kept for ever. All of them work at once
export const HEIRLOOMS = {
  thimble:   { name: "The Thimble", icon: "thimble", levels: 1, effect: ["In each fight, the first hit on each of your pieces deals 2 less damage"], text: "Your grandmother's. She pushed the needle through whatever it was." },
  spoon:     { name: "The Christening Spoon", icon: "spoon", levels: 1, effect: ["After each fight, all your pieces heal 3 HP"], text: "Your name is on it, and a date you weren't born on." },
  watch:     { name: "The Stopped Watch", icon: "clock", levels: 1, effect: ["The first skill you use in each fight gets +5"], text: "He wound it every night. It never went." },
  milktooth: { name: "The Milk Tooth", icon: "tooth", levels: 2, effect: ["Attacks add a second die: a d4", "Attacks add a second die: a d6"], text: "Your mother kept all of yours. There is one too many." },
  knuckle:   { name: "The Knucklebone", icon: "die", levels: 2, effect: ["Guard adds a second die: a d4", "Guard adds a second die: a d6"], text: "It was your father's game. He always went first." },
  ring:      { name: "The Ring", icon: "coin", levels: 1, effect: ["Once per game, a piece that would die keeps 1 HP"], text: "It was cut off somebody's finger to get it into the box." },
};
export const EXTRA_DIE = [0, 4, 6]; // by level
export const UP_HP = 3; // max HP for each find in the house that is about HP
export const HEIR_N = { thimble: 2, spoon: 3 };

// ---------------------------------------------------------------- the house: what is kept between games
// Nothing is bought. Whatever makes the next game different lies somewhere in the house and is found on foot, once.
// After every game the house may have one more place in it. when: counters in meta.tally (runs, boss1, boss2, boss3, wins);
// one of them reaching its number is enough. At most one place opens each time you wake, in this order.
export const PLACES = {
  hall:     { name: "The hall", when: { runs: 1 }, line: "The hall was never this long." },
  dining:   { name: "The dining room", when: { runs: 2 }, line: "There is a door in the hall that you painted over in your head." },
  nursery:  { name: "The nursery", when: { boss1: 1, runs: 4 }, line: "Somewhere further in, a music box is being wound." },
  study:    { name: "The study", when: { runs: 5 }, needs: "studyKey", line: "There is a door in the hall without a handle. The pictures have been hung again, by somebody else." },
  cellar:   { name: "The cellar", when: { boss2: 1, runs: 7 }, needs: "cellarKey", line: "You can hear water. It is under the floor, and it is moving." },
  garden:   { name: "The garden room", when: { boss3: 1, runs: 9 }, line: "There is a draught, and it smells of leaves." },
  workshop: { name: "The workshop", when: { wins: 1 }, line: "Somebody has left a door open for you. Behind it, somebody is sanding." },
  bedroom:  { name: "Your room", when: { wins: 2, boss4: 1 }, line: "Upstairs, a bed has been made up. It has been turned down on one side." },
  attic:    { name: "The attic stairs", when: { boss4: 1 }, line: "There is a narrow door in the hall that wasn't there. Somebody is dragging a small chair across the floor above you." },
};
// kind: statue (joins those that can be met on the boards, and stands at the table for the next game) | heirloom | thing | key |
// when: what has to be so before it can be found: { found: [...], tally: {...}, room }.
// belonging (hung by the front door: each pulls a nail) | tool. up: what it adds to in every game from now on.
// place: where it lies. drift: it lies in some room you know already, on a return with no new place.
export const LOOT = {
  tin:       { kind: "thing", place: "hall", up: { pocket: 1 }, name: "A Button Tin", icon: "button", effect: "Start every game with 20 Buttons", text: "Shortbread, once. Every coat in the house has given something." },
  wax1:      { kind: "thing", place: "hall", up: { hp: 1 }, name: "A Cake of Beeswax", icon: "heart", effect: "All your pieces: +3 max HP", text: "It has kept a thumbprint. The thumb was very small." },
  knocker:   { kind: "thing", place: "hall", up: { knock: 1 }, name: "The Door Knocker", icon: "knock", effect: "1 more free knock on every board", text: "It is on the inside of the wall. It always was." },
  soldier:   { kind: "statue", role: "soldier", place: "hall", text: "He was in the wall, behind the picture. He is still standing to attention." },
  spoon:     { kind: "heirloom", id: "spoon", level: 1, place: "dining" },
  bellows:   { kind: "thing", place: "dining", up: { rest: 1 }, name: "The Bellows", icon: "fire", effect: "Your pieces heal more at a camp", text: "They still have a breath in them. Whose, it doesn't say." },
  baize:     { kind: "thing", place: "dining", up: { guard: 1 }, name: "A Piece of Green Baize", icon: "shield", effect: "All your pieces: Guard +1", text: "Glued under the feet, so that nobody hears them move." },
  gambler:   { kind: "statue", role: "gambler", place: "dining", text: "She was at the table already. She had dealt you in." },
  cellarKey: { kind: "key", place: "dining", name: "A Wet Key", icon: "key", effect: "It opens the door under the stairs", text: "It drips, and it doesn't stop." },
  milktooth: { kind: "heirloom", id: "milktooth", level: 1, place: "nursery" },
  toykey:    { kind: "thing", place: "nursery", up: { keep: 1 }, name: "The Toy Box Key", icon: "key", effect: "Start every game with a relic, 1 of 2", text: "You were told to bring a toy. You can hear them settling when you turn it." },
  wax2:      { kind: "thing", place: "nursery", up: { hp: 1 }, name: "A Wax Crayon", icon: "heart", effect: "All your pieces: +3 max HP", text: "Red. It has been used for one drawing, over and over." },
  shield:    { kind: "statue", role: "shield", place: "nursery", text: "It was standing in front of the bed. It had been told to, by somebody small." },
  minstrel:  { kind: "statue", role: "minstrel", place: "nursery", text: "He was standing on the rails. The train had stopped to listen." },
  wren:      { kind: "belonging", place: "nursery", name: "Wren's Phone", icon: "call", text: "It was ringing under the pillow. It said that it was you." },
  oilcan:    { kind: "thing", place: "cellar", up: { lamp: 1 }, name: "A Can of Lamp Oil", icon: "lamp", effect: "Between boards, the lamp lasts 15 seconds longer", text: "It is a very old house. It has given up a lot of oil." },
  watch:     { kind: "heirloom", id: "watch", level: 1, place: "cellar" },
  whetstone: { kind: "thing", place: "cellar", up: { atk: 1 }, name: "A Whetstone", icon: "sword", effect: "All your pieces: Attack +1", text: "Worn into a saddle. It fits what you are holding." },
  knuckle:   { kind: "heirloom", id: "knuckle", level: 1, place: "cellar" },
  doctor:    { kind: "statue", role: "doctor", place: "cellar", text: "It was in the boat. It had let itself in, and rowed." },
  headsman:  { kind: "statue", role: "headsman", place: "cellar", when: { tally: { boss3: 1 } }, text: "He was at the foot of the stair, with his foot on the block. He had been waiting for you to be quite sure." },
  tobias:    { kind: "belonging", place: "cellar", name: "Tobias's Jacket", icon: "cap", text: "The sleeves have been tied in a knot. It took you a while to undo them." },
  page:      { kind: "thing", place: "garden", up: { skill: 1 }, name: "A Page of the Rules", icon: "book", effect: "Start every game by choosing 1 of 3 skills", text: "Rule 5. It has been torn out, folded small, and swallowed at least once." },
  lens:      { kind: "thing", place: "garden", up: { choose: 1 }, name: "A Reading Glass", icon: "glasses", effect: "Books offer 4 skills instead of 3", text: "Hold it to the page and there is another page." },
  wax3:      { kind: "thing", place: "garden", up: { hp: 1 }, name: "A Jar of Resin", icon: "heart", effect: "All your pieces: +3 max HP", text: "There is something in the middle of it. It has its legs folded." },
  beak:      { kind: "thing", place: "garden", up: { knock: 1 }, name: "A Woodpecker", icon: "knock", effect: "One more free knock on every board", text: "Stuffed. It is still going, if you listen." },
  mourner:   { kind: "statue", role: "mourner", place: "garden", text: "It was out there with the others. It was the only one that didn't move." },
  chieftain: { kind: "statue", role: "chieftain", place: "garden", when: { tally: { wins: 1 } }, text: "He had come out of the trees. He looked past you at the house, and counted the windows." },
  ines:      { kind: "belonging", place: "garden", name: "Ines's Umbrella", icon: "drop", text: "It was open, in the tree, a long way above anybody's reach." },
  milktooth2:{ kind: "heirloom", id: "milktooth", level: 2, place: "workshop" },
  knuckle2:  { kind: "heirloom", id: "knuckle", level: 2, place: "workshop" },
  ring:      { kind: "heirloom", id: "ring", level: 1, place: "workshop" },
  gouge:     { kind: "thing", place: "workshop", up: { atk: 1 }, name: "His Gouge", icon: "sword", effect: "All your pieces: Attack +1", text: "The handle has worn to the shape of a hand. Yours goes in easily." },
  offcut:    { kind: "thing", place: "workshop", up: { guard: 1 }, name: "An Offcut", icon: "shield", effect: "All your pieces: Guard +1", text: "Heartwood. There are four of them, and three have been used." },
  monk:      { kind: "statue", role: "monk", place: "workshop", when: { found: ["ring"], tally: { wins: 2 } }, text: "He was the only one on the bench that was finished. He had one hand up, as if to say: enough." },
  pliers:    { kind: "tool", place: "workshop", name: "A Pair of Pliers", icon: "hammer", effect: "It will pull a nail", text: "There are little crescents on the jaws. They fit teeth, too." },
  studyKey:  { kind: "key", place: "hall", when: { room: "study" }, name: "A Doorknob", icon: "key", effect: "It fits the door without a handle", text: "It was behind the last picture, still warm from somebody's hand." },
  sideKey:   { kind: "key", place: "study", name: "A Key on a String", icon: "key", effect: "It opens the side door in the hall", text: "There is a paper label on it. OUT, it says. It is your handwriting." },
  crank:     { kind: "tool", place: "study", when: { room: "nursery" }, name: "A Window Handle", icon: "again", effect: "It winds a window up", text: "Kept in the clock, where the pendulum ought to be. The clock went all the same." },
  smallKey:  { kind: "key", place: "nursery", when: { found: ["crank"] }, name: "A Very Small Key", icon: "key", effect: "It opens a drawer", text: "It was on the sill, on the outside. It had been put down carefully, so as not to wake you." },
  spear:     { kind: "statue", role: "spear", place: "study", text: "She was on the armchair, to be a little taller. She was keeping an eye on the door." },
  purse:     { kind: "thing", place: "study", when: { found: ["smallKey"] }, up: { pocket: 1 }, name: "Somebody's Purse", icon: "button", effect: "Start every game with 20 more Buttons", text: "Four bus tickets, all singles. The date is tonight's." },
  penknife:  { kind: "thing", place: "study", when: { tally: { given: 1 } }, up: { atk: 1 }, name: "A Child's Penknife", icon: "sword", effect: "All your pieces: Attack +1", text: "It wasn't locked. Something had been holding the drawer shut from the inside, until you gave one of them away." },
  tack:      { kind: "thing", place: "study", when: { tally: { trio: 1 } }, up: { slots: 1 }, name: "A Tray with a Velvet Lining", icon: "case", effect: "You can carry 1 more relic", text: "Three shapes are pressed into the velvet. You know which three." },
  photo:     { kind: "clue", place: "study", when: { room: "bedroom" }, name: "A Photograph", icon: "eye", effect: "Four of you, on the front step", text: "The door behind you is open. Nobody remembers who took it. There is a shadow across the step, sitting down." },
  tile:      { kind: "tile", place: "study", when: { found: ["sideKey", "purse", "penknife", "tack", "photo"] }, name: "The Last Square", icon: "start", effect: "The board has another side", text: "It isn't a square of the board. It is what was cut out, to make room for the hinge." },
  abbess:    { kind: "statue", role: "abbess", place: "bedroom", text: "She was standing at the foot of the bed. She always had been." },
  pyjamas:   { kind: "thing", place: "bedroom", up: { hp: 1 }, name: "Your Pyjamas", icon: "heart", effect: "All your pieces: +3 max HP", text: "Folded on the pillow. They have been worn, and mended, and let down twice." },
  tape:      { kind: "thing", place: "bedroom", up: { rest: 1 }, name: "A Cassette", icon: "whistle", effect: "Your pieces heal more at a camp", text: "It was in the suitcase. All four of you are on it, laughing. Then three of you are asked to stop." },
  // her name, in five pieces, and what it is for
  letterA:   { kind: "letter", place: "nursery", when: { tally: { boss4: 1 } }, name: "A Letter", icon: "book", effect: "An A. One of five", text: "An alphabet block. The corners have been chewed." },
  letterG:   { kind: "letter", place: "cellar", when: { tally: { boss4: 1 } }, name: "A Letter", icon: "book", effect: "A G. One of five", text: "It had come up out of the water, and waited where you would step." },
  letterN:   { kind: "letter", place: "garden", when: { tally: { boss4: 1 } }, name: "A Letter", icon: "book", effect: "An N. One of five", text: "It was lying in the leaves, face down. Something had been sitting on it to keep it warm." },
  letterE:   { kind: "letter", place: "workshop", when: { tally: { boss4: 1 } }, name: "A Letter", icon: "book", effect: "An E. One of five", text: "He has cut this one again and again. It was never good enough for her." },
  letterS:   { kind: "letter", place: "bedroom", when: { tally: { boss4: 1 } }, name: "A Letter", icon: "book", effect: "An S. One of five", text: "It was in your room. You have no idea how long you've had it." },
  card:      { kind: "name", place: "attic", when: { found: ["letterA", "letterG", "letterN", "letterE", "letterS"] }, name: "Her Place Card", icon: "voice", effect: "The one at the end of the board will talk to you", text: "“Agnes.” It has been written out very neatly. It was for a party that nobody came to." },
  thimble:   { kind: "heirloom", id: "thimble", level: 1, drift: true },
  jewel:     { kind: "thing", drift: true, up: { slots: 1 }, name: "A Jewellery Box", icon: "case", effect: "You can carry 1 more relic", text: "It plays four notes, and stops as if it had heard you." },
  wax4:      { kind: "thing", drift: true, up: { hp: 1 }, name: "A Church Candle", icon: "heart", effect: "All your pieces: +3 max HP", text: "Somebody has lit it for you already. It has your date on it." },
  tongs:     { kind: "thing", drift: true, up: { rest: 1 }, name: "The Fire Tongs", icon: "fire", effect: "Your pieces heal more at a camp", text: "For picking things out again." },
  jewel2:    { kind: "thing", drift: true, up: { slots: 1 }, name: "A Coat with Deep Pockets", icon: "case", effect: "You can carry 1 more relic", text: "There is a hand in one of them. It is only cold, and lets go." },
};
/** Statues that stand in the cabinet, in the order of its niches: the six that can be brought are opposite the way in. */
export const NICHES = ["soldier", "gambler", "shield", "doctor", "mourner", "minstrel", "guard", "wizard", "hunter", "priest", "brute", "knight", "spear", "headsman", "chieftain", "monk", "abbess", "you"];
/** The study's desk: six drawers, each shut in its own way. what: what lies in it, shut: what is said when it won't open. */
export const DRAWERS = [
  { what: "sideKey" }, { what: "purse", shut: "Locked. The keyhole is no bigger than a grain of rice." },
  { what: "penknife", shut: "It isn't locked. Something is holding it from the inside. It hasn't had anything yet." },
  { what: "tack", shut: "Three marks are cut into the front. They want to be brought out of the wood together.", icons: true },
  { what: "photo", shut: "Three little wheels, with pictures on them.", dials: true }, { what: "tile", shut: "No keyhole. Five notches are cut in the edge of it.", notches: true }];
/** Who has to beat the first board together for the fourth of them. */
export const TRIO = ["priest", "brute", "knight"];
export const DIALS = { signs: ["eye", "candle", "tooth", "key", "drop", "bell"], answer: ["bell", "tooth", "eye"] };
/** The pictures to be turned to the wall, in the order of the verse, and what is said. */
export const HUNG = { order: ["nightmare", "ophelia", "fiddler", "hammer"], verse: ["Let her sleep first.", "Then let her float.", "Then he can stop listening.", "She was never going to look at you. Turn her last."] };
export const HALFPAST = [7, 20]; // what the clock in the study has to say. It is in the drawing on the nursery wall
/** Her name, and the block that each letter of it is on. */
export const HER = [..."AGNES"], HER_LETTERS = HER.map((l) => "letter" + l);
/**
 * The torn diary of the woman who owned the house until she went missing, in her order. place: the room its page lies in;
 * runs, or wins / boss4: what has to be so. Never on the first walk. Her name isn't in it; the final page says what to look for (clue).
 */
export const DIARY = {
  house: { place: "hall", when: { runs: 2 }, date: "3 October", text: [
    "The house is mine since this morning. It is too big for one person, and it was too cheap. The agent wouldn't come in. He gave me the keys over the gate.",
    "I have hung Mother's portrait in the parlour, so that there is a face I know.",
    "There is an attic. Somebody has papered over the door to it."] },
  table: { place: "dining", when: { runs: 3 }, date: "11 October", text: [
    "I laid the table for one. When I came back from the kitchen it was laid for four.",
    "I live alone. I have counted the cups and locked the cupboard.",
    "At night something small rolls across the floor above me. It rolls, and it stops. Then there are steps, light ones. Never more than six."] },
  shadow: { place: "nursery", when: { runs: 4 }, date: "19 October", text: [
    "I saw it today, in full daylight. A black shadow in the nursery door, no taller than my shoulder. I thought that it was mine.",
    "I put my hand up. It didn't.",
    "By the time I had fetched the lamp it was gone. Tonight it was in the hall mirror, behind me. There was nobody behind me."] },
  box: { place: "cabinet", when: { runs: 5 }, date: "24 October", text: [
    "I cut the paper away and went up to the attic. There is nothing up there but a box. It is a board game, an old one, carved by hand, and somebody has nailed it shut.",
    "I counted the nails. So many, for a toy. Half of them are bent. Whoever did it was in a great hurry.",
    "I put my ear to the lid and knocked, I don't know why. Something knocked back."] },
  toymaker: { place: "study", when: { runs: 6 }, date: "2 November", text: [
    "I have been to the library. A toymaker built this house. He had a daughter. On her ninth birthday he set the table for her and three friends, and nobody came.",
    "She was never seen again after that evening. He told people that she had gone to stay with an aunt. There was no aunt.",
    "He finished one last game that winter. He never sold it."] },
  police: { place: "cellar", when: { runs: 8 }, date: "9 November", text: [
    "The old papers say that the police dug up the garden, and then the cellar. They found nothing, and had to let him go.",
    "One of them remembered him sitting at the table the whole time, with both hands flat on the lid of a box, as if it might open.",
    "They looked under every floor in this house. Nobody thought of looking in the game."] },
  opposite: { place: "garden", when: { runs: 10 }, date: "15 November", text: [
    "It isn't the house. It is the box. Wherever I put it, that is where she is.",
    "I have pulled the nails out. I thought that if somebody opened it, she could go.",
    "She sat down across from me. She has no face, only the dark where it should be, and two eyes in it. I had expected her to be sad. She isn't sad. I have never seen anybody so angry sit so still. She pushed the die over to my side."] },
  bench: { place: "workshop", when: { wins: 1 }, date: "16 November", text: [
    "His own book was under the bench. I wish I hadn't read it.",
    "“She cried because nobody came,” he writes. “I have made it quiet. I have made her a place where nobody can leave the table before the end.” All that winter he heard her knocking.",
    "The last thing in it is that he is going to sit down and play with her, so that it stops. After that the pages are empty. I think that I have met him. He is on the last board."] },
  nailed: { place: "bedroom", when: { wins: 2, boss4: 1 }, date: "20 November", text: [
    "The boy who brings the milk saw the board, and sat down before I could say anything. This morning there is a new piece in the box. I know that way of standing, with one shoulder up.",
    "She will do it to anybody who sits down. Somebody took everything from her at a table. She is only taking it back.",
    "I have nailed it shut again and carried it up. If you find this, leave it where it is."] },
  last: { place: "attic", when: { boss4: 1 }, date: "No date", text: [
    "The nails were on my pillow this morning, all of them, in a row.",
    "I don't think that anybody has spoken to her since that evening, not to her. If somebody did, she might remember that she was more than angry. I am going to sit down and ask her"],
    torn: "The rest is in another hand. A child's." },
  // the final page, the one clue to her name: it lies in the hall from the first time she has been beaten, before any other
  name: { place: "hall", clue: true, when: { boss4: 1 }, date: "Night", text: [
    "I know what she is afraid of. It is her own name.",
    "He scratched it out of everything he kept, but it was on her blocks too, five letters, and they are still somewhere in this house. I said the first one aloud. Every door slammed.",
    "I have found two. The lamp is going out, and she has pulled out my chair. I can't find the others. I can't find"],
    torn: "The rest is in a child's hand." },
};
export const DIARY_TEXT = { page: "A torn page", name: "The torn diary", away: "Put it away", before: "The page before", next: "The next page", gap: "Some pages are missing here.", kept: "A page of somebody's diary. You put it on the chest in the hall." };
/** The portrait in the parlour is once somebody else, until you have looked at it. */
export const SHADE = { runs: 4, say: "You were sure that this wasn't the picture that hung here. It is only the shadow of a girl. You feel a chill just by looking at it.", after: "It is the old portrait again. You don't go any nearer." };
/** What somebody wrote down in the study, sheet by sheet; and a list in your own room. */
export const JOURNAL = [
  "It can only be played by four. I have tried it with three. It put somebody in the empty chair, so as not to be rude.",
  "They are not in the wood. They are the wood. I took one apart to see. I have put it back together. It won't look at me.",
  "I turned the board over. I shouldn't have done. It is only somebody's name, and room underneath.",
];
export const JOURNAL_MINE = ["Milk", "Batteries", "Ring Ines back", "", "Don't go in", "Don't go in", "Don't sit down"];
/** What is written and said about the things to work out. */
export const CLUE = {
  turnIt: "Turn it to the wall", wrong: ["They have all turned round again.", "They have turned round. They would like it done properly."], knob: "Something falls down behind the panelling, and rolls.",
  card: "A card, folded once", tallies: "Look at the scratches", talliesText: (n) => `${n === 1 ? "One. One" : `${n}. One`} for every time you have sat down. You didn't make them.`,
  sideDoor: "The side door", sideShut: "Locked. Through it you can hear a bus go by, and somebody laughing.",
  side: ["It opens. There is the lane, and the rain. It is ten minutes to your own front door.", "You call them. Tobias. Ines. Wren. There are three hooks on the wall, and nobody.", "Behind you, down the hall, somebody pulls your chair out for you."],
  unfinished: "The game isn't finished.", away: "Run away", stay: "Go back in", stayed: "It shuts by itself. It doesn't lock. It knows you'll look at it again.",
  drawing: "Look at the drawing", drawingText: "Somebody has drawn when it comes. It is always the same time.",
  window: "The window", windowShut: "It winds up, or it used to. The handle has been taken away.", windowOpen: "The rain comes in. Somebody has left something on the sill.",
  drawers: ["First drawer", "Second drawer", "Third drawer", "Fourth drawer", "Fifth drawer", "Sixth drawer"], wheels: ["First wheel", "Second wheel", "Third wheel"], notches: (n) => ["Five notches. All of them are empty.", "Five notches. One has a pin in it.", "Five notches. Two have pins in them.", "Five notches. Three have pins in them.", "Five notches. Four have pins in them. One more."][n],
  clock: "The clock", clockStill: "It has stopped. It is holding its breath.", clockOpen: "It strikes, once. The little door in the front swings open.", paper: "A sheet of paper", mirror: "Look in the mirror",
  suitcase: "A suitcase", suitcaseTitle: "Your name is on it. The lock wants a number.", suitcaseOpen: "How many times you have come home.", play: "Press play", played: ["Four of you, laughing. One go, somebody says.", "Then a click, and only three of you are laughing.", "The rest of the tape is somebody rolling a die."], noTape: "There's no tape in it. It is warm.",
  bed: "Your bed", bedText: ["It is breathing.", "There is nobody in it. It's still warm."],
};
/** What holds the front door: one nail for each of these, hung on its hook; the pliers pull the last. */
export const NAILS = ["wren", "tobias", "ines", "pliers"];
export const NIGHT = {
  cabinet: "Cabinet", parlour: "The parlour", room: { portrait: "The portrait", cupboard: "The cupboard", telly: "The television", rocker: "The rocking chair",
    say: {
      portrait: ["You take a step to the left. So do her eyes.", "She has been looking at you since you came in. She was looking at the door before that.", "You try it from the corner of the room. She finds you there, too."],
      cupboard: ["Four cups, and four saucers. Only one of the cups is dusty.", "It smells of candle wax, and of somebody's best coat."],
      telly: ["For a moment there was a room on it. It was this one.", "It isn't plugged in."],
      window: ["There were four of you under that tree, waiting for the rain to stop.", "The trees are nearer than they were. It's only the light."],
      rocker: ["Somebody has put a hand on it. You haven't.", "The seat is worn on one side, where a child would sit by somebody."],
      tall: ["It likes to know where you are.", "It is much too big for her. She has never said so."],
      clock: ["It has gone back an hour. It will be the same hour again.", "It strikes one. It always strikes one."],
    } }, owned: "It is yours.", ring: "A ring in the dust, where something stood.", guest: "You may meet it on the boards now.", brought: "It comes with you to the next game.", stays: "It stays in the cabinet. You may meet it on the boards.",
  place: "Place on the table", which: "The table is full. Which one goes back?", three: "Six of them can come with you. Only three fit on the table.",
  hook: "A hook, and a name written over it in pencil.", hung: ["You hang it up. Behind you, a nail lets go of the door.", "You hang it up. Another nail.", "You hang it up. Three nails are on the floor. The last has been driven in too deep for fingers."],
  pull: "It comes out slowly, and it is much longer than the door is thick. The door is only shut now.", nails: ["Four nails, driven in from this side.", "Three nails.", "Two nails.", "One nail, and it is in to the head."], free: "Nothing holds it any more. It is only waiting for you to win.",
  shut: ["That was the last square. You run. You know the way by now.", "The door comes open.", "Behind it is the hall.", "It is only nailed. Nails come out."], short: "The board has stopped one square short.", noKnob: "There is no handle. There is a square hole, and a draught in it.", locked: "Locked. Water is running out under it.", dark: "It is too dark to go further without the lantern.",
  sit: "Sit down at the table", go: "Go in", back: "Go back", keep: "Keep it", belongs: "There is a hook by the front door with a name over it.", drift: "Something in the house has been moved.", again: "You were outside. You are nearly sure that you were outside.", up: "Climb out", run: "Hold Shift to run.", eye: "Look in", chair: "Sit in the chair that is the right way up", key: "Unlock it",
  her: ["“Run, if you like,” says the one at the end of the table. “You have until morning. I have the whole house.”", "“There are sixty names in my lid,” she says. “At night I can still hear every one of them.”"],
  page: "There is a torn page on the floor of the hall. It wasn't there before.",
  noLetters: "Her name is still in this house, in five pieces.",
  someLetters: (n) => `You have ${["", "one", "two", "three", "four"][n]} of the five letters of her name. The rest are still in the house.`,
  spell: "Those are all the letters of her name. Up in the attic, something is waiting to be spelt.",
  attic: "The little table", atticFew: (n) => `Five square hollows in a row. You have ${n ? ["", "one thing", "two things", "three things", "four things"][n] : "nothing"} that would fit.`, atticTitle: "Spell it", atticBack: "Take them out", atticWrong: ["They jump out again, one after the other. That isn't what she was called.", "No. Somebody laughs, quite kindly, behind the crib."], atticRight: "The lid lets go. It has been waiting for somebody to get it right.",
  sampler: "The sampler", samplerText: "Her first sampler. The moths have had the middle of the name. It begins with an A, and it ends with an S.", herChair: "A small chair", herChairText: "It has been pulled out for somebody. There are three more, along the wall. They haven't been.",
  climb: "Climb", tiny: "A very small room. Somebody very small has bent down to look into a house.", diver: "It has let go of your hand.", below: "They have all come to look.",
};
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
/** The board turned over: its squares, in a line, one at a time. Whatever can be given up can be given up here: one of them on the altar or to the coat, a part of yourself on the tray. */
export const LAST = { act: 4, squares: ["start", "event", "book", "pedlar", "altar", "event", "camp", "boss"], events: ["friends", "tray"] };
export const EVENT_GAP = 1; // never the same event twice running
/** What a piece that was dead comes back as, once: something it gains, something it has lost, and what its card says from then on. Told before it is chosen. */
export const BACK = {
  hollow: { name: "Hollow", icon: "skull", atk: 4, half: 0.5, good: "Attack +4.", bad: "Heals only half as much.", card: "You can hear the sea in it, if you hold it to your ear. It isn't the sea." },
  cold:   { name: "Cold", icon: "ward", ward: 1, guard: -2, good: "Starts each fight with 1 Ward.", bad: "Guard −2.", card: "It never gets warm in your hand. It has asked whether it is still Friday." },
  earthy: { name: "Full of Earth", icon: "rot", rot: 2, own: 3, good: "Its attacks apply 2 Rot.", bad: "Starts each fight with 3 Rot.", card: "There is earth in the grain. Something in it moves when the lamp is out." },
  stiff:  { name: "Stiff", icon: "nail", max: 18, stuck: true, good: "+18 max HP.", bad: "Can't change row in a fight, and nothing can move it.", card: "It stands exactly as it was laid. It hasn't blinked. It didn't use to blink either." },
  // buried: only what was put in the ground alive comes back like this. More of both, because it might not have come back at all
  rooted:  { buried: true, name: "Rooted", icon: "shield", max: 42, guard: 8, atk: -2, stuck: true, good: "+42 max HP and Guard +8.", bad: "Attack −2. Can't change row in a fight, and nothing can move it.", say: "It comes up with the roots still in it. They don't want to let go.", card: "It has roots now, thin ones, underneath. It leaves a little earth wherever it has stood." },
  starved: { buried: true, name: "Starved", icon: "skull", atk: 11, half: 0.5, good: "Attack +11.", bad: "Heals only half as much.", say: "It comes up thin, and very sharp.", card: "It was down there longer than you were up here. It looks at the others at mealtimes." },
  rotten:  { buried: true, name: "Rotten", icon: "rot", atk: 7, rot: 3, own: 4, good: "Attack +7. Its attacks apply 3 Rot.", bad: "Starts each fight with 4 Rot.", say: "It comes up soft. It is still smiling, further than it used to.", card: "The wood gives a little when you pick it up. You wipe your fingers afterwards." },
  sealed:  { buried: true, name: "Sealed", icon: "ward", ward: 3, atk: 4, guard: 5, max: -12, good: "Starts each fight with 3 Ward. Attack +4 and Guard +5.", bad: "−12 max HP.", say: "It comes up with the earth packed hard round it, like a second skin.", card: "Nothing gets in any more. You aren't sure that all of it got out." },
};
/** What the television does to the one it kept, for good, and the same however long you had watched. share: of its max HP. */
export const TURNED = { name: "Backwards", icon: "eye", half: 0.5, share: 0.35, atk: 5, guard: 5,
  bad: "Significantly weaker." };
/** Sometimes there is no way back: p is how often, text what has become of the way. One thing has to be done, then it lets go. */
export const BOUND = {
  circle: { p: 0.6, text: "The steps you came down aren't there any more. It would like you to choose." },
  tray: { p: 0.4, text: "The cloth has been folded away. Somebody is waiting for you to pick one up." },
  grave: { p: 0.35, text: "The spade won't come out of your hand." },
  dinner: { p: 0.6, text: "Your chair has been pushed in behind you. It would be rude to get up now." },
  tv: { p: 0.45, text: "The knob comes off in your hand. It is still on." },
  witch: { p: 0.35, text: "The corks are out already. It would be rude." },
  camera: { p: 0.35, text: "It has already wound itself on. It is looking at all of you." },
  friends: { p: 1, text: "They would like you to have one of them." },
  chair: { p: 0.4, text: "It has already put something down for you. It is your go." },
  mouth: { p: 0.35, text: "It has your sleeve. It isn't going to wait for next time." },
};
/** Events with a square of their own, and so with their own picture on the board. */
export const OWN_SQUARE = { tree: "tree", altar: "circle" };
export const EVENTS = {
  circle: { name: "The Altar", text: "There was a wall here. Now there are steps, and torches, and a stone with a groove cut round it. They have been waiting in rows.",
    give: { label: "Lay one on the stone", note: "You lose one of your pieces for good. Another piece gains its skill, half of its HP, Attack +{atk} and Guard +{guard}", atk: 6, guard: 6, share: 0.5, say: "It is over before the drum is. The other one has its mouth to the basin." },
    blood: { label: "Open its hand", note: "One of your pieces loses {hurt} HP and {max} max HP, but gains Attack +{atk} and Guard +{guard}", hurt: 16, max: 8, atk: 5, guard: 3, sanity: -4, say: "The groove takes it, all the way round. Something behind the pillars says thank you, in a great many voices." },
    call: { note: "This piece comes back to life with full HP, but changed. {state}. Your other pieces lose {hurt} HP", hurt: 5, sanity: -6, share: 1, count: 2, say: "It comes up out of the basin. It looks at every one of you, and counts." },
    leave: { label: "Go back down", note: "Nothing is given", sanity: 4, say: "Nobody stops you. All the way down the steps, nobody breathes out." } },
  tray: { name: "The Tray", text: "A tray and a white cloth. Instruments, laid out by size.",
    offers: 3, take: { note: "You lose this part of yourself. {effect}. {cost}", say: "It hurts for a moment. Then it only feels as if somebody else were hurting.", still: "It doesn't hurt. You keep waiting for it to hurt.", body: ["tooth", "eye", "finger"] },
    cut: { label: "Cut one", note: "One of your pieces loses {max} max HP. Then sharpen {skills} skills", max: 13, skills: 2, sanity: -5, say: "It holds very still for you." },
    open: { label: "Open one up", note: "One of your pieces loses a skill you choose. Choose 1 of {options} sharpened skills with an extra effect to replace it", options: 3, sanity: -3, say: "There is a place for it already. It fits as if it had been measured." },
    leave: { label: "Cover it", note: "Nothing is taken", sanity: 4, say: "You put the cloth back. Something under it moves to its place." } },
  grave: { name: "The Small Grave", text: "A mound of earth on the table, and a spade that fits your hand.",
    dig: { label: "Dig", notes: ["Gain {buttons} Buttons", "Gain a loose head", "Choose 1 of {options} relics"], risk: [0, 0.3, 0.5], hard: 1.2, sharper: 1.1, riskNote: ". {p}% chance: a hard fight instead", buttons: 25, options: 3,
      say: ["The earth is warm.", "Deeper. Something round.", "Somebody's things."], grab: "Something takes hold of the spade from below." },
    bury: { label: "Bury one", note: "Bury one of your pieces. {back}% chance: it comes back much stronger in one way, and worse in another. {bad}% chance: it doesn't come back, and is gone for good", bad: 0.3, sanity: -6,
      gone: "You dig until the spade meets wood. It is the table. There is nobody in between." },
    raise: { note: "This piece comes back to life with half of its HP, but changed. {state}", sanity: -5, share: 0.5, count: 3, say: "It is lying the way you left it. Then it isn't." },
    leave: { label: "Leave it", note: "Put the spade down", sanity: 3, say: "You pat the earth flat. You don't know why." } },
  tree: { name: "The Dead Tree", text: "Three of them hang in the dead tree. It will let you have one.",
    count: 3, buttons: 45, carved: 2, hurt: 4, toll: 8,
    cut: { label: "Cut it down", note: "Gain this piece, already improved twice. Its skill: {skill}. Best in {row}. Your other pieces lose {hurt} HP", rows: { front: "the front row", back: "the back row", any: "any row" }, empty: "Gain {buttons} Buttons. All your pieces lose {toll} HP", say: "It is one of them. It has been out here for some time.", none: "Nobody is left to hang here. Only buttons." },
    leave: { label: "Leave them", note: "The tree keeps all three", say: "They go on turning." } },
  dinner: { name: "The Laid Table", text: "Dolls at a laid table. One place is empty. There is a dish with a lid.",
    sit: { label: "Seat one", note: "One of your pieces heals to full and gains {max} max HP. Your other pieces lose {hurt} HP", max: 22, hurt: 14, say: "They move up to make room. They only feed the one." },
    all: { label: "Everyone eats", note: "All your pieces heal {heal} HP and gain {max} max HP. Next fight: all enemies start with {sharp} Sharp", heal: 28, max: 5, sharp: 3, say: "It is all very polite. Something is taking notes." },
    lid: { label: "Lift the lid", note: "{p}% chance: all your pieces gain {max} max HP. Otherwise: all your pieces lose {hurt} HP", chance: 0.5, max: 14, hurt: 13, good: "Under the lid there is enough for everyone. It is still warm.", bad: "Under the lid, something that was not done." },
    pocket: { label: "Pocket something", note: "Gain {n} random consumable{s}", n: 2, sanity: -3, say: "Nobody at the table says anything. One of them has stopped chewing." },
    swap: { label: "Change seats", note: "Choose which pieces play, which wait on the shelf, and who stands where", say: "Everybody gets up. Nobody looks at the empty chair." },
    leave: { label: "Excuse yourself", note: "Nobody eats", sanity: 4, say: "The dolls watch you all the way." } },
  tv: { name: "The Television", text: "The television switches itself on. It is showing this room, from behind you.",
    watch: { label: "Keep watching", notes: ["Choose 1 of {options} cards: sharpened skills and passives", "All your pieces: +{max} max HP", "All your pieces: Attack +{atk}. Choose 1 of {options} cards: rare, sharpened skills and passives", "All your pieces: Attack +{atk} and +{max} max HP"],
      gives: [{ skill: true }, { max: 6 }, { atk: 3, skill: "all" }, { atk: 4, max: 20 }], passives: 1, risk: [0.25, 0.4, 0.6, 0.8],
      // no word of what it costs: that is said when it has happened
      riskNotes: [". Somebody else is watching this", ". It is nearer than it looks on the screen", ". Count your pieces while you still can", ". It has already chosen one"], options: 3, sanity: -4,
      say: ["Somebody on the screen shows you how. Behind you, on the screen, the hall door has come open.", "You lean closer. There is somebody in the doorway, on the screen. You don't hear anything.", "It is on this side of the table now, on the screen. The picture is very clear.", "On the screen it is bending down to look over your shoulder. Your hair moves."],
      near: ["", "The hall door was shut when you sat down.", "It hasn't got any shoes on. That is why.", "It has put a hand on the back of your chair. You feel the chair give."],
      arrive: ["The screen shows your chair, from behind. There is nobody standing there now.", "Something has breathed out, very carefully, next to your ear.", "Don't look round.", "It has only taken {name}."],
      grip: ["The screen shows your chair, from behind. There is nobody standing there now.", "There is a hand on yours. It is warm, and a good deal too long.", "It isn't going to let you knock."] },
    leave: { label: "Turn it off", note: "Nobody is watching", sanity: 2, say: "In the dark glass, somebody is a moment late to move." } },
  boxes: { name: "Three Boxes", text: "Three boxes, nailed shut. Something turns over in one of them, and the other two go quiet.",
    small: { label: "The small one", note: "An easy fight. Reward: a random consumable, and choose 1 of 3 cards" },
    middle: { label: "The middle one", note: "A normal fight. Reward: choose 1 of 2 relics and 1 of 3 cards" },
    large: { label: "The large one", note: "A hard fight. Reward: choose 1 of 3 relics and 1 of 4 cards with sharpened skills. Gain 35 Buttons" },
    say: ["It was only waiting to be asked.", "The nails come out as if they had been pushed.", "It was not the box that was large."],
    leave: { label: "Leave them shut", note: "Nobody has to know", sanity: 2, say: "You take your hand away. All three of them breathe out." } },
  camera: { name: "The Camera", text: "A camera on the table, pointing at them. The little window at the back is warm.",
    all: { label: "All together", note: "Next fight: all enemies skip their first turn and start with {cracked} Cracked. One of your pieces, at random, loses {fade} max HP", held: 1, cracked: 2, fade: 8, say: "There is one more in the picture than there is on the table. Everybody is smiling at it." },
    develop: { label: "See what is on the film", note: "Gain {knocks} free knocks on this board. Next fight: all enemies start with {sharp} Sharp", knocks: 3, sharp: 2, sanity: -4, say: "It is all of this table, and it is all a little later than now. In every one of them the chair opposite is a little less empty." },
    both: { label: "Two on one plate", note: "Two of your pieces swap their own skills. Both skills are sharpened. Each piece loses {max} max HP", max: 5, sanity: -3, first: "Who stands in front of the lens?", second: "And who else, on the same plate?", say: "They have each kept a little of the other." },
    double: { label: "One of them, twice", note: "One of your pieces gets Guard −{guard}, but can hold 4 skills from now on. Then choose 1 of {options} skills", guard: 2, options: 3, sanity: -3, say: "There are two of it in the picture. Only one of them is looking at you." },
    leave: { label: "Cover the lens", note: "Nobody is taken", sanity: 2, say: "It clicks once, under the cloth." } },
  witch: { name: "The Witch", text: "Somebody has carved an old woman and set her down with four bottles. She isn't facing you yet.",
    tongue: { sanity: -2, say: "It drinks. It opens its mouth to say what it tastes of, and there is nothing in there to say it with." },
    skin: { sanity: -2, say: "It drinks. Where the light falls on it the wood goes soft, like something that was never wood." },
    hands: { sanity: -2, say: "It drinks. Its hands come open, one finger after another, and stay like that." },
    blood: { sanity: -2, say: "It drinks. You wait for it to be full." },
    note: "The piece that drinks this {cant} for {n} fights. After that: {then}. Each piece can only drink once",
    leave: { label: "Nobody is thirsty", note: "Nothing is drunk", sanity: 3, say: "She is facing you now. You didn't see her turn." } },
  friends: { last: true, name: "What They Left", text: "A jacket, an umbrella and a telephone, laid out on the back of the board. Somebody has kept them dry.",
    tobias: { label: "Tobias's jacket", note: "All your pieces: +{max} max HP", max: 20, say: "You put it round them. The sleeves come undone by themselves." },
    ines: { label: "Ines's umbrella", note: "All your pieces: Guard +{guard}", guard: 3, say: "It opens over the table with a sound like a breath. Indoors, she'd have said." },
    wren: { label: "Wren's phone", note: "All your pieces: Attack +{atk}", atk: 3, say: "It rings. You answer. “Kick it over,” says Wren. “Please.”" },
    leave: { label: "", note: "", say: "" } },
};

/** When a piece the television took is back: what is said, and what is on its card from then on. */
export const TAKEN = { gone: "{name} is gone until you win a fight. It will come back significantly weaker.", back: "{name} is standing where it always stood. Its head is on backwards. It is significantly weaker.", card: "It was in the television for a while. It looks behind you when you talk to it." };
/** What a boss can take from your pieces: whatever makes them stronger. (Guard only where it says so.) */
export const STRIPS = ["sharp", "ward", "thorns", "steady", "focus"];
export const EVENT_WHY = { again: "It has been down there once already.", items: "You can't carry any more.", two: "You need two.", done: "Done already.", sharpen: "Nothing to sharpen.", skills: "There is nothing left to learn.", room: "They have all the room there is.", brew: "None of your pieces can drink this.", cross: "They have nothing to give each other.", full: "There is no room for another." };
export const CHAIR = {
  name: "Dice", text: "A shadow would like a game. Highest wins. She lets you go second.",
  stakes: [
    { label: "For Buttons", note: "Win: gain 32 Buttons. Lose: you lose 18 Buttons", needs: 18, win: [{ buttons: 32 }], lose: [{ buttons: -18 }] },
    { label: "For blood", note: "Win: choose 1 of 3 relics. Lose: all your pieces lose 13 HP", win: [{ keepsake: 3 }], lose: [{ hurtAll: 13 }] },
    { label: "For one of them", note: "Win: gain a piece, already improved twice. Lose: you lose one of your pieces for good", win: [{ piece: 2 }], lose: [{ lose: "sold", who: "random" }] },
    { label: "Not now", note: "", none: true }],
  win: "It pushes them across to you with one finger.", lose: "It gathers them in. It is very gentle with them.",
};
export const MOUTH = {
  intro: "A slot in the board, the width of a piece. It breathes out when you lean over it.", choose: "Which one?",
  offers: { piece: { name: "A piece", note: "You lose one of your pieces for good. Gain the relic it was carrying, and your other pieces heal" }, head: { name: "A head", note: "You lose the head of one of your pieces. Your other pieces: +2 to attacks, Guard and skills" }, nothing: { name: "Nothing", note: "It will still be hungry" } },
  rude: "It closes. You hear it swallow, out of habit.",
  fed: ["It goes in feet first.", "There is a pause. Something under the table swallows.", "The board is warm there for a while."],
};
export const PEDLAR_TEXT = { intro: "A coat and a tall hat, with a great many buttons missing.", greet: "“They come off so easily,” says the coat. “You've noticed that.”", sell: "It holds the piece up to the light. “This one still has some in it.”", bye: "“Mind the step.”" };
export const PIECE_TEXT = { intro: "Turn one over and look at it.", take: "Pick it up", leave: "Leave it lying", go: "Leave", left: "It doesn't make a sound. You'd almost rather it did.", full: "There is no room on the shelf. One would have to stay here.", shelf: "It watches from beside the board. It can step in when somebody joins you, at a fire, or at a laid table.", arrange: "Who stands where?", arrangeNote: "This is how it stays until somebody joins you, or you come to a fire or a laid table.", front: "Front row", back: "Back row", shelfRow: "On the shelf", ready: "Like this", great: "There is only ever one like it on the board." };
export const CAMP_TEXT = { swap: "Change places", swapNote: "Choose which pieces play, which wait on the shelf, and who stands where", swapped: "They get up, and sit down again somewhere else.", warm: "Sit closer", warmNote: "One of your pieces gains Attack +2 and +5 max HP", closer: ["It sits closer. Somebody shifts to make room.", "Its face is warm. They are talking to it, very low.", "It has stopped looking at you."], taken: "They have kept it. The fire is exactly as big as before.", intro: ["A small fire, straight on the table.", "Someone has left the fire in.", "There is a fire. There are four places round it."], rest: "Let them rest", restNote: "All your pieces heal", sharpen: "Sharpen", sharpenNote: "Improve one skill of one of your pieces", rested: ["Nobody sleeps. They are all very good at pretending.", "One of them has moved closer to the fire. You didn't move it.", "It is quiet. You can hear all of you breathing."], sharpened: "It holds still. It watches the knife." };
export const SAW_TEXT = { intro: "A frame, a blade, and a clean cloth.", which: "Who lies down?", loses: "It loses", one: "one learnt skill at random", attack: "Its new Attack", guard: "Its new Guard", keeps: "It has nothing left to lose.", rope: "Haul the blade up", gone: "Something it knew was in there.", onto: "It can't be left like that. Which one?", own: "Its own head", knows: "It still knows", wait: "The blade can wait.",
  done: ["It bleeds a little. Wood does that.", "It didn't make a sound. It looked at you.", "You are getting quicker at this."], back: "It goes back on almost straight." };
export const BOOK_TEXT = { intro: "A book on a small stand, open. The candle beside it has only just been lit.", tear: "Tear the page out", tearNote: "For Buttons. The book doesn't mind, or says so." };
// What is behind a door, each its own: read the first time it comes in a game. It says what can be done there.
export const DOORS = {
  tray: "Behind the door, a surgeon's tray. It wants a part of you, and it pays for it.",
  grave: "Behind the door, a small grave. You can dig, or bury one of yours. Not everybody stays down.",
  dinner: "Behind the door, a laid table. Who eats here gets stronger. Somebody goes hungry for it.",
  tv: "Behind the door, a television. The longer you watch, the more it teaches, and the nearer something comes.",
  boxes: "Behind the door, three boxes with something alive in them. The larger the box, the harder the fight, and the better what is under it.",
  witch: "Behind the door, an old woman with four bottles. Each takes something from a piece for a while, and then gives it back better.",
  camera: "Behind the door, a camera. A picture helps you in the next fight. It keeps a little of whoever is in it.",
  friends: "Behind the door, three things that your friends left here. You can only carry one.",
};
// Read once on landing, the first time only. A riddle, not a rule.
export const VERSES = {
  fight: "Something here has teeth, and sits quite still.", elite: "It was here before the board. The board was built round it.",
  tree: "Someone was hung up here to keep. Take one down; the tree won't weep.", altar: "What you give here is gone. What you get here is owed.",
  camp: "Here you may stop. Here somebody has stopped.", book: "It has been left open for you. Somebody was reading ahead.", saw: "A head is only somewhere things are kept.", mouth: "It never asks for more than it can swallow.",
  pedlar: "He'll sell you anything you haven't missed.", chair: "One more would make it even. Sit with them.", boss: "Whichever way you came, it was to here.",
};

// ---------------------------------------------------------------- the house between boards
export const PAGES = [ // the puzzles' pages. Clock, telephone, mirror
  "The pieces are supplied. You are not the first to supply them.", "Everybody leaves together. Or one leaves.", "If a player forgets who he is, the game will remember him."];
export const PUZZLES = { clock: { answer: [4, 10], reward: { knocks: 1 }, got: "One more free knock on every board, for good." }, phone: { answer: "241", reward: { hp: 2 }, got: "All your pieces: +2 max HP, for good." }, mirror: { reward: { roll: 1 }, got: "All rolls +1 against whoever waits at the end of a board, for good." } };

// ---------------------------------------------------------------- story
export const SLIDES = {
  A: ["The front door was open. It was just a door.", "Nobody talked about it. One of them held on to my sleeve the whole way.", "We buried it in the wood behind Alder Lane, as deep as we could dig.",
    "There were still pieces in it. We'd put them all in the bottom, side by side. None of us wanted to be the one to say it.", "Wren said, “They'll be cold.” It was the first thing Wren had said all night."],
  // some of them you gave away yourself, and the others know. a, b: who is left to speak; g: who isn't there
  cold: (a, b, g) => ["The front door was open. Nobody ran. They were looking at me.", a === b ? `${a} walked behind me, the whole way. I could hear that it wasn't close.` : "They walked behind me, the whole way. I could hear that they weren't close.",
    `I dug. Nobody helped. ${a} said that I seemed to know how.`, g.length > 1 ? `${a} looked into the box and found them. “That's ${g[0]},” said ${a}. “That's ${g[1]}. They're still in there.”` : `${a} looked into the box for a long time. “${g[0]} is in there,” said ${a}. “${g[0]} is still in there.”`,
    `“It wasn't the house,” said ${b}. “We could see. We could see your hand.”`, "I said that it was only a game. I said it twice.", `“You killed ${g.length > 1 ? "them" : g[0]},” said ${a}.`, "They went home by the road. I wasn't asked."],
  B: ["The front door was open. You didn't look at the table.", "They asked you where the others were. You told them the truth. They asked you again.", "There were three empty desks until the summer. Then they moved the desks.", "You're doing well. Everybody says so. You keep something in your coat pocket and you don't take it out."],
  // she took them off your mind
  C: ["You got up from the table. There were some pieces on it. You didn't know whose they were.", "You slept very well. You have slept very well ever since.", "There's a photograph at the back of a drawer. You can't think why you've kept it. You don't know any of them.",
    "You have a house of your own now, and a boy who's nearly sixteen.", "He found a game in the attic. He says it's got your name in it."],
  D: ["It's quiet. You're standing on something smooth. You can't quite turn your head.", "There is a light, a long way up. There is a hand."],
  E: ["You ran. You didn't shout for them. You've told yourself since that you did.", "They were on every fence by Monday.", "You put some of them up yourself. You were the only one who knew it was no use.",
    "The first night, you dreamt that somebody had pulled a chair out for you.", "The second night, it was at the end of your bed.", "That was a long time ago. It has been every night.", "They aren't angry. They only want to know whose turn it is.", "You've tried to forget it. It is very patient about that."],
  // you left them standing on the last square
  left: ["You left them standing on the last square, facing the door. You said that you'd be right back."],
  // the day you met is gone: you never knew that there was anybody to leave
  strange: ["You ran. You had the feeling that you'd left something on the table.", "There were posters on every fence by Monday. You stopped and read all three.", "You didn't know any of them. You hoped that somebody was looking.",
    "The first night, you dreamt that somebody had pulled a chair out for you.", "The second night, there were people in the room.", "That was a long time ago. It has been every night.", "There are always three of them. You don't know who they are. Just people.", "They know you. They ask whose turn it is, and you wake up with half a name in your mouth."],
};
/** Somebody who fell in a fight is with you all the same. */
export const FELL = (names) => (names.length > 1 ? "They were limping, a little. They must have fallen, they said. Nobody could say when." : `${names[0]} was limping. “I must have fallen,” said ${names[0]}.`);
/** Said after every ending, if you gave your name away. */
export const NAMELESS = {
  A: "On the way home they called you something. You looked round, to see who was meant.", cold: "They'll tell everybody what you are. You'd like to tell them who. You've no idea.",
  B: "They needed a name, for the form. You looked for one on the inside of your collar.", C: "You read the names in the lid with him. You couldn't tell him which was yours.",
  D: "There is a name cut into the bottom of you. You can feel the letters. You'll never be able to read it.", E: "They call you something, in the dream. You still don't know if it's you.",
};
/** The one that runs: what it sees when it looks back, and what was nailed to the fence. */
export const RUN = {
  back: { text: "When you looked back there was a light on. Then there wasn't." },
  posters: {
    ines: { names: ["INES, 16"], since: "Last seen Friday, during the storm.", body: "Yellow umbrella. She had said she was going home." },
    tobias: { names: ["TOBIAS, 16"], since: "Last seen Friday, during the storm.", body: "Green jacket, sleeves too long. He would have told somebody." },
    wren: { names: ["WREN, 16"], since: "Last seen Friday, during the storm.", body: "Doesn't talk much. Please listen anyway." },
  },
};
export const PHOTO_BACK = "The four of us, last summer", PHOTO_ALT = "An old photograph of three friends by a wall, with a gap where a fourth one stood. Their faces have been scratched out.";
export const POSTER = { head: "MISSING", since: "Last seen Friday, during the storm.", names: ["TOBIAS, 16", "INES, 16", "WREN, 16", "YOU, 16"],
  body: "The house was locked from the inside. The lamp was still warm. Four chairs had been pulled out from the table.", foot: "Anyone with information is asked to knock." };
export const ENDINGS = { A: "Buried", cold: "Buried, and Counted", B: "Only You", C: "Nothing Happened", D: "Missing", E: "Run Away", left: "Right Back", strange: "Three Strangers" };
export const FINAL = {
  text: "That was the last square. The lamp is steady. Down the hall, very quietly, the front door has come open.",
  all: { label: "Take them with you", note: "All of them" }, some: "The ones who are left", leave: { label: "Leave them", note: "You'd be quicker by yourself" }, go: { label: "Go", note: "There is nobody left to take" },
  forget: { label: "Go home", note: "It's a lovely evening", text: "That was the last square. The front door is open. You feel much better. You can't think what you were so worried about." },
  strange: { label: "Go home", note: "You came here alone. Didn't you?", text: "That was the last square. The front door has come open. You go through your pockets, twice. You are sure that you've forgotten something. There are some pieces on the board. They seem to be looking at you." },
  unnamed: "The cracks close over her again. “Sit down,” says the wood, in three voices that you know. “It's still your turn.”",
  turn: "The board isn't finished. The last square fits into the back of it, and it turns over by itself.", turned: "There are names on the other side. Yours has been started.", one: "It comes up one. On this side it always comes up one.",
};
/** What she offers to somebody who knows her name, before she gets up for the last time. heal, sharp: what Peace does for your pieces. */
export const OFFER = {
  heal: 0.5, sharp: 4,
  say: ["“Agnes,” you say. She stops.", "“Nobody has said that since I sat down,” she says. “You must be so tired. What would you like?”"],
  peace: { label: "Peace", icon: "heal", value: "All your pieces heal half of their HP and gain 4 Sharp", note: "“I'll take whatever it is that hurts.”", say: "“There,” she says. “Isn't that better?” It is. You can't think what it was." },
  salvation: { label: "Salvation", icon: "piece", value: "The game is over", note: "“You won't ever have to leave anybody again.”", say: "“There,” she says. She holds out her hand, flat, and you find that there is room on it." },
  refuse: { label: "Refuse", icon: "knock", value: "She gets up", note: "You came here with three people.", say: "“They always say that,” she says. “And then they stay.”" },
  lost: "You look for the word no. It isn't where you left it. It must have gone with the rest of you.",
};
/** The captions of the opening, in the order of its shots. far: heard from another room. */
export const OPENING = [
  { text: "The storm caught the four of us halfway home." }, { text: "The house at the end of Alder Lane has been empty since its owner went missing. It was only until the rain stopped." },
  { text: "They'd only left one thing. Somebody had nailed it shut. Somebody had taken the nails out again." }, { who: "Ines", text: "There are names inside the lid." }, { who: "Tobias", text: "So we add ours." },
  { who: "Ines", text: "People don't nail a thing shut for nothing." }, { who: "Tobias", text: "It's a board game." }, { who: "Ines", text: "I'd rather get wet. I'm going home." },
  { who: "Ines", text: "Who locked the door?", far: true }, { who: "Tobias", text: "One go. Then we'll see her home." }, { who: "Ines", text: "Don't. Tobias, don't—", far: true },
];
export const AFTER = ["Tobias?", "Ines?", "The rain has stopped. So has everything else.", "There are three pieces on the board. There weren't any in the box."];
export const BELONGINGS = { tobias: "Tobias's jacket. The sleeves have been tied in a knot.", ines: "Her chair is still pulled out, the way she left it.", wren: "Wren's phone. It is ringing. It says it's you." };
export const DOOR_LINES = ["Locked. There isn't a keyhole on this side.", "It's warm. Something is leaning on it.", "You knock. Something knocks back, politely."];
export const DOOR_FLOOR = "Four lines in the floorboards, from the front door back to the parlour. There is a shoe.";

// The only hints there are. Each is shown once, ever, for a few seconds.
export const HINTS = { item: "Use what lies in the tray before you ring the bell.", knock: ["Don’t like the number?", "Knock on wood to throw the die again."], knocks: "{n} knocks on every board. If you like the number, do nothing.", lantern: "Find the lantern.", sit: "Sit down.", roll: "Throw the die.", fight: "Drag them where you want them. Click one and tell it what to do.", bell: "Ring the bell.", house: "The lamp won't last long.", rows: "Swords can't get past a front row. Bows and magic can.", run: "Hold Shift to run.", night: "The house has changed. Whatever you find is yours to keep.", many: "The table only holds so much.", bring: "In the cabinet by the front door, you can choose which three come with you." };
export const RULES = ["1. Everybody plays.", "2. What it lands on, happens.", "3. If you don't like it, knock.", "4. The game is over when somebody goes home."];

export const FULL = { title: "The table is full", note: "One of them stays here.", leave: "Leave it here" };
export const TEXT = {
  watched: "One seems to take interest in your game.",
  title: "KNOCK ON WOOD", note: "Horror. Teenagers in danger. Blood and death, nothing graphic. No jumpscares.", headphones: "Wear headphones.", desktop: "This one needs a mouse and a keyboard.",
  gap: "Nobody moves up. Its place on the board stays empty, for now.", dug: "What is dead can be dug up. It won't be quite the same.", rung: "The bell has rung.", kept: "Vow kept", broken: "Vow broken", echo: "Sings it back", snared: "In his own snare", sulks: "Nobody plays with her", slack: "Reaches nobody", copy: "It hasn't dried yet.", copied: "A Copy: {name}",
  turn: { backwards: "Everything is the wrong way round. Every hit heals her.", skill: "Silence. No skills this turn.", attack: "Peace. No plain Attacks this turn.", everybody: "“Everybody plays.”" },
  strings: "It is on her strings.", hers: "It is hers, for now.", captive: "It is held over there.", lost: ["It splits down the middle. It is dark red inside.", "It falls over. It doesn't get up.", "Two halves. They don't quite match."], allGone: "There is nobody left on the board.",
  act: ["Something over there takes the board away. It has brought another.", "That one goes back into the dark, too. The next one is heavier.", "This is the last of them. You know this room."], sitDown: "The lamp has gone out. You feel your way back to the table.", swallowed: "It can still hear you.",
};
export const UI = { order: "Order", takeBack: "Take it back", twice: "Again", heirlooms: "Yours",
  roll: "Roll", lost: "Target gone", rowFront: "Front row", rowBack: "Back row", knock: "Knock", bell: "Ring the bell", attack: "Attack", basic: "Its Attack", basicGuard: "Its Guard", looseHead: "One more to choose from at the blade", guard: "Guard", back: "Back", leave: "Leave it", skip: "Walk on", done: "Close", takeOne: "Take one", pieces: "Pieces", onBoard: "On the board", onShelf: "On the shelf", carried: "Carried",
  goOn: "Go on", pay: (n) => `${n}`, sold: "Gone", ready: "ready", inTurns: (n) => `${n}`, whichPiece: "Which one?", nobody: "None of your pieces can learn this.", whichSkill: "Which skill?", swapOut: "Which skill does it replace?", swapFor: (name) => `What replaces ${name}?`, swapAny: "Replaces a skill of the piece you choose.", swapOne: (name) => `Replaces ${name}.`, replace: (n) => `It can only hold ${n > 3 ? "four" : "three"}. What does it forget?`, room: "Holds 4 skills", passive: "Passive", brew: "The witch's bottle", brewLeft: (n) => (n === 1 ? "1 more fight" : `${n} more fights`), replaces: (name) => `Replaces ${name}`, again: "Again", cont: "Continue", begin: "Open the box", settings: "Settings",
  marks: (n) => `${n}`, unknown: "?", look: "Look", use: "Use", take: "Take", newGame: "Start over", eraseAsk: "Start over? Everything that was kept will be erased.", yes: "Erase it", no: "Keep it", earned: (n) => `Marks: ${n}`, loading: "Loading", noLoad: "It could not be loaded. It needs WebGL and a web server.", look2: "Look again",
};
export const HOUSE = {
  takeLantern: "Take the lantern", sit: "Sit down", door: "Try the front door", frame: "Look at the marks", leaveFrame: "Step back", chair: "Look at the chair", dig: "Dig", cover: "Cover it", setDown: "Set the box down",
  photo: "Look at the photograph", photoText: "This house. The hall clock in it says ten past four.", setClock: "Set the clock", hour: "Hour", minute: "Minute", caseOpens: "The case opens.",
  phone: "Use the telephone", tally: "Look at the scratches", tallyText: "Cut into the plaster: two strokes. A gap. Four. A gap. One.", coin: "Something drops into the coin tray.",
  mirror: "Look in the mirror", mirrorText: "In the glass, a rocking chair stands between the two beds. There isn't one.", stand: "Stand here", stood: "For a moment somebody rocks you.",
};
