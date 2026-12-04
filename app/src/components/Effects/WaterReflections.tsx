import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { PW, R } from '../../config'
import { SECTIONS, WORKS } from '../../data/works'
import { phi } from '../../lib/museum'
import { haloTexture } from '../../lib/textures'

/** Each painting casts a soft pool of its frame colour onto the wet floor (a cheap stand-in for a mirror pass). */
export function WaterReflections() {
  const tex = useMemo(() => haloTexture(), [])
  const pools = useMemo(() => WORKS.map((w, i) => {
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5, fog: false })
    mat.color.setHSL(SECTIONS[w.sec].hue, 1, 0.55)
    return { mat, a: phi(i) }
  }), [tex])
  useEffect(() => () => { tex.dispose(); pools.forEach((p) => p.mat.dispose()) }, [tex, pools])
  useFrame(({ clock }) => pools.forEach((p, i) => { p.mat.opacity = 0.42 + Math.sin(clock.elapsedTime * 1.4 + i * 0.8) * 0.14 }))
  return (
    <>
      {pools.map((p, i) => (
        <mesh key={i} material={p.mat} position={[Math.sin(p.a) * (R - 230), 1.5, -Math.cos(p.a) * (R - 230)]} rotation={[-Math.PI / 2, 0, p.a]} renderOrder={1}>
          <planeGeometry args={[PW * 1.5, 360]} />
        </mesh>
      ))}
    </>
  )
}
