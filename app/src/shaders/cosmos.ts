/** Galaxies and planets, drawn procedurally: no textures to download. */
const noise = /* glsl */`
float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float f = 0.0, a = 0.5; for (int i = 0; i < OCT; i++){ f += a * n(p); p *= 2.03; a *= 0.5; } return f; }`

export const quadVert = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

/** Spiral galaxy seen at an angle: bright core, two logarithmic arms, dust and a scatter of young stars. */
export const galaxyFrag = /* glsl */`
precision highp float;
varying vec2 vUv; uniform float uTime, uTilt, uRot, uSeed; uniform vec3 uCore, uArm;
${noise}
void main(){
  vec2 p = (vUv - 0.5) * 2.0;
  float c = cos(uRot), s = sin(uRot); p = mat2(c, -s, s, c) * p;
  p.y /= uTilt;
  float r = length(p), th = atan(p.y, p.x);
  float arms = pow(0.5 + 0.5 * cos(2.0 * (th - 3.1 * log(r + 0.06) - uTime * 0.015 + uSeed)), 2.4);
  float disk = exp(-r * 3.0), core = exp(-r * r * 60.0), halo = exp(-r * 2.2);
  float gas = 0.55 + 0.45 * n(vec3(p * 7.0, uSeed));
  float stars = smoothstep(0.78, 1.0, n(vec3(p * 24.0, uSeed + 4.0))) * arms * disk;
  float I = arms * disk * gas * 1.25 + core * 1.5 + halo * 0.22 + stars * 1.6;
  I *= 1.0 - smoothstep(0.5, 1.0, r);
  vec3 col = mix(uArm, uCore, clamp(core * 1.6 + exp(-r * 6.0), 0.0, 1.0)) * I;
  gl_FragColor = vec4(col, 1.0);
}`

export const planetVert = /* glsl */`
varying vec3 vN, vP, vW;
void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`

/** uType: 0 banded gas giant · 1 ocean world with continents, ice caps and clouds · 2 cratered rock, ice or lava. */
export const planetFrag = /* glsl */`
precision highp float;
varying vec3 vN, vP, vW; uniform vec3 uSun, uA, uB, uC, uAtm; uniform float uType, uSeed, uTime;
${noise}
void main(){
  vec3 p = normalize(vP), col;
  if (uType < 0.5){
    float b = p.y * 7.0 + fbm(p * 3.0 + uSeed) * 1.7;
    col = mix(uA, uB, sin(b * 3.1416) * 0.5 + 0.5);
    col = mix(col, uC, smoothstep(0.62, 0.9, fbm(p * 6.0 + uSeed * 3.0)) * 0.65);
  } else if (uType < 1.5){
    float e = fbm(p * 2.6 + uSeed);
    float land = smoothstep(0.5, 0.56, e);
    vec3 sea = mix(uA * 0.45, uA, smoothstep(0.2, 0.5, e));
    vec3 ground = mix(uB, uC, smoothstep(0.56, 0.8, e));
    col = mix(sea, ground, land);
    col = mix(col, vec3(0.95), smoothstep(0.8, 0.95, abs(p.y) + fbm(p * 6.0) * 0.14));
    float cl = smoothstep(0.55, 0.8, fbm(p * 4.0 + uSeed * 5.0 + vec3(uTime * 0.01, 0.0, 0.0)));
    col = mix(col, vec3(1.0), cl * 0.55);
  } else {
    float e = fbm(p * 4.0 + uSeed);
    col = mix(uA, uB, e) * (0.7 + 0.6 * fbm(p * 13.0));
    col = mix(col, uC, smoothstep(0.6, 0.82, e) * 0.75);
  }
  vec3 nn = normalize(vN), v = normalize(-vW);
  float lit = smoothstep(-0.06, 0.5, dot(nn, uSun));
  float rim = pow(1.0 - max(dot(nn, v), 0.0), 3.0);
  gl_FragColor = vec4(col * (0.05 + lit) + uAtm * rim * (0.2 + lit * 0.9), 1.0);
}`

export const ringFrag = /* glsl */`
precision highp float;
varying vec3 vP; uniform vec3 uA, uB; uniform float uIn, uOut;
void main(){
  float t = (length(vP.xy) - uIn) / (uOut - uIn);
  float band = 0.5 + 0.5 * sin(t * 64.0 + sin(t * 17.0) * 2.0);
  float gap = smoothstep(0.47, 0.5, t) * (1.0 - smoothstep(0.53, 0.57, t));
  float a = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.9, 1.0, t)) * (0.35 + 0.5 * band) * (1.0 - gap * 0.92);
  gl_FragColor = vec4(mix(uA, uB, band) * 0.95, a * 0.9);
}`


/** Round soft points in screen pixels: meteor trails and satellites. */
export const dotVert = /* glsl */`
attribute float aSize, aAlpha; attribute vec3 aTint; uniform float uPx; varying float vA; varying vec3 vT;
void main(){ vA = aAlpha; vT = aTint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uPx; }`
export const dotFrag = /* glsl */`
precision highp float;
varying float vA; varying vec3 vT;
void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vT * (0.6 + a), a * a * vA); }`
