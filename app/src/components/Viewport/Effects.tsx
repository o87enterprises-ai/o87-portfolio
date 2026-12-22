import { useFrame, useThree } from '@react-three/fiber'
import { Bloom, ChromaticAberration, EffectComposer } from '@react-three/postprocessing'
import { Effect } from 'postprocessing'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

/** The black hole's pull on the whole view: everything is dragged in towards it, twisted round it as it falls, smeared along the
 *  way in (the radial streaks of being stretched) and swallowed by darkness at the centre. */
const pullFrag = /* glsl */`
uniform vec2 uHole; uniform float uPull, uAsp;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec2 d = uv - uHole; d.x *= uAsp;
  float r = length(d);
  float w = uPull * exp(-r * 2.2);
  if (w < 0.003) { outputColor = inputColor; return; }
  float a = w * 2.4, c = cos(a), s = sin(a);
  vec2 dt = vec2(c * d.x - s * d.y, s * d.x + c * d.y);            // twist: the nearer to the hole, the more it has swung round
  vec4 acc = vec4(0.0); float tot = 0.0;
  for (int i = 0; i < 12; i++) {                                    // smear along the line to the hole: content is stretched into streaks
    float f = float(i) / 11.0;
    float k = 1.0 + w * (1.6 + 4.0 * f);                            // sampled from further out (so it looks drawn in), more so along the streak
    vec2 q = uHole + vec2(dt.x / uAsp, dt.y) * k;
    float wt = 1.0 - f * 0.55;
    acc += texture2D(inputBuffer, clamp(q, 0.001, 0.999)) * wt; tot += wt;
  }
  vec4 col = acc / tot;
  col.rgb *= 1.0 - uPull * smoothstep(0.16, 0.0, r) * 0.9;           // the event horizon: nothing comes back out
  outputColor = vec4(col.rgb, inputColor.a);
}`
class PullEffect extends Effect {
  constructor() { super('PullEffect', pullFrag, { uniforms: new Map<string, THREE.Uniform>([['uHole', new THREE.Uniform(new THREE.Vector2(0.5, 0.5))], ['uPull', new THREE.Uniform(0)], ['uAsp', new THREE.Uniform(1)]]) }) }
}

type FxUniforms = { uWarp: { value: number }; uFlash: { value: number }; uHole: { value: THREE.Vector2 }; uPull: { value: number } }

export default function Effects({ u }: { u: FxUniforms }) {
  const bloom = useRef<{ intensity: number } | null>(null)
  const ca = useRef<{ offset: THREE.Vector2 } | null>(null)
  const pull = useMemo(() => new PullEffect(), [])
  const size = useThree((s) => s.size)
  useFrame(() => {
    if (bloom.current) bloom.current.intensity = 0.55 + u.uWarp.value * 1.4 + u.uFlash.value * 2
    if (ca.current) ca.current.offset.set(0.0004 + u.uWarp.value * 0.006, 0.0004 + u.uWarp.value * 0.006)
    ;(pull.uniforms.get('uHole')!.value as THREE.Vector2).copy(u.uHole.value)
    pull.uniforms.get('uPull')!.value = u.uPull.value
    pull.uniforms.get('uAsp')!.value = size.width / size.height
  })
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <primitive object={pull} />
      <Bloom ref={bloom as never} mipmapBlur intensity={0.55} luminanceThreshold={0.55} luminanceSmoothing={0.3} radius={0.7} />
      <ChromaticAberration ref={ca as never} offset={new THREE.Vector2(0.0004, 0.0004)} radialModulation={false} modulationOffset={0} />
    </EffectComposer>
  )
}
