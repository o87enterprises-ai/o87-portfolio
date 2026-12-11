import { useFrame } from '@react-three/fiber'
import { Bloom, ChromaticAberration, EffectComposer } from '@react-three/postprocessing'
import { useRef } from 'react'
import * as THREE from 'three'

export default function Effects({ u }: { u: { uWarp: { value: number }; uFlash: { value: number } } }) {
  const bloom = useRef<{ intensity: number } | null>(null)
  const ca = useRef<{ offset: THREE.Vector2 } | null>(null)
  useFrame(() => {
    if (bloom.current) bloom.current.intensity = 0.55 + u.uWarp.value * 1.4 + u.uFlash.value * 2
    if (ca.current) ca.current.offset.set(0.0004 + u.uWarp.value * 0.006, 0.0004 + u.uWarp.value * 0.006)
  })
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <Bloom ref={bloom as never} mipmapBlur intensity={0.55} luminanceThreshold={0.55} luminanceSmoothing={0.3} radius={0.7} />
      <ChromaticAberration ref={ca as never} offset={new THREE.Vector2(0.0004, 0.0004)} radialModulation={false} modulationOffset={0} />
    </EffectComposer>
  )
}

