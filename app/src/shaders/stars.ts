import { winMask } from './wormhole'

/** Stars: soft points at rest, radial streaks (lines) while warping. Both share one position buffer. */
export const starPointVert = /* glsl */`
${winMask}
attribute float aSize; attribute float aSeed; attribute vec3 aTint;
uniform float uTime, uWarp, uPx;
varying vec3 vTint; varying float vTw; varying vec2 vNdc;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  vNdc = gl_Position.xy / gl_Position.w;
  vTw = 0.65 + 0.35 * sin(uTime * (0.6 + aSeed * 1.6) + aSeed * 40.0);
  vTint = aTint;
  gl_PointSize = aSize * uPx * (1.0 - uWarp * 0.9 * winMask(vNdc));
}`
export const starPointFrag = /* glsl */`
${winMask}
varying vec3 vTint; varying float vTw; varying vec2 vNdc; uniform float uWarp;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = (1.0 - smoothstep(0.0, 0.5, d));
  gl_FragColor = vec4(vTint * (0.6 + a), a * a * vTw * (1.0 - uWarp * winMask(vNdc)));
}`
export const streakVert = /* glsl */`
attribute float aEnd; attribute float aSeed; attribute vec3 aTint;
uniform vec3 uFwd; uniform float uWarp;
varying vec3 vTint; varying float vA; varying vec2 vNdc;
void main(){
  float ahead = dot(position, uFwd);                           // distance to the plane of the ship
  float len = min(uWarp * (500.0 + aSeed * 2400.0), max(ahead, 0.0) * 0.92);
  vec3 p = position - uFwd * len * aEnd;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  vNdc = gl_Position.xy / gl_Position.w;
  float lat = length(position - uFwd * ahead);                  // stars hugging the view axis would make huge bars
  vTint = aTint; vA = (1.0 - aEnd * 0.85) * (0.3 + aSeed * 0.5) * smoothstep(0.0, 500.0, lat) * (1.0 - smoothstep(0.0, 1.0, ahead / 2500.0) * 0.2);
}`
export const streakFrag = /* glsl */`
${winMask}
varying vec3 vTint; varying float vA; varying vec2 vNdc; uniform float uWarp; uniform vec3 uColC;
void main(){ gl_FragColor = vec4(mix(vTint, uColC, uWarp), vA * smoothstep(0.0, 0.15, uWarp) * winMask(vNdc)); }`

/** Distant beacons for every project target. */
export const beaconVert = /* glsl */`
attribute float aSize; attribute float aOn;
uniform float uTime, uPx, uWarp;
varying float vOn, vP;
void main(){
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vOn = aOn; vP = 0.5 + 0.5 * sin(uTime * 2.4 + position.x * 0.01);
  gl_PointSize = aSize * uPx * (1.0 + aOn * 0.0) * (1.0 - uWarp);
}`
export const beaconFrag = /* glsl */`
varying float vOn, vP;
void main(){
  vec2 c = gl_PointCoord - 0.5; float d = length(c);
  float core = (1.0 - smoothstep(0.0, 0.18, d)), halo = (1.0 - smoothstep(0.0, 0.5, d)) * 0.45;
  float cross = max((1.0 - smoothstep(0.0, 0.03, abs(c.x))), (1.0 - smoothstep(0.0, 0.03, abs(c.y)))) * (1.0 - smoothstep(0.1, 0.5, d)) * 0.6;
  vec3 col = mix(vec3(0.8, 0.95, 1.0), vec3(1.0, 0.62, 0.92), vOn);
  float a = (core + halo + cross) * mix(0.35 + 0.35 * vP, 1.0, vOn);
  gl_FragColor = vec4(col, a);
}`
