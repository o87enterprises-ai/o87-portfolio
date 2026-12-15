/** Deep-space backdrop: multi-hue gas clouds (magenta, violet, blue, teal, amber) with dust lanes along a galactic band.
 *  OCT is set per device; the domain warp and dust lanes are desktop-only so phones stay light. */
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
  vec3 p = d * 1.9 + vec3(uTime * 0.003, 0.0, 0.0);
  #if OCT > 2
    p += (vec3(n(p * 1.3), n(p * 1.3 + 7.1), n(p * 1.3 + 13.7)) - 0.5) * 1.1;   // domain warp: wispy, folded clouds
  #endif
  float f = 0.0, a = 0.5;
  for (int i = 0; i < OCT; i++){ f += a * n(p); p *= 2.07; a *= 0.5; }
  // which colour a region of sky is: a slow field, so neighbouring clouds differ
  float hue = n(d * 1.35 + 3.3) * 0.6 + n(d * 2.7 + 9.1) * 0.4;
  vec3 teal = vec3(0.04, 0.80, 0.72), blue = vec3(0.10, 0.50, 1.00), violet = vec3(0.50, 0.22, 1.00), magenta = vec3(1.00, 0.14, 0.58), amber = vec3(1.00, 0.52, 0.16);
  vec3 tint = mix(teal, blue, smoothstep(0.18, 0.34, hue));
  tint = mix(tint, violet, smoothstep(0.34, 0.46, hue));
  tint = mix(tint, magenta, smoothstep(0.46, 0.60, hue));
  tint = mix(tint, amber, smoothstep(0.62, 0.78, hue));
  float band = exp(-pow(d.y * 2.0 + d.x * 0.5, 2.0));
  float m = smoothstep(0.36, 0.92, f) * (0.38 + band * 0.9);
  float hot = smoothstep(0.66, 1.0, f);
  vec3 col = tint * m * 0.50 + mix(tint, vec3(1.0, 0.88, 0.95), 0.55) * hot * hot * 0.38;
  #if OCT > 2
    col *= 1.0 - 0.55 * smoothstep(0.56, 0.78, n(d * 6.0 + 2.0)) * band;       // dark dust lanes
  #endif
  col += vec3(0.010, 0.018, 0.046) * (0.5 + hue);                              // deep-blue wash so no part is dead black
  col = min(col, vec3(0.78));                                                  // keep the green HUD readable
  col *= 1.0 - uWarp * 0.8;   // dim the nebula in warp so the tunnel colour reads
  gl_FragColor = vec4(col, 1.0);
}`
