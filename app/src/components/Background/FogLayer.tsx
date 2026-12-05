import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { R } from '../../config'
import { mistTexture } from '../../lib/textures'

/** Low mist drifting round the room (three slow bands). */
export function FogLayer() {
  const bands = useMemo(() => [0, 1, 2].map((k) => {
    const map = mistTexture(31 + k * 17); map.repeat.set(3, 1)
    const mat = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.24 - k * 0.06, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, fog: false })
    return { map, mat, y: 70 + k * 55, h: 190 + k * 30, rad: R - 110 - k * 40, sp: 0.004 + k * 0.003 }
  }), [])
  useEffect(() => () => bands.forEach((b) => { b.map.dispose(); b.mat.dispose() }), [bands])
  useFrame((_, dt) => bands.forEach((b, k) => { b.map.offset.x += dt * b.sp * (k % 2 ? -1 : 1) }))
  return (
    <>
      {bands.map((b, k) => (
        <mesh key={k} position={[0, b.y, 0]} material={b.mat} renderOrder={2}>
          <cylinderGeometry args={[b.rad, b.rad, b.h, 96, 1, true]} />
        </mesh>
      ))}
    </>
  )
}
