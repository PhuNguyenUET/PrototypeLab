// The die and the brass bell. Everything else that stands on the table comes from minis.js.
import { THREE, plain, mesh, canvasTex } from "./world.js";

const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

const faces = new Map();
function face(n) {
  if (!faces.has(n)) faces.set(n, canvasTex(128, 128, (g) => {
    g.fillStyle = "#d9c192"; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "#8a6638"; g.lineWidth = 8; g.strokeRect(4, 4, 120, 120);
    g.fillStyle = "#1d1006";
    for (const i of { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n]) {
      g.beginPath(); g.arc(30 + (i % 3) * 34, 30 + Math.floor(i / 3) * 34, 12, 0, 7); g.fill();
    }
  }));
  return faces.get(n);
}
/** Number pictures on a four-sided die: the side it stands on is the result, so its number is set along every lower edge. */
const signs = new Map();
function sign(n, bone) {
  const key = n + bone;
  if (!signs.has(key)) signs.set(key, canvasTex(128, 128, (g) => {
    g.fillStyle = bone; g.fillRect(0, 0, 128, 128);
    g.fillStyle = "#3b0d08"; g.font = "bold 46px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(n), 64, 82);
  }));
  return signs.get(key);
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
    const k = (size / 2) * (1.55 / Math.sqrt(3)), corner = [[k, k, k], [k, -k, -k], [-k, k, -k], [-k, -k, k]], pos = [], uv = [], g = new THREE.BufferGeometry();
    // face i lies opposite corner i; each of its corners j carries number j
    const order = [[1, 3, 2], [0, 2, 3], [0, 3, 1], [0, 1, 2]];
    order.forEach((f, i) => { f.forEach((j, m) => { pos.push(...corner[j]); uv.push(...[[0.5, 1], [0.07, 0.12], [0.93, 0.12]][m]); }); g.addGroup(i * 3, 3, i); });
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const mats = [0, 1, 2, 3].map((i) => new THREE.MeshStandardMaterial({ map: sign(i + 1, "#d8ccb0"), roughness: 0.5, side: THREE.DoubleSide }));
    const die = mesh(g, mats);
    die.size = size; die.sides = 4;
    // the three sides that can be seen show the result; the hidden one shows what is left
    die.show = (value, down = 1) => mats.forEach((m, i) => { m.map = sign(i === down ? (value % 4) + 1 : value, "#d8ccb0"); });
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

export function makeBell() {
  const g = new THREE.Group();
  const brass = plain(0xb08a3c, { metalness: 0.85, roughness: 0.32 }).clone(), dark = plain(0x3a2214, { roughness: 0.6 });
  g.add(mesh(lathe([[0.05, 0], [0.047, 0.008], [0.04, 0.03], [0.033, 0.058], [0.02, 0.076], [0, 0.08]]), brass));
  g.add(mesh(new THREE.TorusGeometry(0.049, 0.006, 8, 28).rotateX(Math.PI / 2), brass, 0, 0.004, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.045, 10), dark, 0, 0.1, 0));
  g.add(mesh(new THREE.SphereGeometry(0.015, 12, 10), dark, 0, 0.128, 0));
  g.userData.brass = brass;
  return g;
}
