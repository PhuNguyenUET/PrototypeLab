// What a skill does, written out: one line for each thing it does, taken from its ops, so that the words can't say anything the rules don't.
// Pure: no page, no scene. cards.js puts the lines on paper and explains the words in WORDS when they are pointed at.
import * as D from "./data.js";

const NO_NUMBER = ["held", "hidden", "focus", "wall"];
const num = (n) => (n === "roll" ? "{v}" : n);
const st = (k, n) => (NO_NUMBER.includes(k) ? "" : num(n) + " ") + D.STATUS[k].name;
const MINE = { self: "This piece", target: "A piece you choose", all: "All your pieces", front: "All pieces in your front row", back: "All pieces in your back row", others: "Your other pieces" };
const does = (to, verb) => `${MINE[to]} ${verb}${["self", "target"].includes(to) ? "s" : ""}`;
/** The lines of a skill: [{icon, text}]. {v} stands for its number: the die and what is added to it. */
export function skillLines({ ops, close, far }) {
  const out = [], put = (icon, text) => out.push({ icon, text });
  let named = false;
  const it = () => (named ? "it" : ((named = true), "one enemy")); // the first line says whom, the others go on about it
  for (const op of ops) {
    if (op.dmg) {
      const whom = op.to === "row" ? "all enemies in one row" : op.to === "back" ? "all enemies in their back row" : op.to === "all" ? "all enemies" : it();
      put("sword", `Deal {v} damage to ${whom}${close ? ", up close" : far ? ", in either row" : ""}${op.hits === 2 ? ", twice" : ""}.`);
      if (op.times === 2) put("sword", "The damage is doubled.");
      if (op.rotted) put("rot", `Deal ${op.rotted} more damage for each ${D.STATUS.rot.name} on it.`);
      if (op.carry) put("axe", "If this kills it, the damage left over hits the enemy with the least HP.");
      if (op.missing) put("heart", `Deal more damage: a quarter of the HP it has lost, up to ${op.most}.`);
      if (op.ownGuard) put("shield", "Deal more damage: as much as this piece has Guard.");
      if (op.reap) put("skull", "Deal double damage to enemies under half HP.");
      if (op.drain) put("heal", "This piece heals half of the damage it deals.");
      if (op.killSharp) put("skull", `If this kills the enemy, this piece gains ${st("sharp", op.killSharp)}.`);
    } else if (op.strip) {
      const gone = [op.bare && "Guard", ...op.strip.map((k) => D.STATUS[k].name)].filter(Boolean);
      put(["sharp", "rot"].includes(op.strip[0]) ? op.strip[0] : "cracked", `Remove all ${gone.length > 1 ? gone.slice(0, -1).join(", ") + " and " + gone.at(-1) : gone[0]} from ${it()}.`);
    } else if (op.spread) put("rot", `All other enemies get half as much ${D.STATUS.rot.name} as it has.`);
    else if (op.share) put("shields", "Then your other pieces gain half as much Guard as it has.");
    else if (op.topple) put("swap", `Then all other enemies in its row take ${op.topple} damage.`);
    else if (op.give) put("drop", `This piece loses ${op.give} HP.`);
    else if (op.guard) put("shield", `${does(op.to, "gain")} ${num(op.guard)} Guard.`);
    else if (op.heal) put("heal", `${does(op.to, "heal")} ${num(op.heal)} HP.`);
    else if (op.st === "held") { const e = it(); put("held", `${e === "it" ? "It" : "One enemy"} is Held this turn.`); }
    else if (op.st) put(D.STATUS[op.st].icon, MINE[op.to] ? `${does(op.to, "gain")} ${st(op.st, op.n)}.` : `Apply ${st(op.st, op.n)} to ${op.to === "enemies" ? "all enemies" : it()}.`);
    else if (op.taunt) put("shield-wall", "This turn, this piece takes the hits meant for your back row.");
    else if (op.hide) put("hide", `${MINE[op.to]} is Hidden this turn.`);
    else if (op.shift) put("shift", "Move it to the other row, if there is room.");
    else if (op.step) put("shift", "Then this piece changes row.");
    else if (op.trade) put("swap", "The two pieces swap rows.");
    else if (op.again) put("again", "Another piece of yours does its order twice this turn.");
    else if (op.focus) put("focus", "The next order of this piece counts double.");
  }
  return out;
}
/** The lines of a plain Attack, with what its head and its edge add; and of Guard. */
export const attackLines = (basic, edge, far) => [{ icon: "sword", text: `Deal {v} damage to one enemy, ${far ? "in either row" : "up close"}.` }, ...[basic, edge && !edge.atk ? edge : null].filter((x) => x?.text).map((x) => ({ icon: x.icon, text: x.text }))];
export const guardLines = (way) => [{ icon: "shield", text: "This piece gains {v} Guard." }, ...(way ? [{ icon: way.icon, text: way.text }] : [])];
/** Lines as one text, for a label that is read out. */
export const said = (lines) => lines.map((x) => x.text).join(" ");
export const restLine = (cd, slow) => (slow ? { icon: "slow", text: `Long rest: ${cd - 1} turns.`, rest: true } : { icon: "clock", text: `Rests ${cd - 1} ${cd === 2 ? "turn" : "turns"} after use.`, rest: true });

/** Every word that is explained when it is pointed at: {word: [icon, name, text]} */
export const WORDS = {
  ...Object.fromEntries(Object.values(D.STATUS).filter((s) => s !== D.STATUS.marked).map((s) => [s.name, [s.icon, s.name, s.text]])),
  Guard: D.GUARD, "up close": D.REACH.near, "in either row": D.REACH.far, "Long rest": D.SLOW,
};
const FIND = new RegExp(`(?:(?:\\{v\\}|\\d+(?:–\\d+)?|(?:the )?die(?: \\+ \\d+)?) )?\\b(${Object.keys(WORDS).join("|")})\\b`, "g");
/** A line in parts: strings, and {word, text} for what can be pointed at. */
export function partsOf(text) {
  const out = [];
  let from = 0;
  for (const m of text.matchAll(FIND)) { if (m.index > from) out.push(text.slice(from, m.index)); out.push({ word: m[1], text: m[0] }); from = m.index + m[0].length; }
  if (from < text.length) out.push(text.slice(from));
  return out;
}
