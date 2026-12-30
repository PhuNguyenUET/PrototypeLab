// Rain: water on the parlour's window, drawn by a shader.
import * as THREE from "three";

const NOISE = `
  float h1(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
  float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec2 h22(vec2 p){ return vec2(h2(p), h2(p + 19.19)); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ return vn(p)*.5 + vn(p*2.03+7.)*.25 + vn(p*4.1+3.)*.125 + vn(p*8.3)*.0625; }`;

// Water on glass as a height. Real drops are small (2 to 8 mm on this pane) and none is round: they cling, swell and dry, and
// now and then one is heavy enough to run, by fits and starts, thinning out and leaving a broken thread behind.
const GLASS = `
  uniform float amount;
  float beads(vec2 p, float t, float size, float many, float px){
    vec2 c = floor(p), r = h22(c + size * 13.);
    float k = t * (.012 + .02 * r.x) + r.y, life = fract(k), born = h2(c + floor(k) * 3.7 + size);
    vec2 q = fract(p) - .3 - .4 * h22(c + born * 31.);
    q.y *= .72 + .2 * r.y; q += (vec2(vn(p * 3.1 + size), vn(p * 3.1 + 40.)) - .5) * .13;
    float rad = (.06 + .2 * r.x * r.x * r.x) * smoothstep(0., .04, life) * (1. - smoothstep(.8, 1., life)) * step(born, many);
    return max(0., 1. - dot(q, q) / max(rad * rad, 1e-4)) * rad * .8 * (1. - smoothstep(.2, .6, px));
  }
  float runs(vec2 p, float t, float cols, float seed, float px){
    float c = floor(p.x * cols), r = h1(c * 7.31 + seed), s = t * (.02 + .07 * r * r) + r * 9.;
    s += .05 * sin(s * 23. + r * 6.) + .02 * sin(s * 71.);      // it sticks, then slips
    float lap = floor(s), r2 = h2(vec2(c, lap + seed)), y = 1.1 - fract(s) * 1.25, w = .07 + .07 * h2(vec2(lap, c));
    float bend = (vn(vec2(p.y * 7. + r2 * 40., c)) - .5) * .62 + (vn(vec2(p.y * 27., c + 5.)) - .5) * .16;
    float x = p.x * cols - c - .5 - bend, dy = (p.y - y) * cols, up = step(0., dy);
    float head = dot(vec2(x, dy * mix(.9, .3, up)) / w, vec2(x, dy * mix(.9, .3, up)) / w), h = max(0., 1. - head) * w * .8;
    float age = dy / cols, gap = smoothstep(.34, .6, vn(vec2(c * 3., p.y * 34. + lap * 9.)) + .35 * exp(-age * 9.));
    float wd = w * (.2 + .34 * exp(-max(0., age) * 11.));
    h = max(h, up * gap * max(0., 1. - x * x / (wd * wd + 1e-4)) * wd * .42 * (1. - smoothstep(.12, .8, age)));
    return h * step(r2, .12 + amount * .42) * (1. - smoothstep(.1, .4, px));
  }
  float water(vec2 p, float t){
    float px = length(fwidth(p));
    float h = beads(p * 31. + 3., t, 1., .34, px * 31.) / 31.;
    h = max(h, beads(p * 64. + 8., t * 1.4, 2., .62, px * 64.) / 64.);
    h = max(h, beads(p * 127., t * 2., 3., .7, px * 127.) / 127.);
    h = max(h, runs(p, t, 15., 1., px * 15.) / 15.);
    h = max(h, runs(p + .31, t * 1.3, 27., 2., px * 27.) / 27.);
    return h;
  }
`;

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
export function windowGlass(view, { open = false } = {}) { // open: no pane in it, only the night and the rain
  const u = { view: { value: view }, t: { value: 40 }, wind: { value: 0 }, amount: { value: 1 }, day: { value: 0 }, red: { value: 0 }, flash: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: quadVert, fragmentShader: `
    varying vec2 vUv; uniform sampler2D view; uniform float t, wind, day, red, flash; ${NOISE}${GLASS}${FALL}
    // a theatre cut from card, one flat behind the other, with a small lamp between them (layers: tools drew them, r far, g the lane, b the near tree)
    vec3 card(vec2 p, float soft, float push){ return texture2D(view, clamp(vec2(p.x + push, p.y) * .96 + .02, .002, .998), soft).rgb; }
    vec3 night(vec2 p, float soft){
      float breath = sin(wind * .5) * .0016, sway = (sin(wind * .8 + p.y * 3.) * .0045 + sin(wind * 2.1 + p.x * 5.) * .0012) * p.y;
      float far = card(p, soft, breath * .4).r, lane = card(p, soft, breath).g, near = card(p, soft, sway).b;
      float edge = card(p + vec2(.004, -.003), soft, breath).g, brim = card(p + vec2(.005, -.004), soft, sway).b;
      // the backcloth: washes of blue-grey in bands, with a worn moon behind them
      float band = fbm(vec2(p.x * 1.6 + wind * .006, p.y * 5.)), q = floor((p.y * .8 + band * .5) * 6.) / 6.; q = mix(q, p.y * .8 + band * .5, .45);
      float m = length((p - vec2(.36, .80)) * vec2(.72, 1.)), moon = smoothstep(.062, .056, m) * (.75 + .25 * vn(p * 40.)) + exp(-m * 7.) * .28;
      vec3 c = mix(vec3(.009, .015, .024), vec3(.028, .044, .066), q) + vec3(.10, .115, .12) * moon * (.55 + .45 * smoothstep(.2, .6, band));
      c += flash * vec3(.5, .6, .8) * (.35 + .8 * q);
      float d = length((p - vec2(.245, .335)) * vec2(.72, 1.)), glow = .0011 / (d * d * 5. + .004);
      vec3 warm = vec3(1., .52, .18);
      c = mix(c, vec3(.013, .021, .032) + warm * glow * .05 + flash * vec3(.10, .13, .18), far);
      float who = smoothstep(.35, .6, flash) * smoothstep(.030, .026, abs(p.x - .354) + .012 * step(.268, p.y)) * smoothstep(.222, .226, p.y) * smoothstep(.306, .300, p.y);
      c = mix(c, vec3(.006), who);
      c = mix(c, vec3(.0055, .008, .012) + warm * glow * .035 + flash * vec3(.025, .032, .045) + clamp(lane - edge, 0., 1.) * (vec3(.03, .042, .055) + warm * glow * .16), lane);
      c += warm * (smoothstep(.0125, .009, d) * .9 + glow * .13);
      c = mix(c, vec3(.0025, .0034, .005) + clamp(near - brim, 0., 1.) * (vec3(.022, .030, .040) + flash * .12), near);
      c += vec3(.30, .38, .48) * fall(p * vec2(1.1, 1.4), wind * 1.1, amount) * (.14 + .5 * exp(-d * 5.) + flash) * amount;
      c = mix(c, min(dot(c, vec3(.4)), .2) * vec3(1.5, .05, .04) + vec3(.04, .002, .002) * (.4 + p.y) * (1. - near), red);
      return mix(c, vec3(.52, .56, .57) * (1. - .28 * far) * (1. - .35 * lane) * (1. - .55 * near), day);
    }
    void main(){
      ${open ? "gl_FragColor = vec4((night(vUv, .4) * .95 + vec3(.006, .008, .011)) * 1.6, 1.); return;" : ""}
      vec2 p = vUv * vec2(.86 / 1.2, 1.), e = vec2(max(length(fwidth(p)) * .6, .0004), 0.); float h = water(p, t);
      vec2 n = clamp((vec2(water(p + e.xy, t), water(p + e.yx, t)) - h) / e.x, -1.6, 1.6); float wet = smoothstep(0., .0009, h);
      // a skin of water goes down the whole pane and makes the night swim
      vec2 swim = (vec2(vn(vec2(p.x * 9., p.y * 3.2 + t * .55)), vn(vec2(p.x * 13. + 7., p.y * 4. + t * .8))) - .5) * .011 * amount;
      vec3 pane = night(vUv + swim, .7) * .95 + vec3(.006, .008, .011) * (1. + day * 8. + flash * 5.);
      vec3 lens = night(vUv - n * vec2(.10, .16) + swim, 1.2) * 1.15;                         // a drop shows the night upside down
      vec3 c = mix(pane, lens, wet * .85);
      c *= 1. - wet * clamp(length(n) * .4, 0., 1.) * .28;
      vec3 nn = normalize(vec3(-n, 1.)); c += wet * pow(max(0., dot(nn, normalize(vec3(-.45, .5, .72)))), 46.) * (vec3(.10, .075, .05) + flash * .7) * (1. + day);
      gl_FragColor = vec4(c * 1.6, 1.);
    }` });
  return m;
}

