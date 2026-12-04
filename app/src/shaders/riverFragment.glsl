// Floor + glowing creek. The painted floor texture holds the creek veins; this shader makes them move:
// energy streams flowing outward, slow light pulses leaving the centre, ripples, and a wobble that
// distorts the picture the way water bends a reflection.
uniform sampler2D uMap;
uniform float uTime;
uniform float uSpeed;     // manifest: 0.08
uniform float uSimple;    // 1 on phones: fewer noise taps, no distortion
uniform float uBreath;
uniform vec3 uGlow;       // #00EEFF
uniform vec3 uSecondary;  // #00A2FF
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  float t = uTime * uSpeed;
  vec2 c = vUv - 0.5;
  float r = length(c) * 2.0;

  vec2 uv = vUv;
  if (uSimple < 0.5) {                                   // reflection distortion
    vec2 d = vec2(noise(vUv * 16.0 + t * 6.0), noise(vUv * 16.0 - t * 6.0 + 7.3)) - 0.5;
    uv += d * 0.007;
  }
  vec4 base = texture2D(uMap, uv);
  float lum = dot(base.rgb, vec3(0.30, 0.45, 0.25));
  float vein = smoothstep(0.42, 0.9, lum);               // bright pixels = creek

  float wob = uSimple < 0.5 ? noise(vUv * 34.0 + t * 4.0) : 0.5;
  float flow = sin(r * 44.0 - t * 90.0 + wob * 7.0) * 0.5 + 0.5;   // streams travelling outward along the veins
  float energy = vein * smoothstep(0.35, 1.0, flow);

  float ring = exp(-pow((fract(r * 1.15 - t * 7.0) - 0.5) * 7.0, 2.0));   // light pulse leaving the centre
  float ripple = 0.045 * sin(r * 70.0 - t * 140.0) * (1.0 - r);

  vec3 col = base.rgb * (1.0 + ripple) * uBreath;
  col += mix(uSecondary, uGlow, energy) * energy * 0.95;
  col += uGlow * ring * (vein * 0.75 + 0.05);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
