// Buttons are pieces of the box: charred splintered wood with bent nails, dark turned discs with an iron rim, red wax,
// planks, and old stained vellum. All drawn once here and handed to the stylesheet as pictures (--skin-*).
let q = 17;
const r = () => ((q = (q * 16807) % 2147483647) / 2147483647);
const make = (w, h, draw) => {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  return c.toDataURL();
};
const dot = (x, px, py, rad, fill) => { x.fillStyle = fill; x.beginPath(); x.arc(px, py, rad, 0, 7); x.fill(); };
const line = (x, pts, style, width) => { x.strokeStyle = style; x.lineWidth = width; x.lineCap = "round"; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };

/** A forged nail head, hammered in crooked: the end of its shank is bent flat over the wood. */
function nail(x, px, py, rad, bend) {
  dot(x, px + 1, py + 2, rad * 1.35, "#0009");
  line(x, [[px + bend * rad * 0.4, py + rad * 0.5], [px + bend * rad * 1.7, py + rad * 1.05]], "#0d0a08", rad * 0.8);
  line(x, [[px + bend * rad * 0.5, py + rad * 0.45], [px + bend * rad * 1.6, py + rad * 0.95]], "#4e4640", rad * 0.3);
  // a rough four-sided head, rusted at the edge
  const pts = [[-1, -0.7], [0.55, -1.05], [1.05, 0.5], [-0.45, 1]].map(([a, b]) => [px + a * rad, py + b * rad]);
  const g = x.createLinearGradient(px - rad, py - rad, px + rad, py + rad);
  g.addColorStop(0, "#9d9183"); g.addColorStop(0.45, "#4b433c"); g.addColorStop(1, "#171311");
  x.fillStyle = g; x.beginPath(); pts.forEach((p) => x.lineTo(...p)); x.closePath(); x.fill();
  x.strokeStyle = "#6b2f14aa"; x.lineWidth = 1.5; x.stroke();
  line(x, [[px - rad * 0.5, py - rad * 0.45], [px + rad * 0.2, py - rad * 0.6]], "#e6dccb88", 1.5);
}
/** A strip of wood torn at both ends. tone: [dark, mid, light]. */
function strip(w, h, { tone = ["#0e0805", "#21130a", "#3a2616"], nails = 1, side = 0, split = false } = {}) {
  return make(w, h, (x) => {
    const edge = () => {
      x.beginPath();
      const top = 4, bot = h - 5;
      x.moveTo(20, top + r() * 3);
      for (let i = 1; i <= 8; i++) x.lineTo(20 + (i / 8) * (w - 40), top + r() * 4 - 1);
      for (let y = top; y < bot; y += 7) x.lineTo(w - 4 - r() * 16 - (r() < 0.25 ? 8 : 0), y + 3 + r() * 3);
      x.lineTo(w - 20, bot);
      for (let i = 7; i >= 1; i--) x.lineTo(20 + (i / 8) * (w - 40), bot + r() * 4 - 2);
      for (let y = bot; y > top; y -= 7) x.lineTo(4 + r() * 16 + (r() < 0.25 ? 8 : 0), y - 3 - r() * 3);
      x.closePath();
    };
    edge();
    x.save();
    x.clip();
    x.fillStyle = tone[1]; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const y = r() * h, a = 2 + r() * 5, f = r() * 6;
      line(x, Array.from({ length: 12 }, (_, k) => [(k / 11) * w, y + Math.sin(k * 0.8 + f) * a * 0.4]), r() < 0.6 ? tone[0] : tone[2], 0.6 + r() * 2.2);
    }
    // char: scales of burnt wood towards the ends and edges
    for (let i = 0; i < 70; i++) {
      const px = r() < 0.5 ? r() * w * 0.22 : w - r() * w * 0.22, py = r() * h;
      line(x, [[px, py], [px + r() * 9 - 4, py + r() * 7 - 3], [px + r() * 14 - 7, py + r() * 9 - 4]], "#000a", 1 + r());
    }
    const shade = x.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, "#ffd9a826"); shade.addColorStop(0.16, "#0000"); shade.addColorStop(0.75, "#0000"); shade.addColorStop(1, "#000c");
    x.fillStyle = shade; x.fillRect(0, 0, w, h);
    if (split) {
      line(x, [[w * 0.3, 0], [w * 0.37, h * 0.3], [w * 0.33, h * 0.55], [w * 0.41, h]], "#000", 4);
      line(x, [[w, h * 0.45], [w * 0.8, h * 0.55], [w * 0.64, h * 0.5]], "#000c", 2.5);
    }
    x.restore();
    edge();
    x.strokeStyle = "#00000099"; x.lineWidth = 1.5; x.stroke();
    nail(x, side ? w - 30 : 30, h * 0.36, 8, side ? -1 : 1);
    if (nails > 1) nail(x, side ? 30 : w - 30, h * 0.44, 8, side ? 1 : -1);
  });
}
/** The seals: what the order does, in the colour of its line. */
const WAX = { hit: ["#a3261a", "#6d100b", "#430704", "#3a0503", "#ffb0a044"], heal: ["#3f8a38", "#1c5520", "#0b2f10", "#07260b", "#b8ffb044"], help: ["#3a6fc4", "#173f86", "#0a2250", "#071b42", "#b0ccff44"], curse: ["#8240b4", "#4b1d74", "#2a0c45", "#210838", "#dcb0ff44"] };
/** A turned disc with an iron rim; wax: a seal pressed into it. */
function disc(wax) {
  return make(160, 160, (x) => {
    const c = 80;
    const rim = x.createLinearGradient(20, 10, 130, 150);
    rim.addColorStop(0, "#8d847a"); rim.addColorStop(0.45, "#37302b"); rim.addColorStop(1, "#141110");
    dot(x, c, c, 78, rim);
    dot(x, c, c, 68, "#080504");
    const wood = x.createRadialGradient(c - 20, c - 24, 6, c, c, 66);
    wood.addColorStop(0, "#3d2818"); wood.addColorStop(1, "#150c06");
    dot(x, c, c, 65, wood);
    x.lineWidth = 1.2;
    for (let i = 10; i < 64; i += 4 + r() * 3) { x.strokeStyle = r() < 0.5 ? "#00000077" : "#8a603522"; x.beginPath(); x.ellipse(c + r() * 4 - 2, c + r() * 4 - 2, i, i * (0.95 + r() * 0.08), r() * 3, 0, 7); x.stroke(); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.3; dot(x, c + Math.cos(a) * 73, c + Math.sin(a) * 73, 3, "#1a1512"); dot(x, c + Math.cos(a) * 73 - 1, c + Math.sin(a) * 73 - 1, 1.6, "#a39a8e"); }
    if (wax) {
      x.beginPath();
      for (let i = 0; i <= 40; i++) { const a = (i / 40) * 6.283, d = 56 + Math.sin(a * 5) * 3 + r() * 5; x.lineTo(c + Math.cos(a) * d, c + Math.sin(a) * d); }
      const red = x.createRadialGradient(c - 18, c - 22, 4, c, c, 62);
      red.addColorStop(0, wax[0]); red.addColorStop(0.7, wax[1]); red.addColorStop(1, wax[2]);
      x.fillStyle = red; x.shadowColor = "#000b"; x.shadowBlur = 8; x.shadowOffsetY = 3; x.fill(); x.shadowColor = "#0000";
      x.strokeStyle = wax[3]; x.lineWidth = 3; x.beginPath(); x.arc(c, c, 44, 0, 7); x.stroke();
      x.strokeStyle = wax[4]; x.lineWidth = 1.5; x.beginPath(); x.arc(c, c + 1.5, 45, 0.4, 2.7); x.stroke();
    }
  });
}
/** Old stained vellum, its edges burnt. */
function vellum() {
  return make(240, 240, (x, w) => {
    const edge = () => {
      x.beginPath();
      const n = 26;
      for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) {
        const t = 3 + (i / n) * (w - 6), d = 2 + r() * 4 + (r() < 0.06 ? 6 : 0);
        x.lineTo(...[[t, d], [w - d, t], [w - t, w - d], [d, w - t]][s]);
      }
      x.closePath();
    };
    edge();
    x.save();
    x.clip();
    x.fillStyle = "#bba376"; x.fillRect(0, 0, w, w);
    for (let i = 0; i < 26; i++) {
      const px = r() * w, py = r() * w, rad = 10 + r() * 45, g = x.createRadialGradient(px, py, 1, px, py, rad);
      g.addColorStop(0, r() < 0.5 ? "#8a6a3a2e" : "#d8c49430"); g.addColorStop(1, "#0000");
      dot(x, px, py, rad, g);
    }
    for (let i = 0; i < 1400; i++) { x.fillStyle = r() < 0.5 ? "#4a2c1018" : "#fff0c814"; x.fillRect(r() * w, r() * w, 1 + r() * 2, 1); }
    for (const [width, colour] of [[34, "#6a3c1530"], [20, "#4a240a66"], [9, "#1c0c03cc"]]) { edge(); x.strokeStyle = colour; x.lineWidth = width; x.filter = `blur(${width / 6}px)`; x.stroke(); }
    x.filter = "none";
    x.restore();
  });
}

export function dress(root = document.documentElement) {
  q = 17;
  const set = (name, url) => root.style.setProperty("--skin-" + name, `url("${url}")`);
  for (let i = 0; i < 4; i++) set("wood" + i, strip(320, 80, { side: i % 2 }));
  set("big", strip(360, 90, { nails: 2 }));
  set("off", strip(320, 80, { tone: ["#2b2927", "#45423f", "#55524e"], split: true }));
  for (let i = 0; i < 3; i++) set("plank" + i, strip(420, 90, { tone: ["#170d06", "#33200f", "#4d3319"], nails: 2, side: i % 2 }));
  for (let i = 0; i < 3; i++) set("disc" + i, disc(false));
  set("wax", disc(WAX.hit));
  for (const tone of ["heal", "help", "curse"]) set("wax-" + tone, disc(WAX[tone]));
  for (let i = 0; i < 3; i++) set("vellum" + i, vellum());
}
