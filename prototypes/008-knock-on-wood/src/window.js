// The window with the night outside: a sash window with its mouldings, its sill and its catch, and long drapes on a rod.
import * as W from "./world.js";
import * as Goods from "./goods.js";
import { windowGlass } from "./rain.js";
import { rbox, turn, sweep, moulding, put } from "./make.js";

const { THREE, G } = W;
const PW = 0.86, PH = 1.2; // the glass
const ROD = 0.9;           // how high the rod is above the middle of the glass

/** y, scale: where it will hang, so that the drapes end just above the floor. */
export function makeWindow({ y = 1.55, scale = 1 } = {}) {
  const g = new THREE.Group(), state = { rain: 1, beat: 0, day: 0, red: 0, flash: 0 };
  const glass = windowGlass(W.tex("outside", true)), u = glass.uniforms;
  const oak = W.surface("dark_wooden_planks", 0x7b6350), brass = new THREE.MeshStandardMaterial({ color: 0x7a5c30, metalness: 0.85, roughness: 0.42 }), iron = new THREE.MeshStandardMaterial({ color: 0x2c2723, metalness: 0.7, roughness: 0.5 });
  put(g, new THREE.PlaneGeometry(PW, PH), glass, 0, 0, 0);
  // the casing: a moulding mitred round the opening, a head above it, a sill with a round nose and its apron
  const flat = (geo) => geo.rotateX(Math.PI / 2);
  put(g, flat(moulding(PW, PH, [[-0.004, 0], [-0.004, 0.034], [0.012, 0.042], [0.026, 0.034], [0.05, 0.036], [0.068, 0.05], [0.082, 0.058], [0.098, 0.05], [0.104, 0.03], [0.106, 0]])), oak);
  put(g, rbox(PW + 0.27, 0.035, 0.085, 0.012, 6), oak, 0, PH / 2 + 0.122, 0.036);
  put(g, rbox(PW + 0.22, 0.022, 0.066, 0.009, 6), oak, 0, PH / 2 + 0.098, 0.03);
  put(g, rbox(PW + 0.3, 0.036, 0.15, 0.016, 8), oak, 0, -PH / 2 - 0.03, 0.055);
  put(g, rbox(PW + 0.2, 0.09, 0.03, 0.01, 6), oak, 0, -PH / 2 - 0.095, 0.014);
  // two sashes, the lower one nearer to you; each has four lights
  const bead = [[-0.006, 0], [-0.006, 0.012], [0, 0.019], [0.012, 0.021], [0.034, 0.02], [0.036, 0]];
  for (const [s, z] of [[1, 0.002], [-1, 0.018]]) {
    const w = PW - 0.07, h = PH / 2 - 0.05, cy = s * (PH / 4 - 0.004), sash = new THREE.Group();
    put(sash, flat(moulding(w, h, bead)), oak);
    if (s < 0) { put(sash, rbox(w + 0.07, 0.03, 0.02, 0.006, 5), oak, 0, h / 2 + 0.018, 0.008); }
    const bar = (len) => { const p = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; p.push([Math.cos(a) * 0.0095, Math.sin(a) * 0.014]); } return new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, b))), { depth: len, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -len / 2); };
    put(sash, bar(h + 0.01).rotateX(Math.PI / 2), oak, 0, 0, 0.001);
    put(sash, bar(w + 0.01).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), oak, 0, 0, 0.0005);
    sash.position.set(0, cy, z);
    g.add(sash);
    if (s < 0) { const y0 = cy; g.userData.wind = (k) => { sash.position.y = y0 + 0.5 * k; }; }
  }
  // the catch, and two lifts worn bright by hands
  put(g, turn([[0, 0], [0.017, 0], [0.018, 0.004], [0.011, 0.007], [0.008, 0.012], [0, 0.013]], { round: true, seg: 40 }), brass, 0, 0.035, 0.038);
  put(g, sweep([[0, 0.046, 0.038], [0.018, 0.048, 0.044], [0.04, 0.045, 0.045], [0.052, 0.047, 0.042]], 0.0042, { seg: 40, sides: 14 }), brass);
  for (const s of [-1, 1]) put(g, sweep([[-0.024, 0, 0], [-0.02, 0.002, 0.014], [0, 0.003, 0.02], [0.02, 0.002, 0.014], [0.024, 0, 0]], 0.004, { seg: 40, sides: 14 }), brass, s * 0.21, -PH / 2 + 0.028, 0.036);

  // the rod on its brackets, and the drapes
  const long = (y - 0.012) / scale + ROD - 0.03, cloth = drapery();
  put(g, new THREE.CylinderGeometry(0.0115, 0.0115, 1.72, 28).rotateZ(Math.PI / 2), iron, 0, ROD, 0.105);
  for (const s of [-1, 1]) {
    put(g, turn([[0, 0], [0.011, 0], [0.019, 0.006], [0.012, 0.014], [0.014, 0.02], [0.026, 0.034], [0.028, 0.048], [0.02, 0.062], [0.008, 0.072], [0.006, 0.08], [0, 0.084]], { round: true, seg: 40 }).rotateZ(-s * Math.PI / 2), iron, s * 0.858, ROD, 0.105);
    put(g, sweep([[0, -0.035, -0.005], [0, -0.03, 0.04], [0, -0.022, 0.085], [0, -0.013, 0.105]], 0.006, { seg: 40, sides: 14 }), iron, s * 0.8, ROD, 0);
    put(g, turn([[0, 0], [0.026, 0], [0.026, 0.005], [0.014, 0.009], [0, 0.01]], { round: true, seg: 36 }).rotateX(Math.PI / 2), iron, s * 0.8, ROD - 0.035, -0.002);
    if (Goods.has("drape")) {
      const hang = new THREE.Group(), wide = 0.4, d = Goods.good("drape", { h: 1 }), k = d.userData.size.x;
      d.traverse((m) => { if (m.isMesh) { m.material = cloth; m.castShadow = m.receiveShadow = true; } });
      d.position.y = -1;
      hang.add(d);
      hang.scale.set((s * wide) / k, long, 1.15);
      hang.position.set(s * 0.615, ROD - 0.03, 0.1);
      g.add(hang);
      for (let i = 0; i < 7; i++) {
        const x = s * (0.615 + (i / 6 - 0.5) * (wide - 0.03)), t = new THREE.TorusGeometry(0.0185, 0.0024, 14, 40);
        put(g, t, brass, x, ROD - 0.0075, 0.105, 0, Math.PI / 2 + Math.sin(i * 2.7 + s) * 0.25, 0);
      }
      const at = hang.rotation, ph = s * 1.3;
      W.onFrame(() => { at.x = (Math.sin(G.time * 0.31 + ph) + Math.sin(G.time * 0.83 + ph * 2)) * 0.0022; at.z = Math.sin(G.time * 0.23 + ph) * 0.0016; });
    }
  }
  W.onFrame((dt) => {
    const falls = state.rain && (!state.beat || Math.sin(G.time * 4.2) > 0.2) ? 1 : 0;
    u.t.value += dt * falls;
    u.wind.value += dt * falls;
    u.amount.value += (state.rain - u.amount.value) * Math.min(1, dt * 1.5);
    u.day.value = state.day ? 1 : 0;
    u.red.value += (state.red - u.red.value) * Math.min(1, dt * 0.8);
    u.flash.value = state.flash;
  });
  g.state = state;
  g.userData.cloth = cloth;
  return g;
}
W.useWindow(makeWindow);
/** Old velvet: dark in the folds, a dull bloom where it turns away. */
function drapery() {
  return new THREE.MeshPhysicalMaterial({ color: 0x5a1f1c, vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x5c2620), envMapIntensity: 0.4 });
}
