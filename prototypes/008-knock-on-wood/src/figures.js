// The dice. Everything else that stands on the table comes from minis.js and things.js.
import { THREE, mesh, canvasTex } from "./world.js";


const faces = new Map();
function face(n) {
  if (!faces.has(n)) faces.set(n, canvasTex(512, 512, (g) => {
    g.scale(4, 4);
    g.fillStyle = "#d3bd90"; g.fillRect(0, 0, 128, 128);
    // bone: fine grain, darker towards the worn edge, a few old scratches
    for (let i = 0; i < 420; i++) { g.strokeStyle = i % 3 ? "rgba(120,86,44,.10)" : "rgba(255,244,214,.12)"; g.lineWidth = 0.35; const x = Math.random() * 128, y = Math.random() * 128; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 5 + Math.random() * 14, y + Math.random() * 2 - 1); g.stroke(); }
    const v = g.createRadialGradient(64, 64, 34, 64, 64, 90); v.addColorStop(0, "rgba(110,70,30,0)"); v.addColorStop(1, "rgba(96,58,24,.75)"); g.fillStyle = v; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 9; i++) { g.strokeStyle = "rgba(60,34,14,.35)"; g.lineWidth = 0.4 + Math.random() * 0.5; const x = Math.random() * 128, y = Math.random() * 128, a = Math.random() * 7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * 26); g.stroke(); }
    g.fillStyle = "#1d1006";
    for (const i of { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n]) {
      const x = 30 + (i % 3) * 34, y = 30 + Math.floor(i / 3) * 34, pit = g.createRadialGradient(x - 2, y - 3, 2, x, y, 12.5);
      pit.addColorStop(0, "#0c0603"); pit.addColorStop(0.78, "#24130a"); pit.addColorStop(0.9, "#6b4a26"); pit.addColorStop(1, "rgba(238,220,176,.9)");
      g.fillStyle = pit; g.beginPath(); g.arc(x, y, 12.5, 0, 7); g.fill();
    }
  }));
  return faces.get(n);
}
/** A side of a four-sided die: a number at each of its corners, upright towards it. The corner that points up is the result. */
const signs = new Map();
const CORNER = [[0.5, 0.94], [0.05, 0.16], [0.95, 0.16]];
function sign(three) {
  const key = three.join();
  if (!signs.has(key)) signs.set(key, canvasTex(256, 256, (g) => {
    g.fillStyle = "#d8ccb0"; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${i % 3 ? "92,62,30" : "255,246,220"},${0.02 + 0.05 * ((i * 37) % 11) / 11})`; g.fillRect((i * 83) % 256, (i * 47) % 256, 1 + (i % 3), 10 + (i * 13) % 40); }
    g.font = "bold 62px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
    three.forEach((n, i) => {
      const [u, v] = CORNER[i], x = 128 + (u * 256 - 128) * 0.5, y = 150 + ((1 - v) * 256 - 150) * 0.5;
      g.save(); g.translate(x, y); g.rotate([0, (-Math.PI * 2) / 3, (Math.PI * 2) / 3][i]);
      g.fillStyle = "rgba(255,248,226,.7)"; g.fillText(String(n), 1.5, 2.5);
      g.fillStyle = "#33100a"; g.fillText(String(n), 0, 0);
      g.restore();
    });
  }));
  return signs.get(key);
}
/** A pyramid of four equal sides with worn edges. k: the corners are at (±k, ±k, ±k). */
function pyramid(k, corner, order, worn = 0.13, seg = 12) {
  const pos = [], nor = [], uv = [], g = new THREE.BufferGeometry(), s = 1 - worn, r = (k / Math.sqrt(3)) * worn, C = corner.map((c) => new THREE.Vector3(...c)), p = new THREE.Vector3(), c = new THREE.Vector3();
  order.forEach((f, side) => {
    const at = (i, j) => {
      const w = [1 - (i + j) / seg, i / seg, j / seg], t = w.map((x) => Math.max(0, x - worn / 3)), sum = t[0] + t[1] + t[2];
      p.set(0, 0, 0); c.set(0, 0, 0);
      f.forEach((n, m) => { p.addScaledVector(C[n], w[m]); c.addScaledVector(C[n], (s * t[m]) / sum); });
      p.sub(c).normalize();
      nor.push(p.x, p.y, p.z); pos.push(c.x + p.x * r, c.y + p.y * r, c.z + p.z * r);
      uv.push(CORNER.reduce((a, q, m) => a + q[0] * w[m], 0), CORNER.reduce((a, q, m) => a + q[1] * w[m], 0));
    };
    const first = pos.length / 3;
    for (let i = 0; i < seg; i++) for (let j = 0; j < seg - i; j++) { at(i, j); at(i + 1, j); at(i, j + 1); if (i + j < seg - 1) { at(i + 1, j); at(i + 1, j + 1); at(i, j + 1); } }
    g.addGroup(first, pos.length / 3 - first, side);
  });
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
/** A box with worn corners. */
function rounded(size, r, seg = 4) {
  const g = new THREE.BoxGeometry(size, size, size, seg * 2, seg * 2, seg * 2), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3(), lim = size / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // the outer ring of points makes the bevel
    for (const k of ["x", "y", "z"]) { const a = Math.abs(v[k]) / (size / 2); v[k] = Math.sign(v[k]) * (a > 0.99 ? size / 2 : a * (size / 2) > lim ? lim + (a * size / 2 - lim) : a * size / 2); }
    c.set(THREE.MathUtils.clamp(v.x, -lim, lim), THREE.MathUtils.clamp(v.y, -lim, lim), THREE.MathUtils.clamp(v.z, -lim, lim));
    const d = v.clone().sub(c);
    if (d.lengthSq() > 1e-12) { d.normalize(); p.setXYZ(i, c.x + d.x * r, c.y + d.y * r, c.z + d.z * r); n.setXYZ(i, d.x, d.y, d.z); }
  }
  return g;
}
const OPPOSITE = [1, 0, 3, 2, 5, 4];
export function makeDie(size = 0.05, sides = 6, tone = 0xffffff) {
  if (sides === 4) {
    const k = (size / 2) * (1.55 / Math.sqrt(3)), corner = [[k, k, k], [k, -k, -k], [-k, k, -k], [-k, -k, k]], order = [[1, 3, 2], [0, 2, 3], [0, 3, 1], [0, 1, 2]];
    // side i lies opposite corner i: the one it stands on has the result opposite, at the top
    const mats = [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ roughness: 0.46 })), die = mesh(pyramid(k, corner, order), mats);
    Object.assign(die, { size, sides: 4, high: k / Math.sqrt(3), flat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...corner[1]).normalize(), new THREE.Vector3(0, 1, 0)) });
    die.show = (value, down = 1) => {
      const rest = [1, 2, 3, 4].filter((n) => n !== value), on = [0, 1, 2, 3].map((i) => (i === down ? value : rest.shift()));
      order.forEach((f, i) => { mats[i].map = sign(f.map((n) => on[n])); });
    };
    die.show(4);
    return die;
  }
  const mats = [1, 2, 3, 4, 5, 6].map((n) => new THREE.MeshStandardMaterial({ map: face(n), roughness: 0.42, color: tone }));
  const die = mesh(rounded(size, size * 0.13), mats);
  die.size = size;
  die.sides = 6;
  // Material order: +x -x +y -y +z -z. top is the side that will end up; opposite sides add up to seven.
  die.show = (value, top = 2) => {
    const rest = [1, 2, 3, 4, 5, 6].filter((n) => n !== value && n !== 7 - value), left = [0, 1, 2, 3, 4, 5].filter((i) => i !== top && i !== OPPOSITE[top]);
    mats[top].map = face(value);
    mats[OPPOSITE[top]].map = face(7 - value);
    mats[left[0]].map = face(rest[0]); mats[OPPOSITE[left[0]]].map = face(7 - rest[0]);
    const i = left.find((n) => n !== left[0] && n !== OPPOSITE[left[0]]), n = rest.find((x) => x !== rest[0] && x !== 7 - rest[0]);
    mats[i].map = face(n); mats[OPPOSITE[i]].map = face(7 - n);
  };
  die.show(3);
  return die;
}
