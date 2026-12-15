import { Bloom, EffectComposer } from '@react-three/postprocessing'

/** Desktop only: lights glow. */
export default function EntryEffects() {
  return (
    <EffectComposer multisampling={4} enableNormalPass={false}>
      <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.95} luminanceSmoothing={0.25} radius={0.7} />
    </EffectComposer>
  )
}
