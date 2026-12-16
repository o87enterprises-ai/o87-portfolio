/* Shaders for the opening scene. They are written in display colours and converted to linear at the end, so they sit
 * correctly next to the lit materials, with or without the post-processing pass. */
const OUT = /* glsl */`gl_FragColor = vec4(pow(max(col, 0.0), vec3(2.2)), 1.0);
  #include <colorspace_fragment>`

export const skyVert = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

/** Dusk sky of a distant moon: amber horizon, rose, violet, deep indigo; a ringed planet, a small moon and stars. */
export const skyFrag = /* glsl */`
precision highp float;
varying vec3 vDir; uniform float uTime;
uniform vec3 cHor, cLow, cMid, cHigh, cZen, uSun, uPlanet, uMoon;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
void main(){
  vec3 d = normalize(vDir); float e = d.y, t = clamp(e, 0.0, 1.0);
  vec3 col = mix(cHor, cLow, smoothstep(0.0, 0.07, t));
  col = mix(col, cMid, smoothstep(0.05, 0.26, t));
  col = mix(col, cHigh, smoothstep(0.2, 0.55, t));
  col = mix(col, cZen, smoothstep(0.45, 1.0, t));
  if (e < 0.0) col = mix(cHor, cLow * 0.85, clamp(-e * 6.0, 0.0, 1.0));
  float sd = max(dot(d, normalize(uSun)), 0.0);
  col += vec3(1.0, 0.62, 0.34) * (pow(sd, 90.0) * 0.8 + pow(sd, 7.0) * 0.22);
  // stars, only in the upper sky
  vec2 sp = d.xz / (abs(d.y) + 0.55) * 260.0; vec2 id = floor(sp), f = fract(sp) - 0.5; float r = h21(id);
  float star = step(0.985, r) * smoothstep(0.24, 0.0, length(f)) * smoothstep(0.1, 0.5, e);
  col += vec3(0.95, 0.9, 1.0) * star * (0.6 + 0.4 * sin(uTime * 2.0 + r * 60.0));
  // ringed planet
  vec3 P = normalize(uPlanet), R = normalize(cross(vec3(0.0, 1.0, 0.0), P)), U = cross(P, R);
  float k = dot(d, P);
  if (k > 0.2) {
    vec2 q0 = vec2(dot(d, R), dot(d, U)) / k / 0.135;
    vec2 q = (floor(q0 * 16.0) + 0.5) / 16.0; float l = length(q);              // the planet is a brick mosaic
    float band = sin(q.y * 11.0 + vn(q * 3.0) * 2.5) * 0.5 + 0.5;
    vec3 pc = mix(vec3(0.16, 0.78, 0.72), vec3(0.78, 0.3, 0.82), band);
    pc = mix(pc, vec3(1.0, 0.82, 0.5), smoothstep(0.65, 0.95, vn(q * 5.0 + 3.0)) * 0.55);
    float lit = clamp(dot(normalize(vec3(q, sqrt(max(1.0 - l*l, 0.0)))), normalize(vec3(-0.55, 0.45, 0.7))) * 0.9 + 0.12, 0.05, 1.0);
    pc *= lit;
    float ca = 0.38, cs = cos(ca), sn = sin(ca);
    vec2 rq = vec2(q.x * cs + q.y * sn, (-q.x * sn + q.y * cs) / 0.26); float rl = length(rq);
    float ring = smoothstep(1.32, 1.38, rl) * (1.0 - smoothstep(2.1, 2.16, rl)) * (0.45 + 0.55 * sin(rl * 46.0) * sin(rl * 17.0));
    ring *= 1.0 - smoothstep(1.7, 1.78, rl) * 0.6 * step(1.7, rl) * step(rl, 1.84);
    vec3 rc = vec3(0.98, 0.84, 0.62) * (0.65 + 0.35 * clamp(ring, 0.0, 1.0));
    if (l < 1.0) col = mix(col, pc, smoothstep(1.0, 0.97, l));
    if (ring > 0.0 && (rq.y < 0.0 || l > 1.0)) col = mix(col, rc, clamp(ring, 0.0, 0.92));
    if (l < 1.0) { float sr = length(fract(q0 * 16.0) - 0.5); col *= 1.0 + 0.22 * smoothstep(0.34, 0.28, sr) - 0.12 * smoothstep(0.34, 0.38, sr) * smoothstep(0.46, 0.4, sr); }
  }
  // small cratered moon
  vec3 M = normalize(uMoon), MR = normalize(cross(vec3(0.0, 1.0, 0.0), M)), MU = cross(M, MR);
  float mk = dot(d, M);
  if (mk > 0.5) {
    vec2 mq = vec2(dot(d, MR), dot(d, MU)) / mk / 0.045; float ml = length(mq);
    if (ml < 1.0) {
      float cr = vn(mq * 4.0 + 9.0), cr2 = vn(mq * 9.0);
      vec3 mc = mix(vec3(0.96, 0.9, 1.0), vec3(0.55, 0.48, 0.7), smoothstep(0.5, 0.75, cr) * 0.8 + cr2 * 0.15);
      float ph = clamp(dot(normalize(vec3(mq, sqrt(max(1.0 - ml*ml, 0.0)))), normalize(vec3(0.6, 0.35, 0.7))) * 1.1 + 0.08, 0.0, 1.0);
      col = mix(col, mc * ph, smoothstep(1.0, 0.94, ml));
    }
    col += vec3(0.6, 0.5, 0.9) * exp(-max(ml - 1.0, 0.0) * 5.0) * 0.12 * step(1.0, ml);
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
