// Soft glowing points (spores + fireflies). Everything moves on the GPU.
attribute float aSize;
attribute float aPhase;
attribute float aAlpha;
uniform float uTime;
uniform float uScale;     // viewport half-height in device px (matches PointsMaterial attenuation)
uniform float uDrift;     // wander radius
uniform float uRise;      // upward velocity, px/s
uniform float uHeight;
uniform float uTwinkle;
varying float vA;
void main() {
  vec3 p = position;
  float ph = aPhase * 6.2831853;
  p.x += cos(uTime * 0.31 + ph) * uDrift;
  p.z += sin(uTime * 0.27 + ph * 1.7) * uDrift;
  p.y = mod(p.y + uTime * uRise + sin(uTime * 0.4 + ph) * uDrift * 0.5, uHeight - 40.0) + 20.0;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = aSize * uScale / max(1.0, -mv.z);
  gl_Position = projectionMatrix * mv;
  vA = aAlpha * (1.0 - uTwinkle + uTwinkle * (0.5 + 0.5 * sin(uTime * (1.2 + aPhase * 2.0) + ph * 3.0)));
}
