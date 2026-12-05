import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { HH, R } from '../../config'
import { seamTexture, wallTexture } from '../../lib/textures'

/** The 360° night forest wall. The forest is drawn procedurally at load (no 8K image shipped). */
export function BioluminescentForest() {
  const wall = useMemo(() => wallTexture(), [])
  const seam = useMemo(() => seamTexture(), [])
  const wallMat = useRef<THREE.MeshBasicMaterial>(null)
  useEffect(() => () => { wall.dispose(); seam.dispose() }, [wall, seam])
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
      <mesh position={[0, HH / 2, 0]}>
        <cylinderGeometry args={[R - 1, R - 1, HH, 160, 1, true]} />
        <meshBasicMaterial map={seam} side={THREE.BackSide} transparent depthWrite={false} />
      </mesh>
    </>
  )
}
