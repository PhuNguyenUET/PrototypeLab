// More sets for the table: the mouth, the grave, the tree, the laid table, the television, the coat, the chair.
import * as W from "./world.js";
import * as M from "./minis.js";
import * as A from "./audio.js";
import * as T from "./table.js";
import * as R from "./rules.js";
import * as St from "./stage.js";
import * as D from "./data.js";
import * as Kit from "./sets.js";
import * as People from "./people.js";
import { sitting } from "./girl.js";
import * as Relics from "./relics.js";
import * as Goods from "./goods.js";
import * as Telly from "./telly.js";
import * as U from "./ui.js";
import { buttonShape, BUTTONS } from "./things.js";
import { gloss, sweep } from "./make.js";

const { THREE, G, mesh, plain, tween, wait } = W;
const { V, rnd, keepUp, light, dark, stutter, shake, burst, blood, drip, candle, man, carry, goHome, tremble } = St;
const run = () => T.run(), S = () => St.S;
const add = (...a) => Kit.add(...a), fig = (...a) => Kit.fig(...a), put = (...a) => Kit.place(...a);
const flat = (geo, mat) => { const m = mesh(geo, mat); m.rotation.x = -Math.PI / 2; return m; };
/** A long tooth, h high, curved a little inwards, ridged where it was cut. */
const fang = (r, h, n) => sweep([[0, -h / 2, 0], [0.0006, -h * 0.2, 0.0005], [0.0004 + 0.0014 * Math.sin(n * 3), h * 0.18, 0.002], [0.0012 * Math.sin(n * 5), h / 2, 0.0066]], (t, a) => r * (1 - t ** 1.5) ** 0.8 * (1 + 0.05 * Math.sin(a * 5 + n) + 0.025 * Math.sin(a * 13 + t * 6)) + 0.0003, { seg: 44, sides: 32 });

export const MORE = {
  // ------------------------------------------------ the mouth in the table
  mouth: {
    cam: { pos: [0, 1.5, 0.92], look: [0, 0.79, 0.05], fov: 35 }, lamp: 0.2, glow: 0.62, color: 0xffa060, at: [0.24, 0.3, 0.34], flick: 0.6,
    build() {
      const s = S(), g = new THREE.Group();
      // the boards themselves, pushed up and split along the grain, round a hole that goes a long way down
      const lip = W.surface("dark_wooden_planks", 0x8a5a3e).clone(); lip.side = THREE.DoubleSide;
      const N = 96, K = 18, pos = [], idx = [];
      const geo = new THREE.BufferGeometry();
      for (let i = 0; i < N * K; i++) pos.push(0, 0, 0);
      for (let k = 0; k < K - 1; k++) for (let a = 0; a < N; a++) { const i = k * N + a, j = k * N + ((a + 1) % N); idx.push(i, i + N, j, j, i + N, j + N); }
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      const uv = new Float32Array(N * K * 2); geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      geo.setIndex(idx);
      const flesh = new THREE.Mesh(geo, lip);
      flesh.castShadow = flesh.receiveShadow = true;
      const hole = flat(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0x000000 }));
      hole.position.y = 0.0012;
      const tongue = mesh(new THREE.SphereGeometry(0.06, 28, 18), plain(0x2a120c, { roughness: 0.45 }), 0, -0.004, 0.012);
      g.add(flesh, hole, tongue);
      // teeth, turned from pale wood, no two alike, a few missing
      const tooth = plain(0x9c8258, { roughness: 0.62 }), teeth = [];
      for (const side of [-1, 1]) for (let i = 0; i < 13; i++) {
        if ((side < 0 && i === 8) || (side > 0 && i === 3)) continue;
        const h = 0.046 + 0.014 * Math.sin(i * 2.7 + side) - 0.0032 * Math.abs(i - 6), t = mesh(fang(0.0105 + 0.002 * Math.sin(i * 5), h, i), tooth);
        t.geometry.translate(0, h / 2, 0);
        g.add(t);
        teeth.push({ t, side, a: Math.PI * (0.06 + 0.0735 * i) });
      }
      const shape = (o) => {
        const p = geo.attributes.position, rx = 0.185, rz = 0.014 + 0.11 * o;
        for (let k = 0; k < K; k++) { const u = k / (K - 1); for (let a = 0; a < N; a++) {
          const t = (a / N) * 6.2832, c = Math.cos(t), s2 = Math.sin(t), wr = 1 + 0.02 * Math.sin(t * 17) * Math.sin(u * 9) + 0.025 * Math.sin(t * 5 + 1);
          const d = u * 0.075, y = 0.024 * Math.max(0, Math.sin(Math.min(1, u * 1.12) * Math.PI)) ** 0.7 * (1 + 0.2 * Math.sin(t * 41 + 3 * Math.sin(t * 3)) * (0.4 + u) + 0.14 * Math.sin(t * 9 + u * 6)) - (u === 0 ? 0.03 : 0);
          p.setXYZ(k * N + a, c * (rx + d) * wr, Math.max(u === 1 ? -0.004 : -1, y), s2 * (rz + d) * wr); uv[(k * N + a) * 2] = c * (0.185 + d) * 1.7; uv[(k * N + a) * 2 + 1] = s2 * (0.08 + d) * 1.7; } }
        geo.attributes.uv.needsUpdate = true;
        p.needsUpdate = true; geo.computeVertexNormals();
        hole.scale.set(rx * 1.05, rz * 1.12 + 0.004, 1);
        tongue.scale.set(1.15, 0.28, Math.max(0.05, 0.75 * o));
        for (const q of teeth) { const x = Math.cos(q.a) * rx * 1.0, z = q.side * Math.sin(q.a) * (rz + 0.004); q.t.position.set(x, 0.014, z); q.t.rotation.set(-q.side * (0.55 + 0.75 * (1 - o)), 0, Math.cos(q.a) * 0.55, "ZXY"); }
      };
      s.open = 0.34; s.want = 0.34; s.calm = true;
      shape(s.open);
      s.offs.push(W.onFrame((dt) => { const w = s.want + (s.calm ? 0.055 * Math.sin(G.time * 1.15) : 0); s.open += (w - s.open) * Math.min(1, dt * (s.calm ? 4 : 16)); shape(s.open); }));
      add(g, 0, 0.0);
      s.mouth = g;
      let next = 1.5;
      s.offs.push(W.onFrame((dt) => { if ((next -= dt) <= 0) { next = 5.4; A.play("breath", { gain: 0.16, rate: 0.55, dur: 3.4, pos: [0, 0.7, 0] }); } }));
    },
    spots: { piece: { at: [-0.29, 0.05, 0.1], r: 0.05, h: 0.03 }, head: { at: [0.29, 0.05, 0.1], r: 0.05, h: 0.03 } },
    /** Holds g over the mouth; pushing is the player's to do. */
    over: (g) => { S().want = 0.85; return carry(g, V(0, 0.07, 0), { high: 0.08, turn: 0, quiet: true }); },
    push(g, k, down) {
      const s = S();
      g.position.y = 0.07 - 0.19 * k; g.rotation.y = 0.9 * k;
      s.want = 0.85 - 0.25 * k; s.calm = false;
      if (down) { g.rotation.z = Math.sin(G.time * 47) * 0.05; W.lights.level = 0.4 - 0.32 * k; if (Math.random() < 0.05) A.play("wooden_0" + (1 + Math.floor(Math.random() * 3)), { gain: 0.22, rate: 0.55 }); } else g.rotation.z = 0;
    },
    async swallow(g) {
      const s = S();
      g.visible = false;
      s.want = 0; s.calm = false;
      A.play("woodhit8", { gain: 0.55, rate: 0.5, low: 1400 });
      shake(1.1, 0.3);
      await wait(0.4);
      A.play("break2", { gain: 0.16, rate: 0.5, low: 1200 });
      await tween(0.7, (k) => { s.mouth.position.y = 0.01 * Math.sin(k * Math.PI); }); // it goes down
      s.calm = true; s.want = 0.16;
      await light({ lamp: 0.4 }, 0.4);
    },
    async refuse() { const s = S(); s.calm = false; s.want = 0; A.play("woodhit8", { gain: 0.5, rate: 0.55 }); shake(1.4, 0.4); await wait(0.7); },
    async back() { await light({ lamp: 0.4 }, 0.3); S().calm = true; S().want = 0.34; },
  },

  // ------------------------------------------------ the small grave
  grave: {
    cam: { pos: [0.05, 1.42, 1.04], look: [0, 0.83, 0.0], fov: 36 }, lamp: 0.14, glow: 2.8, color: 0xa8c0e6, at: [0.34, 0.62, 0.1], flick: 0,
    build(d) {
      const s = S();
      s.ground = add(Kit.heap(0.56, 0.36, 0.03, 0x15130d), 0, -0.06);
      s.mound = add(Kit.heap(0.15, 0.11, 0.05, 0x2b1d12), 0, 0.03, 0, 0.012);
      s.stones = [["grave1", 0.12, 0, -0.1, 0], ["grave3", 0.13, -0.27, -0.13, 0.35], ["grave2", 0.15, 0.27, -0.16, -0.3], ["grave4", 0.1, -0.4, 0.03, 0.7], ["grave3", 0.11, 0.4, 0.0, -0.7], ["grave4", 0.09, -0.14, -0.26, 0.1]].map(([n, h, x, z, r]) => fig(n, h, x, z, r, { tint: 0x8a8a84 }));
      add(M.prop("deadtree", { h: 0.44, tint: 0x6a6058 }), -0.33, -0.3, 0.5);
      add(M.figure("angel", { h: 0.22, finish: "stone", base: null, tint: 0x77797a }), 0.17, -0.31, -0.25);
      add(M.figure("cat", { h: 0.06, finish: "ebony", base: null }), 0.27, -0.145, -0.5, 0.15);
      s.spade = W.model("rusted_spade_01", { max: 0.3 });
      const w = new THREE.Group(); w.add(s.spade); s.spadeG = w;
      // stood on its blade in the earth
      const b = new THREE.Box3().setFromObject(s.spade).getSize(V(0, 0, 0));
      if (b.z > b.y) s.spade.rotation.x = Math.PI / 2; else if (b.x > b.y) s.spade.rotation.z = Math.PI / 2;
      s.spade.updateMatrixWorld(true);
      const q = new THREE.Box3().setFromObject(s.spade); s.spade.position.y -= q.min.y;
      add(w, 0.2, 0.06, 0.6, 0.0); w.rotation.z = -0.14;
      // a low mist that drifts between the stones
      const mist = W.canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, "rgba(150,170,200,.2)"); g.addColorStop(1, "rgba(150,170,200,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
      for (let i = 0; i < 7; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: mist, transparent: true, depthWrite: false, opacity: 0.26 })), x = rnd(-0.4, 0.4), z = rnd(-0.28, 0.1), v = rnd(0.05, 0.12); m.scale.set(0.42, 0.11, 1); m.position.set(x, 0.05, z); s.g.add(m); s.offs.push(W.onFrame(() => { m.position.x = x + Math.sin(G.time * v + i) * 0.13; })); }
      this.update(d, true);
    },
    update(d, first) { const s = S(), n = Math.min(3, d.digs || 0); if (first || s.digs === undefined) { s.digs = n; s.mound.userData.shape(n * 0.3, 1 - n * 0.12); } },
    place: (a) => (a.do === "raise" ? { at: [[0, 0.1, -0.1], [-0.27, 0.11, -0.13], [0.27, 0.12, -0.16]][a.i], r: 0.05, h: 0.12 } : { dig: { at: [0.19, 0.27, 0.06], r: 0.05, h: 0.28 }, bury: { at: [0, 0.075, 0.03], r: 0.11, h: 0.05 } }[a.do]),
    /** One of yours, from under its own stone. */
    async raise({ i }, ev) {
      const s = S(), e = ev.find((q) => q.t === "back"), [sx, sz] = [[0, -0.1], [-0.27, -0.13], [0.27, -0.16]][i], x = sx * 0.8, z = sz + 0.13;
      const f = M.figure(e.who, { h: 0.112, finish: "oak", head: run().pieces[e.who].head, back: e.as }), stone = s.stones[i], heap = add(Kit.heap(0.07, 0.055, 0.02, 0x2b1d12), x, z);
      f.visible = false; s.g.add(f);
      St.view(1.6, { pos: [x * 0.6, 1.16, z + 0.62], look: [x, 0.83, z], fov: 34 });
      await this.stroke();
      A.play("heart", { gain: 0.35, dur: 3 });
      A.knocks(3, { pos: [x, 0.74, z], muffled: true, gain: 0.3, gap: 0.45 });
      await wait(1.9);
      tween(0.9, (k) => { stone.rotation.x = 0.16 * k; });
      // first the earth, then a head, and it stops there for a moment
      f.visible = true;
      for (const [to, dur] of [[-0.075, 0.8], [-0.07, 0.7], [0, 1.5]]) {
        const y = f.position.y || -0.15;
        A.play("shovel", { gain: 0.25, rate: 1.3, dur: 0.5 }); A.play("creak", { gain: 0.16, rate: 0.55 });
        burst(V(x, 0.02, z), { n: 16, color: 0x2b1d12, size: 0.006, spread: 0.08, up: 0.05, stay: 60 });
        await tween(dur, (k) => { f.position.set(x, y + (to - y) * k, z); f.rotation.z = Math.sin(k * 19) * 0.07 * (1 - k); f.rotation.y = 2.6 * (1 - k) * (to ? 1 : 0.4); });
        await wait(0.25);
      }
      heap.userData.shape?.(0.5, 1);
      await wait(1);
      St.view(1.2);
      await carry(f, V(x * 0.5, 0, 0.25), { turn: 0, dur: 0.9 });
      await wait(0.4);
      f.removeFromParent();
    },
    async stroke(n) {
      const s = S(), g = s.spadeG;
      const a = g.position.clone();
      for (let i = 0; i < 2; i++) {
        await tween(0.4, (k) => { g.position.lerpVectors(a, V(0.09, 0.09, 0.05), k); g.rotation.z = -0.14 + 0.5 * k; });
        A.play("shovel", { gain: 0.5, rate: 0.9 + 0.1 * i, dur: 0.9 });
        await tween(0.2, (k) => { g.position.set(0.09 - 0.03 * k, 0.09 - 0.085 * k, 0.05); }, (k) => k * k);
        shake(0.6, 0.2);
        s.digs += 0.5;
        s.mound.userData.shape(Math.min(1, s.digs * 0.3), 1 - s.digs * 0.12);
        burst(V(0.04, 0.05, 0.04), { n: 24, color: i ? 0x2b1d12 : 0x1c130c, size: 0.008, spread: 0.17, up: 0.12, stay: 60 });
        await tween(0.45, (k) => { g.position.set(0.06 + 0.13 * k, 0.005 + 0.12 * Math.sin(k * Math.PI), 0.05 + 0.01 * k); g.rotation.z = 0.36 - 0.5 * k; });
      }
      await tween(0.25, (k) => { g.position.lerpVectors(V(0.19, 0.005, 0.06), a, k); });
    },
    async dig(act, ev, info) {
      const s = S(), caught = ev.some((e) => e.t === "say" && e.text === D.EVENTS.grave.dig.grab);
      if (caught) {
        const g = s.spadeG;
        await tween(0.4, (k) => { g.position.lerpVectors(V(0.2, 0, 0.06), V(0.04, 0.09, 0.04), k); g.rotation.z = -0.14 + 0.3 * k; });
        A.play("shovel", { gain: 0.5, dur: 0.6 });
        await tween(0.18, (k) => { g.position.y = 0.09 - 0.1 * k; });
        await wait(0.8);
        A.play("creak", { gain: 0.4, rate: 0.6 });
        for (let i = 0; i < 3; i++) { await tween(0.16, (k) => { g.position.y = -0.01 - 0.045 * (i + k); g.rotation.z = 0.16 + Math.sin(k * 9) * 0.07; }); A.play("wet" + (1 + i), { gain: 0.4, rate: 0.6 }); shake(1.2, 0.2); burst(V(0.04, 0.03, 0.04), { n: 10, color: 0x2b1d12, size: 0.007 }); await wait(0.28); }
        await tween(0.12, (k) => { g.position.y = -0.14 - 0.32 * k; });
        A.play("woodhit9", { gain: 0.8, rate: 0.5 }); shake(2.6, 0.6);
        await stutter(5);
        s.stones.forEach((q, i) => tween(0.7, (k) => { q.rotation.z = (i % 2 ? 0.2 : -0.16) * k; }));
        await wait(0.9);
        return;
      }
      await this.stroke();
      // what was down there comes up
      const kind = ["buttons", "head", "keepsake"][Math.min(2, info.digs)], it = Kit.gift(kind);
      add(it, 0, 0.03, 0.4, -0.04);
      A.play(["wooden_01", "wooden_03", "boxopen"][Math.min(2, info.digs)], { gain: 0.35, rate: 0.9 });
      await tween(1, (k) => { it.position.set(0, -0.04 + 0.13 * k, 0.03 + 0.03 * k); it.rotation.y = 0.4 + 1.2 * k; });
      burst(V(0, 0.08, 0.05), { n: 8, color: 0x2b1d12, size: 0.004, spread: 0.04, up: 0.01 });
      await wait(0.8);
      await tween(0.4, (k) => it.scale.setScalar(1 - k));
      it.removeFromParent();
    },
    async bury({ pid }, ev) {
      const s = S(), m = man(pid), gone = ev.some((e) => e.t === "lose" && e.who === pid);
      if (s.digs < 1) { await this.stroke(); }
      await carry(m.g, V(0, 0.03, 0.03), { turn: 0 });
      St.view(5, { pos: [0.02, 1.2, 0.62], look: [0, 0.83, 0.01], fov: 38 });
      const x = m.g.rotation.x;
      await tween(1.3, (k) => { m.g.rotation.x = x - 1.45 * k; m.g.position.y = 0.03 - 0.035 * k; m.g.position.z = 0.03 + 0.05 * k; });
      for (let i = 0; i < 3; i++) { A.play("shovel", { gain: 0.45, rate: 0.85, dur: 0.8 }); for (let j = 0; j < 10; j++) burst(V(rnd(-0.06, 0.06), 0.2, 0.03 + rnd(-0.05, 0.05)), { n: 3, color: 0x2b1d12, size: 0.008, spread: 0.03, up: 0, life: 0.5, stay: 60 }); await tween(0.6, (k) => s.mound.userData.shape(Math.max(0, 0.45 - (i + k) * 0.16), 1)); }
      m.g.visible = false;
      await wait(0.5);
      await dark(3.6, async () => {
        await wait(0.9); A.play("heart", { gain: 0.35, dur: 2.6 });
        for (let i = 0; i < 6; i++) A.play("noise_0" + (1 + (i % 2)), { gain: 0.14, rate: 1.7, dur: 0.16, delay: 1 + i * 0.27, pos: [0, 0.75, 0.03] });
        if (!gone) A.knocks(3, { pos: [0, 0.74, 0.03], muffled: true, gain: 0.3, gap: 0.4, delay: 2 }); // it wants to be let out
      }, { out: 1.2, back: 1.2 });
      if (gone) { // nothing knocks. You dig, all the way down, and there is nobody
        await wait(0.8);
        for (let i = 0; i < 3; i++) { A.play("shovel", { gain: 0.42, rate: 0.8, dur: 0.9 }); burst(V(0, 0.05, 0.04), { n: 14, color: 0x1c130c, size: 0.008, spread: 0.15, up: 0.1, stay: 60 }); await tween(0.7, (k) => s.mound.userData.shape(0.32 * (i + k), 1 - 0.28 * (i + k))); }
        A.play("woodhit9", { gain: 0.5, rate: 0.6, low: 900 }); // the spade meets the table
        await wait(1.1);
        A.play("breath", { gain: 0.16, rate: 0.5, dur: 2.4 });
        await wait(1.3);
        return;
      }
      A.play("shovel", { gain: 0.3, rate: 1.2, dur: 0.5 });
      m.g.visible = true; m.g.rotation.x = 0; m.g.userData.tint.setScalar(0.55);
      burst(V(0, 0.05, 0.03), { n: 26, color: 0x2b1d12, size: 0.007, spread: 0.13, up: 0.09, stay: 60 });
      await tween(1.7, (k) => { m.g.position.set(0, -0.13 + 0.17 * k, 0.03); m.g.rotation.z = Math.sin(k * 21) * 0.09 * (1 - k); m.g.rotation.y = 0.6 * (1 - k); s.mound.userData.shape(0.12 * k, 1); });
      burst(V(0, 0.12, 0.04), { n: 12, color: 0x2b1d12, size: 0.004, spread: 0.05, up: 0.01 });
      await wait(0.6);
      m.g.userData.tint.setScalar(1);
      await goHome(pid);
    },
    /** The earth is patted flat. Afterwards something below it pats back, once. */
    async leave() {
      const s = S(), pat = async (from, to, gain) => { A.play("shovel", { gain, rate: 1.25, dur: 0.3 }); A.play("woodhit9", { gain: gain * 0.5, rate: 0.6, low: 700 }); burst(V(rnd(-0.05, 0.05), 0.05, 0.05), { n: 7, color: 0x2b1d12, size: 0.005, spread: 0.07, up: 0.02 }); await tween(0.16, (k) => (s.mound.scale.y = from + (to - from) * k)); };
      const x = s.spadeG.position.x, z = s.spadeG.position.z, y = s.spadeG.position.y;
      await tween(0.6, (k) => { s.spadeG.position.set(x + (0.1 - x) * k, y + 0.1 * k, z + (0.05 - z) * k); s.spadeG.rotation.x = -0.75 * k; });
      for (let i = 0; i < 3; i++) { await tween(0.18, (k) => (s.spadeG.position.y = y + 0.1 - 0.05 * k)); tween(0.3, (k) => (s.spadeG.position.y = y + 0.05 + 0.05 * k)); await pat(1 - i * 0.2, 0.8 - i * 0.2, 0.4); await wait(0.3); }
      await tween(0.6, (k) => { s.spadeG.position.set(0.1 + (x - 0.1) * k, y + 0.1 * (1 - k), 0.05 + (z - 0.05) * k); s.spadeG.rotation.x = -0.75 * (1 - k); });
      await wait(0.9);
      A.knocks(1, { pos: [0, 0.74, 0.03], muffled: true, gain: 0.4 });
      await tween(0.2, (k) => (s.mound.scale.y = 0.4 + 0.35 * Math.sin(k * Math.PI)));
      await wait(0.9);
    },
  },


  // ------------------------------------------------ the dead tree
  tree: {
    cam: { pos: [0, 1.34, 1.2], look: [0, 0.98, -0.02], fov: 39 }, lamp: 0.16, glow: 1.4, color: 0xffb070, at: [-0.3, 0.42, 0.26], flick: 0.7,
    build(d) {
      const s = S();
      add(Kit.heap(0.4, 0.3, 0.03, 0x17120c), 0, -0.1);
      s.tree = add(M.prop("deadtree", { h: 0.62, tint: 0xb0a090 }), 0, -0.13, 0.35, 0.006);
      s.lantern = candle("mid", 0.07, -0.3, 0.12); s.g.add(s.lantern);
      add(M.figure("owl", { h: 0.1, finish: "ebony", base: null }), 0.36, -0.12, -0.6);
      for (const [x, z, r] of [[0.2, 0.09, 1], [-0.17, 0.06, 2.4], [-0.36, -0.05, 0.2]]) { const b = Kit.linen().clone(); b.color.set(0x5a4c3a); const c = mesh(new THREE.TorusGeometry(0.012, 0.0014, 5, 18), b, x, 0.003, z, false); c.rotation.x = Math.PI / 2; c.rotation.z = r; s.g.add(c); } // old cut threads
      // each thread is tied to the nearest branch
      const pts = []; s.tree.updateWorldMatrix(true, true);
      s.tree.traverse((o) => { const p = o.isMesh && o.geometry.attributes.position; if (p) for (let i = 0; i < p.count; i += 2) { const v = s.g.worldToLocal(V(0, 0, 0).fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); if (v.y > 0.4 && v.z > -0.16) pts.push(v); } });
      s.hang = this.HANG.map(([x, y, z]) => { const far = (v) => (v.x - x) ** 2 + (v.z - z) ** 2 * 0.5 + (v.y - y) ** 2 * 0.3, v = pts.reduce((a, b) => (far(b) < far(a) ? b : a), pts[0]); return [v.x, v.y, v.z]; });
      s.b = d.bundles.map((b, i) => this.bundle(b, i));
    },
    HANG: [[-0.19, 0.46, -0.02], [0.03, 0.52, 0.05], [0.21, 0.44, 0.0]],
    bundle(b, i) {
      const s = S(), [x, y, z] = S().hang[i], g = new THREE.Group(), len = [0.17, 0.222, 0.15][i], w = new THREE.Group();
      g.position.set(x, y, z);
      const cord = plain(0x6a0f0a, { roughness: 0.9 }), wrap = new THREE.MeshStandardMaterial({ color: 0xa8967a, roughness: 0.98, map: W.canvasTex(128, 128, (c) => { c.fillStyle = "#fff"; c.fillRect(0, 0, 128, 128); for (let j = 0; j < 128; j += 3) { c.fillStyle = `rgba(50,35,20,${0.08 + Math.random() * 0.12})`; c.fillRect(0, j, 128, 1); c.fillRect(j, 0, 1, 128); } const q = c.createRadialGradient(70, 88, 4, 70, 88, 40); q.addColorStop(0, "rgba(82,14,8,.6)"); q.addColorStop(1, "rgba(82,14,8,0)"); if (i !== 1) { c.fillStyle = q; c.fillRect(0, 0, 128, 128); } }) });
      const line = mesh(new THREE.CylinderGeometry(0.0011, 0.0011, len, 8), cord, 0, -len / 2, 0, false); g.add(line);
      w.position.y = -len;
      const lump = (r, sx, sy, sz, y2 = 0) => { const q = new THREE.SphereGeometry(r, 26, 18), p = q.attributes.position, v = V(0, 0, 0); for (let j = 0; j < p.count; j++) { v.fromBufferAttribute(p, j); const n = 1 + 0.09 * Math.sin(v.x * 140 + v.y * 60 + i) * Math.sin(v.z * 120) + 0.05 * Math.sin(v.y * 330); p.setXYZ(j, v.x * n * sx, v.y * n * sy, v.z * n * sz); } q.computeVertexNormals(); const m = mesh(q, wrap, 0, y2, 0); w.add(m); return m; };
      const band = (y2, r) => { const t = mesh(new THREE.TorusGeometry(r, 0.0016, 6, 28), cord, 0, y2, 0, false); t.rotation.x = Math.PI / 2 + 0.1; w.add(t); };
      if (!b) { lump(0.042, 1, 0.95, 1, -0.045); band(-0.045, 0.0435); }
      else { lump(0.022, 1, 1.1, 1, -0.024); lump(0.038, 0.85, 1.45, 0.7, -0.088); band(-0.047, 0.016); band(-0.09, 0.031); } // a head, shoulders, and arms that are held in
      g.add(w);
      s.g.add(g);
      const q = 0.7 + i * 0.23;
      const o = { g, w, len, i, line, glow: (hex, k) => wrap.emissive.set(hex).multiplyScalar(k * 0.16), swing: 0.05 };
      s.offs.push(W.onFrame(() => { g.rotation.z = Math.sin(G.time * q + i * 2) * o.swing; g.rotation.x = Math.cos(G.time * q * 0.8 + i) * o.swing * 0.7; w.rotation.y = Math.sin(G.time * 0.3 + i) * 1.1; }));
      return o;
    },
    place(a) { const i = a.i, [x, y, z] = S().hang[i]; return { at: [x, y - [0.17, 0.222, 0.15][i] + 0.02, z + 0.01], y: y - [0.17, 0.222, 0.15][i] - 0.12, h: 0.14, r: 0.055, glow: S().b[i].glow }; },
    async cut(act, ev) {
      const s = S(), b = s.b[act.i], got = ev.find((e) => e.t === "bundle"), who = got.id;
      const [x, , z] = S().hang[act.i], sh = M.prop("instruments", { h: 0.13, only: "shears", finish: "iron" });
      const top = s.g.worldToLocal(b.w.getWorldPosition(V(0, 0, 0)));
      s.g.add(sh); sh.rotation.set(-0.3, 0, 0.9);
      await tween(0.7, (k) => { sh.position.set(x + 0.2 * (1 - k) + 0.05, top.y + 0.02, z + 0.12 * (1 - k)); });
      A.play("metal2", { gain: 0.35, rate: 0.7, low: 2200 });
      const p = b.w.getWorldPosition(V(0, 0, 0)); s.g.worldToLocal(p);
      s.g.attach(b.w);
      const h0 = b.w.position.y, bottom = new THREE.Box3().setFromObject(b.w), low = bottom.max.y - bottom.min.y;
      tween(0.8, (k) => { sh.position.y += 0.01 * k; sh.position.x += 0.02 * k; }).then(() => sh.removeFromParent());
      await tween(0.36, (k) => { b.w.position.y = h0 - (h0 - low - 0.01) * k * k; b.w.rotation.z = 0.4 * k; }, (k) => k);
      A.play("woodhit6", { gain: 0.5, rate: 0.6 }); shake(0.9, 0.3);
      // and the branch that is free of it comes down across the rest of you
      A.play("wood_falling_02", { gain: 0.35, rate: 0.8 }); for (const m of s.men.values()) wait(rnd(0.05, 0.25)).then(() => { tremble(m.g, 2, 0.6); burst(m.g.position.clone().setY(0.07), { n: 5, color: 0x3a2a1c, size: 0.004, spread: 0.05, up: 0.04 }); });
      // the tree takes the others back up
      for (const o of s.b) if (o !== b) { tween(2.8, (k) => { const n = 1 - 0.8 * k; o.line.scale.y = n; o.line.position.y = -o.len * n / 2; o.w.position.y = -o.len * n; o.swing = 0.05 + 0.06 * Math.sin(k * Math.PI); }); A.play("creak", { gain: 0.18, rate: 0.7 }); }
      await wait(0.5);
      const it = who ? M.figure(who, { h: 0.115 }) : Kit.gift("buttons");
      const at = b.w.position.clone();
      await tween(0.5, (k) => { b.w.scale.set(1 + 0.3 * k, 1 - 0.85 * k, 1 + 0.3 * k); b.w.position.y = at.y * (1 - 0.8 * k); });
      if (it) { add(it, at.x, at.z + 0.02, 0.3, 0.012); await tween(0.5, (k) => { it.scale.setScalar(0.2 + 0.8 * k); it.position.y = 0.012 + 0.03 * Math.sin(k * Math.PI); }); }
      await wait(0.7);
      if (it) { await tween(0.35, (k) => it.scale.setScalar(1 - k)); it.removeFromParent(); }
      b.w.removeFromParent();
    },
    /** All three are drawn up into the branches, one after the other. */
    async leave() {
      for (const o of S().b) {
        A.play("creak", { gain: 0.22, rate: 0.7 + Math.random() * 0.2 });
        tween(2.2, (k) => { const n = 1 - 0.85 * k; o.line.scale.y = n; o.line.position.y = -o.len * n / 2; o.w.position.y = -o.len * n; o.swing = 0.05 + 0.07 * Math.sin(k * Math.PI); });
        await wait(0.55);
      }
      await light({ glow: 0.5 }, 1.4);
      await wait(0.9);
    },
  },

  // ------------------------------------------------ the laid table
  dinner: {
    cam: { pos: [0, 1.4, 1.05], look: [0, 0.83, 0.0], fov: 35 }, lamp: 0.16, glow: 1.25, color: 0xffa050, at: [0, 0.42, 0.14], flick: 0.6,
    build() {
      const s = S(), top = new THREE.Group();
      top.add(Kit.cloth(0.52, 0.3, 0x857a66, 2));
      // the hem hangs down on this side
      const hem = Kit.cloth(0.52, 0.048, 0x776c58); hem.rotation.x = Math.PI / 2; hem.position.set(0, -0.0285, 0.15); top.add(hem);
      top.add(mesh(new THREE.BoxGeometry(0.5, 0.05, 0.28), plain(0x20140b), 0, -0.026, 0));
      add(top, 0, -0.04, 0, 0.055);
      const dolls = [["doll", 0.16, -0.33, -0.05, 1.45], ["olddoll", 0.15, -0.15, -0.245, 0.35], ["daughter", 0.185, 0.02, -0.255, 0], ["nutcracker", 0.175, 0.19, -0.24, -0.35], ["dollhead", 0.09, 0.33, -0.05, -1.45]];
      s.dolls = dolls.map(([n, h, x, z, r]) => { const f = fig(n, h, x, z, r, { finish: "paint", tint: 0xb0a69a }); if (n === "dollhead") { f.position.y = 0.035; add(M.figure("stump", { h: 0.035, finish: "oak", base: null }), x, z); } return { f, r }; });
      for (const [x, z] of [[-0.2, -0.05], [-0.13, -0.14], [0.02, -0.145], [0.17, -0.14], [0.2, -0.05], [0, 0.06]]) { add(Kit.plate(0.032), x, z, 0, 0.0595); if (x) { const c = add(Kit.turned([[0, 0], [0.009, 0], [0.003, 0.003], [0.003, 0.016], [0.011, 0.023], [0.0115, 0.033], [0.0095, 0.024], [0, 0.018]], plain(0x8a7a4a, { metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide }), 20), x + 0.043, z - 0.01, 0, 0.0595); c.castShadow = false; } }
      s.dish = add(Kit.plate(0.06, 0x8a8a86), 0, -0.045, 0, 0.0598);
      s.lid = add(Kit.turned([[0.053, 0], [0.052, 0.012], [0.046, 0.028], [0.032, 0.041], [0.012, 0.048], [0.004, 0.05], [0.004, 0.055], [0.009, 0.06], [0.006, 0.067], [0, 0.068]], new THREE.MeshStandardMaterial({ color: 0x8f8d86, metalness: 0.92, roughness: 0.24, side: THREE.DoubleSide }), 40), 0, -0.045, 0, 0.068);
      s.lid.userData.glow = (hex, k) => s.lid.material.emissive.set(hex).multiplyScalar(k * 0.14);
      for (const x of [-0.09, 0.09]) { const c = candle(x < 0 ? "tall" : "mid", 0.085, x, -0.07); c.position.y = 0.0595; s.g.add(c); }
      s.stool = add(M.figure("stump", { h: 0.035, finish: "oak", base: null }), 0, 0.15);
      s.small = ["gauze", "sweet"].map((id, i) => add(Kit.gift("item", 0, id), -0.235 + i * 0.05, 0.075 - i * 0.012, 0.4, 0.0595));
    },
    place: { pocket: { at: [-0.21, 0.075, 0.07], r: 0.045, h: 0.04, below: true }, sit: { at: [0, 0.055, 0.15], r: 0.05, h: 0.05, below: true }, all: { at: [-0.2, 0.09, -0.02], r: 0.07, h: 0.04 }, swap: { at: [0.24, 0.05, 0.19], r: 0.06, h: 0.04, below: true }, lid: { at: [0, 0.145, -0.045], r: 0.06, h: 0.09, get glow() { return S().lid.userData.glow; } } },
    async look(x, z) { const l = S().dolls.map((d) => [d.f, d.f.rotation.y, Math.atan2(x - d.f.position.x, z - d.f.position.z)]); A.play("creak", { gain: 0.14, rate: 1.4 }); await tween(1.1, (k) => { for (const [f, a, b] of l) f.rotation.y = a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k; }); },
    async eat(n) { for (let i = 0; i < n; i++) { const d = S().dolls[i % 5].f, x = d.rotation.x, y = (d.userData.stands ??= d.position.y); A.play(i % 3 ? "dishes" : "wooden_01", { gain: 0.2, low: 1600, rate: 0.9 + 0.1 * (i % 3), dur: 0.5 }); tween(0.4, (k) => { d.rotation.x = x + 0.2 * Math.sin(k * Math.PI); d.position.y = y; keepUp(d, y); }); await wait(0.26); } },
    async sit({ pid }) {
      const s = S();
      await put(pid, 0, 0.15, { y: 0.036, turn: Math.PI });
      await this.look(0, 0.15);
      await wait(0.5);
      await tween(0.6, (k) => { s.lid.position.y = 0.068 + 0.12 * k; s.lid.position.x = 0.1 * k; });
      const food = add(Kit.heap(0.04, 0.035, 0.022, 0x24170f), 0, -0.045, 0, 0.068); food.material.flatShading = false; food.material.roughness = 0.3;
      await wait(0.5);
      St.view(2.4, { pos: [0, 1.2, 0.62], look: [0, 0.86, 0.02], fov: 39 });
      await dark(2, async () => { await this.eat(6); food.scale.set(0.5, 0.4, 0.5); }, { out: 0.7, back: 1 });
      for (const m of s.men.values()) if (m.id !== pid) { tremble(m.g, 1, 0.7); }
      man(pid).g.userData.glow(0xffb060, 0.8);
      await tween(1.2, (k) => man(pid).g.userData.glow(0xffb060, 0.8 * (1 - k)));
      await wait(0.4);
    },
    async swap() {
      const l = [...S().men.values()];
      await this.look(0, 0.4);
      await Promise.all(l.map((m, i) => carry(m.g, l[(i + 1) % l.length].home.clone(), { dur: 0.7, high: 0.05 + 0.02 * i })));
      await wait(0.5);
    },
    /** Nobody looks while you do it. Then everybody does. */
    async pocket() {
      const s = S();
      await this.look(0, -0.045);
      for (const g of s.small) { const p = g.position.clone(); A.play("paper1", { gain: 0.12, rate: 0.9 }); await tween(0.55, (k) => { g.position.set(p.x + 0.03 * k, p.y + 0.05 * Math.sin(k * Math.PI) - 0.09 * k * k, p.z + 0.26 * k); g.scale.setScalar(1 - 0.3 * k); }); g.visible = false; await wait(0.12); }
      await this.eat(3);
      await wait(0.7);
      await this.look(0, 1.2);
      await wait(1.1);
    },
    async all() {
      const s = S();
      await tween(0.6, (k) => { s.lid.position.y = 0.068 + 0.12 * k; s.lid.position.x = 0.1 * k; });
      let i = 0;
      for (const m of s.men.values()) { carry(m.g, V([-0.09, 0, 0.09, -0.17, 0.17, 0.25][i] ?? 0, 0, 0.17), { turn: Math.PI, dur: 0.6 }); i++; await wait(0.18); }
      await wait(0.6);
      await this.eat(9);
      await this.look(0, 1.2); // all of them, at you
      A.play("creak", { gain: 0.2, rate: 0.5, dur: 2 });
      await wait(1.3);
    },
    async lid(act, ev) {
      const s = S(), bad = ev.some((e) => e.t === "hit");
      await this.look(0, -0.045);
      await tween(0.35, (k) => { s.lid.position.y = 0.068 + 0.012 * k; s.lid.rotation.z = 0.05 * k; });
      A.play("dishes", { gain: 0.3, rate: 0.6, dur: 0.6, low: 1600 });
      await wait(0.9);
      const it = add(bad ? M.figure("mouths", { h: 0.06, finish: "paint", base: null }) : Kit.gift("oil") || Kit.gift("keepsake"), 0, -0.045, 0, 0.069);
      await tween(bad ? 0.18 : 0.7, (k) => { s.lid.position.y = 0.08 + 0.1 * k; s.lid.position.x = 0.1 * k; s.lid.rotation.z = -0.5 * k; });
      if (bad) {
        const m = man(ev.find((e) => e.t === "hit").who);
        for (const o of S().men.values()) if (o !== m) wait(rnd(0.2, 0.9)).then(() => tremble(o.g, 1.6, 0.6));
        A.play("squeak1", { gain: 0.5, rate: 0.6 }); shake(1.4, 0.4); stutter(3);
        if (m) { await carry(it, m.g.position.clone().add(V(0, 0.03, -0.035)), { dur: 0.35, high: 0.06, quiet: true }); tremble(m.g, 2, 0.7); await wait(0.5); }
        await carry(it, V(0.64, 0, -0.22), { dur: 0.55, high: 0.03, quiet: true }); await carry(it, V(0.86, -0.4, -0.28), { dur: 0.3, high: 0.02, quiet: true }); // over the edge of the table
      } else { await tween(1.1, (k) => { it.position.y = 0.069 + 0.06 * k; it.rotation.y = 1.4 * k; }); await wait(0.5); }
      it.removeFromParent();
    },
    async leave() { await this.look(0, 1.2); await wait(0.6); },
  },


  // ------------------------------------------------ the television
  tv: {
    away: true, noLine: true, cam: { pos: [1.3, 1.2, -0.82], look: [2.2, 0.9, -1.63], fov: 36 }, lamp: 0.12, glow: 0.9, color: 0x9ec4d8, at: [1.86, 0.28, -1.38], flick: 0,
    build(d) {
      const s = S(), P = T.T.parlour, rt = Telly.target(), mat = Telly.tube(rt);
      s.rt = rt; s.mat = mat; s.old = P.tvScreen.material; s.was = P.tvScreen.visible;
      P.tvScreen.material = mat; P.tvScreen.visible = true;
      s.cam = Telly.eye();
      // you, from behind; and somebody else. Neither is in the room
      s.you = null;
      People.load(["wren"]).then(() => People.person("wren", "sit")).then((p) => { if (S() !== s) return p.dispose(); s.you = p; p.root.position.set(0, 0, 1.0); p.root.rotation.y = Math.PI; p.root.visible = false; W.scene.add(p.root); });
      s.it = M.figure("pedlar", { h: 1.86, finish: "paint", base: null, tint: 0xb8b0a6, shadow: false }); s.it.userData.glow(0xa8b0b0, 0.34); s.it.visible = false;
      W.scene.add(s.it);
      s.offs.push(() => { P.tvScreen.material = s.old; P.tvScreen.visible = s.was; s.you?.dispose(); s.it.removeFromParent(); s.mate?.removeFromParent(); rt.dispose(); mat.dispose(); });
      let next = 0;
      s.offs.push(W.onFrame((dt) => {
        mat.uniforms.t.value += dt;
        if ((next -= dt) > 0) return;
        next = 0.09;
        const show = [T.T.board], hide = [S().g, P.tvScreen];
        if (s.you) (s.mate ? hide : show).push(s.you.root);
        (s.gone ? hide : show).push(s.it);
        if (s.mate) show.push(s.mate);
        Telly.take(rt, s.cam, { show, hide });
      }));
      this.near(Math.min(3, d.step || 0));
      A.play("switch", { gain: 0.5, rate: 0.7, pos: [2.2, 0.9, -1.6] });
      A.play("noise_01", { gain: 0.12, rate: 1.4, dur: 1.4, pos: [2.2, 0.9, -1.6] });
      wait(0.5).then(() => tween(0.7, (k) => { mat.uniforms.on.value = k; mat.uniforms.bad.value = 1 - k; }));
    },
    near(n) { const s = S(); s.near = n; const [x, z, r] = [[0.62, -1.5, 0], [-0.98, -0.3, 0.6], [-1.02, 0.5, 1.5], [-0.42, 1.18, 2.4]][n]; s.it.position.set(x, 0, z); s.it.rotation.y = r; },
    update(d) { this.near(Math.min(3, d.step || 0)); const t = D.EVENTS.tv.watch.near[d.step]; if (t) U.line(t, { cls: "verse", hold: 4 }); },
    place: { watch: { at: [2.06, 0.0, -1.57], r: 0.2, h: 0.3, below: true }, leave: { at: [2.02, -0.03, -1.36], r: 0.06, h: 0.08, y: -0.08, below: true } },
    async watch(act, ev, info) {
      const s = S(), u = s.mat.uniforms, taken = ev.find((e) => e.t === "taken"), caught = taken || ev.some((e) => e.t === "gripped");
      St.view(2.2, { pos: [1.58, 1.06, -1.06], look: [2.2, 0.9, -1.63], fov: 33 });
      A.play("ghostly", { gain: 0.1, rate: 0.5, dur: 4 });
      await wait(1.5);
      await tween(0.4, (k) => { u.bad.value = k; }); A.play("noise_02", { gain: 0.25, rate: 1.5, dur: 0.5, pos: [2.2, 0.9, -1.6] });
      this.near(Math.min(3, info.step + 1));
      if (caught) return this.arrive(taken?.who);
      if (info.step >= 3) { s.it.position.set(-0.06, 0, 1.38); s.it.rotation.y = Math.PI; }
      await tween(0.5, (k) => { u.bad.value = 1 - k; });
      await wait(1.4);
      if (info.step >= 3) { await wait(1.2); await this.off(); } // that was all of it
    },
    /** It has come all the way. who: the piece it takes in with it; without one it takes your hand. */
    async arrive(who) {
      const s = S(), u = s.mat.uniforms, TXT = D.EVENTS.tv.watch[who ? "arrive" : "grip"], black = W.uniforms().black, tvAt = [2.2, 0.9, -1.6], say = (i, hold = 3) => U.line(TXT[i].replace("{name}", (D.ROLES[who]?.name || "").replace(/^The /, "the ")), { cls: "verse", hold });
      // the screen shows the chair and you in it, and the hall door open, and nobody
      s.gone = true;
      await tween(0.6, (k) => { u.bad.value = 1 - k; });
      say(0, 3.4);
      A.play("heart", { gain: 0.4, dur: 8 });
      light({ lamp: 0.03 }, 3);
      await wait(3.4);
      // so it is here
      A.play("breath", { gain: 0.65, rate: 0.62, dur: 3.2, pos: [1.35, 1.1, -0.7] });
      await wait(1.2); say(1, 3);
      A.play("creak", { gain: 0.3, rate: 0.5, pos: [1.1, 0.2, -0.4] });
      const rig = W.rig.look.clone();
      await wait(2.2);
      if (who) {
        say(2, 2.4);
        // your head begins to turn by itself
        await tween(2.6, (k) => { W.rig.look.lerpVectors(rig, V(1.2, 1.1, -2.6), 0.34 * k * k); });
      } else await tween(1.6, (k) => { W.rig.look.y = rig.y - 0.1 * k; });
      black.value = 1; u.on.value = 0; A.play("thunder", { gain: 0.6, rate: 0.62, dur: 3 });
      await wait(1.7);
      // the table again, and one place in the row that is only wet
      St.view(0, { pos: [0, 1.42, 1.02], look: [0, 0.82, 0.12], fov: 40 });
      s.set = { ...s.set, noLine: false }; St.lineUp();
      const row = [...s.men.values()];
      let hand;
      if (!who) { hand = Kit.fig("hand", 0.2, 0.2, 0.36, 0, { finish: "paint", tint: 0xb9b2a4 }); hand.rotation.set(-1.35, 0.5, 0); hand.position.y = 0.05; }
      light({ lamp: 0.5, glow: 0.2 }, 0.1);
      await tween(1.8, (k) => { black.value = 1 - k; });
      if (!who) {
        say(2, 3.4);
        for (let i = 0; i < 3; i++) { A.play("knock1", { gain: 0.25, rate: 0.5, low: 500 }); await tween(0.5, (k) => { hand.rotation.x = -1.35 - 0.09 * Math.sin(k * Math.PI); }); await wait(0.35); }
        await tween(2, (k) => { hand.position.z = 0.36 + 0.4 * k; hand.position.y = 0.05 - 0.05 * k; });
        hand.removeFromParent();
        await wait(0.6);
        return;
      }
      for (const m of row) St.tremble(m.g, 0.7, 1);
      await wait(1.6);
      say(3, 3);
      await wait(1.8);
      // and there it is
      const h = run().pieces[who]?.head;
      s.mate = M.figure(who, { h: 0.34, finish: "oak", head: h }); s.mate.position.set(0, T.TOP, 0.24); s.mate.visible = false; W.scene.add(s.mate);
      s.cam.fov = 40; s.cam.updateProjectionMatrix(); s.cam.position.set(0.02, T.TOP + 0.27, 0.78); s.cam.lookAt(0, T.TOP + 0.2, 0.2);
      W.camTo([1.3, 1.14, -0.8], [2.2, 0.9, -1.63], 1.7, 34);
      light({ lamp: 0.05, glow: 0.9 }, 1.2);
      A.play("switch", { gain: 0.5, rate: 0.7, pos: tvAt }); A.play("noise_01", { gain: 0.16, rate: 1.4, dur: 1.4, pos: tvAt });
      await tween(1, (k) => { u.on.value = k; u.bad.value = 1 - 0.85 * k; });
      const n = s.mate.userData.neck;
      for (let i = 0; i < 3; i++) { A.play("knock2", { gain: 0.5, rate: 0.8, low: 900, pos: tvAt }); const z = s.mate.position.z; await tween(0.16, (k) => { s.mate.position.z = z + 0.03 * Math.sin(k * Math.PI); }); await wait(0.42); }
      await wait(0.7);
      A.play("squeak1", { gain: 0.3, rate: 0.4, pos: tvAt });
      if (n) await tween(2.4, (k) => { n.rotation.y = Math.PI * k; }); else await tween(2.4, (k) => { s.mate.rotation.y = Math.PI * k; });
      await wait(0.5);
      await this.off();
      await wait(0.4);
    },
    async leave() { await this.off(); await wait(0.5); },
    /** The picture fails two or three times, and then the set is off, and stays off. */
    async off() {
      const u = S().mat.uniforms, L = W.lights, glow = L.glow, at = [2.2, 0.9, -1.6];
      A.play("noise_02", { gain: 0.2, rate: 1.5, dur: 1.1, pos: at });
      if (G.reducedFlicker) await tween(0.5, (k) => { u.bad.value = Math.max(u.bad.value, k); });
      else for (const [on, t] of [[0.2, 0.12], [1, 0.34], [0.08, 0.1], [0.85, 0.26], [0.3, 0.14]]) { u.on.value = on; u.bad.value = on > 0.5 ? 0.7 : 1; L.glow = glow * (0.15 + 0.85 * on); await wait(t); }
      A.play("switch", { gain: 0.5, pos: at });
      const from = u.on.value;
      await tween(0.25, (k) => { u.on.value = from * (1 - k); });
      await light({ glow: 0.05 }, 0.3);
      await wait(0.6);
    },
  },

  // ------------------------------------------------ the coat
  pedlar: {
    goods: ["knocker"],
    cam: { pos: [0, 1.52, 1.2], look: [0, 0.9, -0.02], fov: 42 }, lamp: 0.4,
    home: (i, n, shelf) => new THREE.Vector3((i - (n - 1) / 2) * 0.118 + (shelf ? 0.03 : 0), 0, shelf ? 0.425 : 0.4), // clear of the price tags glow: 1.35, color: 0xffa858, at: [-0.36, 0.36, 0.14], flick: 0.7,
    build(d) {
      const s = S();
      s.coat = fig("pedlar", 1.4, 0, -0.86, 0, { finish: "paint", base: null }); s.coat.position.y = -T.TOP; // it stands on the floor, on the other side
      add(Kit.cloth(0.86, 0.38, 0x4a1c16), 0, 0.02);
      s.lamp = candle("tall", 0.12, -0.43, -0.14); s.g.add(s.lamp);
      for (let i = 0; i < 26; i++) { const b = mesh(buttonShape(), gloss(BUTTONS[i % BUTTONS.length]), rnd(-0.42, 0.42), 0.0005, rnd(-0.24, -0.16)); s.g.add(b); }
      this.ware(d);
    },
    update(d) { this.ware(d); },
    /** Everything it has, in a row on the cloth. ids: skill0.. keepsake0.. head oil knock */
    ware(p) {
      const s = S();
      for (const o of Object.values(s.goods || {})) o.g.removeFromParent();
      s.goods = {};
      const list = [];
      p.skills.forEach((id, i) => id && list.push(["skill" + i, () => Kit.gift("skill", 0, id)]));
      p.keepsakes.forEach((id, i) => id && list.push(["keepsake" + i, () => Kit.gift("keepsake", 0, id)]));
      (p.items || []).forEach((id, i) => id && list.push(["item" + i, () => Kit.gift("item", 0, id)]));
      if (p.head) list.push(["head", () => M.looseHead(p.head, { h: 0.055, finish: "paint" })]);
      if (p.oil) list.push(["oil", () => W.model("small_oil_can_01", { h: 0.07 })]);
      if (p.knock) list.push(["knock", () => { const f = new THREE.Group(), k = Goods.good("knocker", { max: 0.085 }), s = k.userData.size; k.rotation.x = -Math.PI / 2; k.position.set(0, s.z / 2, s.y / 2); f.add(k); return f; }]);
      const n = list.length, up = Math.ceil(n / 2);
      list.forEach(([id, make], i) => { const row = i < up ? 0 : 1, m = row ? n - up : up, j = row ? i - up : i, x = (j - (m - 1) / 2) * Math.min(0.17, 0.72 / m) + (row ? 0.03 : 0), z = row ? 0.085 : -0.105; s.goods[id] = { g: add(make(), x, z, 0.35 - j * 0.12, 0.005), x, z }; });
    },
    async sold(id) { const s = S(), o = s.goods[id]; if (!o) return; const y = s.coat.rotation.x; A.play("paper1", { gain: 0.3, rate: 0.7 }); tween(0.8, (k) => { s.coat.rotation.x = y + 0.12 * Math.sin(k * Math.PI); }); await tween(0.6, (k) => { o.g.position.y = 0.005 + 0.12 * k; o.g.scale.setScalar(1 - 0.7 * k); }); o.g.removeFromParent(); delete s.goods[id]; },
    async sell(pid) { const s = S(), m = man(pid); await put(pid, 0, -0.17, { turn: 0 }); await tween(0.9, (k) => { s.coat.rotation.x = 0.26 * k; }); await dark(1, () => { m.g.visible = false; s.men.delete(pid); m.g.removeFromParent(); s.coat.rotation.x = 0; A.play("paper3", { gain: 0.3, rate: 0.6 }); A.play("paper1", { gain: 0.3, rate: 0.7, delay: 0.5 }); }); },
  },

  // ------------------------------------------------ a piece that nobody has claimed
  found: {
    cam: { pos: [0, 1.4, 0.86], look: [0, 0.84, 0.0], fov: 40 }, lamp: 0.3, glow: 1.3, color: 0xffb070, at: [0.24, 0.36, 0.12], flick: 0.6,
    build(d) {
      const s = S(), n = d.options.length;
      add(Kit.cloth(0.2 + n * 0.17, 0.32, 0x8f836c, 2), 0, -0.02);
      s.g.add(candle("low", 0.1, -0.36, -0.12), candle("mid", 0.1, 0.38, -0.1));
      s.lying = d.options.map((id, i) => { const g = M.figure(id, { h: 0.135, finish: "oak" }), x = (i - (n - 1) / 2) * 0.18; g.position.set(x, 0, 0.05); g.rotation.set(Math.PI / 2, 0, (i - (n - 1) / 2) * 0.16); s.g.add(g); keepUp(g, 0.0045); g.userData.lies = { p: g.position.clone(), q: g.quaternion.clone() }; return g; });
      add(M.figure("skull", { h: 0.05, finish: "paint", base: null }), 0.4, 0.05, -0.8);
    },
    async turn(i) {
      const g = S().lying[i], a = g.position.clone(), q0 = g.quaternion.clone(), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.2, 0));
      St.view(1.4, { pos: [0, 1.24, 0.6], look: [0, 0.85, 0.02], fov: 37 });
      for (const [j, o] of S().lying.entries()) if (j !== i) { const x = o.position.x; tween(1.1, (k) => { o.position.x = x + (0.17 - x) * k; }); } // room for it to stand
      await tween(1.3, (k) => { g.position.lerpVectors(a, V(-0.13, 0.004, 0.04), k); g.position.y += 0.11 * Math.sin(k * Math.PI); g.quaternion.copy(q0).slerp(q1, k); keepUp(g, 0.004); });
      A.clack(undefined, 0.5);
    },
    /** Face down again, where it lay, and the others go back to their places. */
    async lay(i) {
      St.view(1);
      const g = S().lying[i], q0 = g.quaternion.clone(), a = g.position.clone(), { p, q } = g.userData.lies;
      for (const [j, o] of S().lying.entries()) if (j !== i) { const x = o.position.x, to = o.userData.lies.p.x; tween(0.8, (k) => { o.position.x = x + (to - x) * k; }); }
      await tween(0.8, (k) => { g.position.lerpVectors(a, p, k); g.position.y += 0.06 * Math.sin(k * Math.PI); g.quaternion.copy(q0).slerp(q, k); if (k < 1) keepUp(g, 0.0045); else g.position.copy(p); });
      A.clack(undefined, 0.3);
    },
  },

  // ------------------------------------------------ the lectern: a book left open
  book: {
    cam: { pos: [0, 1.4, 0.94], look: [0, 0.86, -0.03], fov: 38 }, lamp: 0.22, glow: 1.3, color: 0xffb468, at: [-0.3, 0.3, -0.02], flick: 0.7,
    build(d) {
      const s = S();
      add(Kit.cloth(0.74, 0.46, 0x2c241c), 0, -0.02);
      // a small stand, tipped towards you, and the open book on it
      const stand = new THREE.Group();
      stand.add(mesh(new THREE.BoxGeometry(0.3, 0.008, 0.19), Kit.wood(), 0, -0.006, 0), mesh(new THREE.BoxGeometry(0.3, 0.014, 0.012), Kit.wood(), 0, 0.004, 0.094));
      const page = (seed) => new THREE.MeshStandardMaterial({ roughness: 0.92, side: THREE.DoubleSide, map: W.canvasTex(256, 320, (c) => {
        c.fillStyle = "#cdbb90"; c.fillRect(0, 0, 256, 320);
        for (let y = 34; y < 296; y += 15) { c.fillStyle = "rgba(46,26,12,.7)"; for (let x = 24; x < 224; ) { const w = 6 + ((x * 13 + y * 7 + seed * 31) % 23); if ((x + y + seed) % 11) c.fillRect(x, y, Math.min(w, 228 - x), 3); x += w + 6; } }
        c.strokeStyle = "#5a1610"; c.lineWidth = 3; c.beginPath(); c.arc(128, 70 + seed * 40, 26, 0, 7); c.moveTo(128, 30 + seed * 40); c.lineTo(128, 112 + seed * 40); c.stroke();
      }) });
      const leaf = (side, seed, y) => {
        const geo = new THREE.PlaneGeometry(0.135, 0.17, 16, 1).rotateX(-Math.PI / 2).translate(0.0675, 0, 0), p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) p.setY(i, y + 0.016 * Math.sin(Math.max(0, Math.min(1, p.getX(i) / 0.135)) * Math.PI) ** 0.7);
        geo.computeVertexNormals();
        const m = mesh(geo, page(seed), 0, 0, 0, false);
        m.receiveShadow = true;
        if (side < 0) m.rotation.z = Math.PI;
        if (side < 0) { for (let i = 0; i < p.count; i++) p.setY(i, -p.getY(i)); geo.computeVertexNormals(); }
        return m;
      };
      stand.add(leaf(1, 1, 0.004), leaf(-1, 0, 0.004), mesh(new THREE.BoxGeometry(0.286, 0.006, 0.18), plain(0x3b100c, { roughness: 0.6 }), 0, 0.001, 0));
      s.leaf = leaf(1, 2, 0.008);
      stand.add(s.leaf);
      stand.position.set(0, 0.055, -0.06);
      stand.rotation.x = 0.42;
      s.g.add(stand, mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), Kit.wood(), 0, 0.025, -0.11));
      s.g.add(candle("tall", 0.13, -0.3, -0.04), candle("low", 0.09, 0.31, -0.1));
      // the three pages laid out in front, to be chosen
      s.pages = d.options.map((id, i) => { const g = Kit.gift("skill", 0, id); s.g.add(g); g.position.set((i - (d.options.length - 1) / 2) * 0.17, 0.004, 0.1); return g; });
      s.pages.forEach((g) => { g.userData.glow = () => {}; });
    },
    /** A leaf goes over. */
    async turn() {
      const m = S().leaf;
      A.play("paper3", { gain: 0.3, rate: 0.9 });
      await tween(0.7, (k) => { m.rotation.z = Math.PI * k; m.position.y = 0.012 * Math.sin(k * Math.PI); });
      m.rotation.z = 0;
    },
    async learn(pid) { await this.turn(); await tremble(man(pid)?.g || S().g, 1, 0.5); },
    async tear() {
      const m = S().leaf, a = m.position.clone();
      A.play("paper3", { gain: 0.5, rate: 0.6 });
      await tween(0.8, (k) => { m.position.set(a.x + 0.1 * k, a.y + 0.12 * k, a.z + 0.1 * k); m.rotation.y = k * 0.7; });
      m.visible = false;
    },
  },

  // ------------------------------------------------ somebody in the chair
  chair: {
    cam: { pos: [0, 1.42, 1.08], look: [0, 1.0, -0.3], fov: 45 }, lamp: 0.16, glow: 1.5, color: 0xffa050, at: [0, 0.34, -0.1], flick: 0.6,
    build() {
      const s = S(), P = T.T.parlour;
      s.tall = P.tall.position.clone();
      P.tall.visible = true; P.tall.position.z = -1.06;
      s.it = new THREE.Group(); s.it.position.set(0, 0, -1.06); W.scene.add(s.it);
      sitting(0).then((p) => { if (S() !== s) return p.dispose(); s.girl = p; s.it.add(p.root); p.p.look = () => W.camera.position; p.there(0); tween(3.5, (k) => p.there(k)); }).catch(() => {});
      s.offs.push(() => { P.tall.position.copy(s.tall); s.girl?.dispose(); s.it.removeFromParent(); });
      add(flat(new THREE.CircleGeometry(0.36, 64), plain(0x16211a, { roughness: 1 })), 0, -0.02, 0, 0.0012).rotation.x = -Math.PI / 2;
      const rim = mesh(new THREE.TorusGeometry(0.36, 0.006, 8, 80), Kit.wood(), 0, 0.003, -0.02); rim.rotation.x = Math.PI / 2; rim.position.y = 0.0065; s.g.add(rim);
      s.g.add(candle("mid", 0.09, -0.4, -0.1), candle("low", 0.09, 0.41, -0.12));
      s.stakes = [Kit.gift("buttons"), Kit.gift("keepsake"), M.figure("effigy", { h: 0.1, finish: "ebony", base: "round" })];
      add(s.stakes[0], -0.22, 0.06); add(s.stakes[1], 0, 0.1); add(s.stakes[2], 0.22, 0.06);
      T.T.die.visible = true; T.T.die.position.set(-0.06, T.TOP + 0.03, -0.2);
    },
    end() { T.T.die.visible = true; },
    AT: [[-0.22, 0.05, 0.06], [0, 0.055, 0.1], [0.22, 0.11, 0.06]],
    /** It throws first, from its side; then you. */
    async dice(theirs, mine) {
      const s = S(), die = T.T.die, z0 = s.it.position.z;
      tween(0.8, (k) => { s.it.position.z = z0 + 0.05 * k; s.it.rotation.x = 0.05 * k; });
      await tween(0.5, (k) => { die.position.lerpVectors(V(-0.06, T.TOP + 0.03, -0.2), V(0.05, 1.02, -0.5), k); });
      A.play("dice2", { gain: 0.4, rate: 0.9 });
      await tween(0.6, (k) => { die.rotation.set(k * 9, k * 13, k * 7); }, (k) => k);
      await T.flight(die, theirs, [0, -0.04], { from: V(0.05, 1.02, -0.5) });
      tween(0.7, (k) => { s.it.position.z = z0 + 0.05 * (1 - k); s.it.rotation.x = 0.05 * (1 - k); });
      await wait(1.1);
      await T.throwDie(mine, { aim: [0, -0.04] });
      await wait(0.7);
      const won = mine > theirs;
      if (!won) { await tween(0.9, (k) => { s.it.position.z = z0 + 0.07 * k; }); await stutter(3); A.play("breath", { gain: 0.3, rate: 0.7, dur: 2, pos: [0, 1.4, -0.9] }); }
      else A.play("woodhit1", { gain: 0.3 });
      await wait(0.4);
      if (!won) s.it.position.z = z0;
    },
  },
};
