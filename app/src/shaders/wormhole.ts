/** Inside-out tunnel around the camera: swirling streams that rush toward the viewer. */
/** The warp starts inside one viewport: uWin = its centre and half-size in screen space, uGrow widens it until it is the whole view. */
export const winMask = /* glsl */`
uniform vec4 uWin; uniform float uGrow;
float winMask(vec2 ndc){ vec2 q = abs(ndc - uWin.xy) - uWin.zw; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); return 1.0 - smoothstep(uGrow - 0.02, uGrow + 0.03, d); }`
export const tunnelVert = /* glsl */`
varying vec2 vUv; varying vec2 vNdc;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vNdc = gl_Position.xy / gl_Position.w; }`
export const tunnelFrag = /* glsl */`
precision highp float;
${winMask}
varying vec2 vUv; varying vec2 vNdc; uniform float uTime, uWarp, uFlash; uniform vec3 uColA, uColB, uColC;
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
  vec3 a = uColA, b = uColB, c = uColC;                       // this launch's colour, its neighbour on the colour wheel, and a pale tint
  vec3 col = mix(a, b, f) + c * streak * 0.9 + a * rings * 0.12;
  float core = smoothstep(0.55, 1.0, z);                    // bright vanishing point at the far end
  col += mix(c, vec3(1.0), 0.45) * core * core * 1.4;
  float edge = smoothstep(0.0, 0.12, z);                     // clear the centre of the near end
  float alpha = (0.25 + streak * 0.9 + core) * edge * uWarp * winMask(vNdc);
  col = mix(col, vec3(1.0), uFlash);
  gl_FragColor = vec4(col, clamp(alpha + uFlash, 0.0, 1.0));
}`

