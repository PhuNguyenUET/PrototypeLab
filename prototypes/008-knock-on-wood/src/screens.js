// Lightning, for everybody who has a window.
import * as W from "./world.js";
import * as A from "./audio.js";

const { G } = W;

/** Lightning: two quick flashes and the thunder after them. set(k) is told how bright it is. */
export async function lightning(set, gain = 0.3) {
  const far = 0.5 + Math.random() * 1.6;
  A.play("thunder", { gain: gain * (1.2 - far * 0.35), delay: far, rate: 0.85 + Math.random() * 0.25 });
  if (G.reducedFlicker) return;
  await W.tween(0.07, (k) => set(k));
  await W.tween(0.12, (k) => set(1 - 0.8 * k));
  await W.tween(0.05, (k) => set(0.2 + 0.6 * k));
  await W.tween(0.7, (k) => set(0.8 * (1 - k)), (k) => 1 - (1 - k) ** 3);
}

