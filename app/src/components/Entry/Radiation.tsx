import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { RADIATION, terrain } from './world'

/** The patch of desert under the black hole's glare: glowing sand and a low wall of light round it. It drains health in the game. */
export function Radiation() {
  const { obj, mats } = useMemo(() => {
    const { x, z, r } = RADIATION, cell = 6, spots: THREE.Vector3[] = []
    for (let dx = -r; dx <= r; dx += cell) for (let dz = -r; dz <= r; dz += cell) {
      if (Math.hypot(dx, dz) <= r) spots.push(new THREE.Vector3(x + dx, terrain(x + dx, z + dz) + 1.2, z + dz))
    }
    const glow = (opacity: number) => new THREE.MeshBasicMaterial({ color: '#b6ff2a', transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide })
    const floor = glow(0.3), wall = glow(0.14)
    const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(cell - 0.6, 0.6, cell - 0.6), floor, spots.length), d = new THREE.Object3D()
    spots.forEach((p, i) => { d.position.copy(p); d.updateMatrix(); tiles.setMatrixAt(i, d.matrix) })
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 22, 48, 1, true), wall)
    ring.position.set(x, terrain(x, z) + 8, z)
    const obj = new THREE.Group()
    obj.add(tiles, ring)
    return { obj, mats: [floor, wall] }
  }, [])
  useFrame(({ clock }) => {
    const w = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 3)
    mats[0].opacity = 0.22 + 0.2 * w; mats[1].opacity = 0.09 + 0.09 * w
  })
  return <primitive object={obj} />
}
