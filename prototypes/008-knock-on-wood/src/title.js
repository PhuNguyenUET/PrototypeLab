// The picture behind the menu: the game as somebody left it. The board, three pieces, one of them without its head, and the
// tall chair at the end of the table. It is empty. When it lightens, it is not always.
import * as W from "./world.js";
import * as M from "./minis.js";
import * as A from "./audio.js";
import * as T from "./table.js";
import * as D from "./data.js";
import * as Blood from "./blood.js";
import { sitting, flicker, END, pace } from "./girl.js";

const { THREE, G } = W;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FROM = V(0.03, 1.035, 0.94), TO = V(-0.27, 0.955, -0.4);
let end = null;

/** P: the parlour. Put away again with close(). */
export function open(P) {
  close();
  const g = new THREE.Group(), L = W.lights, was = { hemi: L.hemi.intensity, spot: L.base.spot, fill: L.base.fill, cold: L.cold.intensity }, coldAt = L.cold.position.clone();
  W.scene.add(g);
  P.tall.visible = true;
  T.T.side.visible = false;
  const board = M.board("wood", T.SIDE), wood = D.ACTS[0];
  board.position.y = T.BOARD_Y;
  g.add(board);
  const scene = M.scenery("wood", wood.scenery, T.SIDE, 1);
  scene.position.y = T.BOARD_Y;
  g.add(scene);
  const stand = (id, x, z, ry, o) => { const f = M.figure(id, { h: 0.14, finish: "oak", ...o }); f.position.set(x, T.BOARD_Y, z); f.rotation.y = ry; g.add(f); return f; };
  // they stand with their backs to you, facing the chair
  stand("guard", 0.02, 0.27, Math.PI + 0.25);
  stand("hunter", 0.2, 0.13, Math.PI + 0.5);
  stand("wizard", 0.12, 0.38, Math.PI - 0.1, { head: "bare" });
  const head = M.looseHead("wizard", { h: 0.034, finish: "oak" });
  head.position.set(0.215, T.BOARD_Y + 0.012, 0.405);
  head.rotation.set(1.35, 0.4, 0.9);
  g.add(head);
  Blood.pool(g, 0.17, T.BOARD_Y, 0.4, 0.034, { dur: 0 });
  T.T.die.position.set(0.33, T.BOARD_Y + T.T.die.size / 2, 0.24);
  T.T.die.rotation.set(0, 0.7, 0);
  L.base.spot = 1.25;
  L.base.fill = 0.75;
  L.hemi.intensity = 0.16;
  // the night comes in from behind the chair and draws its edge
  L.cold.position.set(0.75, 1.75, -1.9);
  L.cold.intensity = 1.5;

  let sitter = null, live = true;
  sitting().then((p) => {
    if (!live) return p.dispose();
    p.there(0);
    g.add(p.root);
    sitter = p;
  }).catch(() => {});

  let t = 0, next = 6, flash = -1, n = 0;
  const off = W.onFrame((dt) => {
    t += dt;
    const k = G.reducedFlicker ? 0.4 : 1;
    W.rig.pos.set(FROM.x + Math.sin(t * 0.11) * 0.045 * k, FROM.y + Math.sin(t * 0.17 + 1) * 0.012 * k, FROM.z - 0.05 * (1 - Math.cos(t * 0.09)) * k);
    W.rig.look.copy(TO);
    if (t > next) { flash = 0; n++; next = t + 11 + Math.random() * 9; A.play("thunder", { gain: 0.16, delay: 0.9 + Math.random(), low: 900 }); }
    if (flash < 0) return;
    flash += dt * pace.k;
    // she is there in every second one, comes and goes with the light, and has turned her head a little further each time
    const s = flicker(flash);
    P.window.state.flash = s;
    L.cold.intensity = 1.5 + s * 26;
    if (sitter) { sitter.there(n % 2 === 0 ? Math.min(1, s * 2.6) : 0); sitter.p.look = n > 2 ? W.camera.position : null; }
    if (flash > END) { flash = -1; P.window.state.flash = 0; L.cold.intensity = 1.5; sitter?.there(0); }
  });
  W.camTo(FROM.toArray(), TO.toArray(), 0, 42);
  end = () => {
    live = false;
    off();
    Blood.release(g);
    W.scene.remove(g);
    sitter?.dispose();
    L.hemi.intensity = was.hemi; L.base.spot = was.spot; L.base.fill = was.fill; L.cold.intensity = was.cold;
    L.cold.position.copy(coldAt);
    P.window.state.flash = 0;
    T.T.side.visible = true;
    T.restDie();
  };
}
export function close() { end?.(); end = null; }
