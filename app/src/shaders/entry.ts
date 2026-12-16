/* Shaders for the opening scene. They are written in display colours and converted to linear at the end, so they sit
 * correctly next to the lit materials, with or without the post-processing pass. */
const OUT = /* glsl */`gl_FragColor = vec4(pow(max(col, 0.0), vec3(2.2)), 1.0);
  #include <colorspace_fragment>`

export const skyVert = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

/** Alien desert night: fluorescent aurora curtains, and a black hole and a dwarf star orbiting each other. */
export const skyFrag = /* glsl */`
precision highp float;
varying vec3 vDir; uniform float uTime;
uniform vec3 cHor, cLow, cMid, cHigh, cZen;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
void main(){
  vec3 d = normalize(vDir); float e = d.y, t = clamp(e, 0.0, 1.0);
  vec3 col = mix(cHor, cLow, smoothstep(0.0, 0.045, t));
  col = mix(col, cMid, smoothstep(0.03, 0.13, t));
  col = mix(col, cHigh, smoothstep(0.1, 0.34, t));
  col = mix(col, cZen, smoothstep(0.3, 1.0, t));
  if (e < 0.0) col = mix(cHor, cLow * 0.85, clamp(-e * 6.0, 0.0, 1.0));
  // stars
  vec2 sp = d.xz / (abs(d.y) + 0.55) * 260.0; vec2 id = floor(sp), f = fract(sp) - 0.5; float r = h21(id);
  float star = step(0.982, r) * smoothstep(0.24, 0.0, length(f)) * smoothstep(0.06, 0.3, e);
  col += vec3(0.95, 0.9, 1.0) * star * (0.6 + 0.4 * sin(uTime * 2.0 + r * 60.0));
  // aurora: three waving curtains, sampled round the compass so there is no seam
  vec2 az = d.xz / max(length(d.xz), 0.001);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec3 ac = i == 0 ? vec3(0.1, 1.0, 0.55) : (i == 1 ? vec3(0.05, 0.85, 1.0) : vec3(1.0, 0.15, 0.85));
    float base = 0.045 + 0.1 * fi + 0.13 * (vn(az * 2.4 + vec2(fi * 7.0, uTime * 0.06)) - 0.35);
    float h = e - base;
    float curtain = smoothstep(-0.012, 0.006, h) * exp(-max(h, 0.0) * (13.0 - fi * 2.0)) * smoothstep(0.0, 0.03, e);
    float fold = vn(az * 7.0 + vec2(uTime * 0.12, fi * 3.0));
    float rays = 0.3 + 0.7 * vn(az * 55.0 + vec2(fold * 7.0 + uTime * 0.2, fi * 11.0));
    col += mix(ac, vec3(0.55, 0.2, 1.0), smoothstep(0.03, 0.16, h)) * curtain * rays * (0.45 + 0.75 * fold);
  }
  // the pair, orbiting their common centre: the heavy black hole swings less than the star
  vec3 C = normalize(vec3(0.0, 0.165, -1.0)), R = normalize(cross(C, vec3(0.0, 1.0, 0.0))), U = cross(R, C);
  float k = dot(d, C);
  if (k > 0.8) {
    vec2 p = (floor(vec2(dot(d, R), dot(d, U)) / k * 320.0) + 0.5) / 320.0 / 2.4;   // chunky pixels, to sit with the bricks
    float a = uTime * 0.16 + 0.5;
    vec2 off = vec2(cos(a), sin(a) * 0.35), H = -off * 0.04, S = off * 0.105;
    float rh = 0.04, rs = 0.012;
    vec2 q = p - H, s = p - S; float rr = length(q) / rh;
    col += vec3(0.5, 0.25, 1.0) * exp(-max(rr - 1.0, 0.0) * 1.1) * 0.35;
    // matter pulled off the star
    vec2 ab = H - S; float h = clamp(dot(s, ab) / dot(ab, ab), 0.0, 1.0);
    vec2 w = s - ab * h - normalize(vec2(-ab.y, ab.x)) * sin(h * 3.14159) * 0.025;
    col += vec3(0.6, 0.85, 1.0) * exp(-length(w) / (0.0035 + 0.004 * (1.0 - h))) * (0.65 + 0.35 * sin(h * 34.0 - uTime * 6.0)) * smoothstep(1.4, 2.6, rr);
    // accretion disk, the lensed arc over the top, the photon ring and the event horizon
    vec2 dq = vec2(q.x, (q.y + q.x * 0.12) / 0.24) / rh; float rl = length(dq);
    float disk = smoothstep(1.25, 1.55, rl) * (1.0 - smoothstep(2.1, 3.0, rl));
    float swirl = 0.65 + 0.35 * sin(rl * 13.0 - atan(dq.y, dq.x) * 3.0 - uTime * 3.0);
    vec3 dc = mix(vec3(1.0, 0.95, 0.85), vec3(1.0, 0.35, 0.6), smoothstep(1.4, 2.7, rl)) * swirl * 1.25;
    float arc = smoothstep(1.08, 1.2, rr) * (1.0 - smoothstep(1.3, 1.6, rr)) * smoothstep(-0.2, 0.5, q.y / length(q + 1e-5));
    col = mix(col, vec3(1.0, 0.65, 0.35) * 1.15, arc * 0.9);
    col = mix(col, dc, disk * step(0.0, dq.y));
    col = mix(col, vec3(0.0), 1.0 - smoothstep(0.96, 1.04, rr));
    col += vec3(1.0, 0.75, 0.5) * exp(-abs(rr - 1.08) * 16.0);
    col = mix(col, dc, disk * (1.0 - step(0.0, dq.y)));
    // the dwarf star
    float sl = length(s) / rs;
    col += vec3(0.45, 0.7, 1.0) * (exp(-max(sl - 1.0, 0.0) * 1.3) * 0.75 + exp(-abs(s.y) / 0.0022 - abs(s.x) / 0.035) * 0.6);
    col = mix(col, vec3(0.96, 0.99, 1.0), 1.0 - smoothstep(0.85, 1.15, sl));
  }
  ${OUT}
}`

export const worldVert = /* glsl */`
varying vec2 vUv; varying vec3 vW;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`

/** Inside the ship: ribbed hull, lit by glowing seams and slow pulses of colour. */
export const hallFrag = /* glsl */`
precision highp float;
varying vec2 vUv; varying vec3 vW; uniform float uTime;
void main(){
  float gx = abs(fract(vUv.x * 96.0) - 0.5), gy = abs(fract(vUv.y * 30.0) - 0.5);
  float lx = smoothstep(0.46, 0.5, gx), ly = smoothstep(0.455, 0.5, gy);
  vec3 col = mix(vec3(0.03, 0.025, 0.09), vec3(0.11, 0.07, 0.26), vUv.y);
  col += (lx + ly) * vec3(0.16, 0.7, 0.95) * 0.32;
  float rib = smoothstep(0.045, 0.0, abs(fract(vUv.x * 24.0) - 0.5) - 0.455);
  col += rib * vec3(0.75, 0.32, 0.95) * 0.55;
  float pulse = smoothstep(0.93, 1.0, sin(vUv.x * 6.2832 * 8.0 + uTime * 1.4 + vUv.y * 14.0));
  col += pulse * vec3(1.0, 0.35, 0.8) * 0.9;
  float band = smoothstep(0.012, 0.0, abs(vUv.y - 0.57)) + smoothstep(0.01, 0.0, abs(vUv.y - 0.43));
  col += band * vec3(0.3, 0.95, 1.0) * (0.7 + 0.3 * sin(uTime * 2.0 + vUv.x * 40.0));
  vec2 brick = vec2(vUv.x * 190.0 + step(0.5, fract(vUv.y * 40.0)) * 0.5, vUv.y * 80.0);   // the walls are courses of bricks
  vec2 bf = fract(brick);
  col *= 1.0 - 0.45 * (step(bf.x, 0.06) + step(bf.y, 0.12));
  col += smoothstep(0.22, 0.18, length((bf - 0.5) * vec2(1.0, 0.8))) * 0.05;
  float dist = length(cameraPosition - vW);
  col *= mix(0.4, 1.0, exp(-dist * 0.006));
  ${OUT}
}`

/** The deck: dark glass with a glowing grid and a halo around the reactor. */
export const floorFrag = /* glsl */`
precision highp float;
varying vec2 vUv; varying vec3 vW; uniform float uTime; uniform vec3 uCore;
void main(){
  vec2 g = vW.xz; float cell = 6.0;
  vec2 f = abs(fract(g / cell - 0.5) - 0.5) * cell;
  float line = 1.0 - smoothstep(0.0, 0.2, min(f.x, f.y));
  vec3 col = vec3(0.015, 0.025, 0.07);
  col += line * vec3(0.1, 0.75, 0.95) * 0.5;
  vec2 st = fract(g / 3.0) - 0.5;                                             // studs on the deck
  col += smoothstep(0.3, 0.26, length(st)) * vec3(0.04, 0.09, 0.16) * (1.0 + st.y * 2.0);
  float dc = length(g - uCore.xz);
  col += vec3(0.1, 0.7, 1.0) * exp(-dc * 0.035) * 0.55;
  col += (1.0 - smoothstep(0.0, 0.12, abs(fract(dc * 0.06 - uTime * 0.12) - 0.5) - 0.44)) * vec3(0.8, 0.3, 0.95) * 0.35 * exp(-dc * 0.02);
  col *= mix(0.45, 1.0, exp(-length(cameraPosition - vW) * 0.006));
  ${OUT}
}`

/** The reactor column: banded light that climbs the tube. */
export const reactorFrag = /* glsl */`
precision highp float;
varying vec2 vUv; uniform float uTime;
void main(){
  float b = 0.5 + 0.5 * sin(vUv.y * 40.0 - uTime * 3.0);
  vec3 col = mix(vec3(0.05, 0.55, 1.0), vec3(0.8, 1.0, 1.0), b * b);
  col += vec3(0.6, 0.3, 1.0) * smoothstep(0.7, 1.0, sin(vUv.x * 6.2832 * 3.0 + uTime * 2.0)) * 0.4;
  ${OUT}
}`

/** Soft dark ellipse on the ground: the cheap shadow under the saucer and the logo. */
export const blobFrag = /* glsl */`
precision highp float;
varying vec2 vUv; uniform float uAmt;
void main(){
  float d = length((vUv - 0.5) * 2.0);
  float a = (1.0 - smoothstep(0.3, 1.0, d)) * uAmt;
  gl_FragColor = vec4(0.05, 0.0, 0.1, a);
}`
