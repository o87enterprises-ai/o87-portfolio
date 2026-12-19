import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { alienY, type Drop } from '../../lib/invasion'

/** A dropped power-up, spinning where the alien fell: green is the nuke, gold the instant kill. Walk into it. */
export function Pickup({ drop }: { drop: Drop }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const g = ref.current
    if (!g) return
    g.position.set(drop.x, alienY(drop.x, drop.z) + 5 + Math.sin(clock.elapsedTime * 3), drop.z)
    g.rotation.y = clock.elapsedTime * 2
    g.visible = drop.until - performance.now() > 5000 || Math.floor(clock.elapsedTime * 6) % 2 === 0     // blinks before it goes
  })
  const colour = drop.type === 'nuke' ? '#5dff4a' : '#ffd21f'
  return (
    <group ref={ref}>
      <mesh>{drop.type === 'nuke' ? <sphereGeometry args={[1.6, 14, 14]} /> : <octahedronGeometry args={[2]} />}<meshBasicMaterial color={colour} toneMapped={false} fog={false} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[2.8, 0.18, 8, 28]} /><meshBasicMaterial color={colour} toneMapped={false} fog={false} /></mesh>
    </group>
  )
}
