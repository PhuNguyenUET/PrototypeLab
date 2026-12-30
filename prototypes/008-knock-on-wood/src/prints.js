// Pictures of the three of them, taken with a camera: for the posters, and for a photograph nobody looks at any more.
import * as W from "./world.js";
import * as People from "./people.js";
import * as U from "./ui.js";
import * as D from "./data.js";

const { THREE } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FACE = "'IM Fell', Georgia, serif";
const made = {};

/** Draws a small scene of its own into a canvas, black and white like a cheap copy. */
function shoot(scene, cam, w, h, { warm = 0, hard = 1.15, lift = 0.02 } = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }), px = new Uint8Array(w * h * 4), r = W.renderer, was = r.getRenderTarget();
  rt.texture.colorSpace = THREE.NoColorSpace;
  r.setRenderTarget(rt); r.clear(); r.render(scene, cam);
  r.readRenderTargetPixels(rt, 0, 0, w, h, px);
  r.setRenderTarget(was); rt.dispose();
  const c = U.el("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d"), img = x.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const a = ((h - 1 - j) * w + i) * 4, b = (j * w + i) * 4;
    let l = (px[a] * 0.4 + px[a + 1] * 0.45 + px[a + 2] * 0.15) / 255;
    l = Math.min(1, Math.max(0, (Math.pow(l, 0.45) - 0.5) * hard + 0.5 + lift + (Math.random() - 0.5) * 0.07));
    img.data[b] = 255 * Math.min(1, l * (1 + 0.06 * warm)); img.data[b + 1] = 255 * l * (1 - 0.05 * warm); img.data[b + 2] = 255 * l * (1 - 0.24 * warm); img.data[b + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}
function studio(back = 0x8f8f8f) {
  const s = new THREE.Scene(); s.background = new THREE.Color(back);
  const key = new THREE.DirectionalLight(0xffffff, 2.6), fill = new THREE.HemisphereLight(0xffffff, 0x707070, 1.5);
  key.position.set(0.8, 2.6, 2.4); s.add(key, fill);
  return s;
}
/** A face, as on a school pass. */
export async function portrait(name) {
  if (made[name]) return made[name];
  await People.load();
  const p = await People.person(name, "stand", 0.1), s = studio(0x9b9b9b);
  s.add(p.root); p.update(0.016, true); p.root.updateWorldMatrix(true, true);
  const head = p.bones.Head.getWorldPosition(V(0, 0, 0)), fwd = V(0, 0, 1).applyQuaternion(p.bones.Head.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
  const cam = new THREE.PerspectiveCamera(22, 0.78, 0.1, 10);
  cam.position.copy(head).addScaledVector(fwd, 1.25).add(V(0.06, 0.05, 0)); cam.lookAt(head.x, head.y + 0.05, head.z);
  const c = shoot(s, cam, 250, 320, { hard: 1.3 });
  p.dispose();
  return (made[name] = c);
}
/** Nobody has a picture of you: the shape of somebody in a coat, against a window. */
async function nobody() {
  if (made.you) return made.you;
  await People.load();
  const p = await People.person("tobias", "stand", 0.6), rough = People.finer(p), back = People.shadowed(p, { color: 0x050505, soft: 0.25 }), s = studio(0x8c8c8c);
  // a hood over the hair, so that it isn't his
  p.update(0.016, true); s.add(p.root); p.root.updateWorldMatrix(true, true);
  const head = p.bones.Head.getWorldPosition(V(0, 0, 0)), hood = new THREE.SphereGeometry(1, 96, 64), a = hood.attributes.position, v = V(0, 0, 0);
  for (let k = 0; k < a.count; k++) { v.fromBufferAttribute(a, k); const low = Math.max(0, -v.y); v.x *= 0.128 + 0.075 * low ** 1.6 + 0.004 * Math.sin(v.y * 9 + v.z * 5); v.z *= 0.14 + 0.05 * low; v.y *= v.y > 0 ? 0.172 : 0.2; a.setXYZ(k, v.x, v.y, v.z); }
  const cloth = new THREE.Mesh(hood, new THREE.MeshBasicMaterial({ color: 0x050505 })); cloth.position.copy(head).add(V(0.004, 0.075, -0.015)); cloth.rotation.z = 0.06; s.add(cloth);
  const cam = new THREE.PerspectiveCamera(22, 0.78, 0.1, 10); cam.position.copy(head).add(V(0.1, 0.06, 1.55)); cam.lookAt(head.x, head.y - 0.005, head.z);
  const c = shoot(s, cam, 250, 320, { hard: 1.05 });
  back(); rough(); p.dispose(); hood.dispose();
  return (made.you = c);
}
const wrapText = (x, text, w) => { const out = [""]; for (const word of text.split(" ")) { if (x.measureText(out.at(-1) + word).width > w) out.push(""); out[out.length - 1] += word + " "; } return out; };
/** MISSING. who: names of people, or "you". One face large, or all of them side by side. */
export async function poster(who, { head, since, body, foot, names, strange = false }) {
  const c = U.el("canvas"); c.width = 720; c.height = 960;
  const x = c.getContext("2d"), one = who.length === 1;
  x.fillStyle = "#ddd3ba"; x.fillRect(0, 0, 720, 960);
  // rain has been at it
  for (let i = 0; i < 46; i++) { x.fillStyle = `rgba(104,84,48,${0.03 + (i % 4) * 0.018})`; x.beginPath(); x.ellipse((i * 197) % 720, (i * 331) % 960, 14 + ((i * 7) % 80), 10 + ((i * 11) % 60), i, 0, 7); x.fill(); }
  x.fillStyle = "#1a140e"; x.textAlign = "center";
  x.font = `bold 142px ${FACE}`; x.fillText(head, 360, 158);
  x.font = `31px ${FACE}`; x.fillText(since, 360, 210);
  const w = one ? 330 : 152, h = one ? 416 : 194, top = 244;
  for (const [i, n] of who.entries()) {
    const px = one ? 360 : 105 + i * 170, pic = n === "you" ? await nobody() : await portrait(n);
    x.save(); x.translate(px, top + h / 2); x.rotate(one ? 0 : (i % 2 ? 1 : -1) * 0.008);
    if (strange) { x.save(); x.beginPath(); x.rect(-w / 2, -h / 2, w, h); x.clip(); x.filter = "blur(17px)"; x.drawImage(pic, -w / 2 - 20, -h / 2 - 20, w + 40, h + 40); x.restore(); } else x.drawImage(pic, -w / 2, -h / 2, w, h);
    x.lineWidth = 2; x.strokeStyle = "#1a140e"; x.strokeRect(-w / 2, -h / 2, w, h); x.restore();
    x.font = `${one ? 46 : 27}px ${FACE}`; x.save(); if (strange) x.filter = "blur(7px)"; x.fillText(names[i], px, top + h + (one ? 52 : 40)); x.restore();
  }
  x.font = `33px ${FACE}`;
  let y = one ? 772 : 540; for (const l of wrapText(x, body, 610)) { x.fillText(l, 360, y); y += 44; }
  x.font = `italic 35px ${FACE}`; x.fillText(foot, 360, 916);
  // creases, where it was folded into a pocket
  for (const [a, b, dx, dy] of [[0, 480, 720, 0], [360, 0, 0, 960]]) { const g = dx ? x.createLinearGradient(0, b - 5, 0, b + 5) : x.createLinearGradient(a - 5, 0, a + 5, 0); g.addColorStop(0, "rgba(60,44,20,0)"); g.addColorStop(0.45, "rgba(60,44,20,.2)"); g.addColorStop(0.55, "rgba(255,248,226,.32)"); g.addColorStop(1, "rgba(255,248,226,0)"); x.fillStyle = g; x.fillRect(dx ? 0 : a - 5, dx ? b - 5 : 0, dx || 10, dy || 10); }
  return c;
}
/** The four of them, last summer. Three have been scratched out, gently, with a pin. */
export async function photograph() {
  await People.load();
  const s = studio(0xb9b9b9), all = [];
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(9, 4), W.surface("worn_plaster_wall", 0xb0aca4)), ground = new THREE.Mesh(new THREE.PlaneGeometry(9, 5).rotateX(-Math.PI / 2), W.surface("brown_mud_leaves_01", 0xaaaaaa));
  wall.position.set(0, 1.9, -0.9); s.add(wall, ground);
  for (const [n, x, z, ry, at] of [["ines", -0.98, 0, 0.16, 0.1], ["wren", -0.36, 0.1, 0.04, 0.5], ["tobias", 0.98, 0, -0.18, 0.3]]) { const p = await People.person(n, "stand", at); p.root.position.set(x, 0, z); p.root.rotation.y = ry; p.update(0.016, true); s.add(p.root); all.push(p); }
  const cam = new THREE.PerspectiveCamera(33, 1.5, 0.1, 20); cam.position.set(0.02, 1.42, 4.15); cam.lookAt(0.02, 1.06, 0);
  const shot = shoot(s, cam, 720, 480, { warm: 1, hard: 1.05, lift: 0.06 });
  const heads = all.map((p) => { const v = p.bones.Head.getWorldPosition(V(0, 0, 0)).add(V(0, 0.07, 0)).project(cam); p.dispose(); return [(v.x + 1) * 360, (1 - v.y) * 240]; });
  const c = U.el("canvas", "photo"); c.width = 780; c.height = 610;
  const x = c.getContext("2d"); x.fillStyle = "#d9ccaa"; x.fillRect(0, 0, 780, 610); x.drawImage(shot, 30, 30);
  for (const [i, [hx, hy]] of heads.entries()) for (let k = 0; k < 120; k++) { const a = k * 2.4 + i, r = 34 * Math.sqrt(((k * 37) % 120) / 120), l = 12 + ((k * 13) % 26); x.strokeStyle = `rgba(240,232,208,${0.5 + ((k * 7) % 5) * 0.1})`; x.lineWidth = 0.8 + (k % 3) * 0.6; const px = 30 + hx + Math.cos(a) * r * 0.8, py = 30 + hy + Math.sin(a) * r, d = 0.7 + Math.sin(k) * 0.6; x.beginPath(); x.moveTo(px - Math.cos(d) * l, py - Math.sin(d) * l); x.lineTo(px + Math.cos(d) * l, py + Math.sin(d) * l); x.stroke(); }
  x.fillStyle = "#3a2c18"; x.font = `italic 34px ${FACE}`; x.textAlign = "center"; x.fillText(D.PHOTO_BACK, 390, 566);
  c.setAttribute("role", "img"); c.setAttribute("aria-label", D.PHOTO_ALT);
  return c;
}
