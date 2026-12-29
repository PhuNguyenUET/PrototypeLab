// Every set that can stand on the table instead of the board. Each: camera and light, build(data), update(data),
// place(act) for what can be taken hold of, and play for what then happens. Measures are metres, y = 0 is the table.
import * as W from "./world.js";
import * as M from "./minis.js";
import * as A from "./audio.js";
import * as T from "./table.js";
import * as U from "./ui.js";
import * as St from "./stage.js";
import * as D from "./data.js";
import { MORE } from "./sets2.js";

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
export function gift(kind, y = 0.02) {
  if (kind === "head") return M.looseHead("dollhead", { h: 0.05, finish: "paint" });
  const g = new THREE.Group();
  if (kind === "buttons") for (let i = 0; i < 12; i++) { const b = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.003, 14), plain([0x8a6a3a, 0x5a2a1a, 0xb0a080, 0x2a2a30][i % 4], { roughness: 0.35 }), rnd(-0.035, 0.035), 0.002 + i * 0.0013, rnd(-0.03, 0.03)); b.rotation.set(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3)); g.add(b); }
  else if (kind === "skill") { const p = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.08, 16, 1, true), plain(0xc9b78c, { roughness: 0.9, side: THREE.DoubleSide }), 0, 0.009, 0); p.rotation.z = Math.PI / 2; g.add(p, mesh(new THREE.TorusGeometry(0.0096, 0.0016, 6, 20).rotateY(Math.PI / 2), plain(0x7c1d12), 0, 0.009, 0)); }
  else if (kind === "carve") { const k = W.model("ornate_medieval_dagger", { max: 0.1 }); k.rotation.x = Math.PI / 2; k.position.set(0, 0.008, -0.05); g.add(k); }
  else { g.add(mesh(new THREE.BoxGeometry(0.05, 0.026, 0.036), wood(), 0, 0.013, 0), mesh(new THREE.BoxGeometry(0.053, 0.007, 0.039), wood(), 0, 0.029, 0), mesh(new THREE.BoxGeometry(0.01, 0.01, 0.003), plain(0xb08a3c, { metalness: 0.8, roughness: 0.35 }), 0, 0.022, 0.019)); }
  return g;
}

export const SETS = {
  // ------------------------------------------------ the fire
  camp: {
    cam: { pos: [0, 1.38, 1.0], look: [0, 0.82, -0.01], fov: 36 }, lamp: 0.07, glow: 2.3, color: 0xff7a2c, at: [0, 0.19, -0.06], flick: 1,
    build() {
      const s = S(), n = ["lady", "cat", "saint", "highlander", "owl", "flagman", "lioness"], act = run().act;
      s.ring = [];
      // the table has gone dark and sandy; there is ash where the varnish was
      const ash = heap(0.31, 0.29, 0.012, 0x1c1511); add(ash, 0, -0.07);
      s.fire = add(M.prop("campfire", { h: 0.085 }), 0, -0.07);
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
    spots: { rest: { at: [0, 0.17, -0.07], r: 0.1, h: 0.13 }, sharpen: { at: [0.33, 0.05, 0.12], r: 0.06, h: 0.04 }, warm: { at: [0, 0.055, 0.15], r: 0.05, h: 0.03 } },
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
          for (let i = 0; i < 5; i++) A.play("wet" + (1 + (i % 3)), { gain: 0.34, rate: 0.7 + 0.1 * (i % 3), delay: i * 0.31, pos: [0, 0.8, 0.1] });
          A.play("break1", { gain: 0.35, rate: 0.75, delay: 0.8 });
          m.g.visible = false;
          s.ring.forEach((q) => { q.f.position.x *= 0.86; q.f.position.z = -0.07 + (q.f.position.z + 0.07) * 0.86; q.f.rotation.y = q.yaw; });
          blood(0, 0.15, 0.045); blood(0.05, 0.1, 0.018); blood(-0.06, 0.12, 0.014);
          s.flames.forEach((f) => f.userData.set(1));
        });
        burst(V(0, 0.03, 0.15), { n: 6, color: 0x4a0d0b, spread: 0.05 });
        s.men.delete(pid);
        m.g.removeFromParent();
        await wait(0.6);
      }
      St.view(1.2);
    },
    async rest() {
      const s = S();
      await tween(1.2, (k) => s.flames.forEach((f) => f.userData.set(1 - 0.55 * k)));
      await dark(1.1, () => { s.ring.forEach((q, i) => { q.f.rotation.y = q.yaw + (i % 2 ? 0.25 : -0.18); }); const a = [...s.men.values()][0]; if (a) { a.g.position.set(0.05, 0, 0.21); a.g.rotation.y = Math.PI; } A.play("breath", { gain: 0.12, rate: 0.8, dur: 3 }); }, { out: 0.9, back: 1.4 });
    },
    async sharpen(pid) {
      await place(pid, 0.27, 0.17, { turn: 0.6 });
      for (let i = 0; i < 4; i++) { A.play("metal" + (1 + (i % 2)), { gain: 0.16, rate: 1.5 + i * 0.05 }); burst(V(0.31, 0.03, 0.13), { n: 5, color: 0xffb060, size: 0.0024, spread: 0.07, up: 0.05, life: 0.35, stay: 0 }); await wait(0.34); }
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
      s.rig = add(M.prop("guillotine", { h: 0.52 }), 0, -0.1);
      s.blade = s.rig.userData.parts.blade;
      s.bladeY = s.blade.position.y;
      s.blade.material = M.material({ wood: 0, tint: 0xffffff, rough: 0.42 }); s.blade.material.metalness = 0.35; s.blade.material.userData.u.uTint.value.setRGB(1.9, 2, 2.15);
      s.basket = add(turned([[0.036, 0.0], [0.045, 0.02], [0.05, 0.045], [0.052, 0.046], [0.046, 0.02], [0.034, 0.004], [0, 0.004]], plain(0x6a4a28, { roughness: 0.95, side: THREE.DoubleSide })), 0, 0.045);
      const hay = heap(0.036, 0.036, 0.022, 0x7a6432); add(hay, 0, 0.045, 0, 0.012);
      if (run().omens.blood > 0) { blood(0.03, -0.02, 0.03, { dur: 0, dark: true }); blood(-0.05, 0.12, 0.02, { dur: 0, dark: true, y: 0.005 }); }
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
    async lay(pid) {
      const m = man(pid), g = m.g, neck = g.userData.neck, a = g.position.clone(), q0 = g.quaternion.clone();
      g.rotation.set(0, 0, 0);
      g.updateWorldMatrix(true, true);
      const n = neck ? neck.getWorldPosition(V(0, 0, 0)).y - (T.TOP + g.position.y) : 0.095;
      const to = V(0, 0.146, -0.1 - n + 0.002), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
      await tween(1.1, (k) => { g.position.lerpVectors(a, to, k); g.position.y += Math.sin(k * Math.PI) * 0.12; g.quaternion.copy(q0).slerp(q1, k); });
      A.clack(undefined, 0.45);
      m.laid = true;
      return m;
    },
    async unlay(pid) {
      const m = man(pid), g = m.g, a = g.position.clone(), q0 = g.quaternion.clone(), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.4, 0));
      await tween(0.8, (k) => { g.position.lerpVectors(a, m.home, k); g.position.y += Math.sin(k * Math.PI) * 0.12; g.quaternion.copy(q0).slerp(q1, k); });
      g.rotation.set(0, 0.4, 0);
      A.clack(undefined, 0.3);
    },
    /** The blade. Leaves the head in the basket and gives it back. */
    async fall(pid) {
      const s = S(), m = man(pid), g = m.g, down = s.bladeY - 0.262;
      A.play("squeak1", { gain: 0.25, rate: 0.8 });
      await tween(0.5, (k) => { s.blade.position.y = s.bladeY + 0.018 * k; });
      await wait(0.35);
      A.play("metal2", { gain: 0.5, rate: 0.7 });
      await tween(0.17, (k) => { s.blade.position.y = s.bladeY + 0.018 - (0.018 + s.bladeY - down) * k; }, (k) => k * k);
      A.play("woodhit7", { gain: 0.8, rate: 0.6 }); A.play("wet1", { gain: 0.6, rate: 0.8 }); A.play("crack1", { gain: 0.4 });
      shake(2.4, 0.6);
      const b = W.uniforms().black;
      b.value = 0.85; tween(0.5, (k) => { b.value = 0.85 * (1 - k); });
      const head = g.userData.head;
      burst(V(0, 0.15, -0.07), { n: 22, color: 0x4a0705, size: 0.004, spread: 0.1, up: 0.05, life: 0.6 });
      blood(0.01, -0.02, 0.05, { dur: 1.6 }); blood(-0.035, 0.02, 0.022); blood(0.06, 0.05, 0.015);
      if (head) {
        S().g.attach(head);
        const p = head.position.clone(), r = head.rotation.clone();
        await tween(0.42, (k) => { head.position.set(p.x, p.y + (0.052 - p.y) * k * k, p.z + (0.045 - p.z) * k); head.rotation.set(r.x + k * 2.2, r.y, r.z + k * 0.5); }, (k) => k);
        A.play("woodhit3", { gain: 0.3, rate: 0.7 });
        shake(0.4, 0.25);
      }
      m.fallen = head;
      drip(V(0, 0.135, -0.055), 6, 0.3);
      await wait(1.1);
      A.play("squeak2", { gain: 0.16, rate: 0.7 });
      await tween(0.9, (k) => { s.blade.position.y = down + (s.bladeY - down) * k; });
    },
    /** Something else is put where the head was; the piece stands up again. fresh: a new figure to stand in its place. */
    async raise(pid) {
      const m = man(pid), g = m.g, head = run().pieces[pid].head;
      m.fallen?.removeFromParent();
      const n = M.figure(pid, { h: 0.112, finish: "oak", head }), a = g.position.clone(), q0 = g.quaternion.clone(), to = V(0.13, 0, 0.16), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.25, 0));
      n.position.copy(a); n.quaternion.copy(q0);
      const nh = n.userData.head;
      if (nh) nh.visible = false;
      S().g.add(n);
      g.removeFromParent();
      Object.assign(m, { g: n, head, fallen: null });
      await tween(0.95, (k) => { n.position.lerpVectors(a, to, k); n.position.y += Math.sin(k * Math.PI) * 0.12; n.quaternion.copy(q0).slerp(q1, k); });
      A.clack(undefined, 0.4);
      if (nh) {
        nh.visible = true;
        const y = nh.position.y;
        A.play("creak", { gain: 0.16, rate: 1.5 });
        await tween(1.1, (k) => { nh.position.y = y + (1 - k) * 0.9; nh.rotation.y = (1 - k) * -3.4; });
        A.play("break2", { gain: 0.35, rate: 1.4 }); A.clack(undefined, 0.6);
        shake(0.5, 0.25); tremble(n, 1.2, 0.6);
        blood(0.13, 0.18, 0.02, { y: 0.004 });
      }
      n.rotation.set(0, 0.25, 0);
      await wait(0.7);
    },
  },

  // ------------------------------------------------ the circle
  circle: {
    cam: { pos: [0, 1.66, 0.84], look: [0, 0.78, 0.02], fov: 36 }, lamp: 0.04, glow: 1.25, color: 0xffa050, at: [0, 0.3, -0.02], flick: 0.7,
    build() {
      const s = S(), tex = W.canvasTex(1024, 1024, (c) => {
        let q = 7; const r = () => ((q = (q * 16807) % 2147483647) / 2147483647);
        c.clearRect(0, 0, 1024, 1024); c.translate(512, 512); c.strokeStyle = c.fillStyle = "#fff"; c.lineCap = "round";
        const line = (pts, w) => { for (let n = 0; n < 5; n++) { c.globalAlpha = 0.34 + r() * 0.3; c.lineWidth = w * (0.4 + r()); c.beginPath(); pts.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x + (r() - 0.5) * 5, y + (r() - 0.5) * 5)); c.stroke(); } };
        const ring = (d, w, from = 0, to = 6.35) => line(Array.from({ length: 90 }, (_, i) => { const a = from + ((to - from) * i) / 89; return [Math.cos(a) * d * (1 + 0.006 * Math.sin(a * 5)), Math.sin(a) * d]; }), w);
        ring(470, 9); ring(405, 5); ring(150, 6);
        for (let k = 0; k < 5; k++) { const a = (k * 4 * Math.PI) / 5 - Math.PI / 2, b = ((k + 1) * 4 * Math.PI) / 5 - Math.PI / 2; line(Array.from({ length: 12 }, (_, i) => [Math.cos(a) * 402 * (1 - i / 11) + Math.cos(b) * 402 * (i / 11), Math.sin(a) * 402 * (1 - i / 11) + Math.sin(b) * 402 * (i / 11)]), 6); }
        // small marks between the rings: counting, hands, eyes that are shut
        for (let k = 0; k < 20; k++) { c.save(); c.rotate((k / 20) * 6.283 + 0.06); c.translate(0, -437); const w = Math.floor(r() * 4); if (w === 0) for (let i = 0; i < 4; i++) line([[i * 9 - 14, -16], [i * 9 - 15, 16]], 4); else if (w === 1) { line([[-22, 0], [-10, 9], [10, 9], [22, 0]], 4); for (let i = -1; i < 2; i++) line([[i * 10, 10], [i * 13, 19]], 3); } else if (w === 2) { line([[0, -18], [0, 18]], 4); line([[-12, -6], [12, -6]], 4); line([[-12, 18], [12, 18]], 4); } else { line([[-14, 14], [0, -16], [14, 14], [-14, 14]], 4); } c.restore(); }
        c.globalCompositeOperation = "destination-out"; for (let i = 0; i < 5200; i++) { c.globalAlpha = r(); c.fillRect((r() - 0.5) * 1024, (r() - 0.5) * 1024, 1 + r() * 4, 1 + r() * 2); }
      });
      // the chalk; k fills it with red from the middle outwards, all the way round
      s.chalk = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
        uniforms: { map: { value: tex }, k: { value: 0 }, lit: { value: 1 }, t: { value: 0 } },
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform float k, lit, t; void main(){ float a = texture2D(map, vUv).a; vec2 p = vUv - .5; float r = length(p) * 2., an = atan(p.x, -p.y) / 6.2832 + .5;
          float f = smoothstep(0., .06, k * 1.55 - r * .55 - an * .8); float beat = .75 + .25 * sin(t * 3.4 - r * 5.);
          gl_FragColor = vec4(mix(vec3(.50, .47, .41) * lit, vec3(.62, .015, .01) * (.45 + beat), f), a * mix(.8, 1., f)); }` }));
      s.chalk.rotation.x = -Math.PI / 2; s.chalk.position.set(0, 0.0016, -0.03); s.g.add(s.chalk);
      s.offs.push(W.onFrame((dt) => { s.chalk.material.uniforms.t.value += dt; s.chalk.material.uniforms.lit.value = 0.12 + 0.55 * Math.min(1, W.lights.glow / 1.2 + W.lights.level); }));
      s.candles = [0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * 6.283 - Math.PI / 2, c = candle(["tall", "mid", "low", "mid", "tall"][i], 0.1, Math.cos(a) * 0.262, -0.03 + Math.sin(a) * 0.262); s.g.add(c); return c; });
      add(M.figure("goatskull", { h: 0.085, finish: "paint", base: null }), 0, -0.4, 0);
      add(M.figure("deerskull", { h: 0.1, finish: "paint", base: null }), -0.4, -0.2, 0.9);
      add(M.figure("skull", { h: 0.06, finish: "paint", base: null }), 0.4, -0.17, -0.9);
    },
    place: { give: { at: [0, 0.03, -0.03], r: 0.1, h: 0.02 }, blood: { at: [0.249, 0.12, -0.111], r: 0.04, h: 0.1 } },
    async fill(dur) { const u = S().chalk.material.uniforms.k; A.play("heart", { gain: 0.5, dur }); await tween(dur, (k) => { u.value = k; W.lights.stage.color.lerpColors(new THREE.Color(0xffa050), new THREE.Color(0xff1a08), k); for (const c of S().candles) c.userData.flame.userData.red(k); }); },
    async give({ a, b }) {
      const s = S();
      await place(a, 0, -0.03, { turn: 0 });
      await place(b, 0, 0.17, { turn: Math.PI });
      St.view(3.6, { pos: [0, 1.36, 0.56], look: [0, 0.82, -0.04], fov: 40 });
      A.play("ghostly", { gain: 0.12, rate: 0.55, dur: 6 });
      await this.fill(2.6);
      tremble(man(a).g, 1.6, 1.4);
      for (const c of [s.candles[3], s.candles[1], s.candles[4], s.candles[2], s.candles[0]]) { c.userData.out(); await light({ glow: W.lights.glow * 0.62 }, 0.28); await wait(0.2); }
      A.play("wet2", { gain: 0.6, rate: 0.55 }); A.play("break2", { gain: 0.6, rate: 0.6, delay: 0.15 }); A.play("gong", { gain: 0.3, rate: 0.5, delay: 0.2 });
      const m = man(a), n = man(b);
      m.g.visible = false;
      n.g.position.set(0, 0, -0.03); n.g.rotation.y = 0;
      blood(0, -0.03, 0.075, { dur: 0.1 }); blood(0.07, 0.03, 0.02, { dur: 0.1 });
      await shake(1.6, 0.7);
      await wait(0.9);
      s.men.delete(a); m.g.removeFromParent();
      s.candles.forEach((c) => c.userData.lit());
      n.g.scale.setScalar(1.12);
      n.g.userData.glow(0xff2010, 1.2);
      await light({ glow: 1.5 }, 0.5);
      await tween(1.4, (k) => { n.g.scale.setScalar(1.12 - 0.12 * k); n.g.userData.glow(0xff2010, 1.2 * (1 - k)); });
      await wait(0.4);
    },
    async blood({ pid }) {
      await place(pid, 0, -0.03, { turn: 0 });
      St.view(3, { pos: [0, 1.36, 0.56], look: [0, 0.82, -0.04], fov: 40 });
      A.play("wet3", { gain: 0.4, rate: 0.8 });
      tremble(man(pid).g, 1.4, 0.9);
      drip(V(0.018, 0.07, -0.008), 7, 0.3);
      await wait(0.6);
      blood(0, -0.025, 0.05, { dur: 2.4 });
      await this.fill(3);
      await stutter(3);
      await wait(0.6);
    },
    async leave() { for (const c of S().candles) { c.userData.out(); await wait(0.12); } },
  },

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
      s.scalpel = add(this.lie("scalpel", 0.12), 0.175, 0.025, 0, 0.0085);
      blood(-0.08, 0.06, 0.012, { y: 0.0092, dur: 0, dark: true });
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
    place(a) { return a.do === "take" ? { at: [-0.155 + a.i * 0.105, 0.03, 0.0 - (a.i % 2 ? 0.02 : 0)], r: 0.045, h: 0.03, glow: S().tools[a.i].g.userData.glow } : { at: [0.175, 0.03, 0.06], r: 0.035, h: 0.03, below: true, glow: S().scalpel.userData.glow }; },
    async take(act) {
      const s = S(), { id, g } = s.tools[act.i], cam = W.rig.pos, b = W.uniforms().black;
      // the doctor leans in; the instrument comes for you
      const y0 = s.doc.position.y;
      A.play("metal1", { gain: 0.3, rate: 1.2 });
      const a = g.position.clone();
      tween(2.2, (k) => { s.doc.position.set(0, y0 + 0.02 * k, -0.24 + 0.16 * k); s.doc.rotation.x = 0.16 * k; });
      await tween(0.9, (k) => { g.position.lerpVectors(a, V(0, 0.25, 0.1), k); g.rotation.x = 0.7 * k; });
      A.play("heart", { gain: 0.7, dur: 5 });
      W.uniforms().blood.value = 0;
      const p = V(0, 0.25, 0.1), eye = S().g.worldToLocal(cam.clone()).add(V(id === "eye" ? -0.012 : 0, -0.03, -0.1));
      await tween(2.3, (k) => { g.position.lerpVectors(p, eye, k * k); g.rotation.x = 0.7 + 0.5 * k; W.uniforms().blood.value = 0.8 * k; g.position.x += Math.sin(k * 40) * 0.0012 * k; }, (k) => k);
      b.value = 1;
      A.play("wet" + (1 + (act.i % 3)), { gain: 0.8, rate: 0.7 }); A.play(id === "tooth" ? "crack2" : id === "shadow" || id === "finger" ? "metal2" : "wet3", { gain: 0.5, delay: 0.12 }); A.play("breath", { gain: 0.35, rate: 1.4, delay: 0.7, dur: 2 });
      g.visible = false;
      s.doc.position.set(0, y0, -0.24); s.doc.rotation.x = 0;
      s.tools.forEach((t) => { if (t.g !== g) t.g.rotation.y += rnd(-0.2, 0.2); });
      blood(-0.02, 0.05, 0.05, { y: 0.0095, dur: 0 }); blood(0.09, 0.15, 0.025, { y: 0.0055, dur: 0 }); blood(0.13, 0.24, 0.018, { dur: 0 });
      await wait(2.4);
      // what was taken lies on the tray, small and clean
      const it = this.taken(id); add(it, -0.02, 0.04, 0.3, 0.0095);
      St.view(0, { pos: [0, 1.26, 0.6], look: [0, 0.8, 0.03], fov: 38 });
      await tween(2.2, (k) => { b.value = 1 - k; W.uniforms().blood.value = 0.8 * (1 - k); });
      await wait(0.8);
    },
    taken(id) {
      const g = new THREE.Group(), skin = plain(0xb08a70, { roughness: 0.55 }), red = plain(0x5a0b08, { roughness: 0.2 });
      if (id === "eye") { const e = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 28, 20), new THREE.MeshStandardMaterial({ roughness: 0.12, map: W.canvasTex(256, 128, (x) => { x.fillStyle = "#d9d2c4"; x.fillRect(0, 0, 256, 128); x.strokeStyle = "rgba(140,20,12,.6)"; for (let i = 0; i < 16; i++) { x.lineWidth = 0.6 + Math.random(); x.beginPath(); x.moveTo(Math.random() * 256, 128); x.quadraticCurveTo(Math.random() * 256, 90, Math.random() * 256, 70); x.stroke(); } x.fillStyle = "#3f5a4a"; x.beginPath(); x.arc(64, 50, 17, 0, 7); x.fill(); x.fillStyle = "#050404"; x.beginPath(); x.arc(64, 50, 8, 0, 7); x.fill(); }) })); e.position.y = 0.0125; e.rotation.y = -0.2; e.castShadow = true; g.add(e); }
      else if (id === "finger") { const f = mesh(new THREE.CapsuleGeometry(0.0055, 0.032, 6, 14), skin, 0, 0.0055, 0); f.rotation.z = Math.PI / 2; g.add(f, mesh(new THREE.SphereGeometry(0.0052, 12, 8), red, -0.018, 0.0055, 0)); }
      else if (id === "tooth") { g.add(mesh(new THREE.CapsuleGeometry(0.0055, 0.006, 6, 12), plain(0xd8cfb4, { roughness: 0.25 }), 0, 0.0055, 0), mesh(new THREE.ConeGeometry(0.0035, 0.012, 8), red, 0.002, 0.004, 0.011)); }
      else if (id === "voice") { const j = turned([[0, 0], [0.017, 0], [0.018, 0.03], [0.013, 0.037], [0.013, 0.042]], new THREE.MeshStandardMaterial({ color: 0x9ab0a8, transparent: true, opacity: 0.35, roughness: 0.08, side: THREE.DoubleSide })); g.add(j, mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.007, 20), plain(0x5a3a1c), 0, 0.044, 0)); const m = mesh(new THREE.SphereGeometry(0.004, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb070 }), 0, 0.018, 0, false); g.add(m); S().offs.push(W.onFrame(() => { m.position.set(Math.sin(G.time * 3) * 0.007, 0.018 + Math.sin(G.time * 4.1) * 0.007, Math.cos(G.time * 2.3) * 0.006); })); }
      else if (id === "shadow") { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.1), new THREE.MeshBasicMaterial({ map: W.canvasTex(64, 128, (x) => { x.filter = "blur(2px)"; x.fillStyle = "#000"; x.beginPath(); x.arc(32, 26, 13, 0, 7); x.fill(); x.beginPath(); x.moveTo(8, 126); x.quadraticCurveTo(12, 42, 32, 42); x.quadraticCurveTo(52, 42, 56, 126); x.fill(); }), transparent: true })); m.rotation.x = -Math.PI / 2; m.position.y = 0.001; g.add(m); }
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
        A.play("noise_0" + (1 + (i % 2)), { gain: 0.25, rate: 1.3, dur: 0.5 }); A.play("wet" + (1 + i), { gain: 0.2, rate: 1.2 });
        await tween(0.55, (k) => { s.scalpel.position.set(0.05 - 0.09 * k, 0.05 + 0.008 * Math.sin(k * 6), 0.02 + 0.006 * i); }, (k) => k);
        burst(V(-0.01, 0.05, 0.03), { n: 8, color: i % 2 ? 0x5a0b08 : 0xb98a52, size: 0.0035, spread: 0.05, up: 0.03, floor: 0.009 });
        tremble(m.g, 0.8, 0.3);
        blood(0.0 + i * 0.02, 0.05, 0.014 + i * 0.006, { y: 0.0093 });
      }
      await tween(0.8, (k) => { s.scalpel.position.lerpVectors(V(-0.04, 0.05, 0.03), k0, k); s.scalpel.rotation.x = -0.5 * (1 - k); });
      const p = m.g.position.clone();
      await tween(0.9, (k) => { m.g.position.lerpVectors(p, m.home, k); m.g.position.y += Math.sin(k * Math.PI) * 0.1; m.g.quaternion.copy(q1).slerp(q0, k); });
      A.clack(undefined, 0.4);
    },
    async leave() { const s = S(), c = cloth(0.56, 0.3, 0xb8ae9a); add(c, 0, 0.02, 0, 0.3); await tween(0.9, (k) => { c.position.y = 0.3 - 0.283 * k; }); await wait(0.4); const b = mesh(new THREE.SphereGeometry(0.03, 20, 12), c.material, -0.14, 0.002, 0.02); b.scale.set(1, 0.5, 0.8); s.g.add(b); A.play("paper2", { gain: 0.2, rate: 0.7 }); await tween(1.1, (k) => { b.position.x = -0.14 + 0.13 * k; }); },
  },
  ...MORE,
};
