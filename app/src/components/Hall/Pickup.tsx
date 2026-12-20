import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { alienY, type Drop } from '../../lib/invasion'

/** A dropped power-up, spinning where the alien fell: green nuke, gold instant kill, cyan automatic weapon, orange grenades. Walk into it. */
export function Pickup({ drop }: { drop: Drop }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const g = ref.current
    if (!g) return
    g.position.set(drop.x, alienY(drop.x, drop.z) + 5 + Math.sin(clock.elapsedTime * 3), drop.z)
    g.rotation.y = clock.elapsedTime * 2
    g.visible = drop.until - performance.now() > 5000 || Math.floor(clock.elapsedTime * 6) % 2 === 0     // blinks before it goes
  })
  const colour = { nuke: '#5dff4a', insta: '#ffd21f', auto: '#35e6ff', grenade: '#ff8a1f' }[drop.type]
  return (
    <group ref={ref}>
      <mesh>{drop.type === 'nuke' ? <sphereGeometry args={[1.6, 14, 14]} /> : drop.type === 'auto' ? <boxGeometry args={[3.4, 1.2, 1.2]} /> : drop.type === 'grenade' ? <dodecahedronGeometry args={[1.7]} /> : <octahedronGeometry args={[2]} />}<meshBasicMaterial color={colour} toneMapped={false} fog={false} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[2.8, 0.18, 8, 28]} /><meshBasicMaterial color={colour} toneMapped={false} fog={false} /></mesh>
    </group>
  )
}
