/** Inside-out tunnel around the camera: swirling streams that rush toward the viewer. */
export const tunnelVert = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
export const tunnelFrag = /* glsl */`
precision highp float;
varying vec2 vUv; uniform float uTime, uWarp, uFlash;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){
  float ang = vUv.x * 6.28318, z = pow(vUv.y, 0.3);         // z: 0 = at the ship, 1 = far end (stretched: the wall is seen at a grazing angle)
  float t = uTime * 1.9;
  float swirl = ang + z * 5.0 - t * 0.35;                    // periodic in the angle, so there is no seam
  vec2 q = vec2(cos(swirl) * 2.6 + z * 3.0, sin(swirl) * 2.6 + z * 14.0 - t * 2.4);
  float f = n(q) * 0.6 + n(q * 2.3 + 7.0) * 0.4;
  float streak = pow(f, 2.2);
  float rings = 0.5 + 0.5 * sin(z * 38.0 - t * 5.0);
  vec3 a = vec3(0.02, 0.55, 1.0), b = vec3(0.55, 0.3, 1.0), c = vec3(0.7, 1.0, 1.0);
  vec3 col = mix(a, b, f) + c * streak * 0.9 + a * rings * 0.12;
  float core = smoothstep(0.55, 1.0, z);                    // bright vanishing point at the far end
  col += vec3(0.8, 0.95, 1.0) * core * core * 1.4;
  float edge = smoothstep(0.0, 0.12, z);                     // clear the centre of the near end
  float alpha = (0.25 + streak * 0.9 + core) * edge * uWarp;
  col = mix(col, vec3(1.0), uFlash);
  gl_FragColor = vec4(col, clamp(alpha + uFlash, 0.0, 1.0));
}`

/** Holographic projection of a project's preview image. */
export const holoVert = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
export const holoFrag = /* glsl */`
precision highp float;
varying vec2 vUv; uniform sampler2D uMap; uniform float uTime, uHas, uIn;
float h(float x){ return fract(sin(x * 91.3) * 43758.5); }
void main(){
  vec2 uv = vUv;
  float glitch = step(0.985, h(floor(uTime * 7.0))) * (h(floor(uv.y * 24.0) + floor(uTime * 7.0)) - 0.5) * 0.06;
  uv.x += glitch;
  vec3 img = mix(vec3(0.05, 0.25, 0.4), texture2D(uMap, uv).rgb, uHas);
  float lum = dot(img, vec3(0.299, 0.587, 0.114));
  vec3 holo = mix(vec3(0.05, 0.55, 1.0), vec3(0.75, 1.0, 1.0), lum) * (0.8 + img * 1.3) + vec3(0.0, 0.16, 0.28);
  float scan = 0.82 + 0.18 * sin(uv.y * 340.0 - uTime * 6.0);
  float sweep = (1.0 - smoothstep(0.0, 0.04, abs(fract(uv.y - uTime * 0.18) - 0.5))) * 0.4;
  vec2 e = min(uv, 1.0 - uv); float edge = (1.0 - smoothstep(0.0, 0.03, min(e.x, e.y)));
  float a = clamp(0.62 * scan + sweep * 0.5 + edge, 0.0, 1.0) * uIn;
  gl_FragColor = vec4(holo * scan + vec3(0.4, 1.0, 1.0) * (sweep + edge), a);
}`
