// Saving. What is written is always the last stable point, never a half-finished animation.
// The save is {meta, run}; run is null between runs.
import { STORAGE_PREFIX, VERSION } from "./data.js";
import { migrate, refit } from "./meta.js";
import { relay } from "./rules.js";

const SAVE_KEY = STORAGE_PREFIX + "save-v4";
export const CAPTURE = new URLSearchParams(location.search).has("capture");
let stable = null;
let wiped = false;

const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const set = (k, v) => { if (CAPTURE || wiped) return; try { localStorage.setItem(k, v); } catch {} };

export function load() {
  const d = CAPTURE ? null : get(SAVE_KEY);
  const meta = migrate(d?.meta);
  return { meta, run: d?.run?.v === VERSION ? relay(refit(d.run)) : null, saved: !!d };
}
const write = () => { if (stable) set(SAVE_KEY, stable); };
export function commit(meta, run) {
  stable = JSON.stringify({ meta, run });
  write();
}
/** The last stable point, as a fresh copy. */
export const restore = () => (stable ? JSON.parse(stable) : load());
export function wipe() {
  stable = null;
  if (CAPTURE) return;
  try { localStorage.removeItem(SAVE_KEY); } catch {}
}
export function clearAll() {
  if (CAPTURE) return;
  wiped = true;
  try { Object.keys(localStorage).filter((k) => k.startsWith(STORAGE_PREFIX)).forEach((k) => localStorage.removeItem(k)); } catch {}
}
export const flag = {
  get: (name) => get(STORAGE_PREFIX + name),
  set: (name, v) => set(STORAGE_PREFIX + name, JSON.stringify(v)),
};
addEventListener("pagehide", write);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") write(); });
