import { Bloom as PPBloom, EffectComposer } from '@react-three/postprocessing'
import { isMobile } from '../../config'

/** Glow on the frames, creek, spores and logo. Reduced on phones. */
export function Bloom({ off = false, low = false }: { off?: boolean; low?: boolean }) {
  const mob = isMobile()
  return (
    <EffectComposer multisampling={mob || low ? 0 : 4} enableNormalPass={false}>
      <PPBloom mipmapBlur intensity={off ? 0 : mob ? 0.45 : 0.85} luminanceThreshold={0.62} luminanceSmoothing={0.3} radius={mob ? 0.6 : 0.75} />
    </EffectComposer>
  )
}
