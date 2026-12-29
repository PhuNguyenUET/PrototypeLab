// Sound: buffers for small effects, positional panning, streamed beds. Quiet by design.
import { asset, camera, G, onFrame, THREE } from "./world.js";

let ctx = null, master = null;
const buffers = new Map();
const beds = new Map();
let volume = 0.8;

const EXT = { dice1: "flac", dice2: "flac", dice3: "flac", dice4: "flac", breath: "flac", ghostly: "flac", hinge: "wav", tick1: "wav", tick2: "wav", tick3: "wav", tick4: "wav", heart: "flac", crow: "wav", chalk: "mp3", wind: "mp3" };
const url = (n) => asset(`audio/${n}.${EXT[n] || "ogg"}`);

export function start() {
  if (ctx) { ctx.resume(); return; }
  try {
    ctx = new AudioContext();
  } catch { return; }
  master = ctx.createGain();
  master.gain.value = volume;
  master.connect(ctx.destination);
  for (const n of ["dice1", "dice2", "dice3", "dice4", "knock1", "knock2", "woodhit1", "woodhit2", "woodhit3", "woodhit4", "wooden_01", "wooden_02", "creak", "tick1", "tick2", "bell1", "switch"]) load(n);
}

export function setVolume(v) {
  volume = v;
  if (master) master.gain.value = v;
}

function load(name) {
  if (!ctx) return Promise.resolve(null);
  if (!buffers.has(name)) {
    buffers.set(name, fetch(url(name)).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).catch(() => null));
  }
  return buffers.get(name);
}

const fwd = () => new THREE.Vector3();
let lf = null;
onFrame(() => {
  if (!ctx || !camera) return;
  const l = ctx.listener;
  lf = lf || { p: fwd(), f: fwd(), u: fwd() };
  camera.getWorldPosition(lf.p);
  camera.getWorldDirection(lf.f);
  lf.u.set(0, 1, 0).applyQuaternion(camera.quaternion);
  if (l.positionX) {
    l.positionX.value = lf.p.x; l.positionY.value = lf.p.y; l.positionZ.value = lf.p.z;
    l.forwardX.value = lf.f.x; l.forwardY.value = lf.f.y; l.forwardZ.value = lf.f.z;
    l.upX.value = lf.u.x; l.upY.value = lf.u.y; l.upZ.value = lf.u.z;
  }
});

function panner(pos) {
  const p = ctx.createPanner();
  p.panningModel = "HRTF";
  p.distanceModel = "inverse";
  p.refDistance = 1.2;
  p.rolloffFactor = 0.8;
  if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2]; }
  return p;
}

/** opts: gain, rate, delay (s), pos [x,y,z], low (lowpass Hz), dur */
export async function play(name, opts = {}) {
  if (!ctx || G.auto) return;
  const gen = G.gen;
  const wanted = ctx.currentTime + (opts.delay || 0);
  const buf = await load(name);
  if (!buf || gen !== G.gen || ctx.currentTime > wanted + 1.5) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = opts.rate || 1;
  let node = src;
  if (opts.low) {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = opts.low;
    node.connect(f);
    node = f;
  }
  const g = ctx.createGain();
  g.gain.value = Math.min(0.9, opts.gain ?? 0.45);
  node.connect(g);
  node = g;
  if (opts.pos) { const p = panner(opts.pos); node.connect(p); node = p; }
  node.connect(master);
  const at = Math.max(wanted, ctx.currentTime);
  src.start(at);
  if (opts.dur) { g.gain.setValueAtTime(g.gain.value, at + opts.dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, at + opts.dur); src.stop(at + opts.dur); }
}

const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
export const die = () => play(pickOne(["dice1", "dice2", "dice3", "dice4"]), { gain: 0.9, pos: [0.45, 0.8, 0.1] });
export const hop = (pos) => play(pickOne(["woodhit1", "woodhit2", "woodhit3", "woodhit4"]), { gain: 0.22, rate: 1.1 + Math.random() * 0.2, pos });
export const clack = (pos, gain = 0.4) => play(pickOne(["wooden_01", "wooden_02", "wooden_03", "woodhit5", "woodhit6"]), { gain, pos, rate: 0.9 + Math.random() * 0.2 });

/** A run of knocks, composed from two samples with a human unevenness. */
export function knocks(count, { pos = [-2.5, 1, -0.4], muffled = false, gap = 0.5, delay = 0, gain = 0.5 } = {}) {
  let t = delay;
  for (let i = 0; i < count; i++) {
    play(i % 2 ? "knock2" : "knock1", { pos, delay: t, gain, rate: 0.9 + Math.random() * 0.12, low: muffled ? 700 : 0 });
    t += gap + (Math.random() - 0.5) * 0.08;
  }
}

/** Static, breath and four knocks from the cassette player. */
export function cassette(pos) {
  if (!ctx || G.auto) return;
  const len = ctx.sampleRate * 3;
  const b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (0.4 + 0.3 * Math.sin(i / 900));
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = panner(pos);
  s.buffer = b;
  f.type = "bandpass"; f.frequency.value = 1800; f.Q.value = 0.8;
  g.gain.value = 0.12;
  s.connect(f).connect(g).connect(p).connect(master);
  s.start();
  play("breath", { pos, gain: 0.3, delay: 0.6, dur: 2 });
  knocks(4, { pos, delay: 2.2, gap: 0.42, gain: 0.35 });
}

/** A small fire: low air and dry cracks, made here. */
let hearth = null;
export function fire(on) {
  if (!ctx || G.auto) return;
  if (!on) { if (hearth) { const h = hearth; hearth = null; h.g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.6); setTimeout(() => h.s.stop(), 700); } return; }
  if (hearth) return;
  const len = ctx.sampleRate * 7, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
  let low = 0;
  for (let i = 0; i < len; i++) { low += ((Math.random() * 2 - 1) - low) * 0.02; d[i] = low * 0.9; }
  for (let n = 0; n < 120; n++) { const at = Math.floor(Math.random() * (len - 1200)), k = Math.random() ** 3; for (let i = 0; i < 700; i++) d[at + i] += (Math.random() * 2 - 1) * k * Math.exp(-i / (30 + 130 * k)); }
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = b; s.loop = true;
  g.gain.value = 0.0001;
  g.gain.linearRampToValueAtTime(0.32, ctx.currentTime + 1.5);
  s.connect(g).connect(panner([0, 0.8, -0.07])).connect(master);
  s.start();
  hearth = { s, g };
}

/** A looping bed, streamed. gain 0 fades it out and pauses it. */
export function bed(name, gain, pos) {
  if (!ctx) return;
  let b = beds.get(name);
  if (!b) {
    if (!gain) return;
    const el = new Audio();
    el.loop = true;
    el.crossOrigin = "anonymous";
    el.src = url(name);
    const g = ctx.createGain();
    g.gain.value = 0;
    const src = ctx.createMediaElementSource(el);
    if (pos) { const p = panner(pos); src.connect(g).connect(p).connect(master); }
    else src.connect(g).connect(master);
    b = { el, g };
    beds.set(name, b);
  }
  clearTimeout(b.stop);
  const t = ctx.currentTime;
  b.g.gain.cancelScheduledValues(t);
  b.g.gain.setValueAtTime(b.g.gain.value, t);
  b.g.gain.linearRampToValueAtTime(gain, t + 2);
  if (gain) b.el.play().catch(() => {});
  else b.stop = setTimeout(() => b.el.pause(), 2200);
}

export function scene(beds_) {
  for (const n of ["rain", "musicbox", "drone1", "drone2", "drone3"]) bed(n, beds_[n] || 0);
}

// The clock ticks on its own.
export const clock = { on: false, slow: false, pos: [-2, 1.4, -2.5] };
let tickAt = 0, tickN = 0;
onFrame(() => {
  if (!ctx || !clock.on || G.auto || G.time < tickAt) return;
  tickAt = G.time + (clock.slow ? 1.17 : 1);
  play(tickN++ % 2 ? "tick2" : "tick1", { pos: clock.pos, gain: 0.3 });
});
