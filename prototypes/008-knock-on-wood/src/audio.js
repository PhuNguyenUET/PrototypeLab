// Sound: buffers for small effects, positional panning, streamed beds. Quiet by design.
import { asset, camera, G, onFrame, THREE } from "./world.js";

let ctx = null, master = null;
const buffers = new Map();
let volume = 0.8;

const EXT = { dice1: "flac", dice2: "flac", dice3: "flac", dice4: "flac", breath: "flac", ghostly: "flac", hinge: "wav", tick1: "wav", tick2: "wav", tick3: "wav", tick4: "wav", heart: "flac", crow: "wav", chalk: "mp3", wind: "mp3" };
const url = (n) => asset(`audio/${n}.${EXT[n] || "ogg"}`);

/** Sound, as soon as the browser allows any: at once where it does, otherwise with the very first click, tap or key, wherever that lands. */
export function listen() {
  start();
  for (const e of ["pointerdown", "pointerup", "click", "keydown", "touchend"]) addEventListener(e, start, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
}
/** A piece that wasn't allowed to begin, or was put to sleep (another tab, headphones pulled out), goes on. */
const goOn = () => { if (song && !song.off && song.el.paused && !song.el.ended) song.el.play().catch(() => {}); };
export function start() {
  if (ctx) { if (ctx.state === "running") goOn(); else ctx.resume().then(goOn).catch(() => {}); return; }
  try {
    ctx = new AudioContext();
  } catch { return; }
  master = ctx.createGain();
  master.gain.value = volume;
  master.connect(ctx.destination);
  for (const n of ["dice1", "dice2", "dice3", "dice4", "knock1", "knock2", "woodhit1", "woodhit2", "woodhit3", "woodhit4", "woodhit7", "woodhit9", "wooden_01", "wooden_02", "creak", "tick1", "tick2", "bell1", "toll", "switch"]) load(n);
  // what was asked for before there was any sound
  const t = tune;
  tune = null;
  pour();
  music(t);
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

/** For so many seconds hardly anything can be heard. */
export function numb(secs) {
  if (!master) return;
  const t = ctx.currentTime, g = master.gain;
  g.cancelScheduledValues(t); g.setValueAtTime(volume, t); g.linearRampToValueAtTime(volume * 0.03, t + 0.25); g.setValueAtTime(volume * 0.03, t + secs - 0.3); g.linearRampToValueAtTime(volume, t + secs + 0.5);
}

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

// ---------- what goes on underneath ----------
// Whole files are fetched before they are played: a page server that can't answer half a request (many can't) would otherwise
// leave a long stream silent when it has to start over.
const held = new Map();
const blob = (name) => { if (!held.has(name)) held.set(name, fetch(url(name)).then((r) => r.blob()).then((b) => URL.createObjectURL(b)).catch(() => { held.delete(name); return null; })); return held.get(name); };
const glide = (g, to, secs) => { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(to, t + secs); };

/** The rain. It never ends while the game runs, only gets nearer, farther or duller. The file has a tenth of a second to spare at each end. */
const rain = { want: 0, low: 20000, node: null };
function pour() {
  if (!ctx) return;
  if (rain.node) { glide(rain.g, rain.want, 1.6); rain.f.frequency.setTargetAtTime(rain.low, ctx.currentTime, 0.5); return; }
  if (rain.wait || !rain.want) return;
  rain.wait = load("rain").then((b) => {
    rain.wait = null;
    if (!b) { buffers.delete("rain"); return; }
    const s = ctx.createBufferSource();
    rain.g = ctx.createGain(); rain.g.gain.value = 0;
    rain.f = ctx.createBiquadFilter(); rain.f.type = "lowpass"; rain.f.frequency.value = rain.low; rain.f.Q.value = 0.3;
    s.buffer = b; s.loop = true; s.loopStart = 0.1; s.loopEnd = b.duration - 0.1;
    s.connect(rain.f).connect(rain.g).connect(master);
    s.start(0, 0.1);
    rain.node = s;
    pour();
  });
}

/**
 * Music: one piece at a time, whole, with a breath of silence before it starts again. Pieces: assets/CREDITS.md.
 * Which piece belongs to what: PIECES. gain: how far forward it stands.
 */
const PIECES = {
  title: ["m_title", 0.68], opening: ["m_opening", 0.41],
  board0: ["m_wood", 0.34], board1: ["m_parish", 0.41], board2: ["m_deep", 0.41], board3: ["m_house", 0.37],
  fight0: ["m_fight1", 0.46], fight1: ["m_fight2", 0.46], fight2: ["m_fight3", 0.46], fight3: ["m_fight4", 0.46],
  elite: ["m_elite", 0.54], boss0: ["m_gamekeeper", 0.61], boss1: ["m_saint", 0.61], boss2: ["m_choir", 0.68], boss3: ["m_carver", 0.61],
  camp: ["m_camp", 0.44], pedlar: ["m_pedlar", 0.34], event: ["m_event", 0.8], blade: ["m_blade", 1.5],
  walk: ["m_walk", 0.34], loss: ["m_loss", 0.44], end: ["m_end", 0.51],
};
let song = null, tune = null, musicVolume = 0.8;
export function setMusic(v) { musicVolume = v; if (ctx && song) glide(song.g, PIECES[tune][1] * v * under, 0.2); }
/** Changes the piece; the old one goes under while the new one comes up. null: nothing is played. */
export function music(name, { out = 1.8, up = 2.4 } = {}) {
  if (name === tune) return;
  tune = name;
  if (!ctx) return;
  const old = song;
  song = null;
  if (old) { old.off = true; clearTimeout(old.again); glide(old.g, 0, out); setTimeout(() => { old.el.pause(); old.src.disconnect(); old.g.disconnect(); }, out * 1000 + 100); }
  if (!name || G.auto) return;
  const [file, gain] = PIECES[name];
  blob(file).then((u) => {
    if (!u || tune !== name || song) return;
    const el = new Audio(u), g = ctx.createGain(), src = ctx.createMediaElementSource(el), me = { el, g, src };
    g.gain.value = 0;
    src.connect(g).connect(master);
    // a piece that comes back goes on where it was left
    el.currentTime = left.get(file) || 0;
    el.addEventListener("timeupdate", () => left.set(file, el.currentTime > el.duration - 12 ? 0 : el.currentTime));
    el.addEventListener("ended", () => { left.set(file, 0); if (!me.off) me.again = setTimeout(() => { if (!me.off) el.play().catch(() => {}); }, 3500); });
    song = me;
    el.play().catch(() => {});
    glide(g, gain * musicVolume * under, up);
  });
}
const left = new Map([["m_title", 10.4]]); // it takes that long to be heard at all

/** A line of the story begins: something small is set down on wood, somewhere close. Always the same sound, never quite the same height. */
let told = 0;
export function tell(gain = 1) {
  if (!ctx || ctx.currentTime < told + 0.25) return;
  told = ctx.currentTime;
  const rate = 0.97 + Math.random() * 0.06;
  play("woodhit7", { gain: 0.25 * gain, rate: 0.72 * rate, low: 1100 });
  play("woodhit9", { gain: 0.28 * gain, rate: 0.55 * rate, low: 420, delay: 0.012 });
}

// ---------- voices ----------
let voiceVolume = 1, under = 1, saying = 0;
export function setVoice(v) { voiceVolume = v; }
const voiceFile = (id) => { const k = "voice/" + id; if (!buffers.has(k)) buffers.set(k, fetch(asset(`voice/${id}.ogg`)).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).catch(() => null)); return buffers.get(k); };
export const fetchVoice = (id) => { if (ctx) voiceFile(id); };
/** The music steps back while somebody speaks, and comes forward again when they have done. */
const makeRoom = (k) => { under = k; if (ctx && song) glide(song.g, PIECES[tune][1] * musicVolume * under, k < 1 ? 0.35 : 1.6); };
/** far: it comes from another room. Resolves, once it has begun, to what stops it. */
export async function speak(id, { far = false, pos } = {}) {
  if (!ctx || G.auto || !voiceVolume) return null;
  const gen = G.gen, asked = ctx.currentTime, b = await voiceFile(id);
  if (!b || gen !== G.gen || ctx.currentTime > asked + 1) return null;
  const s = ctx.createBufferSource(), g = ctx.createGain(), me = ++saying;
  let node = s;
  s.buffer = b;
  if (far) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 1500; f.Q.value = 0.4; node.connect(f); node = f; }
  g.gain.value = voiceVolume * (far ? 1.9 : 1);
  node.connect(g); node = g;
  if (pos) { const p = panner(pos); node.connect(p); node = p; }
  node.connect(master);
  makeRoom(0.5);
  s.onended = () => { g.disconnect(); if (me === saying) makeRoom(1); };
  s.start();
  return () => { const t = ctx.currentTime; g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.12); try { s.stop(t + 0.14); } catch { /* it was over */ } };
}

/** What is heard here: {rain 0..1 (default: a little), dull (it is heard through walls), music (a name of PIECES, or null; left out: as it was)}. */
export function scene({ rain: r = 0.12, dull = false, music: m } = {}, opts) {
  rain.want = r;
  rain.low = dull ? 700 : 9000;
  pour();
  if (m !== undefined) music(m, opts);
}
/** For checks: what is really sounding. */
export const now = () => ({ rain: rain.node ? rain.g.gain.value : 0, tune, playing: !!song && !song.el.paused, at: song?.el.currentTime, gain: song?.g.gain.value });

// The clock ticks on its own.
export const clock = { on: false, slow: false, pos: [-2, 1.4, -2.5] };
let tickAt = 0, tickN = 0;
onFrame(() => {
  if (!ctx || !clock.on || G.auto || G.time < tickAt) return;
  tickAt = G.time + (clock.slow ? 1.17 : 1);
  play(tickN++ % 2 ? "tick2" : "tick1", { pos: clock.pos, gain: 0.3 });
});
