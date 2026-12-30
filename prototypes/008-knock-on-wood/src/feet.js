// The keys you walk with. They go by where a key is, not by the letter it types: a program that types Vietnamese (UniKey and
// the like, in Telex) takes W, A, S, D and E away and sends other letters instead (ư, ă, á, đ, ê), or lets go of a letter that was never pressed.
const AT = { KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d", KeyE: "e", ArrowUp: "arrowup", ArrowDown: "arrowdown", ArrowLeft: "arrowleft", ArrowRight: "arrowright", ShiftLeft: "shift", ShiftRight: "shift" };
const MARK = { "\u0301": "s", "\u031b": "w", "\u0306": "w" }; // what a mark on a letter was typed with
const LONGEST = 1100; // ms a key is believed that was only guessed: longer than it takes to repeat
const BURST = 25; // ms: letters sent together, for one key

export const down = new Set();
const guess = new Map(); // key -> when it ends
let marks = "", last = { t: -1e9 };

/** Sent by a program in place of a key. */
const typed = (e) => !e.code || e.keyCode === 231;
/** The key behind a letter that a program sent: by the mark that is new on it, else the letter. */
function behind(letter) {
  if (letter.length !== 1) return null;
  if (letter === "đ") return { k: "d", sure: true };
  const [base, ...on] = letter.normalize("NFD"), now = on.map((m) => MARK[m] || (m === "\u0302" ? base : "")).join("");
  const k = [...now].find((m) => !marks.includes(m)) || now[0];
  marks = now;
  return k ? { k, sure: true } : { k: base, sure: false };
}
/** A key goes down. Gives its name the moment it is pressed, and null while it is held or when it is none of these. */
export function press(e) {
  if (!typed(e)) {
    const k = AT[e.code];
    if (!k) return null;
    const held = e.repeat || (down.has(k) && !guess.has(k));
    down.add(k); guess.delete(k);
    return held ? null : k;
  }
  const b = behind(e.key.toLowerCase()), t = performance.now();
  if (!b || !"wasde".includes(b.k)) return null;
  if (t - last.t < BURST) { // one key can send several letters: the marked one counts, else the last
    if (last.sure && !b.sure) return null;
    if (guess.has(last.k)) letGo(last.k);
  }
  last = { t, ...b };
  const held = down.has(b.k);
  if (!held || guess.has(b.k)) { down.add(b.k); guess.set(b.k, t + LONGEST); }
  return held ? null : b.k;
}
const letGo = (k) => { down.delete(k); guess.delete(k); };
export function release(e) { if (!typed(e) && AT[e.code]) letGo(AT[e.code]); }
/** Every frame: a guess doesn't last. */
export function step() { const t = performance.now(); for (const [k, end] of guess) if (t > end) letGo(k); }

addEventListener("keyup", release, true);
addEventListener("blur", () => down.clear());
document.addEventListener("visibilitychange", () => { if (document.hidden) down.clear(); });
