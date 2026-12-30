// The wood behind Alder Lane: real trunks in a morning fog, leaves underfoot, and a hole that has been dug.
import * as W from "./world.js";
import * as M from "./minis.js";
import * as Goods from "./goods.js";

const { THREE, model, surface } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const MODELS = ["tree_stump_01", "dead_tree_trunk", "rock_moss_set_01", "rusted_spade_01"];
export const load = () => Promise.all([W.loadModels(null, MODELS), Goods.need(["fern"]), M.load(["beech", "beechfar"].filter((n) => !M.ready(n))), W.texturesReady(["forest_leaves_03", "brown_mud_leaves_01"])]);
export const HOLE = V(0, 0, 0.15);

const wave = (x, z) => Math.sin(x * 0.7 + 1) * Math.sin(z * 0.6) * 0.09 + Math.sin(x * 1.9 + z * 0.8) * Math.sin(z * 2.3) * 0.028 + Math.sin(x * 5.1 + 2) * Math.sin(z * 4.7 + x) * 0.009;
const edge = (a) => 1 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7) + 0.03 * Math.sin(a * 13 + 2);
/** How high the ground is. fill 0: the hole stands open, with what came out of it beside it. 1: filled, a low mound. */
function height(x, z, fill) {
  if (fill === 2) return wave(x, z); // nobody has dug here
  const dx = x - HOLE.x, dz = z - HOLE.z, r = Math.hypot(dx / 0.52, dz / 0.42) / edge(Math.atan2(dz, dx)), far = Math.min(1, Math.max(0, (Math.hypot(dx, dz) - 0.7) / 1.4));
  const wall = 1 - Math.min(1, Math.max(0, (r - 0.8) / 0.24)), pit = wall * wall * (3 - 2 * wall);
  const lump = Math.sin(x * 23 + z * 9) * Math.sin(z * 27 - x * 5) * 0.012 + Math.sin(x * 61) * Math.sin(z * 53) * 0.005;
  const hx = (x - 0.98) / 0.46, hz = (z - 0.02) / 0.62, heap = Math.exp(-(hx * hx + hz * hz) * 1.25), rim = Math.exp(-(((r - 1.12) / 0.13) ** 2)) * 0.035;
  const open = -0.5 * pit + heap * (0.34 + lump * 3) + rim + lump * (pit + heap), shut = 0.11 * Math.exp(-((r / 0.95) ** 2) * 1.3) + heap * 0.035 + lump * Math.exp(-r * r * 0.5) * 1.2;
  return wave(x, z) * (0.25 + 0.75 * far) + open * (1 - fill) + shut * fill;
}
const bare = (x, z, fill) => { if (fill === 2) return 0; const dx = x - HOLE.x, dz = z - HOLE.z, r = Math.hypot(dx / 0.52, dz / 0.42), hx = (x - 0.98) / 0.56, hz = (z - 0.02) / 0.76; return Math.min(1, Math.max(0, 1.75 - r * 1.35) + Math.max(0, 1.25 - (hx * hx + hz * hz)) * (1 - 0.35 * fill)); };

export function wood({ clear = null, rows = 1, dug = true } = {}) {
  const g = new THREE.Group(), N = 230, SIZE = 26, geo = new THREE.PlaneGeometry(1, 1, N, N), p = geo.attributes.position, uv = geo.attributes.uv, soil = new Float32Array(p.count), at = [];
  // fine where the hole is, coarse far away
  for (let i = 0; i < p.count; i++) { const w = (k) => Math.sign(k) * (Math.abs(k) * 0.12 + Math.abs(k) ** 3 * 0.88) * SIZE, x = w(p.getX(i) * 2), z = -w(p.getY(i) * 2); at.push([x, z]); uv.setXY(i, x * 0.42, -z * 0.42); }
  geo.setAttribute("soil", new THREE.BufferAttribute(soil, 1));
  const leaves = surface("forest_leaves_03", 0x8d8a80).clone(), mud = W.tex("brown_mud_leaves_01_diff", true);
  for (const k of ["map", "normalMap", "roughnessMap"]) if (leaves[k]) leaves[k].wrapS = leaves[k].wrapT = THREE.RepeatWrapping;
  mud.wrapS = mud.wrapT = THREE.RepeatWrapping;
  leaves.onBeforeCompile = (s) => {
    s.uniforms.mud = { value: mud };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float soil; varying float vSoil;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSoil = soil;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vSoil; uniform sampler2D mud;")
      .replace("#include <map_fragment>", "#include <map_fragment>\n{ vec3 e = texture2D(mud, vMapUv * 2.6).rgb ; e = vec3(dot(e, vec3(.4, .45, .15))) * vec3(.66, .36, .19); float l = dot(diffuseColor.rgb, vec3(.33)); diffuseColor.rgb = mix(diffuseColor.rgb, e, smoothstep(.35, .7, vSoil + (l - .12) * -1.6)); }");
  };
  const ground = new THREE.Mesh(geo, leaves); ground.receiveShadow = ground.castShadow = true;
  g.add(ground);
  const shape = (fill) => { for (let i = 0; i < p.count; i++) { const [x, z] = at[i], y = height(x, z, fill), d = Math.hypot(x - HOLE.x, z - HOLE.z) || 1, down = d < 0.9 ? y : 0; p.setXYZ(i, x, y, z);
      uv.setXY(i, (x - down * (x - HOLE.x) / d) * 0.42, -(z - down * (z - HOLE.z) / d) * 0.42); /* the picture runs down the sides of the hole instead of being pulled long */ soil[i] = bare(x, z, fill); } p.needsUpdate = uv.needsUpdate = geo.attributes.soil.needsUpdate = true; geo.computeVertexNormals(); };
  shape(dug ? 0 : 2);
  const put = (o, x, z, ry = 0, sink = 0.02) => { o.position.set(x, height(x, z, dug ? 0 : 2) - sink, z); o.rotation.y = ry; g.add(o); return o; };
  const free = (x, z, r) => !clear || !clear(x, z, r);

  // the near trunks
  const bark = [0x6b665c, 0x5d5a52, 0x756d60];
  for (const [i, [x, z, h, ry]] of [[-1.9, -2.5, 7.2, 0.4], [2.35, -2.2, 6.4, 2.6], [0.55, -4.1, 8, 4.4], [-3.6, -0.6, 7.5, 1.4], [3.7, 0.4, 7, 5.2], [-2.7, 2.6, 6.8, 3.3], [2.6, 3.2, 7.6, 0.9], [-0.9, -6.3, 8.5, 2]].entries()) {
    if (free(x, z, 0.5)) put(M.prop("beech", { h, tint: bark[i % 3] }), x, z, ry, 0.12);
  }
  // along the way you run
  if (rows > 1) for (let i = 0; i < 15; i++) { const side = i % 2 ? 1 : -1, z = 2.5 - i * 1.25, x = side * (1.85 + ((i * 37) % 10) * 0.11); put(M.prop(i % 3 ? "beechfar" : "beech", { h: 6 + (i % 4), tint: bark[i % 3] }), x, z, i * 1.7, 0.12); }
  // and the rest of the wood, row behind row
  const src = M.prop("beechfar", { h: 1, tint: 0x5e5b54 }), one = src.userData.parts.body, places = [];
  let s = 77; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 92 * rows; i++) { const a = rnd() * 6.283, d = 5.2 + rnd() ** 0.8 * 12 * rows, x = Math.cos(a) * d, z = Math.sin(a) * d - (rows > 1 ? d * 0.6 : 0); if (free(x, z, 0.8)) places.push([x, z, 5.5 + rnd() * 4, rnd() * 6.283, (rnd() - 0.5) * 0.09]); }
  const many = new THREE.InstancedMesh(one.geometry, new THREE.MeshStandardMaterial({ color: 0x3d3a35, roughness: 1 }), places.length), m = new THREE.Matrix4();
  places.forEach(([x, z, h, ry, lean], i) => many.setMatrixAt(i, m.compose(V(x, height(x, z, 0) - 0.15, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, ry, lean)), V(h * 0.8, h, h * 0.8))));
  many.frustumCulled = false; g.add(many);

  const stump = put(model("tree_stump_01", { h: 0.42 }), 1.95, -1.05, 0.7, 0.05), log = put(model("dead_tree_trunk", { max: 2.6 }), -2.4, 0.95, 0.9, 0.08), rocks = put(model("rock_moss_set_01", { max: 1.7 }), -1.35, -1.75, 2.2, 0.07);
  for (const o of [stump, log, rocks]) if (!free(o.position.x, o.position.z, 0.6)) o.removeFromParent();
  for (const [x, z, h, ry] of [[-1.35, 1.05, 0.44, 1], [1.75, 1.5, 0.5, 2.4], [-1.75, -1.1, 0.56, 4], [1.15, -1.9, 0.5, 0.3], [2.75, -0.7, 0.6, 5], [-0.75, -2.9, 0.62, 3.2], [-2.9, -2, 0.7, 2], [0.95, 2.3, 0.4, 1.7], [-0.4, 3, 0.5, 3.9]]) if (free(x, z, 0.4)) put(Goods.good("fern", { h, mat: (q) => { q.color.multiplyScalar(0.62); q.side = THREE.DoubleSide; } }), x, z, ry, 0.03);
  // fog that lies between the trunks
  const haze = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0x8a96a6, opacity: dug ? 0.13 : 0.015, map: W.canvasTex(256, 64, (c) => { const q = c.createRadialGradient(128, 32, 4, 128, 32, 126); q.addColorStop(0, "rgba(190,200,212,.8)"); q.addColorStop(1, "rgba(190,200,212,0)"); c.clearRect(0, 0, 256, 64); c.save(); c.translate(0, 24); c.scale(1, 0.25); c.fillStyle = q; c.fillRect(0, -100, 256, 260); c.restore(); }) });
  const veils = [[0, -3.2, 9, 1.3], [-2, -5.5, 12, 2.2], [3, -7, 13, 2.8], [0.5, -9, 16, 3.6]].map(([x, z, w, h]) => { const v = new THREE.Mesh(new THREE.PlaneGeometry(w, h), haze); v.position.set(x, 0.45, z); g.add(v); return v; });
  return { group: g, height: (x, z, f = 0) => height(x, z, f), shape, tick: (t) => veils.forEach((v, i) => { v.position.x = Math.sin(t * 0.05 + i * 1.7) * 1.4; }) };
}
/** The spade, stood in the heap by its blade. */
export function spade(f) {
  const g = new THREE.Group(), o = model("rusted_spade_01", { max: 1.05 }), v = V(0, 0, 0), b = new THREE.Box3().setFromObject(o).getSize(v);
  if (b.z > b.y) o.rotation.x = Math.PI / 2; else if (b.x > b.y) o.rotation.z = Math.PI / 2;
  g.add(o); g.updateMatrixWorld(true);
  const q = new THREE.Box3().setFromObject(o); o.position.y -= q.min.y;
  g.position.set(0.98, f.height(0.98, 0.0) - 0.17, 0.0); g.rotation.set(0.08, 0.9, -0.16);
  return g;
}
