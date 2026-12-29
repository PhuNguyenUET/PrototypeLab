// Rain: water on the parlour's window, drawn by a shader.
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

