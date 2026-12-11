/** Deep-space backdrop: slow violet/blue gas with a faint galactic band. OCT is set per device. */
export const nebulaVert = /* glsl */`
varying vec3 vDir;
void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
export const nebulaFrag = /* glsl */`
precision highp float;
varying vec3 vDir; uniform float uTime, uWarp;
float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  vec3 d = normalize(vDir);
  float f = 0.0, a = 0.5; vec3 p = d * 2.2 + vec3(uTime * 0.004, 0.0, 0.0);
  for (int i = 0; i < OCT; i++){ f += a * n(p); p *= 2.07; a *= 0.5; }
  float band = exp(-pow(d.y * 2.4 + d.x * 0.5, 2.0));
  float m = smoothstep(0.35, 0.9, f) * (0.35 + band * 0.9);
  vec3 col = mix(vec3(0.01, 0.025, 0.06), vec3(0.05, 0.12, 0.3), m);
  col += vec3(0.28, 0.1, 0.5) * pow(m, 2.0) * 0.55 + vec3(0.0, 0.35, 0.5) * band * 0.04;
  col *= 1.0 + uWarp * 1.6;
  gl_FragColor = vec4(col, 1.0);
}`
