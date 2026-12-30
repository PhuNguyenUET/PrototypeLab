// The voices of Ines and Tobias (the narrator has none, see tell in audio.js): one file for each line, in assets/voice, named by its id. How long each one
// lasts is in voices.js, written by the tool that made them, so that a shot can wait for its line without loading anything.
import { G } from "./world.js";
import * as A from "./audio.js";
import { SECS } from "./voices.js";

let now = null;
/** How long this line takes to say, in seconds. 0: it isn't spoken. */
export const secs = (id) => SECS[id] || 0;
/** Fetches lines before they are wanted. */
export const need = (ids) => ids.forEach((id) => secs(id) && A.fetchVoice(id));
/** Says a line; whoever is speaking stops. opts: far (from another room), pos [x, y, z]. */
export function say(id, opts = {}) {
  hush();
  if (G.auto || !secs(id)) return;
  const me = (now = { stop: null });
  A.speak(id, opts).then((stop) => { if (now === me) me.stop = stop; else stop?.(); });
}
/** Whoever is speaking stops, not quite at once. */
export function hush() { const n = now; now = null; n?.stop?.(); }
