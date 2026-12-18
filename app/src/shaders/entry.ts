/* Shaders for the opening scene. They are written in display colours and converted to linear at the end, so they sit
 * correctly next to the lit materials, with or without the post-processing pass. */
const OUT = /* glsl */`gl_FragColor = vec4(pow(max(col, 0.0), vec3(2.2)), 1.0);
  #include <colorspace_fragment>`

export const skyVert = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

/** The sky each frame: a real 360° photograph of the night sky (ESO/S. Brunier), tipped so the Milky Way arcs overhead,
 * cooled towards purple and melted into the haze at the horizon. The black hole and planets are models (SkyBricks). */
export const skyFrag = /* glsl */`
precision highp float;
varying vec3 vDir; uniform sampler2D uSky; uniform vec3 cHor, cLow;
void main(){
  vec3 v = normalize(vDir);
  const float P = -0.38, R = 0.62;                                  // tip towards the camera, then roll
  vec3 d = vec3(v.x, cos(P) * v.y - sin(P) * v.z, sin(P) * v.y + cos(P) * v.z);
  d = vec3(cos(R) * d.x - sin(R) * d.y, sin(R) * d.x + cos(R) * d.y, d.z);
  vec3 col = texture2D(uSky, vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5)).rgb;
  col = pow(col, vec3(1.3)) * vec3(1.05, 0.95, 1.25) + vec3(0.018, 0.006, 0.05);
  col = mix(mix(cHor, cLow, smoothstep(0.0, 0.05, v.y)), col, smoothstep(0.0, 0.2, v.y));
  col = min(col, vec3(0.92));
  ${OUT}
}`
export const worldVert = /* glsl */`
varying vec2 vUv; varying vec3 vW;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`

/** Inside the ship: ribbed hull, lit by glowing seams and slow pulses of colour. */
export const hallFrag = /* glsl */`
precision highp float;
varying vec2 vUv; varying vec3 vW; uniform float uTime; uniform float uOpen; uniform float uFade; uniform float uCz;
void main(){
  if (uOpen > 0.0 && abs(vUv.y - 0.52) < uOpen * 0.46) {
    if (abs(fract(vUv.x * 24.0) - 0.5) < 0.45) discard;                       // shutters part between the ribs
    if (abs(atan(vW.x, uCz - vW.z)) < 0.13) discard;                          // the rib dead ahead is gone: a clear view out
    if (fract(sin(dot(floor(vec2(vUv.x * 240.0, vUv.y * 90.0)), vec2(12.9898, 78.233))) * 43758.5453) < uFade) discard;   // the others crumble away in the jump
  }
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
varying vec2 vUv; varying vec3 vW; uniform float uTime; uniform vec3 uCore; uniform float uFade;
void main(){
  if (fract(sin(dot(floor(vW.xz / 4.0), vec2(12.9898, 78.233))) * 43758.5453) < uFade) discard;   // the deck crumbles away in the jump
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
varying vec2 vUv; uniform float uTime, uDissolve;
void main(){
  float n = fract(sin(dot(floor(vUv * vec2(48.0, 36.0)), vec2(12.9898, 78.233))) * 43758.5453);   // the rod crumbles away cell by cell
  if (n < uDissolve) discard;
  float b = 0.5 + 0.5 * sin(vUv.y * 40.0 - uTime * 3.0) + smoothstep(0.12, 0.0, n - uDissolve) * 2.0;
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
