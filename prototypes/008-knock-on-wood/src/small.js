// The small finds of the walk between two boards, each as a thing: at its real size or a little over, on y = 0.
import * as W from "./world.js";
import { TAU, rbox, turn, sweep, bend, put, metal, pine, plain, gloss, drawn } from "./make.js";

const { THREE } = W;
const group = () => new THREE.Group();
const paper = (key, colour, lines, w = 300, h = 150) => drawn("small-" + key, w, h, (x) => {
  x.fillStyle = colour; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(60,36,14,${0.09 * Math.random()})`; x.fillRect(Math.random() * w, Math.random() * h, 2 + 14 * Math.random(), 1 + 2 * Math.random()); }
  x.strokeStyle = "#2c180c"; x.lineWidth = 4; x.strokeRect(9, 9, w - 18, h - 18);
  x.fillStyle = "#2c180c"; x.textAlign = "center"; x.textBaseline = "middle";
  lines.forEach(([text, y, size]) => { x.font = `${size}px 'IM Fell', Georgia, serif`; x.fillText(text, w / 2, y); });
});
/** A round tin with a lid, lying flat. */
const tin = (r, h, lid, side) => {
  const g = group(), m = metal("dull");
  put(g, turn([[0, 0], [r - 0.001, 0], [r, 0.001], [r, h * 0.62], [r + 0.0009, h * 0.62], [r + 0.0009, h - 0.0012], [r, h], [r - 0.0022, h], [r - 0.003, h - 0.0008], [0, h - 0.0008]], { seg: 96 }), side || m);
  const top = put(g, new THREE.CircleGeometry(r - 0.0031, 72), lid, 0, h - 0.0006, 0, -Math.PI / 2);
  top.rotation.z = 0.3;
  return g;
};

export const SMALL = {
  stone() { // worn hollow in the middle
    const g = group(), stone = plain(0x6d716e, { roughness: 0.95 });
    put(g, bend(rbox(0.062, 0.011, 0.02, 0.0016, 24), (v) => { if (v.y > 0) v.y -= 0.0026 * Math.cos((v.x / 0.031) * 1.4) ** 2; }), stone, 0, 0.0095, 0);
    put(g, rbox(0.069, 0.006, 0.027, 0.0016, 6), pine(0x8a5a34), 0, 0.003, 0);
    return g;
  },
  cork() {
    const g = group(), c = drawn("small-cork", 256, 256, (x) => { x.fillStyle = "#b98a58"; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 420; i++) { x.fillStyle = `rgba(${i % 3 ? "70,38,16" : "226,190,140"},${0.25 + 0.4 * Math.random()})`; x.beginPath(); x.ellipse(Math.random() * 256, Math.random() * 256, 1 + 5 * Math.random(), 1 + 2 * Math.random(), Math.random() * 3, 0, TAU); x.fill(); } });
    const k = put(g, turn([[0, 0], [0.0098, 0], [0.0106, 0.0008], [0.0114, 0.036], [0.0106, 0.0372], [0, 0.0372]], { seg: 64 }), c, -0.018, 0.0112, 0, 0, 0, -Math.PI / 2);
    k.rotation.y = 0.5;
    return g;
  },
  cushion() { // a stuffed heart-red ball in eight parts, with pins
    const g = group(), cloth = plain(0x7d1a1c, { roughness: 0.95 }), green = plain(0x3b4a26, { roughness: 1 }), steel = metal("silver");
    put(g, bend(new THREE.SphereGeometry(0.02, 96, 48), (v) => { const a = Math.atan2(v.z, v.x), k = 1 - 0.075 * Math.abs(Math.cos(a * 4)) ** 7; v.x *= k; v.z *= k; v.y *= 0.74; }), cloth, 0, 0.0146, 0);
    put(g, bend(new THREE.CircleGeometry(0.0085, 80).rotateX(-Math.PI / 2), (v) => { const a = Math.atan2(v.z, v.x), k = 0.55 + 0.45 * Math.abs(Math.cos(a * 2.5)); v.x *= k; v.z *= k; v.y = -9 * (v.x * v.x + v.z * v.z); }), green, 0, 0.0298, 0);
    [[0.5, 0.5, 0xd8cfb8], [1.9, 0.72, 0x1c2a4a], [3.1, 0.45, 0xd8cfb8], [4.4, 0.8, 0x8c6a1c], [5.4, 0.6, 0xd8cfb8]].forEach(([a, tilt, colour]) => {
      const dir = new THREE.Vector3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)), from = dir.clone().multiplyScalar(0.013).setY(dir.y * 0.012 + 0.0146), to = from.clone().addScaledVector(dir, 0.017);
      put(g, sweep([from.toArray(), from.clone().lerp(to, 0.5).toArray(), to.toArray()], 0.0004, { seg: 6, sides: 8 }), steel);
      put(g, new THREE.SphereGeometry(0.0017, 20, 14), gloss(colour), to.x, to.y, to.z);
    });
    return g;
  },
  balm: () => tin(0.021, 0.013, paper("balm", "#c9b98c", [["BALM", 120, 62], ["for man & beast", 172, 25]], 256, 256)),
  marble() { // a glass alley with a twist in it, in the ring it has worn for itself
    const g = group(), glassy = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, clearcoat: 1, map: W.canvasTex(512, 256, (x) => {
      x.fillStyle = "#16343a"; x.fillRect(0, 0, 512, 256);
      for (const [c, w, o] of [["#c9c2a4", 26, 0], ["#8c1f18", 20, 90], ["#c9c2a4", 14, 250], ["#b98a2c", 18, 330]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); for (let i = -40; i <= 300; i += 4) x.lineTo(o + i * 0.9 + 14 * Math.sin(i * 0.03), i); x.stroke(); }
    }) });
    put(g, new THREE.SphereGeometry(0.0145, 96, 64), glassy, 0, 0.0145, 0, 0.4, 0.3, 0.5);
    return g;
  },
  stud() { // a collar stud, on the card it was sold on
    const g = group(), gold = metal("gold");
    put(g, rbox(0.044, 0.0012, 0.056, 0.0004, 3), paper("stud", "#cfc19a", [["GENTS'", 70, 40], ["COLLAR STUD", 122, 34], ["one missing", 330, 26]], 280, 360), 0, 0.0006, 0);
    const one = put(g, turn([[0, 0], [0.0062, 0], [0.0066, 0.0006], [0.0062, 0.0013], [0.0022, 0.0018], [0.0018, 0.0054], [0.0036, 0.0064], [0.0043, 0.0082], [0.0032, 0.0102], [0, 0.0109]], { round: true, seg: 72 }), gold, 0.0015, 0.0012, 0.004);
    one.scale.setScalar(1.45);
    return g;
  },
  wax() { // a stick, burnt at one end, and a seal that nobody opened
    const g = group(), red = gloss(0x7c1414, { roughness: 0.4 });
    put(g, bend(rbox(0.056, 0.0088, 0.0088, 0.0014, 18), (v) => { if (v.x > 0.018) { const k = 1 - ((v.x - 0.018) / 0.01) ** 2 * 0.45; v.y *= k; v.z *= k; } }), red, 0, 0.0044, -0.01, 0, 0.25, 0);
    put(g, bend(turn([[0, 0], [0.0132, 0], [0.0142, 0.0014], [0.0126, 0.0031], [0.0102, 0.0029], [0.0096, 0.0018], [0, 0.0018]], { seg: 96 }), (v) => { const a = Math.atan2(v.z, v.x), k = 1 + 0.07 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 7); v.x *= k; v.z *= k; }), red, 0.008, 0, 0.016);
    put(g, new THREE.TorusGeometry(0.0052, 0.0008, 12, 48), red, 0.008, 0.002, 0.016, -Math.PI / 2);
    return g;
  },
  bait: () => { const g = tin(0.0175, 0.034, metal("dull")), wrap = put(g, new THREE.CylinderGeometry(0.0179, 0.0179, 0.0185, 72, 1, true), paper("bait", "#b9a676", [["RAT BAIT", 62, 54], ["keep from the children", 110, 24]], 640, 150), 0, 0.0108, 0); wrap.rotation.y = 2.6; return g; },
  purse() {
    const g = group(), skin = plain(0x3f2a3f, { roughness: 0.75 }), brass = metal("brass");
    put(g, bend(new THREE.SphereGeometry(0.021, 80, 48), (v) => { const t = Math.max(0, v.y / 0.021); v.z *= 0.62 * (1 - 0.72 * t ** 2); v.y = v.y * 0.84 - 0.0011 * t * Math.abs(Math.sin(v.x * 620)); v.z += 0.0009 * t * Math.sin(v.x * 620); }), skin, 0, 0.0176, 0);
    put(g, sweep([[-0.0165, 0.0255, 0.0006], [-0.0125, 0.0322, 0.0006], [0, 0.0352, 0.0006], [0.0125, 0.0322, 0.0006], [0.0165, 0.0255, 0.0006]], 0.0016, { seg: 70, sides: 16 }), brass);
    for (const s of [-1, 1]) put(g, new THREE.SphereGeometry(0.0027, 28, 20), brass, s * 0.0022, 0.0385, s * 0.0012);
    return g;
  },
  top() { // a spinning top, fallen over
    const g = group(), body = group();
    const paint = [0x7c1c16, 0xc9a24a, 0x24404a];
    put(body, turn([[0, 0], [0.0012, 0.0008], [0.0026, 0.0045], [0.0098, 0.0125], [0.0158, 0.0172]], { seg: 96 }), pine(0xb98452));
    put(body, turn([[0.0158, 0.0172], [0.0186, 0.0204], [0.019, 0.0218]], { seg: 96 }), gloss(paint[0]));
    put(body, turn([[0.019, 0.0218], [0.0186, 0.0236], [0.0148, 0.0256]], { seg: 96 }), gloss(paint[1]));
    put(body, turn([[0.0148, 0.0256], [0.0092, 0.0272], [0.0034, 0.0284], [0.0025, 0.0302], [0.0025, 0.0398], [0.0031, 0.0412], [0.0026, 0.0428], [0, 0.0432]], { seg: 96 }), gloss(paint[2]));
    put(body, new THREE.SphereGeometry(0.0013, 16, 12), metal("iron"), 0, 0.0006, 0);
    body.rotation.z = -1.13;
    g.add(body);
    body.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(body);
    body.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, 0);
    return g;
  },
  horn() { // a shoehorn
    const g = group();
    put(g, bend(new THREE.BoxGeometry(0.074, 0.0016, 0.022, 90, 2, 36), (v) => { const t = v.x / 0.074 + 0.5, w = 0.34 + 0.66 * Math.min(1, Math.max(0, t) * 1.25) ** 1.6 * (t > 0.88 ? Math.sqrt(Math.max(0.02, 1 - ((t - 0.88) / 0.12) ** 2)) : 1); v.z *= w; v.y += 30 * v.z * v.z * t + 0.0055 * (1 - t) ** 2 + 0.0009; }), gloss(0x6e5434, { roughness: 0.3 }));
    return g;
  },
  bone() { // a wishbone. Nobody has pulled it
    const g = group(), white = plain(0xd9ccaa, { roughness: 0.6 });
    for (const s of [-1, 1]) put(g, sweep([[0, 0.0022, -0.021], [s * 0.006, 0.0036, -0.013], [s * 0.0135, 0.0046, 0.002], [s * 0.0145, 0.0034, 0.014], [s * 0.011, 0.0021, 0.024]], (t) => 0.0019 - 0.0006 * Math.sin(t * Math.PI) + 0.0007 * t ** 6, { seg: 90, sides: 20 }), white);
    put(g, bend(new THREE.SphereGeometry(0.0034, 36, 24), (v) => { v.z *= 1.9; v.x *= 0.72; }), white, 0, 0.0025, -0.0235);
    return g;
  },
};
