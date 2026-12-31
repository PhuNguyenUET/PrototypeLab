// Every set that can stand on the table instead of the board. Each: camera and light, build(data), update(data),
// place(act) for what can be taken hold of, and play for what then happens. Measures are metres, y = 0 is the table.
import * as W from "./world.js";
import * as M from "./minis.js";
import * as Goods from "./goods.js";
import * as A from "./audio.js";
import * as T from "./table.js";
import * as U from "./ui.js";
import * as St from "./stage.js";
import * as Relics from "./relics.js";
import { buttonShape, BUTTONS } from "./things.js";
import { gloss, turn, bend } from "./make.js";
import * as D from "./data.js";
import { MORE } from "./sets2.js";
import { LATER } from "./sets3.js";
import { altar } from "./altar.js";

const { THREE, G, mesh, plain, tween, wait } = W;
const { V, rnd, light, dark, stutter, shake, burst, blood, drip, flame, candle, man, carry, goHome, tremble } = St;
const run = () => T.run();
const S = () => St.S;
export const add = (o, x, z, ry = 0, y = 0) => { o.position.set(x, y, z); o.rotation.y = ry; S().g.add(o); return o; };
export const fig = (name, h, x, z, ry = 0, o = {}) => add(M.figure(name, { h, finish: "stone", base: null, ...o }), x, z, ry);
const happened = (ev, t) => ev.filter((e) => e.t === t);
export const iron = () => plain(0x5a5650, { metalness: 0.8, roughness: 0.38 });
export const wood = () => plain(0x3a2212, { roughness: 0.6 });
export const linen = () => plain(0xb8a98a, { roughness: 0.95 });

/** Cloth lying on the table: a square with a soft uneven hem and folds. */
export function cloth(w, d, color = 0xa99b80, stain = 0) {
  const g = new THREE.PlaneGeometry(w, d, 40, 30).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), e = Math.max(Math.abs(x) / (w / 2), Math.abs(z) / (d / 2));
    p.setY(i, 0.0022 + 0.0022 * Math.sin(x * 31 + z * 17) * Math.sin(z * 23) + (e > 0.96 ? -0.001 : 0));
    if (e > 0.96) { p.setX(i, x * (1 + 0.02 * Math.sin(z * 40))); p.setZ(i, z * (1 + 0.02 * Math.sin(x * 37))); }
  }
  g.computeVertexNormals();
  const tex = W.canvasTex(256, 256, (c) => {
    c.fillStyle = "#fff"; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) { c.fillStyle = `rgba(60,45,25,${Math.random() * 0.07})`; c.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 8, 1); }
    for (let i = 0; i < 5; i++) { const x = Math.random() * 256, y = Math.random() * 256, r = 20 + Math.random() * 40, q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, "rgba(90,60,30,.2)"); q.addColorStop(1, "rgba(90,60,30,0)"); c.fillStyle = q; c.fillRect(0, 0, 256, 256); }
    for (let i = 0; i < stain; i++) { const x = 60 + Math.random() * 136, y = 60 + Math.random() * 136, r = 10 + Math.random() * 26, q = c.createRadialGradient(x, y, r * 0.4, x, y, r); q.addColorStop(0, "rgba(82,14,8,.75)"); q.addColorStop(1, "rgba(82,14,8,0)"); c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  });
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, map: tex, roughness: 0.96, side: THREE.DoubleSide }));
  m.receiveShadow = true;
  return m;
}
/** Of a piece with its neck in the plank: a raised hand or a staff would come through the wood. Leaves it out. Returns the way back. */
function behind(g, neck) {
  const was = [], head = g.userData.head, p = V(0, 0, 0);
  if (!neck) return () => {};
  g.updateWorldMatrix(true, true);
  g.traverse((o) => {
    if (!o.isMesh || !o.geometry.index || !o.geometry.attributes._paint) return;
    for (let q = o; q; q = q.parent) if (q === head) return;
    const c = o.worldToLocal(neck.getWorldPosition(p)).clone(), one = 1 / o.getWorldScale(V(0, 0, 0)).y, at = o.geometry.attributes.position, idx = o.geometry.index, keep = [];
    for (let i = 0; i < idx.count; i += 3) { const t = [0, 1, 2].map((k) => idx.getX(i + k)); if (t.every((v) => at.getY(v) < c.y - (Math.hypot(at.getX(v) - c.x, at.getZ(v) - c.z) < 0.021 * one ? 0 : 0.007 * one))) keep.push(...t); }
    const cut = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(o.geometry.attributes)) cut.setAttribute(k, a);
    cut.setIndex(keep); cut.boundingBox = o.geometry.boundingBox; cut.boundingSphere = o.geometry.boundingSphere;
    was.push([o, o.geometry]); o.geometry = cut;
  });
  return () => { for (const [o, geo] of was) { o.geometry = geo; } };
}
const FALL = 1; // of the blade, in its own measure
/** A dish or cup turned on a wheel. */
export const turned = (pts, mat, seg = 32) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), mat); m.castShadow = m.receiveShadow = true; return m; };
export const plate = (r = 0.045, c = 0xb9ae98) => turned([[0, 0.002], [r * 0.6, 0.002], [r * 0.72, 0.005], [r, 0.009], [r, 0.0105], [r * 0.7, 0.0075], [r * 0.55, 0.0045], [0, 0.0045]], plain(c, { roughness: 0.35, side: THREE.DoubleSide }));
/** Uneven ground: a heap of earth r wide, h high; hole(x, z) takes away. */
export function heap(rx, rz, h, color = 0x2a1d13) {
  const g = new THREE.CircleGeometry(1, 64, 0, Math.PI * 2), pos = [0, 0, 0], idx = [], R0 = 18, N = 56;
  for (let r = 1; r <= R0; r++) for (let a = 0; a < N; a++) pos.push(Math.cos((a / N) * 6.2832) * (r / R0), 0, Math.sin((a / N) * 6.2832) * (r / R0));
  for (let a = 0; a < N; a++) idx.push(0, 1 + ((a + 1) % N), 1 + a);
  for (let r = 0; r < R0 - 1; r++) for (let a = 0; a < N; a++) { const i = 1 + r * N + a, j = 1 + r * N + ((a + 1) % N); idx.push(i, j, i + N, j, j + N, i + N); }
  g.deleteAttribute("uv"); g.deleteAttribute("normal");
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const base = pos.slice(), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true }));
  const n = (x, z) => Math.sin(x * 9 + z * 4) * Math.sin(z * 11 - x * 3) * 0.5 + Math.sin(x * 23 + 2) * Math.sin(z * 27) * 0.28 + Math.sin(x * 51) * Math.sin(z * 47 + 1) * 0.16;
  m.castShadow = m.receiveShadow = true;
  /** pit 0..1 digs the middle out; lift raises the whole. */
  m.userData.shape = (pit = 0, lift = 1) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3], z = base[i * 3 + 2], r = Math.hypot(x, z), k = Math.max(0, 1 - r ** 2.4);
      const y = h * lift * (k * 0.95 + n(x, z) * 0.17 * Math.min(1, k * 4)) - h * 1.35 * pit * Math.max(0, 1 - (r / 0.55) ** 2) + h * 0.5 * pit * Math.exp(-(((r - 0.68) / 0.13) ** 2));
      p.setXYZ(i, x * rx * (1 + 0.05 * n(z, x)), Math.max(0.0004 + (k === 0 ? 0 : 0.0006), y), z * rz * (1 + 0.05 * n(x + 3, z)));
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
  };
  m.userData.shape();
  return m;
}
/** The piece on the set, whatever it is called there. */
export const place = (id, x, z, o) => carry(man(id).g, V(x, o?.y || 0, z), o);
/** Cards, buttons, heads that come out of somewhere. */
/** What a skill mostly does, as the colour of its wax. */
const seal = (id) => { const o = D.SKILLS[id]?.ops || []; return o.some((x) => x.heal !== undefined || x.drain) ? 0x4d6b3a : o.some((x) => x.dmg !== undefined) ? 0x7c1d12 : o.some((x) => x.guard !== undefined) ? 0x2f4f66 : 0x5b3a6b; };
export function gift(kind, y = 0.02, id = null) {
  if (id && (kind === "keepsake" || kind === "item")) { const g = new THREE.Group(), o = Relics.model(id); o.scale.multiplyScalar(1.35); g.add(o); return g; }
  if (kind === "head") return M.looseHead("dollhead", { h: 0.05, finish: "paint" });
  const g = new THREE.Group();
  if (kind === "buttons") for (let i = 0; i < 12; i++) { const b = mesh(buttonShape(), gloss(BUTTONS[i % BUTTONS.length]), rnd(-0.035, 0.035), 0.0005 + i * 0.0014, rnd(-0.03, 0.03)); b.rotation.set(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3)); g.add(b); }
  else if (kind === "skill") {
    // a sheet rolled up, tied, and sealed
    const N = 150, geo = new THREE.PlaneGeometry(1, 0.082, N, 24), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getX(i) + 0.5, a = t * 15.5, r = 0.0042 + 0.0048 * t, z = p.getY(i); p.setXYZ(i, z + 0.0012 * Math.sin(a * 0.7), 0.0092 + Math.sin(a) * r * (1 + 0.05 * Math.sin(z * 90)), Math.cos(a) * r); }
    geo.computeVertexNormals();
    const c = seal(id), wax = bend(new THREE.SphereGeometry(0.0062, 40, 24), (v) => { const a = Math.atan2(v.z, v.x); v.y *= 0.34; const k = 1 + 0.09 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7); v.x *= k; v.z *= k; if (v.y > 0 && Math.hypot(v.x, v.z) < 0.0042) v.y = 0.0013 + 0.0003 * Math.cos(a * 6); });
    g.add(mesh(geo, plain(0xc9b78c, { roughness: 0.92, side: THREE.DoubleSide }), 0, 0, 0));
    for (const x of [-0.0016, 0.0016]) g.add(mesh(new THREE.TorusGeometry(0.0095, 0.0009, 12, 60).rotateY(Math.PI / 2), plain(c, { roughness: 0.9 }), x, 0.0092, 0));
    g.add(mesh(wax, gloss(c, { roughness: 0.4 }), 0, 0.0192, 0));
  }
  else if (kind === "carve") { const k = W.model("ornate_medieval_dagger", { max: 0.1 }); k.rotation.x = Math.PI / 2; k.position.set(0, 0.008, -0.05); g.add(k); }
  else {
    // something tied up in a handkerchief
    const cloth = bend(turn([[0, 0], [0.018, 0], [0.027, 0.004], [0.0305, 0.012], [0.028, 0.021], [0.019, 0.029], [0.008, 0.0345], [0.0056, 0.0375], [0.0075, 0.0415], [0.014, 0.049], [0.019, 0.0525], [0.0178, 0.0528], [0.007, 0.0425], [0, 0.0405]], { round: true, seg: 120 }), (v) => {
      const a = Math.atan2(v.z, v.x), t = Math.max(0, Math.min(1, (v.y - 0.012) / 0.024)), k = 1 + (0.045 * Math.sin(a * 5 + 0.6) + 0.03 * Math.sin(a * 11)) * (0.4 + t) + (v.y > 0.036 ? 0.32 * Math.sin(a * 4) + 0.12 * Math.sin(a * 9 + 1) : 0);
      v.x *= k; v.z *= k; if (v.y > 0.045) v.y += 0.006 * Math.sin(a * 4);
    });
    g.add(mesh(cloth, plain(0x7d6f58, { roughness: 1, side: THREE.DoubleSide }), 0, 0, 0), mesh(new THREE.TorusGeometry(0.0066, 0.0013, 14, 60).rotateX(Math.PI / 2), plain(0x5a1a12), 0, 0.037, 0), mesh(new THREE.TorusGeometry(0.0067, 0.0012, 14, 60).rotateX(Math.PI / 2), plain(0x5a1a12), 0, 0.0392, 0));
  }
  return g;
}

/** What is taken from the body. The rest of what the tray asks for isn't. */
const FLESH = new Set(["tooth", "eye", "finger"]);
export const SETS = {
  // ------------------------------------------------ the fire
  camp: {
    cam: { pos: [0, 1.38, 1.0], look: [0, 0.82, -0.01], fov: 36 }, lamp: 0.07, glow: 2.3, color: 0xff7a2c, at: [0, 0.19, -0.06], flick: 1,
    build() {
      const s = S(), n = ["lady", "cat", "saint", "highlander", "owl", "flagman", "lioness"], act = run().act;
      s.ring = [];
      // the table has gone dark and sandy; there is ash where the varnish was
      const ash = heap(0.31, 0.29, 0.012, 0x1c1511); add(ash, 0, -0.07);
      s.fire = add(M.prop("campfire", { h: 0.085, tint: 0x6b4d38 }), 0, -0.07);
      s.flames = [[0, 0, 0.13], [-0.025, 0.012, 0.09], [0.028, 0.006, 0.1], [0.004, 0.03, 0.075], [-0.006, -0.025, 0.085]].map(([x, z, h]) => { const f = flame(x, 0.022, z - 0.07, h, 0.72); s.g.add(f); return f; });
      // those who sit there. Six places, and one that is empty
      [2.2, 1.45, 0.72, -0.72, -1.45, -2.2].forEach((a, i) => {
        const x = Math.sin(a) * 0.27, z = -0.07 + Math.cos(a) * 0.225, name = n[(i + act * 2) % n.length];
        add(M.figure("stump", { h: 0.02, finish: "oak", base: null }), x, z, a);
        const f = M.figure(name, { h: name === "cat" || name === "owl" || name === "lioness" ? 0.12 : 0.165, finish: "stone", base: null, tint: 0xd8cdbc });
        const yaw = Math.atan2(-x, -0.07 - z);
        add(f, x, z, yaw, 0.018);
        s.ring.push({ f, yaw });
      });
      s.seat = add(M.figure("stump", { h: 0.02, finish: "oak", base: null }), 0, 0.15);
      s.stone = add(mesh(new THREE.BoxGeometry(0.085, 0.014, 0.03), plain(0x55524c, { roughness: 0.9 })), 0.33, 0.12, 0.5, 0.007);
      const knife = W.model("ornate_medieval_dagger", { max: 0.14 }); knife.rotation.set(Math.PI / 2, 0, 0.9); knife.position.set(0.3, 0.021, 0.08); s.g.add(knife);
      s.offs.push(W.onFrame((dt) => {
        if (Math.random() < dt * 5 && !G.reducedFlicker) {
          const e = mesh(new THREE.SphereGeometry(0.0014, 5, 4), new THREE.MeshBasicMaterial({ color: 0xffa040 }), rnd(-0.03, 0.03), 0.05, -0.07 + rnd(-0.03, 0.03), false), x = e.position.x, z = e.position.z, q = rnd(0, 6);
          s.g.add(e);
          tween(rnd(0.8, 1.7), (k) => { e.position.set(x + Math.sin(k * 7 + q) * 0.02, 0.05 + k * 0.3, z); e.scale.setScalar(1 - k); }, (k) => k).then(() => e.removeFromParent());
        }
      }));
      A.fire(true);
    },
    end() { A.fire(false);
    },
    spots: { rest: { at: [0, 0.17, -0.07], r: 0.1, h: 0.13 }, sharpen: { at: [0.33, 0.05, 0.12], r: 0.06, h: 0.04 }, warm: { at: [0, 0.055, 0.15], r: 0.05, h: 0.03 }, swap: { at: [-0.33, 0.05, 0.14], r: 0.06, h: 0.04 } },
    /** Every head round the fire turns to it. */
    async regard(x, z, dur = 1.4) {
      const list = S().ring.map((q) => { const a = q.f.rotation.y; let b = x === null ? q.yaw : Math.atan2(x - q.f.position.x, z - q.f.position.z); b = a + Math.atan2(Math.sin(b - a), Math.cos(b - a)); return [q.f, a, b]; });
      A.play("creak", { gain: 0.1, rate: 0.6 });
      await tween(dur, (k) => { for (const [f, a, b] of list) f.rotation.y = a + (b - a) * k; });
    },
    async warm(pid, taken) {
      const s = S(), m = man(pid);
      m.g.userData.glow(0);
      await place(pid, 0, 0.15, { y: 0.019, turn: Math.PI });
      s.seated = pid;
      St.view(2.4, { pos: [0, 1.22, 0.72], look: [0, 0.85, -0.02], fov: 40 });
      await this.regard(0, 0.15);
      A.play("ghostly", { gain: 0.07, rate: 0.6, dur: 3 });
      if (!taken) {
        await tween(1.6, (k) => { m.g.userData.glow(0xff7020, 0.9 * Math.sin(k * Math.PI)); for (const [i, f] of s.flames.entries()) f.scale.y = (0.13 - i * 0.012) * (1 + 0.35 * Math.sin(k * Math.PI)); });
        await wait(0.3);
        this.regard(null);
      } else {
        // the fire goes down to nothing, and there is the sound of a meal
        await wait(0.5);
        tween(0.9, (k) => s.flames.forEach((f) => f.userData.set(1 - 0.9 * k)));
        await dark(2.1, async () => {
          await wait(0.35);
          A.play("break1", { gain: 0.35, rate: 0.75, delay: 0.8 });
          m.g.visible = false;
          s.ring.forEach((q) => { q.f.position.x *= 0.86; q.f.position.z = -0.07 + (q.f.position.z + 0.07) * 0.86; q.f.rotation.y = q.yaw; });
          s.flames.forEach((f) => f.userData.set(1));
        });
        burst(V(0, 0.03, 0.15), { n: 6, color: 0x2a1c12, spread: 0.05 });
        s.men.delete(pid);
        m.g.removeFromParent();
        await wait(0.6);
      }
      St.view(1.2);
    },
    /** They all get up at once. */
    async swap() {
      const l = [...S().men.values()];
      await Promise.all(l.map((m, i) => carry(m.g, l[(i + 1) % l.length].home.clone(), { dur: 0.7, high: 0.05 + 0.02 * i })));
      await wait(0.4);
    },
    async rest() {
      const s = S();
      await tween(1.2, (k) => s.flames.forEach((f) => f.userData.set(1 - 0.55 * k)));
      await dark(1.1, () => { s.ring.forEach((q, i) => { q.f.rotation.y = q.yaw + (i % 2 ? 0.25 : -0.18); }); const a = [...s.men.values()][0]; if (a) { a.g.position.set(0.05, 0, 0.21); a.g.rotation.y = Math.PI; } A.play("breath", { gain: 0.12, rate: 0.8, dur: 3 }); }, { out: 0.9, back: 1.4 });
    },
    async sharpen(pid) {
      await place(pid, 0.27, 0.17, { turn: 0.6 });
      for (let i = 0; i < 4; i++) { A.play("metal2", { gain: 0.16, rate: 0.7 + i * 0.03, low: 2000 }); burst(V(0.31, 0.03, 0.13), { n: 5, color: 0xffb060, size: 0.0024, spread: 0.07, up: 0.05, life: 0.35, stay: 0 }); await wait(0.34); }
      tremble(man(pid).g);
      await goHome(pid);
    },
  },

  // ------------------------------------------------ the blade
  saw: {
    cam: { pos: [0.27, 1.3, 1.02], look: [0.0, 0.95, 0.0], fov: 38 }, lamp: 0.55, glow: 1.6, color: 0xc4d2ee, at: [0.36, 0.5, 0.34], flick: 0,
    build() {
      const s = S();
      add(cloth(0.36, 0.3, 0x9a8c74, 3), 0.0, 0.1);
      s.rig = add(Goods.good("guillotine", { h: 0.52 }), 0, -0.187); // the posts stand at -0.1, the bench behind them
      const iron = []; s.rig.traverse((o) => { if (o.isMesh) iron.push(o); });
      s.blade = iron[1]; // it hangs a little below the beam
      s.blade.position.y = -0.14;
      s.bladeY = s.blade.position.y;
      s.basket = add(turned([[0.036, 0.0], [0.045, 0.02], [0.05, 0.045], [0.052, 0.046], [0.046, 0.02], [0.034, 0.004], [0, 0.004]], plain(0x6a4a28, { roughness: 0.95, side: THREE.DoubleSide })), 0, 0.045);
      const hay = heap(0.036, 0.036, 0.022, 0x7a6432); add(hay, 0, 0.045, 0, 0.012);

      s.loose = [];
      this.heads();
    },
    /** The heads that lie about: everything in run.heads, on the left. */
    heads() {
      const s = S();
      for (const h of s.loose) h.g.removeFromParent();
      s.loose = run().heads.map((id, i) => ({ id, g: add(M.looseHead(id, { h: 0.056, finish: D.HEADS[id] ? "paint" : "oak" }), -0.3 - 0.02 * (i % 2) + Math.floor(i / 4) * 0.09, 0.2 - (i % 4) * 0.095, 0.5) }));
    },
    /** Lays a piece on the bed, neck under the blade. */
    async lay(pid, now) {
      const m = man(pid), g = m.g, neck = g.userData.neck, a = g.position.clone(), q0 = g.quaternion.clone();
      g.rotation.set(0, 0, 0);
      g.updateWorldMatrix(true, true);
      const n = neck ? neck.getWorldPosition(V(0, 0, 0)).y - (T.TOP + g.position.y) : 0.095;
      const to = V(0, 0.1405, -0.096 - n), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
      await tween(now ? 0 : 1.3, (k) => { g.position.lerpVectors(a, to, k); g.position.y += Math.sin(k * Math.PI) * 0.12; g.quaternion.copy(q0).slerp(q1, k); });
      m.whole = behind(g, neck);
      if (now) return m;
      A.clack(undefined, 0.45);
      A.play("lock", { gain: 0.3, rate: 0.7, delay: 0.15 });
      // the others would rather not see it
      for (const [id, o] of S().men) if (id !== pid) { const r0 = o.g.rotation.y; tween(1.6 + rnd(0, 0.8), (k) => { o.g.rotation.y = r0 + (Math.PI * (o.home.x < 0 ? -0.8 : 0.8) - r0) * k; }); }
      return m;
    },
    async unlay(pid) {
      const m = man(pid), g = m.g, a = g.position.clone(), q0 = g.quaternion.clone(), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.4, 0));
      m.whole?.();
      St.view(0.8);
      this.faces();
      await tween(0.8, (k) => { g.position.lerpVectors(a, m.home, k); g.position.y += Math.sin(k * Math.PI) * 0.12; g.quaternion.copy(q0).slerp(q1, k); });
      g.rotation.set(0, 0.4, 0);
      A.clack(undefined, 0.3);
    },
    /** The others look round again. */
    faces() { for (const o of S().men.values()) if (o.g.parent && Math.abs(o.g.rotation.y) > 1) { const r0 = o.g.rotation.y; tween(1.2, (k) => { o.g.rotation.y = r0 + ((o.home.x > 0.01 ? -0.4 : 0.4) - r0) * k; }); } },
    /** Down to the neck, and most of the light goes. */
    close() { St.view(1.6, { pos: [0.13, 1.1, 0.5], look: [0, 0.995, -0.08], fov: 34 }); light({ lamp: 0.2, glow: 1.5 }, 1.4); },
    /** The rope: the blade goes up by jerks. */
    haul(k, down, pid) {
      const s = S(), step = Math.floor(k * 9);
      s.blade.position.y = s.bladeY - 0.03 + 0.16 * (step + Math.min(1, (k * 9 - step) * 2.2)) / 9 + (down ? Math.sin(G.time * 47) * 0.002 : 0);
      if (step > (s.notch ?? 0)) { A.play("squeak" + (1 + (step % 2)), { gain: 0.2 + k * 0.12, rate: 0.62 + k * 0.2, dur: 0.4 }); A.play("tick2", { gain: 0.4, rate: 0.7 }); }
      s.notch = step;
      if (G.time > (s.beat || 0)) { s.beat = G.time + 1.05 - k * 0.5; A.play("heart", { gain: 0.25 + k * 0.45, rate: 0.9 }); }
      const g = man(pid).g;
      g.rotation.z = k > 0.35 ? Math.sin(G.time * 39) * 0.012 * k : 0;
      W.lights.glow = 1.5 - 0.4 * k;
    },
    async unhaul() { const s = S(), y = s.blade.position.y; s.notch = 0; A.play("squeak1", { gain: 0.2, rate: 0.6 }); light({ lamp: 0.55, glow: 1.6 }, 0.8); await tween(0.5, (k) => { s.blade.position.y = y + (s.bladeY - y) * k; }); },
    /** The blade. Black, and the sound of it; then nothing at all; then what it knew leaves it. lost: skills. */
    async fall(pid, lost) {
      const s = S(), m = man(pid), g = m.g, down = s.bladeY - FALL, top_ = s.blade.position.y, b = W.uniforms().black;
      A.music(null, { out: 0.12 });
      await wait(0.55);
      A.play("lock", { gain: 0.5, rate: 0.6 });
      A.play("metal2", { gain: 0.55, rate: 0.62 });
      await tween(0.2, (k) => { s.blade.position.y = top_ - (top_ - down) * k; }, (k) => k * k);
      b.value = 1;
      A.play("woodhit7", { gain: 0.9, rate: 0.5 }); A.play("gong", { gain: 0.1, rate: 0.35, dur: 3.5 }); A.play("crack1", { gain: 0.4, rate: 0.7 });
      const head = g.userData.head;
      if (head) {
        S().g.attach(head);
        g.position.z -= 0.018; // what is left of it lies behind the blade
        head.position.set(0, 0.052, 0.045);
        head.rotation.set(2.1, 0.2, 0.5);
        A.play("woodhit3", { gain: 0.34, rate: 0.6, delay: 0.42 }); A.play("woodhit2", { gain: 0.18, rate: 0.6, delay: 0.62 });
      }
      m.fallen = head;
      m.head = "bare";
      g.rotation.z = 0;
      blood(0.01, -0.02, 0.05, { dur: 2.6 });
      // held in the dark a breath longer than is comfortable
      await wait(1.25);
      shake(1.6, 0.5);
      St.view(0, { pos: [0.1, 1.02, 0.42], look: [0.0, 0.865, -0.01], fov: 27 });
      St.view(2.9, { pos: [0.06, 1.05, 0.46], look: [0.0, 0.87, 0.0], fov: 27 });
      light({ lamp: 0.1, glow: 1.1 }, 0.1);
      tween(0.9, (k) => { b.value = 1 - k; });
      drip(V(0, 0.135, -0.055), 2, 0.8);
      if (head) tween(2.2, (k) => { head.rotation.z = 0.5 + 0.22 * Math.sin(k * 5) * (1 - k); });
      await wait(1);
      for (const x of lost) {
        const n = U.el("s", "", x.name);
        U.floater(S().g.localToWorld(V(rnd(-0.02, 0.02), 0.1, 0.05)), [U.ico(x.icon), n], "lost");
        A.play("breath", { gain: 0.16, rate: 1.5, dur: 0.7 });
        await wait(0.55);
      }
      U.line(D.SAW_TEXT.gone, { cls: "verse", hold: 2.4 });
      await wait(1.5);
      A.play("squeak2", { gain: 0.14, rate: 0.6 });
      tween(1.6, (k) => { s.blade.position.y = down + (s.bladeY - down) * k; });
    },
    /** Out of the dark in front of the frame: heads on blocks, each turned to you. Returns where each can be taken hold of. */
    async offer(list, pid) {
      const s = S(), n = list.length, gap = Math.min(0.15, 0.6 / n);
      s.blade.position.y = Math.max(s.blade.position.y, s.bladeY - FALL);
      s.notch = 0;
      await light({ lamp: 0, glow: 0.12 }, 0.6);
      s.stands = [];
      const out = list.map((o, i) => {
        const id = o.head === "own" ? pid : o.head, x = (i - (n - 1) / 2) * gap, z = 0.165;
        // one out of the case is set down among the others
        if (o.loose) { const h = s.loose.find((q) => q.id === id && !q.used); if (h) { h.used = true; h.g.visible = false; } }
        const block = add(M.figure("stump", { h: 0.026, finish: "ebony", base: null }), x, z), h = add(M.looseHead(id, { h: 0.07, finish: D.HEADS[id] ? "paint" : "oak" }), x, z, 0, 0.025);
        h.rotation.y = Math.PI + rnd(-0.4, 0.4);
        s.stands[i] = { h, block };
        return { at: [x, 0.112, z], r: Math.min(0.045, gap * 0.48), h: 0.11, glow: h.userData.glow };
      });
      A.play("wooden_01", { gain: 0.25, rate: 0.5 }); A.play("wooden_03", { gain: 0.25, rate: 0.55, delay: 0.24 }); A.play("wooden_02", { gain: 0.25, rate: 0.5, delay: 0.5 });
      St.view(0.05, { pos: [0.02, 1.15, 0.64], look: [0, 0.878, 0.13], fov: 27 + Math.max(0, n - 3) * 5 });
      await wait(0.75);
      await light({ lamp: 0.3, glow: 1.5 }, 0.9);
      // one after the other they turn round
      for (const [i, q] of s.stands.entries()) if (q.block) { const r0 = q.h.rotation.y; A.play("creak", { gain: 0.16, rate: 1.2 - 0.12 * i, dur: 0.9 }); tween(0.9, (k) => { q.h.rotation.y = r0 * (1 - k) - q.h.position.x * 1.2 * k; }); await wait(0.34); }
      await wait(0.5);
      return out;
    },
    /** The chosen one is carried over and driven on; the piece stands up again and looks at you. gains: what it can do now. */
    async raise(pid, i, gains) {
      const s = S(), m = man(pid), g = m.g, head = run().pieces[pid].head, took = s.stands[i];
      // the others are let go of in the dark
      s.stands.forEach((q, j) => { if (j !== i && q.block) { const y = q.h.position.y; tween(0.7, (k) => { q.h.position.y = y - 0.14 * k; q.block.position.y = -0.07 * k; if (k >= 1) { q.h.removeFromParent(); q.block.removeFromParent(); } }); } });
      m.fallen?.removeFromParent();
      const n = M.figure(pid, { h: 0.112, finish: "oak", head }), a = g.position.clone(), q0 = g.quaternion.clone(), to = V(0.0, 0, 0.1), q1 = new THREE.Quaternion();
      n.position.copy(a); n.quaternion.copy(q0);
      const nh = n.userData.head;
      if (nh) nh.visible = false;
      s.g.add(n);
      g.removeFromParent();
      Object.assign(m, { g: n, head, fallen: null });
      const h = took.h, from = h.position.clone(), r0 = h.rotation.y, over = V(0, 0.2, 0.1);
      St.view(1.5, { pos: [0.1, 1.06, 0.5], look: [0, 0.865, 0.09], fov: 27 });
      if (took.block) tween(0.7, (k) => { took.block.position.y = -0.07 * k; if (k >= 1) took.block.removeFromParent(); });
      await Promise.all([
        tween(1.05, (k) => { n.position.lerpVectors(a, to, k); n.position.y += Math.sin(k * Math.PI) * 0.1; n.quaternion.copy(q0).slerp(q1, k); }),
        tween(1.05, (k) => { h.position.lerpVectors(from, over, k); h.position.z += Math.sin(k * Math.PI) * 0.05; h.rotation.y = r0 * (1 - k); }),
      ]);
      A.clack(undefined, 0.4);
      await wait(0.25);
      n.updateWorldMatrix(true, true);
      const seat = nh ? s.g.worldToLocal(nh.getWorldPosition(V(0, 0, 0))) : V(0, 0.09, 0.1);
      A.play("creak", { gain: 0.2, rate: 1.1 });
      await tween(0.8, (k) => { h.position.lerpVectors(over, seat, k); h.rotation.y = -2.4 * k; });
      h.removeFromParent();
      if (nh) nh.visible = true;
      const y = nh?.position.y || 0;
      // three nails
      for (let k = 0; k < 3; k++) {
        A.play("hammer" + (1 + k), { gain: 0.55 + 0.1 * k, rate: 0.85 });
        if (nh) { nh.position.y = y + 0.1 - 0.05 * k; nh.rotation.y = -2.4 + 0.5 * k; }
        shake(0.7 + 0.35 * k, 0.22); tremble(n, 1.3, 0.3);

        await wait(0.42 + 0.1 * k);
      }
      await wait(0.6);
      // it turns its new head and finds you
      A.play("creak", { gain: 0.24, rate: 0.7 });
      if (nh) await tween(1.5, (k) => { nh.rotation.y = -1.4 * (1 - k) + 0.12 * k; nh.position.y = y; });
      n.userData.glow?.(0xffa850, 0.5);
      A.play("toll", { gain: 0.1 });
      for (const [j, x] of gains.entries()) { U.floater(s.g.localToWorld(V(0.05, 0.13 - 0.018 * j, 0.1)), x, "name"); await wait(0.42); }
      await wait(0.6);
      n.userData.glow?.(0, 0);
      St.view(1.2);
      this.faces();
      await light({ lamp: 0.55, glow: 1.6 }, 0.8);
      n.rotation.set(0, 0.25, 0);
    },
  },

  circle: altar,

  // ------------------------------------------------ the tray
  tray: {
    cam: { pos: [0, 1.46, 0.98], look: [0, 0.85, 0.02], fov: 35 }, lamp: 0.42, glow: 1.0, color: 0xe8efff, at: [0.05, 0.5, 0.06], flick: 0,
    build(d) {
      const s = S();
      s.doc = fig("doctor", 0.36, 0, -0.24, 0, { finish: "paint", tint: 0x8a8278 });
      add(cloth(0.62, 0.34, 0xb8ae9a, 1), 0, 0.03);
      const steel = plain(0x8d8f90, { metalness: 0.9, roughness: 0.3 });
      s.tray = new THREE.Group();
      s.tray.add(mesh(new THREE.BoxGeometry(0.5, 0.004, 0.22), steel, 0, 0.006, 0));
      for (const [w, d2, x, z] of [[0.508, 0.005, 0, 0.11], [0.508, 0.005, 0, -0.11], [0.005, 0.22, 0.252, 0], [0.005, 0.22, -0.252, 0]]) s.tray.add(mesh(new THREE.BoxGeometry(w, 0.013, d2), steel, x, 0.0105, z));
      add(s.tray, 0, 0.02);
      s.tools = d.tools.map((id, i) => { const g = this.tool(id); add(g, -0.155 + i * 0.105, 0.02, 0, 0.0085); return { id, g }; });
      s.scalpel = add(this.lie("scalpel", 0.12), 0.155, 0.025, 0, 0.0085);
      s.other = add(this.lie("snips", 0.1), 0.218, 0.025, 0.08, 0.0085);
    },
    lie(part, h) { const g = new THREE.Group(), p = M.prop("instruments", { h, only: part, finish: "iron" }); p.rotation.x = -Math.PI / 2; p.position.set(0, 0.0035, h * 0.42); g.add(p); g.userData.glow = p.userData.glow; return g; },
    /** What each part of you is taken with. */
    tool(id) {
      if (id === "finger") return this.lie("snips", 0.13);
      if (id === "shadow") return this.lie("shears", 0.13);
      const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0x9a9890, metalness: 0.85, roughness: 0.28 });
      if (id === "tooth") { const p = M.prop("ironpliers", { h: 0.058, finish: "iron" }); g.add(p); g.userData.glow = p.userData.glow; return g; }
      if (id === "eye") {
        const bowl = mesh(new THREE.SphereGeometry(0.017, 24, 12, 0, 6.2832, Math.PI / 2, Math.PI / 2), steel, 0, 0.011, -0.042); bowl.scale.set(0.85, 0.55, 1.2); steel.side = THREE.DoubleSide;
        const h = mesh(new THREE.CylinderGeometry(0.0022, 0.0034, 0.085, 10), steel, 0, 0.011, 0.02); h.rotation.x = Math.PI / 2; g.add(bowl, h);
      } else if (id === "voice") {
        const n = mesh(new THREE.CylinderGeometry(0.0016, 0.0003, 0.085, 8), steel, 0, 0.003, 0); n.rotation.x = Math.PI / 2;
        const c = new THREE.CatmullRomCurve3([V(0, 0.003, 0.04), V(0.012, 0.004, 0.052), V(0.024, 0.003, 0.03), V(0.012, 0.004, 0.004), V(0.026, 0.003, -0.02), V(0.014, 0.003, -0.04)]);
        g.add(n, mesh(new THREE.TubeGeometry(c, 50, 0.0011, 6), plain(0x6a0f0a), 0, 0, 0));
      } else if (id === "name") {
        const h = mesh(new THREE.CylinderGeometry(0.0036, 0.0028, 0.09, 12), plain(0x1a0f0a, { roughness: 0.3 }), 0, 0.004, 0.018), n = mesh(new THREE.ConeGeometry(0.0038, 0.024, 10), steel, 0, 0.004, -0.038); h.rotation.x = Math.PI / 2; n.rotation.x = -Math.PI / 2; g.add(h, n);
      } else { const p = W.model("standing_picture_frame_01", { h: 0.085 }); p.rotation.x = -Math.PI / 2; p.position.z = 0.045; g.add(p); }
      g.userData.glow = (hex, k) => steel.emissive.set(hex).multiplyScalar(k * 0.25);
      return g;
    },
    place(a) { return a.do === "take" ? { at: [-0.155 + a.i * 0.105, 0.03, 0.0 - (a.i % 2 ? 0.02 : 0)], r: 0.045, h: 0.03, glow: S().tools[a.i].g.userData.glow } : a.do === "open" ? { at: [0.222, 0.03, -0.02], r: 0.03, h: 0.03, glow: S().other.userData.glow } : { at: [0.155, 0.03, 0.06], r: 0.03, h: 0.03, below: true, glow: S().scalpel.userData.glow }; },
    /** The same table, the other way round: something is taken out first. */
    async open(act) {
      const s = S(), o = s.other, p = o.position.clone();
      const own = s.scalpel; s.scalpel = o; // the work is done with this one
      await this.cut(act);
      s.scalpel = own; o.position.copy(p);
    },
    /** Quick, and mostly in the dark. What is of the body is taken; what isn't only stops being yours. */
    async take(act) {
      const { id, g } = S().tools[act.i];
      await (FLESH.has(id) ? this.pulled(id, g) : this.parted(id, g));
      await wait(0.5);
    },
    async pulled(id, g) {
      const b = W.uniforms().black, a = g.position.clone(), eye = S().g.worldToLocal(W.rig.pos.clone()).add(V(id === "eye" ? -0.012 : 0, -0.05, -0.16)), mid = V(0, 0.22, 0.1);
      A.play("wooden_02", { gain: 0.2, rate: 0.7 });
      await tween(0.45, (k) => { g.position.lerpVectors(a, mid, k); g.rotation.x = 0.7 * k; });
      await tween(0.42, (k) => { g.position.lerpVectors(mid, eye, k * k); g.rotation.x = 0.7 + 0.4 * k; b.value = Math.max(0, k * 3 - 2); }, (k) => k);
      b.value = 1;
      A.play(id === "tooth" ? "crack2" : id === "eye" ? "wooden_03" : "lock", { gain: 0.4, rate: 0.65 });
      g.visible = false;
      add(this.taken(id), -0.02, 0.04, 0.3, 0.0095); // small and clean, on the tray
      St.view(0, { pos: [0, 1.26, 0.6], look: [0, 0.8, 0.03], fov: 38 });
      await wait(0.6);
      await tween(0.7, (k) => { b.value = 1 - k; });
    },
    async parted(id, g) {
      const it = this.taken(id), a = g.position.clone(), up = V(0, 0.17, 0.11), rest = V(-0.02, 0.0095, 0.04), b = W.uniforms().black;
      St.view(1, { pos: [0, 1.26, 0.6], look: [0, 0.83, 0.05], fov: 38 });
      if (id === "shadow") { // the lamp goes out, and when it is back there is one thing more on the tray
        A.play("switch", { gain: 0.3, rate: 0.6 });
        await tween(0.35, (k) => { b.value = k; });
        g.visible = false; add(it, rest.x, rest.z, 0.3, rest.y);
        await wait(0.7);
        await tween(0.8, (k) => { b.value = 1 - k; });
        return;
      }
      g.visible = false;
      add(it, a.x, a.z, 0, a.y);
      const lift = (k) => { it.position.lerpVectors(a, up, k); it.rotation.set(id === "voice" ? 0.15 * k : 0.95 * k, 0, 0); };
      if (id === "day") { // for a moment it is that afternoon again, and then you couldn't say which
        light({ lamp: 1, glow: 2.4 }, 0.9);
        A.play("birds", { gain: 0.1, dur: 2.4, low: 5000 });
        await tween(0.9, lift);
        await wait(1);
        light({ lamp: 0.3, glow: 0.5 }, 1.1);
        await tween(1.1, (k) => { it.traverse((o) => { if (o.isMesh) { o.userData.own ??= (o.material = o.material.clone()).color.clone(); o.material.color.copy(o.userData.own).multiplyScalar(1 - 0.72 * k); } }); });
      } else if (id === "voice") { // and nothing makes a sound
        A.numb(1.9);
        await tween(0.7, lift);
        await wait(1.2);
        A.play("wooden_01", { gain: 0.25, rate: 0.6 });
      } else { // one line, through your name
        await tween(0.7, lift);
        A.play("paper2", { gain: 0.3, rate: 0.6 });
        const line = mesh(new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color: 0x0c0806 }), -0.032, 0.012, 0.002, false);
        line.rotation.x = -Math.PI / 2; it.add(line);
        await tween(0.5, (k) => { line.scale.set(0.064 * k + 1e-4, 0.0022, 1); });
        await wait(0.4);
      }
      const p = it.position.clone(), r = it.rotation.x;
      await tween(0.7, (k) => { it.position.lerpVectors(p, rest, k); it.rotation.x = r * (1 - k); it.rotation.y = 0.3 * k; });
      A.play("wooden_02", { gain: 0.14, rate: 0.8 });
      light({ lamp: 0.42, glow: 1 }, 0.8);
    },
    taken(id) {
      const g = new THREE.Group();
      if (Relics.has(id)) {
        // lifelike, and a little larger than life so that it reads across the table
        const it = Relics.model(id);
        it.scale.setScalar(id === "voice" ? 1.25 : 1.5);
        if (id === "tooth") { it.rotation.z = 1.25; it.position.set(0.02, 0.012, 0); }
        if (id === "eye") it.rotation.set(-0.25, -0.2, 0);
        if (id === "finger") it.rotation.y = 0.75 + Math.PI; // the nail towards you, not where it was
        g.add(it);
        if (it.userData.update) S().offs.push(W.onFrame(() => it.userData.update(G.time)));
        if (FLESH.has(id)) blood(it.position.x, 0.004, 0.016, { y: 0.0006, parent: g, dur: 0 });
        return g;
      }
      if (id === "shadow") { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.1), new THREE.MeshBasicMaterial({ map: W.canvasTex(64, 128, (x) => { x.filter = "blur(2px)"; x.fillStyle = "#000"; x.beginPath(); x.arc(32, 26, 13, 0, 7); x.fill(); x.beginPath(); x.moveTo(8, 126); x.quadraticCurveTo(12, 42, 32, 42); x.quadraticCurveTo(52, 42, 56, 126); x.fill(); }), transparent: true })); m.rotation.x = -Math.PI / 2; m.position.y = 0.001; g.add(m); }
      else { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.045), new THREE.MeshStandardMaterial({ map: W.canvasTex(140, 90, (x) => { x.fillStyle = "#c9b993"; x.fillRect(0, 0, 140, 90); if (id === "name") { x.fillStyle = "#c9b993"; x.fillRect(0, 0, 140, 90); x.strokeStyle = "#3b0d08"; x.lineWidth = 2; x.beginPath(); x.moveTo(14, 58); x.lineTo(126, 58); x.stroke(); x.lineWidth = 14; x.beginPath(); x.moveTo(20, 44); x.lineTo(118, 40); x.stroke(); } else { x.fillStyle = "#8a7a58"; x.fillRect(6, 6, 128, 78); x.fillStyle = "#e8dcb8"; for (const a of [36, 62, 88, 108]) { x.beginPath(); x.arc(a, 40, 8, 0, 7); x.fill(); x.fillRect(a - 9, 48, 18, 30); } x.fillStyle = "#1a0f0a"; x.fillRect(80, 30, 18, 20); } }), roughness: 0.9 })); p.rotation.x = -Math.PI / 2; p.position.y = 0.0015; g.add(p); }
      return g;
    },
    async cut({ pid }) {
      const s = S(), m = man(pid), k0 = s.scalpel.position.clone();
      const a = m.g.position.clone(), q0 = m.g.quaternion.clone(), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, -Math.PI / 2, "YXZ")), to = V(0.06, 0.03, 0.02);
      await tween(0.9, (k) => { m.g.position.lerpVectors(a, to, k); m.g.position.y += Math.sin(k * Math.PI) * 0.1; m.g.quaternion.copy(q0).slerp(q1, k); });
      A.clack(undefined, 0.4);
      St.view(1.4, { pos: [0.06, 1.2, 0.46], look: [0.03, 0.79, 0.02], fov: 38 });
      await tween(0.7, (k) => { s.scalpel.position.lerpVectors(k0, V(0.04, 0.06, 0.02), k); s.scalpel.rotation.x = -0.5 * k; });
      for (let i = 0; i < 3; i++) {
        A.play("noise_0" + (1 + (i % 2)), { gain: 0.25, rate: 1.3, dur: 0.5 });
        await tween(0.55, (k) => { s.scalpel.position.set(0.05 - 0.09 * k, 0.05 + 0.008 * Math.sin(k * 6), 0.02 + 0.006 * i); }, (k) => k);
        burst(V(-0.01, 0.05, 0.03), { n: 8, color: 0xb98a52, size: 0.0035, spread: 0.05, up: 0.03, floor: 0.009 });
        tremble(m.g, 0.8, 0.3);
      }
      await tween(0.8, (k) => { s.scalpel.position.lerpVectors(V(-0.04, 0.05, 0.03), k0, k); s.scalpel.rotation.x = -0.5 * (1 - k); });
      const p = m.g.position.clone();
      await tween(0.9, (k) => { m.g.position.lerpVectors(p, m.home, k); m.g.position.y += Math.sin(k * Math.PI) * 0.1; m.g.quaternion.copy(q1).slerp(q0, k); });
      A.clack(undefined, 0.4);
    },
    async leave() { const s = S(), c = cloth(0.56, 0.3, 0xb8ae9a); add(c, 0, 0.02, 0, 0.3); await tween(0.9, (k) => { c.position.y = 0.3 - 0.283 * k; }); await wait(0.4); const b = mesh(new THREE.SphereGeometry(0.03, 20, 12), c.material, -0.14, 0.002, 0.02); b.scale.set(1, 0.5, 0.8); s.g.add(b); A.play("paper2", { gain: 0.2, rate: 0.7 }); await tween(1.1, (k) => { b.position.x = -0.14 + 0.13 * k; }); },
  },
  ...MORE,
  ...LATER,
};
