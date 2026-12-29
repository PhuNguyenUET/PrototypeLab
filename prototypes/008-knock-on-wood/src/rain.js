// Rain: water on the parlour's window, and the wet nights behind the opening's lines of print. Both are drawn by shaders.
import * as THREE from "three";

const NOISE = `
  float h1(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
  float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec2 h22(vec2 p){ return vec2(h2(p), h2(p + 19.19)); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ return vn(p)*.5 + vn(p*2.03+7.)*.25 + vn(p*4.1+3.)*.125 + vn(p*8.3)*.0625; }`;

// Water on glass as a height: beads that cling, swell and dry, and runs that stick, slip and leave beads behind.
const GLASS = `
  uniform float amount;
  float beads(vec2 p, float t, float size, float many){
    vec2 c = floor(p), r = h22(c + size * 13.);
    float k = t * (.018 + .03 * r.x) + r.y, life = fract(k), born = h2(c + floor(k) * 3.7);
    vec2 q = fract(p) - .34 - .32 * h22(c + born * 31.); q.y *= .84;
    float rad = (.07 + .25 * r.x * r.x) * smoothstep(0., .06, life) * (1. - smoothstep(.86, 1., life)) * step(born, many), d = length(q);
    return sqrt(max(0., 1. - d * d / max(rad * rad, 1e-4))) * rad;
  }
  float runs(vec2 p, float t, float cols, float seed){
    float c = floor(p.x * cols), r = h1(c * 7.31 + seed), s = t * (.035 + .075 * h1(c + seed * 3.)) + r * 9.;
    s += .035 * sin(s * 37. + r * 6.) + .018 * sin(s * 91.);      // it sticks, then slips
    float lap = floor(s), r2 = h2(vec2(c, lap + seed)), y = 1.12 - fract(s) * 1.3, w = .12 + .1 * h2(vec2(lap, c));
    float bend = (vn(vec2(p.y * 6. + r2 * 40., c)) - .5) * .5 + (vn(vec2(p.y * 21., c + 5.)) - .5) * .1;
    float x = p.x * cols - c - .5 - bend, dy = (p.y - y) * cols, up = step(0., dy);
    float head = length(vec2(x, dy * mix(1., .55, up)) / w), h = sqrt(max(0., 1. - head * head)) * w * .9;
    float age = dy / cols, wd = w * .55 * exp(-max(0., age) * 5.);
    h = max(h, up * max(0., 1. - x * x / (wd * wd + 1e-4)) * wd * .34);
    float k = dy * 1.9, id = floor(k), br = w * (.16 + .34 * h2(vec2(id + 3., c - lap))) * (1. - smoothstep(.15, .75, age)) * up;
    vec2 b = vec2(x + (h2(vec2(id, c + lap)) - .5) * w * .7, (fract(k) - .5) / 1.9);
    h = max(h, sqrt(max(0., 1. - dot(b, b) / max(br * br, 1e-4))) * br);
    return h * step(r2, .25 + amount * .6);
  }
  float water(vec2 p, float t){
    float h = beads(p * 9., t, 1., .55) / 9.;
    h = max(h, beads(p * 21. + 3., t * 1.4, 2., .7) / 21.);
    h = max(h, beads(p * 47. + 8., t * 2., 3., .6) / 47. * .9);
    h = max(h, runs(p, t, 7., 1.) / 7.);
    h = max(h, runs(p + .31, t * 1.25, 12., 2.) / 12.);
    return h;
  }
  /** How steep the water is, read off the neighbouring pixels. */
  vec2 slope(float h, vec2 p){
    vec2 px = dFdx(p), py = dFdy(p); float det = px.x * py.y - px.y * py.x, a = dFdx(h), b = dFdy(h);
    return vec2(a * py.y - b * px.y, b * px.x - a * py.x) / (abs(det) < 1e-12 ? 1e-12 : det);
  }`;

// Rain that falls between you and the dark: near drops long and few, far ones a mist.
const FALL = `
  float fall(vec2 p, float t, float amt){
    float s = 0.;
    for (int i = 0; i < 5; i++) {
      float z = float(i), n = 5. + z * z * 5.5, v = 2.6 - z * .28, lean = .10 + .05 * sin(t * .13 + z);
      vec2 q = vec2(p.x + p.y * lean + z * 3.7, p.y); q.x += .02 * sin(t * .7 + z);
      float col = floor(q.x * n), r = h2(vec2(col, z)), y = q.y * (.62 + z * .22) + t * v * (.85 + .3 * r) + r * 23.;
      float cell = floor(y), a = h2(vec2(col, cell) + z * 7.), x = fract(q.x * n) - .2 - .6 * h2(vec2(cell, col + z));
      if (a > amt * (.5 + .1 * z)) continue;
      float len = .2 + .16 * r, l = fract(y), body = smoothstep(0., .05, l) * smoothstep(len, len * .25, l);
      s += body * smoothstep(.055 + .02 * z, 0., abs(x)) * (.34 - .05 * z);
    }
    return s;
  }`;

const quadVert = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";

/** The glass of the parlour's window. state: rain 0..1, beat (falls in pulses), day, red 0..1, flash 0..1 */
export function windowGlass() {
  const u = { t: { value: 40 }, wind: { value: 0 }, amount: { value: 1 }, day: { value: 0 }, red: { value: 0 }, flash: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: quadVert, fragmentShader: `
    varying vec2 vUv; uniform float t, wind, day, red, flash; ${NOISE}${GLASS}${FALL}
    vec3 night(vec2 p, float soft){
      float sky = fbm(p * vec2(2.2, 3.) + vec2(wind * .012, 0.));
      vec3 c = mix(vec3(.006, .011, .020), vec3(.022, .036, .058), smoothstep(.1, 1., p.y) * (.55 + sky * .9));
      c += flash * vec3(.55, .66, .9) * (.25 + .9 * sky) * smoothstep(.15, .9, p.y);
      float sway = sin(wind * .8 + p.y * 3.) * .012 * p.y;
      float crown = fbm(vec2(p.x * 5. + sway * 40., p.y * 5.)) * .42, tree = smoothstep(soft, -soft, p.y - .40 - crown * (1. + .4 * sin(p.x * 7.)));
      float trunk = smoothstep(.03 + soft, .012, abs(p.x - .73 - (p.y - .4) * .16 - sway * 2.)) + smoothstep(.016 + soft, .004, abs(p.x - .70 + (p.y - .7) * .42 - sway * 3.)) * step(.55, p.y);
      c = mix(c, vec3(.004, .006, .008) + flash * .02, clamp(max(tree, trunk * .92), 0., 1.));
      vec2 l = p - vec2(.25, .52); float d = length(l * vec2(.8, 1.));
      c += vec3(1., .55, .2) * (.012 / (d * d * 6. + .012)) * .32;                       // the lamp in the lane
      c += vec3(1., .5, .18) * smoothstep(.05 + soft * 2., .0, d) * .8;
      c += vec3(.7, .32, .12) * smoothstep(.03, 0., abs(l.x + sin(p.y * 60. - wind) * .006)) * smoothstep(.36, .0, p.y) * .13;
      c += vec3(.30, .38, .48) * fall(p * vec2(1.1, 1.4), wind * 1.1, amount) * (.22 + .8 * exp(-d * 3.) + flash) * amount;
      c = mix(c, min(c.r, .16) * vec3(1.5, .05, .04) + vec3(.055, .002, .002) * (.4 + p.y), red);
      return mix(c, vec3(.52, .56, .57) * (.75 + .25 * p.y) * (1. - .5 * tree), day);
    }
    void main(){
      vec2 p = vUv * vec2(.86 / 1.2, 1.); float h = water(p, t);
      vec2 n = slope(h, p); float wet = smoothstep(0., .006, h);
      n = clamp(n, -2.2, 2.2);
      vec3 mist = night(vUv, .09) * .82 + vec3(.012, .016, .021) * (1. + day * 8. + flash * 5.);  // the pane is breathed on
      vec3 lens = night(vUv - n * vec2(.13, .17), .02) * 1.12;                               // a drop shows the night upside down
      vec3 c = mix(mist, lens, wet);
      float edge = clamp(length(n) * .55, 0., 1.);
      c *= 1. - wet * edge * .42;
      vec3 nn = normalize(vec3(-n, 1.)); c += wet * pow(max(0., dot(nn, normalize(vec3(-.45, .5, .72)))), 38.) * (vec3(.34, .25, .15) + flash * .8) * (1. + day);
      gl_FragColor = vec4(c * 1.7, 1.);
    }` });
  return m;
}

/** What is behind the opening's lines. scene: 0 lane, 1 house, 2 glass, 3 the box by torchlight, 4 lane at night, 5 storm on the glass, 6 field */
export const SCENES = { road: 0, house: 1, window: 2, box: 3, bikes: 4, storm: 5, street: 4, field: 6, dig: 6, door: 3, four: 0, chairs: 3, dark: 7, hand: 7 };
export function nightView(scene = 0) {
  const u = { t: { value: scene * 7.3 }, amount: { value: 0.35 }, flash: { value: 0 }, aspect: { value: 1.7 }, fade: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: `
    varying vec2 vUv; uniform float t, flash, aspect, fade; ${NOISE}${GLASS}${FALL}
    float box(vec2 p, vec2 b){ vec2 d = abs(p) - b; return max(d.x, d.y); }
    vec3 lamp(vec2 p, vec2 at, float s){ float d = length(p - at); return vec3(1., .62, .28) * (.010 * s / (d * d + .004) * .16 + exp(-d * 3.4) * .10 * s); }
    vec3 outside(vec2 p, float v){
      // p: x -aspect/2.., y 0 bottom .. 1 top
      float hor = .30, clouds = fbm(vec2(p.x * 1.5 + t * .012, p.y * 3.4 - t * .004));
      vec3 c = mix(vec3(.020, .027, .036), vec3(.006, .009, .016), smoothstep(hor, 1., p.y)) * (.5 + 1.5 * clouds) + flash * vec3(.42, .5, .68) * clouds * clouds * 2.4;
      float hill = hor + .035 * fbm(vec2(p.x * 2. + 4., 1.)) + .10 * fbm(vec2(p.x * 9., 2.)) * smoothstep(.1, .8, abs(p.x));
      float tw = 0.;
      for (int i = 0; i < 5; i++) { float k = float(i), x = (h1(k + 2.) - .5) * 2.1; x += sign(x) * .25; float y = p.y - hor; float w = (.018 - y * .02) + .004 * vn(vec2(y * 30., k));
        tw = max(tw, smoothstep(.004, 0., abs(p.x - x - (vn(vec2(y * 5., k)) - .5) * .12 * y) - w) * step(y, .42 + .1 * h1(k)) * step(0., y));
        for (int j = 0; j < 3; j++) { float b = float(j), y0 = .16 + b * .08, sl = (h1(k * 3. + b) - .5) * 3.2; float yy = y - y0 - abs(p.x - x) * abs(sl) * .55; tw = max(tw, smoothstep(.007, 0., abs(yy - .02 * vn(vec2(p.x * 26., b)))) * step(0., (p.x - x) * sl) * step(abs(p.x - x), .16)); } }
      c = mix(c, vec3(.004, .005, .007), clamp(max(smoothstep(.004, -.004, p.y - hill), tw), 0., 1.));
      vec2 at = v < .5 ? vec2(.46, .66) : vec2(-.42, .64); bool lit = v < .5 || abs(v - 4.) < .5;
      if (abs(v - 1.) < .5 || abs(v - 4.) < .5) {
        vec2 q = p - vec2(abs(v - 4.) < .5 ? .52 : .0, hor); q *= abs(v - 4.) < .5 ? 1.6 : 1.;
        float d = box(q - vec2(0., .13), vec2(.21, .15)); d = min(d, max(abs(q.x) * .78 + (q.y - .47), -(q.y - .27))); d = min(d, box(q - vec2(.12, .42), vec2(.024, .09))); d = min(d, box(q - vec2(-.27, .07), vec2(.09, .09)));
        c = mix(c, vec3(.0025, .003, .0042) + flash * .012, smoothstep(.003, -.003, d));
        for (int i = 0; i < 4; i++) { float k = float(i); vec2 w = q - vec2((mod(k, 2.) - .5) * .2, k < 1.5 ? .10 : .215); float g = smoothstep(.003, -.003, box(w, vec2(.026, .034))) * smoothstep(.0015, .003, min(abs(w.x), abs(w.y)));
          bool home = abs(v - 4.) < .5; c += g * (home ? (k == 1. ? vec3(.62, .34, .13) : vec3(.0)) : (k == 2. ? vec3(.055, .030, .012) * (.8 + .2 * sin(t * .7)) : vec3(.006, .008, .011))); }
      }
      if (lit) { c += lamp(p, at, 1.); c = mix(c, vec3(.004), smoothstep(.006, .003, abs(p.x - at.x - .03)) * step(p.y, at.y + .02) * step(hor - .1, p.y)); c += vec3(1., .72, .4) * smoothstep(.016, .006, length((p - at) * vec2(.7, 1.3))); }
      return c;
    }
    vec3 lane(vec2 p, float v){
      float hor = .30; vec3 c;
      if (p.y > hor - .02) c = outside(p, v);
      else {
        float z = 1. / max(.02, hor + .03 - p.y), x = p.x * z; vec2 g = vec2(x, z);
        float mud = fbm(g * vec2(1.6, .55)), pud = smoothstep(.47, .55, fbm(g * vec2(.55, .24) + 5.));
        // rings where the drops land
        vec2 rn = vec2(0.); float sp = 0.;
        for (int i = 0; i < 3; i++) { float k = float(i); vec2 q = g * vec2(1.6, .6) * (1.2 + k * .5) + k * 5.3, id = floor(q); float r = h2(id + k), ph = fract(t * (.9 + .4 * r) + r * 7.); vec2 f = fract(q) - .5 - (h22(id + floor(t * (.9 + .4 * r) + r * 7.)) - .5) * .5; float d = length(f), w = smoothstep(.07, 0., abs(d - ph * .42)) * (1. - ph) * step(r, amount * .95); rn += normalize(f + 1e-4) * w; sp += smoothstep(.05, 0., d) * smoothstep(.16, 0., ph) * step(r, amount); }
        vec2 up = vec2(p.x + rn.x * .05, 2. * hor - p.y + .02 + rn.y * .06 + (vn(vec2(x * 7., z * 3. + t * 2.)) - .5) * .02);
        up.y += (fbm(vec2(p.x * 30., p.y * 160.)) - .5) * .02; float calm = smoothstep(hor - .015, hor - .07, p.y); rn *= calm; vec3 refl = outside(up, v) * .75, dirt = vec3(.010, .009, .008) * (.4 + mud * 1.7);
        vec2 at = v < .5 ? vec2(.46, .66) : vec2(-.42, .64); if (v < .5 || abs(v - 4.) < .5) dirt += vec3(.30, .17, .07) * mud * exp(-length((p - vec2(at.x, .16)) * vec2(1.6, 3.4)) * 2.6) * .55;
        c = mix(dirt + refl * .12, refl, pud * .9) + (rn.x + rn.y) * .012 * (.4 + pud) + sp * vec3(.16, .15, .14) * (.25 + 1.5 * exp(-length((p - vec2(at.x, .16)) * vec2(1.4, 3.)) * 2.));
        c += flash * vec3(.09, .11, .15) * (pud + .15);
      }
      vec2 at = v < .5 ? vec2(.46, .66) : vec2(-.42, .64); float near = (v < .5 || abs(v - 4.) < .5) ? exp(-length((p - at) * vec2(1.1, .8)) * 2.4) : .06;
      c += fall(p, t * 1.15, amount) * (vec3(.10, .12, .15) * (.75 + flash * 5.) + vec3(1.1, .68, .34) * near);
      return c + vec3(.013, .016, .02) * fbm(p * 2.5 + vec2(t * .08, 0.)) * amount * smoothstep(.75, .1, p.y);
    }
    vec3 pane(vec2 p, float v, float hard){
      vec2 q = p * .8 + 3.; float h = water(q, 30. + t * hard);
      vec2 n = clamp(slope(h, q), -2., 2.); float wet = smoothstep(0., .006, h);
      vec3 far = lane(vec2(p.x + .1, p.y * .8 + .15), v), c = far * .55 + vec3(.010, .013, .017) * (1. + flash * 9.);
      vec3 l = outside(vec2(p.x + .1, p.y * .8 + .2) - n * vec2(.2, .24), v) * 1.35; c = mix(c, l, wet) * (1. - wet * clamp(length(n) * .5, 0., 1.) * .4);
      vec3 nn = normalize(vec3(-n, 1.)); c += wet * pow(max(0., dot(nn, normalize(vec3(-.4, .55, .7)))), 34.) * (vec3(.10, .075, .05) + flash * .6);
      float bars = min(abs(p.x), abs(p.y - .56)); return mix(vec3(.004, .003, .003), c, smoothstep(.014, .018, bars) );
    }
    vec3 floorbox(vec2 p){
      // boards by torchlight, and one thing in the middle of them
      float z = .55 / max(.05, .92 - p.y), x = p.x * z; float plank = floor(x * 4.2), gap = smoothstep(.0, .05, abs(fract(x * 4.2) - .5) * 2. - .93);
      float grain = fbm(vec2(x * 34., z * 3. + plank * 5.)) * .6 + .5; vec3 c = vec3(.17, .115, .07) * grain * (.7 + .5 * h1(plank)) * (1. - gap * .75);
      vec2 b = p - vec2(0., .43); float sh = smoothstep(.1, -.04, box(b - vec2(.05, -.05), vec2(.26, .075))); c *= 1. - .85 * sh;
      float top = box(b - vec2(0., .035) - vec2(0., 0.), vec2(.235 - b.y * .22, .05)), side = box(b - vec2(0., -.045), vec2(.226, .035));
      float gr = fbm(vec2(p.x * 9., p.y * 90.)); vec3 wood = vec3(.085, .034, .017) * (.3 + gr * 1.5); c = mix(c, wood * .42, smoothstep(.002, -.002, side)); c = mix(c, wood * 1.25, smoothstep(.002, -.002, top));
      for (int i = 0; i < 6; i++) { float k = float(i); vec2 q = b - vec2((mod(k, 3.) - 1.) * .19, k < 2.5 ? .003 : .072); c = mix(c, vec3(.15, .13, .12), smoothstep(.005, .004, length(q * vec2(1., 1.5)))); }
      vec2 tor = p - vec2(.02 * sin(t * .7) + .012 * sin(t * 1.9), .44 + .012 * sin(t * 1.1)); float d = length(tor * vec2(.95, 1.25));
      c *= smoothstep(.47, .12, d) * 1.5 + smoothstep(.36, .30, d) * .4 + .012; c += vec3(.05, .045, .035) * pow(vn(p * 60. + vec2(t * .5, -t * .3)), 22.) * smoothstep(.5, .1, d) * 1.6; return c;
    }
    void main(){
      vec2 p = vec2((vUv.x - .5) * aspect, vUv.y); p = (p - vec2(0., .5)) * (1. - .02 * sin(t * .05)) + vec2(0., .5);
      vec3 c = ${["lane(p, 0.)", "lane(p, 1.)", "pane(p, 1., .7) * .9", "floorbox(p)", "lane(p, 4.)", "pane(p, 0., 1.5)", "lane(p, 6.)", "vec3(0.)"][scene]};
      float vig = 1. - smoothstep(.45, 1.15, length((vUv - .5) * vec2(1.5, 1.35))) * .8;
      c = max(c * 1.25 * vig - .0035, 0.); c = c / (1. + c * .5); c = pow(c, vec3(1. / 2.0));
      c += (h2(vUv * 900. + fract(t) * 13.) - .5) * .03;
      gl_FragColor = vec4(c * fade, 1.);
    }` });
  return m;
}
