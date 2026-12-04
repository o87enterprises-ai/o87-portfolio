import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { HH, R } from '../../config'
import { ceilTexture, wallTexture } from '../../lib/textures'

/** The 360° night forest wall + open sky. The forest is drawn procedurally at load (no 8K image shipped). */
export function BioluminescentForest() {
  const wall = useMemo(() => wallTexture(), [])
  const ceil = useMemo(() => ceilTexture(), [])
  const wallMat = useRef<THREE.MeshBasicMaterial>(null)
  useEffect(() => () => { wall.dispose(); ceil.dispose() }, [wall, ceil])
  useFrame(({ clock }) => {
    const pul = 0.94 + Math.sin(clock.elapsedTime * 1000 / 2200) * 0.06   // the forest breathes
    wallMat.current?.color.setRGB(pul, pul, pul)
  })
  return (
    <>
      <mesh position={[0, HH / 2, 0]}>
        <cylinderGeometry args={[R, R, HH, 160, 1, true]} />
        <meshBasicMaterial ref={wallMat} map={wall} side={THREE.BackSide} />
      </mesh>
      <mesh position={[0, HH, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[R + 4, 128]} />
        <meshBasicMaterial map={ceil} />
      </mesh>
    </>
  )
}
